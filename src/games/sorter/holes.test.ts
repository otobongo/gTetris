/**
 * Shape Sorter's empty holes (critique P1 item 1): a dark recess cut to the piece's exact shape with a 5px rim
 * in the colour's light shade. The outline geometry matches the pieces' clip-paths, the rim takes each colour's
 * `-light` token, and the brief's contrast table holds when recomputed from the token hex values.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHAPES, SHAPE_STYLE, SHAPE_SVG, SORTER_COLORS, rimColor, type ShapeId, type SorterColor } from './shapes';

const tokens = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8');
const css = readFileSync(new URL('./sorter.css', import.meta.url), 'utf8');

/** A token's hex value, read from tokens.css. */
function token(name: string): string {
  const m = tokens.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  if (!m) throw new Error(`No token --${name}`);
  return m[1].toLowerCase();
}

/** A clip-path polygon as the "x,y x,y" points string SVG takes ("0" counts as 0%). */
function polygonPoints(clip: string): string {
  const inner = clip.match(/^polygon\((.*)\)$/);
  if (!inner) throw new Error(`Not a polygon: ${clip}`);
  return inner[1]
    .split(',')
    .map((pt) =>
      pt
        .trim()
        .split(/\s+/)
        .map((v) => String(parseFloat(v)))
        .join(','),
    )
    .join(' ');
}

/* ---------- A small WCAG 2 contrast helper ---------- */

