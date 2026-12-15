import type { PlaylistTrack } from '@app/shared';
import { YTNodes } from 'youtubei.js';
import { z } from 'zod';
import { appleMusicToken } from './apple-music';
import { appleUrl, https, pageMeta, playlistCall, ResolutionError, youtube, YOUTUBE_VIDEO_ID, type MusicLink, type Session } from './providers';

// Reading a playlist from its source service. Spotify has no API for other people's playlists since
// February 2026, so its public embed page is read: it lists the first 100 songs and nothing else.

export type PlaylistData = { url: string; title: string; owner: string | null; artworkUrl: string | null; total: number; tracks: PlaylistTrack[] };
export type YouTubePlaylists = { playlist: (id: string, signal: AbortSignal) => Promise<Omit<PlaylistData, 'url' | 'total'>> };

// A page of a paged list stops after this many requests, whatever the service claims
const MAX_PAGES = 100;
const isrcCode = (value?: string) => value && /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(value) ? { isrc: value } : {};
const duration = (seconds?: number) => seconds !== undefined && seconds > 0 ? { durationSeconds: Math.round(seconds) } : {};
// A list whose items all fail to parse has a new format; single odd items are skipped
function items<T extends z.ZodType>(schema: T, list: unknown[]): z.infer<T>[] {
  const results = list.map(item => schema.safeParse(item));
  const failure = results.find(result => !result.success);
  if (failure && results.every(result => !result.success)) throw failure.error;
  return results.flatMap(result => result.success ? [result.data] : []);
}

const spotifyTrack = z.object({ uri: z.string(), title: z.string(), subtitle: z.string().default(''), duration: z.number().optional() });
const spotifyEmbed = z.object({ props: z.object({ pageProps: z.object({ state: z.object({ data: z.object({ entity: z.object({
  title: z.string(), subtitle: z.string().default(''),
  coverArt: z.object({ sources: z.array(z.object({ url: z.string() })) }).nullish(),
  trackList: z.array(z.unknown()),
}) }) }) }) }) });
// What the embed page says for a playlist that does not exist or is private
const spotifyEmbedError = z.object({ props: z.object({ pageProps: z.object({ status: z.number() }) }) });

export function spotifyEmbedPlaylist(html: string, id: string, songCount: string | undefined): PlaylistData {
  const json = JSON.parse(html.match(/<script id="__NEXT_DATA__" type="application\/json">(.*?)<\/script>/s)?.[1] ?? '');
  if (!spotifyEmbed.safeParse(json).success && spotifyEmbedError.safeParse(json).success) throw new ResolutionError('SOURCE_UNAVAILABLE');
  const entity = spotifyEmbed.parse(json).props.pageProps.state.data.entity;
  const tracks = items(spotifyTrack, entity.trackList).flatMap(track => {
    const trackId = track.uri.match(/^spotify:track:([A-Za-z0-9]{22})$/)?.[1];
    // Episodes and local files have no track page; the artists are separated by ", "
    return trackId && track.title.trim() ? [{
      title: track.title.trim(), artist: track.subtitle.replace(/, /g, ', ').trim(), url: `https://open.spotify.com/track/${trackId}`,
      ...duration(track.duration === undefined ? undefined : track.duration / 1000), artworkUrl: null,
    }] : [];
  });
  return {
    url: `https://open.spotify.com/playlist/${id}`, title: entity.title, owner: entity.subtitle || null, artworkUrl: https(entity.coverArt?.sources[0]?.url),
    // Skipped episodes and local files do not count as missing
    total: Math.max((Number(songCount) || 0) - (entity.trackList.length - tracks.length), tracks.length), tracks,
  };
}

const deezerPlaylist = z.object({ title: z.string(), creator: z.object({ name: z.string() }).optional(), picture_xl: z.string().optional() });
const deezerPage = z.object({ data: z.array(z.unknown()), total: z.number().optional() });
const deezerItem = z.object({
  title: z.string(), id: z.number(), isrc: z.string().optional(), duration: z.number().optional(),
  artist: z.object({ name: z.string() }).optional(), album: z.object({ cover_medium: z.string().optional() }).optional(),
});
// Deezer answers every error with status 200; 4 is the quota
function deezerBody(body: unknown) {
  const error = z.object({ error: z.object({ code: z.number() }) }).safeParse(body);
  if (error.success) throw new ResolutionError(error.data.error.code === 4 ? 'RATE_LIMITED' : 'SOURCE_UNAVAILABLE');
  return body;
}

async function deezerTracks(id: string, { get }: Session) {
  const tracks: PlaylistTrack[] = [];
  let total = Infinity;
  for (let page = 0; page < MAX_PAGES && tracks.length < total; page++) {
    const body = deezerPage.parse(deezerBody(await get(`https://api.deezer.com/playlist/${id}/tracks`, { index: String(page * 100), limit: '100' })));
    total = body.total ?? 0;
    if (!body.data.length) break;
    tracks.push(...items(deezerItem, body.data).flatMap(track => track.title.trim() ? [{
      title: track.title.trim(), artist: track.artist?.name.trim() ?? '', url: `https://www.deezer.com/track/${track.id}`,
      ...isrcCode(track.isrc), ...duration(track.duration), artworkUrl: https(track.album?.cover_medium),
    }] : []));
  }
  return tracks;
}

