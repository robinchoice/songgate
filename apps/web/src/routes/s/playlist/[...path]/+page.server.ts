import { error } from '@sveltejs/kit';
import { countries, linkedFriend, messages, type Playlist, serviceName, sourceLink } from '@app/shared';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, fetch, request, url, locals }) => {
  const m = messages[locals.locale];
  const link = sourceLink(`playlist/${params.path}`);
  if (!link) error(404, m.linkUnknown);
  const region = request.headers.get('accept-language')?.match(/^[a-z]{2}-([a-z]{2})/i)?.[1]?.toUpperCase();
  const country = countries.find(code => code === region) ?? 'DE';
  const response = await fetch(`/api/v1/playlist?${new URLSearchParams({ input: link, country })}`, { headers: { 'accept-language': locals.locale } });
  const body = await response.json();
  // Busy or unreachable services are temporary, only a playlist that cannot be read is a 404
  if (!response.ok) error(response.status === 429 || response.status >= 500 ? 503 : 404, body.error ?? m.linkFailed);
  const playlist = body as Playlist;
  const from = linkedFriend(url.searchParams.get('from'), url.searchParams.get('service'));
  const { source } = playlist;
  return {
    playlist,
    from,
    meta: { title: source.title, description: m.playlistMeta(source.owner, serviceName(source.platform, 'playlist'), source.total), image: source.artworkUrl ?? playlist.tracks.find(track => track.artworkUrl)?.artworkUrl ?? undefined },
  };
};
