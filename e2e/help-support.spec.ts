/**
 * Support (critique P1 brief, item 8): the real address, the 2 second hold that opens the mail app, no reply
 * time, and the sand timer answer for ages 3 to 6. The mail app itself does not open in the test browser, so
 * the hold is judged by the status line it shows.
 */
import { expect, test, type Page } from '@playwright/test';
import { seed } from './app';

const hold = (page: Page) => page.getByRole('button', { name: 'Press and hold for 2 seconds to open your email app' });

async function openSupport(page: Page) {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/help');
  await expect(page.getByRole('heading', { name: 'Support', exact: true })).toBeVisible();
}

test('the contact line has the real address as plain text, and no reply time', async ({ page }) => {
  await openSupport(page);
  await expect(page.getByText('Write to support@centrapps.com. Include the device you use.')).toBeVisible();
  await expect(page.getByText('PLACEHOLDER: support email')).toHaveCount(0);
  await expect(page.getByText(/Reply time/)).toHaveCount(0);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
});

test('a 2 second hold opens the email app, and a short hold asks to keep holding', async ({ page }) => {
  await openSupport(page);
  const box = (await hold(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const line = page.locator('.sc-hold__status');

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expect(line).toHaveText('Keep holding for 2 seconds to open your email app.');

  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(line).toHaveText('Opening your email app.', { timeout: 4000 });
  await page.mouse.up();
});

/**
 * Every navigation the page asks the browser for, mailto: included. The test browser opens no mail app, but
 * Chromium still reports the request through the DevTools protocol.
 */
async function recordNavigations(page: Page): Promise<string[]> {
  const urls: string[] = [];
  const client = await page.context().newCDPSession(page);
  await client.send('Page.enable');
  client.on('Page.frameRequestedNavigation', (e: { url: string }) => urls.push(e.url));
  return urls;
}

test('a short hold opens nothing; a 2 second hold asks the browser to open mailto:support@centrapps.com, once', async ({ page }) => {
  await openSupport(page);
  const asked = await recordNavigations(page);
  const box = (await hold(page).boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  const line = page.locator('.sc-hold__status');

  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(500);
  await page.mouse.up();
  await expect(line).toHaveText('Keep holding for 2 seconds to open your email app.');
  await page.waitForTimeout(300);
  expect(asked.filter((u) => u.startsWith('mailto:'))).toEqual([]);

  await page.mouse.move(x, y);
  await page.mouse.down();
  await expect(line).toHaveText('Opening your email app.', { timeout: 4000 });
  await page.mouse.up();
  await expect.poll(() => asked.filter((u) => u.startsWith('mailto:'))).toEqual(['mailto:support@centrapps.com']);
  await page.waitForTimeout(500);
  expect(asked.filter((u) => u.startsWith('mailto:'))).toEqual(['mailto:support@centrapps.com']);
});

test('the hold also works from the keyboard: Enter held for 2 seconds opens the mail app', async ({ page }) => {
  await openSupport(page);
  const asked = await recordNavigations(page);
  await hold(page).focus();
  await page.keyboard.down('Enter');
  await expect(page.locator('.sc-hold__status')).toHaveText('Opening your email app.', { timeout: 4000 });
  await page.keyboard.up('Enter');
  await expect.poll(() => asked.filter((u) => u.startsWith('mailto:'))).toEqual(['mailto:support@centrapps.com']);
});

test('the sand timer answer names ages 3 to 6', async ({ page }) => {
  await openSupport(page);
  await expect(page.getByText('Ages 3 to 6 play with a sand timer that never costs a star.')).toBeVisible();
  await expect(page.getByText('Ages 3 to 4 play with a sand timer')).toHaveCount(0);
});
