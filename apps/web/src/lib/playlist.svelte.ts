import { MATCH_MAX, platforms, serviceOrder, type Platform, type Playlist, type PlaylistMatch, type PlaylistTrack } from '@app/shared';
import { api, ApiError } from '#lib/api.ts';
import { t } from '#lib/i18n.ts';

type Result = PlaylistMatch['results'][number];

// The last target service picked, kept on the device only
const TARGET_KEY = 'songgate-playlist-target';
// The service a visitor opened last on a share page
const OPENED_KEY = 'musiclink-service';

const isPlatform = (value: string | null): value is Platform => !!value && value in platforms;

export function targetsFor(source: Platform): Platform[] {
  return serviceOrder.filter(platform => platform !== source);
}

export function defaultTarget(source: Platform, own: Platform | undefined): Platform {
  const targets = targetsFor(source);
  for (const key of [TARGET_KEY, OPENED_KEY]) {
    const saved = localStorage.getItem(key);
    if (isPlatform(saved) && targets.includes(saved)) return saved;
  }
  return own && targets.includes(own) ? own : targets[0]!;
}

export function rememberTarget(platform: Platform) {
  try { localStorage.setItem(TARGET_KEY, platform); } catch {}
}

// The share page path, the counterpart of sharePath in the API
export function playlistSharePath({ platform, id, country }: Playlist['source']): string {
  return `/s/playlist/${platform === 'appleMusic' ? `am/${country.toLowerCase()}/${id}` : `${{ youtubeMusic: 'yt', spotify: 'sp', deezer: 'dz', tidal: 'td', amazonMusic: 'am' }[platform]}/${id}`}`;
}

const pause = (seconds: number, signal: AbortSignal) => new Promise<void>(resolve => {
  const timer = setTimeout(done, seconds * 1000);
  signal.addEventListener('abort', done, { once: true });
  function done() { clearTimeout(timer); signal.removeEventListener('abort', done); resolve(); }
});

// Finds a playlist's songs on one service at a time, 25 per request. Results stay per service, so
// switching back is instant and a service that was left half way continues where it stopped.
export class PlaylistMatching {
  results = $state.raw<Partial<Record<Platform, Result[]>>>({});
  target = $state<Platform>('spotify');
  // The API asked to wait (429)
  waiting = $state(false);
  error = $state('');
  #run: AbortController | undefined;

  constructor(private playlist: Playlist, target: Platform) {
    this.target = target;
  }

  start(target: Platform) {
    this.stop();
    this.target = target;
    void this.#fill(target, new AbortController());
  }

  stop() {
    this.#run?.abort();
    this.waiting = false;
  }

  async #fill(target: Platform, run: AbortController) {
    this.#run = run;
    this.error = '';
    const tracks: PlaylistTrack[] = this.playlist.tracks;
    try {
      while ((this.results[target]?.length ?? 0) < tracks.length) {
        const done = this.results[target]?.length ?? 0;
        let answer: PlaylistMatch | undefined;
        while (!answer) {
          try {
            answer = await api.post<PlaylistMatch>('/playlist/match', { target, country: this.playlist.source.country, tracks: tracks.slice(done, done + MATCH_MAX) }, run.signal, true);
          } catch (e) {
            if (run.signal.aborted) return;
            if (!(e instanceof ApiError && e.code === 'RATE_LIMITED')) throw e;
            this.waiting = true;
            await pause(e.retryAfter ?? 5, run.signal);
            if (run.signal.aborted) return;
          }
        }
        this.waiting = false;
        this.results = { ...this.results, [target]: [...(this.results[target] ?? []), ...answer.results] };
      }
    } catch (e) {
      if (run.signal.aborted) return;
      this.waiting = false;
      this.error = e instanceof Error ? e.message : t().requestFailed;
    }
  }
}
