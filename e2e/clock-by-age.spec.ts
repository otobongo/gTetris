/**
 * The clock by age (P1 brief item 6, decision 6) in the real browser: in Auto, ages 5 to 6 now play Brick Escape
 * and Brick Drop with the sand timer (no digits, no caption with a factor), ages 7 to 8 keep the counted clock,
 * stars already earned stay, and Settings says so.
 */
import { expect, test } from '@playwright/test';
import { escapePuzzleOnScreen, openSettings, savedGame, seed, solveEscapeBoard } from './app';

test('ages 5 to 6: Brick Escape Level 1 shows the sand timer, with no clock and no factor caption', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/escape/1');
  await expect(page.locator('.esc-status .bw-sand')).toBeVisible();
  await expect(page.locator('.esc-status .bw-sand__caption')).toHaveText('A gentle sand timer for fun. It never costs a star.');
  await expect(page.locator('.esc-status__clock')).toHaveCount(0);
  await expect(page.locator('.esc-status__caption')).toHaveCount(0);
  await expect(page.locator('.esc-status')).not.toContainText(/\d:\d\d/);
});

test('ages 5 to 6: Brick Drop Stage 1 shows the sand timer and no countdown', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/drop/1');
  await expect(page.locator('.drop-sand')).toBeVisible();
  await expect(page.locator('.drop-timer')).toHaveCount(0);
  // the intro sheet has no clock cap line either
  await expect(page.getByRole('dialog')).not.toContainText('2 stars');
});

test('ages 7 to 8 keep the counted clock in both games', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  await expect(page.locator('.esc-status__clock')).toContainText(/\d:\d\d/);
  await expect(page.locator('.esc-status__caption')).toContainText('x 1.5 =');
  await expect(page.locator('.esc-status .bw-sand')).toHaveCount(0);
  await page.goto('/#/game/drop/1');
  await expect(page.locator('.drop-timer__clock')).toContainText(/\d:\d\d/);
  await expect(page.locator('.drop-sand')).toHaveCount(0);
});

test('ages 5 to 6: a Level 1 stored with 2 stars keeps them after playing on', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6', games: { escape: { stars: { 0: 2 } } } }]);
  await page.goto('/#/game/escape/2');
  await expect(page.locator('.esc-status .bw-sand')).toBeVisible();
  await solveEscapeBoard(page, 1, await escapePuzzleOnScreen(page, 1));
  await expect(page.locator('.esc-help')).toHaveText('All the bricks are out!');
  expect((await savedGame(page, 'escape'))?.stars['0']).toBe(2);
});

test('Settings: Auto at ages 5 to 6 names the sand timer, and the level times say Relaxed', { tag: '@phone-only' }, async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await openSettings(page);
  const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: "Maya's game timer" }) });
  await expect(panel).toContainText('Ages 3 to 6 get a gentle sand timer. It never ends a game or costs a star.');
  await expect(panel.locator('.sc-time__value')).toHaveText(['Relaxed', 'Relaxed', 'Relaxed']);
});
