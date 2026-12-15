import { messages, type FailureCode, type Kind, type Platform } from '@app/shared';
import { Innertube } from 'youtubei.js';
import { z } from 'zod';
import { captureMessage } from '../monitoring';
import { appleMusicToken } from './apple-music';

// Plumbing shared by the song, album and podcast lookups

// Why a lookup ends without an answer. NO_MATCH brings the search on the target service along.
export class ResolutionError extends Error {
  constructor(public code: FailureCode, public searchUrl: string | undefined = undefined) {
    super(messages.de.failures[code]);
  }
}

// Every request to a music service goes through one of these, so tests fake the services
export type Fetch = (url: URL, init: RequestInit) => Promise<Response>;

// Amazon Music has no open catalogue, so its links are never a source.
// show is the show's ID of an Apple Podcasts episode, whose links name both.
export type MusicLink = { kind: Kind; platform: Exclude<Platform, 'amazonMusic'>; id: string; country: string; show?: string };

export const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;
export const YOUTUBE_VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export const normalize = (value: string) => value.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export function recording(title: string, artists: string[]) {
  const credits = [...artists];
  const name = title
    .replace(/[\[(]feat(?:uring)?\.?\s+([^\])]+)[\])]/gi, (_, featured: string) => { credits.push(featured); return ''; })
    .replace(/\s+-\s+feat(?:uring)?\.?\s+([^\])]+)(?=[\])])/gi, (_, featured: string) => { credits.push(featured); return ''; });
  return {
    title: normalize(name),
    artists: [...new Set(credits.flatMap(artist => artist.split(/,| & | and /i)).map(normalize).filter(Boolean))].sort().join('|'),
  };
}
export const itunesResults = (body: unknown) => z.object({ results: z.array(z.unknown()) }).parse(body).results;
export const deezerData = (body: unknown) => z.object({ data: z.array(z.unknown()) }).parse(body).data;
// The items that match the schema, the rest dropped
export const parsed = <T extends z.ZodType>(schema: T, items: unknown[]): z.infer<T>[] => items.flatMap(item => {
  const result = schema.safeParse(item);
  return result.success ? [result.data] : [];
});
// Every lookup answers with at most 8 candidates, each link once
export const topCandidates = <T extends { url: string }>(candidates: T[]) => [...new Map(candidates.map(candidate => [candidate.url, candidate])).values()].slice(0, 8);
// Deezer reports unknown tracks, albums, shows and episodes as an error object with status 200
export function deezerFound(body: unknown) {
  if (z.object({ error: z.unknown() }).safeParse(body).data?.error) throw new ResolutionError('SOURCE_UNAVAILABLE');
  return body;
}
const APP_USER_AGENT = 'Songgate/0.3';
// Pages that answer only browsers
export const BROWSER_USER_AGENT = `Mozilla/5.0 (compatible; ${APP_USER_AGENT})`;
export const https = (url?: string | null) => url?.startsWith('https://') ? url : null;
// Apple's artwork URLs name their size, the iTunes API hands out 100×100
export const appleArtwork600 = (url?: string | null) => url?.replace('/100x100bb.', '/600x600bb.');
// The Apple Music API leaves the size of its artwork URLs open as {w}x{h}
export const musicKitArtwork = (url: string | undefined, size: number) => https(url?.replace('{w}x{h}', `${size}x${size}`));
export const isrcCode = (value?: string) => value && /^[A-Z]{2}[A-Z0-9]{3}\d{7}$/.test(value) ? { isrc: value } : {};

export function appleUrl(link: string, keepSongId: boolean) {
  const url = new URL(link);
  if (url.protocol !== 'https:' || url.hostname !== 'music.apple.com' || url.username || url.password) return null;
  const songId = keepSongId ? url.searchParams.get('i') : null;
  url.search = '';
  if (songId) url.searchParams.set('i', songId);
  return url.toString();
}

