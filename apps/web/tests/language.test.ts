import { expect, test } from '@playwright/test';

test('the footer switches to English and keeps it, the legal pages follow', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.getByRole('heading', { name: 'Share music. Everyone hears it in their app.' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');

  await page.goto('/app');
  await expect(page.getByLabel('Link to a song, album, playlist or podcast')).toBeVisible();
  await page.getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await page.getByRole('button', { name: 'Deutsch' }).click();
  await expect(page).toHaveURL(/\/datenschutz$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Datenschutz' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Teil Musik. Alle hören sie in ihrer App.' })).toBeVisible();
});

test('regression: account deletion can be requested without the app in both languages', async ({ page }) => {
  for (const route of ['/datenschutz', '/privacy']) {
    await page.goto(`${route}#delete-account`);
    await expect(page.locator('#delete-account')).toBeInViewport();
    const request = page.getByRole('link', { name: /Löschung per E-Mail beantragen|request deletion by email/ });
    await expect(request).toHaveAttribute('href', /^mailto:hello@pleasance\.org\?subject=.*Songgate/);
  }
});

test('the API answers errors in the chosen language', async ({ request }) => {
  for (const [lang, start] of [['de', 'Teile bitte'], ['en', 'Please share']]) {
    const response = await request.get('/api/v1/song?input=nonsense', { headers: { 'accept-language': lang! } });
    expect(response.status()).toBe(422);
    expect((await response.json()).error).toMatch(new RegExp(`^${start}`));
  }
});

test('regression: an unknown ?lang= shows German to an English browser', async ({ request }) => {
  const html = await (await request.get('/?lang=xx', { headers: { 'accept-language': 'en-US,en;q=0.9' } })).text();
  expect(html).toContain('<html lang="en">');
  // The link still wins over the browser when we speak its language
  expect(await (await request.get('/?lang=de', { headers: { 'accept-language': 'en-US' } })).text()).toContain('<html lang="de">');
});
