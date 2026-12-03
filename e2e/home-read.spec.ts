/**
 * Home's speaker (critique P1 brief, item 2): "Pick a game." and the nine titles, each card ringed as it is
 * read, on the phone and the tablet. The voice is the stub in speech.ts, so nothing is spoken aloud.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEY, editSavedInAnotherTab, hashOf, homeCard, seed } from './app';
import { advanceSpeech, failSpeech, speechLog, stubSpeech } from './speech';

const TEN_LINES = [
  'Pick a game.',
  'Brick Escape.',
  'Brick Drop.',
  'Letter Builder.',
  'Color Mixer.',
  'Shape Sorter.',
  'Pattern Train.',
  'Number Line-up.',
  'Picture Builder.',
  'Brick Calculator.',
];
const TITLES = TEN_LINES.slice(1).map((l) => l.slice(0, -1));

const speaker = (page: Page) => page.getByRole('button', { name: 'Read the games aloud' });
const ringed = (page: Page) => page.locator('.sc-gamecard.is-reading');

/** Home with the manual voice: each line plays until the test calls advanceSpeech, so no check races a timer. */
async function openHome(page: Page) {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await stubSpeech(page, { manual: true });
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Hi Maya!' })).toBeVisible();
}

test('the speaker reads the ten lines and rings each card in order, then lets go', async ({ page }) => {
  await openHome(page);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await speaker(page).tap();
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'true');
  // "Pick a game." lights nothing.
  await expect.poll(async () => (await speechLog(page)).playing).toBe('Pick a game.');
  await expect(ringed(page)).toHaveCount(0);
  // Then the cards, one at a time.
  for (const title of TITLES) {
    await advanceSpeech(page);
    await expect(homeCard(page, title)).toHaveClass(/is-reading/);
    await expect(ringed(page)).toHaveCount(1);
    // The list scrolls the lit card into view (phone), and focus never moves to it.
    await expect(homeCard(page, title)).toBeInViewport({ ratio: 0.95 });
    expect(await page.evaluate(() => document.activeElement?.classList.contains('sc-gamecard'))).toBe(false);
  }
  // The last title ends: the ring clears a beat later and the speaker lets go.
  await advanceSpeech(page);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
  expect((await speechLog(page)).spoken).toEqual(TEN_LINES);
});

test('the lit card does not move or resize', async ({ page }) => {
  await openHome(page);
  const card = homeCard(page, 'Brick Escape');
  const before = await card.boundingBox();
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(card).toHaveClass(/is-reading/);
  const after = await card.boundingBox();
  expect(after).toEqual(before);
});

test('a second tap on the speaker stops the reading and cancels the voice', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  const cancels = (await speechLog(page)).cancels;
  await speaker(page).tap();
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
  expect((await speechLog(page)).cancels).toBeGreaterThan(cancels);
  await page.waitForTimeout(700);
  expect((await speechLog(page)).playing).toBeNull();
  await expect(ringed(page)).toHaveCount(0);
});

test('a tap on a card mid-read opens that game and cancels the voice', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  await homeCard(page, 'Brick Drop').tap();
  await expect(page).toHaveURL(/#\/game\/drop/);
  await page.waitForTimeout(700);
  const log = await speechLog(page);
  expect(log.playing).toBeNull();
  expect(log.spoken).toEqual(TEN_LINES);
});

test('Escape stops it', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  await page.keyboard.press('Escape');
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
  await page.waitForTimeout(700);
  expect((await speechLog(page)).playing).toBeNull();
  expect(hashOf(page)).toBe('#/');
});

test('a tap on the gear stops it too', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  await page.getByRole('link', { name: 'Settings for grown-ups' }).tap();
  await expect(page).toHaveURL(/#\/settings/);
  await page.waitForTimeout(700);
  expect((await speechLog(page)).playing).toBeNull();
});

test('a tap on the list, away from any card, stops it', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  await page.getByRole('heading', { name: 'Games' }).tap();
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
});

test('the page going hidden stops it', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
});

test('with no voice that starts, the read-out ends quietly after two seconds', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.addInitScript(() => {
    const voice = { speak: () => {}, cancel: () => {}, getVoices: () => [], addEventListener: () => {} };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => voice });
  });
  await page.goto('/#/');
  await speaker(page).tap();
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'true');
  await expect(ringed(page)).toHaveCount(0);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false', { timeout: 4000 });
});

