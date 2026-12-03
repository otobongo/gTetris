/**
 * Shape Sorter's empty holes (critique P1 item 1), on the phone and the tablet: an empty hole is a dark recess
 * with a 5px rim in the colour's light shade (one SVG, no solid shape), a placed piece fills it solid, colour
 * levels keep the full hue in each rim, and under Reduce Motion the landed shape only fades.
 */
import { expect, test, type Page } from '@playwright/test';
import { seed, sorterHole, sorterHoles, sorterPiece, sorterPieces, sorterTray, starsUpTo } from './app';

async function openLevel(page: Page, level: number) {
  await seed(page, [{ id: 'maya', name: 'Maya', ageBand: '5-6', games: { sorter: { stars: starsUpTo(level - 1) } } }]);
  await page.goto(`/#/game/sorter/${level}`);
  await expect(page).toHaveURL(new RegExp(`#/game/sorter/${level}$`));
  await expect(sorterTray(page).getByRole('button').first()).toBeVisible();
}

/** Place the first piece in the tray in its own hole by taps; returns its name. */
async function placeFirst(page: Page): Promise<string> {
  const [name] = await sorterPieces(page);
  await sorterPiece(page, name).click();
  await sorterHole(page, name).click();
  await expect(page.getByRole('img', { name: `Filled ${name} hole`, exact: true })).toBeVisible();
  return name;
}

test('an empty hole is the recess outline with no solid shape; a placed piece fills it solid', async ({ page }) => {
  await openLevel(page, 1);
  const [name] = await sorterPieces(page);
  const hole = sorterHole(page, name);
  await expect(hole.locator('svg.sort-hole__outline')).toHaveCount(1);
  await expect(hole.locator('.sort-shape')).toHaveCount(0);
  await expect(hole.locator('svg.sort-hole__outline')).toHaveAttribute('aria-hidden', 'true');

  // The recess is shaded from --bw-display to --bw-well; the rim is the light shade, 10px clipped to 5px inside.
  const look = await hole.locator('svg.sort-hole__outline').evaluate((svg) => {
    const stops = [...svg.querySelectorAll('stop')].map((s) => getComputedStyle(s).stopColor);
    const rim = svg.querySelector('.sort-hole__rim')!;
    const cs = getComputedStyle(rim);
    return {
      stops,
      stroke: cs.stroke,
      width: cs.strokeWidth,
      clip: rim.getAttribute('clip-path'),
      fill: svg.children[1]?.getAttribute('fill'),
    };
  });
  expect(look.stops).toEqual(['rgb(18, 16, 52)', 'rgb(29, 21, 80)', 'rgb(29, 21, 80)']);
  expect(look.stroke).toBe('rgb(255, 226, 102)'); // yellow-light on the shape levels
  expect(look.width).toBe('10px');
  expect(look.clip).toMatch(/^url\(#.+-clip\)$/);
  expect(look.fill).toMatch(/^url\(#.+-shade\)$/);

  await placeFirst(page);
  const filled = page.getByRole('img', { name: `Filled ${name} hole`, exact: true });
  await expect(filled.locator('.sort-shape')).toHaveCount(1);
  await expect(filled.locator('svg.sort-hole__outline')).toHaveCount(0);
});

test('each empty hole has its own clip and shade ids', async ({ page }) => {
  await openLevel(page, 3);
  const ids = await sorterHoles(page)
    .locator('svg.sort-hole__outline clipPath')
    .evaluateAll((els) => els.map((e) => e.id));
  expect(ids.length).toBeGreaterThan(1);
  expect(new Set(ids).size).toBe(ids.length);
});

test('Level 5, a colour level: two holes of the same shape have different rim colours', async ({ page }) => {
  await openLevel(page, 5);
  const rims = await sorterHoles(page)
    .locator('svg.sort-hole__outline')
    .evaluateAll((els) => els.map((svg) => ({ shape: svg.getAttribute('data-shape'), stroke: getComputedStyle(svg.querySelector('.sort-hole__rim')!).stroke })));
  const byShape = new Map<string, string[]>();
  for (const r of rims) byShape.set(r.shape!, [...(byShape.get(r.shape!) ?? []), r.stroke]);
  const pairs = [...byShape.values()].filter((s) => s.length > 1);
  expect(pairs.length).toBeGreaterThan(0);
  for (const strokes of pairs) expect(new Set(strokes).size, strokes.join(' ')).toBe(strokes.length);
  // Every rim is a light shade of the brick palette.
  const LIGHT = ['rgb(255, 226, 102)', 'rgb(255, 122, 110)', 'rgb(124, 192, 255)', 'rgb(95, 224, 110)', 'rgb(255, 159, 212)', 'rgb(199, 155, 255)'];
  for (const r of rims) expect(LIGHT, r.stroke).toContain(r.stroke);
});

test('with motion on, the landed shape settles from 108% to its size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await openLevel(page, 1);
  const name = await placeFirst(page);
  const shape = page.getByRole('img', { name: `Filled ${name} hole`, exact: true }).locator('.sort-shape');
  const anim = await shape.evaluate((el) => getComputedStyle(el).animationName);
  expect(anim).toBe('sort-land');
});

test('under Reduce Motion the landed shape fades in, with no transform animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openLevel(page, 1);
  const name = await placeFirst(page);
  const shape = page.getByRole('img', { name: `Filled ${name} hole`, exact: true }).locator('.sort-shape');
  const style = await shape.evaluate((el) => ({ name: getComputedStyle(el).animationName, duration: getComputedStyle(el).animationDuration, transform: getComputedStyle(el).transform }));
  expect(style.name).toBe('sort-land-fade');
  expect(style.duration).toBe('0.15s');
  expect(style.transform).toBe('none');
});
