/**
 * Review journeys for games by age (age-split brief, items 3 to 6), beside age-home.spec.ts and age-unlock.spec.ts:
 * the New pill across a reload, a band change and a Hide from another tab while Home is open, the age panel and
 * the games panel together, a second child in Settings, the reset confirms, Show on an Extra play game, the sticker
 * book's speaker, focus after "Play <game>", and the game-done card that opens a game in Letter Builder and Brick
 * Escape. Every child is seeded with `gameOverrides: {}` unless a journey says otherwise, so the age rule applies
 * as it ships. The voice is the stub of speech.ts: nothing is spoken aloud.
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
  passGrownUpCheck,
  planDropPuzzle,
  playDropPuzzle,
  savedRun,
  savedState,
  seed,
  solveEscapeBoard,
  solveLettersPuzzle,
  sortShapes,
  starsUpTo,
  type PlayerSeed,
} from './app';
import { advanceSpeech, speechLog, stubSpeech } from './speech';
import { puzzleTargets } from '../src/games/drop/puzzles';
import { meta as dropMeta } from '../src/games/drop/meta';
import { meta as escapeMeta } from '../src/games/slide/meta';
import { meta as lettersMeta } from '../src/games/letters/meta';

/** Leo, 4, after his first new game: 29 points, Color Mixer open by points and never visited. */
const LEO_29: PlayerSeed = {
  id: 'leo',
  name: 'Leo',
  ageBand: '3-4',
  color: 'orange',
  gameOverrides: {},
  games: { pattern: { stars: { 0: 3, 1: 3, 2: 3 } }, sorter: { stars: { 0: 3, 1: 2, 2: 3 } }, letters: { stars: { 0: 2 } } },
};
const MAYA: PlayerSeed = { id: 'maya', name: 'Maya', ageBand: '7-8', color: 'blue', gameOverrides: {} };
const THEO: PlayerSeed = { id: 'theo', name: 'Theo', ageBand: '9-10', color: 'green', gameOverrides: {} };

const cardTitles = (page: Page) => page.locator('.sc-gamecard .sc-gamecard__title').allTextContents();
const speaker = (page: Page) => page.getByRole('button', { name: 'Read the games aloud' });
const control = (page: Page, game: string, name: string) => page.getByRole('group', { name: `${game} on ${name}'s Home` });

/** Where focus sits: BODY, or the h1 or a control inside the screen's main (as routes.spec.ts reads it). */
async function focusPlace(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return 'BODY';
    const main = document.querySelector('main');
    if (!main?.contains(el)) return `outside main: ${el.tagName}`;
    return el.tagName === 'H1' ? 'h1' : 'control in main';
  });
}

/** The speaker reads "Pick a game." and then each title, one line at a time (the stub voice in manual mode). */
async function readsAll(page: Page, titles: string[]) {
  await speaker(page).tap();
  await expect.poll(async () => (await speechLog(page)).playing).toBe('Pick a game.');
  for (const title of titles) {
    await advanceSpeech(page);
    await expect(homeCard(page, title)).toHaveClass(/is-reading/);
  }
  await advanceSpeech(page);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  expect((await speechLog(page)).spoken).toEqual(['Pick a game.', ...titles.map((t) => `${t}.`)]);
}

test.describe('the New pill (3.9)', () => {
  test('stays after a reload until the first visit, then reads Level 1, also after a reload', async ({ page }) => {
    await seed(page, [LEO_29]);
    await page.goto('/#/');
    const mixer = homeCard(page, 'Color Mixer');
    await expect(mixer.locator('.bw-pill--yellow')).toHaveText('New');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    await expect(mixer).toHaveAccessibleName('Color Mixer. Mix two colors to make a new one. New game.');
    await expect(mixer.locator('.bw-pill--yellow')).toHaveText('New');

    await page.waitForTimeout(800);
    await mixer.click();
    await expect.poll(() => hashOf(page)).toBe('#/game/mixer/1');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(mixer.locator('.bw-pill')).toHaveText('Level 1');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    await expect(mixer.locator('.bw-pill')).toHaveText('Level 1');
    await expect(page.locator('.bw-pill--yellow')).toHaveCount(0);
  });
});

