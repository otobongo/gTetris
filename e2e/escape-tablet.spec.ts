/**
 * Brick Escape's board size by device (P1 brief item 9): on the iPad (834 x 1194, frame zoom 1.4) the grid grows
 * to 432 frame px on every level, so one well is 108, 72 or 54 frame px on Levels 1, 5 and 9; the phone keeps
 * its 304 px grid (76, 50 and 38). The board's box never changes inside a puzzle.
 */
import { expect, test, type Page } from '@playwright/test';
import { escapeBoard, escapePuzzleOnScreen, playEscapeBoard, seed, starsUpTo } from './app';

const WELL: Record<'phone' | 'tablet', Record<1 | 5 | 9, number>> = {
  phone: { 1: 76, 5: 50, 9: 38 },
  tablet: { 1: 108, 5: 72, 9: 54 },
};
const ZOOM = { phone: 1, tablet: 1.4 };

async function openLevel(page: Page, level: 1 | 5 | 9, band: '7-8' | '5-6' = '7-8') {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: band, games: { escape: { stars: starsUpTo(level - 1) } } }]);
  await page.goto(`/#/game/escape/${level}`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Level ${level}`);
  await expect(page.locator('.esc-well').first()).toBeVisible();
}

/** One well: its size in frame px (its own style) and on screen. */
async function well(page: Page) {
  const el = page.locator('.esc-well').first();
  const frame = await el.evaluate((e) => (e as HTMLElement).offsetWidth);
  const box = (await el.boundingBox())!;
  return { frame, screen: box.width };
}

for (const level of [1, 5, 9] as const) {
  test(`Level ${level}: one well measures the device's size, in frame px and on screen`, async ({ page }, info) => {
    const device = info.project.name as 'phone' | 'tablet';
    await openLevel(page, level);
    const w = await well(page);
    expect(w.frame).toBe(WELL[device][level]);
    expect(Math.abs(w.screen - WELL[device][level] * ZOOM[device])).toBeLessThanOrEqual(1);
  });
}

for (const [level, band] of [[1, '7-8'], [9, '5-6']] as const) {
  test(`Level ${level} at ages ${band}: the board is 476 frame px wide on the tablet and 348 on the phone, whichever timer shows`, async ({ page }, info) => {
    const device = info.project.name as 'phone' | 'tablet';
    const grid = device === 'tablet' ? 432 : 304;
    await openLevel(page, level, band);
    expect(await page.locator('.esc-board').evaluate((e) => (e as HTMLElement).offsetWidth)).toBe(grid + 44);
    const n = Math.max(escapeBoard(level - 1, 0).rows, escapeBoard(level - 1, 0).cols);
    expect((await well(page)).frame * n).toBe(grid);
  });
}

test('the board keeps its box after the first move, when the help line changes', async ({ page }) => {
  await openLevel(page, 9);
  const board = page.locator('.esc-board');
  const before = (await board.boundingBox())!;
  const puzzle = await escapePuzzleOnScreen(page, 8);
  await playEscapeBoard(page, 8, puzzle, { stopAfter: 1 });
  const after = (await board.boundingBox())!;
  for (const k of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(after[k] - before[k]), k).toBeLessThan(0.5);
});
