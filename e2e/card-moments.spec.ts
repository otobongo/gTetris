/**
 * The level card's confetti and completed chime (P1 brief item 3, decision 3), in the real browser on the
 * phone and the tablet: the burst runs behind the card and never takes a tap, leaves once its pieces end,
 * holds still under reduced motion, never runs on the finished state of a later visit, and the chime
 * follows Sounds. Color Mixer Level 1 stands in for every game, since the card is one shared component.
 */
import { expect, test, type Page } from '@playwright/test';
import { levelCard, seed, solveMixerPuzzle, starsUpTo, dots, recordSpeech, escapePuzzleOnScreen, solveEscapeBoard, savedRun, editSavedInAnotherTab, escapeBoard, planDropPuzzle, playDropPuzzle } from './app';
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
 * Records, by page time, when the level card and the confetti layer come and go, and every tone the app
 * asks an AudioContext for (a stand-in context: nothing is played).
 */
async function watchCard(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __card: { cardAt?: number; layerAt?: number; layerGoneAt?: number; pieces?: number }; __tones: number[] };
    w.__card = {};
    w.__tones = [];
    class FakeAudio {
      state = 'running';
      currentTime = 0;
      destination = {};
      resume() { return Promise.resolve(); }
      createGain() {
        const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
        return { gain: param, connect: (d: unknown) => d };
      }
      createOscillator() {
        let f = 0;
        return { type: 'sine', frequency: { setValueAtTime(v: number) { f = v; } }, connect: (d: unknown) => d, start() { w.__tones.push(f); }, stop() {} };
      }
    }
    Object.defineProperty(window, 'AudioContext', { configurable: true, value: FakeAudio });
    new MutationObserver(() => {
      const now = performance.now();
      const layer = document.querySelector('.bw-confetti');
      if (document.querySelector('.bw-levelcard') && w.__card.cardAt === undefined) w.__card.cardAt = now;
      if (layer && w.__card.layerAt === undefined) {
        w.__card.layerAt = now;
        w.__card.pieces = layer.children.length;
      }
      if (!layer && w.__card.layerAt !== undefined && w.__card.layerGoneAt === undefined) w.__card.layerGoneAt = now;
    }).observe(document, { subtree: true, childList: true });
  });
  return {
    times: () => page.evaluate(() => (window as unknown as { __card: { cardAt?: number; layerAt?: number; layerGoneAt?: number; pieces?: number } }).__card),
    tones: () => page.evaluate(() => (window as unknown as { __tones: number[] }).__tones.slice()),
  };
}

/** Seeds a new child (Sounds as given) and plays Color Mixer Level 1's four puzzles up to the level card. */
async function playLevelOne(page: Page, sound = false) {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  if (sound) {
    await page.addInitScript(() => {
      const key = 'brickwise:v2';
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const state = JSON.parse(raw);
      state.settings.sound = true;
      localStorage.setItem(key, JSON.stringify(state));
    });
  }
  await page.goto('/#/game/mixer/1');
  for (let n = 0; n < 4; n++) {
    await solveMixerPuzzle(page);
    if (n === 3) break;
    await expect(dots(page)).toHaveAttribute('aria-label', `Puzzle ${n + 1} of 4. ${n + 1} solved.`);
    await page.getByRole('button', { name: 'Next puzzle' }).click();
  }
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 1');
}

