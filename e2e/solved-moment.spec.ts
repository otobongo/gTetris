/**
 * The solved moment (P1 brief item 4) in the real browser, on the phone and the tablet: Brick Escape and Brick
 * Drop cheer with their new lines, Escape hides Best and keeps Moves where it was, and each game's own solved
 * bricks hop once (bw-hop), or dip in opacity once under reduced motion (bw-hop-fade, 300 ms). Shape Sorter and
 * Letter Builder hop from their own CSS (batch C), so their cases live with that batch.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  builderPicture,
  buildPicture,
  dots,
  escapeBoard,
  escapePuzzleOnScreen,
  levelCard,
  planDropPuzzle,
  playEscapeBoard,
  playDropPuzzle,
  recordSpeech,
  savedRun,
  seed,
  solveEscapeBoard,
  solveMathPuzzle,
  solveMixerPuzzle,
  solveNumbersPuzzle,
  solvePatternPuzzle,
} from './app';

interface Start {
  name: string;
  cls: string;
  duration: string;
}

/** Records every CSS animation that starts on the page: its name, the element's classes and its duration. */
async function watchAnimations(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __anims: { name: string; cls: string; duration: string }[] };
    w.__anims = [];
    document.addEventListener(
      'animationstart',
      (e) => {
        const el = e.target as HTMLElement;
        const names = getComputedStyle(el).animationName.split(', ');
        const durations = getComputedStyle(el).animationDuration.split(', ');
        const at = names.indexOf(e.animationName);
        w.__anims.push({ name: e.animationName, cls: typeof el.className === 'string' ? el.className : '', duration: durations[at] ?? durations[0] });
      },
      true,
    );
  });
  return () => page.evaluate(() => (window as unknown as { __anims: Start[] }).__anims.slice());
}

/** The hop starts on the element that has `cls`, exactly once, with that name and duration. */
async function expectOneHop(page: Page, read: () => Promise<Start[]>, cls: string, name: 'bw-hop' | 'bw-hop-fade') {
  const hops = async () => (await read()).filter((a) => a.name.startsWith('bw-hop') && a.cls.split(' ').includes(cls));
  await expect.poll(async () => (await hops()).length, { timeout: 4000 }).toBeGreaterThan(0);
  await page.waitForTimeout(700);
  const seen = await hops();
  expect(seen.map((a) => a.name)).toEqual([name]);
  expect(seen[0].duration).toBe(name === 'bw-hop' ? '0.32s' : '0.3s');
}

const GAMES: { game: string; cls: string; solve: (page: Page) => Promise<void> }[] = [
  { game: 'mixer', cls: 'mix-bowl', solve: solveMixerPuzzle },
  { game: 'numbers', cls: 'num-well__towers', solve: async (page) => void (await solveNumbersPuzzle(page)) },
  { game: 'pattern', cls: 'pat-train', solve: solvePatternPuzzle },
  { game: 'math', cls: 'calc-frames', solve: (page) => solveMathPuzzle(page) },
  { game: 'builder', cls: 'pb-board', solve: async (page) => buildPicture(page, await builderPicture(page), 'tap') },
];

