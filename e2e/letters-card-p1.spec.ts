/**
 * Batch C's cases the first journeys leave open (critique P1 items 3, 11 and 12), on the phone and the tablet:
 * a slip, then a hint, then the letter placed; practice against older levels and bands; Voice off on a train
 * and on Jumps; the Jumps speaker's words and the strip's cell size; Letter Builder's level and game cards
 * bursting (still pieces under Reduce Motion, which the config sets) and the finished state with none.
 */
import { expect, test, type Page } from '@playwright/test';
import { dots, lettersAnswer, levelCard, recordSpeech, seed, solveLettersPuzzle, starsUpTo, STORAGE_KEY, type Band } from './app';

const GAP_LINE = 'Tap them in ABC order. Some letters are missing.';
const help = (page: Page) => page.locator('.lb-help');
const card = (page: Page) => page.locator('.lb-traincard');
const status = (page: Page) => card(page).locator('.lb-sr[role="status"]');
const ring = (page: Page) => card(page).locator('.lb-traincard__brick.is-ring');
const tray = (page: Page) => page.locator('.lb-tray');
const cardRow = (page: Page) =>
  card(page)
    .locator('.lb-traincard__row > *')
    .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));
const pieces = (page: Page) => page.locator('.bw-confetti .bw-confetti__piece');

/** Turn Voice off in the record the seed writes, before the app first reads it. */
async function voiceOff(page: Page) {
  await page.addInitScript((key) => {
    if (sessionStorage.getItem('e2e-voice-off')) return;
    sessionStorage.setItem('e2e-voice-off', '1');
    const state = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!state) return;
    state.settings.voice = false;
    localStorage.setItem(key, JSON.stringify(state));
  }, STORAGE_KEY);
}

async function open(page: Page, level: number, band: Band, opts: { voice?: boolean } = {}) {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: band, games: { letters: { stars: starsUpTo(level - 1) } } }]);
  if (opts.voice === false) await voiceOff(page);
  await page.goto(`/#/game/letters/${level}`);
  await expect(page).toHaveURL(new RegExp(`#/game/letters/${level}$`));
  await expect(tray(page).getByRole('button').first()).toBeVisible();
}

/** Solve the puzzle on screen, then tap Next puzzle unless it was the fourth. */
async function solveAndGoOn(page: Page, solvedBefore: number) {
  await solveLettersPuzzle(page);
  if (solvedBefore + 1 >= 4) return;
  await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${solvedBefore + 1} of 4. ${solvedBefore + 1} solved.`);
  await page.getByRole('button', { name: 'Next puzzle' }).click();
  await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${solvedBefore + 2} of 4. ${solvedBefore + 1} solved.`);
}

test('a slip, then a hint: the next letter stays shown until it is placed, then the following one is hidden again', async ({ page }) => {
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  await page.keyboard.press(answer[0]);
  await expect.poll(() => cardRow(page)).toEqual([answer[0], '?']);

  await tray(page).getByRole('button', { name: answer[answer.length - 1], exact: true }).first().click();
  await expect(help(page)).toHaveText('Not that one. Try again.');
  await expect(ring(page)).toHaveText(answer[1]);

  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(ring(page)).toHaveText(answer[1]);
  await expect(status(page)).toHaveText(`Next letter: ${answer[1]}`);
  // A plain train never shows the A to Z strip.
  await expect(card(page).locator('.lb-strip')).toHaveCount(0);

  await page.keyboard.press(answer[1]);
  await expect.poll(() => cardRow(page)).toEqual([answer[0], answer[1], '?']);
  await expect(card(page).locator('.is-ring')).toHaveCount(0);
  await expect(status(page)).toHaveText('Next letter: unknown');
});

for (const [level, band] of [
  [1, '5-6'],
  [2, '3-4'],
] as const) {
  test(`Level ${level} at ages ${band} is not practice: the card shows "?" and no "Next"`, async ({ page }) => {
    await open(page, level, band);
    await expect(card(page).locator('.lb-traincard__next')).toHaveCount(0);
    expect(await cardRow(page)).toEqual(['?']);
    await expect(status(page)).toHaveText('Next letter: unknown');
    await expect(card(page).locator('.lb-traincard__brick.is-big')).toHaveCount(0);
  });
}

test('practice at ages 3 to 4: a hint glows the brick but never rings the card’s letter', async ({ page }) => {
  await open(page, 1, '3-4');
  const answer = await lettersAnswer(page);
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(card(page).locator('.lb-traincard__next')).toHaveText('Next');
  await expect(card(page).locator('.is-ring')).toHaveCount(0);
  await expect(status(page)).toHaveText(`Next: ${answer[0]}`);
});