test.describe('full motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the burst runs behind the card: Play Level 2 stays on top and takes the tap', async ({ page }) => {
    const watch = await watchCard(page);
    await playLevelOne(page);
    const layer = page.locator('.bw-confetti');
    await expect(layer).toHaveCount(1);
    await expect(layer).toHaveAttribute('aria-hidden', 'true');
    await expect(layer.locator('.bw-confetti__piece')).toHaveCount(24);
    // the layer is the scrim's first child, the card comes after it
    expect(await page.evaluate(() => document.querySelector('.bw-levelcard-scrim')?.firstElementChild?.className)).toBe('bw-confetti');

    const play = levelCard(page).getByRole('button', { name: 'Play Level 2' });
    const box = (await play.boundingBox())!;
    const hit = await page.evaluate(
      ({ x, y }) => {
        const el = document.elementFromPoint(x, y);
        return { inButton: !!el?.closest('button')?.textContent?.includes('Play Level 2'), inLayer: !!el?.closest('.bw-confetti') };
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(hit).toEqual({ inButton: true, inLayer: false });

    // pieces fly with the one keyframe, moving only transform and opacity
    const names = await layer.locator('.bw-confetti__piece').first().evaluate((el) => el.getAnimations().map((a) => (a as CSSAnimation).animationName));
    expect(names).toEqual(['bw-confetti']);

    // gone 1.5 s after the card opened (1420 ms by design)
    await expect(layer).toHaveCount(0, { timeout: 3000 });
    const t = await watch.times();
    expect(t.layerAt! - t.cardAt!).toBeLessThan(200);
    expect(t.layerGoneAt! - t.cardAt!).toBeGreaterThanOrEqual(1300);
    expect(t.layerGoneAt! - t.cardAt!).toBeLessThan(1500 + 250);

    await play.click();
    await expect(page).toHaveURL(/#\/game\/mixer\/2$/);
  });

  test('a tap on the scrim during the burst still closes the card', async ({ page }) => {
    await watchCard(page);
    await playLevelOne(page);
    await expect(page.locator('.bw-confetti')).toHaveCount(1);
    const card = (await levelCard(page).boundingBox())!;
    await page.mouse.click(card.x + card.width / 2, Math.max(4, card.y - 40));
    await expect(levelCard(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Play Level 2' })).toBeFocused();
  });

  test('the finished state on a later visit has no burst and no chime', async ({ page }) => {
    const watch = await watchCard(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '9-10', games: { mixer: { stars: starsUpTo(9) } } }]);
    await page.addInitScript(() => {
      const raw = localStorage.getItem('brickwise:v2');
      if (!raw) return;
      const state = JSON.parse(raw);
      state.settings.sound = true;
      localStorage.setItem('brickwise:v2', JSON.stringify(state));
    });
    await page.goto('/#/game/mixer');
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
    await page.waitForTimeout(600);
    await expect(page.locator('.bw-confetti')).toHaveCount(0);
    expect((await watch.times()).layerAt).toBeUndefined();
    expect(await watch.tones()).toEqual([]);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('still pieces fade in and out with no transform animation, then leave', async ({ page }) => {
    const watch = await watchCard(page);
    await playLevelOne(page);
    const pieces = page.locator('.bw-confetti__piece');
    await expect(pieces).toHaveCount(14);
    const anims = await pieces.evaluateAll((els) =>
      els.map((el) => el.getAnimations().map((a) => ({ name: (a as CSSAnimation).animationName, props: (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k)) }))),
    );
    for (const list of anims) {
      expect(list.map((a) => a.name)).toEqual(['bw-fade-in', 'bw-fade-out']);
      for (const a of list) expect(a.props).not.toContain('transform');
    }
    for (const cls of await pieces.evaluateAll((els) => els.map((e) => e.className))) expect(cls).toContain('is-still');
    await expect(page.locator('.bw-confetti')).toHaveCount(0, { timeout: 3000 });
    const t = await watch.times();
    expect(t.layerGoneAt! - t.cardAt!).toBeGreaterThanOrEqual(1200);
  });
});

test('with Sounds off the card makes no tones while the layer still shows', async ({ page }) => {
  const watch = await watchCard(page);
  await playLevelOne(page, false);
  await expect(page.locator('.bw-confetti')).toHaveCount(1);
  await page.waitForTimeout(400);
  expect(await watch.tones()).toEqual([]);
});

test('with Sounds on the card chimes once: G5, C6, E6, then a held G6', async ({ page }) => {
  const watch = await watchCard(page);
  await playLevelOne(page, true);
  await expect(page.locator('.bw-confetti')).toHaveCount(1);
  // 1319 and 1568 belong to the chime alone among the sounds a solve makes
  await expect.poll(async () => (await watch.tones()).filter((f) => f === 1568).length).toBe(1);
  await page.waitForTimeout(400);
  const tones = await watch.tones();
  expect(tones.filter((f) => f === 1568)).toHaveLength(1);
  expect(tones.filter((f) => f === 1319)).toHaveLength(1);
  const at = tones.lastIndexOf(1568);
  expect(tones.slice(at - 3, at + 1)).toEqual([784, 1047, 1319, 1568]);
});

/* ---------- Never in the way: every control, all through the flight ---------- */

/**
 * Freezes the burst at moments through its flight and checks, at each, that:
 * - a tap at the centre of every card button and link, and at the centre of any piece drawn over one, lands on it;
 * - with the layer made tappable on purpose, a piece moved right over each control still sits behind it (the
 *   card is above the layer, so no piece can cover a button even if pointer-events were lost);
 * - a piece out on the scrim never takes a tap: the scrim gets it, so a tap there still closes the card.
 */
async function hitTestFlight(page: Page) {
  return page.evaluate(() => {
    const pieces = [...document.querySelectorAll<HTMLElement>('.bw-confetti__piece')];
    const anims = pieces.flatMap((p) => p.getAnimations());
    anims.forEach((a) => a.pause());
    const controls = [...document.querySelectorAll<HTMLElement>('.bw-levelcard button, .bw-levelcard a[href]')];
    const scrim = document.querySelector<HTMLElement>('.bw-levelcard-scrim')!;
    const card = document.querySelector<HTMLElement>('.bw-levelcard')!.getBoundingClientRect();
    const misses: string[] = [];
    let over = 0;
    let onScrim = 0;
    const centre = (r: DOMRect) => [r.left + r.width / 2, r.top + r.height / 2] as const;
    const inside = (x: number, y: number, r: DOMRect) => x > r.left && x < r.right && y > r.top && y < r.bottom;
    for (const t of [0, 80, 200, 420, 600, 800, 1000, 1150, 1400, 1550]) {
      anims.forEach((a) => (a.currentTime = t));
      for (const c of controls) {
        const r = c.getBoundingClientRect();
        const points = [centre(r)];
        for (const p of pieces) {
          const [x, y] = centre(p.getBoundingClientRect());
          if (inside(x, y, r)) {
            points.push([x, y]);
            over++;
          }
        }
        for (const [x, y] of points) {
          const hit = document.elementFromPoint(x, y);
          if (!hit || !c.contains(hit)) misses.push(`tap on ${c.textContent} at ${t} ms hit ${hit?.className}`);
        }
      }
      for (const p of pieces) {
        const [x, y] = centre(p.getBoundingClientRect());
        if (inside(x, y, card) || Number(getComputedStyle(p).opacity) === 0 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const hit = document.elementFromPoint(x, y);
        if (hit !== scrim && !(hit && hit.closest('.bw-levelcard'))) misses.push(`a piece on the scrim at ${t} ms took the tap: ${hit?.className}`);
        if (hit === scrim) onScrim++;
      }
    }
    // the layer made tappable on purpose: a piece moved over each control still sits behind it
    anims.forEach((a) => (a.currentTime = 0));
    const layer = document.querySelector<HTMLElement>('.bw-confetti')!;
    layer.style.pointerEvents = 'auto';
    pieces.forEach((p) => (p.style.pointerEvents = 'auto'));
    const probe = pieces[0];
    for (const c of controls) {
      const [cx, cy] = centre(c.getBoundingClientRect());
      probe.style.translate = '0 0';
      const [px, py] = centre(probe.getBoundingClientRect());
      probe.style.translate = `${cx - px}px ${cy - py}px`;
      const hit = document.elementFromPoint(cx, cy);
      if (!hit || !c.contains(hit)) misses.push(`a piece moved over ${c.textContent} covered it: ${hit?.className}`);
    }
    probe.style.translate = '';
    layer.style.pointerEvents = '';
    pieces.forEach((p) => (p.style.pointerEvents = ''));
    anims.forEach((a) => a.play());
    return { misses, over, onScrim, controls: controls.map((c) => c.textContent?.trim()), pieces: pieces.length };
  });
}

test.describe('never in the way, full motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('level card: Play Level 2 and Back to games take every tap all through the flight, and pieces on the scrim pass taps to it', async ({ page }) => {
    await watchCard(page);
    await playLevelOne(page);
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(24);
    const r = await hitTestFlight(page);
    expect(r.controls).toEqual(['Play Level 2', 'Back to games']);
    expect(r.misses).toEqual([]);
    expect(r.onScrim).toBeGreaterThan(0);
  });

  test('game-done card: Back to games takes every tap all through the 40-piece flight', async ({ page }) => {
    await watchCard(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '9-10', games: { mixer: { stars: starsUpTo(mixerMeta.levelCount - 1) } } }]);
    await page.goto(`/#/game/mixer/${mixerMeta.levelCount}`);
    for (let n = 0; n < 4; n++) {
      await solveMixerPuzzle(page);
      if (n === 3) break;
      await page.getByRole('button', { name: 'Next puzzle' }).click();
    }
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(40);
    const r = await hitTestFlight(page);
    expect(r.controls).toEqual(['Back to games']);
    expect(r.misses).toEqual([]);
  });

  test('pieces start hidden behind the card, rise above its top edge at the peak, and stay inside the scrim', async ({ page }) => {
    await watchCard(page);
    await playLevelOne(page);
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(24);
    const r = await page.evaluate(() => {
      const pieces = [...document.querySelectorAll<HTMLElement>('.bw-confetti__piece')];
      const card = document.querySelector('.bw-levelcard')!.getBoundingClientRect();
      const scrim = document.querySelector('.bw-levelcard-scrim')!.getBoundingClientRect();
      const out: { start: boolean; peak: boolean; inScrim: boolean; drift: number }[] = [];
      for (const p of pieces) {
        const a = p.getAnimations()[0];
        a.pause();
        const delay = Number.parseFloat(getComputedStyle(p).getPropertyValue('--d'));
        const t = Number.parseFloat(getComputedStyle(p).getPropertyValue('--t'));
        a.currentTime = 0;
        const s = p.getBoundingClientRect();
        a.currentTime = delay + 0.35 * t;
        const k = p.getBoundingClientRect();
        a.currentTime = delay + t - 1;
        const e = p.getBoundingClientRect();
        out.push({
          // behind the card: below its top edge, within the middle of its width
          start: s.top > card.top && s.left >= card.left + card.width * 0.15 && s.right <= card.right - card.width * 0.15,
          // above the card's top edge at the peak, where the child sees it
          peak: k.bottom < card.top,
          inScrim: k.top >= scrim.top && k.left >= scrim.left && k.right <= scrim.right,
          // sideways away from the card's centre line by the end
          drift: Math.sign(e.left + e.width / 2 - (s.left + s.width / 2)) * Math.sign(s.left + s.width / 2 - (card.left + card.width / 2)),
        });
        a.play();
      }
      return out;
    });
    expect(r.filter((p) => !p.start)).toEqual([]);
    expect(r.filter((p) => !p.peak)).toEqual([]);
    expect(r.filter((p) => !p.inScrim)).toEqual([]);
    expect(r.filter((p) => p.drift < 0)).toEqual([]);
  });

  test('a fast Play Level 2 mid-burst takes the burst away with the card and leaves nothing running', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text());
    });
    const watch = await watchCard(page);
    await playLevelOne(page);
    await expect(page.locator('.bw-confetti')).toHaveCount(1);
    await levelCard(page).getByRole('button', { name: 'Play Level 2' }).click();
    await expect(page).toHaveURL(/#\/game\/mixer\/2$/);
    await expect(page.locator('.bw-confetti')).toHaveCount(0);
    const gone = (await watch.times()).layerGoneAt!;
    expect(gone - (await watch.times()).cardAt!).toBeLessThan(1200);
    await page.waitForTimeout(2000);
    await expect(page.locator('.bw-confetti')).toHaveCount(0);
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 1 of 4. 0 solved.');
    expect(errors).toEqual([]);
  });
});

