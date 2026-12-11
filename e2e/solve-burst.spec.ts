/**
 * The small brick burst on every puzzle solve (owner, 2026-12-11), in the real browser on the phone and the
 * tablet, for all nine games: one burst per solve from the game's own board, behind every control (taps reach
 * the controls while the pieces fly, and every control paints above the pieces), never on the level's fourth
 * solve (the level card's bigger burst follows alone), gone at once on a fast Next, still pieces under reduced
 * motion, and never on a later visit.
 */
import { expect, test, type Page } from '@playwright/test';
import {
  builderPicture,
  buildPicture,
  dots,
  editSavedInAnotherTab,
  escapeBoard,
  escapePuzzleOnScreen,
  levelCard,
  planDropPuzzle,
  playDropPuzzle,
  savedRun,
  seed,
  solveEscapeBoard,
  solveLettersPuzzle,
  solveMathPuzzle,
  solveMixerPuzzle,
  solveNumbersPuzzle,
  solvePatternPuzzle,
  sortShapes,
  starsUpTo,
} from './app';
import { meta as builderMeta } from '../src/games/builder/meta';
import { meta as dropMeta } from '../src/games/drop/meta';
import { puzzleTargets } from '../src/games/drop/puzzles';
import { meta as lettersMeta } from '../src/games/letters/meta';
import { meta as mathMeta } from '../src/games/math/meta';
import { meta as mixerMeta } from '../src/games/mixer/meta';
import { meta as numbersMeta } from '../src/games/numbers/meta';
import { meta as patternMeta } from '../src/games/pattern/meta';
import { meta as escapeMeta } from '../src/games/slide/meta';
import { meta as sorterMeta } from '../src/games/sorter/meta';

/**
 * Counts every solve-burst layer the page adds (a burst is one layer), and notes any time a solve burst and the
 * level card's burst are on the page together.
 */
async function watchBursts(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __bursts: number; __overlap: boolean; __burstAt: number };
    w.__bursts = 0;
    w.__burstAt = 0;
    w.__overlap = false;
    const seen = new WeakSet<Element>();
    new MutationObserver(() => {
      for (const layer of document.querySelectorAll('.bw-solveburst')) {
        if (seen.has(layer)) continue;
        seen.add(layer);
        w.__bursts += 1;
        w.__burstAt = Date.now();
      }
      if (document.querySelector('.bw-solveburst') && document.querySelector('.bw-confetti')) w.__overlap = true;
    }).observe(document, { subtree: true, childList: true });
  });
  return {
    count: () => page.evaluate(() => (window as unknown as { __bursts: number }).__bursts),
    overlap: () => page.evaluate(() => (window as unknown as { __overlap: boolean }).__overlap),
    /** Page time since the last burst appeared (the page clock, so a test that drives the clock reads its time). */
    since: () => page.evaluate(() => Date.now() - (window as unknown as { __burstAt: number }).__burstAt),
  };
}

const layer = (page: Page) => page.locator('.bw-solveburst');

/**
 * While the pieces fly: the layer is the frame's first child, and every control on screen takes its own tap and
 * paints above the pieces. The paint check lays a tappable sheet inside the layer: a control that painted under
 * the layer would hand its tap to the sheet. The sheet must take taps somewhere (the open ground), or the check
 * would prove nothing.
 */