const applePlaylist = z.object({ data: z.array(z.object({
  attributes: z.object({ name: z.string(), curatorName: z.string().optional(), artwork: z.object({ url: z.string() }).optional() }),
  relationships: z.object({ tracks: z.object({ data: z.array(z.unknown()), next: z.string().optional() }) }),
})) });
const appleTrackPage = z.object({ data: z.array(z.unknown()), next: z.string().optional() });
const appleItem = z.object({ type: z.literal('songs'), attributes: z.object({
  name: z.string(), artistName: z.string().default(''), url: z.string(), durationInMillis: z.number().optional(),
  isrc: z.string().optional(), artwork: z.object({ url: z.string() }).optional(),
}) });
const appleArtwork = (url?: string) => https(url?.replace('{w}x{h}', '300x300'));

function appleTracks(list: unknown[]): PlaylistTrack[] {
  return items(appleItem, list).flatMap(({ attributes: song }) => {
    const url = appleUrl(song.url, true);
    return url && song.name.trim() ? [{
      title: song.name.trim(), artist: song.artistName.trim(), url, ...isrcCode(song.isrc),
      ...duration(song.durationInMillis === undefined ? undefined : song.durationInMillis / 1000), artworkUrl: appleArtwork(song.artwork?.url),
    }] : [];
  });
}

async function applePlaylistData(link: MusicLink, { request }: Session): Promise<Omit<PlaylistData, 'url' | 'total'>> {
  const token = await appleMusicToken();
  // Catalogue playlists need the MusicKit key
  if (!token) throw new ResolutionError('PLAYLIST_UNSUPPORTED');
  const headers = { authorization: `Bearer ${token}` };
  const root = `https://api.music.apple.com/v1/catalog/${link.country.toLowerCase()}/playlists/${link.id}`;
  const first = applePlaylist.parse(await (await request(root, { include: 'tracks' }, headers)).json()).data[0];
  if (!first) throw new ResolutionError('SOURCE_UNAVAILABLE');
  const tracks = appleTracks(first.relationships.tracks.data);
  // next is a path with the offset in its query
  let next = first.relationships.tracks.next;
  for (let page = 0; next && page < MAX_PAGES; page++) {
    const url = new URL(next, 'https://api.music.apple.com');
    const body = appleTrackPage.parse(await (await request(`https://api.music.apple.com${url.pathname}`, Object.fromEntries(url.searchParams), headers)).json());
    tracks.push(...appleTracks(body.data));
    next = body.next;
  }
  return { title: first.attributes.name, owner: first.attributes.curatorName || null, artworkUrl: appleArtwork(first.attributes.artwork?.url), tracks };
}

export const youtubePlaylists: YouTubePlaylists = {
  async playlist(id, signal) {
    const client = await youtube(signal);
    let page = await client.music.getPlaylist(id);
    const header = page.header?.is(YTNodes.MusicResponsiveHeader)
      ? { title: page.header.title.toString(), owner: page.header.strapline_text_one.text, artworkUrl: page.header.thumbnail?.contents[0]?.url }
      : page.header?.is(YTNodes.MusicDetailHeader)
        ? { title: page.header.title.toString(), owner: page.header.author?.name, artworkUrl: page.header.thumbnails[0]?.url }
        : null;
    if (!header) throw new ResolutionError('SOURCE_UNAVAILABLE');
    const tracks: PlaylistTrack[] = [];
    for (let continuation = 0; ; continuation++) {
      for (const item of page.items.filterType(YTNodes.MusicResponsiveListItem)) {
        const title = item.title?.trim();
        // The second column names the artists; a removed video has no ID or title
        if (item.id && YOUTUBE_VIDEO_ID.test(item.id) && title) {
          tracks.push({ title, artist: item.flex_columns[1]?.title.toString().trim() ?? '', url: `https://music.youtube.com/watch?v=${item.id}`, ...duration(item.duration?.seconds), artworkUrl: https(item.thumbnails?.[0]?.url) });
        }
      }
      if (!page.has_continuation || continuation >= MAX_PAGES) break;
      page = await page.getContinuation();
    }
    return { title: header.title, owner: header.owner || null, artworkUrl: https(header.artworkUrl), tracks };
  },
};

export function loadPlaylist(link: MusicLink, current: Session, youtubeMusic: YouTubePlaylists): Promise<PlaylistData> {
  const { signal } = current;
  return playlistCall(link.platform, signal, async () => {
    if (link.platform === 'spotify') {
      // The embed page lists the songs, the normal page knows how many there are
      const [embed, page] = await Promise.all([current.spotifyPage(`embed/playlist/${link.id}`), current.spotifyPage(`playlist/${link.id}`).catch(() => '')]);
      return spotifyEmbedPlaylist(embed, link.id, pageMeta(page, 'music:song_count'));
    }
    if (link.platform === 'deezer') {
      const playlist = deezerPlaylist.parse(deezerBody(await current.get(`https://api.deezer.com/playlist/${link.id}`, {})));
      const tracks = await deezerTracks(link.id, current);
      return { url: `https://www.deezer.com/playlist/${link.id}`, title: playlist.title, owner: playlist.creator?.name || null, artworkUrl: https(playlist.picture_xl), total: tracks.length, tracks };
    }
    if (link.platform === 'appleMusic') {
      const playlist = await applePlaylistData(link, current);
      return { ...playlist, url: `https://music.apple.com/${link.country.toLowerCase()}/playlist/${link.id}`, total: playlist.tracks.length };
    }
    if (link.platform === 'youtubeMusic') {
      const playlist = await youtubeMusic.playlist(link.id, signal);
      return { ...playlist, url: `https://music.youtube.com/playlist?list=${link.id}`, total: playlist.tracks.length };
    }
    // TIDAL's API offers no playlist a client credentials token may read
    throw new ResolutionError('PLAYLIST_UNSUPPORTED');
  });
}
