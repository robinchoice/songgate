<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { renderSVG } from 'uqr';
  import { NAME_MAX, platformSchema, platforms, type Friend, type Platform } from '@app/shared';
  import { addFriend, addGroup, inviteUrl, loadFriends, removeFriend, removeGroup, shareInvite, social, updateFriend } from '#lib/friends.svelte.ts';
  import { t } from '#lib/i18n.ts';
  import Avatar from './Avatar.svelte';

  // Picking friends or a group also picks their services, the page can change those on its own
  let { selected = $bindable([]), services = $bindable([]) }: { selected: string[]; services: Platform[] } = $props();
  let panel = $state<'' | 'add' | 'group' | 'invite' | 'edit'>('');
  let name = $state('');
  let nameField = $state<HTMLInputElement>();
  let inviteButton: HTMLButtonElement;
  let row: HTMLDivElement;
  const nameLabel = $derived(panel === 'group' ? t().groupName : panel === 'invite' ? t().yourName : t().name);

  async function focusSaved(kind: 'contact' | 'group' | 'edit', value: string) {
    await tick();
    const buttons = row.querySelectorAll<HTMLButtonElement>(`button[data-${kind}]`);
    Array.from(buttons).find(button => button.dataset[kind] === value)?.focus();
  }
  let platform = $state<Platform>('spotify');
  // The contact being changed while editing
  let editing = $state('');
  onMount(loadFriends);
  // Face to face the invite is scanned instead of sent
  const qr = $derived(panel === 'invite' && name.trim() ? renderSVG(inviteUrl(location.origin, { name: name.trim().slice(0, NAME_MAX), platform }), { border: 2 }) : '');

  function pick(names: string[]) {
    selected = names;
    services = [...new Set(social.friends.filter(friend => names.includes(friend.name)).map(friend => friend.platform))];
  }
  const toggle = (friend: string) => pick(selected.includes(friend) ? selected.filter(other => other !== friend) : [...selected, friend]);
  const groupOn = (members: string[]) => members.length === selected.length && members.every(member => selected.includes(member));
  const anyGroup = $derived(social.groups.some(group => groupOn(group.members)));
  async function open(next: typeof panel) {
    panel = panel === next ? '' : next;
    editing = '';
    name = next === 'invite' ? social.me?.name ?? '' : '';
    platform = next === 'invite' ? social.me?.platform ?? 'spotify' : 'spotify';
    await tick();
    nameField?.focus();
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    const value = name.trim().slice(0, NAME_MAX);
    if (!value) return;
    if (panel === 'add') { addFriend({ name: value, platform }); pick([...selected.filter(other => other !== value), value]); }
    if (panel === 'group') addGroup(value, selected);
    if (panel === 'invite') { invite(value); return; }
    if (panel === 'edit') {
      updateFriend(editing, { name: value, platform });
      // Services picked by hand stay unless a picked contact changed
      if (selected.includes(editing)) pick([...new Set(selected.map(other => other === editing ? value : other))]);
      editing = '';
      focusSaved('edit', value);
      return;
    }
    focusSaved(panel === 'group' ? 'group' : 'contact', value);
    panel = '';
  }

  async function change(friend: Friend) {
    if (editing === friend.name) { editing = ''; return; }
    editing = friend.name;
    name = friend.name;
    platform = friend.platform;
    await tick();
    nameField?.focus();
  }

  async function remove(name: string, group: boolean) {
    if (group) removeGroup(name);
    else removeContact(name);
    await tick();
    (row.querySelector('button') ?? inviteButton).focus();
  }

  function removeContact(friend: string) {
    removeFriend(friend);
    if (selected.includes(friend)) pick(selected.filter(other => other !== friend));
    if (editing === friend) editing = '';
    // Without contacts there is nothing left to edit, and no button to leave
    if (!social.friends.length) panel = '';
  }

  async function invite(value: string) {
    if (await shareInvite(location.origin, { name: value, platform }, t().inviteCopied)) {
      panel = '';
      inviteButton.focus();
    }
  }
</script>

