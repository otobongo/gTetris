/**
 * Brick Escape's board size by device (P1 brief item 9): on the iPad (834 x 1194, frame zoom 1.4) the grid grows
 * to 432 frame px on every level, so one well is 108, 72 or 54 frame px on Levels 1, 5 and 9; the phone keeps
 * its 304 px grid (76, 50 and 38). The board's box never changes inside a puzzle.
 */
import { expect, test, type Page } from '@playwright/test';
import { escapeBoard, escapePuzzleOnScreen, playEscapeBoard, seed, starsUpTo } from './app';
import { NO_MOVE_LINE, SELECT_LINE } from '../src/games/slide/tap';

const WELL: Record<'phone' | 'tablet', Record<1 | 5 | 9, number>> = {
  phone: { 1: 76, 5: 50, 9: 38 },
  tablet: { 1: 108, 5: 72, 9: 54 },
};
const ZOOM = { phone: 1, tablet: 1.4 };

async function openLevel(page: Page, level: 1 | 5 | 9, band: '3-4' | '5-6' | '7-8' | '9-10' = '7-8') {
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

/* ---------- The iPad board never changes size inside a puzzle, whatever the help line says ---------- */

/** The board's box on screen and one well in frame px, once the fonts are in. */
async function boardNow(page: Page) {
  const box = (await page.locator('.esc-board').boundingBox())!;
  const well = await page.locator('.esc-well').first().evaluate((e) => (e as HTMLElement).offsetWidth);
  return { x: box.x, y: box.y, width: box.width, height: box.height, well };
}

test.describe('the iPad at 834x1194: one board size from the first move to the solve @phone-only', () => {
  test.use({ viewport: { width: 834, height: 1194 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

  for (const [level, band] of [[1, '7-8'], [5, '7-8'], [9, '7-8'], [1, '5-6'], [9, '5-6']] as const) {
    test(`Level ${level} at ages ${band}: the same box with the tip, a picked brick, ${band === '7-8' ? 'time up, ' : ''}the stuck offer and the cheer`, async ({ page }) => {
      await page.clock.install();
      await openLevel(page, level, band);
      await page.evaluate(() => document.fonts.ready);
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
      const puzzle = await escapePuzzleOnScreen(page, level - 1);
      const help = page.locator('.esc-help__line');
      const tip = (await help.textContent())!;
      const start = await boardNow(page);
      expect(start.well).toBe(WELL.tablet[level]);
      const seen: Record<string, Awaited<ReturnType<typeof boardNow>>> = {};

      // a picked brick: the select line, while the old line keeps its room
      await page.locator('.esc-brick').first().click();
      await expect(help).toHaveText(new RegExp(`^(${SELECT_LINE}|${NO_MOVE_LINE})$`));
      seen.picked = await boardNow(page);
      await page.keyboard.press('Escape');
      await expect(help).toHaveText(tip);

      if (band === '7-8') {
        const seconds = Math.round((escapeBoard(level - 1, puzzle).base ?? 45) * 1.5);
        await page.clock.runFor((seconds + 1) * 1000);
        await expect(help).toHaveText('Time’s up! Keep going, you can still finish.');
        seen.timeUp = await boardNow(page);
      }
      for (let i = 0; i < (band === '7-8' ? 3 : 2); i++) await page.getByRole('button', { name: 'Restart puzzle' }).click();
      await expect(help).toHaveText('This one is tricky. Want a different puzzle?');
      seen.offer = await boardNow(page);

      await page.clock.resume();
      await playEscapeBoard(page, level - 1, puzzle);
      await expect(help).toHaveText('All the bricks are out!');
      seen.solved = await boardNow(page);

      for (const [when, b] of Object.entries(seen))
        // the size, not the place: the stage centres the board, so a help line that wraps differently moves it up or
        // down by half a line, as it did before item 9 (measured on 16b0486)
        for (const k of ['x', 'width', 'height', 'well'] as const) expect(Math.abs(b[k] - start[k]), `${when} ${k}`).toBeLessThan(0.5);
    });
  }
});

/* ---------- The phone keeps the sizes it had before item 9 ---------- */

/*
 * One well in frame px, measured on commit 16b0486 (before this change) with the fonts loaded. A counted clock is
 * ages 7 to 10; the sand timer row (ages 3 to 4 then, ages 3 to 6 now) is taller, so a short screen gives it a little
 * less. Ages 5 to 6 now take the sand timer's sizes, as Brick Drop's do (brief 14 rows 12 to 14).
 */
const PHONE_WELL: Record<string, Record<'counted' | 'sand', Record<1 | 5 | 9, number>>> = {
  '390x844': { counted: { 1: 76, 5: 50, 9: 38 }, sand: { 1: 76, 5: 50, 9: 38 } },
  '375x667': { counted: { 1: 71, 5: 49, 9: 35 }, sand: { 1: 68, 5: 49, 9: 34 } },
  '844x390': { counted: { 1: 71, 5: 50, 9: 35 }, sand: { 1: 68, 5: 49, 9: 34 } },
};

for (const [size, wells] of Object.entries(PHONE_WELL)) {
  const [width, height] = size.split('x').map(Number);
  test.describe(`the phone at ${size} @phone-only`, () => {
    test.use({ viewport: { width, height }, isMobile: true, hasTouch: true });
    for (const level of [1, 5, 9] as const)
      for (const band of ['3-4', '5-6', '7-8', '9-10'] as const) {
        const timer = band === '3-4' || band === '5-6' ? 'sand' : 'counted';
        test(`Level ${level} at ages ${band}: one well is ${wells[timer][level]} px, as before`, async ({ page }) => {
          await openLevel(page, level, band);
          // The sizes hang on the help line's wrap, so they need Baloo 2 itself: fonts.ready alone can settle before
          // a weight is even asked for, and the fallback font wraps the line differently.
          await page.evaluate(() => Promise.all(['700 17px "Baloo 2"', '800 17px "Baloo 2"'].map((f) => document.fonts.load(f))));
          await expect.poll(() => page.evaluate(() => document.fonts.check('700 17px "Baloo 2"') && document.fonts.check('800 17px "Baloo 2"'))).toBe(true);
          await expect(page.locator(timer === 'sand' ? '.esc-status .bw-sand' : '.esc-status__clock')).toBeVisible();
          await expect.poll(async () => (await well(page)).frame, { timeout: 15_000 }).toBe(wells[timer][level]);
        });
      }
  });
}
