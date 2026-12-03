/**
 * Edge cases of the train card's rules and the Jumps data (critique P1 items 11 and 12) that trainCard.test.ts and
 * jumps.test.ts leave open: practice never rings or says "Next letter" even when a hint reveals, a slip on the very
 * first letter, a reveal on a finished run, the strip for a lower-case run, every one of the twelve runs through
 * the real puzzles (ABC order, no two neighbouring bricks the same colour, the solved and spoken lines), and the
 * same runs for every age band, and the strip's 26 cells fitting the card at every phone width.
 */
import { describe, expect, it } from 'vitest';
import { GAP_LINE, runName, solvedLine, spokenSolved } from './copy';
import { letterColor } from './data';
import { LEVELS, makePuzzles, type FillPrompt, type LevelDef } from './levels';
import { letterStrip, newFill, tapFill, trainCard, type FillState } from './logic';
import { innerWidth, stripCell } from './sizing';

type TrainDef = Extract<LevelDef, { kind: 'train' }>;

function train(letters: string, gaps = false): FillPrompt {
  const cells = letters.split('');
  return {
    kind: 'train',
    cells,
    given: cells.map(() => false),
    tray: cells.map((ch, i) => ({ id: `t${i}`, ch })),
    label: `${cells[0]} to ${cells[cells.length - 1]}`,
    ...(gaps ? { gaps: true } : {}),
  };
}
function placed(p: FillPrompt, n: number): FillState {
  let s = newFill(p);
  for (let i = 0; i < n; i++) s = tapFill(p, s, `t${i}`).state;
  return s;
}
const opts = (o: Partial<{ practice: boolean; revealed: boolean; strip: boolean }> = {}) => ({ practice: false, revealed: false, strip: false, ...o });

describe('practice with a reveal (a hint on Level 1 at ages 3 to 4)', () => {
  it('still shows "Next" and the letter, never ringed, and its status line never says "Next letter"', () => {
    const p = train('ABCD');
    for (let n = 0; n < 4; n++) {
      const c = trainCard(p, placed(p, n), opts({ practice: true, revealed: true }));
      expect(c.cells).toEqual([{ ch: 'ABCD'[n], kind: 'next', ring: false }]);
      expect(c.status).toBe(`Next: ${'ABCD'[n]}`);
      expect(c.practice).toBe(true);
    }
  });

  it('keeps its practice flag on the done run, with the run’s name and an empty status line', () => {
    const p = train('ABCD');
    const c = trainCard(p, placed(p, 4), opts({ practice: true }));
    expect(c).toEqual({ wide: false, practice: true, cells: [], done: 'A to D', status: '', strip: false });
  });
});

describe('older runs', () => {
  it('a slip on the very first letter reveals it alone, ringed', () => {
    const p = train('ABCDE');
    const c = trainCard(p, newFill(p), opts({ revealed: true }));
    expect(c.cells).toEqual([{ ch: 'A', kind: 'next', ring: true }]);
    expect(c.status).toBe('Next letter: A');
  });

  it('a reveal left on when the run is done changes nothing: the name, no cells, no status', () => {
    const p = train('ABCDE');
    expect(trainCard(p, placed(p, 5), opts({ revealed: true }))).toEqual(trainCard(p, placed(p, 5), opts()));
  });

  it('the last place revealed shows the two letters before it and the last one ringed', () => {
    const p = train('ABCDE');
    const c = trainCard(p, placed(p, 4), opts({ revealed: true }));
    expect(c.cells.map((x) => [x.ch, x.kind, x.ring])).toEqual([
      ['C', 'placed', false],
      ['D', 'placed', false],
      ['E', 'next', true],
    ]);
    expect(c.status).toBe('Next letter: E');
  });

  it('a Jumps run reveals its next letter, not the next in the alphabet', () => {
    const j = train('ACFG', true);
    const c = trainCard(j, placed(j, 1), opts({ revealed: true, strip: true }));
    expect(c.cells.map((x) => x.ch)).toEqual(['A', 'C']);
    expect(c.status).toBe('Next letter: C');
    expect(c).toMatchObject({ wide: true, strip: true, done: null });
  });
});