for (const motion of ['no-preference', 'reduce'] as const) {
  const hop = motion === 'reduce' ? 'bw-hop-fade' : 'bw-hop';

  test.describe(`motion ${motion}`, () => {
    test.use({ reducedMotion: motion });

    for (const { game, cls, solve } of GAMES) {
      test(`${game}: the solved bricks run ${hop} once on a solve, and never while playing`, async ({ page }) => {
        const read = await watchAnimations(page);
        await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
        await page.goto(`/#/game/${game}/1`);
        await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 0 solved.');
        await page.waitForTimeout(400);
        expect((await read()).filter((a) => a.name.startsWith('bw-hop'))).toEqual([]);
        await solve(page);
        await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 1 solved.');
        await expect(page.locator('.bw-play.is-solved')).toHaveCount(1);
        await expectOneHop(page, read, cls, hop);
        // the next puzzle takes the mark off again
        await page.getByRole('button', { name: 'Next puzzle' }).click();
        await expect(page.locator('.bw-play.is-solved')).toHaveCount(0);
      });
    }

    test(`Brick Escape at ages 7 to 8: the cheer, Best hidden with Moves in place, and ${hop} on the board`, async ({ page }) => {
      const read = await watchAnimations(page);
      await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
      await page.goto('/#/game/escape/1');
      await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 0 solved.');
      const best = page.locator('.esc-status__best');
      const moves = page.locator('.esc-status__moves');
      await expect(best).toBeVisible();
      const before = (await moves.boundingBox())!;

      await solveEscapeBoard(page, 0, await escapePuzzleOnScreen(page, 0));
      await expect(page.locator('.esc-help')).toHaveText('All the bricks are out!');
      await expect(best).toBeHidden();
      await expect(best).toHaveCSS('visibility', 'hidden');
      await expect(moves).toBeVisible();
      await expect(moves).toHaveText(/^Moves \d+$/);
      const after = (await moves.boundingBox())!;
      expect(Math.abs(after.x - before.x)).toBeLessThan(1);
      expect(Math.abs(after.y - before.y)).toBeLessThan(1);
      // Best leaves the accessibility tree; Moves stays in it
      await expect(page.getByText(/^Best \d+$/)).toHaveCount(1);
      expect(await page.getByRole('region', { name: 'Puzzle status' }).ariaSnapshot()).not.toContain('Best');
      await expectOneHop(page, read, 'esc-board', hop);

      await page.getByRole('button', { name: 'Next puzzle' }).click();
      await expect(best).toBeVisible();
    });

    test(`Brick Drop Stage 1: the cheer names the goal rows, and the well runs ${hop}`, async ({ page }) => {
      const read = await watchAnimations(page);
      await page.clock.install();
      await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
      await page.goto('/#/game/drop/1');
      const sheet = page.getByRole('dialog');
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
      await sheet.getByRole('button', { name: 'Start' }).click();
      const say = page.locator('.drop-say');
      await expect(say).toContainText('Press any button to start.');
      await playDropPuzzle(page, planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]));
      await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 1 solved.');
      await expect(say).toContainText('You cleared 3 rows!');
      await expectOneHop(page, read, 'drop-well', hop);
    });
  });
}

/* ---------- The hop and the card's confetti never run together (brief section 0) ---------- */

/**
 * When the level card's confetti layer mounts, lists every hop animation still current on the page (running, or
 * waiting out its delay). Decision 3 keeps the solved hop and the burst apart: the list must be empty.
 */
async function watchCardOpen(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __open: string[] | null };
    w.__open = null;
    new MutationObserver(() => {
      if (w.__open || !document.querySelector('.bw-confetti')) return;
      w.__open = document
        .getAnimations()
        .filter((a) => (a as CSSAnimation).animationName?.startsWith('bw-hop'))
        .map((a) => `${(a as CSSAnimation).animationName} at ${Math.round(Number(a.currentTime))} ms of ${Math.round(Number(a.effect?.getComputedTiming().endTime))}`);
    }).observe(document, { subtree: true, childList: true });
  });
  return () => page.evaluate(() => (window as unknown as { __open: string[] | null }).__open);
}

