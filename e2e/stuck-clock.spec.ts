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

/* ---------- More of the stuck clock: edges and second times ---------- */

const secsOf = (t: string) => Number(t.split(':')[0]) * 60 + Number(t.split(':')[1]);

test('Brick Escape at ages 7 to 8: a clock that ran out before the offer shows paused at 0:00, then goes back to out @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  const puzzle = await escapePuzzleOnScreen(page, 0);
  const clock = page.locator('.esc-status__clock');
  const help = page.locator('.esc-help');
  await pauseClock(page);

  // Level 1's 30 s base x 1.5 is a 45 s clock; the time signal at 7 to 8 brings the offer at 120 s.
  await page.clock.runFor(46_000);
  await expect(clock).toHaveText('Time left 0:00');
  await expect(clock).toHaveAttribute('data-state', 'out');
  await expect(help).toHaveText('Time’s up! Keep going, you can still finish.');
  await expect(offer(page)).toHaveCount(0);

  await page.clock.runFor(74_000);
  await expect(offer(page)).toBeVisible();
  await expect(clock).toHaveText('Time left 0:00, paused');
  for (const sel of ['.esc-status__glass', '.esc-status__fill', '.esc-status__clock']) await expect(page.locator(sel)).toHaveAttribute('data-state', 'paused');
  await expect(page.locator('.esc-status__best')).toBeHidden();
  await expect(help).toHaveText('This one is tricky. Want a different puzzle?');

  // a brick leaving hides the offer: the clock is still at 0:00, back in its own colour, and the time-up line returns
  await page.clock.resume();
  await oneBrickOut(page, puzzle);
  await expect(offer(page)).toHaveCount(0);
  await expect(clock).toHaveText('Time left 0:00');
  await expect(clock).toHaveAttribute('data-state', 'out');
  await expect(page.locator('.esc-status__glass')).toHaveAttribute('data-state', 'out');
  await expect(help).toHaveText('Time’s up! Keep going, you can still finish.');
});

test('Brick Escape at ages 7 to 8: after a brick leaves, the clock runs on at one second a second, and a second offer pauses it again @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  const puzzle = await escapePuzzleOnScreen(page, 0);
  const clock = page.locator('.esc-status__clock');
  const best = page.locator('.esc-status__best');
  for (let i = 0; i < 3; i++) await restart(page).click();
  await expect(offer(page)).toBeVisible();

  await page.clock.resume();
  await oneBrickOut(page, puzzle);
  await expect(offer(page)).toHaveCount(0);
  await expect(best).toBeVisible();

  // resumed once: exactly one second off per second, never two
  await pauseClock(page);
  const t0 = secsOf(await timeOf(page));
  await page.clock.runFor(5_000);
  expect(secsOf(await timeOf(page))).toBe(t0 - 5);
  await page.clock.runFor(3_000);
  expect(secsOf(await timeOf(page))).toBe(t0 - 8);
  await expect(clock).not.toHaveAttribute('data-state', 'paused');

  // the count is already over its limit, so one more Restart brings the offer back, and the clock stops again
  await restart(page).click();
  await expect(offer(page)).toBeVisible();
  const at = await timeOf(page);
  expect(secsOf(at)).toBe(t0 - 8);
  await expect(clock).toHaveText(`Time left ${at}, paused`);
  await expect(clock).toHaveAttribute('data-state', 'paused');
  await expect(best).toBeHidden();
  await page.clock.runFor(10_000);
  expect(await timeOf(page)).toBe(at);
});

test('Brick Escape at ages 7 to 8: Undo and Hint under the offer keep the clock paused and Best hidden @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  const puzzle = await escapePuzzleOnScreen(page, 0);
  const clock = page.locator('.esc-status__clock');
  // one drag first, so the first Restart leaves a step to undo
  const board = escapeBoard(0, puzzle);
  const before = initialState(board).pos.filter(Boolean).length;
  const { state } = await playEscapeBoard(page, 0, puzzle, { stopAfter: 1 });
  expect(state.pos.filter(Boolean).length === before || state.pos.filter(Boolean).length === before - 1).toBe(true);
  for (let i = 0; i < 3; i++) await restart(page).click();
  await expect(offer(page)).toBeVisible();
  await pauseClock(page);
  const at = await timeOf(page);

  const undo = page.getByRole('button', { name: 'Undo' });
  await expect(undo).toBeEnabled();
  await undo.click();
  await page.getByRole('button', { name: 'Hint' }).click();
  await page.clock.runFor(6_000);
  await expect(offer(page)).toBeVisible();
  expect(await timeOf(page)).toBe(at);
  await expect(clock).toHaveAttribute('data-state', 'paused');
  await expect(page.locator('.esc-status__best')).toBeHidden();
  await expect(page.locator('.esc-status__moves')).toBeVisible();
});