describe('the A to Z strip', () => {
  it('lights a lower-case run by its letters in upper case', () => {
    expect(
      letterStrip(train('acfg', true))
        .filter((a) => a.lit)
        .map((a) => a.ch),
    ).toEqual(['A', 'C', 'F', 'G']);
  });

  it('lights nothing else, for every Jumps and Big jumps run', () => {
    for (const level of [24, 25]) {
      for (const run of (LEVELS[level] as TrainDef).runs!) {
        const strip = letterStrip(train(run, true));
        expect(strip).toHaveLength(26);
        expect(strip.filter((a) => a.lit).map((a) => a.ch).join('')).toBe(run);
      }
    }
  });
});

describe('the twelve runs through the real puzzles', () => {
  const all = [24, 25].flatMap((level) => (makePuzzles(level, 5) as FillPrompt[]).map((p) => ({ level, p })));

  it('every run is in ABC order with gaps, and no two neighbouring bricks share a colour', () => {
    expect(all).toHaveLength(12);
    for (const { p } of all) {
      const run = p.cells.join('');
      for (let i = 1; i < p.cells.length; i++) {
        expect(p.cells[i].charCodeAt(0), run).toBeGreaterThan(p.cells[i - 1].charCodeAt(0));
        expect(letterColor(p.cells[i]), `${run} at ${i}`).not.toBe(letterColor(p.cells[i - 1]));
      }
      // At least one letter is missing between the ends: these are not plain A to D runs.
      expect(p.cells[p.cells.length - 1].charCodeAt(0) - p.cells[0].charCodeAt(0) + 1, run).toBeGreaterThan(p.cells.length);
    }
  });

  it('every run’s pill reads first to last, its done card and solved line space the letters, the speaker names them', () => {
    for (const { p } of all) {
      const [a, z] = [p.cells[0], p.cells[p.cells.length - 1]];
      const spaced = p.cells.join(' ');
      expect(p.label).toBe(`${a} to ${z}`);
      expect(runName(p)).toBe(spaced);
      expect(trainCard(p, { placed: p.cells.map((_, i) => p.tray.find((t) => t.ch === p.cells[i])!.id) }, opts()).done).toBe(spaced);
      expect(solvedLine(p)).toBe(`${spaced}, all in order.`);
      const names = p.cells.map((c) => (c === 'A' ? 'ay' : c === 'Z' ? 'zee' : c));
      expect(spokenSolved(p)).toBe(`${names.join(', ')}, all in order.`);
      expect(spokenSolved(p)).not.toMatch(/[–—]/);
    }
  });

  it('every band gets the same runs in the same order: the jumps have no age rule', () => {
    for (const level of [24, 25]) {
      const runs = (band: '3-4' | '5-6' | '7-8' | '9-10') => (makePuzzles(level, 9, band) as FillPrompt[]).map((p) => p.cells.join(''));
      expect(runs('3-4')).toEqual((LEVELS[level] as TrainDef).runs);
      for (const band of ['5-6', '7-8', '9-10'] as const) expect(runs(band), band).toEqual(runs('3-4'));
    }
  });

  it('plain trains on Levels 1 to 6 carry no gaps flag, so they keep their own help lines', () => {
    for (const level of [0, 1, 2, 3, 4, 5]) for (const p of makePuzzles(level, 3) as FillPrompt[]) expect(p.gaps, `Level ${level + 1}`).toBeUndefined();
    expect(GAP_LINE).not.toMatch(/[–—]/);
  });
});

describe('the strip’s cells across every screen', () => {
  // The card is full width on Jumps levels: the frame less the screen's 16 px gutters and the card's 8 px padding.
  const room = (innerW: number) => innerW - 32 - 16;

  it('26 cells always fit inside the card, from the narrowest phone to the widest, and on the tablet', () => {
    for (let w = 280; w <= 430; w++) {
      const innerW = innerWidth('phone', w);
      expect(stripCell(innerW) * 26, `${w}px`).toBeLessThanOrEqual(room(innerW));
    }
    expect(stripCell(innerWidth('tablet', 834)) * 26).toBeLessThanOrEqual(room(596));
  });

  it('each cell is as wide as the card allows: one px more would overflow it', () => {
    for (const innerW of [280, 320, 375, 390, 414, 430, 596]) {
      expect((stripCell(innerW) + 1) * 26, `${innerW}px`).toBeGreaterThan(room(innerW));
    }
    expect([stripCell(375), stripCell(430)]).toEqual([12, 14]);
  });
});
