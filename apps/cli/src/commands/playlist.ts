import { countries, MATCH_MAX, playlistMatchSchema, playlistSchema, serviceName, youtubePlaylistUrls } from '@app/shared';
import { ApiFailure } from '../client';
import { type Command, EXIT, Failure, str } from '../command';
import { SLUG } from '../config';
import { targets } from './convert';

const DEFAULT_WAIT_SECONDS = 5;

// The video ID of a YouTube Music link to a song
const videoId = (url: string) => (new URL(url).hostname === 'music.youtube.com' ? new URL(url).searchParams.get('v') : null);

// A playlist link in, its songs with a link each on the target service out. Read-only: nothing
// is written to any account. The matches come in batches the API budgets per target, a 429 is waited out.
export const playlist: Command = {
  help: (m) => [
    ['playlist <link>|-', m.cliPlaylistHelp],
    [`  --to ${Object.keys(targets).join('|')}`, m.cliPlaylistToHelp],
  ],
  options: { to: { type: 'string' }, country: { type: 'string' } },
  async run({ api, values, positionals, m, io }) {
    const to = str(values.to);
    const country = str(values.country)?.toUpperCase() ?? 'DE';
    const list = Object.keys(targets).join('|');
    if (to === undefined) throw new Failure(`${m.cliMissingTarget(SLUG)}\n${list}`, EXIT.usage);
    const target = targets[to];
    if (!target) throw new Failure(m.cliBadOptions(`--to ${list}`, SLUG), EXIT.usage);
    if (!countries.some((code) => code === country)) throw new Failure(m.cliBadOptions(`--country ${countries.join('|')}`, SLUG), EXIT.usage);
    const [link, ...extra] = positionals;
    if (extra.length > 0) throw new Failure(m.cliBadOptions(extra.join(' '), SLUG), EXIT.usage);
    const input = (link === '-' ? await io.stdin() : (link ?? '')).trim();
    if (!input) throw new Failure(m.cliMissingPlaylistLink(SLUG), EXIT.usage);

    const source = await waiting(() => api.get(`/playlist?${new URLSearchParams({ input, country })}`, playlistSchema));
    const results: { found: boolean; url: string }[] = [];
    for (let i = 0; i < source.tracks.length; i += MATCH_MAX) {
      const tracks = source.tracks.slice(i, i + MATCH_MAX);
      const match = await waiting(() => api.post('/playlist/match', playlistMatchSchema, { target, country, tracks }));
      results.push(...match.results);
    }

    const ids = results.flatMap((result) => (result.found ? [videoId(result.url)] : [])).filter((id) => id !== null);
    const youtubePlaylists = target === 'youtubeMusic' ? youtubePlaylistUrls(ids) : undefined;
    const found = results.filter((result) => result.found).length;
    const { title, owner, platform, total } = source.source;
    return {
      data: { playlist: source, target, results, ...(youtubePlaylists && { youtubePlaylists }) },
      text: [
        title,
        m.playlistMeta(owner, serviceName(platform, 'song'), source.tracks.length),
        ...(source.truncated ? [m.spotifyTruncated(source.tracks.length, total)] : []),
        `${m.foundOn(found, source.tracks.length, serviceName(target, 'song'))}`,
        '',
        ...source.tracks.map((track, i) => {
          const result = results[i]!;
          const name = track.artist ? `${track.title} – ${track.artist}` : track.title;
          return `${i + 1}. ${name}  ${result.url}${result.found ? '' : `  (${m.cliSearchOnly})`}`;
        }),
        ...(youtubePlaylists?.length ? ['', ...youtubePlaylists] : []),
      ].join('\n'),
    };

    // Tells on stderr (text mode only) and retries after the API's Retry-After
    async function waiting<T>(call: () => Promise<T>): Promise<T> {
      for (;;) {
        try {
          return await call();
        } catch (error) {
          if (!(error instanceof ApiFailure) || error.code !== 'RATE_LIMITED') throw error;
          if (values.json !== true) io.err(m.waitingForLimit);
          await Bun.sleep((error.retryAfter ?? DEFAULT_WAIT_SECONDS) * 1000);
        }
      }
    }
  },
};
