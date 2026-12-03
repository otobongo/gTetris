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
  escapePuzzleOnScreen,
  planDropPuzzle,
  playDropPuzzle,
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
