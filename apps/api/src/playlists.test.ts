import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from 'bun:test';
import fc from 'fast-check';
import * as monitoring from './monitoring';
import { playlistMatchSchema, playlistSchema, playlistText, sourceLink, youtubePlaylistUrls, YOUTUBE_PLAY_MAX, type Playlist, type PlaylistTrack } from '@app/shared';
import { createApp } from './app';
import * as appleMusic from './lib/apple-music';
import { matchTracks, musicSource, readPlaylist, resolve, resolveAll, sharePath, type MusicSearch } from './lib/music';
import { spotifyEmbedPlaylist, type YouTubePlaylists } from './lib/playlists';
import { ResolutionError, type Fetch } from './lib/providers';
import { youtubePodcasts } from './lib/podcasts';

const diagnostics = spyOn(monitoring, 'captureMessage').mockImplementation(() => 'test');
spyOn(youtubePodcasts, 'episode').mockImplementation(async () => null);
afterEach(() => diagnostics.mockClear());
afterAll(() => diagnostics.mockRestore());

const spotifyId = '37i9dQZF1DXbTxeAdrVG2l';
const spotifyUrl = `https://open.spotify.com/playlist/${spotifyId}`;
const services = (routes: Record<string, (url: URL, init: RequestInit) => unknown>): Fetch => async (url, init) => {
  const route = routes[`${url.hostname}${url.pathname}`];
  if (!route) throw new Error(`unexpected ${url}`);
  const body = route(url, init);
  return body instanceof Response ? body : Response.json(body);
};
const noCalls: Fetch = async url => { throw new Error(`unexpected ${url}`); };

describe('playlist links', () => {
  test.each([
    [spotifyUrl, { kind: 'playlist', platform: 'spotify', id: spotifyId, country: '' }, `/s/playlist/sp/${spotifyId}`],
    [`https://open.spotify.com/intl-de/playlist/${spotifyId}?si=abc`, { kind: 'playlist', platform: 'spotify', id: spotifyId, country: '' }, `/s/playlist/sp/${spotifyId}`],
    ['https://www.deezer.com/de/playlist/1479458365', { kind: 'playlist', platform: 'deezer', id: '1479458365', country: '' }, '/s/playlist/dz/1479458365'],
    ['https://deezer.com/playlist/1479458365', { kind: 'playlist', platform: 'deezer', id: '1479458365', country: '' }, '/s/playlist/dz/1479458365'],
    ['https://music.apple.com/de/playlist/todays-hits/pl.f4d106fed2bd41149aaacabb233eb5eb', { kind: 'playlist', platform: 'appleMusic', id: 'pl.f4d106fed2bd41149aaacabb233eb5eb', country: 'DE' }, '/s/playlist/am/de/pl.f4d106fed2bd41149aaacabb233eb5eb'],
    ['https://music.apple.com/us/playlist/mix/pl.u-d2b0L1ahkpGN', { kind: 'playlist', platform: 'appleMusic', id: 'pl.u-d2b0L1ahkpGN', country: 'US' }, '/s/playlist/am/us/pl.u-d2b0L1ahkpGN'],
    ['https://music.apple.com/us/playlist/pl.u-d2b0L1ahkpGN', { kind: 'playlist', platform: 'appleMusic', id: 'pl.u-d2b0L1ahkpGN', country: 'US' }, '/s/playlist/am/us/pl.u-d2b0L1ahkpGN'],
    ['https://music.youtube.com/playlist?list=RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs', { kind: 'playlist', platform: 'youtubeMusic', id: 'RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs', country: '' }, '/s/playlist/yt/RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs'],
    ['https://music.youtube.com/browse/VLRDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs', { kind: 'playlist', platform: 'youtubeMusic', id: 'RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs', country: '' }, '/s/playlist/yt/RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs'],
    ['https://tidal.com/browse/playlist/36ea71a8-445e-41a4-82ab-6628c581535d', { kind: 'playlist', platform: 'tidal', id: '36ea71a8-445e-41a4-82ab-6628c581535d', country: '' }, '/s/playlist/td/36ea71a8-445e-41a4-82ab-6628c581535d'],
    ['https://listen.tidal.com/playlist/36ea71a8-445e-41a4-82ab-6628c581535d', { kind: 'playlist', platform: 'tidal', id: '36ea71a8-445e-41a4-82ab-6628c581535d', country: '' }, '/s/playlist/td/36ea71a8-445e-41a4-82ab-6628c581535d'],
  ] as const)('accepts %s', (input, source, path) => {
    expect(musicSource(input)).toEqual(source);
    expect(sharePath(source)).toBe(path);
  });

  test.each([
    'https://open.spotify.com/playlist/short', 'https://www.deezer.com/playlist/abc', 'https://music.apple.com/de/playlist/x/notapl',
    'https://music.apple.com/library/playlist/pl.u-d2b0L1ahkpGN', 'https://tidal.com/playlist/1', 'https://music.youtube.com/playlist?list=RDnothing',
  ])('rejects %s', input => expect(() => musicSource(input)).toThrow());

  test('a YouTube PL list stays a podcast until YouTube Music says otherwise, and share paths lead back to it', () => {
    expect(musicSource('https://music.youtube.com/browse/VLPLdMrbgYfVl-s16D_iT2BJCJ90pWtTO1A4')).toMatchObject({ kind: 'podcast', id: 'PLdMrbgYfVl-s16D_iT2BJCJ90pWtTO1A4' });
    expect(sourceLink('playlist/yt/PLdMrbgYfVl-s16D_iT2BJCJ90pWtTO1A4')).toBe('https://music.youtube.com/playlist?list=PLdMrbgYfVl-s16D_iT2BJCJ90pWtTO1A4');
    expect(sourceLink('playlist/am/de/pl.u-x')).toBe('https://music.apple.com/de/playlist/pl.u-x');
    expect(sourceLink('playlist/sp/a/b')).toBeUndefined();
  });

  test.each([resolve, resolveAll] as const)('song lookups answer PLAYLIST without any request', async lookup => {
    for (const input of [spotifyUrl, 'https://www.deezer.com/playlist/1479458365', 'https://tidal.com/browse/playlist/36ea71a8-445e-41a4-82ab-6628c581535d']) {
      await expect(lookup({ input, target: 'appleMusic', country: 'DE' }, { fetcher: noCalls })).rejects.toMatchObject({ code: 'PLAYLIST' });
    }
  });

  test('a song link is no playlist', async () => {
    await expect(readPlaylist({ input: 'https://www.deezer.com/track/67238735', country: 'DE' }, { fetcher: noCalls })).rejects.toMatchObject({ code: 'INVALID_LINK' });
  });
});

