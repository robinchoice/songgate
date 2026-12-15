<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import Logo from '#lib/components/Logo.svelte';
  import { MATCH_MAX, playlistText, serviceName, shareUrl, youtubePlaylistUrls, type Playlist } from '@app/shared';
  import { page } from '$app/state';
  import { social } from '#lib/friends.svelte.ts';
  import { t } from '#lib/i18n.ts';
  import { defaultTarget, playlistSharePath, PlaylistMatching, rememberTarget, targetsFor } from '#lib/playlist.svelte.ts';
  import { toast, toastError } from '#lib/toast.svelte.ts';

  // onclose: the cross back to the link field; the share page has none
  let { playlist, onclose }: { playlist: Playlist; onclose?: () => void } = $props();
  // One component per playlist: callers mount it anew for another one
  const { source, tracks, truncated } = untrack(() => playlist);
  const matching = new PlaylistMatching(untrack(() => playlist), targetsFor(source.platform)[0]!);
  const targets = targetsFor(source.platform);
  const total = tracks.length;
  const results = $derived(matching.results[matching.target] ?? []);
  const done = $derived(results.length);
  const found = $derived(results.filter(result => result.found).length);
  const running = $derived(done < total && !matching.error);
  const artworks = tracks.flatMap(track => track.artworkUrl ?? []);
  // The service picked is where the matching started, so the chips follow the results
  const videoIds = $derived(matching.target === 'youtubeMusic' ? results.flatMap(result => result.found ? new URL(result.url).searchParams.get('v') ?? [] : []) : []);
  const parts = $derived(youtubePlaylistUrls(videoIds));

  let canShare = $state(false);
  let chipRow: HTMLElement | undefined = $state();
  // The chosen chip stays in view in the scrolling row, without moving the page
  $effect(() => {
    matching.target;
    const chip = chipRow?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!chipRow || !chip) return;
    const { offsetLeft, offsetWidth } = chip;
    chipRow.scrollLeft = Math.max(0, offsetLeft - (chipRow.clientWidth - offsetWidth) / 2);
  });

  onMount(() => {
    canShare = typeof navigator.share === 'function';
    matching.start(defaultTarget(source.platform, social.me?.platform));
  });
  onDestroy(() => matching.stop());

  function pick(platform: (typeof targets)[number]) {
    rememberTarget(platform);
    // Picking the service again after a failure tries once more
    if (platform !== matching.target || matching.error) matching.start(platform);
  }

  async function copy(text: string, message: string) {
    try { await navigator.clipboard.writeText(text); toast(message); }
    catch { toastError(t().copyFailed); }
  }

  async function share() {
    const url = shareUrl(location.origin, playlistSharePath(source), social.me);
    if (!canShare) return copy(url, t().playlistLinkCopied);
    try { await navigator.share({ title: source.title, url }); }
    catch (e) { if (!(e instanceof DOMException && e.name === 'AbortError')) toastError(t().shareFailedCopy); }
  }
</script>

