import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config.dart';
import '../../core/api.dart';
import '../../core/brand.dart';
import '../../core/locale.dart';
import '../../core/messages.dart';
import '../converter/conversion.dart';
import '../friends/social.dart';
import 'playlist.dart';

/// A playlist link shown as its songs with one link per song on a chosen
/// target service. Reads only, nothing is written to any account.
class PlaylistScreen extends ConsumerStatefulWidget {
  /// The link or shared text the converter got
  final String input;
  final String country;

  /// Back to the converter's link field
  final VoidCallback onClose;
  const PlaylistScreen({
    super.key,
    required this.input,
    required this.country,
    required this.onClose,
  });
  @override
  ConsumerState<PlaylistScreen> createState() => _PlaylistScreenState();
}

class _PlaylistScreenState extends ConsumerState<PlaylistScreen> {
  static const _preferences = MethodChannel(
    'org.musiclink.prototype/preferences',
  );
  Playlist? _playlist;
  String? _error;
  String? _target;
  // A saved target far right in the chip row is scrolled into view once loaded
  final _targetChip = GlobalKey();
  // Per target the matches of the first songs, filled in order
  final _matches = <String, List<TrackMatch>>{};
  bool _waiting = false;
  String? _matchError;
  bool _busy = false;
  // Leaving the screen or picking another target ends the running match
  int _run = 0;
  Timer? _timer;
  Completer<void>? _wake;

  @override
  void initState() {
    super.initState();
    _read();
  }

  @override
  void dispose() {
    ++_run;
    _cancelWait();
    super.dispose();
  }

  Future<void> _read() async {
    setState(() => _error = null);
    final api = ref.read(apiProvider);
    try {
      final playlist = await api.playlist(
        widget.input,
        country: widget.country,
      );
      final target = await _firstTarget(playlist);
      if (!mounted) return;
      setState(() {
        _playlist = playlist;
        _target = target;
      });
      WidgetsBinding.instance.addPostFrameCallback((_) {
        final chip = _targetChip.currentContext;
        if (chip == null) return;
        Scrollable.ensureVisible(
          chip,
          alignmentPolicy: ScrollPositionAlignmentPolicy.keepVisibleAtEnd,
        );
      });
      _match(target);
    } on ApiException catch (error) {
      if (mounted) setState(() => _error = error.message);
    }
  }

  /// The last chosen target, else the user's own service, else the first one.
  Future<String> _firstTarget(Playlist playlist) async {
    final targets = serviceOrder.where((p) => p != playlist.platform).toList();
    Object? saved;
    try {
      saved = await _preferences.invokeMethod<Object?>('getPlaylistTarget');
    } on PlatformException {
      // No storage, the own service decides
    }
    await ref.read(socialProvider.notifier).loaded;
    final own = ref.read(socialProvider).me?.platform;
    for (final candidate in [saved, own]) {
      if (candidate is String && targets.contains(candidate)) return candidate;
    }
    return targets.first;
  }

  Future<void> _pick(String target) async {
    if (target == _target) return;
    setState(() => _target = target);
    _match(target);
    try {
      await _preferences.invokeMethod('setPlaylistTarget', target);
    } on PlatformException {
      // Kept for this session at least
    }
  }

  /// Finds the songs on [target] in blocks, one block at a time. Where a
  /// service asks for a pause, it waits that long and goes on.
  Future<void> _match(String target) async {
    final playlist = _playlist!;
    final run = ++_run;
    _cancelWait();
    setState(() {
      _matchError = null;
      _waiting = false;
    });
    final done = _matches.putIfAbsent(target, () => []);
    while (mounted && run == _run && done.length < playlist.tracks.length) {
      final block = playlist.tracks.skip(done.length).take(matchMax).toList();
      try {
        final results = await ref
            .read(apiProvider)
            .matchTracks(target, block, country: widget.country);
        if (!mounted || run != _run) return;
        if (results.length != block.length) {
          setState(
            () => _matchError = ref.read(messagesProvider).invalidAnswer,
          );
          return;
        }
        setState(() => done.addAll(results));
      } on ApiException catch (error) {
        if (!mounted || run != _run) return;
        if (error.status != 429) {
          setState(() => _matchError = error.message);
          return;
        }
        // A limit from the service itself comes without Retry-After
        final wait = error.retryAfter ?? 5;
        setState(() => _waiting = true);
        await _sleep(math.min(math.max(wait, 1), 120));
        if (!mounted || run != _run) return;
        setState(() => _waiting = false);
      }
    }
  }