const embedPage = (data: unknown) => `<html><script id="__NEXT_DATA__" type="application/json">${JSON.stringify(data)}</script></html>`;
const embedData = (trackList: unknown[], extra: object = {}) => ({ props: { pageProps: { state: { data: { entity: {
  type: 'playlist', title: 'All Out 90s', subtitle: 'Spotify', coverArt: { sources: [{ url: 'https://i.scdn.co/image/cover' }] }, trackList, ...extra,
} } } } } });
const spotifyTracks = [
  { uri: 'spotify:track:5EQzuYfTZt7B2LqlvTF49l', title: 'It’s All Coming Back to Me Now', subtitle: 'Céline Dion', duration: 456866, entityType: 'track' },
  { uri: 'spotify:track:27QvYgBk0CHOVHthWnkuWt', title: 'Get Lucky', subtitle: 'Daft Punk, Pharrell Williams', duration: 248000, entityType: 'track' },
  { uri: 'spotify:episode:5UxOyOLAC4usAfIblpKROk', title: 'An episode', subtitle: 'A show', duration: 1000, entityType: 'episode' },
  { uri: 'spotify:local:::Untitled:1', title: '', subtitle: '', duration: 1000 },
];
const spotifyFetcher = (embed: string, page = '<meta name="music:song_count" content="150"/>'): Fetch => services({
  [`open.spotify.com/embed/playlist/${spotifyId}`]: () => new Response(embed),
  [`open.spotify.com/playlist/${spotifyId}`]: () => new Response(page),
});