const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const rgbOf = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const luminance = (hex: string) => {
  const [r, g, b] = rgbOf(hex).map(channel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
/** Black at `alpha` over a colour, as the hole tile's rgb(0 0 0 / 0.12) sits over the panel. */
const darken = (hex: string, alpha: number) =>
  '#' +
  rgbOf(hex)
    .map((v) => Math.round(v * (1 - alpha)).toString(16).padStart(2, '0'))
    .join('');

const round2 = (n: number) => Math.round(n * 100) / 100;

describe('the hole outline geometry', () => {
  it('has a shape for each of the 8 shapes', () => {
    expect(Object.keys(SHAPE_SVG).sort()).toEqual([...SHAPES].sort());
  });

  it('uses the same points as the pieces’ clip-path polygons', () => {
    const polygons = SHAPES.filter((s) => SHAPE_STYLE[s].clipPath?.startsWith('polygon'));
    expect(polygons.sort()).toEqual(['diamond', 'hexagon', 'pentagon', 'star', 'triangle']);
    for (const s of polygons) {
      const g = SHAPE_SVG[s];
      expect(g.kind, s).toBe('polygon');
      if (g.kind === 'polygon') expect(g.points, s).toBe(polygonPoints(SHAPE_STYLE[s].clipPath!));
    }
  });

  it('draws the circle, the square and the rectangle as their pieces are cut', () => {
    expect(SHAPE_STYLE.circle.borderRadius).toBe('50%');
    expect(SHAPE_SVG.circle).toEqual({ kind: 'circle', cx: 50, cy: 50, r: 50 });
    // The square's 6px radius at the 70px hole shape is 8.6 in the 100 box.
    expect(SHAPE_STYLE.square.borderRadius).toBe('6px');
    expect(SHAPE_SVG.square).toEqual({ kind: 'rect', x: 0, y: 0, width: 100, height: 100, rx: 8.6 });
    expect((6 / 70) * 100).toBeCloseTo(8.6, 1);
    // inset(22% 0 round 6px): 22 off the top and the bottom.
    expect(SHAPE_STYLE.rectangle.clipPath).toBe('inset(22% 0 round 6px)');
    expect(SHAPE_SVG.rectangle).toEqual({ kind: 'rect', x: 0, y: 22, width: 100, height: 56, rx: 8.6 });
  });

  it('keeps every shape inside the 0 to 100 box', () => {
    for (const s of SHAPES as readonly ShapeId[]) {
      const g = SHAPE_SVG[s];
      const xs: number[] = [];
      const ys: number[] = [];
      if (g.kind === 'circle') xs.push(g.cx - g.r, g.cx + g.r), ys.push(g.cy - g.r, g.cy + g.r);
      else if (g.kind === 'rect') xs.push(g.x, g.x + g.width), ys.push(g.y, g.y + g.height);
      else for (const p of g.points.split(' ')) {
        const [x, y] = p.split(',').map(Number);
        xs.push(x);
        ys.push(y);
      }
      expect(Math.min(...xs, ...ys), s).toBeGreaterThanOrEqual(0);
      expect(Math.max(...xs, ...ys), s).toBeLessThanOrEqual(100);
    }
  });
});

describe('the rim', () => {
  it('is each colour’s -light token, defined in tokens.css', () => {
    for (const c of SORTER_COLORS) {
      expect(rimColor(c), c).toBe(`var(--brick-${c}-light)`);
      expect(token(`brick-${c}-light`), c).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('is a 10px stroke clipped by the shape, so 5px shows inside the edge at any size', () => {
    const rim = css.match(/\.sort-hole__rim\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(rim).toContain('stroke: var(--sort-rim)');
    expect(rim).toContain('stroke-width: 10px');
    expect(rim).toContain('vector-effect: non-scaling-stroke');
    expect(rim).toContain('stroke-linejoin: round');
    expect(rim).toContain('fill: none');
  });

  it('shades the recess from --bw-display at the lip to --bw-well', () => {
    expect(css).toMatch(/\.sort-hole__lip\s*\{\s*stop-color: var\(--bw-display\);/);
    expect(css).toMatch(/\.sort-hole__deep\s*\{\s*stop-color: var\(--bw-well\);/);
    expect(token('bw-display')).toBe('#121034');
    expect(token('bw-well')).toBe('#1d1550');
  });

  it('drops the old sunk shape', () => {
    expect(css).not.toContain('is-sunk');
  });
});

describe('the rim contrast table, recomputed', () => {
  const recess = token('bw-well');
  const panelTop = token('bw-panel-top');
  const tile = darken(panelTop, 0.12);

  it('reads the panel top and the hole tile over it as the brief does', () => {
    expect(panelTop).toBe('#4a3ca8');
    expect(tile).toBe('#413594');
  });

  const TABLE: Record<SorterColor, [string, number, number, number]> = {
    yellow: ['#ffe266', 12.8, 6.52, 7.55],
    red: ['#ff7a6e', 6.48, 3.3, 3.82],
    blue: ['#7cc0ff', 8.5, 4.33, 5.01],
    green: ['#5fe06e', 9.7, 4.94, 5.72],
    pink: ['#ff9fd4', 8.75, 4.46, 5.16],
    purple: ['#c79bff', 7.5, 3.82, 4.42],
  };

  it.each(SORTER_COLORS)('%s: the rim is 3:1 or more against the recess, the panel and the hole tile', (c) => {
    const [hex, vsRecess, vsPanel, vsTile] = TABLE[c];
    const rim = token(`brick-${c}-light`);
    expect(rim).toBe(hex);
    expect(round2(contrast(rim, recess))).toBeCloseTo(vsRecess, 1);
    expect(round2(contrast(rim, panelTop))).toBeCloseTo(vsPanel, 1);
    expect(round2(contrast(rim, tile))).toBeCloseTo(vsTile, 1);
    for (const ratio of [contrast(rim, recess), contrast(rim, panelTop), contrast(rim, tile)]) expect(ratio).toBeGreaterThanOrEqual(3);
  });

  it('would fail with the base shades: red, blue and purple are under 3:1 against the panel top', () => {
    expect(round2(contrast(token('brick-red'), panelTop))).toBeCloseTo(2.15, 1);
    expect(round2(contrast(token('brick-blue'), panelTop))).toBeCloseTo(2.52, 1);
    expect(round2(contrast(token('brick-purple'), panelTop))).toBeCloseTo(1.96, 1);
    for (const c of ['red', 'blue', 'purple']) expect(contrast(token(`brick-${c}`), panelTop), c).toBeLessThan(3);
  });
});
