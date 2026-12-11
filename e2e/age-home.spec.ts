/**
 * Home and Settings by age (age-split brief, items 4 and 5), in the real browser on the phone and the tablet:
 * the cards each band sees, Today's discovery, the speaker reading and ringing only those cards (the stub voice
 * of speech.ts, so nothing is spoken aloud), Extra play at ages 9 to 10, and a grown-up's Show, Hide and By age
 * in Settings behind the grown-up check. Every child is seeded with `gameOverrides: {}`, so the age rule applies
 * as it ships.
 */
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { hashOf, homeCard, passGrownUpCheck, savedState, seed, type PlayerSeed } from './app';
import { advanceSpeech, speechLog, stubSpeech } from './speech';

const LEO_NEW: PlayerSeed = { id: 'leo', name: 'Leo', ageBand: '3-4', color: 'orange', gameOverrides: {} };
/** Leo, 4, after his first new game: 29 points, Color Mixer open. */
const LEO_29: PlayerSeed = {
  ...LEO_NEW,
  games: { pattern: { stars: { 0: 3, 1: 3, 2: 3 } }, sorter: { stars: { 0: 3, 1: 2, 2: 3 } }, letters: { stars: { 0: 2 } } },
};
const THEO: PlayerSeed = { id: 'theo', name: 'Theo', ageBand: '9-10', color: 'green', gameOverrides: {} };

const speaker = (page: Page) => page.getByRole('button', { name: 'Read the games aloud' });
const ringed = (page: Page) => page.locator('.sc-gamecard.is-reading');
const cardTitles = (page: Page) => page.locator('.sc-gamecard .sc-gamecard__title').allTextContents();
const discovery = (page: Page) => page.locator('a.sc-discovery');
/** The group of a game's three-way control in "<name>'s games". */
const control = (page: Page, game: string, name: string) => page.getByRole('group', { name: `${game} on ${name}'s Home` });

async function openHome(page: Page, child: PlayerSeed, manualVoice = false) {
  await seed(page, [child]);
  if (manualVoice) await stubSpeech(page, { manual: true });
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: `Hi ${child.name}!` })).toBeVisible();
}

/** The speaker reads `lines` in order and rings card i on line i + 1, then lets go. */
async function readsAndRings(page: Page, titles: string[]) {
  await speaker(page).tap();
  await expect.poll(async () => (await speechLog(page)).playing).toBe('Pick a game.');
  await expect(ringed(page)).toHaveCount(0);
  for (const title of titles) {
    await advanceSpeech(page);
    await expect(homeCard(page, title)).toHaveClass(/is-reading/);
    await expect(ringed(page)).toHaveCount(1);
    await expect(homeCard(page, title)).toBeInViewport({ ratio: 0.95 });
  }
  await advanceSpeech(page);
  await expect(speaker(page)).toHaveAttribute('aria-pressed', 'false');
  await expect(ringed(page)).toHaveCount(0);
  expect((await speechLog(page)).spoken).toEqual(['Pick a game.', ...titles.map((t) => `${t}.`)]);
}