<div class="friends">
  <div class="head"><span>{t().toWhom} <small>{social.friends.length ? t().toWhomHint : t().toWhomHintEmpty}</small></span>
    <span class="links">{#if social.friends.length}<button type="button" aria-expanded={panel === 'edit'} onclick={() => open('edit')}>{panel === 'edit' ? t().done : t().edit}</button>{/if}<button type="button" bind:this={inviteButton} aria-expanded={panel === 'invite'} onclick={() => open('invite')}>{t().myInvite}</button></span>
  </div>
  <div class="row" bind:this={row} role="group" aria-label={t().toWhom}>
    {#if panel === 'edit'}
      {#each social.groups as group (group.name)}
        <span class="pick split"><span class="label"><span class="count" aria-hidden="true">{group.members.length}</span>{group.name}</span><button type="button" class="x" onclick={() => remove(group.name, true)} aria-label={t().remove(group.name)}><span class="remove" aria-hidden="true">×</span></button></span>
      {/each}
      {#each social.friends as friend (friend.name)}
        <span class="pick split" class:active={editing === friend.name}><button type="button" class="label" data-edit={friend.name} aria-expanded={editing === friend.name} onclick={() => change(friend)} aria-label={t().editFriend(friend.name)} title={platforms[friend.platform]}><Avatar {friend} />{friend.name}</button><button type="button" class="x" onclick={() => remove(friend.name, false)} aria-label={t().remove(friend.name)}><span class="remove" aria-hidden="true">×</span></button></span>
      {/each}
    {:else}
      <button type="button" class="pick text" aria-pressed={!services.length} onclick={() => { selected = []; services = []; }}>{t().everyone}</button>
      {#each social.groups as group (group.name)}
        <button type="button" class="pick" data-group={group.name} aria-pressed={groupOn(group.members)} onclick={() => pick(groupOn(group.members) ? [] : group.members.filter(member => social.friends.some(friend => friend.name === member)))}><span class="count" aria-hidden="true">{group.members.length}</span>{group.name}</button>
      {/each}
      {#each social.friends as friend (friend.name)}
        <button type="button" class="pick" data-contact={friend.name} aria-pressed={selected.includes(friend.name) && !anyGroup} onclick={() => toggle(friend.name)} title={platforms[friend.platform]}><Avatar {friend} />{friend.name}</button>
      {/each}
      <button type="button" class="pick text add" aria-expanded={panel === 'add'} onclick={() => open('add')}>{t().addNew}</button>
      {#if selected.length > 1 && !anyGroup}<button type="button" class="pick text add" onfocus={event => event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })} aria-expanded={panel === 'group'} onclick={() => open('group')}>{t().saveAsGroup}</button>{/if}
    {/if}
  </div>
  {#if !social.friends.length && !panel}<p class="empty">{t().friendsEmpty}</p>{/if}
  {#if panel === 'add' || panel === 'group' || panel === 'invite' || editing}
    <form class="panel" onsubmit={submit}>
      <p>{panel === 'edit' ? t().editFriend(editing) : panel === 'add' ? t().addFriendHint : panel === 'group' ? t().groupOf(selected.join(', ')) : t().inviteHint}</p>
      <input bind:this={nameField} aria-label={nameLabel} bind:value={name} maxlength={NAME_MAX} placeholder={nameLabel} required />
      {#if panel !== 'group'}<select aria-label={t().musicService} bind:value={platform}>{#each platformSchema.options as key}<option value={key}>{platforms[key]}</option>{/each}</select>{/if}
      <button type="submit" class="button primary">{panel === 'invite' ? t().shareInvite : t().save}</button>
      {#if qr}<figure class="qr"><span role="img" aria-label={t().inviteQr}>{@html qr}</span><figcaption>{t().scanHint}</figcaption></figure>{/if}
    </form>
  {/if}
</div>

<style>
  .friends { margin-bottom: 14px; }
  .head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; font-size: 14px; font-weight: 600; margin-bottom: 10px; }
  .head small { color: var(--muted); font-weight: 400; font-size: 13px; }
  .links { display: flex; gap: 14px; flex-shrink: 0; }
  .links button { background: none; border: 0; padding: 0; color: var(--muted); font-size: 13px; font-weight: 500; text-decoration: underline; text-underline-offset: 3px; }
  .empty { margin: 10px 0 0; font-size: 13px; color: var(--muted); }
  .row { display: flex; flex-wrap: wrap; gap: 8px; }
  .pick { min-height: 44px; display: inline-flex; align-items: center; gap: 8px; padding: 5px 14px 5px 5px; border-radius: 999px; border: 1px solid var(--border-strong); background: rgb(255 255 255 / .03); color: var(--text); font-size: 14px; font-weight: 550; }
  .pick:hover { background: var(--raised); }
  .pick.text { padding: 9px 14px; }
  .pick.add { border-style: dashed; color: var(--muted); }
  .split { padding: 0; gap: 0; }
  .split .label { display: inline-flex; align-items: center; gap: 8px; padding: 5px 6px 5px 5px; background: none; border: 0; color: inherit; font: inherit; }
  .split .x { display: grid; place-items: center; align-self: stretch; padding: 0 10px 0 6px; background: none; border: 0; }
  .pick[aria-pressed="true"], .pick.active { background: linear-gradient(var(--raised), var(--raised)) padding-box, var(--gradient) border-box; border: 1px solid transparent; }
  .count { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--raised); font-size: 12px; }
  .remove { display: grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; background: var(--error); color: var(--ink); font-size: 12px; }
  .panel { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; align-items: center; padding: 14px; border-radius: 18px; border: 1px solid var(--border); background: rgb(0 0 0 / .2); }
  .panel p { width: 100%; margin: 0; font-size: 13px; color: var(--muted); }
  .panel input, .panel select { flex: 1; min-width: 140px; border: 1px solid var(--border-strong); background: var(--bg); color: var(--text); border-radius: 12px; padding: 10px 12px; }
  .qr { width: 100%; margin: 4px 0 0; display: flex; align-items: center; gap: 14px; }
  .qr span { width: 132px; flex-shrink: 0; line-height: 0; border-radius: 8px; overflow: hidden; }
  .qr :global(svg) { display: block; width: 100%; height: auto; }
  .qr figcaption { font-size: 13px; color: var(--muted); }
  @media(max-width: 650px) {
    .head small { display: none; }
    .row { flex-wrap: nowrap; overflow-x: auto; margin-right: -18px; padding-right: 18px; scrollbar-width: none; }
    .pick { flex-shrink: 0; }
    .pick:focus-visible { outline-offset: -3px; }
  }
</style>