{#if source.artworkUrl || artworks[0]}<div class="backdrop" aria-hidden="true" style:background-image="url({JSON.stringify(source.artworkUrl ?? artworks[0])})"></div>{/if}
<section class="record">
  <div class="head">
    {#if artworks.length >= 4}
      <span class="cover mosaic" aria-hidden="true">{#each artworks.slice(0, 4) as artwork, i (i)}<img src={artwork} alt="" referrerpolicy="no-referrer" />{/each}</span>
    {:else if source.artworkUrl}<img class="cover" src={source.artworkUrl} alt="" referrerpolicy="no-referrer" />
    {:else}<span class="cover placeholder" aria-hidden="true">♪</span>{/if}
    <div class="titles">
      <h1 tabindex="-1">{source.title}</h1>
      <p class="meta">{t().playlistMeta(source.owner, serviceName(source.platform, 'playlist'), source.total)}</p>
    </div>
    {#if onclose}<button class="newlink" type="button" aria-label={t().otherLink} title={t().otherLink} onclick={onclose}>×</button>{/if}
  </div>
  {#if truncated}<p class="note">{t().spotifyTruncated(total, source.total)}</p>{/if}
  <div class="chips" bind:this={chipRow} role="group" aria-label={t().targetService}>
    {#each targets as platform (platform)}
      <button type="button" class="chip" aria-pressed={matching.target === platform} onclick={() => pick(platform)}><Logo {platform} kind="playlist" size={18} />{serviceName(platform, 'playlist')}</button>
    {/each}
  </div>
  <div aria-live="polite">
    <div class="progress">
      {#if running}<span class="spinner small"></span>{/if}
      <span>{t().foundOn(found, total, serviceName(matching.target, 'playlist'))}{running ? ` · ${t().openCount(total - done)}` : done - found ? ` · ${t().searchOnlyCount(done - found)}` : ''}</span>
    </div>
    <div class="meter"><i style:width="{(done / total) * 100}%"></i></div>
    {#if matching.waiting}<p class="note">{t().waitingForLimit}</p>{/if}
    {#if matching.error}<p class="error" role="alert"><strong>{t().notYet}</strong> {matching.error}</p>{/if}
  </div>
  <ol class="tracks">
    {#each tracks as track, i (i)}
      {@const result = results[i]}
      <li class="track">
        <span class="no">{i + 1}</span>
        {#if track.artworkUrl}<img class="art" src={track.artworkUrl} alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" />{:else}<span class="art" aria-hidden="true">♪</span>{/if}
        <span class="tt"><strong>{track.title}</strong><small>{track.artist}</small></span>
        {#if result?.found}<a class="status" aria-label={`${t().open} · ${track.title} · ${track.artist}`} href={result.url} target="_blank" rel="noreferrer"><Logo platform={matching.target} kind="playlist" size={16} />{t().open}</a>
        {:else if result}<a class="status search" aria-label={`${t().searchOnly} · ${track.title} · ${track.artist}`} href={result.url} target="_blank" rel="noreferrer">{t().searchOnly}</a>
        {:else if matching.error}<span class="status wait" aria-hidden="true">–</span>
        {:else}<span class="status wait" aria-hidden="true"><span class="spinner small" class:still={!running || i >= done + MATCH_MAX}></span></span>{/if}
      </li>
    {/each}
  </ol>
</section>
<div class="sticky">
  <div class="out">
    <div class="actions">
      <button class="button primary" type="button" onclick={share}>{canShare ? t().sharePlaylist : t().copyPlaylistLink}</button>
      <button class="button ghost" type="button" disabled={done < total} onclick={() => copy(playlistText(playlist, results, location.origin, page.data.locale), t().listCopied)}>{t().copyList}</button>
    </div>
    {#if !running && parts.length}
      <div class="yt">
        {#each parts as url, part (url)}
          {@const from = part * 50 + 1}
          <a class="button ghost" href={url} target="_blank" rel="noreferrer"><Logo platform="youtubeMusic" kind="playlist" size={16} />{parts.length > 1 ? t().playPart(part + 1, from, Math.min(videoIds.length, from + 49)) : t().playOnYouTube}</a>
        {/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .backdrop { position: fixed; inset: -10%; background: center / cover; filter: blur(90px) saturate(1.3); opacity: .26; pointer-events: none; animation: fade .8s ease-out; }
  @keyframes fade { from { opacity: 0; } }
  .record { display: flex; flex-direction: column; gap: 18px; animation: rise .45s ease-out; }
  @keyframes rise { from { opacity: 0; transform: translateY(10px); } }
  .head { display: flex; align-items: center; gap: 16px; }
  .cover { width: 96px; height: 96px; border-radius: 12px; object-fit: cover; flex-shrink: 0; box-shadow: 0 24px 50px -24px rgb(0 0 0 / .9); }
  .mosaic { display: grid; grid: 1fr 1fr / 1fr 1fr; overflow: hidden; }
  .mosaic img { width: 100%; height: 100%; object-fit: cover; }
  .placeholder { display: grid; place-items: center; background: var(--raised); font-size: 36px; color: var(--muted); }
  .titles { min-width: 0; flex: 1; }
  .record h1 { font-size: clamp(28px, 4.4vw, 40px); margin: 0 0 4px; overflow-wrap: anywhere; }
  .meta { color: var(--muted); font-size: 14px; margin: 0; }
  .newlink { align-self: flex-start; flex-shrink: 0; width: 34px; height: 34px; border-radius: 50%; border: 0; background: rgb(255 255 255 / .08); color: var(--muted); font-size: 20px; line-height: 1; }
  .newlink:hover { background: rgb(255 255 255 / .14); color: var(--text); }
  .note { margin: 0; padding: 10px 12px; border-left: 3px solid var(--border-strong); color: var(--muted); font-size: 13.5px; }
  .error { margin: 10px 0 0; padding-left: 12px; border-left: 3px solid var(--error); color: var(--muted); font-size: 14px; }
  .error strong { color: var(--text); font-weight: 600; }

  .chips { display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; padding: 5px; margin: -3px; position: relative; }
  .chip { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px 8px 10px; border-radius: 999px; background: rgb(255 255 255 / .06); border: 1px solid var(--border); color: var(--text); font-weight: 600; font-size: 14px; white-space: nowrap; }
  .chip:hover { background: rgb(255 255 255 / .1); }
  .chip[aria-pressed="true"] { background: linear-gradient(rgb(36 35 42 / .92), rgb(36 35 42 / .92)) padding-box, var(--gradient) border-box; border-color: transparent; }

  .progress { display: flex; align-items: center; gap: 10px; font-size: 14px; color: var(--muted); }
  .meter { height: 4px; border-radius: 2px; background: var(--raised); overflow: hidden; margin-top: 8px; }
  .meter i { display: block; height: 100%; background: var(--gradient); transition: width .2s; }
  .spinner { display: inline-block; width: 14px; height: 14px; border-radius: 50%; flex-shrink: 0; background: conic-gradient(from 0deg, transparent 0 25%, #80CD84, #57C6BB); mask: radial-gradient(circle, transparent 4.5px, #000 5.5px); animation: spin .9s linear infinite; }
  /* Rows far from the running batch stand still, hundreds of animations would cost the scrolling */
  .spinner.still { animation: none; opacity: .35; }
  @keyframes spin { to { transform: rotate(1turn); } }

  .tracks { list-style: none; margin: 0; padding: 0; border-top: 1px solid var(--border); }
  .track { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-bottom: 1px solid var(--border); min-width: 0; content-visibility: auto; contain-intrinsic-size: auto 57px; }
  .no { width: 24px; text-align: right; color: var(--muted); font-size: 13px; flex-shrink: 0; font-variant-numeric: tabular-nums; }
  .art { width: 40px; height: 40px; border-radius: 6px; flex-shrink: 0; object-fit: cover; background: var(--raised); display: grid; place-items: center; color: var(--muted); }
  .tt { flex: 1; min-width: 0; }
  .tt strong, .tt small { display: block; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .tt strong { font-weight: 600; font-size: 15px; }
  .tt small { color: var(--muted); font-size: 13px; }
  .status { min-height: 44px; flex-shrink: 0; display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: var(--text); text-decoration: none; padding: 6px 12px; border-radius: 999px; border: 1px solid var(--border-strong); }
  .status:hover { background: var(--raised); }
  .status.search { color: var(--muted); border-style: dashed; }
  .status.wait { border-color: transparent; color: var(--muted); }

  .sticky { position: sticky; bottom: 0; padding: 12px 0 16px; background: linear-gradient(transparent, var(--bg) 30%); }
  .out { padding: 14px 16px; border-radius: 16px; background: var(--bg); border: 1px solid var(--border); }
  .actions { display: flex; gap: 8px; flex-wrap: wrap; }
  .actions .button { flex: 1; }
  .yt { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 8px; }
  .yt .button { flex: 1; padding: 10px 14px; font-size: 14px; }
  .actions .button, .yt .button { white-space: normal; text-align: center; }

  @media(max-width: 650px) {
    .cover { width: 68px; height: 68px; border-radius: 10px; }
    .record h1 { font-size: 26px; }
    .record { gap: 14px; }
  }
</style>