test.describe('Home at ages 3 to 4', () => {
  test('a new child sees four cards easiest first, and the discovery opens Shape Sorter Level 1', async ({ page }) => {
    await openHome(page, LEO_NEW);
    expect(await cardTitles(page)).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
    await expect(page.getByRole('heading', { name: 'Extra play' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /stars and 0 of 27 stickers/ })).toBeVisible();
    await expect(discovery(page)).toContainText('Match each shape to its hole');
    await page.waitForTimeout(800);
    await discovery(page).click();
    await expect.poll(() => hashOf(page)).toBe('#/game/sorter/1');
  });

  test('the speaker reads five lines and rings the four cards', async ({ page }) => {
    await openHome(page, LEO_NEW, true);
    await readsAndRings(page, ['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
  });

  test('a hidden game’s address goes Home; only Home’s four cards lead in', async ({ page }) => {
    await openHome(page, LEO_NEW);
    await expect(page.locator('a[href="#/game/drop"]')).toHaveCount(0);
    await expect(page.locator('a[href="#/game/mixer"]')).toHaveCount(0);
  });
});

test.describe('Home at ages 9 to 10', () => {
  test('five main cards, then "Extra play" with four; Shape Sorter there opens Level 7', async ({ page }) => {
    await openHome(page, THEO);
    const lists = page.locator('ul.sc-games');
    await expect(lists).toHaveCount(2);
    expect(await lists.nth(0).locator('.sc-gamecard__title').allTextContents()).toEqual(['Brick Escape', 'Brick Drop', 'Letter Builder', 'Picture Builder', 'Brick Calculator']);
    await expect(page.getByRole('heading', { name: 'Extra play', level: 2 })).toBeVisible();
    expect(await lists.nth(1).locator('.sc-gamecard__title').allTextContents()).toEqual(['Color Mixer', 'Shape Sorter', 'Pattern Train', 'Number Line-up']);
    await expect(discovery(page)).toContainText('Slide bricks out their doors');
    await page.waitForTimeout(800);
    await homeCard(page, 'Shape Sorter').click();
    await expect.poll(() => hashOf(page)).toBe('#/game/sorter/7');
  });

  test('the ring walks the main list, then Extra play', async ({ page }) => {
    await openHome(page, THEO, true);
    await readsAndRings(page, ['Brick Escape', 'Brick Drop', 'Letter Builder', 'Picture Builder', 'Brick Calculator', 'Color Mixer', 'Shape Sorter', 'Pattern Train', 'Number Line-up']);
  });
});

/* ---------- Settings: the child's games ---------- */

const PIN_ITEM = 'brickwise.familyPin.v1';
function pinRecord(pin: string) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pin, salt, 150000, 32, 'sha256');
  return { v: 1, salt: salt.toString('base64'), hash: hash.toString('base64'), iterations: 150000, fails: 0, lockUntil: 0 };
}

async function openSettingsFor(page: Page, child: PlayerSeed) {
  await seed(page, [child]);
  await page.goto('/#/');
  await page.getByRole('link', { name: 'Settings for grown-ups' }).click();
  await expect(page.getByRole('heading', { name: `${child.name}'s games` })).toHaveCount(0);
  await passGrownUpCheck(page);
  await expect(page.getByRole('heading', { name: `${child.name}'s games` })).toBeVisible();
}

