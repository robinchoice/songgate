import 'dart:ui';

import 'package:flutter/foundation.dart';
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
import '../feedback/feedback_button.dart';
import '../feedback/feedback_sheet.dart';
import '../friends/friends_bar.dart';
import '../friends/friends_screen.dart';
import '../friends/social.dart';
import '../playlist/playlist_screen.dart';
import '../support/support_screen.dart';
import 'conversion.dart';
import 'share_setup.dart';

class ConverterScreen extends ConsumerStatefulWidget {
  /// A share page link (songgate.app/s/…) opened in the app instead of the browser.
  final String? link;
  const ConverterScreen({super.key, this.link});
  @override
  ConsumerState<ConverterScreen> createState() => _ConverterScreenState();
}

class _ConverterScreenState extends ConsumerState<ConverterScreen> {
  static const _channel = MethodChannel('org.musiclink.prototype/share');
  static const _preferences = MethodChannel(
    'org.musiclink.prototype/preferences',
  );
  bool _ready = false;
  bool _showSetup = false;
  bool _guideOnly = false;
  bool _sharing = false;
  bool get _isIOS => !kIsWeb && isIOS;
  final _input = TextEditingController();
  Song? _song;
  // A playlist link: the playlist screen takes over, see PlaylistScreen
  String? _playlist;
  String? _error;
  bool _loading = false;
  int _requestId = 0;
  // Friends fill the services, the tiles can be tapped on their own
  List<String> _chosen = [];
  List<String> _services = [];
  // Shared to a friend or group among Android's Direct Share targets: the
  // share sheet follows as soon as the links are there
  bool _shareWhenFound = false;

  void _setPeople(List<String> names, List<String> services) {
    setState(() {
      _chosen = names;
      _services = services;
    });
  }

  String get _country {
    final region =
        WidgetsBinding.instance.platformDispatcher.locale.countryCode;
    return countries.contains(region) ? region! : 'DE';
  }

  @override
  void initState() {
    super.initState();
    _initialize();
  }

