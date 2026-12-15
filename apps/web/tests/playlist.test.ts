import { expect, test } from '@playwright/test';
import type { Playlist, PlaylistMatch, PlaylistMatchRequest } from '@app/shared';

const COUNT = 30;
const playlist: Playlist = {
  source: { platform: 'spotify', id: '37i9dQZF1DX4o1oenSJRJd', country: 'DE', url: 'https://open.spotify.com/playlist/37i9dQZF1DX4o1oenSJRJd', title: 'All Out 90s', owner: 'Spotify', artworkUrl: null, total: 150 },
  tracks: Array.from({ length: COUNT }, (_, i) => ({ title: `Song ${i + 1}`, artist: `Artist ${i + 1}`, url: `https://open.spotify.com/track/${String(i).padStart(22, '0')}`, artworkUrl: null })),
  truncated: true,
};

// Every fifth song is found only as a search
const answer = (request: PlaylistMatchRequest): PlaylistMatch => ({
  results: request.tracks.map(track => {
    const n = Number(track.title.replace('Song ', ''));
    return n % 5 === 0 ? { found: false, url: `https://music.example/search/${n}` } : { found: true, url: `https://music.example/${request.target}/${n}` };
  }),
});

test.beforeEach(async ({ page }) => {
  await page.route('**/api/v1/song?*', route => route.fulfill({ status: 422, json: { error: 'Das ist eine Playlist.', code: 'PLAYLIST' } }));
  await page.route('**/api/v1/playlist?*', route => route.fulfill({ json: playlist }));
});

async function open(page: import('@playwright/test').Page) {
  await page.goto('/app');
  await page.getByLabel('Link zu Song, Album, Playlist oder Podcast').fill(playlist.source.url);
  await expect(page.getByText('Playlist aus Spotify')).toBeVisible();
  await page.getByRole('button', { name: 'Finden' }).click();
}

test('a playlist link lists the songs on one service, switching the service matches again, the list can be copied', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const targets: string[] = [];
  const batches: number[] = [];
  await page.route('**/api/v1/playlist/match', route => {
    const request = route.request().postDataJSON() as PlaylistMatchRequest;
    targets.push(request.target);
    batches.push(request.tracks.length);
    return route.fulfill({ json: answer(request) });
  });
  await open(page);
  await expect(page.getByRole('heading', { name: 'All Out 90s' })).toBeVisible();
  await expect(page.getByText('Spotify · Playlist aus Spotify · 150 Songs')).toBeVisible();
  await expect(page.getByText('Spotify liefert öffentlich nur die ersten 30 von 150 Songs.')).toBeVisible();
  // The source is no target, the first other service is picked
  const chips = page.getByRole('group', { name: 'Zieldienst' }).getByRole('button');
  await expect(chips).toHaveCount(5);
  await expect(chips.filter({ hasText: 'Spotify' })).toHaveCount(0);
  await expect(chips.first()).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('24 von 30 auf Apple Music gefunden')).toBeVisible();
  expect(batches).toEqual([25, 5]);
  const rows = page.locator('.track');
  await expect(rows).toHaveCount(COUNT);
  await expect(rows.nth(0).getByRole('link', { name: 'Öffnen' })).toHaveAttribute('href', 'https://music.example/appleMusic/1');
  await expect(rows.nth(4).getByRole('link', { name: 'Nur Suche' })).toHaveAttribute('href', 'https://music.example/search/5');

  await chips.filter({ hasText: 'Deezer' }).click();
  await expect(page.getByText('24 von 30 auf Deezer gefunden')).toBeVisible();
  expect(targets).toEqual(['appleMusic', 'appleMusic', 'deezer', 'deezer']);
  // Back to a finished service needs no new request
  await chips.filter({ hasText: 'Apple Music' }).click();
  await expect(page.getByText('24 von 30 auf Apple Music gefunden')).toBeVisible();
  expect(targets).toHaveLength(4);
  // The choice is kept for the next playlist
  await page.reload();
  await page.getByLabel('Link zu Song, Album, Playlist oder Podcast').fill(playlist.source.url);
  await page.getByRole('button', { name: 'Finden' }).click();
  await expect(chips.filter({ hasText: 'Apple Music' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: 'Liste kopieren' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text.split('\n').slice(0, 2)).toEqual(['1. Song 1 – Artist 1: https://music.example/appleMusic/1', '2. Song 2 – Artist 2: https://music.example/appleMusic/2']);
  expect(text).toContain('5. Song 5 – Artist 5: https://music.example/search/5');
});

