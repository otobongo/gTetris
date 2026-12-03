/**
 * The clock by age (P1 brief item 6, decision 6) in the real browser: in Auto, ages 5 to 6 now play Brick Escape
 * and Brick Drop with the sand timer (no digits, no caption with a factor), ages 7 to 8 keep the counted clock,
 * stars already earned stay, and Settings says so.
 */
import { expect, test } from '@playwright/test';
import { editSavedInAnotherTab, escapeBoard, escapePuzzleOnScreen, openSettings, savedGame, savedRun, seed, solveEscapeBoard } from './app';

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

/* ---------- Settings at the 6/7 boundary, in every mode ---------- */

const SAND_AUTO = 'Ages 3 to 6 get a gentle sand timer. It never ends a game or costs a star.';
const RELAXED = 'A gentle sand timer for fun. It never ends a game or costs a star.';
const OFF = 'No timer at all. Stars come from moves and mistakes only.';

for (const [band, auto, times] of [
  ['3-4', SAND_AUTO, ['Relaxed', 'Relaxed', 'Relaxed']],
  ['5-6', SAND_AUTO, ['Relaxed', 'Relaxed', 'Relaxed']],
  ['7-8', "Time is set by the level (harder levels get more) times Maya's age factor (x1.5). Running out never ends the game. The level can then get at most 2 stars.", ['0:45', '1:30', '2:15']],
  ['9-10', "Time is set by the level (harder levels get more) times Maya's age factor (x1). Running out never ends the game. The level can then get at most 2 stars.", ['0:30', '1:00', '1:30']],
] as const) {
  test(`Settings at ages ${band}: Auto, Relaxed and Off each say what the games do @phone-only`, async ({ page }) => {
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: band }]);
    await openSettings(page);
    const panel = page.locator('section').filter({ has: page.getByRole('heading', { name: "Maya's game timer" }) });
    const values = panel.locator('.sc-time__value');

    await panel.getByRole('button', { name: 'Auto by age' }).click();
    await expect(panel.getByRole('button', { name: 'Auto by age' })).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.locator('.sc-sub').first()).toHaveText(auto);
    await expect(values).toHaveText([...times]);

    await panel.getByRole('button', { name: 'Relaxed' }).click();
    await expect(panel.locator('.sc-sub').first()).toHaveText(RELAXED);
    await expect(values).toHaveText(['Relaxed', 'Relaxed', 'Relaxed']);

    await panel.getByRole('button', { name: 'Off' }).click();
    await expect(panel.locator('.sc-sub').first()).toHaveText(OFF);
    await expect(values).toHaveText(['Off', 'Off', 'Off']);
  });
}

/* ---------- Stars and saved results already earned stay as they were ---------- */

test('ages 5 to 6: a puzzle saved as out of time at 7 to 8 keeps its flag, so the level still caps at 2 stars', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/escape/1');
  await expect(page.locator('.esc-status .bw-sand')).toBeVisible();
  // three puzzles of this level were solved earlier, one after its counted clock ran out
  const run = await savedRun(page, 'escape', 0);
  await editSavedInAnotherTab(page, (state) => {
    const saved = state.players.find((x) => x.id === state.activePlayerId)!.games.escape.runs![0];
    saved.solved = run.queue.slice(0, 3).map((puzzle, i) => ({ puzzle, count: escapeBoard(0, puzzle).par, par: escapeBoard(0, puzzle).par, usedHint: false, outOfTime: i === 1 }) as never);
    saved.queue = run.queue.slice(3);
  });
  await page.reload();
  await expect(page.locator('.bw-dots[role="img"]')).toHaveAttribute('aria-label', 'Puzzle 4 of 4. 3 solved.');
  const flags = async () => (await savedRun(page, 'escape', 0)).solved.map((r) => r.outOfTime);
  expect(await flags()).toEqual([false, true, false]);

  // the fourth, at 5 to 6, plays with the sand timer and par moves; the saved flag still caps the level
  await solveEscapeBoard(page, 0, await escapePuzzleOnScreen(page, 0));
  await expect(page.getByRole('dialog').getByRole('heading')).toHaveText('You finished Level 1');
  await expect(page.getByRole('dialog').getByRole('img', { name: '2 of 3 stars' })).toBeVisible();
  expect((await savedGame(page, 'escape'))?.stars['0']).toBe(2);
});