  Future<void> _initialize() async {
    try {
      final saved = await _preferences.invokeMapMethod<String, String>(
        'getPreferences',
      );
      _showSetup = _isIOS && saved?['shareSetupSeen'] != 'true';
    } on PlatformException {
      if (mounted) _notice(ref.read(messagesProvider).preferencesFailed);
    }
    if (!mounted) return;
    setState(() => _ready = true);
    if (widget.link != null) _openLink(widget.link!);
    if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
      _channel.setMethodCallHandler((call) async {
        if (call.method == 'sharedText') _receive(call.arguments as Map);
      });
      _readSharedText();
    }
  }

  @override
  void didUpdateWidget(ConverterScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    final link = widget.link;
    if (_ready && link != null && link != oldWidget.link) {
      // Not while the router builds: the notice changes the ScaffoldMessenger above
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _openLink(link);
      });
    }
  }

  /// Shows the song of a share page and, when the page names its sender
  /// (`?from=<name>&service=<slug>`), offers to save them like the web page.
  void _openLink(String link) {
    // The API reads only the path, the sender stays on the device
    _input.text = link.split('?').first;
    _shareWhenFound = false;
    _reset();
    _find();
    final uri = Uri.parse(link);
    final name = (uri.queryParameters['from'] ?? '').trim();
    final platform = platformForSlug(uri.queryParameters['service']);
    final social = ref.read(socialProvider);
    if (name.isEmpty ||
        name.length > 40 ||
        platform == null ||
        social.friends.any((friend) => friend.name == name)) {
      return;
    }
    final t = ref.read(messagesProvider);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(t.friendListensOn(name, platforms[platform]!)),
        duration: const Duration(seconds: 10),
        action: SnackBarAction(
          label: t.saveName(name),
          onPressed: () => ref
              .read(socialProvider.notifier)
              .addFriend(Friend(name, platform)),
        ),
      ),
    );
  }

  void _reset() {
    ++_requestId;
    setState(() {
      _song = null;
      _playlist = null;
      _error = null;
      _loading = false;
    });
  }

  Future<void> _dismissSetup() async {
    setState(() => _showSetup = false);
    try {
      await _preferences.invokeMethod('dismissShareSetup');
    } on PlatformException {
      if (mounted) _notice(ref.read(messagesProvider).setupSaveFailed);
    }
  }

  void _openGuide() => setState(() {
    _guideOnly = true;
    _showSetup = true;
  });

  Future<void> _settings() => showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (context) => Consumer(
      builder: (context, sheetRef, _) {
        final t = sheetRef.watch(messagesProvider);
        return SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  t.settingsTitle,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 16),
                if (_isIOS)
                  TextButton.icon(
                    onPressed: () {
                      Navigator.pop(context);
                      _openGuide();
                    },
                    icon: const Icon(Icons.star_outline),
                    label: Text(t.openGuide),
                  ),
                TextButton.icon(
                  onPressed: () {
                    Navigator.pop(context);
                    Navigator.of(this.context).push(
                      MaterialPageRoute(builder: (_) => const FriendsScreen()),
                    );
                  },
                  icon: const Icon(Icons.group_outlined),
                  label: Text(t.friendsAndInvite),
                ),
                TextButton.icon(
                  onPressed: () {
                    Navigator.pop(context);
                    showFeedbackSheet(this.context, ref, FeedbackKind.idea);
                  },
                  icon: const Icon(Icons.chat_bubble_outline),
                  label: Text(t.giveFeedback),
                ),
                if (supportEnabled)
                  TextButton.icon(
                    onPressed: () {
                      Navigator.pop(context);
                      Navigator.of(this.context).push(
                        MaterialPageRoute(
                          builder: (_) => const SupportScreen(),
                        ),
                      );
                    },
                    icon: const Icon(Icons.favorite_outline),
                    label: Text(t.support),
                  ),
                SwitchListTile(
                  title: Text(t.testMode),
                  subtitle: Text(t.testModeHint),
                  value: sheetRef.watch(testModeProvider).value ?? false,
                  onChanged: (on) =>
                      ref.read(testModeProvider.notifier).set(on),
                ),
                TextButton.icon(
                  onPressed: () => ref.read(localeProvider.notifier).toggle(),
                  icon: const Icon(Icons.translate),
                  label: Text(t.otherLanguage),
                ),
                Wrap(
                  alignment: WrapAlignment.center,
                  children: [
                    TextButton(
                      onPressed: () => _openPage('datenschutz', 'privacy'),
                      child: Text(t.privacy),
                    ),
                    TextButton(
                      onPressed: () => _openPage('agb', 'terms'),
                      child: Text(t.terms),
                    ),
                    TextButton(
                      onPressed: () => _openPage('impressum', 'imprint'),
                      child: Text(t.imprint),
                    ),
                  ],
                ),
              ],
            ),
          ),
        );
      },
    ),
  );

  /// Opens a page of the website in the chosen language.
  void _openPage(String german, String english) {
    final path = ref.read(localeProvider).value == AppLocale.en
        ? english
        : german;
    launchUrl(
      Uri.parse('$apiOrigin/$path'),
      mode: LaunchMode.externalApplication,
    );
  }

  Future<void> _readSharedText() async {
    try {
      final shared = await _channel.invokeMethod<Map>('getSharedText');
      if (shared != null && mounted) _receive(shared);
    } on PlatformException {
      if (mounted) {
        setState(
          () => _error = ref.read(messagesProvider).sharedLinkUnreadable,
        );
      }
    }
  }

  /// The shared text, and with `friend:<name>` or `group:<name>` in `to`
  /// the friends it goes to, see MainActivity.publishShortcuts.
  void _receive(Map shared) {
    if (!mounted) return;
    _input.text = shared['text'] as String;
    final to = shared['to'];
    final social = ref.read(socialProvider);
    final names = [
      for (final group in social.groups)
        if (to == 'group:${group.name}') ...group.members,
      if (to is String && to.startsWith('friend:')) to.substring(7),
    ].where((name) => social.friends.any((friend) => friend.name == name));
    _shareWhenFound = names.isNotEmpty;
    if (_shareWhenFound) {
      _setPeople(names.toList(), social.servicesOf(names));
    }
    _reset();
    _find();
  }

  Future<void> _paste() async {
    final data = await Clipboard.getData(Clipboard.kTextPlain);
    final text = data?.text?.trim() ?? '';
    if (!mounted) return;
    if (text.isEmpty) {
      _notice(ref.read(messagesProvider).clipboardEmpty);
      return;
    }
    _input.text = text.length > 4096 ? text.substring(0, 4096) : text;
    _find();
  }

  Future<void> _find() async {
    final input = _input.text.trim();
    if (input.isEmpty) return;
    FocusScope.of(context).unfocus();
    final id = ++_requestId;
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final song = await ref.read(apiProvider).song(input, country: _country);
      if (!mounted || id != _requestId) return;
      setState(() => _song = song);
      if (_shareWhenFound) {
        _shareWhenFound = false;
        _share(_message(song));
      }
    } on ApiException catch (error) {
      if (!mounted || id != _requestId) return;
      if (error.code == 'PLAYLIST') {
        _shareWhenFound = false;
        setState(() => _playlist = input);
      } else {
        setState(() => _error = error.message);
      }
    } finally {
      if (mounted && id == _requestId) setState(() => _loading = false);
    }
  }

  String _message(Song song) {
    final social = ref.read(socialProvider);
    return friendsMessage(
      song,
      social.friends.where((friend) => _chosen.contains(friend.name)).toList(),
      from: social.me,
      locale: ref.read(localeProvider).value ?? AppLocale.de,
      services: [
        for (final platform in serviceOrder)
          if (_services.contains(platform)) platform,
      ],
    );
  }

  Future<void> _copy(String message) async {
    try {
      await Clipboard.setData(ClipboardData(text: message));
      if (mounted) _notice(ref.read(messagesProvider).messageCopied);
    } on PlatformException {
      if (mounted) _notice(ref.read(messagesProvider).copyFailed);
    }
  }

  Future<void> _share(String message, [BuildContext? buttonContext]) async {
    final box = buttonContext?.findRenderObject() as RenderBox?;
    setState(() => _sharing = true);
    try {
      await SharePlus.instance.share(
        ShareParams(
          text: message,
          sharePositionOrigin: box == null
              ? null
              : box.localToGlobal(Offset.zero) & box.size,
        ),
      );
    } on PlatformException {
      if (mounted) {
        _notice(ref.read(messagesProvider).shareFailed);
      }
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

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

  void _notice(String message) =>
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));

  @override
  void dispose() {
    _channel.setMethodCallHandler(null);
    _input.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    ref.watch(apiProvider);
    ref.watch(socialProvider);
    final t = ref.watch(messagesProvider);
    if (!_ready) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (_showSetup) {
      return ShareSetup(onDone: _dismissSetup, guideOnly: _guideOnly);
    }
    final playlist = _playlist;
    if (playlist != null) {
      return PlaylistScreen(
        key: ValueKey(playlist),
        input: playlist,
        country: _country,
        onClose: () {
          _input.clear();
          _reset();
        },
      );
    }
    final song = _song;
    return Scaffold(
      appBar: AppBar(
        title: const SonggateBrand(),
        backgroundColor: Colors.transparent,
        actions: [
          IconButton(
            tooltip: t.settings,
            onPressed: _loading || _sharing ? null : _settings,
            icon: const Icon(Icons.settings_outlined),
          ),
        ],
      ),
      body: Stack(
        children: [
          if (song?.artworkUrl != null) _Backdrop(song!.artworkUrl!),
          SafeArea(
            child: Align(
              alignment: Alignment.topCenter,
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: contentMaxWidth),
                child: song == null
                    // The box in the middle, the share steps at the bottom,
                    // scrolling only when the screen is too small for both
                    ? CustomScrollView(
                        key: const ValueKey('input'),
                        slivers: [
                          SliverFillRemaining(
                            hasScrollBody: false,
                            child: Padding(
                              padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.stretch,
                                children: _start(t),
                              ),
                            ),
                          ),
                        ],
                      )
                    : ListView(
                        key: const ValueKey('result'),
                        padding: const EdgeInsets.fromLTRB(24, 8, 24, 24),
                        children: _result(song, t),
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _start(Messages t) {
    final source = sourceOf(_input.text);
    // Apple Podcasts links come from Apple's podcast hosts
    final sourceKind =
        RegExp(r'(?:podcasts|itunes)\.apple\.com/').hasMatch(_input.text)
        ? 'podcast'
        : 'song';
    final empty = _input.text.trim().isEmpty;
    return [
      const Spacer(),
      Container(
        padding: const EdgeInsets.fromLTRB(16, 6, 6, 6),
        decoration: BoxDecoration(
          color: const Color(0x0DFFFFFF),
          borderRadius: BorderRadius.circular(22),
          border: Border.all(color: hairlineStrong),
        ),
        child: Row(
          children: [
            SizedBox(
              width: 26,
              child: source == null
                  ? const Icon(Icons.link, color: muted, size: 22)
                  : ServiceLogo(source, size: 24),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: TextField(
                controller: _input,
                enabled: !_loading,
                onChanged: (_) => setState(() => _error = null),
                maxLength: 4096,
                maxLines: 2,
                minLines: 1,
                keyboardType: TextInputType.url,
                textInputAction: TextInputAction.go,
                autocorrect: false,
                decoration: InputDecoration(
                  hintText: t.linkHint,
                  hintStyle: const TextStyle(
                    color: Color(0xFF6E6C76),
                    fontSize: 15,
                  ),
                  counterText: '',
                  filled: false,
                  border: InputBorder.none,
                  enabledBorder: InputBorder.none,
                  focusedBorder: InputBorder.none,
                  disabledBorder: InputBorder.none,
                  contentPadding: const EdgeInsets.symmetric(vertical: 12),
                ),
                onSubmitted: (_) => _find(),
              ),
            ),
            const SizedBox(width: 8),
            empty
                ? OutlinedButton(
                    onPressed: _loading ? null : _paste,
                    child: Text(t.paste),
                  )
                : FilledButton(
                    onPressed: _loading ? null : _find,
                    child: Text(t.find),
                  ),
          ],
        ),
      ),
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 10, 0, 0),
        child: Semantics(
          liveRegion: true,
          child: _loading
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
                        t.searching,
                        style: const TextStyle(color: muted),
                      ),
                    ),
                  ],
                )
              : _error != null
              ? Text(_error!, style: const TextStyle(color: errorGlow))
              : source != null
              ? Text.rich(
                  TextSpan(
                    text: t.linkFrom,
                    children: [
                      TextSpan(
                        text: serviceName(source, sourceKind),
                        style: const TextStyle(
                          color: text,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  style: const TextStyle(color: muted),
                )
              : const SizedBox(height: 20),
        ),
      ),
      const Spacer(),
      const SizedBox(height: 24),
      _quicker(t),
    ];
  }

  /// Sharing from the music app in three steps, the fastest way in.
  Widget _quicker(Messages t) {
    Widget step(Widget icon, String label) => Expanded(
      child: Column(
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: raised,
              borderRadius: BorderRadius.circular(12),
            ),
            child: icon,
          ),
          const SizedBox(height: 6),
          Text(
            label,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 12, color: muted, height: 1.25),
          ),
        ],
      ),
    );
    const arrow = Padding(
      padding: EdgeInsets.only(top: 13),
      child: Icon(Icons.chevron_right, size: 18, color: Color(0xFF55545C)),
    );
    return Container(
      key: const ValueKey('quicker'),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
      decoration: BoxDecoration(
        color: surface,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: hairline),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            t.quicker,
            style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 14),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              step(const ServiceLogo('spotify', size: 24), t.stepOpen),
              arrow,
              step(
                Icon(
                  _isIOS ? Icons.ios_share : Icons.share,
                  size: 21,
                  color: text,
                ),
                t.stepShare,
              ),
              arrow,
              step(const SonggateMark(size: 30), t.stepPick),
            ],
          ),
          if (_isIOS)
            TextButton(
              onPressed: _loading ? null : _openGuide,
              child: Text(t.howToSetUp),
            )
          else
            const SizedBox(height: 4),
        ],
      ),
    );
  }

  List<Widget> _result(Song song, Messages t) {
    final theme = Theme.of(context);
    final social = ref.read(socialProvider);
    final message = _message(song);
    // A friend's service without podcasts leaves the message, see friendsMessage
    final shown = _services.where(servicesFor(song.kind).contains).toList();
    return [
      Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(10),
            child: SizedBox.square(
              dimension: 68,
              child: song.artworkUrl == null
                  ? ColoredBox(
                      color: raised,
                      child: Icon(
                        song.podcast ? Icons.podcasts : Icons.music_note,
                        size: 30,
                        color: muted,
                      ),
                    )
                  : Image.network(
                      song.artworkUrl!,
                      fit: BoxFit.cover,
                      errorBuilder: (_, _, _) =>
                          const ColoredBox(color: raised),
                    ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  song.title,
                  style: theme.textTheme.headlineMedium?.copyWith(fontSize: 26),
                ),
                if (song.artist.isNotEmpty)
                  Text(
                    song.artist,
                    style: const TextStyle(color: Color(0xCCF2F0EA)),
                  ),
                Text(
                  t.kindFrom(song.kind, serviceName(song.platform, song.kind)),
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
            onPressed: _sharing
                ? null
                : () {
                    _input.clear();
                    _reset();
                  },
            icon: const Icon(Icons.close, size: 18, color: muted),
          ),
        ],
      ),
      const SizedBox(height: 14),
      FriendsBar(
        selected: _chosen,
        services: _services,
        enabled: !_sharing,
        onChanged: _setPeople,
      ),
      const SizedBox(height: 12),
      LayoutBuilder(
        builder: (context, constraints) {
          final columns = constraints.maxWidth < 320 ? 1 : 2;
          final order = servicesFor(song.kind);
          return Column(
            children: [
              for (var row = 0; row < order.length; row += columns)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: IntrinsicHeight(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        for (final platform
                            in order.skip(row).take(columns)) ...[
                          Expanded(
                            child: _ServiceTile(
                              key: ValueKey('service-$platform'),
                              platform: platform,
                              kind: song.kind,
                              selected: _services.contains(platform),
                              found: song.found[platform] ?? false,
                              detail: _tileDetail(song, platform, social, t),
                              onTap: _sharing
                                  ? null
                                  : () => setState(() {
                                      _services = _services.contains(platform)
                                          ? _services
                                                .where(
                                                  (other) => other != platform,
                                                )
                                                .toList()
                                          : [..._services, platform];
                                      // No service left means everyone again
                                      if (_services.isEmpty) _chosen = [];
                                    }),
                            ),
                          ),
                          if (platform != order.skip(row).take(columns).last)
                            const SizedBox(width: 10),
                        ],
                      ],
                    ),
                  ),
                ),
            ],
          );
        },
      ),
      if (song.apps.isNotEmpty)
        Padding(
          padding: const EdgeInsets.only(bottom: 4),
          child: Wrap(
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 4,
            children: [
              Text('${t.otherApps}:', style: const TextStyle(color: muted)),
              for (final app in song.apps)
                TextButton(
                  key: ValueKey('app-${app.name}'),
                  style: TextButton.styleFrom(
                    foregroundColor: text,
                    padding: const EdgeInsets.symmetric(horizontal: 6),
                    minimumSize: const Size(0, 36),
                  ),
                  onPressed: () => launchUrl(
                    Uri.parse(app.url),
                    mode: LaunchMode.externalApplication,
                  ),
                  child: Text(
                    app.name,
                    style: const TextStyle(
                      decoration: TextDecoration.underline,
                    ),
                  ),
                ),
            ],
          ),
        ),
      Container(
        margin: const EdgeInsets.only(top: 8),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: const Color(0x40000000),
          borderRadius: BorderRadius.circular(18),
          border: Border.all(color: hairline),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SelectableText(message),
            const SizedBox(height: 14),
            LayoutBuilder(
              builder: (context, constraints) {
                final width = constraints.maxWidth < 300
                    ? constraints.maxWidth
                    : (constraints.maxWidth - 8) / 2;
                return Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    SizedBox(
                      width: width,
                      child: Builder(
                        builder: (context) => FilledButton.icon(
                          onPressed: _sharing
                              ? null
                              : () => _share(message, context),
                          icon: const Icon(Icons.ios_share, size: 18),
                          label: Text(t.share),
                        ),
                      ),
                    ),
                    SizedBox(
                      width: width,
                      child: OutlinedButton.icon(
                        onPressed: _sharing ? null : () => _copy(message),
                        icon: const Icon(Icons.copy, size: 18),
                        label: Text(t.copy),
                      ),
                    ),
                  ],
                );
              },
            ),
            for (final platform in shown)
              if (song.links[platform] case final link?)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      key: ValueKey('open-$platform'),
                      onPressed: _sharing ? null : () => _open(link),
                      icon: ServiceLogo(platform, kind: song.kind, size: 18),
                      label: Text(t.openIn(serviceName(platform, song.kind))),
                    ),
                  ),
                ),
          ],
        ),
      ),
      const PleasanceFooter(),
    ];
  }

  String _tileDetail(Song song, String platform, Social social, Messages t) {
    if (song.found[platform] != true) return t.searchOnly;
    final names = social.friends
        .where(
          (friend) =>
              _chosen.contains(friend.name) && friend.platform == platform,
        )
        .map((friend) => friend.name);
    if (names.isNotEmpty) return names.join(', ');
    return platform == song.platform ? t.source : t.found;
  }
}