for (const motion of ['no-preference', 'reduce'] as const) {
  test.describe(`the fourth solve, motion ${motion}`, () => {
    test.use({ reducedMotion: motion });
    const tag = motion === 'reduce' ? ' @phone-only' : '';

    for (const { game, cls, solve } of GAMES) {
      test(`${game}: the solved bricks hop on the fourth solve, and the hop is over before the card's confetti starts${tag}`, async ({ page }) => {
        const read = await watchAnimations(page);
        const open = await watchCardOpen(page);
        await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
        await page.goto(`/#/game/${game}/1`);
        for (let n = 0; n < 3; n++) {
          await solve(page);
          await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${n + 1} of 4. ${n + 1} solved.`);
          await page.getByRole('button', { name: 'Next puzzle' }).click();
          await expect(page.locator('.bw-play.is-solved')).toHaveCount(0);
        }
        const hopsOf = async () => (await read()).filter((a) => a.name.startsWith('bw-hop') && a.cls.split(' ').includes(cls)).length;
        const before = await hopsOf();
        await solve(page);
        await expect(levelCard(page).getByRole('heading')).toHaveText(/^You finished Level \d+$/); // a band may start past Level 1
        await expect(page.locator('.bw-confetti')).toHaveCount(1);
        expect(await open()).toEqual([]);
        expect(await hopsOf()).toBe(before + 1);
      });
    }

    test(`Brick Escape: the board hops on the fourth solve, and the hop is over before the card's confetti starts${tag}`, async ({ page }) => {
      const read = await watchAnimations(page);
      const open = await watchCardOpen(page);
      await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
      await page.goto('/#/game/escape/1');
      for (let n = 0; n < 4; n++) {
        await solveEscapeBoard(page, 0, await escapePuzzleOnScreen(page, 0));
        if (n === 3) break;
        await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${n + 1} of 4. ${n + 1} solved.`);
        await page.waitForTimeout(400);
        await page.getByRole('button', { name: 'Next puzzle' }).click();
      }
      await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 1');
      await expect(page.locator('.bw-confetti')).toHaveCount(1);
      expect(await open()).toEqual([]);
      expect((await read()).filter((a) => a.name.startsWith('bw-hop') && a.cls.split(' ').includes('esc-board'))).toHaveLength(4);
    });
  });
}

/* ---------- Brick Escape and Brick Drop hop only once solved ---------- */

test.describe('no hop while playing', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('Brick Escape: no hop on the board when the level opens or after a move, then one on the solve', async ({ page }) => {
    const read = await watchAnimations(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/escape/1');
    const puzzle = await escapePuzzleOnScreen(page, 0);
    await expect(page.locator('.esc.is-solved')).toHaveCount(0);
    await page.waitForTimeout(500);
    const { state } = await playEscapeBoard(page, 0, puzzle, { stopAfter: 1 });
    await page.waitForTimeout(500);
    expect((await read()).filter((a) => a.name.startsWith('bw-hop'))).toEqual([]);
    await expect(page.locator('.esc.is-solved')).toHaveCount(0);
    await playEscapeBoard(page, 0, puzzle, { from: state });
    await expectOneHop(page, read, 'esc-board', 'bw-hop');
    expect(escapeBoard(0, puzzle).rows).toBe(4);
  });

  test('Brick Drop: no hop on the well while bricks fall, then one on the solve', async ({ page }) => {
    const read = await watchAnimations(page);
    await page.clock.install();
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/drop/1');
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
    await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
    const plan = planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]);
    await playDropPuzzle(page, { ...plan, placements: plan.placements.slice(0, 1) });
    await page.waitForTimeout(500);
    expect((await read()).filter((a) => a.name.startsWith('bw-hop'))).toEqual([]);
    await expect(page.locator('.drop-frame.is-solved')).toHaveCount(0);
    await playDropPuzzle(page, { ...plan, placements: plan.placements.slice(1) });
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 1 solved.');
    await expectOneHop(page, read, 'drop-well', 'bw-hop');
  });
});

/* ---------- The speaker says the solved line (item 4) ---------- */

test('Brick Escape: once solved, the speaker says "All the bricks are out!"', async ({ page }) => {
  const spoken = await recordSpeech(page);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/escape/1');
  const speaker = page.getByRole('button', { name: 'Hear the help line' });
  await speaker.click();
  await expect.poll(spoken).toHaveLength(1);
  expect((await spoken())[0]).not.toBe('All the bricks are out!');
  await solveEscapeBoard(page, 0, await escapePuzzleOnScreen(page, 0));
  await expect(page.locator('.esc-help')).toHaveText('All the bricks are out!');
  await speaker.click();
  await expect.poll(async () => (await spoken()).slice(1)).toEqual(['All the bricks are out!']);
});

test('Brick Drop: once solved, the speaker says "You cleared 3 rows!"', async ({ page }) => {
  const spoken = await recordSpeech(page);
  await page.clock.install();
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.goto('/#/game/drop/1');
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
  await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
  await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
  await playDropPuzzle(page, planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]));
  await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 1 solved.');
  const before = (await spoken()).length;
  await page.getByRole('button', { name: 'Hear the help line' }).click();
  await expect.poll(async () => (await spoken()).slice(before)).toEqual(['You cleared 3 rows!']);
});