// Spotify has no open metadata API; its public pages, like TIDAL's, carry titles, artists and links as meta tags.
export function pageMeta(html: string, name: string) {
  return html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]!
    .replace(/&(amp|quot|lt|gt|#x27|#39);/g, (_, entity: string) => ({ amp: '&', quot: '"', lt: '<', gt: '>', '#x27': "'", '#39': "'" })[entity]!);
}

export function session(requestSignal: AbortSignal | undefined, fetcher: Fetch, timeoutMs = 20_000) {
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(timeoutMs), ...(requestSignal ? [requestSignal] : [])]);
  const request = async (origin: string, params: Record<string, string> | [string, string][], headers: Record<string, string> = { 'user-agent': APP_USER_AGENT }) => {
    const url = new URL(origin);
    url.search = new URLSearchParams(params).toString();
    const response = await fetcher(url, { signal, redirect: 'error', headers });
    if (response.status === 429) throw new ResolutionError('RATE_LIMITED');
    if (response.status === 404) throw new ResolutionError('SOURCE_UNAVAILABLE');
    if (!response.ok) throw new ResolutionError('NETWORK');
    return response;
  };
  const get = async (origin: string, params: Record<string, string>): Promise<unknown> => (await request(origin, params)).json();
  const page = async (origin: string) => (await request(origin, {}, { 'user-agent': BROWSER_USER_AGENT })).text();
  const spotifyPage = (path: string) => page(`https://open.spotify.com/${path}`);
  const tidalPage = (path: string) => page(`https://tidal.com/${path}`);
  return { controller, signal, fetcher, request, get, spotifyPage, tidalPage };
}
export type Session = ReturnType<typeof session>;

export async function providerCall<T>(provider: Platform, signal: AbortSignal, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    if (!(error instanceof ResolutionError) && !signal.aborted) {
      const failure = error instanceof z.ZodError || error instanceof SyntaxError ? 'invalid_response'
        : error instanceof TypeError ? 'request_failed' : 'unexpected';
      captureMessage('Music provider failure', { level: 'warning', tags: { provider, failure } });
    }
    throw error;
  }
}

// Like providerCall for reading a playlist: an answer in a format we do not know is reported as such
// (a page or API of the service has changed) and ends as PLAYLIST_UNREADABLE
export function playlistCall<T>(provider: Platform, signal: AbortSignal, call: () => Promise<T>): Promise<T> {
  return providerCall(provider, signal, async () => {
    try {
      return await call();
    } catch (error) {
      if (!(error instanceof z.ZodError || error instanceof SyntaxError)) throw error;
      if (!signal.aborted) captureMessage('Playlist read failure', { level: 'warning', tags: { provider } });
      throw new ResolutionError('PLAYLIST_UNREADABLE');
    }
  });
}

// App tokens from the client credentials flow (TIDAL, Spotify), kept until a minute before they expire
const tokens = new Map<string, { client: string; token: string; expires: number }>();
export async function clientToken(tokenUrl: string, client: string | undefined, secret: string | undefined, { fetcher, signal }: Session) {
  if (!client || !secret) return null;
  const cached = tokens.get(tokenUrl);
  const now = Date.now();
  if (cached?.client === client && cached.expires - now > 60_000) return cached.token;
  const response = await fetcher(new URL(tokenUrl), {
    method: 'POST', signal, redirect: 'error', body: new URLSearchParams({ grant_type: 'client_credentials' }),
    headers: { authorization: `Basic ${btoa(`${client}:${secret}`)}`, 'content-type': 'application/x-www-form-urlencoded' },
  });
  if (!response.ok) throw new ResolutionError('NETWORK');
  const body = z.object({ access_token: z.string().min(1), expires_in: z.number() }).parse(await response.json());
  tokens.set(tokenUrl, { client, token: body.access_token, expires: now + body.expires_in * 1000 });
  return body.access_token;
}

export async function appleCatalog<T extends z.ZodType>(path: string, params: Record<string, string>, item: T, { request }: Session): Promise<z.infer<T>[]> {
  const token = await appleMusicToken();
  if (!token) return [];
  const body: unknown = await (await request(`https://api.music.apple.com/v1/catalog/${path}`, params, { authorization: `Bearer ${token}` })).json();
  return z.object({ data: z.array(item) }).parse(body).data;
}

// A failed ISRC or UPC lookup leaves text matching; reported so a broken MusicKit key gets noticed
export function codeFailure(code: 'ISRC' | 'UPC', provider: Platform, signal: AbortSignal) {
  if (!signal.aborted) captureMessage(`${code} lookup failure`, { level: 'warning', tags: { provider } });
}

// One YouTube client per lookup: creating one fetches YouTube's session data
const clients = new WeakMap<AbortSignal, Promise<Innertube>>();
export function youtube(signal: AbortSignal) {
  let client = clients.get(signal);
  if (!client) {
    client = Innertube.create({
      retrieve_player: false, enable_session_cache: false,
      fetch: Object.assign((url: Parameters<typeof fetch>[0], init?: RequestInit) => fetch(url, { ...init, signal }), { preconnect: fetch.preconnect }),
    });
    clients.set(signal, client);
  }
  return client;
}
