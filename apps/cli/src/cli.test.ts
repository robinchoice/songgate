import { afterAll, beforeAll, expect, test } from 'bun:test';
import { type Conversion, type ConversionInput, messages, type Playlist, type Song } from '@app/shared';
import { createApp } from '../../api/src/app';
import { ResolutionError } from '../../api/src/lib/providers';
import { z } from 'zod';
import { run } from './cli';
import { ApiFailure, createClient } from './client';
import { EXIT } from './command';

const song: Song = {
  source: { kind: 'song', platform: 'youtubeMusic', title: 'Savior', artist: 'Red Hot Chili Peppers', url: 'https://music.youtube.com/watch?v=UijW9hGpnzc', artworkUrl: null },
  sharePath: '/s/yt/UijW9hGpnzc',
  links: {
    youtubeMusic: { url: 'https://music.youtube.com/watch?v=UijW9hGpnzc', found: true },
    appleMusic: { url: 'https://music.apple.com/de/album/savior/945575406?i=945575419', found: true },
    spotify: { url: 'https://open.spotify.com/search/Savior', found: false },
    deezer: { url: 'https://www.deezer.com/track/725299', found: true },
    tidal: { url: 'https://tidal.com/track/1566468', found: true },
    amazonMusic: { url: 'https://music.amazon.de/search/Savior', found: false },
  },
};
const podcast: Song = {
  source: { kind: 'podcast', platform: 'deezer', title: 'The Daily', artist: '', url: 'https://www.deezer.com/show/52913', artworkUrl: null },
  sharePath: '/s/podcast/dz/52913',
  links: {
    youtubeMusic: { url: 'https://music.youtube.com/playlist?list=PLdMrbgYfVl-s16D_iT2BJCJ90pWtTO1A4', found: true },
    appleMusic: { url: 'https://podcasts.apple.com/de/podcast/id1200361736', found: true },
    spotify: { url: 'https://open.spotify.com/search/The%20Daily', found: false },
    deezer: { url: 'https://www.deezer.com/show/52913', found: true },
    tidal: { url: 'https://tidal.com/search?q=The+Daily', found: false },
    amazonMusic: { url: 'https://music.amazon.de/search/The%20Daily', found: false },
  },
  apps: [{ name: 'Overcast', url: 'https://overcast.fm/itunes1200361736' }],
};
const album: Song = {
  source: { kind: 'album', platform: 'deezer', title: 'Random Access Memories', artist: 'Daft Punk', url: 'https://www.deezer.com/album/6575789', artworkUrl: null },
  sharePath: '/s/album/dz/6575789',
  links: {
    youtubeMusic: { url: 'https://music.youtube.com/browse/MPREb_K8qWMWVqXGi', found: true },
    appleMusic: { url: 'https://music.apple.com/de/album/617154241', found: true },
    spotify: { url: 'https://open.spotify.com/album/4m2880jivSbbyEGAKfITCa', found: true },
    deezer: { url: 'https://www.deezer.com/album/6575789', found: true },
    tidal: { url: 'https://tidal.com/album/1566467', found: true },
    amazonMusic: { url: 'https://music.amazon.de/search/Daft%20Punk%20Random%20Access%20Memories', found: false },
  },
};
const conversion: Conversion = {
  target: 'spotify',
  source: { kind: 'song', title: 'Savior', artist: 'Red Hot Chili Peppers', url: song.source.url },
  sharePath: song.sharePath,
  candidates: [{ title: 'Savior', url: 'https://open.spotify.com/track/0O8RjwNco465s5o9Ix9IYj', artworkUrl: null, album: 'Californication' }],
};

const track = (n: number) => ({ title: `Song ${n}`, artist: `Artist ${n}`, url: `https://open.spotify.com/track/s${n}`, artworkUrl: null });
const playlist: Playlist = {
  source: { platform: 'spotify', id: 'pl1', country: 'DE', url: 'https://open.spotify.com/playlist/pl1', title: 'All Out 90s', owner: 'Spotify', artworkUrl: null, total: 60 },
  tracks: Array.from({ length: 30 }, (_, i) => track(i + 1)),
  truncated: true,
};

