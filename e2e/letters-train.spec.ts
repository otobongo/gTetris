/**
 * Letter Builder's train levels (critique P1 item 11, with its parts of items 3 and 4), on the phone and the
 * tablet: the run's name sits in a pill under the top bar, and the card under it shows what goes next. Practice
 * shows "Next" and the letter; older runs show the last placed letters and a "?" that a slip or a hint reveals.
 * A hidden status line says the same for VoiceOver. The train keeps its place. Once solved, the speaker says the
 * solved line, and the answer row hops once (a fade under Reduce Motion).
 */
import { expect, test, type Page } from '@playwright/test';
import { lettersAnswer, recordSpeech, seed, starsUpTo, type Band } from './app';

const help = (page: Page) => page.locator('.lb-help');
const pill = (page: Page) => page.locator('.lb-runpill');
const card = (page: Page) => page.locator('.lb-traincard');
const status = (page: Page) => card(page).locator('.lb-sr[role="status"]');
const tray = (page: Page) => page.locator('.lb-tray');

/** The letters drawn on the card's row, "?" for the hidden place. */
const cardRow = (page: Page) =>
  card(page)
    .locator('.lb-traincard__row > *')
    .evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));

async function open(page: Page, level: number, band: Band) {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: band, games: { letters: { stars: starsUpTo(level - 1) } } }]);
  await page.goto(`/#/game/letters/${level}`);
  await expect(page).toHaveURL(new RegExp(`#/game/letters/${level}$`));
  await expect(tray(page).getByRole('button').first()).toBeVisible();
}

/** The answer row's top edge in the frame's own px (the tablet zoom taken out). */
async function trainTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const frame = document.querySelector('.lb-screen') as HTMLElement;
    const z = frame.getBoundingClientRect().width / frame.offsetWidth;
    return (document.querySelector('.lb-slots')!.getBoundingClientRect().top - frame.getBoundingClientRect().top) / z;
  });
}

test('Level 2 at ages 5 to 6: the pill names the run, and the card shows "A B ?" after two right taps', async ({ page }) => {
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  await expect(pill(page)).toHaveText(`${answer[0]} to ${answer[answer.length - 1]}`);
  // The old label card is gone on train levels; the card is not a button.
  await expect(page.locator('.lb-picture--label')).toHaveCount(0);
  expect(await card(page).evaluate((el) => el.tagName)).toBe('DIV');

  expect(await cardRow(page)).toEqual(['?']);
  await expect(status(page)).toHaveText('Next letter: unknown');
  await page.keyboard.press(answer[0]);
  expect(await cardRow(page)).toEqual([answer[0], '?']);
  await page.keyboard.press(answer[1]);
  await expect.poll(() => cardRow(page)).toEqual([answer[0], answer[1], '?']);
  await page.keyboard.press(answer[2]);
  // Never more than the last two placed letters.
  await expect.poll(() => cardRow(page)).toEqual([answer[1], answer[2], '?']);
  // The drawn bricks are hidden from VoiceOver; the status line carries them.
  await expect(card(page).locator('.lb-traincard__row')).toHaveAttribute('aria-hidden', 'true');
});

test('a wrong tap reveals the next letter, ringed, until it is placed', async ({ page }) => {
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  await page.keyboard.press(answer[0]);
  await expect(status(page)).toHaveText('Next letter: unknown');
  await tray(page).getByRole('button', { name: answer[answer.length - 1], exact: true }).first().click();
  await expect(help(page)).toHaveText('Not that one. Try again.');
  await expect.poll(() => cardRow(page)).toEqual([answer[0], answer[1]]);
  await expect(card(page).locator('.lb-traincard__brick.is-ring')).toHaveText(answer[1]);
  await expect(status(page)).toHaveText(`Next letter: ${answer[1]}`);
  // The next right tap places it and hides the following letter again.
  await page.keyboard.press(answer[1]);
  await expect.poll(() => cardRow(page)).toEqual([answer[0], answer[1], '?']);
  await expect(card(page).locator('.is-ring')).toHaveCount(0);
  await expect(status(page)).toHaveText('Next letter: unknown');
});