async function expectControlsClear(page: Page) {
  const report = await page.evaluate(() => {
    const frame = document.querySelector<HTMLElement>('.bw-screen__frame')!;
    const burst = document.querySelector<HTMLElement>('.bw-solveburst');
    if (!burst) return { error: 'no burst' };
    const sel = 'button, a[href], [role="button"], [tabindex="0"], input, select, textarea';
    const controls = [...frame.querySelectorAll<HTMLElement>(sel)].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]') && r.bottom > 0 && r.top < innerHeight;
    });
    const name = (el: HTMLElement) => el.getAttribute('aria-label') ?? el.textContent?.trim() ?? el.className;
    const points = (r: DOMRect) => [[0.5, 0.5], [0.15, 0.15], [0.85, 0.15], [0.15, 0.85], [0.85, 0.85]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy]);
    const missed: string[] = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || !el.contains(hit)) missed.push(name(el));
    }
    const sheet = document.createElement('div');
    sheet.style.cssText = 'position:absolute;inset:0;pointer-events:auto';
    burst.appendChild(sheet);
    const under: string[] = [];
    for (const el of controls) if (points(el.getBoundingClientRect()).some(([x, y]) => document.elementFromPoint(x, y) === sheet)) under.push(name(el));
    let ground = 0;
    const fr = frame.getBoundingClientRect();
    for (let x = fr.left + 4; x < fr.right; x += 24) for (let y = 4; y < innerHeight; y += 24) if (document.elementFromPoint(x, y) === sheet) ground++;
    sheet.remove();
    return {
      first: frame.firstElementChild === burst,
      hidden: burst.getAttribute('aria-hidden'),
      pointer: getComputedStyle(burst).pointerEvents,
      pieces: burst.children.length,
      controls: controls.length,
      missed,
      under,
      ground,
    };
  });
  expect(report).toMatchObject({ first: true, hidden: 'true', pointer: 'none', pieces: 12, missed: [], under: [] });
  expect(report.controls).toBeGreaterThan(0);
  expect(report.ground).toBeGreaterThan(0);
}

/** With the hop finished: the burst starts at the board's top edge (12 px below it, hidden) and its centre line. */
async function expectFromBoard(page: Page, board: string) {
  const at = await page.evaluate((sel) => {
    const frame = document.querySelector<HTMLElement>('.bw-screen__frame')!;
    const b = document.querySelector<HTMLElement>(sel)!;
    // the hop moves the board for 320 ms; finish it so the board is at rest
    for (const a of b.getAnimations()) a.finish();
    const burst = document.querySelector<HTMLElement>('.bw-solveburst')!;
    const fr = frame.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    const k = frame.offsetWidth / fr.width;
    const piece = burst.children[0] as HTMLElement;
    return {
      top: (br.top - fr.top) * k,
      centre: (br.left - fr.left + br.width / 2) * k,
      burstTop: parseFloat(piece.style.getPropertyValue('--top')) - 12,
      burstCentre: parseFloat(burst.style.getPropertyValue('--cx')),
    };
  }, board);
  expect(Math.abs(at.burstTop - at.top), JSON.stringify(at)).toBeLessThan(1.5);
  expect(Math.abs(at.burstCentre - at.centre), JSON.stringify(at)).toBeLessThan(1.5);
}

/** The pieces in flight run the burst keyframes (or, still, only the fades). */
const animationsOf = (page: Page) =>
  layer(page)
    .locator('.bw-confetti__piece')
    .first()
    .evaluate((el) => el.getAnimations().map((a) => (a as CSSAnimation).animationName));

interface Game {
  game: string;
  board: string;
  solve: (page: Page) => Promise<void>;
}

const KIT_AND_LETTERS: Game[] = [
  { game: 'mixer', board: '.mix-bowl', solve: solveMixerPuzzle },
  { game: 'sorter', board: '.sort-holes__grid', solve: (page) => sortShapes(page, 'tap') },
  { game: 'pattern', board: '.pat-rail-wrap', solve: solvePatternPuzzle },
  { game: 'numbers', board: '.num-well__towers', solve: async (page) => void (await solveNumbersPuzzle(page)) },
  { game: 'builder', board: '.pb-board', solve: async (page) => buildPicture(page, await builderPicture(page), 'tap') },
  { game: 'math', board: '.calc-frames', solve: (page) => solveMathPuzzle(page) },
  { game: 'letters', board: '.lb-top', solve: solveLettersPuzzle },
];

const solveEscape = async (page: Page) => void (await solveEscapeBoard(page, 0, await escapePuzzleOnScreen(page, 0)));

