import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:musiclink/app.dart';
import 'package:musiclink/core/api.dart';
import 'package:musiclink/core/messages.dart';
import 'package:musiclink/core/router.dart';
import 'package:musiclink/features/playlist/playlist.dart';
import 'package:url_launcher_platform_interface/url_launcher_platform_interface.dart';

import 'converter_test.dart' show FakeLauncher;

Map<String, dynamic> track(int i, {String artist = 'Artist'}) => {
  'title': 'Song $i',
  'artist': artist,
  'url': 'https://open.spotify.com/track/$i',
  'artworkUrl': null,
};

Map<String, dynamic> playlistJson(
  int count, {
  String platform = 'spotify',
  int? total,
}) => {
  'source': {
    'platform': platform,
    'id': '37i9dQZF1DXcBWIGoYBM5M',
    'country': 'DE',
    'url': 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    'title': 'All Out 90s',
    'owner': 'Spotify',
    'artworkUrl': null,
    'total': total ?? count,
  },
  'tracks': [for (var i = 1; i <= count; i++) track(i)],
  'truncated': total != null && total > count,
};

http.Response json(Object body, [int status = 200]) =>
    http.Response.bytes(utf8.encode(jsonEncode(body)), status);

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  const preferences = MethodChannel('org.musiclink.prototype/preferences');
  const share = MethodChannel('org.musiclink.prototype/share');
  final messenger =
      TestDefaultBinaryMessengerBinding.instance.defaultBinaryMessenger;
  String? savedTarget;

  setUp(() {
    savedTarget = null;
    TestWidgetsFlutterBinding.instance.platformDispatcher.localesTestValue =
        const [Locale('de', 'DE')];
    addTearDown(
      TestWidgetsFlutterBinding
          .instance
          .platformDispatcher
          .clearLocalesTestValue,
    );
    messenger.setMockMethodCallHandler(preferences, (call) async {
      if (call.method == 'getPlaylistTarget') return savedTarget;
      if (call.method == 'setPlaylistTarget') {
        savedTarget = call.arguments as String;
        return null;
      }
      return call.method == 'getSocial' ? null : <String, String>{};
    });
    messenger.setMockMethodCallHandler(share, (_) async => null);
  });
  tearDown(() {
    messenger.setMockMethodCallHandler(preferences, null);
    messenger.setMockMethodCallHandler(share, null);
  });

  group('mirrors of packages/shared', () {
    test('youtubePlaylistUrls splits into parts of 50 in order', () {
      expect(youtubePlaylistUrls([]), isEmpty);
      final ids = [for (var i = 0; i < 120; i++) 'id$i'];
      final urls = youtubePlaylistUrls(ids);
      expect(urls, hasLength(3));
      final listed = [
        for (final url in urls)
          Uri.parse(url).queryParameters['video_ids']!.split(','),
      ];
      expect(listed.map((part) => part.length), [50, 50, 20]);
      expect(listed.expand((part) => part), ids);
      expect(
        urls.first,
        startsWith('https://www.youtube.com/watch_videos?video_ids=id0,id1,'),
      );
    });

    test('playlistText numbers the songs and says where it was made', () {
      final playlist = Playlist.fromJson({
        'source': playlistJson(0)['source'],
        'tracks': [
          {
            'title': 'Get Lucky',
            'artist': 'Daft Punk',
            'url': 'https://open.spotify.com/track/1',
            'artworkUrl': null,
          },
          {
            'title': 'Intro',
            'artist': '',
            'url': 'https://open.spotify.com/track/2',
            'artworkUrl': null,
          },
        ],
        'truncated': false,
      });
      expect(
        playlistText(
          playlist,
          [
            'https://www.deezer.com/track/1',
            'https://www.deezer.com/search/Intro',
          ],
          'https://songgate.app',
          AppLocale.de,
        ),
        '1. Get Lucky – Daft Punk: https://www.deezer.com/track/1\n'
        '2. Intro: https://www.deezer.com/search/Intro\n\n'
        'Geteilt mit songgate.app',
      );
      expect(
        playlistText(playlist, [], 'https://songgate.app', AppLocale.en),
        contains('\n\nShared with songgate.app'),
      );
    });

    test('the share path is the one the API builds', () {
      expect(
        Playlist.fromJson(playlistJson(1)).sharePath,
        '/s/playlist/sp/37i9dQZF1DXcBWIGoYBM5M',
      );
      final apple = playlistJson(1, platform: 'appleMusic');
      (apple['source'] as Map)
        ..['country'] = 'US'
        ..['id'] = 'pl.u-d2b0L1ahkpGN';
      expect(
        Playlist.fromJson(apple).sharePath,
        '/s/playlist/am/us/pl.u-d2b0L1ahkpGN',
      );
    });

    test('youtubeVideoId reads only song links', () {
      expect(
        youtubeVideoId('https://music.youtube.com/watch?v=UijW9hGpnzc'),
        'UijW9hGpnzc',
      );
      expect(
        youtubeVideoId('https://music.youtube.com/search?q=UijW9hGpnzc'),
        isNull,
      );
    });
  });

  group('API', () {
    test('a playlist link is told apart by its code', () async {
      final api = Api(
        MockClient(
          (_) async => json({
            'error': 'Das ist eine Playlist.',
            'code': 'PLAYLIST',
          }, 422),
        ),
        'https://example.com',
      );
      await expectLater(
        api.song('https://open.spotify.com/playlist/x'),
        throwsA(isA<ApiException>().having((e) => e.code, 'code', 'PLAYLIST')),
      );
    });

    test('regression: an answer of the wrong shape is an invalid answer, not a hang', () async {
      final api = Api(
        MockClient((request) async => json({'results': null})),
        'https://example.com',
      );
      final invalid = throwsA(
        isA<ApiException>().having(
          (e) => e.message,
          'message',
          AppLocale.de.messages.invalidAnswer,
        ),
      );
      await expectLater(api.playlist('https://deezer.com/playlist/1'), invalid);
      await expectLater(
        api.matchTracks('deezer', [PlaylistTrack.fromJson(track(1))]),
        invalid,
      );
    });

    test('match posts JSON and a 429 carries Retry-After', () async {
      http.Request? sent;
      final api = Api(
        MockClient((request) async {
          sent = request;
          return http.Response(
            jsonEncode({'error': 'Pause', 'code': 'RATE_LIMITED'}),
            429,
            headers: {'retry-after': '7'},
          );
        }),
        'https://example.com',
      );
      await expectLater(
        api.matchTracks('deezer', [
          PlaylistTrack.fromJson(track(1)),
        ], country: 'AT'),
        throwsA(
          isA<ApiException>()
              .having((e) => e.status, 'status', 429)
              .having((e) => e.retryAfter, 'retryAfter', 7),
        ),
      );
      expect(sent!.url.path, '/api/v1/playlist/match');
      expect(sent!.headers['content-type'], startsWith('application/json'));
      expect(jsonDecode(sent!.body), {
        'target': 'deezer',
        'country': 'AT',
        'tracks': [
          {
            'title': 'Song 1',
            'artist': 'Artist',
            'url': 'https://open.spotify.com/track/1',
            'artworkUrl': null,
          },
        ],
      });
    });
  });

  group('playlist screen', () {
    final matchSizes = <int>[];
    final targets = <String>[];

    /// Every song is found, except every third, on any target.
    http.Response matchAnswer(http.Request request) {
      final body = jsonDecode(request.body) as Map<String, dynamic>;
      final tracks = body['tracks'] as List;
      matchSizes.add(tracks.length);
      targets.add(body['target'] as String);
      return json({
        'results': [
          for (final (i, t) in tracks.indexed)
            {
              'found':
                  int.parse((t as Map)['title'].toString().split(' ').last) %
                      3 !=
                  0,
              'url': body['target'] == 'youtubeMusic'
                  ? 'https://music.youtube.com/watch?v=${t['title'].toString().replaceAll(' ', '_')}$i'
                  : 'https://example.com/${body['target']}/${t['title']}',
            },
        ],
      });
    }

    Future<void> mount(
      WidgetTester tester,
      Future<http.Response> Function(http.Request) respond, {
      String? link = 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    }) async {
      matchSizes.clear();
      targets.clear();
      tester.view.physicalSize = const Size(1170, 2400);
      tester.view.devicePixelRatio = 3;
      addTearDown(tester.view.reset);
      await tester.pumpWidget(
        ProviderScope(
          overrides: [
            apiProvider.overrideWith(
              (ref) => Api(MockClient(respond), 'https://example.com'),
            ),
          ],
          child: const App(),
        ),
      );
      await tester.pumpAndSettle();
      if (link == null) return;
      await tester.enterText(find.byType(TextField), link);
      await tester.pump();
      await tester.tap(find.text('Finden'));
    }

    Future<http.Response> Function(http.Request) server(
      int count, {
      int? total,
      String platform = 'spotify',
    }) => (request) async {
      switch (request.url.path) {
        case '/api/v1/song':
          return json({'error': 'Playlist', 'code': 'PLAYLIST'}, 422);
        case '/api/v1/playlist':
          return json(playlistJson(count, total: total, platform: platform));
        default:
          return matchAnswer(request);
      }
    };

    testWidgets('a playlist link lists its songs on the first target', (
      tester,
    ) async {
      await mount(tester, server(60, total: 150));
      await tester.pumpAndSettle();
      expect(find.text('All Out 90s'), findsOneWidget);
      expect(
        find.text('Spotify · Playlist aus Spotify · 150 Songs'),
        findsOneWidget,
      );
      expect(
        find.text(
          'Spotify liefert öffentlich nur die ersten 60 von 150 Songs.',
        ),
        findsOneWidget,
      );
      // The source is no target, the first of the others is
      expect(find.byKey(const ValueKey('target-spotify')), findsNothing);
      expect(find.byKey(const ValueKey('target-appleMusic')), findsOneWidget);
      expect(targets.toSet(), {'appleMusic'});
      expect(matchSizes, [25, 25, 10]);
      expect(find.byKey(const ValueKey('track-0')), findsOneWidget);
      expect(find.text('Song 1'), findsOneWidget);
      // Long lists build only what is on screen
      expect(find.byKey(const ValueKey('track-59')), findsNothing);
      expect(
        find.textContaining(RegExp(r'\d+ von 60 auf Apple Music gefunden$')),
        findsOneWidget,
      );
      expect(find.text('Öffnen'), findsWidgets);
      expect(find.text('Nur Suche'), findsWidgets);
    });

    testWidgets('the last chosen target is kept and the default next time', (
      tester,
    ) async {
      await mount(tester, server(3));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byKey(const ValueKey('target-deezer')));
      await tester.tap(find.byKey(const ValueKey('target-deezer')));
      await tester.pumpAndSettle();
      expect(savedTarget, 'deezer');
      expect(targets.last, 'deezer');
      expect(find.textContaining('auf Deezer gefunden'), findsOneWidget);
    });

    testWidgets('a saved target is the default', (tester) async {
      savedTarget = 'tidal';
      await mount(tester, server(3));
      await tester.pumpAndSettle();
      expect(targets.toSet(), {'tidal'});
    });

    testWidgets('a saved target at the end of the chip row is in view', (
      tester,
    ) async {
      savedTarget = 'amazonMusic';
      await mount(tester, server(3));
      tester.view.physicalSize = const Size(960, 1800);
      await tester.pumpAndSettle();
      final chip = tester.getRect(
        find.byKey(const ValueKey('target-amazonMusic')),
      );
      expect(chip.left, greaterThanOrEqualTo(0));
      expect(chip.right, lessThanOrEqualTo(960 / 3));
    });

    testWidgets('Liste kopieren copies one numbered line per song', (
      tester,
    ) async {
      String? copied;
      messenger.setMockMethodCallHandler(SystemChannels.platform, (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String;
        }
        return null;
      });
      addTearDown(
        () => messenger.setMockMethodCallHandler(SystemChannels.platform, null),
      );
      await mount(tester, server(2));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const ValueKey('copy-list')));
      await tester.pumpAndSettle();
      expect(
        copied,
        '1. Song 1 – Artist: https://example.com/appleMusic/Song 1\n'
        '2. Song 2 – Artist: https://example.com/appleMusic/Song 2\n\n'
        'Geteilt mit localhost:3000',
      );
    });

    testWidgets('Liste kopieren waits until every song is looked at', (
      tester,
    ) async {
      final gate = Completer<void>();
      await mount(tester, (request) async {
        if (request.url.path == '/api/v1/playlist/match') await gate.future;
        return server(2)(request);
      });
      await tester.pump(const Duration(milliseconds: 50));
      await tester.pump(const Duration(milliseconds: 50));
      expect(
        tester
            .widget<OutlinedButton>(find.byKey(const ValueKey('copy-list')))
            .onPressed,
        isNull,
      );
      expect(
        find.text('0 von 2 auf Apple Music gefunden · 2 offen'),
        findsOneWidget,
      );
      gate.complete();
      await tester.pumpAndSettle();
      expect(
        tester
            .widget<OutlinedButton>(find.byKey(const ValueKey('copy-list')))
            .onPressed,
        isNotNull,
      );
    });

    testWidgets('a pause from the service is waited out, then it goes on', (
      tester,
    ) async {
      var calls = 0;
      await mount(tester, (request) async {
        if (request.url.path == '/api/v1/playlist/match' && ++calls == 1) {
          return http.Response(
            jsonEncode({'error': 'Pause', 'code': 'RATE_LIMITED'}),
            429,
            headers: {'retry-after': '3'},
          );
        }
        return server(2)(request);
      });
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text('Kurze Pause, die Dienste bremsen …'), findsOneWidget);
      await tester.pump(const Duration(seconds: 3));
      await tester.pumpAndSettle();
      expect(find.text('Kurze Pause, die Dienste bremsen …'), findsNothing);
      expect(calls, 2);
      expect(
        find.textContaining('von 2 auf Apple Music gefunden'),
        findsOneWidget,
      );
    });

    testWidgets(
      'regression: a pause without Retry-After is waited out too, not an error',
      (tester) async {
        var calls = 0;
        await mount(tester, (request) async {
          if (request.url.path == '/api/v1/playlist/match' && ++calls == 1) {
            return http.Response(
              jsonEncode({'error': 'Pause', 'code': 'RATE_LIMITED'}),
              429,
            );
          }
          return server(2)(request);
        });
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 100));
        expect(find.text('Kurze Pause, die Dienste bremsen …'), findsOneWidget);
        expect(find.text('Pause'), findsNothing);
        await tester.pump(const Duration(seconds: 5));
        await tester.pumpAndSettle();
        expect(calls, 2);
        expect(
          find.textContaining('von 2 auf Apple Music gefunden'),
          findsOneWidget,
        );
      },
    );

    testWidgets('picking another target ends the wait for the first', (
      tester,
    ) async {
      var calls = 0;
      await mount(tester, (request) async {
        if (request.url.path == '/api/v1/playlist/match' && ++calls == 1) {
          return http.Response(
            jsonEncode({'error': 'Pause', 'code': 'RATE_LIMITED'}),
            429,
            headers: {'retry-after': '60'},
          );
        }
        return server(2)(request);
      });
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.text('Kurze Pause, die Dienste bremsen …'), findsOneWidget);
      await tester.ensureVisible(find.byKey(const ValueKey('target-deezer')));
      await tester.tap(find.byKey(const ValueKey('target-deezer')));
      await tester.pumpAndSettle();
      expect(find.text('Kurze Pause, die Dienste bremsen …'), findsNothing);
      expect(targets.last, 'deezer');
      expect(find.textContaining('auf Deezer gefunden'), findsOneWidget);
    });

    testWidgets('a failed block can be tried again', (tester) async {
      var calls = 0;
      await mount(tester, (request) async {
        if (request.url.path == '/api/v1/playlist/match' && ++calls == 1) {
          return json({'error': 'Dienst gestört'}, 502);
        }
        return server(2)(request);
      });
      await tester.pumpAndSettle();
      expect(find.text('Dienst gestört'), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('match-retry')));
      await tester.pumpAndSettle();
      expect(find.text('Dienst gestört'), findsNothing);
      expect(find.text('2 von 2 auf Apple Music gefunden'), findsOneWidget);
      expect(
        find.textContaining('von 2 auf Apple Music gefunden'),
        findsOneWidget,
      );
    });

    testWidgets('an unreadable playlist shows the server text and a way back', (
      tester,
    ) async {
      await mount(tester, (request) async {
        if (request.url.path == '/api/v1/playlist') {
          return json({
            'error': 'Die Songs konnten nicht gelesen werden.',
            'code': 'PLAYLIST_UNREADABLE',
          }, 422);
        }
        return server(1)(request);
      });
      await tester.pumpAndSettle();
      expect(
        find.text('Die Songs konnten nicht gelesen werden.'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const ValueKey('playlist-close')));
      await tester.pumpAndSettle();
      expect(find.text('Einfügen'), findsOneWidget);
    });

    testWidgets('closing returns to the link field', (tester) async {
      await mount(tester, server(2));
      await tester.pumpAndSettle();
      await tester.tap(find.byTooltip('Anderer Link'));
      await tester.pumpAndSettle();
      expect(find.text('All Out 90s'), findsNothing);
      expect(find.text('Einfügen'), findsOneWidget);
    });

    testWidgets('YouTube Music plays the found songs in parts of 50', (
      tester,
    ) async {
      final launcher = FakeLauncher();
      UrlLauncherPlatform.instance = launcher;
      savedTarget = 'youtubeMusic';
      await mount(tester, server(120));
      await tester.pumpAndSettle();
      final found = [
        for (var i = 1; i <= 120; i++)
          if (i % 3 != 0) i,
      ].length;
      expect(found, greaterThan(50));
      await tester.tap(find.byKey(const ValueKey('play-0')));
      await tester.pumpAndSettle();
      expect(find.text('Abspielen, Teil 1 (1–50)'), findsOneWidget);
      expect(
        launcher.opened.first.$1,
        startsWith('https://www.youtube.com/watch_videos?video_ids='),
      );
      expect(
        Uri.parse(launcher.opened.first.$1).queryParameters['video_ids']!
            .split(','),
        hasLength(50),
      );
    });

    testWidgets('a narrow window keeps every control without overflow', (
      tester,
    ) async {
      savedTarget = 'youtubeMusic';
      await mount(tester, server(120));
      tester.view.physicalSize = const Size(960, 1800);
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('share-playlist')), findsOneWidget);
      expect(find.byKey(const ValueKey('copy-list')), findsOneWidget);
      expect(find.byKey(const ValueKey('play-0')), findsOneWidget);
      expect(tester.takeException(), isNull);
    });

    testWidgets('other targets have no play buttons', (tester) async {
      await mount(tester, server(3));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('play-0')), findsNothing);
    });

    testWidgets('a share page of a playlist opens the playlist screen', (
      tester,
    ) async {
      final inputs = <String?>[];
      await mount(tester, (request) async {
        final input = request.url.queryParameters['input'];
        if (input != null) inputs.add(input);
        return server(2)(request);
      }, link: null);
      ProviderScope.containerOf(tester.element(find.byType(App)))
          .read(routerProvider)
          .go('/s/playlist/sp/37i9dQZF1DXcBWIGoYBM5M?from=Lea&service=deezer');
      await tester.pumpAndSettle();
      expect(inputs.toSet(), {
        'http://localhost:3000/s/playlist/sp/37i9dQZF1DXcBWIGoYBM5M',
      });
      expect(find.text('All Out 90s'), findsOneWidget);
    });
  });
}
