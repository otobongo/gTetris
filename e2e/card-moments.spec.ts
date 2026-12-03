/**
 * The level card's confetti and completed chime (P1 brief item 3, decision 3), in the real browser on the
 * phone and the tablet: the burst runs behind the card and never takes a tap, leaves once its pieces end,
 * holds still under reduced motion, never runs on the finished state of a later visit, and the chime
 * follows Sounds. Color Mixer Level 1 stands in for every game, since the card is one shared component.
 */
import { expect, test, type Page } from '@playwright/test';
import { levelCard, seed, solveMixerPuzzle, starsUpTo, dots } from './app';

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
