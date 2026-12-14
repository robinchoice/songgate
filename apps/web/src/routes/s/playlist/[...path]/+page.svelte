<script lang="ts">
  import Avatar from '#lib/components/Avatar.svelte';
  import Playlist from '#lib/components/Playlist.svelte';
  import PleasanceFooter from '#lib/components/PleasanceFooter.svelte';
  import { t } from '#lib/i18n.ts';
  let { data } = $props();
</script>

<svelte:head><title>{data.meta.title} · Songgate</title></svelte:head>

<div class="shell">
  <header><a href="/" class="brand"><img class="brand-icon" src="/favicon.svg" alt="" width="30" height="30" /> Songgate</a></header>
  <main>
    {#if data.from}<div class="from"><Avatar friend={data.from} size={30} /><span><b>{data.from.name}</b> {t().sentYou('playlist')}</span></div>
    {:else}<div class="from">{t().forYou('playlist')}</div>{/if}
    <!-- A new share link is a new playlist, so the component starts over -->
    {#key data.playlist.source.id}<Playlist playlist={data.playlist} />{/key}
    <section class="promo">
      <img src="/favicon.svg" alt="" width="44" height="44" />
      <div>
        <strong>{t().shareYourself}</strong>
        <p>{t().shareYourselfHint}</p>
      </div>
      <a class="button primary" href="/">{t().openSonggate}</a>
    </section>
  </main>
  <PleasanceFooter />
</div>

<style>
  .shell { position: relative; max-width: 1040px; min-height: 100dvh; margin: auto; padding: 0 32px; display: flex; flex-direction: column; }
  header { padding: 20px 0; }
  .brand { display: inline-flex; align-items: center; gap: 9px; font-size: 22px; text-decoration: none; color: var(--text); }
  main { flex: 1; width: 100%; max-width: 640px; margin: 0 auto; padding: 8px 0 40px; }
  .from { display: flex; align-items: center; gap: 10px; color: var(--muted); font-size: 14px; margin-bottom: 14px; }
  .from b { color: var(--text); font-weight: 600; }
  .promo { display: flex; align-items: center; gap: 16px; margin-top: 22px; padding: 18px 20px; border-radius: 18px; background: linear-gradient(rgb(40 39 46 / .92), rgb(40 39 46 / .92)) padding-box, var(--gradient) border-box; border: 1px solid transparent; }
  .promo img { flex: none; }
  .promo div { flex: 1; min-width: 0; }
  .promo strong { display: block; font-size: 18px; font-weight: 650; }
  .promo p { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
  @media(max-width: 650px) {
    .shell { padding: 0 18px; }
    header { padding: 14px 0; }
    .promo { flex-wrap: wrap; }
    .promo .button { flex: 1 0 100%; }
  }
</style>