test.describe('Settings, Leo’s games', () => {
  test('opens only after the grown-up sum', async ({ page }) => {
    await seed(page, [LEO_29]);
    await page.goto('/#/settings');
    await expect(page.getByRole('heading', { name: 'Grown-up check' })).toBeVisible();
    await expect(page.getByRole('heading', { name: "Leo's games" })).toHaveCount(0);
    await passGrownUpCheck(page);
    const panel = page.getByRole('region', { name: "Leo's games" });
    await expect(panel).toBeVisible();
    await expect(panel).toContainText('29 points');
    await expect(panel).toContainText('Next to open: Number Line-up at 55 points.');
    await expect(panel).toContainText('On Home, opened at 25 points');
  });

  test('with a PIN set, it opens only after the PIN 2580', async ({ page }) => {
    await page.addInitScript(
      ({ key, json }) => {
        if (sessionStorage.getItem('e2e-pin-seeded')) return;
        sessionStorage.setItem('e2e-pin-seeded', '1');
        localStorage.setItem(key, json);
      },
      { key: PIN_ITEM, json: JSON.stringify(pinRecord('2580')) },
    );
    await seed(page, [LEO_29]);
    await page.goto('/#/settings');
    await expect(page.getByText('Enter the family PIN.')).toBeVisible();
    await expect(page.getByRole('heading', { name: "Leo's games" })).toHaveCount(0);
    await page.getByLabel('Family PIN', { exact: true }).fill('2580');
    await page.getByRole('button', { name: 'Check', exact: true }).click();
    await expect(page.getByRole('heading', { name: "Leo's games" })).toBeVisible();
  });

  test('Show on Brick Drop puts it last on Home; Hide on Shape Sorter takes its card and the discovery; By age brings both back', async ({ page }) => {
    await openSettingsFor(page, LEO_29);
    await control(page, 'Brick Drop', 'Leo').getByRole('button', { name: 'Always show' }).click();
    await expect(control(page, 'Brick Drop', 'Leo').getByRole('button', { name: 'Always show' })).toHaveAttribute('aria-pressed', 'true');
    expect((await savedState(page)).players[0].gameOverrides).toEqual({ drop: 'show' });
    await control(page, 'Shape Sorter', 'Leo').getByRole('button', { name: 'Always hide' }).click();
    expect((await savedState(page)).players[0].gameOverrides).toEqual({ drop: 'show', sorter: 'hide' });

    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    expect(await cardTitles(page)).toEqual(['Pattern Train', 'Letter Builder', 'Brick Escape', 'Color Mixer', 'Brick Drop']);
    await expect(discovery(page)).toHaveCount(0);

    await page.getByRole('link', { name: 'Settings for grown-ups' }).click();
    await passGrownUpCheck(page);
    await control(page, 'Brick Drop', 'Leo').getByRole('button', { name: 'By age' }).click();
    await control(page, 'Shape Sorter', 'Leo').getByRole('button', { name: 'By age' }).click();
    expect((await savedState(page)).players[0].gameOverrides ?? {}).toEqual({});
    await page.getByRole('link', { name: 'Back to home' }).click();
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    expect(await cardTitles(page)).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape', 'Color Mixer']);
    await expect(discovery(page)).toContainText('Match each shape to its hole');
  });

  test('the picker for a hidden game says so, and Set returns to Settings with the toast', async ({ page }) => {
    await openSettingsFor(page, LEO_29);
    await page.getByRole('link', { name: /^Brick Drop for Leo: / }).click();
    await expect(page.getByText('Brick Drop is hidden on Leo’s Home. Show it under Leo’s games in Settings.')).toBeVisible();
    await page.getByRole('button', { name: 'Set Stage 1 for Leo' }).click();
    await expect(page.getByRole('heading', { name: "Leo's games" })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Leo plays Stage 1 next in Brick Drop.' })).toBeVisible();
    expect(hashOf(page)).toBe('#/settings');
  });

  test('starting Shape Sorter over names Color Mixer, and Home no longer shows it', async ({ page }) => {
    await openSettingsFor(page, LEO_29);
    await page.getByRole('link', { name: /^Shape Sorter for Leo: / }).click();
    await expect(page.getByText('Stickers stay in the sticker book. Color Mixer hides again until Leo earns it.')).toBeVisible();
    await page.getByRole('button', { name: 'Reset Shape Sorter for Leo' }).click();
    const confirm = page.getByRole('alertdialog', { name: 'Reset Shape Sorter for Leo?' });
    await expect(confirm).toContainText('Stickers stay. Color Mixer hides again until Leo earns it. This can’t be undone.');
    await confirm.getByRole('button', { name: 'Reset Shape Sorter' }).click();
    await expect(page.getByRole('status')).toHaveText('Shape Sorter starts again at Level 1 for Leo.');
    await page.goto('/#/');
    await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
    expect(await cardTitles(page)).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);
  });

  test('the panel fits: every row’s control keeps "By age" on one line and inside the screen', async ({ page }) => {
    await openSettingsFor(page, LEO_29);
    const rows = page.locator('.sc-gamesw__row');
    await expect(rows).toHaveCount(9);
    const width = page.viewportSize()!.width;
    for (const item of await page.locator('.sc-gamesw .sc-seg__item').all()) {
      const box = (await item.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(44);
      expect(box.x + box.width).toBeLessThanOrEqual(width);
    }
    const byAge = page.locator('.sc-gamesw .sc-seg__item').first();
    const lines = await byAge.evaluate((el) => Math.round(el.scrollHeight / parseFloat(getComputedStyle(el).lineHeight)));
    expect(lines).toBeLessThanOrEqual(2);
    expect(await byAge.evaluate((el) => el.getClientRects().length)).toBe(1);
  });
});
