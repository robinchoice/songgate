import { z } from 'zod';
import { type Locale, messages } from './messages';

export const APP_NAME = 'Songgate';
export const APP_BAND = { from: 3.85, to: 4.55 };
// True once Songgate is live as 1.0 (starter README, "Live als 1.0"). From then on
// the bug button waits for the test mode switch, see testMode in the web's feedback.svelte.ts.
export const LIVE = true;
// The same as appStoreUrl and playStoreUrl in the app's config.dart
export const APP_STORE_URL = 'https://apps.apple.com/app/id6819013473';
export const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=org.pleasance.songgate';
// Pleasance's apps for the dock under the wordmark, see AppDock.svelte
export const PLEASANCE_APPS_URL = 'https://pleasance.org/apps.json';
export { bandColor, bandGradient, DEEP, GLOW } from './band';
export { type Kind, type Locale, type Messages, messages, pickLocale } from './messages';
import type { Kind } from './messages';

export const platformSchema = z.enum(['appleMusic', 'youtubeMusic', 'spotify', 'deezer', 'tidal', 'amazonMusic']);
export type Platform = z.infer<typeof platformSchema>;
export const platforms = { appleMusic: 'Apple Music', youtubeMusic: 'YouTube Music', spotify: 'Spotify', deezer: 'Deezer', tidal: 'TIDAL', amazonMusic: 'Amazon Music' } as const satisfies Record<Platform, string>;
// Amazon Music has no open catalogue: it is never a source and always gets a search link
export const serviceOrder: Platform[] = ['spotify', 'appleMusic', 'youtubeMusic', 'deezer', 'tidal', 'amazonMusic'];
export const countries = ['DE', 'AT', 'CH', 'US', 'GB'] as const;
export const conversionInput = z.object({
  input: z.string().trim().min(1).max(4096),
  target: platformSchema,
  country: z.enum(countries).default('DE'),
});
export type ConversionInput = z.infer<typeof conversionInput>;

export type FailureCode = keyof (typeof messages)['de']['failures'];

// What web and app send along with feedback. The API adds its own version.
export const feedbackContextSchema = z.object({
  platform: z.enum(['web', 'ios', 'android']),
  page: z.string().max(500),
  device: z.string().max(300),
  viewport: z.string().max(50),
  // Failed API calls as "METHOD /path → status", newest first
  errors: z.array(z.string().max(300)).max(5),
});

export type FeedbackContext = z.infer<typeof feedbackContextSchema>;

export const feedbackSchema = z.object({
  kind: z.enum(['bug', 'idea']),
  // Messages are keys from messages.ts, the API shows them in the client's language
  message: z.string().trim().min(5, 'feedbackTooShort').max(5000),
  // Optional, there are no accounts. Only testers who leave it can be thanked.
  email: z.email('invalidEmail').max(255).toLowerCase().optional(),
  // PNG or JPEG, up to about 5 MB
  screenshot: z.base64().max(7_000_000).optional(),
  context: feedbackContextSchema,
});

