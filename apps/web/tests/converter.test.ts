import { expect, test } from '@playwright/test';
import { savior } from './fixtures.ts';

test('regression: a rejected link can be corrected without losing focus or leaving a stale alert', async ({ page }) => {
  await page.route('**/api/v1/song?**', route => route.request().url().includes('invalid')
    ? route.fulfill({ status: 422, json: { error: 'Invalid link' } })
    : route.fulfill({ json: savior }));
  await page.goto('/app');
  const input = page.locator('#song');
  await input.fill('invalid');
  await input.press('Enter');
  await expect(page.getByRole('alert')).toHaveCount(1);
  await expect(input).toBeFocused();
  await input.fill(savior.source.url);
  await input.press('Enter');
  await expect(page.getByRole('heading', { name: 'Savior' })).toBeFocused();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('regression: feedback excludes pasted text and normal playlist detection from the error list', async ({ page }) => {
  await page.route('**/api/v1/song?**', route => route.fulfill({
    status: 422, json: { code: route.request().url().includes('second') ? 'PLAYLIST' : 'INVALID_LINK', error: 'Test' },
  }));
  await page.route('**/api/v1/playlist?**', route => route.fulfill({ status: 500, json: { error: 'Unavailable' } }));
  await page.goto('/app');
  for (const text of ['first', 'second']) {
    await page.locator('#song').fill(text);
    await page.locator('#song').press('Enter');
    await expect(page.locator('.detected')).toContainText(text === 'first' ? 'Test' : 'Unavailable');
  }
  await page.getByRole('button', { name: 'Feedback geben' }).click();
  await page.locator('summary').click();
  await expect(page.locator('dd').last()).toHaveText('GET /api/v1/playlist → 500, GET /api/v1/song → 422');
});

test('regression: the link hint and search actions use readable contrast', async ({ page }) => {
  await page.route('**/api/v1/song?**', route => route.fulfill({ json: savior }));
  await page.goto('/app');
  const input = page.locator('#song');
  const hint = await input.evaluate(node => getComputedStyle(node, '::placeholder').color);
  await expect(page.locator('.detected')).toHaveCSS('color', hint);
  await input.fill(savior.source.url);
  await input.press('Enter');
  await expect(page.getByRole('button', { name: /Deezer/ })).toHaveCSS('opacity', '1');
});