test('Brick Escape at ages 5 to 6: a brick leaving starts the sand again in its own colour @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/escape/1');
  const puzzle = await escapePuzzleOnScreen(page, 0);
  const sand = page.locator('.esc-status .bw-sand');
  const fill = sand.locator('.bw-sand__fill');
  for (let i = 0; i < 2; i++) await restart(page).click();
  await expect(offer(page)).toBeVisible();
  await expect(sand).toHaveAttribute('data-paused', '');

  await page.clock.resume();
  await oneBrickOut(page, puzzle);
  await expect(offer(page)).toHaveCount(0);
  await expect(sand).not.toHaveAttribute('data-paused');
  await expect(page.locator('.esc-status__best')).toBeVisible();
  await pauseClock(page);
  const width = (style: string | null) => Number(/width:\s*(\d+)%/.exec(style ?? '')![1]);
  const w0 = width(await fill.getAttribute('style'));
  await page.clock.runFor(15_000);
  expect(width(await fill.getAttribute('style'))).toBeGreaterThan(w0);
  const decor = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bw-decor').trim());
  const rgb = `rgb(${[1, 3, 5].map((i) => parseInt(decor.slice(i, i + 2), 16)).join(', ')})`;
  await expect(fill).not.toHaveCSS('background-color', rgb);
});

/** Brick Drop: hard-drop bricks until the Out of room sheet shows. */
async function dropToTop(page: Page) {
  const over = page.getByRole('dialog', { name: 'Out of room' });
  for (let i = 0; i < 80 && !(await over.isVisible()); i++) {
    await page.keyboard.press(' ');
    await page.clock.runFor(400);
  }
  await expect(over).toBeVisible();
  return over;
}

test('Brick Drop at ages 5 to 6: the sand stands still and neutral behind the sheet that offers New puzzle, and New puzzle brings fresh sand @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/drop/1');
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await pauseClock(page);
  const say = page.locator('.drop-say');
  const sand = page.locator('.drop-sand');
  const fill = sand.locator('.bw-sand__fill');
  await expect(say).toContainText('Press any button to start.');

  // the first Out of room has no offer: the sand keeps its colour
  let over = await dropToTop(page);
  await expect(over.getByRole('button', { name: 'New puzzle' })).toHaveCount(0);
  await expect(sand).not.toHaveAttribute('data-paused');
  await over.getByRole('button', { name: 'Try again' }).click();
  await expect(say).toContainText('Press any button to start.');

  // the second is that band's limit: New puzzle, and the sand paused
  over = await dropToTop(page);
  await expect(over.getByRole('button', { name: 'New puzzle' })).toBeVisible();
  await expect(sand).toHaveAttribute('data-paused', '');
  const style = await fill.getAttribute('style');
  await page.clock.runFor(8_000);
  await expect(fill).toHaveAttribute('style', style!);
  const decor = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bw-decor').trim());
  await expect(fill).toHaveCSS('background-color', `rgb(${[1, 3, 5].map((i) => parseInt(decor.slice(i, i + 2), 16)).join(', ')})`);

  // Try again brings the sand back to its own colour
  await over.getByRole('button', { name: 'Try again' }).click();
  await expect(say).toContainText('Press any button to start.');
  await expect(sand).not.toHaveAttribute('data-paused');

  // the next Out of room offers again; New puzzle starts a fresh sand timer, not paused
  over = await dropToTop(page);
  await expect(sand).toHaveAttribute('data-paused', '');
  await over.getByRole('button', { name: 'New puzzle' }).click();
  await expect(say).toContainText('Here is a different puzzle.');
  await expect(sand).not.toHaveAttribute('data-paused');
  await expect(fill).toHaveAttribute('style', /width:\s*0%/);
});