const sources: [RegExp, Platform][] = [
  [/(?:music|podcasts|itunes)\.apple\.com\//, 'appleMusic'], [/youtu(?:be\.com|\.be)\//, 'youtubeMusic'],
  [/open\.spotify\.com\/|spotify\.link\//, 'spotify'], [/deezer\.com\//, 'deezer'], [/tidal\.com\//, 'tidal'],
];

// The service a pasted link comes from, before the API has looked at it
export const sourceOf = (input: string): Platform | undefined => sources.find(([pattern]) => pattern.test(input))?.[1];

export const isPodcast = (kind: Kind) => kind === 'podcast' || kind === 'episode';
// TIDAL has no podcasts, Apple's podcasts live in Apple Podcasts
export const servicesFor = (kind: Kind): Platform[] => isPodcast(kind) ? serviceOrder.filter(platform => platform !== 'tidal') : serviceOrder;
export const serviceName = (platform: Platform, kind: Kind) => platform === 'appleMusic' && isPodcast(kind) ? 'Apple Podcasts' : platforms[platform];
// Other podcast apps, subscribed by Apple ID or RSS feed
export interface PodcastApp { name: string; url: string }

export interface Conversion {
  target: Platform;
  source: { kind: Kind; title: string; artist: string; url: string };
  sharePath: string;
  candidates: { title: string; url: string; artworkUrl: string | null; album?: string; durationSeconds?: number }[];
}

export interface Song {
  source: { kind: Kind; platform: Platform; title: string; artist: string; url: string; artworkUrl: string | null };
  sharePath: string;
  // found is false when only a search on that service is left
  links: Record<Platform, { url: string; found: boolean }>;
  // Shows and episodes only
  apps?: PodcastApp[];
}

// Friends live on the device, and with an account in it too. An invite link carries a name and a service,
// from someone with an account also their profile id, which keeps the friend's service up to date.
export interface Friend { name: string; platform: Platform; id?: string }
// Longest name of a person: profile, friend, group and the sender a link names
export const NAME_MAX = 40;
export const inviteSlugs: Record<Platform, string> = { appleMusic: 'apple', youtubeMusic: 'youtube', spotify: 'spotify', deezer: 'deezer', tidal: 'tidal', amazonMusic: 'amazon' };

// Who a link names: an invite (/f/<service>?name=…) or the sender of a share page (?from=…&service=…).
// The name is capped like the fields that save one.
export function linkedFriend(name: string | null, slug: string | null | undefined): Friend | null {
  const trimmed = (name ?? '').trim().slice(0, NAME_MAX);
  const platform = platformSchema.options.find(platform => inviteSlugs[platform] === slug);
  return trimmed && platform ? { name: trimmed, platform } : null;
}

// A share page may name its sender, so the recipient can save them and answer with their own service
export function shareUrl(origin: string, path: string, from: Friend | null): string {
  return from ? `${origin}${path}?${new URLSearchParams({ from: from.name, service: inviteSlugs[from.platform] })}` : `${origin}${path}`;
}

// The inverse of sharePath in the API: a share page path after /s/ back to the link it was made from
export function sourceLink(path: string): string | undefined {
  const [kind, a, b, c, d, e] = path.split('/');
  if (kind === 'yt' && a && !b) return `https://music.youtube.com/watch?v=${a}`;
  if (kind === 'am' && a && b && !c) return `https://music.apple.com/${a}/song/${b}`;
  if (kind === 'sp' && a && !b) return `https://open.spotify.com/track/${a}`;
  if (kind === 'dz' && a && !b) return `https://www.deezer.com/track/${a}`;
  if (kind === 'td' && a && !b) return `https://tidal.com/track/${a}`;
  if (kind === 'podcast') {
    if (a === 'yt' && b && !c) return `https://music.youtube.com/playlist?list=${b}`;
    if (a === 'am' && b && c && !d) return `https://podcasts.apple.com/${b}/podcast/id${c}`;
    if (a === 'sp' && b && !c) return `https://open.spotify.com/show/${b}`;
    if (a === 'dz' && b && !c) return `https://www.deezer.com/show/${b}`;
    return;
  }
  if (kind === 'episode') {
    if (a === 'yt' && b && !c) return `https://music.youtube.com/watch?v=${b}`;
    if (a === 'am' && b && c && d && !e) return `https://podcasts.apple.com/${b}/podcast/id${c}?i=${d}`;
    if (a === 'sp' && b && !c) return `https://open.spotify.com/episode/${b}`;
    if (a === 'dz' && b && !c) return `https://www.deezer.com/episode/${b}`;
    return;
  }
  if (kind === 'playlist') {
    if (a === 'yt' && b && !c) return `https://music.youtube.com/playlist?list=${b}`;
    if (a === 'am' && b && c && !d) return `https://music.apple.com/${b}/playlist/${c}`;
    if (a === 'sp' && b && !c) return `https://open.spotify.com/playlist/${b}`;
    if (a === 'dz' && b && !c) return `https://www.deezer.com/playlist/${b}`;
    if (a === 'td' && b && !c) return `https://tidal.com/playlist/${b}`;
    return;
  }
  if (kind !== 'album') return;
  if (a === 'yt' && b && !c) return b.startsWith('MPREb_') ? `https://music.youtube.com/browse/${b}` : `https://music.youtube.com/playlist?list=${b}`;
  if (a === 'am' && b && c) return `https://music.apple.com/${b}/album/${c}`;
  if (a === 'sp' && b && !c) return `https://open.spotify.com/album/${b}`;
  if (a === 'dz' && b && !c) return `https://www.deezer.com/album/${b}`;
  if (a === 'td' && b && !c) return `https://tidal.com/album/${b}`;
}

// A playlist read from its source service (GET /api/v1/playlist). Tracks name the song on the source,
// the matches on a target service come separately (POST /api/v1/playlist/match).
const webUrl = z.url({ protocol: /^https?$/ });
export const playlistTrackSchema = z.object({
  title: z.string().min(1).max(500),
  artist: z.string().max(500),
  url: webUrl.max(1000),
  durationSeconds: z.number().min(0).max(86_400).exactOptional(),
  isrc: z.string().regex(/^[A-Z]{2}[A-Z0-9]{3}\d{7}$/).exactOptional(),
  artworkUrl: webUrl.max(1000).nullable(),
});
export type PlaylistTrack = z.infer<typeof playlistTrackSchema>;
export const playlistSchema = z.object({
  source: z.object({
    platform: platformSchema, id: z.string(), country: z.string(), url: webUrl, title: z.string(),
    owner: z.string().nullable(), artworkUrl: webUrl.nullable(),
    // What the playlist holds on the source; tracks may be fewer
    total: z.number().int().min(0),
  }),
  tracks: z.array(playlistTrackSchema),
  // The source delivered fewer tracks than total (Spotify's embed page: 100)
  truncated: z.boolean(),
});
export type Playlist = z.infer<typeof playlistSchema>;
// Tracks per match request
export const MATCH_MAX = 25;
export const playlistMatchRequestSchema = z.object({
  target: platformSchema,
  country: z.enum(countries).default('DE'),
  tracks: z.array(playlistTrackSchema).min(1).max(MATCH_MAX),
});
export type PlaylistMatchRequest = z.infer<typeof playlistMatchRequestSchema>;
// found false: url is the search on the target service. Same order and length as the request's tracks.
export const playlistMatchSchema = z.object({ results: z.array(z.object({ found: z.boolean(), url: webUrl })) });
export type PlaylistMatch = z.infer<typeof playlistMatchSchema>;

// YouTube plays up to 50 videos as one temporary playlist
export const YOUTUBE_PLAY_MAX = 50;
export function youtubePlaylistUrls(videoIds: string[]): string[] {
  const urls: string[] = [];
  for (let i = 0; i < videoIds.length; i += YOUTUBE_PLAY_MAX) urls.push(`https://www.youtube.com/watch_videos?video_ids=${videoIds.slice(i, i + YOUTUBE_PLAY_MAX).join(',')}`);
  return urls;
}

// "Liste kopieren": one numbered line per song with its link on the target service, then where it was made.
// results is the match in the order of the playlist's tracks.
export function playlistText(playlist: Playlist, results: { url: string }[], origin: string, locale: Locale = 'de'): string {
  const lines = playlist.tracks.map((track, i) => `${i + 1}. ${track.artist ? `${track.title} – ${track.artist}` : track.title}: ${results[i]?.url ?? track.url}`);
  return `${lines.join('\n')}\n\n${messages[locale].sharedWith} ${origin.replace(/^https?:\/\//, '')}`;
}

// Without services only the share page, for group chats where everyone picks their own.
// One service gets its link, several get one line each plus the share page for everyone else.
// With an own invite the share page comes along for one service too, so the recipient can save the sender.
// The services default to those of the friends, who are named next to their service.
export function friendsMessage(song: Song, friends: Friend[], origin: string, from: Friend | null = null, chosen: Platform[] = [...new Set(friends.map(friend => friend.platform))], locale: Locale = 'de'): string {
  const m = messages[locale];
  const { kind, title, artist } = song.source;
  const head = `${isPodcast(kind) ? '🎙️' : kind === 'album' ? '💿' : '🎵'} ${artist ? `${title} – ${artist}` : title}`;
  // A friend whose service has no podcasts gets the share page
  const services = chosen.filter(platform => servicesFor(kind).includes(platform));
  const everyone = shareUrl(origin, song.sharePath, from);
  // Every message ends with where it was made, so recipients find Songgate too
  const footer = `\n\n${m.sharedWith} ${origin.replace(/^https?:\/\//, '')}`;
  if (!services.length) return [head, everyone].join('\n') + footer;
  if (services.length === 1) return [head, song.links[services[0]!].url, ...(from ? [`${m.allServices}: ${everyone}`] : [])].join('\n') + footer;
  const lines = services.map(platform => {
    const names = friends.filter(friend => friend.platform === platform).map(friend => friend.name);
    return `${serviceName(platform, kind)}${names.length ? ` (${names.join(', ')})` : ''}: ${song.links[platform].url}`;
  });
  return [head, ...lines, `${m.others}: ${everyone}`].join('\n') + footer;
}

// https://pleasance.org/apps.json, read by the app dock in the footer. Only web
// links, so a broken or hijacked file cannot plant javascript: URLs. The band is
// the product's section of the colour band, desktop marks apps whose page is a
// download rather than the app itself.
export const pleasanceAppsSchema = z.object({
  apps: z.array(
    z.object({
      name: z.string().min(1).max(40),
      url: webUrl,
      icon: webUrl,
      band: z.object({ from: z.number().min(1).max(7), to: z.number().min(1).max(7) }),
      desktop: z.boolean().optional(),
    }),
  ),
});
export type PleasanceApp = z.infer<typeof pleasanceAppsSchema>['apps'][number];

// Accounts exist in the app only: a profile (name and service) and the saved friends and groups.
export const emailSchema = z.email('invalidEmail').max(255).toLowerCase();
export const loginCodeSchema = z.object({ email: emailSchema, altcha: z.string().max(10_000) });
export const verifyCodeSchema = z.object({ email: emailSchema, code: z.string().regex(/^\d{6}$/, 'codeWrong') });
export const profileSchema = z.object({ name: z.string().trim().min(1).max(NAME_MAX), platform: platformSchema });
export type Profile = z.infer<typeof profileSchema>;
export const profileUpdateSchema = profileSchema.partial();
const friendName = z.string().trim().min(1).max(NAME_MAX);
export const socialSchema = z.object({
  friends: z.array(z.object({ name: friendName, platform: platformSchema, id: z.uuid().exactOptional() })).max(500),
  groups: z.array(z.object({ name: friendName, members: z.array(friendName).max(500) })).max(200),
});
export type Social = z.infer<typeof socialSchema>;
// The revision the client last saw; the API refuses to overwrite a newer one.
// At most int4 max − 1, since the API stores revision + 1
export const socialUpdateSchema = z.object({ social: socialSchema, revision: z.number().int().min(0).max(2_147_483_646) });

// Contact discovery by phone number, see apps/api/src/lib/oprf.ts. Numbers travel only in E.164.
export const phoneSchema = z.object({ phone: z.string().regex(/^\+[1-9]\d{6,14}$/, 'phoneInvalid') });
export const phoneVerifySchema = phoneSchema.extend({ code: z.string().regex(/^\d{6}$/, 'codeWrong') });
const base64Element = z.base64().length(44);
// Up to 200 numbers per request, which the API evaluates in under a second
export const discoverEvaluateSchema = z.object({ blinded: z.array(base64Element).min(1).max(200) });
