/**
 * The new-game moment (age-split brief, item 3), in the real browser on the phone and the tablet: a level whose
 * finish opens a game names it on the level card, with its art, "Play <game>" and "Back to games", in the kit
 * (Shape Sorter), Letter Builder, Brick Escape and Brick Drop. Every child is seeded with `gameOverrides: {}`, so
 * the age rule applies as it ships.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  dots,
  editSavedInAnotherTab,
  escapeBoard,
  escapePuzzleOnScreen,
  hashOf,
  homeCard,
  levelCard,
  planDropPuzzle,
  playDropPuzzle,
  savedRun,
  seed,
  solveEscapeBoard,
  solveLettersPuzzle,
  sortShapes,
  starsUpTo,
  type PlayerSeed,
} from './app';
import { puzzleTargets } from '../src/games/drop/puzzles';
import { meta as sorterMeta } from '../src/games/sorter/meta';

const NEXT = /^Next (puzzle|word)$/;

/** Leo, 4, at 21 points: Pattern Train 1 to 3 (3, 3, 3), Shape Sorter 1 and 2 (3, 2), Letter Builder 1 (2). */
const LEO: PlayerSeed = {
  id: 'leo',
  name: 'Leo',
  ageBand: '3-4',
  color: 'orange',
  gameOverrides: {},
  games: { pattern: { stars: { 0: 3, 1: 3, 2: 3 } }, sorter: { stars: { 0: 3, 1: 2 } }, letters: { stars: { 0: 2 } } },
};

/** Shape Sorter Level 3 for Leo: four puzzles sorted by taps, then the card. */
async function finishSorterLevel3(page: Page) {
  await seed(page, [LEO]);
  await page.goto('/#/game/sorter/3');
  for (let n = 0; n < 4; n++) {
    await sortShapes(page, 'tap');
    if (n < 3) await page.getByRole('button', { name: 'Next puzzle' }).click();
  }
  await expect(levelCard(page)).toBeVisible();
  return levelCard(page);
}

/**
 * Leaves one puzzle of a saved run unsolved: the first three of its queue go in as solved, as if played, so the
 * next solve is the fourth. The tab reloads to pick the run up.
 */
async function leaveOnePuzzle(page: Page, game: 'escape' | 'drop', level: number, result: (puzzle: number) => Record<string, unknown>) {
  const run = await savedRun(page, game, level);
  await editSavedInAnotherTab(page, (state) => {
    const p = state.players.find((x) => x.id === state.activePlayerId)!;
    const saved = p.games[game].runs![level];
    saved.solved = run.queue.slice(0, 3).map((puzzle) => result(puzzle) as never);
    saved.queue = run.queue.slice(3);
  });
  await page.reload();
}