test.describe('full motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  for (const { game, board, solve } of KIT_AND_LETTERS) {
    test(`${game}: one burst per solve from the board, behind every control, gone on a fast Next, and none on the fourth solve`, async ({ page }) => {
      const watch = await watchBursts(page);
      await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
      await page.goto(`/#/game/${game}/1`);
      await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 0 solved.');
      for (let n = 0; n < 3; n++) {
        await solve(page);
        await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${n + 1} of 4. ${n + 1} solved.`);
        await expect(layer(page)).toHaveCount(1);
        expect(await watch.count()).toBe(n + 1);
        await page.waitForTimeout(150);
        expect(await animationsOf(page)).toEqual(['bw-confetti']);
        await expectControlsClear(page);
        if (n === 0) await expectFromBoard(page, board);
        // a fast Next, while the pieces still fly
        await page.getByRole('button', { name: 'Next puzzle' }).click();
        await expect(layer(page)).toHaveCount(0);
      }
      await page.waitForTimeout(1000);
      expect(await watch.count()).toBe(3);
      await solve(page);
      await expect(levelCard(page).getByRole('heading')).toHaveText(/^You finished Level \d+$/);
      await expect(page.locator('.bw-confetti')).toHaveCount(1);
      await page.waitForTimeout(1000);
      expect(await watch.count()).toBe(3);
      expect(await watch.overlap()).toBe(false);
    });
  }

  test('escape: the solve bursts once from the board behind every control, and a fast Next takes it away', async ({ page }) => {
    const watch = await watchBursts(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/escape/1');
    await solveEscape(page);
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 1 solved.');
    await expect(layer(page)).toHaveCount(1);
    expect(await watch.since()).toBeLessThan(700);
    expect(await animationsOf(page)).toEqual(['bw-confetti']);
    await expectControlsClear(page);
    await expectFromBoard(page, '.esc-board');
    await page.getByRole('button', { name: 'Next puzzle' }).click();
    await expect(layer(page)).toHaveCount(0);
    await page.waitForTimeout(1000);
    await expect(layer(page)).toHaveCount(0);
    expect(await watch.count()).toBe(1);
    // the second solve bursts once more
    await solveEscape(page);
    await expect(layer(page)).toHaveCount(1);
    await page.waitForTimeout(1100);
    await expect(layer(page)).toHaveCount(0);
    expect(await watch.count()).toBe(2);
  });

  test('drop: the solve bursts once from the well behind every control, and a fast Next takes it away', async ({ page }) => {
    const watch = await watchBursts(page);
    await page.clock.install();
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/drop/1');
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
    await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
    await playDropPuzzle(page, planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]));
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 1 solved.');
    await expect(layer(page)).toHaveCount(1);
    await page.waitForTimeout(150);
    expect(await animationsOf(page)).toEqual(['bw-confetti']);
    await expectControlsClear(page);
    await expectFromBoard(page, '.drop-well');
    await page.getByRole('button', { name: 'Next puzzle' }).click();
    await expect(layer(page)).toHaveCount(0);
    await page.clock.runFor(2000);
    await expect(layer(page)).toHaveCount(0);
    expect(await watch.count()).toBe(1);
  });

  test('drop: a burst left alone leaves 900 ms after the solve', async ({ page }) => {
    const watch = await watchBursts(page);
    await page.clock.install();
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/drop/1');
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
    await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
    await playDropPuzzle(page, planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]));
    await expect(layer(page)).toHaveCount(1);
    // the clock moved on after the solve, inside the last brick's 400 ms: run it to just before 900 ms, then past
    const left = 900 - (await watch.since());
    expect(left).toBeGreaterThan(400);
    await page.clock.runFor(left - 20);
    await expect(layer(page)).toHaveCount(1);
    await page.clock.runFor(40);
    await expect(layer(page)).toHaveCount(0);
    expect(await watch.count()).toBe(1);
  });
});

/* ---------- The level's fourth solve: the card's burst alone ---------- */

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

test.describe('the fourth solve', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('escape: no small burst; the level card bursts alone', async ({ page }) => {
    const watch = await watchBursts(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/escape/1');
    await leaveOnePuzzle(page, 'escape', 0, (puzzle) => ({ puzzle, count: escapeBoard(0, puzzle).par, par: escapeBoard(0, puzzle).par, usedHint: false, outOfTime: false }));
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 4 of 4. 3 solved.');
    await solveEscape(page);
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 1');
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(24);
    await page.waitForTimeout(1000);
    expect(await watch.count()).toBe(0);
  });

  test('drop: no small burst; the stage card bursts alone', async ({ page }) => {
    const watch = await watchBursts(page);
    await page.clock.install();
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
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
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Stage 1');
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(24);
    await page.clock.runFor(2000);
    expect(await watch.count()).toBe(0);
  });
});

/* ---------- Reduced motion, and a reload of a solved puzzle ---------- */

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const { game, solve } of [...KIT_AND_LETTERS, { game: 'escape', board: '.esc-board', solve: solveEscape }]) {
    test(`${game}: the solve shows 8 still pieces that only fade, behind every control; a reload of the level never bursts @phone-only`, async ({ page }) => {
      const watch = await watchBursts(page);
      await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
      await page.goto(`/#/game/${game}/1`);
      await solve(page);
      await expect(layer(page)).toHaveCount(1);
      await expect(layer(page).locator('.bw-confetti__piece.is-still')).toHaveCount(8);
      expect(await animationsOf(page)).toEqual(['bw-fade-in', 'bw-fade-out']);
      const sheet = await page.evaluate(() => {
        const burst = document.querySelector<HTMLElement>('.bw-solveburst')!;
        const s = document.createElement('div');
        s.style.cssText = 'position:absolute;inset:0;pointer-events:auto';
        burst.appendChild(s);
        const under = [...document.querySelectorAll<HTMLElement>('.bw-screen__frame button:not([inert] *)')]
          .filter((el) => el.getBoundingClientRect().width > 0 && getComputedStyle(el).visibility !== 'hidden')
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === s;
          })
          .map((el) => el.getAttribute('aria-label') ?? el.textContent);
        s.remove();
        return under;
      });
      expect(sheet).toEqual([]);
      await page.waitForTimeout(1000);
      await expect(layer(page)).toHaveCount(0);
      expect(await watch.count()).toBe(1);
      // a later visit: the level opens again at its next puzzle, with no burst
      await page.reload();
      await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 2 of 4. 1 solved.');
      await page.waitForTimeout(1000);
      expect(await watch.count()).toBe(0);
    });
  }

  test('drop: the solve shows 8 still pieces @phone-only', async ({ page }) => {
    await page.clock.install();
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/drop/1');
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
    await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
    await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
    await playDropPuzzle(page, planDropPuzzle(0, (await savedRun(page, 'drop', 0)).queue[0]));
    await expect(layer(page).locator('.bw-confetti__piece.is-still')).toHaveCount(8);
    expect(await animationsOf(page)).toEqual(['bw-fade-in', 'bw-fade-out']);
    await page.clock.runFor(820);
    await expect(layer(page)).toHaveCount(0);
  });
});

/* ---------- The finished state of every game on a later visit ---------- */

test('the finished state of every game on a later visit: no solve burst', async ({ page }) => {
  const watch = await watchBursts(page);
  const GAMES = { escape: escapeMeta, drop: dropMeta, letters: lettersMeta, mixer: mixerMeta, sorter: sorterMeta, numbers: numbersMeta, pattern: patternMeta, math: mathMeta, builder: builderMeta };
  await seed(page, [
    { id: 'maya', name: 'Maya', ageBand: '7-8', games: Object.fromEntries(Object.entries(GAMES).map(([id, m]) => [id, { stars: starsUpTo(m.levelCount) }])) },
  ]);
  for (const game of Object.keys(GAMES)) {
    await page.goto(`/#/game/${game}`);
    await expect(levelCard(page).getByRole('heading'), game).toHaveText(/^You finished every (level|stage)!$/);
    await page.waitForTimeout(300);
    await expect(layer(page), game).toHaveCount(0);
    expect(await watch.count(), game).toBe(0);
  }
});