test('with Sounds off and Voice on: the speaker is there, yet the card makes no tones and says nothing, and the burst still shows', async ({ page }) => {
  const spoken = await recordSpeech(page);
  const watch = await watchCard(page);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6' }]);
  await page.goto('/#/game/mixer/1');
  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('brickwise:v2')!).settings);
  expect(settings).toMatchObject({ sound: false, voice: true });
  await expect(page.locator('.bw-play').getByRole('button', { name: /^Hear/ })).toBeVisible();
  for (let n = 0; n < 4; n++) {
    await solveMixerPuzzle(page);
    if (n === 3) break;
    await page.getByRole('button', { name: 'Next puzzle' }).click();
  }
  await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 1');
  const said = (await spoken()).length;
  await expect(page.locator('.bw-confetti')).toHaveCount(1);
  await page.waitForTimeout(1500);
  expect(await watch.tones()).toEqual([]);
  expect((await spoken()).length).toBe(said);
});

test('the finished state of every game on a later visit: no burst and no chime, with Sounds on', async ({ page }) => {
  const watch = await watchCard(page);
  const GAMES = { escape: escapeMeta, drop: dropMeta, letters: lettersMeta, mixer: mixerMeta, sorter: sorterMeta, numbers: numbersMeta, pattern: patternMeta, math: mathMeta, builder: builderMeta };
  await seed(page, [
    { id: 'maya', name: 'Maya', ageBand: '7-8', games: Object.fromEntries(Object.entries(GAMES).map(([id, m]) => [id, { stars: starsUpTo(m.levelCount) }])) },
  ]);
  await page.addInitScript(() => {
    const raw = localStorage.getItem('brickwise:v2');
    if (!raw) return;
    const state = JSON.parse(raw);
    state.settings.sound = true;
    localStorage.setItem('brickwise:v2', JSON.stringify(state));
  });
  for (const game of Object.keys(GAMES)) {
    await page.goto(`/#/game/${game}`);
    await expect(levelCard(page).getByRole('heading'), game).toHaveText(/^You finished every (level|stage)!$/);
    await page.waitForTimeout(300);
    await expect(page.locator('.bw-confetti'), game).toHaveCount(0);
  }
  expect((await watch.times()).layerAt).toBeUndefined();
  expect(await watch.tones()).toEqual([]);
});

