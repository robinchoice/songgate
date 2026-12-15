<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { inviteSlugs, NAME_MAX, platformSchema, platforms, type Platform } from '@app/shared';
  import { addFriend, loadFriends, shareInvite, social } from '#lib/friends.svelte.ts';
  import { t } from '#lib/i18n.ts';
  import Avatar from './Avatar.svelte';
  import Logo from './Logo.svelte';

  // Someone who sent an invite or a song: save them, then send your own service back
  let { name, platform, id, heading = 'h1' }: { name: string; platform: Platform; id?: string | undefined; heading?: 'h1' | 'h2' } = $props();
  let saved = $state(false);
  let nameField: HTMLInputElement;
  let missingName = $state(false);
  let myName = $state('');
  onMount(() => {
    loadFriends();
    saved = social.friends.some(friend => friend.name === name && friend.platform === platform);
    myName = social.me?.name ?? '';
  });

  function save() {
    addFriend({ name, platform });
    saved = true;
    nameField.focus();
  }

  async function answer(mine: Platform) {
    if (!myName.trim()) { missingName = true; nameField.focus(); return; }
    await shareInvite(page.url.origin, { name: myName.trim().slice(0, NAME_MAX), platform: mine }, t().inviteCopiedTo(name));
  }
</script>

<div class="who">
  <Avatar friend={{ name, platform }} size={heading === 'h1' ? 64 : 44} />
  <div>
    <svelte:element this={heading} class="title">{t().listensOn(name, platforms[platform])}</svelte:element>
    <p>{t().saveFriendHint(name, platforms[platform])}</p>
  </div>
</div>
<div class="actions">
  <a class="button primary" href="musiclink://app/friend?{new URLSearchParams({ name, service: inviteSlugs[platform], ...(id ? { u: id } : {}) })}">{t().saveInApp}</a>
  <button class="button ghost" aria-live="polite" onclick={save} disabled={saved}>{saved ? t().saved(name) : t().saveInBrowser}</button>
</div>
<div class="answer">
  <h3>{t().andYou}</h3>
  <p>{t().sendBack(name)}</p>
  <input bind:this={nameField} aria-label={t().yourName} aria-invalid={missingName} oninput={() => (missingName = false)} bind:value={myName} maxlength={NAME_MAX} placeholder={t().yourName} autocomplete="given-name" />
  {#if missingName}<p role="alert">{t().nameFirst}</p>{/if}
  <div class="services">
    {#each platformSchema.options as mine}
      <button onclick={() => answer(mine)}><Logo platform={mine} size={22} />{platforms[mine]}</button>
    {/each}
  </div>
</div>

<style>
  .who { display: flex; align-items: center; gap: 16px; text-align: left; }
  .title { font-size: 28px; margin: 0 0 4px; overflow-wrap: anywhere; }
  h2.title { font-size: 22px; }
  p { color: var(--muted); font-size: 14px; margin: 0; }
  p[role="alert"] { color: var(--error); }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
  .actions .button { flex: 1; }
  .answer { margin-top: 24px; padding-top: 20px; border-top: 1px solid var(--border); text-align: left; }
  h3 { font-size: 14px; margin: 0 0 4px; }
  input { width: 100%; margin-top: 14px; border: 1px solid var(--border-strong); background: rgb(0 0 0 / .2); color: var(--text); border-radius: 14px; padding: 12px 14px; }
  .services { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
  .services button { display: flex; align-items: center; gap: 10px; border: 1px solid var(--border); border-radius: 14px; background: rgb(255 255 255 / .06); color: var(--text); font-weight: 550; font-size: 14px; padding: 12px; text-align: left; }
  .services button:hover { background: rgb(255 255 255 / .1); }
</style>
