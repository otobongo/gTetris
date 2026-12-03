/**
 * Shape Sorter's empty holes keep their names (critique P1 item 1, owner answer 4), on the phone and the tablet:
 * on the colour levels every hole's rim is drawn in the light shade of the colour its accessible name says, and
 * on the shape levels every rim is yellow's, so what VoiceOver reads and what the child sees agree.
 */
import { expect, test } from '@playwright/test';
import { seed, sorterHoles, sorterTray, starsUpTo } from './app';

/** The `--brick-<colour>-light` tokens as the browser computes them. */
const LIGHT: Record<string, string> = {
  yellow: 'rgb(255, 226, 102)',
  red: 'rgb(255, 122, 110)',
  blue: 'rgb(124, 192, 255)',
  green: 'rgb(95, 224, 110)',
  pink: 'rgb(255, 159, 212)',
  purple: 'rgb(199, 155, 255)',
};

for (const level of [1, 4, 5, 9]) {
  test(`Level ${level}: each empty hole's rim is the light shade of the colour its name says`, async ({ page }) => {
    await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6', games: { sorter: { stars: starsUpTo(level - 1) } } }]);
    await page.goto(`/#/game/sorter/${level}`);
    await expect(page).toHaveURL(new RegExp(`#/game/sorter/${level}$`));
    await expect(sorterTray(page).getByRole('button').first()).toBeVisible();
    const holes = await sorterHoles(page)
      .getByRole('button')
      .evaluateAll((els) =>
        els.map((el) => ({
          name: el.getAttribute('aria-label') ?? '',
          stroke: getComputedStyle(el.querySelector('.sort-hole__rim')!).stroke,
          shape: el.querySelector('svg.sort-hole__outline')!.getAttribute('data-shape'),
        })),
      );
    expect(holes.length).toBeGreaterThan(1);
    for (const h of holes) {
      const words = h.name.replace(/ hole$/, '').split(' ');
      const [color, shape] = words.length === 2 ? words : ['yellow', words[0]];
      if (level >= 4) expect(words, h.name).toHaveLength(2);
      expect(h.stroke, h.name).toBe(LIGHT[color]);
      expect(h.shape, h.name).toBe(shape);
    }
  });
}