test('Voice off on a train: no speaker and no tappable help line, the solved line shows, and nothing is said', async ({ page }) => {
  const spoken = await recordSpeech(page);
  await open(page, 2, '5-6', { voice: false });
  await expect(page.getByRole('button', { name: 'Hear it again' })).toHaveCount(0);
  await expect(page.locator('.lb-help-tap')).toHaveCount(0);
  const answer = await lettersAnswer(page);
  await expect(page.locator('.lb-runpill')).toHaveText(`${answer[0]} to ${answer[answer.length - 1]}`);
  for (const ch of answer) await page.keyboard.press(ch);
  await expect(help(page)).toHaveText(`${answer[0]} to ${answer[answer.length - 1]}, all in order.`);
  await expect(page.locator('.lb-help-tap')).toHaveCount(0);
  expect(await spoken()).toEqual([]);
});

test('Voice off on Jumps: the gap line shows as plain text, the card and the strip still work @phone-only', async ({ page }) => {
  const spoken = await recordSpeech(page);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8', games: { letters: { stars: starsUpTo(24) } } }]);
  await voiceOff(page);
  await page.goto('/#/game/letters/25');
  await expect(help(page)).toHaveText(GAP_LINE);
  await expect(page.getByRole('button', { name: 'Hear it again' })).toHaveCount(0);
  await expect(page.locator('.lb-help-tap')).toHaveCount(0);
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect(card(page).locator('.lb-strip')).toBeVisible();
  for (const ch of 'ACFG') await page.keyboard.press(ch);
  await expect(help(page)).toHaveText('A C F G, all in order.');
  expect(await spoken()).toEqual([]);
});

test('Jumps: the speaker and a tap on the help line say the gap line; the strip’s cells fit the screen', async ({ page }) => {
  const spoken = await recordSpeech(page);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '9-10', games: { letters: { stars: starsUpTo(24) } } }]);
  await page.goto('/#/game/letters/25');
  await expect(help(page)).toHaveText(GAP_LINE);
  const before = (await spoken()).length;
  await page.getByRole('button', { name: 'Hear it again' }).click();
  await expect.poll(async () => (await spoken()).slice(before)).toContain(GAP_LINE);
  const mid = (await spoken()).length;
  await page.locator('.lb-help-tap').click();
  await expect.poll(async () => (await spoken()).slice(mid)).toContain(GAP_LINE);

  await page.getByRole('button', { name: /^Hint/ }).click();
  const strip = card(page).locator('.lb-strip');
  await expect(strip).toBeVisible();
  const tablet = test.info().project.name === 'tablet';
  // floor((innerW - 48) / 26): 13 px on the 390 phone, 21 px on the tablet's 596 frame, where the letters grow.
  expect(await strip.evaluate((el) => (el as HTMLElement).style.getPropertyValue('--lb-strip-cell'))).toBe(tablet ? '21px' : '13px');
  if (tablet) await expect(strip).toHaveClass(/is-big/);
  else await expect(strip).not.toHaveClass(/is-big/);
  // The 26 cells fit inside the card with no sideways scroll.
  const fits = await card(page).evaluate((el) => el.scrollWidth <= el.clientWidth);
  expect(fits).toBe(true);
});

test('Jumps’ level card bursts with 14 still bricks under Reduce Motion; with motion on, the game card’s 40 bricks fly', async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6', games: { letters: { stars: starsUpTo(24) } } }]);
  await page.goto('/#/game/letters/25');
  for (let n = 0; n < 4; n++) await solveAndGoOn(page, n);
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 25');
  await expect(pieces(page)).toHaveCount(14);
  await expect(pieces(page).first()).toHaveClass(/is-still/);
  await expect(page.locator('.bw-confetti')).toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('.bw-confetti')).toHaveCount(0, { timeout: 3_000 });

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await levelCard(page).getByRole('button', { name: 'Play Level 26' }).click();
  await expect(page).toHaveURL(/#\/game\/letters\/26$/);
  for (let n = 0; n < 4; n++) await solveAndGoOn(page, n);
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
  await expect(pieces(page)).toHaveCount(40);
});

test('Big jumps’ game card bursts once; the finished state on a later visit has no burst', async ({ page }) => {
  test.setTimeout(120_000);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8', games: { letters: { stars: starsUpTo(25) } } }]);
  await page.goto('/#/game/letters/26');
  for (let n = 0; n < 4; n++) await solveAndGoOn(page, n);
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
  await expect(levelCard(page)).toContainText(`26 levels, ${25 * 3 + 3} of 78 stars.`);
  await expect(pieces(page)).toHaveCount(20);
  await expect(page.locator('.bw-confetti')).toHaveCount(0, { timeout: 3_000 });

  await page.goto('/#/game/letters');
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
  await expect(levelCard(page)).toContainText(`26 levels, ${25 * 3 + 3} of 78 stars.`);
  await expect(page.locator('.bw-confetti')).toHaveCount(0);
});
