import { LIVE } from '@app/shared';
import { expect, test } from '@playwright/test';
import { failOnConsoleErrors } from './fixtures.ts';

failOnConsoleErrors();

test('the test mode switch in the footer hides the bug button', async ({ page }) => {
  await page.goto('/');
  const testMode = page.getByRole('checkbox', { name: 'Testmodus' });
  const bug = page.getByRole('button', { name: 'Fehler melden' });
  await testMode.check();
  await expect(bug).toBeVisible();

  await testMode.uncheck();
  await expect(bug).toBeHidden();
  await page.reload();
  await expect(testMode).not.toBeChecked();
  await expect(bug).toBeHidden();

  await testMode.check();
  await expect(bug).toBeVisible();
  await page.reload();
  await expect(testMode).toBeChecked();
  await expect(bug).toBeVisible();
});

test('the test mode default follows the release state', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('checkbox', { name: 'Testmodus' })).toBeChecked({ checked: !LIVE });
});

for (const [mode, position] of [
  ['broken', 'broken'],
  ['"false"', '{"x":"bad","y":20}'],
  ['0', '{"x":1e999,"y":20}'],
  ['null', '[]'],
] as const) {
  test(`invalid feedback preferences recover: ${mode}, ${position}`, async ({ page }) => {
    await page.addInitScript(
      ({ mode, position }) => {
        localStorage.setItem('test-mode', mode);
        localStorage.setItem('feedback-button', position);
      },
      { mode, position },
    );
    await page.goto('/');
    const testMode = page.getByRole('checkbox', { name: 'Testmodus' });
    await expect(testMode).toBeChecked({ checked: !LIVE });
    await testMode.check();
    const bug = page.getByRole('button', { name: 'Fehler melden' });
    await expect(bug).toBeVisible();
    const box = (await bug.boundingBox())!;
    const viewport = page.viewportSize()!;
    expect(box.x).toBeCloseTo(viewport.width - box.width - 16, 0);
    expect(box.y).toBeCloseTo(viewport.height * 0.62, 0);
  });
}

test('the bug button keeps its saved position after moving and reloading', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('feedback-button') !== null) return;
    localStorage.setItem('test-mode', 'true');
    localStorage.setItem('feedback-button', JSON.stringify({ x: 80, y: 140 }));
  });
  await page.goto('/');
  const bug = page.getByRole('button', { name: 'Fehler melden' });
  await expect(bug).toBeVisible();
  const box = (await bug.boundingBox())!;
  expect(box.x).toBe(80);
  expect(box.y).toBe(140);
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 30, box.y + box.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  await page.reload();
  await expect(bug).toBeVisible();
  const moved = (await bug.boundingBox())!;
  expect(moved.x).toBeCloseTo(110, 0);
  expect(moved.y).toBeCloseTo(180, 0);
});

test('the converter and the feedback panel keep their drafts across live window resizes', async ({ page }) => {
  await page.goto('/app');
  const link = page.getByLabel('Link zu Song, Album, Playlist oder Podcast');
  await link.fill('resize draft');
  for (const size of [
    { width: 280, height: 640 },
    { width: 1024, height: 768 },
    { width: 640, height: 360 },
  ]) {
    await page.setViewportSize(size);
    await expect(link).toHaveValue('resize draft');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.getByRole('button', { name: 'Feedback geben' }).click();
  const panel = page.getByRole('dialog', { name: 'Feedback geben' });
  await panel.getByRole('textbox').first().fill('Unsaved resize draft');
  for (const size of [
    { width: 280, height: 640 },
    { width: 1024, height: 768 },
    { width: 768, height: 1024 },
    { width: 640, height: 360 },
    { width: 280, height: 640 },
  ]) {
    await page.setViewportSize(size);
    await expect(page).toHaveURL(/\/app$/);
    await expect(panel.getByRole('textbox').first()).toHaveValue('Unsaved resize draft');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const box = await panel.boundingBox();
    expect(box?.width).toBeLessThanOrEqual(size.width);
    await panel.getByRole('button', { name: 'Senden', exact: true }).scrollIntoViewIfNeeded();
    await expect(panel.getByRole('button', { name: 'Senden', exact: true })).toBeInViewport();
  }
});

test('regression: keyboard activation opens the bug report and Escape returns to the bug button', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('checkbox', { name: 'Testmodus' }).check();
  const bug = page.getByRole('button', { name: 'Fehler melden' });
  await bug.press('Enter');
  await expect(page.getByRole('dialog').locator('textarea')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(bug).toBeFocused();
  await bug.press('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
});

test('regression: feedback keeps focus inside and restores it on dismissal and success', async ({ page }) => {
  await page.route('**/api/v1/feedback', route => route.fulfill({ json: { ok: true } }));
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Feedback geben' });
  await trigger.press('Enter');
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('textarea')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(dialog.locator('input')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(dialog.getByRole('button', { name: 'Schließen' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
  await trigger.press('Enter');
  await dialog.locator('textarea').fill('Test feedback');
  await dialog.getByRole('button', { name: 'Senden' }).press('Enter');
  await expect(trigger).toBeFocused();
  await expect(page.getByRole('alert')).toContainText('Danke');
});

test('regression: a short feedback draft explains why send is disabled', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Feedback geben' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('textarea').fill('Test');
  await expect(dialog.getByRole('status')).toContainText('5 Zeichen');
  await dialog.locator('textarea').fill('Test!');
  await expect(dialog.getByRole('status')).toHaveCount(0);
});

test('regression: the confirmation leaves the focused footer button visible on phones', async ({ page }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await page.route('**/api/v1/feedback', route => route.fulfill({ json: { ok: true } }));
  await page.goto('/');
  const trigger = page.getByRole('button', { name: 'Feedback geben' });
  await trigger.press('Enter');
  await page.locator('textarea').fill('Test feedback');
  await page.getByRole('button', { name: 'Senden' }).press('Enter');
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(trigger).toBeFocused();
  expect(await trigger.evaluate(button => {
    const rect = button.getBoundingClientRect();
    return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2) === button;
  })).toBe(true);
});

test('regression: removing the screenshot returns focus to the report', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('checkbox', { name: 'Testmodus' }).check();
  await page.getByRole('button', { name: 'Fehler melden' }).press('Enter');
  await page.getByRole('button', { name: 'Screenshot entfernen' }).press('Enter');
  await expect(page.locator('textarea')).toBeFocused();
});
