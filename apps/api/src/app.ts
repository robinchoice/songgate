import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { HTTPException } from 'hono/http-exception';
import type { Database } from '@app/db';
import { conversionInput, playlistMatchRequestSchema, type Playlist, type Song } from '@app/shared';
import { t } from './lib/i18n';
import { createMatchState } from './lib/match-state';
import { matchTracks, readPlaylist, resolve, resolveAll, searchUrl } from './lib/music';
import { ResolutionError } from './lib/providers';
import { captureException } from './monitoring';
import { accountRoutes } from './routes/accounts';
import { agentRoutes } from './routes/agents';
import { phoneRoutes } from './routes/phone';
import { feedbackRoutes } from './routes/feedback';

const songInput = conversionInput.omit({ target: true });

// Without a database there is no feedback and no accounts, the converter needs neither. Tests pass their own lookups.
export function createApp({ db, resolve: resolver = resolve, resolveAll: resolveSong = resolveAll, readPlaylist: playlistReader = readPlaylist, matchTracks: matcher = matchTracks }: { db?: Database; resolve?: typeof resolve; resolveAll?: typeof resolveAll; readPlaylist?: typeof readPlaylist; matchTracks?: typeof matchTracks } = {}) {
  let windowStart = Date.now();
  let requests = 0;
  const limit = (c: { header: (name: string, value: string) => void }) => {
    if (Date.now() - windowStart >= 60_000) {
      windowStart = Date.now();
      requests = 0;
    }
    if (++requests > 60) {
      c.header('Retry-After', String(Math.ceil((windowStart + 60_000 - Date.now()) / 1000)));
      throw new ResolutionError('RATE_LIMITED');
    }
  };
  // Share pages get opened by every member of a group chat and by link previews,
  // so finished lookups stay in memory for a day instead of hitting the services again
  const songs = new Map<string, { at: number; song: Song }>();
  // Playlists the same way, for an hour: they change, and a long one costs many requests
  const playlists = new Map<string, { at: number; playlist: Playlist }>();
  const matches = createMatchState();
  return new Hono()
    .onError((error, c) => {
      if (error instanceof ResolutionError) {
        const status = error.code === 'RATE_LIMITED' ? 429 : error.code === 'NETWORK' ? 502 : 422;
        return c.json({ error: t(c).failures[error.code], code: error.code, searchUrl: error.searchUrl }, status);
      }
      if (error instanceof HTTPException) return c.json({ error: error.message }, error.status);
      captureException(error);
      return c.json({ error: t(c).internalError }, 500);
    })
    // The CI compares revision with the deployed commit
    .get('/api/health', c => c.json({ status: 'ok', revision: process.env.APP_VERSION || 'dev' }))
    // /llms.txt, /llms-full.txt and <page>.md, forwarded by the web server
    .route('/', agentRoutes)
    // Apps send their platform and build number. Below the minimum from the env they get 426
    // and ask for an update; feedback stays open to them. Web and older builds send nothing.
    .use('/api/v1/*', async (c, next) => {
      const platform = c.req.header('x-app-platform');
      const minimum = Number(platform === 'ios' ? process.env.MIN_BUILD_IOS : platform === 'android' ? process.env.MIN_BUILD_ANDROID : 0) || 0;
      const build = Number(c.req.header('x-app-build'));
      if (c.req.path !== '/api/v1/feedback' && Number.isInteger(build) && build > 0 && build < minimum) {
        return c.json({ error: t(c).updateRequired, code: 'UPDATE_REQUIRED' }, 426);
      }
      await next();
    })
    // The app asks this at launch, the check above answers it
    .get('/api/v1/app', c => c.json({ ok: true }))
    .use('/api/v1/convert', bodyLimit({ maxSize: 8192, onError: c => c.json({ error: t(c).textTooLong }, 413) }))
    .post('/api/v1/convert', async c => {
      let body: unknown;
      try { body = await c.req.json(); } catch { return c.json({ error: t(c).failures.INVALID_LINK }, 400); }
      const parsed = conversionInput.safeParse(body);
      if (!parsed.success) return c.json({ error: t(c).failures.INVALID_LINK }, 400);
      limit(c);
      c.header('Cache-Control', 'no-store');
      return c.json(await resolver(parsed.data, { signal: c.req.raw.signal }));
    })
    .get('/api/v1/song', async c => {
      const parsed = songInput.safeParse(c.req.query());
      if (!parsed.success) return c.json({ error: t(c).failures.INVALID_LINK }, 400);
      const key = `${parsed.data.country} ${parsed.data.input}`;
      const cached = songs.get(key);
      if (cached && Date.now() - cached.at < 86_400_000) return c.json(cached.song);
      limit(c);
      const song = await resolveSong(parsed.data, { signal: c.req.raw.signal });
      songs.delete(key);
      if (songs.size >= 1000) songs.delete(songs.keys().next().value!);
      songs.set(key, { at: Date.now(), song });
      return c.json(song);
    })
    .get('/api/v1/playlist', async c => {
      const parsed = songInput.safeParse(c.req.query());
      if (!parsed.success) return c.json({ error: t(c).failures.INVALID_LINK }, 400);
      const key = `${parsed.data.country} ${parsed.data.input}`;
      const cached = playlists.get(key);
      if (cached && Date.now() - cached.at < 3_600_000) return c.json(cached.playlist);
      limit(c);
      const playlist = await playlistReader(parsed.data, { signal: c.req.raw.signal });
      playlists.delete(key);
      if (playlists.size >= 100) playlists.delete(playlists.keys().next().value!);
      playlists.set(key, { at: Date.now(), playlist });
      return c.json(playlist);
    })
    .use('/api/v1/playlist/match', bodyLimit({ maxSize: 256 * 1024, onError: c => c.json({ error: t(c).textTooLong }, 413) }))
    .post('/api/v1/playlist/match', async c => {
      let body: unknown;
      try { body = await c.req.json(); } catch { return c.json({ error: t(c).failures.INVALID_LINK }, 400); }
      const parsed = playlistMatchRequestSchema.safeParse(body);
      if (!parsed.success) return c.json({ error: t(c).failures.INVALID_LINK }, 400);
      const { target, country, tracks } = parsed.data;
      const results = tracks.map(track => matches.direct(target, track, () => searchUrl(target, track, country)) ?? matches.cached(target, country, track));
      const open = tracks.flatMap((track, i) => results[i] ? [] : [i]);
      if (open.length) {
        const wait = matches.charge(target, open.map(i => tracks[i]!));
        if (wait) {
          c.header('Retry-After', String(wait));
          throw new ResolutionError('RATE_LIMITED');
        }
        const found = await matcher({ target, country, tracks: open.map(i => tracks[i]!) }, { signal: c.req.raw.signal });
        open.forEach((i, n) => {
          const track = tracks[i]!;
          const result = found[n];
          if (result) matches.remember(target, country, track, result);
          results[i] = result ?? { found: false, url: searchUrl(target, track, country) };
        });
      }
      return c.json({ results });
    })
    .use('/api/v1/feedback', bodyLimit({ maxSize: 8 * 1024 * 1024, onError: c => c.json({ error: t(c).screenshotTooLarge }, 413) }))
    .route('/api/v1/feedback', db ? feedbackRoutes(db) : new Hono())
    .use('/api/v1/*', bodyLimit({ maxSize: 256 * 1024, onError: c => c.json({ error: t(c).textTooLong }, 413) }))
    .route('/api/v1', db ? accountRoutes(db) : new Hono())
    .route('/api/v1', db ? phoneRoutes(db) : new Hono())
    .notFound(c => c.json({ error: t(c).notFound }, 404));
}
