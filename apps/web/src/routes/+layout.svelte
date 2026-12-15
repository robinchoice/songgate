<script lang="ts">
  import { APP_BAND, APP_NAME, bandColor, bandGradient, GLOW } from '@app/shared';
  import { browser } from '$app/env';
  import { page } from '$app/state';
  import { feedback } from '#lib/feedback.svelte.ts';
  import Feedback from '#lib/components/Feedback.svelte';
  import Toasts from '#lib/components/Toasts.svelte';
  import { t } from '#lib/i18n.ts';
  let { children } = $props();

  // Link previews. Public pages override them with meta in their load,
  // pages with ssr = false don't get any (link crawlers run no JavaScript).
  const meta = $derived({ title: APP_NAME, description: t().tagline, image: '', ...page.data.meta });
</script>

<svelte:head>
  <title>{t().pageTitle}</title>
  <meta name="description" content={meta.description} />
  <meta property="og:site_name" content={APP_NAME} />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content={page.data.locale === 'de' ? 'de_DE' : 'en_US'} />
  <meta property="og:title" content={meta.title} />
  <meta property="og:description" content={meta.description} />
  {#if meta.image}
    <meta property="og:image" content={meta.image} />
  {:else}
    <meta property="og:image" content="{page.url.origin}/og-image-{page.data.locale}.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="{APP_NAME}: {t().tagline}" />
  {/if}
  <meta name="twitter:card" content="summary_large_image" />
</svelte:head>
<div class="root" style:--gradient={bandGradient(APP_BAND, GLOW)} style:--accent={bandColor((APP_BAND.from + APP_BAND.to) / 2, GLOW)}>
  <div inert={!!feedback.kind}>{@render children()}</div>
  {#if browser}<Feedback />{/if}
  <Toasts />
</div>

<style>
  @font-face {
    font-family: 'Bricolage Grotesque';
    font-weight: 200 800;
    font-stretch: 75% 100%;
    font-display: swap;
    src: url('/fonts/bricolage-grotesque-latin.woff2') format('woff2');
  }
  @font-face {
    font-family: 'Bricolage Grotesque';
    font-weight: 200 800;
    font-stretch: 75% 100%;
    font-display: swap;
    src: url('/fonts/bricolage-grotesque-latin-ext.woff2') format('woff2');
    unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
  }
  :global(:root) {
    color-scheme: dark;
    --bg: #0E0D12;
    --surface: #16151B;
    --raised: #201F25;
    --border: rgb(255 255 255 / 0.07);
    --border-strong: rgb(255 255 255 / 0.14);
    --text: #F2F0EA;
    --muted: #9A98A3;
    --error: #F2545B;
    --ink: #17171A;
    --radius: 12px;
    --font-display: 'Bricolage Grotesque', system-ui, sans-serif;
    --spectrum: linear-gradient(90deg, #F2545B, #FB8C45, #F2C14E, #6CCF8E, #46BFE0, #8E92F8, #C39BF2);
  }
  /* viewport-fit=cover in app.html: notch, home indicator and rounded corners stay clear */
  .root { padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
  :global(*) { box-sizing: border-box; }
  :global(body) { margin: 0; background: var(--bg); color: var(--text); font-family: Inter, ui-sans-serif, system-ui, sans-serif; line-height: 1.55; }
  :global(h1), :global(h2), :global(h3), :global(.brand), :global(.step-number) { font-family: var(--font-display); font-weight: 780; font-stretch: 80%; font-variation-settings: 'wdth' 80, 'wght' 780; letter-spacing: -0.035em; line-height: 1.03; }
  :global(button), :global(input), :global(select) { font: inherit; }
  :global(button), :global(a), :global(input), :global(select) { -webkit-tap-highlight-color: transparent; }
  :global(button) { cursor: pointer; }
  :global(button:disabled) { cursor: default; opacity: .5; }
  :global(a) { color: var(--accent); }
  /* Pill buttons: the gradient only on the one main action of an area */
  :global(.button) { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border: 1px solid transparent; border-radius: 999px; padding: 12px 22px; font-size: 15px; font-weight: 650; text-decoration: none; white-space: nowrap; }
  :global(.button.primary) { background: var(--gradient); color: var(--ink); }
  :global(.button.primary:hover:not(:disabled)) { filter: brightness(1.05); }
  :global(.button.ghost) { background: transparent; color: var(--text); border-color: var(--border-strong); font-weight: 550; }
  :global(.button.ghost:hover:not(:disabled)) { background: var(--raised); }
  :global(input::placeholder), :global(textarea::placeholder) { color: var(--muted); opacity: 1; }
  :global(:focus-visible) { outline: 2px solid var(--accent); outline-offset: 2px; }
</style>
