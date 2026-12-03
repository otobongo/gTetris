/**
 * Break: Switch player asks for the grown-up check (critique P1 brief, item 7). A child at the limit taps
 * Switch player; Cancel returns to Break with focus on the button; a right answer (the sum, or the family PIN
 * when one is set) lands on Who's playing and the sibling plays. Home's avatar link stays open.
 */
import { pbkdf2Sync, randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { hashOf, passGrownUpCheck, seed } from './app';

const PIN_ITEM = 'brickwise.familyPin.v1';
const FAMILY = [
  { id: 'maya', name: 'Maya', ageBand: '7-8' as const, dailyLimit: 20, minutesToday: 20 },
  { id: 'leo', name: 'Leo', ageBand: '5-6' as const },
];
const INTRO = 'A grown-up answers, then picks who plays next.';

/** Who's playing: pick a child, then Play as. */
async function playAs(page: Page, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${name}`) }).click();
  await page.getByRole('link', { name: `Play as ${name}` }).click();
}

const switchButton = (page: Page) => page.getByRole('button', { name: 'Switch player', exact: true });

/** A stored PIN record, made the way the app makes it (decision 14). */
async function seedPin(page: Page, pin: string) {
  const salt = randomBytes(16);
  const hash = pbkdf2Sync(pin, salt, 150000, 32, 'sha256');
  const record = { v: 1, salt: salt.toString('base64'), hash: hash.toString('base64'), iterations: 150000, fails: 0, lockUntil: 0 };
  await page.addInitScript(
    ({ key, json }) => {
      if (sessionStorage.getItem('e2e-pin-seeded')) return;
      sessionStorage.setItem('e2e-pin-seeded', '1');
      localStorage.setItem(key, json);
    },
    { key: PIN_ITEM, json: JSON.stringify(record) },
  );
}

async function openBreak(page: Page) {
  await seed(page, FAMILY);
  await page.goto('/#/');
  await expect(page).toHaveURL(/#\/break$/);
  await expect(page.getByRole('heading', { name: 'Time for a break, Maya' })).toBeVisible();
}

test('Switch player on Break is a button, not a link', async ({ page }) => {
  await openBreak(page);
  await expect(switchButton(page)).toBeVisible();
  await expect(page.getByRole('link', { name: 'Switch player' })).toHaveCount(0);
});

test('Switch player, Cancel, then Switch player and a right sum lands on Who’s playing, and Leo plays', async ({ page }) => {
  await openBreak(page);
  await switchButton(page).click();
  await expect(page.getByRole('heading', { name: 'Grown-up check' })).toBeVisible();
  await expect(page.getByText(INTRO)).toBeVisible();
  await expect(switchButton(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Read it aloud' })).toHaveCount(0);

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Grown-up check' })).toHaveCount(0);
  await expect(page).toHaveURL(/#\/break$/);
  await expect(switchButton(page)).toBeFocused();

  await switchButton(page).click();
  await expect(page.getByText(INTRO)).toBeVisible();
  await passGrownUpCheck(page);
  await expect(page).toHaveURL(/#\/players$/);
  await expect(page.getByRole('heading', { name: /Who.s playing/ })).toBeVisible();

  await playAs(page, 'Leo');
  await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
});

test('a wrong sum keeps the check open and does not switch', async ({ page }) => {
  await openBreak(page);
  await switchButton(page).click();
  await page.getByLabel(/^Answer for \d+ plus \d+$/).fill('1');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('That answer doesn');
  expect(hashOf(page)).toBe('#/break');
});

test('with a family PIN set, Switch player asks for the PIN and 2580 goes to Who’s playing', async ({ page }) => {
  await seed(page, FAMILY);
  await seedPin(page, '2580');
  await page.goto('/#/');
  await expect(page).toHaveURL(/#\/break$/);
  await switchButton(page).click();
  await expect(page.getByText('Enter the family PIN.')).toBeVisible();
  await expect(page.getByText(INTRO)).toBeVisible();
  await expect(page.locator('.sc-gate__sum')).toHaveCount(0);

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(switchButton(page)).toBeFocused();

  await switchButton(page).click();
  await page.getByLabel('Family PIN', { exact: true }).fill('1111');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('That PIN is not right.');
  expect(hashOf(page)).toBe('#/break');

  await page.getByLabel('Family PIN', { exact: true }).fill('2580');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page).toHaveURL(/#\/players$/);
  await playAs(page, 'Leo');
  await expect(page.getByRole('heading', { name: 'Hi Leo!' })).toBeVisible();
});

test('Grown-ups: add time still has its own check and no intro line', async ({ page }) => {
  await openBreak(page);
  await page.getByRole('button', { name: 'Grown-ups: add time' }).click();
  await expect(page.getByRole('heading', { name: 'Grown-up check' })).toBeVisible();
  await expect(page.getByText(INTRO)).toHaveCount(0);
  await passGrownUpCheck(page);
  await expect(page.getByRole('heading', { name: 'Add time for Maya today' })).toBeVisible();
});

test('a child at the limit who is picked again from Who’s playing lands on Break again', async ({ page }) => {
  await openBreak(page);
  await switchButton(page).click();
  await passGrownUpCheck(page);
  await expect(page).toHaveURL(/#\/players$/);
  await playAs(page, 'Maya');
  await expect(page).toHaveURL(/#\/break$/);
});

test('with one child there is no Switch player button', async ({ page }) => {
  await seed(page, [FAMILY[0]]);
  await page.goto('/#/');
  await expect(page).toHaveURL(/#\/break$/);
  await expect(page.getByRole('heading', { name: 'Time for a break, Maya' })).toBeVisible();
  await expect(page.getByText('Switch player')).toHaveCount(0);
});

test('Home’s avatar link still switches without a check', async ({ page }) => {
  await seed(page, [{ ...FAMILY[0], minutesToday: 0 }, FAMILY[1]]);
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Hi Maya!' })).toBeVisible();
  await page.waitForTimeout(900);
  await page.getByRole('link', { name: 'Switch player' }).click();
  await expect(page).toHaveURL(/#\/players$/);
});

/* ---------- Batch B test review: paths the journeys above leave out ---------- */

const cancel = (page: Page) => page.getByRole('button', { name: 'Cancel', exact: true });

test('a wrong sum, then Cancel: back on Break with focus on Switch player, and the next check starts clean', async ({ page }) => {
  await openBreak(page);
  await switchButton(page).click();
  await page.getByLabel(/^Answer for \d+ plus \d+$/).fill('1');
  await page.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('That answer doesn');
  await cancel(page).click();
  await expect(page.getByRole('heading', { name: 'Grown-up check' })).toHaveCount(0);
  await expect(switchButton(page)).toBeFocused();
  expect(hashOf(page)).toBe('#/break');
  await switchButton(page).click();
  await expect(page.getByText(INTRO)).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await passGrownUpCheck(page);
  await expect(page).toHaveURL(/#\/players$/);
});

test('with the PIN locked, the switch check shows the lock and Check cannot be pressed; Cancel goes back with focus', async ({ page }) => {
  await seed(page, FAMILY);
  const salt = randomBytes(16);
  const hash = pbkdf2Sync('2580', salt, 150000, 32, 'sha256');
  const record = { v: 1, salt: salt.toString('base64'), hash: hash.toString('base64'), iterations: 150000, fails: 3, lockUntil: Date.now() + 5 * 60_000 };
  await page.addInitScript(({ key, json }) => localStorage.setItem(key, json), { key: PIN_ITEM, json: JSON.stringify(record) });
  await page.goto('/#/');
  await expect(page).toHaveURL(/#\/break$/);
  await switchButton(page).click();
  await expect(page.getByText(INTRO)).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: /^Too many tries\. Try again in \d+ seconds\.$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeDisabled();
  await page.getByLabel('Family PIN', { exact: true }).fill('2580');
  await page.getByLabel('Family PIN', { exact: true }).press('Enter');
  await page.waitForTimeout(300);
  expect(hashOf(page)).toBe('#/break');
  await cancel(page).click();
  await expect(switchButton(page)).toBeFocused();
  expect(hashOf(page)).toBe('#/break');
});

test('Forgot the PIN from the switch check: Cancel returns focus; a right sum and the 10 s hold land on Who’s playing', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-03T09:00:00') });
  await seed(page, FAMILY);
  await seedPin(page, '2580');
  await page.goto('/#/');
  await expect(page).toHaveURL(/#\/break$/);
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 1000);

  await switchButton(page).click();
  await page.getByRole('button', { name: 'Forgot the PIN?' }).click();
  await expect(page.locator('.sc-gate__sum')).toBeVisible();
  await expect(page.getByText(INTRO)).toBeVisible();
  await cancel(page).click();
  await expect(switchButton(page)).toBeFocused();

  await switchButton(page).click();
  await page.getByRole('button', { name: 'Forgot the PIN?' }).click();
  await passGrownUpCheck(page);
  const hold = page.getByRole('button', { name: /^Hold to clear the PIN/ });
  const box = (await hold.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.clock.runFor(10_000);
  await page.mouse.up();
  await expect(page.getByRole('status').filter({ hasText: 'PIN cleared. The sum check is back.' })).toBeVisible();
  expect(hashOf(page)).toBe('#/break');
  await page.clock.runFor(2_000);
  await expect(page).toHaveURL(/#\/players$/);
});

test('Cancel on add time and Keep the break do not send focus to Switch player', async ({ page }) => {
  await openBreak(page);
  await page.getByRole('button', { name: 'Grown-ups: add time' }).click();
  await cancel(page).click();
  await expect(page.getByRole('heading', { name: 'Grown-up check' })).toHaveCount(0);
  await expect(switchButton(page)).toBeVisible();
  await expect(switchButton(page)).not.toBeFocused();

  await page.getByRole('button', { name: 'Grown-ups: add time' }).click();
  await passGrownUpCheck(page);
  await page.getByRole('button', { name: 'Keep the break' }).click();
  await expect(switchButton(page)).toBeVisible();
  await expect(switchButton(page)).not.toBeFocused();
});

test('after a Cancel on the switch check, a later add time Cancel leaves focus alone', async ({ page }) => {
  await openBreak(page);
  await switchButton(page).click();
  await cancel(page).click();
  await expect(switchButton(page)).toBeFocused();
  await page.getByRole('button', { name: 'Grown-ups: add time' }).click();
  await cancel(page).click();
  await expect(switchButton(page)).toBeVisible();
  await expect(switchButton(page)).not.toBeFocused();
});