test('a hint reveals the next letter on the card', async ({ page }) => {
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  await page.getByRole('button', { name: /^Hint/ }).click();
  await expect.poll(() => cardRow(page)).toEqual([answer[0]]);
  await expect(card(page).locator('.lb-traincard__brick.is-ring')).toHaveText(answer[0]);
  await expect(status(page)).toHaveText(`Next letter: ${answer[0]}`);
});

test('practice at ages 3 to 4 shows "Next" and the next place’s letter, never "?"', async ({ page }) => {
  await open(page, 1, '3-4');
  const answer = await lettersAnswer(page);
  await expect(pill(page)).toHaveText(`${answer[0]} to ${answer[answer.length - 1]}`);
  await expect(card(page).locator('.lb-traincard__next')).toHaveText('Next');
  expect(await cardRow(page)).toEqual([answer[0]]);
  await expect(card(page).locator('.lb-traincard__brick.is-big')).toHaveCount(1);
  await expect(status(page)).toHaveText(`Next: ${answer[0]}`);
  await expect(card(page).locator('.lb-traincard__unknown')).toHaveCount(0);
});

for (const [level, band] of [
  [2, '5-6'],
  [1, '3-4'],
] as const) {
  test(`Level ${level} at ages ${band}: the train keeps its place, its top edge where it was before the pill and the card`, async ({ page }) => {
    await open(page, level, band);
    // 376 frame px on the phone and the tablet before this change: the old 10px margin and 190px picture.
    expect(Math.abs((await trainTop(page)) - 376)).toBeLessThanOrEqual(1);
    const box = await card(page).boundingBox();
    const zoom = await page.evaluate(() => {
      const f = document.querySelector('.lb-screen') as HTMLElement;
      return f.getBoundingClientRect().width / f.offsetWidth;
    });
    expect(Math.round(box!.height / zoom)).toBe(158);
    expect(Math.round(box!.width / zoom)).toBe(230);
    const pillBox = await pill(page).boundingBox();
    expect(Math.round(pillBox!.height / zoom)).toBe(28);
  });
}

test('once solved, the card shows the run done, and the speaker and the help line say the solved line', async ({ page }) => {
  const spoken = await recordSpeech(page);
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  for (const ch of answer) await page.keyboard.press(ch);
  const name = `${answer[0]} to ${answer[answer.length - 1]}`;
  await expect(help(page)).toHaveText(`${name}, all in order.`);
  await expect(card(page).locator('.lb-traincard__run')).toHaveText(name);
  await expect(card(page).locator('.lb-traincard__sub')).toHaveText('All in order');
  await expect(status(page)).toHaveText('');

  const said = `${answer[0] === 'A' ? 'ay' : answer[0]} to ${answer[answer.length - 1]}, all in order.`;
  const before = (await spoken()).length;
  await page.getByRole('button', { name: 'Hear it again' }).click();
  await expect.poll(async () => (await spoken()).slice(before)).toContain(said);
  const mid = (await spoken()).length;
  await page.locator('.lb-help-tap').click();
  await expect.poll(async () => (await spoken()).slice(mid)).toContain(said);
});

test('with motion on, the answer row hops once when the puzzle is solved', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  for (const ch of answer) await page.keyboard.press(ch);
  await expect(page.locator('.lb-fill.is-done')).toHaveCount(1);
  const anim = await page.locator('.lb-slots').evaluate((el) => ({ name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration }));
  expect(anim).toEqual({ name: 'bw-hop', duration: '0.32s' });
});

test('under Reduce Motion the answer row fades instead of hopping', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, 2, '5-6');
  const answer = await lettersAnswer(page);
  for (const ch of answer) await page.keyboard.press(ch);
  await expect(page.locator('.lb-fill.is-done')).toHaveCount(1);
  const anim = await page.locator('.lb-slots').evaluate((el) => ({ name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration }));
  expect(anim).toEqual({ name: 'bw-hop-fade', duration: '0.3s' });
});

test('missing letters keep their label card and get no pill', async ({ page }) => {
  await open(page, 7, '5-6');
  await expect(page.locator('.lb-picture--label')).toHaveCount(1);
  await expect(pill(page)).toHaveCount(0);
  await expect(card(page)).toHaveCount(0);
});
