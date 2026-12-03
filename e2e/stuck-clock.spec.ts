/**
 * The stuck moment's clock (P1 brief item 5), on the phone with a fake clock: while the stuck offer shows,
 * Brick Escape's clock and sand stand still in the neutral colour and Best hides, until a brick leaves or a
 * new puzzle comes; Brick Drop's timer row turns neutral behind the Out of room sheet that offers New puzzle.
 */
import { expect, test, type Page } from '@playwright/test';
import { initialState, type State } from '../src/games/slide/engine';
import { CLOCK_FACTOR } from '../src/games/clock';
import { escapeBoard, escapePuzzleOnScreen, playEscapeBoard, seed } from './app';

/** The time the clock shows, as m:ss. */
const timeOf = async (page: Page) => /\d+:\d\d/.exec((await page.locator('.esc-status__clock').textContent()) ?? '')![0];

/** Stop the clock flowing by itself, so the test moves time on exactly. */
async function pauseClock(page: Page) {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
}

/** Plays the solver's moves one at a time until a brick has left the board. */
async function oneBrickOut(page: Page, puzzle: number) {
  const board = escapeBoard(0, puzzle);
  let state: State = initialState(board);
  const start = state.pos.filter(Boolean).length;
  for (let i = 0; i < 20 && state.pos.filter(Boolean).length === start; i++) state = (await playEscapeBoard(page, 0, puzzle, { stopAfter: 1, from: state })).state;
  expect(state.pos.filter(Boolean).length).toBe(start - 1);
}

const offer = (page: Page) => page.getByRole('button', { name: 'New puzzle' });
const restart = (page: Page) => page.getByRole('button', { name: 'Restart puzzle' });

test('Brick Escape at ages 7 to 8: the offer pauses the clock in the neutral colour and hides Best; a brick leaving resumes it @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  const puzzle = await escapePuzzleOnScreen(page, 0);
  const clock = page.locator('.esc-status__clock');
  const glass = page.locator('.esc-status__glass');
  const fill = page.locator('.esc-status__fill');
  const best = page.locator('.esc-status__best');
  const moves = page.locator('.esc-status__moves');
  await expect(clock).toBeVisible();
  await expect(glass).toHaveAttribute('data-state', 'ok');

  // Three failed tries are that band's limit.
  for (let i = 0; i < 3; i++) await restart(page).click();
  await expect(offer(page)).toBeVisible();
  await pauseClock(page);
  const at = await timeOf(page);
  await expect(clock).toHaveText(`Time left ${at}, paused`);
  for (const el of [glass, fill, clock]) await expect(el).toHaveAttribute('data-state', 'paused');
  await expect(clock).toContainText(', paused');
  await expect(best).toBeHidden();
  await expect(moves).toBeVisible();

  await page.clock.runFor(10_000);
  expect(await timeOf(page)).toBe(at);
  await expect(offer(page)).toBeVisible();

  // the neutral colours: the decoration purple for the glass and the bar, the second text colour for the digits
  const colours = await page.evaluate(() => {
    const css = (sel: string, prop: string) => getComputedStyle(document.querySelector(sel)!).getPropertyValue(prop);
    const root = getComputedStyle(document.documentElement);
    return {
      glass: css('.esc-status__glass', 'color'),
      fill: css('.esc-status__fill', 'background-color'),
      digits: css('.esc-status__clock', 'color'),
      decor: root.getPropertyValue('--bw-decor').trim(),
      text2: root.getPropertyValue('--bw-text-2').trim(),
    };
  });
  const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
  expect(colours.glass).toBe(rgb(colours.decor));
  expect(colours.fill).toBe(rgb(colours.decor));
  expect(colours.digits).toBe(rgb(colours.text2));

  // A brick leaving is progress: the offer goes, the colour comes back and the clock runs on from where it stood.
  // (the brick's slide out runs on page timers, so the clock flows again for it)
  await page.clock.resume();
  await oneBrickOut(page, puzzle);
  await expect(offer(page)).toHaveCount(0);
  await expect(glass).not.toHaveAttribute('data-state', 'paused');
  await expect(clock).not.toContainText('paused');
  await expect(best).toBeVisible();
  const secs = (t: string) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);
  expect(secs(at) - secs(await timeOf(page))).toBeLessThanOrEqual(2);
  await expect.poll(() => timeOf(page), { timeout: 5000 }).not.toBe(at);
});