// The CLI runs in-process against the real API on a free port, the music services are faked
const converted: ConversionInput[] = [];
const looked: { input: string; country: string }[] = [];
const batches: { target: string; count: number }[] = [];
let server: ReturnType<typeof Bun.serve>;
let proxy: ReturnType<typeof Bun.serve>;
let url = '';
let limitOnce = false;

beforeAll(() => {
  const app = createApp({
    resolve: async (input) => {
      converted.push(input);
      if (input.input.includes('unknown')) throw new ResolutionError('NO_MATCH', 'https://open.spotify.com/search/unknown');
      return conversion;
    },
    readPlaylist: async ({ input }) => {
      if (input.includes('private')) throw new ResolutionError('SOURCE_UNAVAILABLE');
      return playlist;
    },
    matchTracks: async ({ target, tracks }) => {
      batches.push({ target, count: tracks.length });
      return tracks.map((_, i) => (i % 2 === 0 ? { found: true, url: target === 'youtubeMusic' ? `https://music.youtube.com/watch?v=vid${batches.length}x${i}` : `https://example.com/${target}/${i}` } : null));
    },
    resolveAll: async (input) => {
      looked.push(input);
      return input.input.includes('/album/') ? album : input.input.includes('/show/') ? podcast : song;
    },
  });
  server = Bun.serve({ port: 0, fetch: app.fetch });
  // Answers the first match request with a rate limit when limitOnce is set
  proxy = Bun.serve({
    port: 0,
    fetch: (req) => {
      if (limitOnce && new URL(req.url).pathname === '/api/v1/playlist/match') {
        limitOnce = false;
        return Response.json({ error: 'slow down', code: 'RATE_LIMITED' }, { status: 429, headers: { 'retry-after': '0' } });
      }
      return fetch(new URL(new URL(req.url).pathname + new URL(req.url).search, server.url), req);
    },
  });
  url = server.url.origin;
});
afterAll(() => {
  server.stop(true);
  proxy.stop(true);
});

const de = messages.de;

// Adds --url of the test API unless the call names one
async function cli(args: string[], { stdin = '', env = { LANG: 'de_DE.UTF-8' } } = {}) {
  const out: string[] = [];
  const err: string[] = [];
  const code = await run(args.length === 0 || args.includes('--url') ? args : [...args, '--url', url], {
    env,
    out: (text) => out.push(text),
    err: (text) => err.push(text),
    stdin: async () => stdin,
  });
  return { code, out: out.join('\n'), err: err.join('\n'), json: () => JSON.parse(out.join('\n')) };
}

test('convert shows the links on every service, as text and as JSON', async () => {
  const text = await cli(['convert', 'https://youtu.be/UijW9hGpnzc', '--country', 'at']);
  expect(text.code).toBe(EXIT.ok);
  expect(looked.at(-1)).toEqual({ input: 'https://youtu.be/UijW9hGpnzc', country: 'AT' });
  expect(text.out).toContain('Savior – Red Hot Chili Peppers');
  expect(text.out).toContain(`https://open.spotify.com/search/Savior  (${de.cliSearchOnly})`);
  expect(text.out).toContain(`${de.cliForEveryone}: ${url}/s/yt/UijW9hGpnzc`);

  const json = await cli(['convert', 'https://youtu.be/UijW9hGpnzc', '--json']);
  expect(json.code).toBe(EXIT.ok);
  expect(json.json()).toEqual({ ...song, shareUrl: `${url}/s/yt/UijW9hGpnzc` });
});

test('convert takes podcasts, names Apple Podcasts and the other podcast apps, without TIDAL', async () => {
  const json = await cli(['convert', 'https://www.deezer.com/show/52913', '--json']);
  expect(json.json()).toEqual({ ...podcast, shareUrl: `${url}/s/podcast/dz/52913` });
  const text = await cli(['convert', 'https://www.deezer.com/show/52913']);
  expect(text.out.split('\n')[0]).toBe('The Daily');
  expect(text.out).toMatch(/Apple Podcasts +https:\/\/podcasts\.apple\.com\/de\/podcast\/id1200361736/);
  expect(text.out).not.toContain('tidal.com');
  expect(text.out).toContain(`${de.otherApps}:`);
  expect(text.out).toMatch(/Overcast +https:\/\/overcast\.fm\/itunes1200361736/);
});

