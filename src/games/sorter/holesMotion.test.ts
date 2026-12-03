/**
 * Shape Sorter's hole styles that move (critique P1 items 1 and 4): a landed piece settles from 108 % to its size
 * over --bw-base with --bw-ease, and under Reduce Motion only fades in over 150 ms with no scale; the solved hop
 * of the filled shapes becomes two 150 ms fades. The reduced rules sit inside the file's one reduced-motion block
 * with the `!important` duration that beats the global 0.01 ms rule. The outline never moves, at either hole size.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./sorter.css', import.meta.url), 'utf8');
const tokens = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8');
const global = readFileSync(new URL('../../styles/global.css', import.meta.url), 'utf8');

const REDUCED = '@media (prefers-reduced-motion: reduce) {';
/** The body of the at-rule block that starts at `at`, braces balanced. */
function block(source: string, at: number): string {
  const open = source.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  throw new Error('Unbalanced block');
}
const reduced = block(css, css.indexOf(REDUCED));
/** The stylesheet with every @media block taken out: the rules that hold with motion on. */
const outside = (() => {
  let out = css;
  for (let at = out.indexOf('@media'); at >= 0; at = out.indexOf('@media')) {
    const body = block(out, at);
    const end = out.indexOf(body, at) + body.length + 1;
    out = out.slice(0, at) + out.slice(end);
  }
  return out;
})();
const keyframes = (name: string) => block(css, css.indexOf(`@keyframes ${name} {`));
const token = (name: string) => tokens.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();

describe('a piece landing in its hole', () => {
  it('settles from scale 1.08 to 1 over --bw-base (200 ms) with --bw-ease, only on a filled hole', () => {
    expect(outside).toContain('.sort-hole.is-filled .sort-shape { animation: sort-land var(--bw-base) var(--bw-ease); }');
    const land = keyframes('sort-land');
    expect(land).toMatch(/from\s*\{\s*transform: scale\(1\.08\);\s*\}/);
    expect(land).toMatch(/to\s*\{\s*transform: scale\(1\);\s*\}/);
    expect(token('bw-base')).toBe('200ms');
    expect(token('bw-ease')).toBe('cubic-bezier(0.16, 1, 0.3, 1)');
  });

  it('keeps the filled ring as it was', () => {
    expect(outside).toContain('.sort-hole.is-filled { box-shadow: 0 0 0 3px rgb(255 255 255 / 0.6); }');
  });

  it('under Reduce Motion fades in over 150 ms with no scale, in the one reduced-motion block', () => {
    expect(css.match(/@media \(prefers-reduced-motion: reduce\)/g)).toHaveLength(1);
    expect(reduced).toContain('.sort-hole.is-filled .sort-shape { animation: sort-land-fade 150ms linear; }');
    expect(reduced).toContain('.sort-hole.is-filled .sort-shape { animation-duration: 150ms !important; }');
    const fade = keyframes('sort-land-fade');
    expect(fade).toMatch(/from\s*\{\s*opacity: 0;\s*\}/);
    expect(fade).toMatch(/to\s*\{\s*opacity: 1;\s*\}/);
    expect(fade).not.toContain('transform');
    expect(reduced).not.toMatch(/sort-land[^-]/);
  });

  it('the !important duration is what keeps the fade: the global rule cuts every animation to 0.01 ms', () => {
    expect(block(global, global.indexOf(REDUCED))).toContain('animation-duration: 0.01ms !important');
  });
});

describe('the empty hole outline never moves', () => {
  it('has no animation or transition of its own, with motion on or off', () => {
    for (const sel of ['.sort-hole__outline', '.sort-hole__rim', '.sort-hole__lip', '.sort-hole__deep']) {
      for (const m of css.matchAll(new RegExp(`${sel.replace('.', '\\.')}[^{]*\\{([^}]*)\\}`, 'g'))) {
        expect(m[1], sel).not.toMatch(/animation|transition|transform/);
      }
    }
  });

  it('is drawn at the hole’s shape size: 70 px, or 62 px where the hole shrinks on short screens', () => {
    expect(outside).toMatch(/\.sort-hole__outline\s*\{[^}]*width: var\(--sort-hole-shape, 70px\);[^}]*height: var\(--sort-hole-shape, 70px\);/);
    expect(css.match(/--sort-hole-shape: 62px;/g)?.length).toBeGreaterThanOrEqual(1);
    // A landed piece takes the same size, so it covers the rim fully.
    expect(outside).toContain('.sort-hole .sort-shape { width: var(--sort-hole-shape, 70px); height: var(--sort-hole-shape, 70px); }');
  });
});

describe('the solved hop (item 4)', () => {
  it('the filled shapes inside the panel hop once, 320 ms, when the kit frame is solved', () => {
    expect(outside).toContain('.bw-play.is-solved .sort-holes__grid { animation: bw-hop 320ms; }');
  });

  it('under Reduce Motion it is two 150 ms fades, its duration kept past the global rule', () => {
    expect(reduced).toContain('.bw-play.is-solved .sort-holes__grid { animation: bw-hop-fade 300ms linear; animation-duration: 300ms !important; }');
    expect(reduced).not.toMatch(/animation: bw-hop 320ms/);
  });

  it('uses the shared keyframes from ui.css, not a copy of its own', () => {
    expect(css).not.toContain('@keyframes bw-hop');
    const ui = readFileSync(new URL('../../shared/ui/ui.css', import.meta.url), 'utf8');
    expect(ui).toContain('@keyframes bw-hop {');
    expect(ui).toContain('@keyframes bw-hop-fade');
  });
});