test('Brick Drop at ages 7 to 8: New puzzle from the offer brings a fresh clock at full time in its own colour @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/drop/1');
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await pauseClock(page);
  const say = page.locator('.drop-say');
  const row = page.locator('.drop-timer');
  const clock = page.locator('.drop-timer__clock');
  await expect(say).toContainText('Press any button to start.');
  for (let n = 1; n <= 2; n++) {
    const over = await dropToTop(page);
    await over.getByRole('button', { name: 'Try again' }).click();
    await expect(say).toContainText('Press any button to start.');
  }
  const over = await dropToTop(page);
  await expect(row).toHaveAttribute('data-state', 'paused');
  // the neutral colours, as Brick Escape's: the decoration purple for the hourglass and the bar, the second text colour for the digits
  const colours = await page.evaluate(() => {
    const css = (sel: string, prop: string) => getComputedStyle(document.querySelector(sel)!).getPropertyValue(prop);
    const root = getComputedStyle(document.documentElement);
    return {
      glass: css('.drop-timer', 'color'),
      bar: css('.drop-timer__track > span', 'background-color'),
      digits: css('.drop-timer__clock', 'color'),
      decor: root.getPropertyValue('--bw-decor').trim(),
      text2: root.getPropertyValue('--bw-text-2').trim(),
    };
  });
  const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
  expect(colours.glass).toBe(rgb(colours.decor));
  expect(colours.bar).toBe(rgb(colours.decor));
  expect(colours.digits).toBe(rgb(colours.text2));
  await over.getByRole('button', { name: 'New puzzle' }).click();
  // Stage 1: 3 rows x 15 s x 1.5 = 1:08
  await expect(clock).toHaveText('1:08');
  await expect(clock).toHaveAttribute('aria-label', 'Time left 1:08');
  await expect(row).toHaveAttribute('data-state', 'ok');
});

test('Brick Drop at ages 7 to 8: a clock that ran out before the offer turns neutral behind the sheet, and Try again shows it out again @phone-only', async ({ page }) => {
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/drop/1');
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await pauseClock(page);
  const say = page.locator('.drop-say');
  const row = page.locator('.drop-timer');
  const clock = page.locator('.drop-timer__clock');
  const overSheet = page.getByRole('dialog', { name: 'Out of room' });
  await expect(say).toContainText('Press any button to start.');

  // One press starts play, then the bricks fall on their own until the 1:08 clock runs out; Try again keeps the
  // clock where it was (D1). Once it is out, hard drops end each try quickly. The offer comes on the third.
  test.setTimeout(150_000);
  let outs = 0;
  const tryAgain = async () => {
    outs++;
    await expect(overSheet.getByRole('button', { name: 'New puzzle' })).toHaveCount(0);
    await overSheet.getByRole('button', { name: 'Try again' }).click();
    await expect(say).toContainText('Press any button to start.');
  };
  await page.keyboard.press('ArrowLeft');
  for (let i = 0; i < 40 && (await clock.textContent()) !== '0:00'; i++) {
    await page.clock.runFor(5_000);
    if (await overSheet.isVisible()) {
      await tryAgain();
      await page.keyboard.press('ArrowLeft');
    }
  }
  await expect(clock).toHaveText('0:00');
  await expect(row).toHaveAttribute('data-state', 'out');
  expect(outs).toBeLessThan(2);
  while (outs < 2) {
    await dropToTop(page);
    await tryAgain();
  }
  await expect(row).toHaveAttribute('data-state', 'out');

  await dropToTop(page);
  await expect(overSheet.getByRole('button', { name: 'New puzzle' })).toBeVisible();
  await expect(row).toHaveAttribute('data-state', 'paused');
  await expect(clock).toHaveAttribute('aria-label', 'Time left 0:00, paused');

  await overSheet.getByRole('button', { name: 'Try again' }).click();
  await expect(say).toContainText('Press any button to start.');
  await expect(row).toHaveAttribute('data-state', 'out');
  await expect(clock).toHaveAttribute('aria-label', 'Time left 0:00');
});
