/**
 * Jumps and Big jumps (critique P1 item 12, option A), on the phone and the tablet: Levels 25 and 26 in the fifth
 * chapter. A child who has finished Levels 1 to 24 goes on to Jumps; the wide card and the kept help line, a slip
 * that reveals the next letter, a hint that lights the run on the A to Z strip; four puzzles finish the level and
 * Big jumps follows; Big jumps finishes the game with the 26-level totals, and the finished state comes after.
 * Saved stars on Levels 1 to 24 stay where they were.
 */
import { expect, test, type Page } from '@playwright/test';
import { LEVELS } from '../src/games/letters/levels';
import { dots, homeCard, levelCard, lettersAnswer, savedGame, seed, solveLettersPuzzle, starsUpTo } from './app';

const GAP_LINE = 'Tap them in ABC order. Some letters are missing.';
const help = (page: Page) => page.locator('.lb-help');
const card = (page: Page) => page.locator('.lb-traincard');
const tray = (page: Page) => page.locator('.lb-tray');
const cardRow = (page: Page) =>
  card(page)
    .locator('.lb-traincard__row > *')
    .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));

/** Solve the puzzle on screen, then tap Next puzzle unless it was the fourth. */
async function solveAndGoOn(page: Page, solvedBefore: number) {
  await solveLettersPuzzle(page);
  if (solvedBefore + 1 >= 4) return;
  await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${solvedBefore + 1} of 4. ${solvedBefore + 1} solved.`);
  await page.getByRole('button', { name: 'Next puzzle' }).click();
  await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${solvedBefore + 2} of 4. ${solvedBefore + 1} solved.`);
}

test('a child past Level 24 plays Jumps, then Big jumps, and finishes the game', async ({ page }) => {
  test.setTimeout(150_000);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '9-10', games: { letters: { stars: starsUpTo(24) } } }]);
  await page.goto('/');
  await expect(homeCard(page, 'Letter Builder')).toContainText('Level 25');
  await homeCard(page, 'Letter Builder').click();
  await expect(page).toHaveURL(/#\/game\/letters\/25$/);

  // The first run is A C F G: the pill reads first to last, the card is wide and starts with "?".
  const answer = await lettersAnswer(page);
  expect(answer.join('')).toBe('ACFG');
  await expect(page.locator('.lb-runpill')).toHaveText('A to G');
  await expect(card(page)).toHaveClass(/is-wide/);
  const widths = await page.evaluate(() => [document.querySelector('.lb-traincard')!.getBoundingClientRect().width, document.querySelector('.lb-top')!.getBoundingClientRect().width]);
  expect(Math.abs(widths[0] - widths[1])).toBeLessThanOrEqual(1);
  await expect(help(page)).toHaveText(GAP_LINE);
  expect(await cardRow(page)).toEqual(['?']);

  // A right tap keeps the help line (never "What comes next?").
  await page.keyboard.press('A');
  await expect(help(page)).toHaveText(GAP_LINE);
  await expect.poll(() => cardRow(page)).toEqual(['A', '?']);

  // B is not in the run: a slip, and the card reveals C.
  await tray(page).getByRole('button', { name: 'G', exact: true }).click();
  await expect(help(page)).toHaveText('Not that one. Try again.');
  await expect(card(page).locator('.lb-traincard__brick.is-ring')).toHaveText('C');
  await expect(card(page).locator('.lb-sr[role="status"]')).toHaveText('Next letter: C');
  await expect(card(page).locator('.lb-strip')).toHaveCount(0);

  // A hint shows the A to Z strip with the run's letters lit, for the rest of the puzzle.
  await page.getByRole('button', { name: /^Hint/ }).click();
  const strip = card(page).locator('.lb-strip');
  await expect(strip).toBeVisible();
  await expect(strip).toHaveAttribute('aria-hidden', 'true');
  await expect(strip.locator('.lb-strip__cell')).toHaveCount(26);
  expect(await strip.locator('.lb-strip__cell.is-lit').allTextContents()).toEqual(['A', 'C', 'F', 'G']);
  await page.keyboard.press('C');
  await expect(strip).toBeVisible();
  await page.keyboard.press('F');
  await page.keyboard.press('G');
  await expect(help(page)).toHaveText('A C F G, all in order.');
  await expect(card(page).locator('.lb-traincard__run')).toHaveText('A C F G');
  await page.getByRole('button', { name: 'Next puzzle' }).click();

  for (let n = 1; n < 4; n++) await solveAndGoOn(page, n);
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 25');
  // The fifth chapter gives no sticker.
  await expect(levelCard(page)).not.toContainText('New sticker');
  await levelCard(page).getByRole('button', { name: 'Play Level 26' }).click();

  await expect(page).toHaveURL(/#\/game\/letters\/26$/);
  expect((await lettersAnswer(page)).join('')).toBe('AEIPW');
  await expect(page.locator('.lb-runpill')).toHaveText('A to W');
  for (let n = 0; n < 4; n++) await solveAndGoOn(page, n);

  const done = levelCard(page);
  await expect(done.getByRole('heading')).toHaveText('You finished every level!');
  // 24 levels at 3 stars, Jumps capped at 2 by its hint, Big jumps 3.
  await expect(done).toContainText('26 levels, 77 of 78 stars.');
  const saved = await savedGame(page, 'letters');
  for (let i = 0; i < 24; i++) expect(saved!.stars[i], `Level ${i + 1}`).toBe(3);
  expect(saved!.stars[24]).toBe(2);
  expect(saved!.stars[25]).toBe(3);
  await done.getByRole('link', { name: 'Back to games' }).click();

  await expect(homeCard(page, 'Letter Builder')).toContainText('All done');
  await homeCard(page, 'Letter Builder').click();
  await expect(page).toHaveURL(/#\/game\/letters$/);
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
  await expect(levelCard(page)).toContainText('26 levels, 77 of 78 stars.');
});

test('Big jumps after a hint: the strip lights its five letters and the solved line spaces them @phone-only', async ({ page }) => {
  await seed(page, [{ id: 'leo', name: 'Leo', ageBand: '7-8', games: { letters: { stars: starsUpTo(25) } } }]);
  await page.goto('/#/game/letters/26');
  await expect(page).toHaveURL(/#\/game\/letters\/26$/);
  const answer = await lettersAnswer(page);
  expect(answer).toEqual([...(LEVELS[25] as { runs: readonly string[] }).runs[0]]);
  await page.getByRole('button', { name: /^Hint/ }).click();
  expect(await card(page).locator('.lb-strip__cell.is-lit').allTextContents()).toEqual(answer);
  for (const ch of answer) await page.keyboard.press(ch);
  await expect(help(page)).toHaveText(`${answer.join(' ')}, all in order.`);
  await expect(card(page).locator('.lb-strip')).toHaveCount(0);
});

test('a child with saved stars on Levels 1 to 24 keeps every one and goes on to Level 25 @phone-only', async ({ page }) => {
  const stars = { ...starsUpTo(24, 2), 4: 3 };
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6', games: { letters: { stars } } }]);
  await page.goto('/');
  await expect(homeCard(page, 'Letter Builder')).toContainText('Level 25');
  const saved = await savedGame(page, 'letters');
  // Level 5 (a to m) keeps its 3 stars; nothing moved to Jumps.
  expect(saved?.stars[4]).toBe(3);
  expect(saved?.stars[24]).toBeUndefined();
  expect(LEVELS[4].name).toBe('a to m');
});
