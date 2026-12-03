/**
 * Home's speaker (critique P1 brief, item 2): "Pick a game." and the nine titles, each card ringed as it is
 * read, on the phone and the tablet. The voice is the stub in speech.ts, so nothing is spoken aloud.
 */
import { expect, test, type Page } from '@playwright/test';
import { STORAGE_KEY, hashOf, homeCard, seed } from './app';
import { advanceSpeech, speechLog, stubSpeech } from './speech';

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
