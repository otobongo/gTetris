/**
 * Letter Builder's styles for critique P1 items 4, 11 and 12, read from letters.css: the run's pill, the train
 * card and its bricks, the "?" place, the done label, the A to Z strip and its ink, and the solved hop with its
 * Reduce Motion fade. The pill's text and the strip's unlit letters are checked for contrast against the well,
 * from the token hex values.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./letters.css', import.meta.url), 'utf8');
const tokens = readFileSync(new URL('../../styles/tokens.css', import.meta.url), 'utf8');

/** The body of the block that starts at `at`, braces balanced. */
function block(source: string, at: number): string {
  const open = source.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(open + 1, i);
  }
  throw new Error('Unbalanced block');
}
/** One rule's declarations, by its exact selector at the top level. */
function rule(selector: string): string {
  const at = css.indexOf(`\n${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  return block(css, at);
}
const REDUCED = '@media (prefers-reduced-motion: reduce)';
const lastReduced = block(css, css.lastIndexOf(REDUCED));
const beforeReduced = css.slice(0, css.lastIndexOf(REDUCED));

const hex = (name: string, source = tokens) => {
  const m = source.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'));
  if (!m) throw new Error(`No --${name}`);
  return m[1].toLowerCase();
};
const channel = (v: number) => {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(h.slice(i, i + 2), 16)));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

describe('the run’s pill (item 11)', () => {
  const pill = rule('.lb-runpill');

  it('is 16/800 with a 20 px line, padded 4 by 14, round, on the well, in the second text colour, tabular and centred', () => {
    for (const d of [
      'margin: 0;',
      'padding: 4px 14px;',
      'border-radius: 999px;',
      'background: var(--bw-well);',
      'color: var(--bw-text-2);',
      'font-size: 16px;',
      'font-weight: 800;',
      'line-height: 20px;',
      'font-variant-numeric: tabular-nums;',
      'text-align: center;',
      'align-self: center;',
      'flex: none;',
    ])
      expect(pill, d).toContain(d);
  });

  it('is 28 px tall: the 20 px line and 4 px above and below', () => {
    const line = Number(pill.match(/line-height: (\d+)px;/)![1]);
    const [vertical] = pill.match(/padding: (\d+)px \d+px;/)!.slice(1).map(Number);
    expect(line + 2 * vertical).toBe(28);
    // Nothing else adds to it: no fixed height, no border.
    expect(pill).not.toMatch(/(^|[^-])height:/m);
    expect(pill).not.toMatch(/border(?!-radius)/);
  });

  it('reads at 9.9:1: --bw-text-2 on --bw-well', () => {
    expect(Math.round(contrast(hex('bw-text-2'), hex('bw-well')) * 10) / 10).toBe(9.9);
  });
});

describe('the train card (item 11)', () => {
  it('is 230 x 158 and never shrinks, padded 12 by 8, in the picture frame’s look, a centred column', () => {
    const c = rule('.lb-traincard');
    for (const d of [
      'flex: none;',
      'width: 230px;',
      'max-width: 100%;',
      'height: 158px;',
      'padding: 12px 8px;',
      'box-sizing: border-box;',
      'flex-direction: column;',
      'align-items: center;',
      'justify-content: center;',
      'gap: 8px;',
      'border-radius: var(--lb-r-frame);',
      'background: linear-gradient(180deg, var(--lb-frame-top), var(--bw-panel));',
      'box-shadow: inset 0 0 0 4px var(--bw-purple-top), 0 8px 0 var(--bw-purple-edge);',
    ])
      expect(c, d).toContain(d);
    expect(css).toMatch(/--lb-r-frame: 36px;/);
    // The same frame as the picture it replaces on train levels.
    expect(rule('.lb-picture')).toContain('box-shadow: inset 0 0 0 4px var(--bw-purple-top), 0 8px 0 var(--bw-purple-edge);');
    expect(c).not.toContain('cursor: pointer');
  });

  it('goes full width on Jumps levels, and its gap is 12 px while the strip shows', () => {
    expect(rule('.lb-traincard.is-wide')).toContain('width: 100%;');
    expect(rule('.lb-traincard.has-strip')).toContain('gap: 12px;');
  });

  it('draws "Next" at 16/800 with a 20 px line in the second text colour', () => {
    const next = rule('.lb-traincard__next');
    for (const d of ['font-size: 16px;', 'font-weight: 800;', 'line-height: 20px;', 'color: var(--bw-text-2);']) expect(next, d).toContain(d);
  });

  it('card bricks are 56 x 60 with a 36 px letter, radius 11 and 14 x 8 studs inset 10; the practice brick 80 x 84, 52 px, 16, 21 x 11 inset 14', () => {
    const small = rule('.lb-traincard__brick');
    for (const d of ['--tw: 56px;', '--th: 60px;', '--tfs: 36px;', '--trad: 11px;', '--stw: 14px;', '--sth: 8px;', '--stin: 10px;']) expect(small, d).toContain(d);
    const big = rule('.lb-traincard__brick.is-big');
    for (const d of ['--tw: 80px;', '--th: 84px;', '--tfs: 52px;', '--trad: 16px;', '--stw: 21px;', '--sth: 11px;', '--stin: 14px;']) expect(big, d).toContain(d);
  });

  it('rings a revealed letter like the hint: 4 px of accent, 3 px out', () => {
    expect(rule('.lb-traincard__brick.is-ring')).toContain('outline: 4px solid var(--bw-accent); outline-offset: 3px;');
  });

  it('the "?" place is 56 x 60, radius 13, a 3 px dashed accent border on a dark fill, the "?" 36/800 in yellow', () => {
    const q = rule('.lb-traincard__unknown');
    for (const d of [
      'width: 56px;',
      'height: 60px;',
      'border-radius: 13px;',
      'border: 3px dashed var(--bw-accent);',
      'background: rgb(0 0 0 / 0.15);',
      'color: var(--bw-yellow-top);',
      'font-size: 36px;',
      'font-weight: 800;',
      'box-sizing: border-box;',
    ])
      expect(q, d).toContain(d);
  });

  it('a done run shows its name at 36/800/1.1, tabular, over "All in order" at 18/800/1.25, 4 px apart', () => {
    expect(rule('.lb-traincard__done')).toContain('gap: 4px;');
    const run = rule('.lb-traincard__run');
    for (const d of ['font-size: 36px;', 'font-weight: 800;', 'line-height: 1.1;', 'font-variant-numeric: tabular-nums;']) expect(run, d).toContain(d);
    const sub = rule('.lb-traincard__sub');
    for (const d of ['font-size: 18px;', 'font-weight: 800;', 'line-height: 1.25;', 'color: var(--bw-text-2);']) expect(sub, d).toContain(d);
  });

  it('keeps the app’s dark ink on yellow, teal and white letter bricks, which the card bricks are', () => {
    expect(css).toMatch(/\.lb-brick\[data-brick='yellow'\] \{ color: var\(--bw-on-yellow\);/);
    expect(css).toMatch(/\.lb-brick\[data-brick='teal'\] \{ color: #033b38;/);
    expect(css).toMatch(/\.lb-brick\[data-brick='white'\] \{ color: #262338;/);
  });

  it('the status line is visually hidden, not display none, so VoiceOver still reads it', () => {
    const sr = rule('.lb-sr');
    expect(sr).toContain('position: absolute;');
    expect(sr).toContain('clip-path: inset(50%);');
    expect(sr).not.toMatch(/display: none|visibility: hidden/);
  });
});

describe('the A to Z strip (item 12)', () => {
  it('sits on the well, radius 8, padded 3 above and below; cells 22 px tall, radius 4, 13/800, 16 px on wide cells', () => {
    const strip = rule('.lb-strip');
    for (const d of ['display: flex;', 'padding: 3px 0;', 'border-radius: 8px;', 'background: var(--bw-well);']) expect(strip, d).toContain(d);
    const cell = rule('.lb-strip__cell');
    for (const d of ['width: var(--lb-strip-cell);', 'height: 22px;', 'border-radius: 4px;', 'font-size: 13px;', 'font-weight: 800;', 'color: var(--lb-strip-ink);'])
      expect(cell, d).toContain(d);
    expect(rule('.lb-strip.is-big .lb-strip__cell')).toContain('font-size: 16px;');
  });

  it('lights the run’s letters as small shaded bricks, with dark ink on yellow, teal and white', () => {
    const lit = rule('.lb-strip__cell.is-lit');
    expect(lit).toContain('box-shadow: inset 0 -2px 0 rgb(0 0 0 / 0.22);');
    expect(lit).toContain('text-shadow: 0 1px 0 rgb(0 0 0 / 0.3);');
    expect(lit).toContain('var(--c)');
    expect(rule(".lb-strip__cell.is-lit[data-brick='yellow']")).toContain('color: var(--bw-on-yellow);');
    expect(rule(".lb-strip__cell.is-lit[data-brick='teal']")).toContain('color: #033b38;');
    expect(rule(".lb-strip__cell.is-lit[data-brick='white']")).toContain('color: #262338;');
  });

  it('its unlit letters are the one new local colour, --lb-strip-ink #a59de6, 6.7:1 on the well', () => {
    expect(hex('lb-strip-ink', css)).toBe('#a59de6');
    expect(css.match(/--lb-strip-ink:/g)).toHaveLength(1);
    expect(Math.round(contrast('#a59de6', hex('bw-well')) * 10) / 10).toBe(6.7);
  });
});

describe('the solved hop (item 4)', () => {
  const HOPPERS = ['.lb-fill.is-done .lb-slots', '.lb-match.is-done .lb-tray', '.lb-sound.is-done .lb-word'];

  it('the answer row, the matched letters and the word each hop once, 320 ms, with motion on', () => {
    const at = beforeReduced.indexOf(HOPPERS.join(',\n'));
    expect(at).toBeGreaterThan(-1);
    expect(beforeReduced.slice(at)).toMatch(/^[^{]*\{ animation: bw-hop 320ms; \}/);
  });

  it('under Reduce Motion each fades twice over 300 ms, inside the file’s last reduced-motion block, beating the global rule', () => {
    expect(css.match(/@media \(prefers-reduced-motion: reduce\)/g)).toHaveLength(1);
    const at = lastReduced.indexOf(HOPPERS.join(',\n  '));
    expect(at).toBeGreaterThan(-1);
    expect(lastReduced.slice(at)).toMatch(/^[^{]*\{ animation: bw-hop-fade 300ms linear; animation-duration: 300ms !important; \}/);
    expect(lastReduced).not.toMatch(/bw-hop 320ms/);
  });

  it('keeps the bounce of the solved letters off under Reduce Motion, as before', () => {
    expect(lastReduced).toMatch(/\.is-done \.lb-cell[^{]*\{ animation: none; \}/);
  });
});

describe('copy in the new styles', () => {
  it('has no em or en dashes', () => {
    expect(css).not.toMatch(/[–—]/);
  });
});