test('with Voice off there is no speaker, and the gear keeps the right edge', async ({ page }) => {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
  await page.addInitScript((key) => {
    const state = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (!state || state.settings.voice === false) return;
    state.settings.voice = false;
    localStorage.setItem(key, JSON.stringify(state));
  }, STORAGE_KEY);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Hi Maya!' })).toBeVisible();
  await expect(speaker(page)).toHaveCount(0);
  const gear = await page.getByRole('link', { name: 'Settings for grown-ups' }).boundingBox();
  const width = page.viewportSize()!.width;
  expect(width - (gear!.x + gear!.width)).toBeLessThan(40);
});

test('the speaker sits after the greeting and before the gear, in the header row', async ({ page }, info) => {
  await openHome(page);
  const hello = (await page.getByRole('heading', { name: 'Hi Maya!' }).boundingBox())!;
  const spk = (await speaker(page).boundingBox())!;
  const gear = (await page.getByRole('link', { name: 'Settings for grown-ups' }).boundingBox())!;
  expect(spk.width).toBeCloseTo(gear.width, 0);
  expect(spk.x).toBeGreaterThanOrEqual(hello.x + hello.width - 1);
  expect(gear.x).toBeGreaterThanOrEqual(spk.x + spk.width);
  // The same row: their middles line up with the greeting's block.
  expect(Math.abs(spk.y + spk.height / 2 - (gear.y + gear.height / 2))).toBeLessThan(2);
  if (info.project.name === 'tablet') {
    // On the tablet there is room, so the speaker follows the greeting and the gear holds the right edge.
    expect(spk.x - (hello.x + hello.width)).toBeLessThan(260);
    expect(gear.x).toBeGreaterThan(spk.x + spk.width + 20);
  }
});

/* ---------- Batch B test review: paths the journeys above leave out ---------- */

test('Voice turned off in another tab while reading: the speaker goes, the ring clears and the voice stops', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Drop')).toHaveClass(/is-reading/);
  const cancels = (await speechLog(page)).cancels;
  await editSavedInAnotherTab(page, (s) => {
    (s as unknown as { settings: { voice: boolean } }).settings.voice = false;
  });
  await expect(speaker(page)).toHaveCount(0);
  await expect(ringed(page)).toHaveCount(0);
  await expect.poll(async () => (await speechLog(page)).cancels).toBeGreaterThan(cancels);
  expect((await speechLog(page)).playing).toBeNull();
  await page.waitForTimeout(500);
  await expect(ringed(page)).toHaveCount(0);
});

test('leaving Home without a tap (the address changes) stops the voice, and Home comes back unpressed', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  const cancels = (await speechLog(page)).cancels;
  await page.evaluate(() => {
    window.location.hash = '#/stickers';
  });
  await expect(page).toHaveURL(/#\/stickers$/);
  await expect.poll(async () => (await speechLog(page)).cancels).toBeGreaterThan(cancels);
  expect((await speechLog(page)).playing).toBeNull();
  await page.evaluate(() => {
    window.location.hash = '#/';
  });
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
});

test('a voice that fails part of the way through clears the ring at once and lets the speaker go', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await advanceSpeech(page);
  await advanceSpeech(page);
  await expect(homeCard(page, 'Letter Builder')).toHaveClass(/is-reading/);
  await failSpeech(page);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
  // The next line the voice gets to lights nothing.
  await advanceSpeech(page);
  await expect(ringed(page)).toHaveCount(0);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
});

test('the lit card wears the yellow 4 px ring with its raise kept, and the others do not', async ({ page }) => {
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  const shadow = (title: string) => homeCard(page, title).evaluate((el) => getComputedStyle(el).boxShadow);
  const lit = await shadow('Brick Escape');
  expect(lit).toContain('rgb(255, 194, 26) 0px 0px 0px 4px');
  expect(lit.split('rgb').length - 1).toBe(2);
  expect(await shadow('Brick Drop')).not.toContain('rgb(255, 194, 26)');
});

/** Record each scrollIntoView a game card asks for, with its options. */
async function recordCardScrolls(page: Page) {
  await page.addInitScript(() => {
    const calls: { title: string | null; arg: unknown }[] = [];
    (window as unknown as { __cardScrolls: typeof calls }).__cardScrolls = calls;
    const original = Element.prototype.scrollIntoView;
    Element.prototype.scrollIntoView = function (this: Element, arg?: boolean | ScrollIntoViewOptions) {
      if (this.classList.contains('sc-gamecard')) calls.push({ title: this.querySelector('.sc-gamecard__title')?.textContent ?? null, arg });
      return original.call(this, arg);
    };
  });
}
const cardScrolls = (page: Page) => page.evaluate(() => (window as unknown as { __cardScrolls: { title: string | null; arg: unknown }[] }).__cardScrolls);

