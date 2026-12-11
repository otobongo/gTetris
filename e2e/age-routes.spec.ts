/**
 * Games by age, the route rule in a browser (age-split brief 8.1 and 8.2): the address of a game hidden
 * for the active child settles on Home in one replace, and the game's screen never mounts. A script
 * installed before the page loads records the text of every `h1` that appears, so a title drawn for a
 * single frame would still be caught. The rule itself is unit-tested in
 * src/screens/logic/routesAccess.test.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import { editSavedInAnotherTab, seed } from './app';

/** Record every distinct h1 text from the first paint on, in window.__h1s. */
async function recordHeadings(page: Page) {
  await page.addInitScript(() => {
    const seen: string[] = [];
    (window as unknown as { __h1s: string[] }).__h1s = seen;
    const note = () => {
      for (const h of Array.from(document.querySelectorAll('h1'))) {
        const text = (h.textContent ?? '').trim();
        if (text && seen[seen.length - 1] !== text) seen.push(text);
      }
    };
    new MutationObserver(note).observe(document, { childList: true, subtree: true, characterData: true });
  });
}

const headings = (page: Page) => page.evaluate(() => (window as unknown as { __h1s: string[] }).__h1s.slice());
const clearHeadings = (page: Page) => page.evaluate(() => void ((window as unknown as { __h1s: string[] }).__h1s.length = 0));

/** Leo, 4, new: the age rule as it ships (no grown-up choices). */
const LEO = { id: 'leo', name: 'Leo', ageBand: '3-4' as const, color: 'orange', gameOverrides: {} };

for (const hash of ['#/game/drop', '#/game/drop/1', '#/drop']) {
  test(`a new child of 3 to 4 opening ${hash} lands on Home, and no game title is ever drawn`, async ({ page }) => {
    await recordHeadings(page);
    await seed(page, [LEO]);

    // First load straight at the hidden game's address.
    await page.goto(`/${hash}`);
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Leo!');
    expect(await headings(page)).toEqual(['Hi Leo!']);

    // The same address from inside the app: one entry for the hash, replaced by Home, still no game drawn.
    await clearHeadings(page);
    const before = await page.evaluate(() => history.length);
    await page.evaluate((h) => (location.hash = h), hash);
    await expect(page).toHaveURL(/#\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Leo!');
    expect(await page.evaluate(() => history.length)).toBe(before + 1);
    expect((await headings(page)).filter((t) => t !== 'Hi Leo!')).toEqual([]);
  });
}

test('an open game still opens for the same child: Shape Sorter goes to Level 1', async ({ page }) => {
  await seed(page, [LEO]);
  await page.goto('/#/game/sorter');
  await expect(page).toHaveURL(/#\/game\/sorter\/1$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Level 1');
});

/* ---------- Test review (batch 1): more ways in ---------- */

test('a hidden game opened from a link with a query before the hash lands on Home, and no game is drawn', { tag: '@phone-only' }, async ({ page }) => {
  await recordHeadings(page);
  await seed(page, [LEO]);
  await page.goto('/?from=link#/game/drop/1');
  await expect(page).toHaveURL(/\?from=link#\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Leo!');
  expect(await headings(page)).toEqual(['Hi Leo!']);
});

test('every other form of a hidden game address settles on Home with no game drawn', { tag: '@phone-only' }, async ({ page }) => {
  await recordHeadings(page);
  await seed(page, [LEO]);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Leo!');
  for (const hash of ['#/game/drop/3', '#/game/drop/levels', '#/game/drop/', '#/drop/3', '#/game/DROP', '#/GAME/drop', '#/game/mixer', '#/game/math/2', '#/game/builder/levels', '#/game/numbers']) {
    await clearHeadings(page);
    await page.evaluate((h) => (location.hash = h), hash);
    await expect(page, hash).toHaveURL(/#\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Leo!');
    expect((await headings(page)).filter((t) => t !== 'Hi Leo!'), hash).toEqual([]);
  }
});

test('Back and Forward never return to a hidden game address', { tag: '@phone-only' }, async ({ page }) => {
  await recordHeadings(page);
  await seed(page, [LEO]);
  await page.goto('/#/stickers');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sticker book');
  await page.evaluate(() => (location.hash = '#/game/drop'));
  await expect(page).toHaveURL(/#\/$/);
  await page.goBack();
  await expect(page).toHaveURL(/#\/stickers$/);
  await page.goForward();
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Leo!');
  expect((await headings(page)).filter((t) => t !== 'Hi Leo!' && t !== 'Sticker book')).toEqual([]);
});

test('a game hidden from another tab is left at the next screen change: its address then goes Home', { tag: '@phone-only' }, async ({ page }) => {
  await recordHeadings(page);
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '7-8', color: 'blue' }]);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Maya!');
  await editSavedInAnotherTab(page, (state) => {
    state.players[0].gameOverrides = { escape: 'hide' };
  });
  await clearHeadings(page);
  await page.evaluate(() => (location.hash = '#/game/escape'));
  await expect(page).toHaveURL(/#\/$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hi Maya!');
  expect((await headings(page)).filter((t) => t !== 'Hi Maya!')).toEqual([]);
  // The old Brick Escape path too.
  await page.evaluate(() => (location.hash = '#/slide/2'));
  await expect(page).toHaveURL(/#\/$/);
});

for (const [who, extra, level] of [
  ['a star in Brick Drop', { games: { drop: { stars: { 0: 1 } } } }, 2],
  ['Brick Drop set to Show', { gameOverrides: { drop: 'show' as const } }, 1],
] as const) {
  test(`a child of 3 to 4 with ${who} opens it from its address`, { tag: '@phone-only' }, async ({ page }) => {
    await seed(page, [{ ...LEO, ...extra }]);
    await page.goto('/#/game/drop');
    await expect(page).toHaveURL(new RegExp(`#/game/drop/${level}$`));
  });
}