/* ---------- Each game passes the right burst: 24 for a level, 40 for the game ---------- */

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

test.describe('the burst each game passes', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('Brick Escape: a level card bursts 24 pieces, the last level\'s game-done card 40', async ({ page }) => {
    await watchCard(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8', games: { escape: { stars: starsUpTo(escapeMeta.levelCount - 1) } } }]);
    const last = escapeMeta.levelCount - 1;
    await page.goto(`/#/game/escape/${last + 1}`);
    await leaveOnePuzzle(page, 'escape', last, (puzzle) => ({ puzzle, count: escapeBoard(last, puzzle).par, par: escapeBoard(last, puzzle).par, usedHint: false, outOfTime: false }));
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 4 of 4. 3 solved.');
    await solveEscapeBoard(page, last, await escapePuzzleOnScreen(page, last));
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished every level!');
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(40);
  });

  test('Brick Escape Level 1: the level card bursts 24 pieces', async ({ page }) => {
    await watchCard(page);
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await page.goto('/#/game/escape/1');
    await leaveOnePuzzle(page, 'escape', 0, (puzzle) => ({ puzzle, count: escapeBoard(0, puzzle).par, par: escapeBoard(0, puzzle).par, usedHint: false, outOfTime: false }));
    await expect(dots(page)).toHaveAttribute('aria-label', 'Puzzle 4 of 4. 3 solved.');
    await solveEscapeBoard(page, 0, await escapePuzzleOnScreen(page, 0));
    await expect(levelCard(page).getByRole('heading')).toHaveText('You finished Level 1');
    await expect(page.locator('.bw-confetti__piece')).toHaveCount(24);
  });

  for (const [stage, title, count] of [
    [1, 'You finished Stage 1', 24],
    [dropMeta.levelCount, 'You finished every stage!', 40],
  ] as const) {
    test(`Brick Drop Stage ${stage}: the card bursts ${count} pieces`, async ({ page }) => {
      await watchCard(page);
      await page.clock.install();
      await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8', games: { drop: { stars: starsUpTo(stage - 1) } } }]);
      await page.goto(`/#/game/drop/${stage}`);
      const index = stage - 1;
      await leaveOnePuzzle(page, 'drop', index, (puzzle) => {
        const t = puzzleTargets(index, puzzle);
        return { puzzle, count: t.three, three: t.three, two: t.two, score: 100, usedHint: false, outOfTime: false };
      });
      await page.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
      await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1_000);
      await expect(page.locator('.drop-say')).toContainText('Press any button to start.');
      await playDropPuzzle(page, planDropPuzzle(index, (await savedRun(page, 'drop', index)).queue[0]));
      await page.clock.runFor(800);
      await expect(levelCard(page).getByRole('heading')).toHaveText(title);
      await expect(page.locator('.bw-confetti__piece')).toHaveCount(count);
    });
  }
});