/// The cover, blurred far behind the result, tints the page.
class _Backdrop extends StatelessWidget {
  final String url;
  const _Backdrop(this.url);

  @override
  Widget build(BuildContext context) => Positioned.fill(
    child: IgnorePointer(
      child: Opacity(
        opacity: 0.26,
        child: ImageFiltered(
          imageFilter: ImageFilter.blur(sigmaX: 60, sigmaY: 60),
          child: Image.network(
            url,
            // A tiny decode is enough under this much blur
            cacheWidth: 96,
            fit: BoxFit.cover,
            errorBuilder: (_, _, _) => const SizedBox(),
          ),
        ),
      ),
    ),
  );
}

/// A service in the message: tapped on its own or picked through friends.
class _ServiceTile extends StatelessWidget {
  final String platform;
  final String kind;
  final bool selected;
  final bool found;
  final String detail;
  final VoidCallback? onTap;
  const _ServiceTile({
    super.key,
    required this.platform,
    required this.kind,
    required this.selected,
    required this.found,
    required this.detail,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final tile = Container(
      padding: const EdgeInsets.fromLTRB(12, 14, 12, 14),
      decoration: BoxDecoration(
        color: selected ? const Color(0xEB24232A) : const Color(0x0FFFFFFF),
        borderRadius: BorderRadius.circular(selected ? 16.5 : 18),
        border: selected ? null : Border.all(color: hairline),
      ),
      child: Row(
        children: [
          ServiceLogo(platform, kind: kind, size: 26),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(right: 14),
                  child: Text(
                    serviceName(platform, kind),
                    maxLines: 2,
                    style: const TextStyle(
                      fontWeight: FontWeight.w600,
                      height: 1.2,
                    ),
                  ),
                ),
                Text(
                  detail,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(fontSize: 12, color: muted),
                ),
              ],
            ),
          ),
        ],
      ),
    );
    final checked = Stack(
      fit: StackFit.expand,
      children: [
        tile,
        Positioned(
          top: 8,
          right: 8,
          child: Container(
            width: 20,
            height: 20,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              color: selected ? raised : null,
              border: Border.all(
                color: selected
                    ? Theme.of(context).colorScheme.primary
                    : hairlineStrong,
              ),
            ),
            child: selected
                ? const Icon(Icons.check, size: 13, color: text)
                : null,
          ),
        ),
      ],
    );
    return Opacity(
      opacity: found ? 1 : 0.6,
      child: Semantics(
        button: true,
        toggled: selected,
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: selected
              ? Container(
                  padding: const EdgeInsets.all(1.5),
                  decoration: BoxDecoration(
                    gradient: bandGradient(glow),
                    borderRadius: BorderRadius.circular(18),
                  ),
                  child: checked,
                )
              : checked,
        ),
      ),
    );
  }
}