test('each lit card scrolls in with block nearest, instantly under reduced motion, and the intro scrolls nothing', async ({ page }) => {
  await recordCardScrolls(page);
  await openHome(page);
  await speaker(page).tap();
  await expect.poll(async () => (await speechLog(page)).playing).toBe('Pick a game.');
  expect(await cardScrolls(page)).toEqual([]);
  await advanceSpeech(page);
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Drop')).toHaveClass(/is-reading/);
  expect(await cardScrolls(page)).toEqual([
    { title: 'Brick Escape', arg: { block: 'nearest', behavior: 'auto' } },
    { title: 'Brick Drop', arg: { block: 'nearest', behavior: 'auto' } },
  ]);
});

test('without reduced motion the lit card scrolls in smoothly', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await recordCardScrolls(page);
  await openHome(page);
  await speaker(page).tap();
  await advanceSpeech(page);
  await expect(homeCard(page, 'Brick Escape')).toHaveClass(/is-reading/);
  expect(await cardScrolls(page)).toEqual([{ title: 'Brick Escape', arg: { block: 'nearest', behavior: 'smooth' } }]);
});

test.describe('the automation guard', () => {
  /** Keep the real voice in place (so the guard sees it) but record its calls instead of speaking. */
  async function recordRealVoice(page: Page) {
    await page.addInitScript(() => {
      const calls: string[] = [];
      (window as unknown as { __realVoice: string[] }).__realVoice = calls;
      SpeechSynthesis.prototype.speak = function (u: SpeechSynthesisUtterance) {
        calls.push(`speak:${u.text}`);
      };
      SpeechSynthesis.prototype.cancel = function () {
        calls.push('cancel');
      };
    });
  }
  const realVoice = (page: Page) => page.evaluate(() => (window as unknown as { __realVoice: string[] }).__realVoice);
  const guardApplies = (page: Page) =>
    page.evaluate(() => navigator.webdriver === true && typeof SpeechSynthesis !== 'undefined' && window.speechSynthesis instanceof SpeechSynthesis);

  test('Home’s speaker says nothing through the real voice when automation drives the browser', async ({ page }) => {
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8' }]);
    await recordRealVoice(page);
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: 'Hi Maya!' })).toBeVisible();
    expect(await guardApplies(page)).toBe(true);
    await speaker(page).tap();
    await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
    await page.waitForTimeout(300);
    expect(await realVoice(page)).toEqual([]);
    await expect(ringed(page)).toHaveCount(0);
  });

  test('Break’s Read it aloud, which uses say(), says nothing through the real voice either', async ({ page }) => {
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8', dailyLimit: 20, minutesToday: 20 }]);
    await recordRealVoice(page);
    await page.goto('/#/');
    await expect(page).toHaveURL(/#\/break$/);
    expect(await guardApplies(page)).toBe(true);
    await page.getByRole('button', { name: 'Read it aloud' }).tap();
    await page.waitForTimeout(300);
    expect(await realVoice(page)).toEqual([]);
  });
});

test('with the speaker in the row, the sticker line breaks after the stars and keeps "0/40 stickers" together', async ({ page }, info) => {
  await openHome(page);
  await expect(speaker(page)).toBeVisible();
  // The line top of the first character, of the sticker count's last digit (just before "/") and of the last character.
  const tops = await page.locator('.sc-stats > span:not(.sc-star)').evaluate((span) => {
    const chars: { ch: string; top: number }[] = [];
    const walker = document.createTreeWalker(span, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const text = node.textContent ?? '';
      for (let i = 0; i < text.length; i++) {
        const r = document.createRange();
        r.setStart(node, i);
        r.setEnd(node, i + 1);
        chars.push({ ch: text[i], top: Math.round(r.getBoundingClientRect().top) });
      }
    }
    const slash = chars.findIndex((c) => c.ch === '/');
    return { text: chars.map((c) => c.ch).join(''), first: chars[0].top, count: chars[slash - 1].top, last: chars[chars.length - 1].top };
  });
  expect(tops.text).toBe('0 stars · 0/40 stickers');
  expect(tops.count).toBe(tops.last);
  if (info.project.name === 'phone') expect(tops.first).toBeLessThan(tops.count);
  else expect(tops.first).toBe(tops.last);
});