test('Brick Escape at ages 7 to 8: Restart under the offer keeps the clock paused; New puzzle brings the full time @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  const clock = page.locator('.esc-status__clock');
  for (let i = 0; i < 3; i++) await restart(page).click();
  await expect(offer(page)).toBeVisible();
  await pauseClock(page);
  const at = await timeOf(page);
  await restart(page).click();
  await page.clock.runFor(5_000);
  expect(await timeOf(page)).toBe(at);
  await expect(clock).toHaveAttribute('data-state', 'paused');

  await offer(page).click();
  await expect(offer(page)).toHaveCount(0);
  const swapped = await escapePuzzleOnScreen(page, 0);
  const secs = Math.round((escapeBoard(0, swapped).base ?? 45) * CLOCK_FACTOR['7-8']);
  const full = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  await expect(clock).toHaveText(`Time left ${full}`);
  await expect(clock).not.toHaveAttribute('data-state', 'paused');
  await expect(page.locator('.esc-status__best')).toBeVisible();
});

test('Brick Escape at ages 5 to 6: the sand stops filling and turns neutral while the offer shows @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/escape/1');
  const sand = page.locator('.esc-status .bw-sand');
  const fill = sand.locator('.bw-sand__fill');
  await expect(sand).toBeVisible();
  await expect(sand).not.toHaveAttribute('data-paused');
  await pauseClock(page);
  await page.clock.runFor(4_000);

  for (let i = 0; i < 2; i++) await restart(page).click();
  await expect(offer(page)).toBeVisible();
  await expect(sand).toHaveAttribute('data-paused', '');
  const width = await fill.getAttribute('style');
  await page.clock.runFor(10_000);
  await expect(fill).toHaveAttribute('style', width!);
  const decor = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bw-decor').trim());
  const rgb = `rgb(${[1, 3, 5].map((i) => parseInt(decor.slice(i, i + 2), 16)).join(', ')})`;
  await expect(fill).toHaveCSS('background-color', rgb);
  await expect(page.locator('.esc-status__best')).toBeHidden();
});

test('Brick Drop at ages 7 to 8: the third Out of room offers New puzzle with the timer row neutral; Try again restores it @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/drop/1');
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  const say = page.locator('.drop-say');
  const row = page.locator('.drop-timer');
  const clock = page.locator('.drop-timer__clock');
  await expect(say).toContainText('Press any button to start.');
  await expect(row).toHaveAttribute('data-state', 'ok');

  const fillToTop = async () => {
    for (let i = 0; i < 80 && !(await page.getByRole('dialog', { name: 'Out of room' }).isVisible()); i++) {
      await page.keyboard.press(' ');
      await page.clock.runFor(400);
    }
    await expect(page.getByRole('dialog', { name: 'Out of room' })).toBeVisible();
  };

  for (let n = 1; n <= 2; n++) {
    await fillToTop();
    const over = page.getByRole('dialog', { name: 'Out of room' });
    await expect(over.getByRole('button', { name: 'New puzzle' })).toHaveCount(0);
    // without the offer the sheet keeps today's colours
    await expect(row).not.toHaveAttribute('data-state', 'paused');
    await over.getByRole('button', { name: 'Try again' }).click();
    await expect(say).toContainText('Press any button to start.');
  }

  await fillToTop();
  const over = page.getByRole('dialog', { name: 'Out of room' });
  await expect(over.getByRole('button', { name: 'New puzzle' })).toBeVisible();
  await expect(row).toHaveAttribute('data-state', 'paused');
  await expect(clock).toHaveAttribute('aria-label', /^Time left \d+:\d\d, paused$/);
  const text = await clock.textContent();
  await page.clock.runFor(5_000);
  await expect(clock).toHaveText(text!);

  await over.getByRole('button', { name: 'Try again' }).click();
  await expect(say).toContainText('Press any button to start.');
  await expect(row).toHaveAttribute('data-state', 'ok');
  await expect(clock).not.toHaveAttribute('aria-label', /paused/);
});