test('convert takes albums like songs', async () => {
  const json = await cli(['convert', 'https://www.deezer.com/de/album/6575789', '--json']);
  expect(json.code).toBe(EXIT.ok);
  expect(json.json()).toEqual({ ...album, shareUrl: `${url}/s/album/dz/6575789` });
  const text = await cli(['convert', 'https://www.deezer.com/de/album/6575789']);
  expect(text.out).toContain('Random Access Memories – Daft Punk');
  expect(text.out).toContain('https://open.spotify.com/album/4m2880jivSbbyEGAKfITCa');
  expect(text.out).toContain('https://tidal.com/album/1566467');
});

test('convert --to asks the converter and reads the link from stdin', async () => {
  const result = await cli(['convert', '-', '--to', 'spotify', '--json'], { stdin: ' Hör mal: https://youtu.be/UijW9hGpnzc \n' });
  expect(result.code).toBe(EXIT.ok);
  expect(converted.at(-1)).toEqual({ input: 'Hör mal: https://youtu.be/UijW9hGpnzc', target: 'spotify', country: 'DE' });
  expect(result.json()).toMatchObject({ target: 'spotify', candidates: [{ url: conversion.candidates[0]!.url }], shareUrl: `${url}/s/yt/UijW9hGpnzc` });

  const text = await cli(['convert', 'https://youtu.be/UijW9hGpnzc', '--to', 'spotify']);
  expect(text.out).toContain('→ Spotify');
  expect(text.out).toContain(`Savior · Californication  ${conversion.candidates[0]!.url}`);
});

test('errors of the API end with exit 1, in JSON as { error }', async () => {
  const result = await cli(['convert', 'https://youtu.be/unknown', '--to', 'spotify', '--json']);
  expect(result.code).toBe(EXIT.error);
  expect(result.json()).toEqual({ error: expect.stringContaining('https://open.spotify.com/search/unknown') });

  const unreachable = await cli(['convert', 'song', '--url', 'http://127.0.0.1:1']);
  expect(unreachable.code).toBe(EXIT.error);
  expect(unreachable.err).toBe(de.cliUnreachable('http://127.0.0.1:1'));
});

test('wrong usage ends with exit 2 before asking the API', async () => {
  const before = converted.length + looked.length;
  for (const args of [['convert'], ['convert', '-'], ['convert', 'song', '--to', 'napster'], ['convert', 'song', '--country', 'FR'], ['convert', 'a', 'b'], ['play'], ['--nope']]) {
    expect((await cli(args)).code).toBe(EXIT.usage);
  }
  expect(converted.length + looked.length).toBe(before);
  expect((await cli(['play', '--json'])).json()).toEqual({ error: de.cliUnknownCommand('play', 'songgate') });
});

test('help lists the commands in the language of LANG or --lang', async () => {
  const german = await cli([]);
  expect(german.code).toBe(EXIT.ok);
  expect(german.out).toContain(de.cliConvertHelp);
  const english = await cli(['--help'], { env: { LANG: 'en_US.UTF-8' } });
  expect(english.out).toContain(messages.en.cliConvertHelp);
  const json = await cli(['--help', '--json', '--lang', 'en']);
  expect(json.json()).toMatchObject({ commands: expect.arrayContaining([{ usage: 'convert <link>|-', text: messages.en.cliConvertHelp }]), exitCodes: EXIT });
});

test('playlist matches every song on the target in batches of 25 and marks search-only results', async () => {
  batches.length = 0;
  const text = await cli(['playlist', 'https://open.spotify.com/playlist/pl1', '--to', 'deezer']);
  expect(text.code).toBe(EXIT.ok);
  expect(batches).toEqual([{ target: 'deezer', count: 25 }, { target: 'deezer', count: 5 }]);
  const lines = text.out.split('\n');
  expect(lines[0]).toBe('All Out 90s');
  expect(text.out).toContain(de.spotifyTruncated(30, 60));
  expect(text.out).toContain('1. Song 1 – Artist 1  https://example.com/deezer/0');
  expect(text.out).toMatch(new RegExp(`2\\. Song 2 – Artist 2  https://www\\.deezer\\.com/search/\\S+  \\(${de.cliSearchOnly}\\)`));
  expect(text.out).not.toContain('watch_videos');
});

