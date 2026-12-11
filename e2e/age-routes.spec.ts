/**
 * Games by age, the route rule in a browser (age-split brief 8.1 and 8.2): the address of a game hidden
 * for the active child settles on Home in one replace, and the game's screen never mounts. A script
 * installed before the page loads records the text of every `h1` that appears, so a title drawn for a
 * single frame would still be caught. The rule itself is unit-tested in
 * src/screens/logic/routesAccess.test.ts.
 */
import { expect, test, type Page } from '@playwright/test';
import { seed } from './app';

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