test.describe('Home while another tab changes the child', () => {
  test('a move from 7 to 8 down to 3 to 4: the cards, the discovery, the sticker line and the speaker follow at once', async ({ page }) => {
    await seed(page, [MAYA]);
    await stubSpeech(page, { manual: true });
    await page.goto('/#/');
    await expect(page.locator('.sc-gamecard')).toHaveCount(9);
    await editSavedInAnotherTab(page, (state) => {
      state.players[0].ageBand = '3-4';
    });
    await expect(page.locator('.sc-gamecard')).toHaveCount(4);
    expect(await cardTitles(page)).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
    await expect(page.locator('a.sc-discovery')).toContainText('Match each shape to its hole');
    await expect(page.getByRole('link', { name: /0 of 27 stickers/ })).toBeVisible();
    await readsAll(page, ['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
  });

  test('a Hide from another tab: the card goes and the speaker skips it', async ({ page }) => {
    await seed(page, [THEO]);
    await stubSpeech(page, { manual: true });
    await page.goto('/#/');
    await expect(page.locator('.sc-gamecard')).toHaveCount(9);
    await editSavedInAnotherTab(page, (state) => {
      state.players[0].gameOverrides = { drop: 'hide', pattern: 'hide' };
    });
    await expect(page.locator('.sc-gamecard')).toHaveCount(7);
    await readsAll(page, ['Brick Escape', 'Letter Builder', 'Picture Builder', 'Brick Calculator', 'Color Mixer', 'Shape Sorter', 'Number Line-up']);
  });
});

test.describe('Settings', () => {
  test('a new age in the age panel changes the games panel at once, and Home follows', async ({ page }) => {
    await seed(page, [MAYA]);
    await page.goto('/#/settings');
    await passGrownUpCheck(page);
    const panel = page.getByRole('region', { name: "Maya's games" });
    await expect(panel).toContainText('Every game is open at ages 7 to 8.');
    await expect(panel.locator('.sc-accent-text')).toHaveCount(0);
    await page.getByRole('group', { name: "Maya's age" }).getByRole('button', { name: 'Ages 3 to 4' }).click();
    await expect(panel.locator('.sc-accent-text')).toHaveText('0 points');
    await expect(panel).toContainText('Next to open: Color Mixer at 25 points.');
    await expect(panel.locator('.sc-gamesw__name').first()).toHaveText('Shape Sorter');
    await expect(panel.locator('.sc-gamesw__row').filter({ hasText: 'Brick Drop' })).toContainText('Opens at 175 points');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Maya!' })).toBeVisible();
    expect(await cardTitles(page)).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
  });

  test('with two children, Hide on the child picked in Settings saves for that child only', async ({ page }) => {
    await seed(page, [LEO_29, MAYA]);
    await page.goto('/#/settings');
    await passGrownUpCheck(page);
    await expect(page.getByRole('heading', { name: "Leo's games" })).toBeVisible();
    await page.getByRole('button', { name: /^Maya/ }).click();
    await expect(page.getByRole('heading', { name: "Maya's games" })).toBeVisible();
    await control(page, 'Brick Escape', 'Maya').getByRole('button', { name: 'Always hide' }).click();
    await expect(control(page, 'Brick Escape', 'Maya').getByRole('button', { name: 'Always hide' })).toHaveAttribute('aria-pressed', 'true');
    const saved = await savedState(page);
    expect(saved.players.find((p) => p.id === 'maya')!.gameOverrides).toEqual({ escape: 'hide' });
    expect(saved.players.find((p) => p.id === 'leo')!.gameOverrides ?? {}).toEqual({});
    // Leo still plays and still sees Brick Escape.
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    await expect(homeCard(page, 'Brick Escape')).toBeVisible();
  });

  test('the reset confirms say games hide again only for a child who would lose one', async ({ page }) => {
    await seed(page, [LEO_29, MAYA]);
    await page.goto('/#/settings');
    await passGrownUpCheck(page);
    const confirm = page.getByRole('alertdialog');

    await page.getByRole('button', { name: "Reset Leo's progress" }).click();
    await expect(confirm).toHaveAccessibleName("Reset Leo's progress?");
    await expect(confirm).toContainText("Stars, levels and stickers go back to the start on this device. Games opened with stars hide again. This can't be undone.");
    await confirm.getByRole('button', { name: 'Keep it' }).click();

    await page.getByRole('button', { name: /^Maya/ }).click();
    await page.getByRole('button', { name: "Reset Maya's progress" }).click();
    await expect(confirm).toHaveAccessibleName("Reset Maya's progress?");
    await expect(confirm).toContainText("Stars, levels and stickers go back to the start on this device. This can't be undone.");
    await expect(confirm).not.toContainText('hide again');
    await confirm.getByRole('button', { name: 'Keep it' }).click();

    await page.getByRole('button', { name: "Reset every child's progress" }).click();
    await expect(confirm).toHaveAccessibleName("Reset every child's progress?");
    await expect(confirm).toContainText('Games opened with stars hide again.');
    await confirm.getByRole('button', { name: 'Reset' }).click();
    // The reset went through: Leo is back at 0 points and Color Mixer hides again.
    await expect(page.getByRole('region', { name: "Maya's games" })).toBeVisible();
    await page.getByRole('button', { name: /^Leo/ }).click();
    await expect(page.getByRole('region', { name: "Leo's games" }).locator('.sc-accent-text')).toHaveText('0 points');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    expect(await cardTitles(page)).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
  });

  test('ages 9 to 10: Show on Shape Sorter moves it into the main list, and the speaker reads it there', async ({ page }) => {
    await seed(page, [THEO]);
    await stubSpeech(page, { manual: true });
    await page.goto('/#/settings');
    await passGrownUpCheck(page);
    await control(page, 'Shape Sorter', 'Theo').getByRole('button', { name: 'Always show' }).click();
    await expect(page.getByRole('region', { name: "Theo's games" }).locator('.sc-gamesw__row').filter({ hasText: 'Shape Sorter' })).toContainText('On Home');
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Theo!' })).toBeVisible();
    const lists = page.locator('ul.sc-games');
    expect(await lists.nth(0).locator('.sc-gamecard__title').allTextContents()).toEqual(['Brick Escape', 'Brick Drop', 'Letter Builder', 'Shape Sorter', 'Picture Builder', 'Brick Calculator']);
    expect(await lists.nth(1).locator('.sc-gamecard__title').allTextContents()).toEqual(['Color Mixer', 'Pattern Train', 'Number Line-up']);
    await readsAll(page, ['Brick Escape', 'Brick Drop', 'Letter Builder', 'Shape Sorter', 'Picture Builder', 'Brick Calculator', 'Color Mixer', 'Pattern Train', 'Number Line-up']);
  });
});

test('ages 9 to 10: Extra play lays its cards out like the main list, two to a row on the tablet and one on the phone', async ({ page }, info) => {
  await seed(page, [THEO]);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Extra play', level: 2 })).toBeVisible();
  const lists = page.locator('ul.sc-games');
  const tops = async (n: number) => {
    const cards = lists.nth(n).locator('.sc-gamecard');
    return [(await cards.nth(0).boundingBox())!.y, (await cards.nth(1).boundingBox())!.y];
  };
  const [main, extra] = [await tops(0), await tops(1)];
  if (info.project.name === 'tablet') {
    expect(main[0]).toBe(main[1]);
    expect(extra[0]).toBe(extra[1]);
  } else {
    expect(main[1]).toBeGreaterThan(main[0]);
    expect(extra[1]).toBeGreaterThan(extra[0]);
  }
});

test('the sticker book’s speaker counts the child’s own book: 0 of 27 at ages 3 to 4', async ({ page }) => {
  await seed(page, [{ id: 'leo', name: 'Leo', ageBand: '3-4', gameOverrides: {} }]);
  await stubSpeech(page);
  await page.goto('/#/stickers');
  await expect(page.getByText('0 of 27 stickers')).toBeVisible();
  await page.getByRole('button', { name: 'Read this page aloud' }).tap();
  await expect.poll(async () => (await speechLog(page)).spoken).toEqual(['Sticker book. You have 0 of 27 stickers. Tap a sticker to see it.']);
});

test('Enter on "Play Color Mixer" opens Color Mixer Level 1 with focus on the new screen and its title', async ({ page }) => {
  await seed(page, [{ ...LEO_29, games: { pattern: { stars: { 0: 3, 1: 3, 2: 3 } }, sorter: { stars: { 0: 3, 1: 2 } }, letters: { stars: { 0: 2 } } } }]);
  await page.goto('/#/game/sorter/3');
  for (let n = 0; n < 4; n++) {
    await sortShapes(page, 'tap');
    if (n < 3) await page.getByRole('button', { name: 'Next puzzle' }).click();
  }
  const play = levelCard(page).getByRole('link', { name: 'Play Color Mixer' });
  await expect(play).toBeFocused();
  await page.keyboard.press('Enter');
  await expect.poll(() => hashOf(page)).toBe('#/game/mixer/1');
  await expect(page).toHaveTitle('Color Mixer, Level 1 · Brickwise');
  await expect.poll(() => focusPlace(page)).toMatch(/^(h1|control in main)$/);
  await expect(levelCard(page)).toHaveCount(0);
});

test.describe('the game-done card that opens a game', () => {
  test('Letter Builder Level 26 lands exactly on 55: Number Line-up, both buttons, and Escape goes Home', async ({ page }) => {
    test.setTimeout(120_000);
    const last = lettersMeta.levelCount - 1;
    // Letter Builder 1 to 25 at 1 star (25 and four chapters, 45) and Shape Sorter Level 1 at 2: 47 points.
    await seed(page, [{ id: 'leo', name: 'Leo', ageBand: '3-4', gameOverrides: {}, games: { letters: { stars: starsUpTo(last, 1) }, sorter: { stars: { 0: 2 } } } }]);
    await page.goto(`/#/game/letters/${last + 1}`);
    for (let n = 0; n < 4; n++) {
      await solveLettersPuzzle(page);
      if (n < 3) await page.getByRole('button', { name: /^Next (puzzle|word)$/ }).click();
    }
    const card = levelCard(page);
    await expect(card.getByRole('heading')).toHaveText('You finished every level!');
    await expect(card.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Number Line-up!');
    await expect(card).toHaveAccessibleDescription(/New game: Number Line-up!$/);
    await expect(card.getByRole('link', { name: 'Play Number Line-up' })).toBeFocused();
    await expect(card.getByRole('link', { name: 'Play Number Line-up' })).toHaveAttribute('href', '#/game/numbers');
    await expect(card.getByRole('link', { name: 'Back to games' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    await expect(homeCard(page, 'Number Line-up').locator('.bw-pill--yellow')).toHaveText('New');
  });

  test('Brick Escape Level 31 lands exactly on 130: Brick Calculator, both buttons', async ({ page }) => {
    test.setTimeout(120_000);
    const last = escapeMeta.levelCount - 1;
    // Brick Escape 1 to 30 at 1 star (60 and five chapters, 110) and Shape Sorter 3 and 1: 114 points.
    await seed(page, [{ id: 'leo', name: 'Leo', ageBand: '3-4', gameOverrides: {}, games: { escape: { stars: starsUpTo(last, 1) }, sorter: { stars: { 0: 3, 1: 1 } } } }]);
    await page.goto(`/#/game/escape/${last + 1}`);
    const run = await savedRun(page, 'escape', last);
    await editSavedInAnotherTab(page, (state) => {
      const saved = state.players[0].games.escape.runs![last];
      saved.solved = run.queue.slice(0, 3).map((puzzle) => ({ puzzle, count: escapeBoard(last, puzzle).par, par: escapeBoard(last, puzzle).par, usedHint: false, outOfTime: false }) as never);
      saved.queue = run.queue.slice(3);
    });
    await page.reload();
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 4 of 4. 3 solved.');
    await solveEscapeBoard(page, last, await escapePuzzleOnScreen(page, last));
    const card = levelCard(page);
    await expect(card.getByRole('heading')).toHaveText('You finished every level!');
    await expect(card.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Brick Calculator!');
    await expect(card).toHaveAccessibleDescription(/New game: Brick Calculator!$/);
    await expect(card.getByRole('link', { name: 'Play Brick Calculator' })).toBeFocused();
    await expect(card.getByRole('link', { name: 'Back to games' })).toHaveAttribute('href', '#/');
  });
  test('Brick Drop Stage 12 crosses 90: Picture Builder, both buttons', async ({ page }) => {
    test.setTimeout(120_000);
    const last = dropMeta.levelCount - 1;
    await page.clock.install();
    // Brick Drop 1 to 11 at 1 star (33 and two chapters, 63; a star keeps it on Home) and Shape Sorter 1, 2 and 4
    // at 3 (9, no chapter): 72 points. Stage 12 at 1 to 3 stars adds 18 to 24 with its chapter: 90 to 96.
    await seed(page, [{ id: 'leo', name: 'Leo', ageBand: '3-4', gameOverrides: {}, games: { drop: { stars: starsUpTo(last, 1) }, sorter: { stars: { 0: 3, 1: 3, 3: 3 } } } }]);
    await page.goto(`/#/game/drop/${last + 1}`);
    const run = await savedRun(page, 'drop', last);
    await editSavedInAnotherTab(page, (state) => {
      const saved = state.players[0].games.drop.runs![last];
      saved.solved = run.queue.slice(0, 3).map((puzzle) => {
        const t = puzzleTargets(last, puzzle);
        return { puzzle, count: t.three, three: t.three, two: t.two, score: 100, usedHint: false, outOfTime: false } as never;
      });
      saved.queue = run.queue.slice(3);
    });
    await page.reload();
    await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
    await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
    await playDropPuzzle(page, planDropPuzzle(last, (await savedRun(page, 'drop', last)).queue[0]));
    await page.clock.runFor(800);
    const card = levelCard(page);
    await expect(card.getByRole('heading')).toHaveText('You finished every stage!');
    await expect(card.locator('.bw-levelcard__newgame-line')).toHaveText('New game: Picture Builder!');
    await expect(card).toHaveAccessibleDescription(/New game: Picture Builder!$/);
    await expect(card.getByRole('link', { name: 'Play Picture Builder' })).toBeFocused();
    await expect(card.getByRole('link', { name: 'Back to games' })).toHaveAttribute('href', '#/');
  });
});

test('Settings: every "By age", "Show" and "Hide" label sits on one line (5.3)', async ({ page }) => {
  await seed(page, [{ ...LEO_29 }]);
  await page.goto('/#/settings');
  await passGrownUpCheck(page);
  const items = page.locator('.sc-gamesw .sc-seg__item');
  await expect(items).toHaveCount(27);
  // One line box per label: a Range over a wrapped label gives one rect per line (the tablet's zoom leaves the count as it is).
  const lines = await items.evaluateAll((els) =>
    els.map((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      return { text: el.textContent, lines: range.getClientRects().length };
    }),
  );
  for (const l of lines) expect(l, l.text ?? '').toEqual({ text: l.text, lines: 1 });
});