describe('Spotify', () => {
  test('reads the embed page, the song count from the normal page, and says the list is cut', async () => {
    const playlist = await readPlaylist({ input: `https://open.spotify.com/intl-de/playlist/${spotifyId}?si=x`, country: 'AT' }, { fetcher: spotifyFetcher(embedPage(embedData(spotifyTracks))) });
    expect(playlistSchema.parse(playlist)).toEqual(playlist);
    expect(playlist).toEqual({
      source: { platform: 'spotify', id: spotifyId, country: 'AT', url: spotifyUrl, title: 'All Out 90s', owner: 'Spotify', artworkUrl: 'https://i.scdn.co/image/cover', total: 148 },
      tracks: [
        { title: 'It’s All Coming Back to Me Now', artist: 'Céline Dion', url: 'https://open.spotify.com/track/5EQzuYfTZt7B2LqlvTF49l', durationSeconds: 457, artworkUrl: null },
        { title: 'Get Lucky', artist: 'Daft Punk, Pharrell Williams', url: 'https://open.spotify.com/track/27QvYgBk0CHOVHthWnkuWt', durationSeconds: 248, artworkUrl: null },
      ],
      truncated: true,
    });
  });

  test('regression: a short list with episodes is not called cut', async () => {
    const page = '<meta name="music:song_count" content="4"/>';
    const playlist = await readPlaylist({ input: spotifyUrl, country: 'DE' }, { fetcher: spotifyFetcher(embedPage(embedData(spotifyTracks)), page) });
    expect(playlist.source.total).toBe(2);
    expect(playlist.truncated).toBe(false);
  });

  test('without the normal page the total is what the embed holds', async () => {
    const fetcher = services({ [`open.spotify.com/embed/playlist/${spotifyId}`]: () => new Response(embedPage(embedData(spotifyTracks))) });
    const playlist = await readPlaylist({ input: spotifyUrl, country: 'DE' }, { fetcher: async (url, init) => url.pathname.startsWith('/embed') ? fetcher(url, init) : new Response('', { status: 500 }) });
    expect(playlist.source.total).toBe(2);
    expect(playlist.truncated).toBe(false);
  });

  test('an unavailable playlist and an empty one', async () => {
    const error = embedPage({ props: { pageProps: { status: 500, title: 'Page not available' } } });
    await expect(readPlaylist({ input: spotifyUrl, country: 'DE' }, { fetcher: spotifyFetcher(error) })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
    await expect(readPlaylist({ input: spotifyUrl, country: 'DE' }, { fetcher: spotifyFetcher(embedPage(embedData([]))) })).rejects.toMatchObject({ code: 'NO_MATCH' });
    expect(diagnostics).not.toHaveBeenCalled();
  });

  test.each([
    ['no data script', '<html></html>'],
    ['another structure', embedPage({ props: { pageProps: { state: { data: { entity: { name: 'All Out 90s', tracks: [] } } } } } })],
    ['another track format', embedPage(embedData([{ id: 1 }, { id: 2 }]))],
  ])('%s is reported and ends as PLAYLIST_UNREADABLE', async (_, page) => {
    await expect(readPlaylist({ input: spotifyUrl, country: 'DE' }, { fetcher: spotifyFetcher(page) })).rejects.toMatchObject({ code: 'PLAYLIST_UNREADABLE' });
    expect(diagnostics.mock.calls).toEqual([['Playlist read failure', { level: 'warning', tags: { provider: 'spotify' } }]]);
  });

  test('one odd item among good ones is skipped without a report', () => {
    expect(spotifyEmbedPlaylist(embedPage(embedData([{ id: 1 }, spotifyTracks[0]])), spotifyId, undefined).tracks).toHaveLength(1);
    expect(diagnostics).not.toHaveBeenCalled();
  });
});

describe('Deezer', () => {
  const item = (id: number) => ({ id, title: `Song ${id}`, readable: true, isrc: 'USAT22604492', duration: 198, artist: { name: 'Ashe' }, album: { cover_medium: 'https://cdn-images.dzcdn.net/cover.jpg' } });
  test('reads every page of tracks with ISRC and cover', async () => {
    const indexes: string[] = [];
    const fetcher = services({
      'api.deezer.com/playlist/1479458365': () => ({ id: 1479458365, title: 'Happy Hits', creator: { name: 'Alexandre' }, picture_xl: 'https://cdn-images.dzcdn.net/playlist.jpg', tracks: { data: [] } }),
      'api.deezer.com/playlist/1479458365/tracks': url => {
        indexes.push(url.searchParams.get('index')!);
        const from = Number(url.searchParams.get('index'));
        return { data: Array.from({ length: Math.min(100, 230 - from) }, (_, i) => item(from + i + 1)), total: 230 };
      },
    });
    const playlist = await readPlaylist({ input: 'https://www.deezer.com/de/playlist/1479458365', country: 'DE' }, { fetcher });
    expect(indexes).toEqual(['0', '100', '200']);
    expect(playlist.source).toEqual({ platform: 'deezer', id: '1479458365', country: 'DE', url: 'https://www.deezer.com/playlist/1479458365', title: 'Happy Hits', owner: 'Alexandre', artworkUrl: 'https://cdn-images.dzcdn.net/playlist.jpg', total: 230 });
    expect(playlist.tracks).toHaveLength(230);
    expect(playlist.truncated).toBe(false);
    expect(playlist.tracks[0]).toEqual({ title: 'Song 1', artist: 'Ashe', url: 'https://www.deezer.com/track/1', isrc: 'USAT22604492', durationSeconds: 198, artworkUrl: 'https://cdn-images.dzcdn.net/cover.jpg' });
  });

  test('a private playlist, the quota and a changed answer', async () => {
    const answer = (body: unknown) => services({ 'api.deezer.com/playlist/1': () => body });
    await expect(readPlaylist({ input: 'https://www.deezer.com/playlist/1', country: 'DE' }, { fetcher: answer({ error: { type: 'DataException', message: 'no data', code: 800 } }) })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
    await expect(readPlaylist({ input: 'https://www.deezer.com/playlist/1', country: 'DE' }, { fetcher: answer({ error: { type: 'Exception', message: 'Quota limit exceeded', code: 4 } }) })).rejects.toMatchObject({ code: 'RATE_LIMITED' });
    await expect(readPlaylist({ input: 'https://www.deezer.com/playlist/1', country: 'DE' }, { fetcher: answer({ name: 'x' }) })).rejects.toMatchObject({ code: 'PLAYLIST_UNREADABLE' });
    expect(diagnostics.mock.calls).toEqual([['Playlist read failure', { level: 'warning', tags: { provider: 'deezer' } }]]);
  });
});

describe('Apple Music', () => {
  const token = spyOn(appleMusic, 'appleMusicToken');
  afterAll(() => token.mockRestore());
  const link = 'https://music.apple.com/de/playlist/todays-hits/pl.f4d106fed2bd41149aaacabb233eb5eb';
  const song = (id: number) => ({ id: String(id), type: 'songs', attributes: {
    name: `Song ${id}`, artistName: 'Ashe', url: `https://music.apple.com/de/album/song/${id}00?i=${id}`, durationInMillis: 198000, isrc: 'USAT22604492',
    artwork: { url: 'https://is1-ssl.mzstatic.com/image/{w}x{h}bb.jpg' },
  } });

  test('without the key the playlist cannot be read', async () => {
    token.mockImplementation(async () => null);
    await expect(readPlaylist({ input: link, country: 'DE' }, { fetcher: noCalls })).rejects.toMatchObject({ code: 'PLAYLIST_UNSUPPORTED' });
  });

  describe('with the key', () => {
    beforeAll(() => { token.mockImplementation(async () => 'developer-token'); });

    test('reads the first tracks and follows next', async () => {
      const fetcher = services({
        'api.music.apple.com/v1/catalog/de/playlists/pl.f4d106fed2bd41149aaacabb233eb5eb': (url, init) => {
          expect(url.searchParams.get('include')).toBe('tracks');
          expect((init.headers as Record<string, string>).authorization).toBe('Bearer developer-token');
          return { data: [{ id: 'pl.f4d106fed2bd41149aaacabb233eb5eb', attributes: { name: 'Today’s Hits', curatorName: 'Apple Music Pop', artwork: { url: 'https://is1-ssl.mzstatic.com/image/{w}x{h}bb.jpg' } },
            relationships: { tracks: { data: [song(1), { id: 'v', type: 'music-videos', attributes: {} }, song(2)], next: '/v1/catalog/de/playlists/pl.f4d106fed2bd41149aaacabb233eb5eb/tracks?offset=100' } } }] };
        },
        'api.music.apple.com/v1/catalog/de/playlists/pl.f4d106fed2bd41149aaacabb233eb5eb/tracks': url => {
          expect(url.searchParams.get('offset')).toBe('100');
          return { data: [song(3)] };
        },
      });
      const playlist = await readPlaylist({ input: link, country: 'US' }, { fetcher });
      expect(playlistSchema.parse(playlist)).toEqual(playlist);
      expect(playlist.source).toEqual({ platform: 'appleMusic', id: 'pl.f4d106fed2bd41149aaacabb233eb5eb', country: 'DE', url: 'https://music.apple.com/de/playlist/pl.f4d106fed2bd41149aaacabb233eb5eb', title: 'Today’s Hits', owner: 'Apple Music Pop', artworkUrl: 'https://is1-ssl.mzstatic.com/image/300x300bb.jpg', total: 3 });
      expect(playlist.tracks.map(track => track.title)).toEqual(['Song 1', 'Song 2', 'Song 3']);
      expect(playlist.tracks[0]).toEqual({ title: 'Song 1', artist: 'Ashe', url: 'https://music.apple.com/de/album/song/100?i=1', isrc: 'USAT22604492', durationSeconds: 198, artworkUrl: 'https://is1-ssl.mzstatic.com/image/300x300bb.jpg' });
    });

    test('an unknown playlist', async () => {
      await expect(readPlaylist({ input: link, country: 'DE' }, { fetcher: async () => new Response('', { status: 404 }) })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
    });
  });
});

describe('YouTube Music', () => {
  const id = 'RDCLAK5uy_kmPRjHDECIcuVwnKsx2Ng7fyNgFKWNJFs';
  const read = (playlists: YouTubePlaylists, input = `https://music.youtube.com/playlist?list=${id}`) => readPlaylist({ input, country: 'DE' }, { playlists, fetcher: noCalls });
  const track: PlaylistTrack = { title: 'BELLAKEO', artist: 'Peso Pluma & Anitta', url: 'https://music.youtube.com/watch?v=fOT0BUpITw8', durationSeconds: 235, artworkUrl: 'https://i.ytimg.com/vi/fOT0BUpITw8/hqdefault.jpg' };

  test('a playlist', async () => {
    const playlist = await read({ playlist: async got => { expect(got).toBe(id); return { title: 'Popular', owner: 'YouTube Music', artworkUrl: 'https://yt3.googleusercontent.com/a', tracks: [track] }; } });
    expect(playlist).toEqual({ source: { platform: 'youtubeMusic', id, country: 'DE', url: `https://music.youtube.com/playlist?list=${id}`, title: 'Popular', owner: 'YouTube Music', artworkUrl: 'https://yt3.googleusercontent.com/a', total: 1 }, tracks: [track], truncated: false });
  });

  test('a PL list is read as a playlist here, without asking for a podcast', async () => {
    const playlist = await read({ playlist: async got => { expect(got).toBe('PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI'); return { title: 'Hits', owner: null, artworkUrl: null, tracks: [track] }; } }, 'https://www.youtube.com/playlist?list=PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI');
    expect(playlist.source).toMatchObject({ platform: 'youtubeMusic', id: 'PLFgquLnL59alCl_2TQvOiD5Vgm1hCaGSI', owner: null });
  });

  test('an empty one and an unavailable one', async () => {
    await expect(read({ playlist: async () => ({ title: 'x', owner: null, artworkUrl: null, tracks: [] }) })).rejects.toMatchObject({ code: 'NO_MATCH' });
    await expect(read({ playlist: async () => { throw new ResolutionError('SOURCE_UNAVAILABLE'); } })).rejects.toMatchObject({ code: 'SOURCE_UNAVAILABLE' });
  });
});

test('TIDAL playlists are not readable yet', async () => {
  await expect(readPlaylist({ input: 'https://tidal.com/browse/playlist/36ea71a8-445e-41a4-82ab-6628c581535d', country: 'DE' }, { fetcher: noCalls })).rejects.toMatchObject({ code: 'PLAYLIST_UNSUPPORTED' });
});

describe('matching songs on one service', () => {
  const track = (n: number, extra: Partial<PlaylistTrack> = {}): PlaylistTrack => ({ title: `Song ${n}`, artist: 'Ashe', url: `https://open.spotify.com/track/${String(n).padStart(22, '0')}`, durationSeconds: 198, artworkUrl: null, ...extra });
  const deezerTrack = (id: number, title: string) => ({ id, title, readable: true, duration: 198, artist: { name: 'Ashe' } });

  test('an ISRC finds the recording without a text search, the rest is searched by text', async () => {
    const results = await matchTracks({ target: 'deezer', country: 'DE', tracks: [track(1, { isrc: 'USAT22604492' }), track(2), track(3)] }, { fetcher: services({
      'api.deezer.com/track/isrc:USAT22604492': () => deezerTrack(10, 'Other title'),
      'api.deezer.com/search': url => ({ data: url.searchParams.get('q')!.includes('Song 2') ? [deezerTrack(20, 'Song 2')] : [] }),
    }) });
    expect(results).toEqual([
      { found: true, url: 'https://www.deezer.com/track/10' },
      { found: true, url: 'https://www.deezer.com/track/20' },
      { found: false, url: 'https://www.deezer.com/search/Ashe%20Song%203' },
    ]);
  });

  test('YouTube Music matches by title, artist and duration through one search per song', async () => {
    const queries: string[] = [];
    const search: MusicSearch = async query => {
      queries.push(query);
      return [{ id: 'aaaaaaaaaaa', title: 'Song 1', artists: ['Ashe'], durationSeconds: 199, artworkUrl: null }, { id: 'bbbbbbbbbbb', title: 'Song 1', artists: ['Ashe'], durationSeconds: 300, artworkUrl: null }];
    };
    const results = await matchTracks({ target: 'youtubeMusic', country: 'DE', tracks: [track(1), track(2)] }, { search, fetcher: noCalls });
    expect(queries.toSorted()).toEqual(['Ashe Song 1', 'Ashe Song 2']);
    expect(results).toEqual([{ found: true, url: 'https://music.youtube.com/watch?v=aaaaaaaaaaa' }, { found: false, url: 'https://music.youtube.com/search?q=Ashe+Song+2' }]);
  });

  test('a song whose lookup breaks is null, a rate limit ends the call', async () => {
    const broken = await matchTracks({ target: 'deezer', country: 'DE', tracks: [track(1), track(2)] }, { fetcher: services({
      'api.deezer.com/search': url => url.searchParams.get('q')!.includes('Song 1') ? { unexpected: true } : { data: [deezerTrack(20, 'Song 2')] },
    }) });
    expect(broken).toEqual([null, { found: true, url: 'https://www.deezer.com/track/20' }]);
    await expect(matchTracks({ target: 'deezer', country: 'DE', tracks: [track(1)] }, { fetcher: async () => new Response('', { status: 429 }) })).rejects.toMatchObject({ code: 'RATE_LIMITED' });
  });
});

describe('endpoints', () => {
  const post = (body: unknown) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const playlist: Playlist = { source: { platform: 'spotify', id: spotifyId, country: 'DE', url: spotifyUrl, title: 'All Out 90s', owner: 'Spotify', artworkUrl: null, total: 2 }, tracks: [
    { title: 'Get Lucky', artist: 'Daft Punk', url: 'https://open.spotify.com/track/27QvYgBk0CHOVHthWnkuWt', artworkUrl: null },
    { title: 'Savior', artist: 'Red Hot Chili Peppers', url: 'https://open.spotify.com/track/0O8RjwNco465s5o9Ix9IYj', artworkUrl: null },
  ], truncated: false };
  const unused = async () => { throw new Error('must not be called'); };

  test('/song and /convert answer a playlist with PLAYLIST and 422', async () => {
    const app = createApp();
    const song = await app.request(`/api/v1/song?input=${encodeURIComponent(spotifyUrl)}`);
    expect(song.status).toBe(422);
    expect(await song.json()).toMatchObject({ code: 'PLAYLIST', error: expect.stringContaining('Playlist') });
    const convert = await app.request('/api/v1/convert', post({ input: spotifyUrl, target: 'deezer' }));
    expect(convert.status).toBe(422);
    expect(await convert.json()).toMatchObject({ code: 'PLAYLIST' });
  });

  test('/playlist is read once an hour, and counts as one lookup', async () => {
    let reads = 0;
    const app = createApp({ readPlaylist: async input => { reads++; expect(input.country).toBe('AT'); return playlist; } });
    const url = `/api/v1/playlist?input=${encodeURIComponent(spotifyUrl)}&country=AT`;
    expect(await (await app.request(url)).json()).toEqual(playlist);
    expect(await (await app.request(url)).json()).toEqual(playlist);
    expect(reads).toBe(1);
    expect((await app.request('/api/v1/playlist?input=')).status).toBe(400);
    for (let i = 0; i < 59; i++) await app.request(`/api/v1/playlist?input=${encodeURIComponent(`${spotifyUrl}?${i}`)}`);
    const limited = await app.request(`/api/v1/playlist?input=${encodeURIComponent('x')}`);
    expect(limited.status).toBe(429);
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
  });

  test('/playlist passes errors on as codes', async () => {
    const app = createApp({ readPlaylist: async () => { throw new ResolutionError('PLAYLIST_UNREADABLE'); } });
    const response = await app.request(`/api/v1/playlist?input=${encodeURIComponent(spotifyUrl)}`);
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ code: 'PLAYLIST_UNREADABLE' });
  });

  test('match: the own service and Amazon Music need no lookup, found songs are remembered', async () => {
    const calls: PlaylistTrack[][] = [];
    const app = createApp({ matchTracks: async input => { calls.push(input.tracks); return input.tracks.map(track => ({ found: true, url: `https://www.deezer.com/track/${track.title.length}` })); } });
    const tracks = [...playlist.tracks, { title: 'Own', artist: 'Ashe', url: 'https://www.deezer.com/track/5', artworkUrl: null }];
    const first = await app.request('/api/v1/playlist/match', post({ target: 'deezer', country: 'DE', tracks }));
    const body = playlistMatchSchema.parse(await first.json());
    expect(body.results).toEqual([{ found: true, url: 'https://www.deezer.com/track/9' }, { found: true, url: 'https://www.deezer.com/track/6' }, { found: true, url: 'https://www.deezer.com/track/5' }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(playlist.tracks);
    const again = await app.request('/api/v1/playlist/match', post({ target: 'deezer', country: 'DE', tracks }));
    expect(playlistMatchSchema.parse(await again.json())).toEqual(body);
    expect(calls).toHaveLength(1);
    // Another country is another catalogue
    await app.request('/api/v1/playlist/match', post({ target: 'deezer', country: 'AT', tracks }));
    expect(calls).toHaveLength(2);
    const amazon = await app.request('/api/v1/playlist/match', post({ target: 'amazonMusic', country: 'US', tracks: [tracks[0]] }));
    expect(await amazon.json()).toEqual({ results: [{ found: false, url: 'https://music.amazon.com/search/Daft%20Punk%20Get%20Lucky' }] });
    expect(calls).toHaveLength(2);
  });

  test('regression: match remembers by title and artist too, so a made-up ISRC plants nothing for the real song', async () => {
    let calls = 0;
    const app = createApp({ matchTracks: async input => { calls++; return input.tracks.map(track => ({ found: true, url: `https://music.youtube.com/watch?v=${track.title}` })); } });
    const match = (title: string) => app.request('/api/v1/playlist/match', post({ target: 'youtubeMusic', country: 'DE', tracks: [{ ...playlist.tracks[0], title, isrc: 'GBDUW0000059' }] }));
    await match('Wrong');
    const real = playlistMatchSchema.parse(await (await match('Get Lucky')).json());
    expect(real.results[0]?.url).toBe('https://music.youtube.com/watch?v=Get Lucky');
    expect(calls).toBe(2);
  });

  test('match: a failed lookup shows the search and is not remembered', async () => {
    let calls = 0;
    const app = createApp({ matchTracks: async input => { calls++; return input.tracks.map(() => null); } });
    const request = () => app.request('/api/v1/playlist/match', post({ target: 'tidal', country: 'DE', tracks: [playlist.tracks[0]] }));
    expect(await (await request()).json()).toEqual({ results: [{ found: false, url: 'https://tidal.com/search?q=Daft+Punk+Get+Lucky' }] });
    await request();
    expect(calls).toBe(2);
  });

  test('match: songs by text have a budget per target, which the converter budget does not touch', async () => {
    const app = createApp({ matchTracks: async input => input.tracks.map(track => ({ found: true, url: `https://music.apple.com/de/song/${track.title.length}` })), readPlaylist: async () => playlist });
    const many = (from: number, count: number) => Array.from({ length: count }, (_, i) => ({ ...playlist.tracks[0]!, title: `Song ${from + i}` }));
    // Apple Music by text: 20 a minute. 25 songs pass, since one request may overdraw the minute.
    expect((await app.request('/api/v1/playlist/match', post({ target: 'appleMusic', country: 'DE', tracks: many(0, 25) }))).status).toBe(200);
    const limited = await app.request('/api/v1/playlist/match', post({ target: 'appleMusic', country: 'DE', tracks: many(100, 1) }));
    expect(limited.status).toBe(429);
    expect(await limited.json()).toMatchObject({ code: 'RATE_LIMITED' });
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    // Remembered songs cost nothing, another target has its own budget, and the converter is still free
    expect((await app.request('/api/v1/playlist/match', post({ target: 'appleMusic', country: 'DE', tracks: many(0, 25) }))).status).toBe(200);
    expect((await app.request('/api/v1/playlist/match', post({ target: 'deezer', country: 'DE', tracks: many(100, 1) }))).status).toBe(200);
    expect((await app.request(`/api/v1/playlist?input=${encodeURIComponent(spotifyUrl)}`)).status).toBe(200);
  });

  test('match: songs with an ISRC use the faster budget where the service has one', async () => {
    const app = createApp({ matchTracks: async input => input.tracks.map(() => ({ found: true, url: 'https://www.deezer.com/track/1' })) });
    const batch = (n: number) => Array.from({ length: 25 }, (_, i) => ({ ...playlist.tracks[0]!, title: `Song ${n} ${i}`, isrc: `USAT2${String(n * 25 + i).padStart(7, '0')}` }));
    // Apple Music by ISRC: 120 a minute, so four requests of 25 pass and the fifth has to wait
    for (let n = 0; n < 4; n++) expect((await app.request('/api/v1/playlist/match', post({ target: 'appleMusic', country: 'DE', tracks: batch(n) }))).status).toBe(200);
    expect((await app.request('/api/v1/playlist/match', post({ target: 'appleMusic', country: 'DE', tracks: batch(4) }))).status).toBe(429);
  });

  test('match: validates the body', async () => {
    const app = createApp({ matchTracks: unused });
    const track = playlist.tracks[0]!;
    for (const body of [{}, { target: 'nope', tracks: [track] }, { target: 'deezer', tracks: [] }, { target: 'deezer', tracks: Array.from({ length: 26 }, () => track) }, { target: 'deezer', tracks: [{ ...track, url: 'javascript:alert(1)' }] }, { target: 'deezer', tracks: [{ ...track, isrc: 'nope' }] }]) {
      expect((await app.request('/api/v1/playlist/match', post(body))).status).toBe(400);
    }
    expect((await app.request('/api/v1/playlist/match', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' })).status).toBe(400);
    expect((await app.request('/api/v1/playlist/match', post({ target: 'deezer', tracks: [{ ...track, title: 'x'.repeat(300_000) }] }))).status).toBe(413);
  });
});

describe('shared helpers', () => {
  test('youtubePlaylistUrls splits into parts of at most 50 videos, in order', () => {
    fc.assert(fc.property(fc.array(fc.stringMatching(/^[A-Za-z0-9_-]{11}$/), { maxLength: 260 }), ids => {
      const urls = youtubePlaylistUrls(ids);
      expect(urls).toHaveLength(Math.ceil(ids.length / YOUTUBE_PLAY_MAX));
      const listed = urls.map(url => new URL(url).searchParams.get('video_ids')!.split(','));
      expect(listed.every(part => part.length >= 1 && part.length <= YOUTUBE_PLAY_MAX)).toBe(true);
      expect(listed.flat()).toEqual(ids);
      expect(urls.every(url => url.startsWith('https://www.youtube.com/watch_videos?video_ids='))).toBe(true);
    }));
    expect(youtubePlaylistUrls([])).toEqual([]);
  });

  test('playlistText numbers the songs with their links and says where it was made', () => {
    const tracks: PlaylistTrack[] = [{ title: 'Get Lucky', artist: 'Daft Punk', url: 'https://open.spotify.com/track/1', artworkUrl: null }, { title: 'Intro', artist: '', url: 'https://open.spotify.com/track/2', artworkUrl: null }];
    const source = { platform: 'spotify' as const, id: 'x', country: 'DE', url: 'https://open.spotify.com/playlist/x', title: 'P', owner: null, artworkUrl: null, total: 2 };
    const text = playlistText({ source, tracks, truncated: false }, [{ url: 'https://www.deezer.com/track/1' }, { url: 'https://www.deezer.com/search/Intro' }], 'https://songgate.app');
    expect(text).toBe('1. Get Lucky – Daft Punk: https://www.deezer.com/track/1\n2. Intro: https://www.deezer.com/search/Intro\n\nGeteilt mit songgate.app');
    expect(playlistText({ source, tracks, truncated: false }, [], 'https://songgate.app', 'en')).toContain('\n\nShared with songgate.app');
  });
});