test('playlist --json prints one value, with the YouTube play lists for --to youtube', async () => {
  const result = await cli(['playlist', '-', '--to', 'youtube', '--json'], { stdin: 'https://open.spotify.com/playlist/pl1\n' });
  expect(result.code).toBe(EXIT.ok);
  const data = result.json();
  expect(data).toMatchObject({ playlist: { source: { title: 'All Out 90s' } }, target: 'youtubeMusic' });
  expect(data.results).toHaveLength(30);
  expect(data.youtubePlaylists).toHaveLength(1);
  expect(data.youtubePlaylists[0]).toStartWith('https://www.youtube.com/watch_videos?video_ids=vid');
  expect(data.youtubePlaylists[0].split(',')).toHaveLength(16);
  const text = await cli(['playlist', 'https://open.spotify.com/playlist/pl1', '--to', 'youtube']);
  expect(text.out).toContain('https://www.youtube.com/watch_videos?video_ids=');
});

test('regression: playlist waits out a rate limit with Retry-After, tells on stderr but not in JSON', async () => {
  limitOnce = true;
  const text = await cli(['playlist', 'https://open.spotify.com/playlist/pl1', '--to', 'deezer', '--url', proxy.url.origin]);
  expect(text.code).toBe(EXIT.ok);
  expect(text.err).toBe(de.waitingForLimit);
  expect(text.out).toContain('1. Song 1');

  limitOnce = true;
  const json = await cli(['playlist', 'https://open.spotify.com/playlist/pl1', '--to', 'deezer', '--json', '--url', proxy.url.origin]);
  expect(json.code).toBe(EXIT.ok);
  expect(json.err).toBe('');
  expect(json.json().results).toHaveLength(30);
});

test('regression: a rate limit without Retry-After leaves the wait to the default instead of retrying at once', async () => {
  const limited = Bun.serve({ port: 0, fetch: () => Response.json({ error: 'slow down', code: 'RATE_LIMITED' }, { status: 429 }) });
  try {
    const failure = await createClient(limited.url.origin, 'de', de).get('/playlist', z.unknown()).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ApiFailure);
    expect((failure as ApiFailure).retryAfter).toBeUndefined();
  } finally {
    limited.stop(true);
  }
});

test('playlist without --to ends with exit 2 and names the services; API errors end with exit 1', async () => {
  const before = batches.length;
  const missing = await cli(['playlist', 'https://open.spotify.com/playlist/pl1']);
  expect(missing.code).toBe(EXIT.usage);
  expect(missing.err).toContain(de.cliMissingTarget('songgate'));
  expect(missing.err).toContain('apple|youtube|spotify|deezer|tidal|amazon');
  for (const args of [['playlist'], ['playlist', 'x', '--to', 'napster'], ['playlist', 'x', '--to', 'deezer', '--country', 'FR']]) {
    expect((await cli(args)).code).toBe(EXIT.usage);
  }
  const failed = await cli(['playlist', 'https://open.spotify.com/playlist/private', '--to', 'deezer', '--json']);
  expect(failed.code).toBe(EXIT.error);
  expect(failed.json()).toEqual({ error: expect.any(String) });
  expect(batches.length).toBe(before);
});

test('regression: convert on a playlist link points to the playlist command', async () => {
  const app = createApp({ resolveAll: async () => { throw new ResolutionError('PLAYLIST'); } });
  const local = Bun.serve({ port: 0, fetch: app.fetch });
  try {
    const result = await cli(['convert', 'https://open.spotify.com/playlist/pl1', '--url', local.url.origin]);
    expect(result.code).toBe(EXIT.error);
    expect(result.err).toContain(de.failures.PLAYLIST);
    expect(result.err).toContain(de.cliUsePlaylist('songgate'));
  } finally {
    local.stop(true);
  }
});