test('YouTube Music as target plays the found songs as a temporary playlist', async ({ page }) => {
  await page.route('**/api/v1/playlist/match', route => {
    const request = route.request().postDataJSON() as PlaylistMatchRequest;
    return route.fulfill({ json: { results: request.tracks.map(track => ({ found: true, url: `https://music.youtube.com/watch?v=${track.title.replace(/\W/g, '')}` })) } satisfies PlaylistMatch });
  });
  await open(page);
  await page.getByRole('group', { name: 'Zieldienst' }).getByRole('button', { name: 'YouTube Music' }).click();
  const play = page.getByRole('link', { name: 'Auf YouTube abspielen' });
  await expect(play).toHaveAttribute('href', /^https:\/\/www\.youtube\.com\/watch_videos\?video_ids=Song1,Song2,/);
  await expect(play).toHaveAttribute('href', /,Song30$/);
});

test('a limit from the API pauses the matching and continues after the wait', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/v1/playlist/match', route => {
    calls++;
    if (calls === 1) return route.fulfill({ status: 429, headers: { 'retry-after': '1' }, json: { error: 'Zu viele Anfragen.', code: 'RATE_LIMITED' } });
    return route.fulfill({ json: answer(route.request().postDataJSON() as PlaylistMatchRequest) });
  });
  await open(page);
  await expect(page.getByText('Kurze Pause, die Dienste bremsen')).toBeVisible();
  await expect(page.getByText('24 von 30 auf Apple Music gefunden')).toBeVisible();
  await expect(page.getByText('Kurze Pause, die Dienste bremsen')).toHaveCount(0);
  expect(calls).toBe(3);
});

test('a new link while matching stops the old matching', async ({ page }) => {
  let calls = 0;
  await page.route('**/api/v1/playlist/match', route => {
    calls++;
    return route.fulfill({ status: 429, headers: { 'retry-after': '1' }, json: { error: 'Zu viele Anfragen.', code: 'RATE_LIMITED' } });
  });
  await open(page);
  await expect(page.getByText('Kurze Pause, die Dienste bremsen')).toBeVisible();
  await page.getByRole('button', { name: 'Anderen Link einfügen' }).click();
  const seen = calls;
  await page.waitForTimeout(1500);
  expect(calls).toBe(seen);
  await expect(page.getByLabel('Link zu Song, Album, Playlist oder Podcast')).toBeVisible();
});

test('a share link to a playlist that cannot be read is a not-found page', async ({ request }) => {
  expect((await request.get('/s/playlist/xx/1')).status()).toBe(404);
});

test('regression: playlist results announce their title and distinguish track actions', async ({ page }) => {
  await page.route('**/api/v1/playlist/match', route => route.fulfill({ json: answer(route.request().postDataJSON()) }));
  await open(page);
  await expect(page.getByRole('heading', { name: playlist.source.title })).toBeFocused();
  await expect(page.locator('li a').first()).toHaveAccessibleName(/Öffnen.*Song 1.*Artist 1/);
  await expect(page.locator('li a').nth(4)).toHaveAccessibleName(/Nur Suche.*Song 5.*Artist 5/);
});

test('regression: browsers without native sharing distinguish the playlist link from the list', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-write']);
  await page.route('**/api/v1/playlist/match', route => route.fulfill({ json: answer(route.request().postDataJSON()) }));
  await open(page);
  await page.getByRole('button', { name: 'Link kopieren', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Playlist-Link kopiert');
  await expect(page.getByRole('button', { name: 'Liste kopieren' })).toBeVisible();
});