test.describe('Shape Sorter (the kit)', () => {
  test('the card names Color Mixer with its art, focus on Play Color Mixer; Back to games finds it last on Home with New', async ({ page }) => {
    const card = await finishSorterLevel3(page);
    await expect(card.getByRole('heading')).toHaveText('You finished Level 3');
    await expect(card.locator('.bw-levelcard__sticker')).toContainText('New sticker: Star.');
    const row = card.locator('.bw-levelcard__newgame');
    await expect(row.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Color Mixer!');
    await expect(row.locator('.bw-levelcard__newgame-art')).toHaveAttribute('aria-hidden', 'true');
    await expect(row.locator('.sc-art')).toHaveCount(1);
    // The row comes after the sticker and before the fact.
    const order = await card.evaluate((el) => [...el.children].map((c) => c.className || c.tagName));
    expect(order.indexOf('bw-levelcard__sticker')).toBeLessThan(order.indexOf('bw-levelcard__newgame'));
    expect(order.indexOf('bw-levelcard__newgame')).toBeLessThan(order.indexOf('bw-levelcard__fact'));
    await expect(card.getByRole('link', { name: 'Play Color Mixer' })).toBeFocused();
    await expect(card).toHaveAccessibleDescription(/New sticker: Star\. New game: Color Mixer!$/);
    await expect(page.locator('.bw-confetti')).toHaveCount(1);
    // No "unlock" anywhere on the card.
    expect((await card.textContent())!.toLowerCase()).not.toContain('unlock');

    await card.getByRole('link', { name: 'Back to games' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    const cards = page.locator('.sc-gamecard');
    await expect(cards).toHaveCount(5);
    await expect(cards.last()).toHaveAccessibleName('Color Mixer. Mix two colors to make a new one. New game.');
    await expect(cards.last().locator('.bw-pill--yellow')).toHaveText('New');
    // The first visit saves a run, so the pill becomes the level.
    await page.waitForTimeout(800);
    await homeCard(page, 'Color Mixer').click();
    await expect.poll(() => hashOf(page)).toBe('#/game/mixer/1');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(homeCard(page, 'Color Mixer')).toHaveAccessibleName('Color Mixer. Mix two colors to make a new one. Level 1.');
    await expect(homeCard(page, 'Color Mixer').locator('.bw-pill')).toHaveText('Level 1');
  });

  test('Play Color Mixer opens Color Mixer Level 1', async ({ page }) => {
    const card = await finishSorterLevel3(page);
    await card.getByRole('link', { name: 'Play Color Mixer' }).click();
    await expect.poll(() => hashOf(page)).toBe('#/game/mixer/1');
    await expect(page.getByRole('heading', { name: 'Level 1' })).toBeVisible();
  });

  test('the Escape key closes the card and the controls slot offers Play Level 4, with focus on it', async ({ page }) => {
    await finishSorterLevel3(page);
    await page.keyboard.press('Escape');
    await expect(levelCard(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Play Level 4' })).toBeFocused();
  });

  test('a later level that crosses nothing shows no row and keeps Play Level 5', async ({ page }) => {
    await seed(page, [{ ...LEO, games: { ...LEO.games, sorter: { stars: { 0: 3, 1: 2, 2: 3 } } } }]);
    await page.goto('/#/game/sorter/4');
    for (let n = 0; n < 4; n++) {
      await sortShapes(page, 'tap');
      if (n < 3) await page.getByRole('button', { name: 'Next puzzle' }).click();
    }
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 4');
    await expect(levelCard(page).locator('.bw-levelcard__newgame')).toHaveCount(0);
    await expect(levelCard(page).getByRole('button', { name: 'Play Level 5' })).toBeFocused();
  });

  test('the finished state of a later visit shows no row', async ({ page }) => {
    await seed(page, [{ ...LEO, games: { ...LEO.games, sorter: { stars: starsUpTo(sorterMeta.levelCount) } } }]);
    await page.goto('/#/game/sorter');
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
    await expect(levelCard(page).locator('.bw-levelcard__newgame')).toHaveCount(0);
    await expect(levelCard(page).getByRole('link', { name: 'Back to games' })).toBeVisible();
  });

  test('reduced motion: the row fades in over 150 ms', async ({ page }) => {
    const card = await finishSorterLevel3(page);
    const anim = await card.locator('.bw-levelcard__newgame').evaluate((el) => {
      const s = getComputedStyle(el);
      return { name: s.animationName, duration: s.animationDuration };
    });
    expect(anim).toEqual({ name: 'bw-fade-in', duration: '0.15s' });
  });

  test.describe('full motion', () => {
    test.use({ reducedMotion: 'no-preference' });
    test('the row settles in with the sticker row', async ({ page }) => {
      const card = await finishSorterLevel3(page);
      const anim = await card.locator('.bw-levelcard__newgame').evaluate((el) => getComputedStyle(el).animationName);
      expect(anim).toBe('bw-sticker-in');
    });
  });
});

test.describe('fit', () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test('@phone-only the card with a sticker and a new game keeps both buttons on a 375x667 screen', async ({ page }) => {
    const card = await finishSorterLevel3(page);
    await expect(card.locator('.bw-levelcard__newgame')).toBeVisible();
    await expect(card.getByRole('link', { name: 'Play Color Mixer' })).toBeInViewport({ ratio: 1 });
    await expect(card.getByRole('link', { name: 'Back to games' })).toBeInViewport({ ratio: 1 });
  });
});

test('Letter Builder: finishing Level 7 at 20 points gives Big A and names Color Mixer', async ({ page }) => {
  await seed(page, [
    { id: 'leo', name: 'Leo', ageBand: '3-4', gameOverrides: {}, games: { sorter: { stars: starsUpTo(3) }, letters: { stars: starsUpTo(6, 1) } } },
  ]);
  await page.goto('/#/game/letters/7');
  for (let n = 0; n < 4; n++) {
    await solveLettersPuzzle(page);
    if (n < 3) await page.getByRole('button', { name: NEXT }).click();
  }
  const card = levelCard(page);
  await expect(card.getByRole('heading')).toHaveText('You finished Level 7');
  await expect(card.locator('.bw-levelcard__sticker')).toContainText('New sticker: Big A.');
  await expect(card.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Color Mixer!');
  await expect(card.getByRole('link', { name: 'Play Color Mixer' })).toBeFocused();
  await expect(card.getByRole('link', { name: 'Back to games' })).toBeVisible();
});

test('Brick Escape: finishing Level 8 at 20 points gives Open door and names Color Mixer', async ({ page }) => {
  await seed(page, [
    { id: 'leo', name: 'Leo', ageBand: '3-4', gameOverrides: {}, games: { escape: { stars: starsUpTo(7, 1) }, sorter: { stars: { 0: 3, 1: 3 } } } },
  ]);
  const level = 7;
  await page.goto(`/#/game/escape/${level + 1}`);
  await leaveOnePuzzle(page, 'escape', level, (puzzle) => ({ puzzle, count: escapeBoard(level, puzzle).par, par: escapeBoard(level, puzzle).par, usedHint: false, outOfTime: false }));
  await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 4 of 4. 3 solved.');
  await solveEscapeBoard(page, level, await escapePuzzleOnScreen(page, level));
  const card = levelCard(page);
  await expect(card.getByRole('heading')).toHaveText('You finished Level 8');
  await expect(card.locator('.bw-levelcard__sticker')).toContainText('New sticker: Open door.');
  await expect(card.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Color Mixer!');
  await expect(card.getByRole('link', { name: 'Play Color Mixer' })).toBeFocused();
  await expect(card.getByRole('link', { name: 'Back to games' })).toBeVisible();
});

test('Brick Drop: finishing Stage 1 at 127 points names Brick Calculator', async ({ page }) => {
  await page.clock.install();
  await seed(page, [
    {
      id: 'leo',
      name: 'Leo',
      ageBand: '3-4',
      gameOverrides: { drop: 'show' },
      games: { escape: { stars: starsUpTo(8) }, letters: { stars: starsUpTo(7) }, sorter: { stars: starsUpTo(9) }, pattern: { stars: { 0: 1 } } },
    },
  ]);
  await page.goto('/#/game/drop/1');
  await leaveOnePuzzle(page, 'drop', 0, (puzzle) => {
    const t = puzzleTargets(0, puzzle);
    return { puzzle, count: t.three, three: t.three, two: t.two, score: 100, usedHint: false, outOfTime: false };
  });
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
  await playDropPuzzle(page, planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]));
  await page.clock.runFor(800);
  const card = levelCard(page);
  await expect(card.getByRole('heading')).toHaveText('You finished Stage 1');
  await expect(card.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Brick Calculator!');
  await expect(card.getByRole('link', { name: 'Play Brick Calculator' })).toBeFocused();
  await expect(card.getByRole('link', { name: 'Back to games' })).toBeVisible();
});
