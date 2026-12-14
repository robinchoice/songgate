import { sourceOf, type Platform, type PlaylistMatch, type PlaylistTrack } from '@app/shared';
import { normalize } from './providers';

type Result = PlaylistMatch['results'][number];

// Matching a playlist asks the target service once or more per song, so it has its own budget per target
// and process instead of the converter's 60 lookups a minute, which a 300-song playlist would empty for everyone.
// Rules, in songs per minute (a bucket holds one minute and refills evenly; one request may overdraw it, then
// the next waits it off, so 25 songs pass even where a minute allows 20):
// - ISRC: one call per song to an API with a key or a lookup by code. Apple Music (MusicKit key) 120, Deezer 300, TIDAL 120.
// - Text search: one to nine calls per song. The iTunes API allows about 20 a minute per address, so Apple Music 20.
//   Deezer 120 (its limit is 50 per 5 seconds), TIDAL 60 (two calls), YouTube Music 60, Spotify 20 (ListenBrainz and
//   up to eight oEmbed checks per song).
// - Amazon Music and the song's own service need no call.
const rates: Partial<Record<Platform, { isrc?: number; search: number }>> = {
  appleMusic: { isrc: 120, search: 20 }, deezer: { isrc: 300, search: 120 }, tidal: { isrc: 120, search: 60 },
  youtubeMusic: { search: 60 }, spotify: { search: 20 },
};

class Bucket {
  private tokens: number;
  private at = Date.now();
  constructor(private rate: number) { this.tokens = rate; }
  // Seconds until a request of this many songs may go, 0 if it may go now
  wait(songs: number, now: number) {
    this.tokens = Math.min(this.rate, this.tokens + (now - this.at) / 60_000 * this.rate);
    this.at = now;
    const need = Math.min(songs, this.rate);
    return this.tokens >= need ? 0 : Math.max(1, Math.ceil((need - this.tokens) / this.rate * 60));
  }
  take(songs: number) { this.tokens -= songs; }
}

// Whether a song looks up by its ISRC on this target
const byIsrc = (target: Platform, track: PlaylistTrack) => Boolean(track.isrc) && rates[target]?.isrc !== undefined;

export function createMatchState() {
  const buckets = new Map<string, Bucket>();
  const bucket = (target: Platform, kind: 'isrc' | 'search') => {
    const key = `${target} ${kind}`;
    if (!buckets.has(key)) buckets.set(key, new Bucket((kind === 'isrc' ? rates[target]?.isrc : rates[target]?.search) ?? 0));
    return buckets.get(key)!;
  };
  // Songs found before stay for a day, so a share page that a whole group chat opens leaves the services alone.
  // Lost with the process, which is fine. The key holds everything the result depends on, so a client's made-up
  // ISRC cannot plant a link for the real song.
  const cache = new Map<string, { at: number; result: Result }>();
  const key = (target: Platform, country: string, track: PlaylistTrack) => `${target} ${country} ${track.isrc ?? ''} ${normalize(track.title)} ${normalize(track.artist)}`;

  return {
    // No call needed: the song's own service and Amazon Music
    direct(target: Platform, track: PlaylistTrack, search: () => string): Result | undefined {
      if (target === 'amazonMusic') return { found: false, url: search() };
      if (sourceOf(track.url) === target) return { found: true, url: track.url };
    },
    cached(target: Platform, country: string, track: PlaylistTrack): Result | undefined {
      const entry = cache.get(key(target, country, track));
      return entry && Date.now() - entry.at < 86_400_000 ? entry.result : undefined;
    },
    remember(target: Platform, country: string, track: PlaylistTrack, result: Result) {
      const k = key(target, country, track);
      cache.delete(k);
      if (cache.size >= 20_000) cache.delete(cache.keys().next().value!);
      cache.set(k, { at: Date.now(), result });
    },
    // Seconds to wait before these songs may be looked up; 0 once they were charged to the budget
    charge(target: Platform, tracks: PlaylistTrack[]): number {
      const now = Date.now();
      const isrc = tracks.filter(track => byIsrc(target, track)).length;
      const search = tracks.length - isrc;
      const waits = [isrc ? bucket(target, 'isrc').wait(isrc, now) : 0, search ? bucket(target, 'search').wait(search, now) : 0];
      if (Math.max(...waits) > 0) return Math.max(...waits);
      if (isrc) bucket(target, 'isrc').take(isrc);
      if (search) bucket(target, 'search').take(search);
      return 0;
    },
  };
}