  Future<void> _sleep(int seconds) {
    final wake = _wake = Completer<void>();
    _timer = Timer(Duration(seconds: seconds), wake.complete);
    return wake.future;
  }

  void _cancelWait() {
    _timer?.cancel();
    final wake = _wake;
    if (wake != null && !wake.isCompleted) wake.complete();
  }

  void _notice(String message) =>
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));

  /// Opens a link in the service's app, or in the browser without it.
  Future<void> _open(String link) async {
    final uri = Uri.parse(link);
    try {
      if (await launchUrl(
            uri,
            mode: LaunchMode.externalNonBrowserApplication,
          ) ||
          await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } on PlatformException {
      // Reported below
    }
    if (mounted) _notice(ref.read(messagesProvider).openFailed);
  }

  AppLocale get _locale => ref.read(localeProvider).value ?? AppLocale.de;

  String _shareText(Playlist playlist) =>
      '🎶 ${playlist.title}\n'
      '${shareUrl(playlist.sharePath, ref.read(socialProvider).me)}\n\n'
      '${_locale.messages.sharedWith} ${Uri.parse(apiOrigin).authority}';

  Future<void> _share(Playlist playlist, BuildContext buttonContext) async {
    final box = buttonContext.findRenderObject() as RenderBox?;
    setState(() => _busy = true);
    try {
      await SharePlus.instance.share(
        ShareParams(
          text: _shareText(playlist),
          sharePositionOrigin: box == null
              ? null
              : box.localToGlobal(Offset.zero) & box.size,
        ),
      );
    } on PlatformException {
      if (mounted) _notice(ref.read(messagesProvider).shareFailed);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _copy(Playlist playlist, List<TrackMatch> matches) async {
    final text = playlistText(
      playlist,
      [for (final match in matches) match.url],
      apiOrigin,
      _locale,
    );
    try {
      await Clipboard.setData(ClipboardData(text: text));
      if (mounted) _notice(ref.read(messagesProvider).listCopied);
    } on PlatformException {
      if (mounted) _notice(ref.read(messagesProvider).copyFailed);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = ref.watch(messagesProvider);
    final playlist = _playlist;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) widget.onClose();
      },
      child: Scaffold(
        appBar: AppBar(
          title: const SonggateBrand(),
          backgroundColor: Colors.transparent,
        ),
        body: SafeArea(
          child: Align(
            alignment: Alignment.topCenter,
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: contentMaxWidth),
              child: playlist == null
                  ? _start(t)
                  : _list(playlist, _target!, t),
            ),
          ),
        ),
      ),
    );
  }

  Widget _start(Messages t) => Padding(
    padding: const EdgeInsets.fromLTRB(24, 24, 24, 24),
    child: Semantics(
      liveRegion: true,
      child: _error == null
          ? Row(
              children: [
                const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                const SizedBox(width: 10),
                Flexible(
                  child: Text(
                    t.readingPlaylist,
                    style: const TextStyle(color: muted),
                  ),
                ),
              ],
            )
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_error!, style: const TextStyle(color: errorGlow)),
                const SizedBox(height: 16),
                Wrap(
                  spacing: 8,
                  children: [
                    FilledButton(onPressed: _read, child: Text(t.tryAgain)),
                    OutlinedButton(
                      key: const ValueKey('playlist-close'),
                      onPressed: widget.onClose,
                      child: Text(t.otherLink),
                    ),
                  ],
                ),
              ],
            ),
    ),
  );

  Widget _list(Playlist playlist, String target, Messages t) {
    final matches = _matches[target] ?? const <TrackMatch>[];
    final tracks = playlist.tracks;
    final done = matches.length == tracks.length;
    final found = matches.where((match) => match.found).length;
    final targets = serviceOrder.where((p) => p != playlist.platform);
    return Column(
      children: [
        Expanded(
          child: CustomScrollView(
            key: const ValueKey('playlist'),
            slivers: [
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(24, 8, 24, 0),
                sliver: SliverToBoxAdapter(child: _head(playlist, t)),
              ),
              SliverToBoxAdapter(child: _chips(targets.toList(), target, t)),
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(24, 0, 24, 12),
                sliver: SliverToBoxAdapter(
                  child: _progress(
                    found: found,
                    count: tracks.length,
                    open: tracks.length - matches.length,
                    target: target,
                    t: t,
                  ),
                ),
              ),
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                sliver: SliverList.builder(
                  itemCount: tracks.length,
                  itemBuilder: (context, i) => _TrackRow(
                    key: ValueKey('track-$i'),
                    number: i + 1,
                    track: tracks[i],
                    match: i < matches.length ? matches[i] : null,
                    stalled: _matchError != null,
                    target: target,
                    openLabel: t.open,
                    searchOnlyLabel: t.searchOnly,
                    onOpen: _open,
                  ),
                ),
              ),
              const SliverToBoxAdapter(child: SizedBox(height: 12)),
            ],
          ),
        ),
        _actions(playlist, target, matches, done, t),
      ],
    );
  }

  Widget _head(Playlist playlist, Messages t) {
    final covers = [
      for (final track in playlist.tracks)
        if (track.artworkUrl != null) track.artworkUrl!,
    ].take(4).toList();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: SizedBox.square(
                dimension: 68,
                child: _Mosaic(
                  covers.isEmpty ? [?playlist.artworkUrl] : covers,
                ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    playlist.title,
                    style: Theme.of(context).textTheme.headlineMedium
                        ?.copyWith(fontSize: 26),
                  ),
                  Text(
                    t.playlistMeta(
                      playlist.owner,
                      serviceName(playlist.platform, 'playlist'),
                      playlist.total,
                    ),
                    style: const TextStyle(color: muted, fontSize: 13),
                  ),
                ],
              ),
            ),
            IconButton(
              key: const ValueKey('other-link'),
              tooltip: t.otherLink,
              style: IconButton.styleFrom(
                backgroundColor: const Color(0x14FFFFFF),
              ),
              onPressed: widget.onClose,
              icon: const Icon(Icons.close, size: 18, color: muted),
            ),
          ],
        ),
        if (playlist.truncated)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              t.spotifyTruncated(playlist.tracks.length, playlist.total),
              style: const TextStyle(color: muted, fontSize: 13),
            ),
          ),
      ],
    );
  }

  Widget _chips(List<String> targets, String target, Messages t) =>
      SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
        child: Row(
          children: [
            for (final platform in targets)
              Padding(
                key: platform == target ? _targetChip : null,
                padding: const EdgeInsets.only(right: 8),
                child: _Chip(
                  key: ValueKey('target-$platform'),
                  platform: platform,
                  selected: platform == target,
                  onTap: () => _pick(platform),
                ),
              ),
          ],
        ),
      );

  Widget _progress({
    required int found,
    required int count,
    required int open,
    required String target,
    required Messages t,
  }) {
    final label = _waiting
        ? t.waitingForLimit
        : '${t.foundOn(found, count, serviceName(target, 'playlist'))}${open > 0 ? ' · ${t.openCount(open)}' : ''}';
    return Semantics(
      liveRegion: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              if (open > 0 && _matchError == null) ...[
                const SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                const SizedBox(width: 8),
              ],
              Flexible(
                child: Text(
                  label,
                  key: const ValueKey('progress'),
                  style: const TextStyle(color: muted, fontSize: 13),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(3),
            child: Stack(
              children: [
                Container(height: 4, color: const Color(0x14FFFFFF)),
                FractionallySizedBox(
                  widthFactor: count == 0 ? 0 : (count - open) / count,
                  child: Container(
                    height: 4,
                    decoration: BoxDecoration(gradient: bandGradient(glow)),
                  ),
                ),
              ],
            ),
          ),
          if (_matchError != null)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Wrap(
                crossAxisAlignment: WrapCrossAlignment.center,
                spacing: 8,
                children: [
                  Text(
                    _matchError!,
                    style: const TextStyle(color: errorGlow, fontSize: 13),
                  ),
                  TextButton(
                    key: const ValueKey('match-retry'),
                    onPressed: () => _match(target),
                    child: Text(t.tryAgain),
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }

  Widget _actions(
    Playlist playlist,
    String target,
    List<TrackMatch> matches,
    bool done,
    Messages t,
  ) {
    final videos = target == 'youtubeMusic' && done
        ? [
            for (final match in matches)
              if (match.found) ?youtubeVideoId(match.url),
          ]
        : const <String>[];
    final parts = youtubePlaylistUrls(videos);
    return Container(
      decoration: const BoxDecoration(
        color: surface,
        border: Border(top: BorderSide(color: hairline)),
      ),
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Builder(
                  builder: (context) => FilledButton.icon(
                    key: const ValueKey('share-playlist'),
                    onPressed: _busy ? null : () => _share(playlist, context),
                    icon: const Icon(Icons.ios_share, size: 18),
                    label: Text(t.sharePlaylist),
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: OutlinedButton.icon(
                  key: const ValueKey('copy-list'),
                  onPressed: done && !_busy
                      ? () => _copy(playlist, matches)
                      : null,
                  icon: const Icon(Icons.copy, size: 18),
                  label: Text(t.copyList),
                ),
              ),
            ],
          ),
          if (parts.isNotEmpty)
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.only(top: 8),
              child: Row(
                children: [
                  for (final (i, url) in parts.indexed)
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: OutlinedButton.icon(
                        key: ValueKey('play-$i'),
                        onPressed: () => _open(url),
                        icon: const ServiceLogo('youtubeMusic', size: 18),
                        label: Text(
                          parts.length == 1
                              ? t.playOnYouTube
                              : t.playPart(
                                  i + 1,
                                  i * youtubePlayMax + 1,
                                  math.min(
                                    videos.length,
                                    (i + 1) * youtubePlayMax,
                                  ),
                                ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

/// A target service in the row above the songs.
class _Chip extends StatelessWidget {
  final String platform;
  final bool selected;
  final VoidCallback onTap;
  const _Chip({
    super.key,
    required this.platform,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final inner = Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: selected ? const Color(0xEB24232A) : const Color(0x0FFFFFFF),
        borderRadius: BorderRadius.circular(selected ? 998.5 : 999),
        border: selected ? null : Border.all(color: hairline),
      ),
      child: Row(
        children: [
          ServiceLogo(platform, kind: 'playlist', size: 18),
          const SizedBox(width: 8),
          Text(
            serviceName(platform, 'playlist'),
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
        ],
      ),
    );
    return Semantics(
      button: true,
      selected: selected,
      child: InkWell(
        borderRadius: BorderRadius.circular(999),
        onTap: onTap,
        child: selected
            ? Container(
                padding: const EdgeInsets.all(1.5),
                decoration: BoxDecoration(
                  gradient: bandGradient(glow),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: inner,
              )
            : inner,
      ),
    );
  }
}

/// The first covers as 2x2 tiles, because not every playlist has its own.
class _Mosaic extends StatelessWidget {
  final List<String> covers;
  const _Mosaic(this.covers);

  @override
  Widget build(BuildContext context) {
    if (covers.isEmpty) {
      return const ColoredBox(
        color: raised,
        child: Icon(Icons.queue_music, size: 30, color: muted),
      );
    }
    Widget tile(int i) => i < covers.length
        ? Image.network(
            covers[i],
            fit: BoxFit.cover,
            cacheWidth: 96,
            errorBuilder: (_, _, _) => const ColoredBox(color: raised),
          )
        : const ColoredBox(color: raised);
    if (covers.length == 1) return tile(0);
    return Column(
      children: [
        for (final row in [0, 2])
          Expanded(
            child: Row(
              children: [
                Expanded(child: tile(row)),
                Expanded(child: tile(row + 1)),
              ],
            ),
          ),
      ],
    );
  }
}

class _TrackRow extends StatelessWidget {
  final int number;
  final PlaylistTrack track;

  /// null while the song is still being looked for
  final TrackMatch? match;

  /// The lookup stopped, a spinner would run for nothing
  final bool stalled;
  final String target;
  final String openLabel;
  final String searchOnlyLabel;
  final void Function(String url) onOpen;
  const _TrackRow({
    super.key,
    required this.number,
    required this.track,
    required this.match,
    required this.stalled,
    required this.target,
    required this.openLabel,
    required this.searchOnlyLabel,
    required this.onOpen,
  });

  @override
  Widget build(BuildContext context) {
    final match = this.match;
    final found = match?.found ?? false;
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: match == null ? null : () => onOpen(match.url),
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: 56),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          child: Row(
            children: [
              SizedBox(
                width: 28,
                child: Text(
                  '$number',
                  style: const TextStyle(color: muted, fontSize: 12),
                ),
              ),
              ClipRRect(
                borderRadius: BorderRadius.circular(6),
                child: SizedBox.square(
                  dimension: 40,
                  child: track.artworkUrl == null
                      ? const ColoredBox(
                          color: raised,
                          child: Icon(Icons.music_note, size: 20, color: muted),
                        )
                      : Image.network(
                          track.artworkUrl!,
                          fit: BoxFit.cover,
                          cacheWidth: 96,
                          errorBuilder: (_, _, _) =>
                              const ColoredBox(color: raised),
                        ),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      track.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(fontWeight: FontWeight.w600),
                    ),
                    if (track.artist.isNotEmpty)
                      Text(
                        track.artist,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(color: muted, fontSize: 13),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              if (match == null && stalled)
                const Icon(Icons.more_horiz, size: 20, color: muted)
              else if (match == null)
                const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else
                CustomPaint(
                  painter: found ? null : const _DashedPill(),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 7,
                    ),
                    decoration: found
                        ? BoxDecoration(
                            color: const Color(0x14FFFFFF),
                            borderRadius: BorderRadius.circular(999),
                            border: Border.all(color: hairlineStrong),
                          )
                        : null,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        if (found) ...[
                          ServiceLogo(target, kind: 'playlist', size: 14),
                          const SizedBox(width: 6),
                        ],
                        Text(
                          found ? openLabel : searchOnlyLabel,
                          style: TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: found ? null : muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The dashed outline of a pill that only leads to a search.
class _DashedPill extends CustomPainter {
  const _DashedPill();

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..addRRect(
        RRect.fromRectAndRadius(
          Offset.zero & size,
          Radius.circular(size.height / 2),
        ),
      );
    final paint = Paint()
      ..color = hairlineStrong
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1;
    for (final metric in path.computeMetrics()) {
      for (var at = 0.0; at < metric.length; at += 6) {
        canvas.drawPath(
          metric.extractPath(at, math.min(at + 3, metric.length)),
          paint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(_DashedPill oldDelegate) => false;
}
