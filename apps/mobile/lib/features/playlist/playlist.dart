import '../../core/messages.dart';

/// Songs per match request, the same as MATCH_MAX in packages/shared.
const matchMax = 25;

/// YouTube plays up to 50 videos as one temporary playlist.
const youtubePlayMax = 50;

/// A song of a playlist as the source service names it.
class PlaylistTrack {
  final String title;
  final String artist;
  final String url;
  final num? durationSeconds;
  final String? isrc;
  final String? artworkUrl;
  PlaylistTrack.fromJson(Map<String, dynamic> json)
    : title = json['title'] as String,
      artist = json['artist'] as String? ?? '',
      url = json['url'] as String,
      durationSeconds = json['durationSeconds'] as num?,
      isrc = json['isrc'] as String?,
      artworkUrl = json['artworkUrl'] as String?;

  /// The track as POST /playlist/match takes it.
  Map<String, Object?> toJson() => {
    'title': title,
    'artist': artist,
    'url': url,
    'durationSeconds': ?durationSeconds,
    'isrc': ?isrc,
    'artworkUrl': artworkUrl,
  };
}

/// One song found on the target service, or its search when [found] is false.
class TrackMatch {
  final bool found;
  final String url;
  const TrackMatch(this.found, this.url);
  TrackMatch.fromJson(Map<String, dynamic> json)
    : found = json['found'] as bool,
      url = json['url'] as String;
}

class Playlist {
  final String platform;
  final String id;
  final String country;
  final String title;
  final String? owner;
  final String? artworkUrl;

  /// What the playlist holds on the source, [tracks] may be fewer
  final int total;
  final List<PlaylistTrack> tracks;
  final bool truncated;
  Playlist.fromJson(Map<String, dynamic> json)
    : platform = (json['source'] as Map<String, dynamic>)['platform'] as String,
      id = (json['source'] as Map<String, dynamic>)['id'] as String,
      country = (json['source'] as Map<String, dynamic>)['country'] as String,
      title = (json['source'] as Map<String, dynamic>)['title'] as String,
      owner = (json['source'] as Map<String, dynamic>)['owner'] as String?,
      artworkUrl =
          (json['source'] as Map<String, dynamic>)['artworkUrl'] as String?,
      total = (json['source'] as Map<String, dynamic>)['total'] as int,
      tracks = [
        for (final track in json['tracks'] as List<dynamic>)
          PlaylistTrack.fromJson(track as Map<String, dynamic>),
      ],
      truncated = json['truncated'] as bool;

  /// The share page, the same as sharePath in apps/api/src/lib/music.ts.
  String get sharePath {
    final slug = const {
      'youtubeMusic': 'yt',
      'appleMusic': 'am',
      'spotify': 'sp',
      'deezer': 'dz',
      'tidal': 'td',
    }[platform];
    return platform == 'appleMusic'
        ? '/s/playlist/$slug/${country.toLowerCase()}/$id'
        : '/s/playlist/$slug/$id';
  }
}

/// The links that play [videoIds] as a temporary YouTube playlist, 50 at a
/// time. Same as youtubePlaylistUrls in packages/shared.
List<String> youtubePlaylistUrls(List<String> videoIds) => [
  for (var i = 0; i < videoIds.length; i += youtubePlayMax)
    'https://www.youtube.com/watch_videos?video_ids=${videoIds.skip(i).take(youtubePlayMax).join(',')}',
];

/// The video of a YouTube Music link to a song.
String? youtubeVideoId(String url) {
  final uri = Uri.tryParse(url);
  return uri != null && uri.path == '/watch' ? uri.queryParameters['v'] : null;
}

/// "Liste kopieren": one numbered line per song with its link on the target
/// service, then where it was made. [urls] are in the order of the tracks.
/// Same as playlistText in packages/shared.
String playlistText(
  Playlist playlist,
  List<String> urls,
  String origin,
  AppLocale locale,
) {
  final lines = [
    for (final (i, track) in playlist.tracks.indexed)
      '${i + 1}. ${track.artist.isEmpty ? track.title : '${track.title} – ${track.artist}'}: ${i < urls.length ? urls[i] : track.url}',
  ];
  return '${lines.join('\n')}\n\n${locale.messages.sharedWith} ${origin.replaceFirst(RegExp(r'^https?://'), '')}';
}
