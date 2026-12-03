/**
 * The train card (critique P1 item 11): practice shows "Next" and the first empty place's letter; any other run
 * shows the last one or two placed letters and a "?" that a slip or a hint turns into the ringed next letter, until
 * it is placed; a finished run shows its name. The hidden status line says the same for VoiceOver.
 */
import { describe, expect, it } from 'vitest';
import { LEVELS, makePuzzles, type FillPrompt } from './levels';
import { newFill, placeOwn, tapFill, trainCard, letterStrip, type FillState } from './logic';
import { runName } from './copy';
import { TRAIN_CARD_H, minViewHeight, stripCell, trainMinViewHeight, traySize } from './sizing';

/** A train prompt with the tray in answer order (ids t0, t1, ...). */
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

/** Place the first `n` letters in order, as right taps do. */
function placed(p: FillPrompt, n: number): FillState {
  let s = newFill(p);
  for (let i = 0; i < n; i++) s = tapFill(p, s, `t${i}`).state;
  return s;
}

const opts = (o: Partial<{ practice: boolean; revealed: boolean; strip: boolean }> = {}) => ({ practice: false, revealed: false, strip: false, ...o });

describe('practice (Level 1, ages 3 to 4)', () => {
  const p = train('ABCD');

  it('shows "Next" and the first empty place’s letter, never "?"', () => {
    const c = trainCard(p, newFill(p), opts({ practice: true }));
    expect(c.practice).toBe(true);
    expect(c.cells).toEqual([{ ch: 'A', kind: 'next', ring: false }]);
    expect(c.status).toBe('Next: A');
    expect(c.done).toBeNull();
  });

  it('follows the first empty place when letters go in out of order', () => {
    // Practice drops any brick into its own place: C first, then A.
    let s = placeOwn(p, newFill(p), 't2').state;
    expect(trainCard(p, s, opts({ practice: true })).cells[0].ch).toBe('A');
    s = placeOwn(p, s, 't0').state;
    const c = trainCard(p, s, opts({ practice: true }));
    expect(c.cells).toEqual([{ ch: 'B', kind: 'next', ring: false }]);
    expect(c.status).toBe('Next: B');
  });

  it('never shows "?", even with revealed off or on', () => {
    for (let n = 0; n < 4; n++) {
      for (const revealed of [false, true]) {
        const c = trainCard(p, placed(p, n), opts({ practice: true, revealed }));
        expect(c.cells.map((x) => x.ch)).not.toContain('?');
        expect(c.cells.every((x) => x.kind === 'next')).toBe(true);
      }
    }
  });
});

describe('any other train run', () => {
  const p = train('ABCDE');

  it('shows only "?" on a fresh run', () => {
    const c = trainCard(p, newFill(p), opts());
    expect(c.cells).toEqual([{ ch: '?', kind: 'unknown', ring: false }]);
    expect(c.status).toBe('Next letter: unknown');
    expect(c.practice).toBe(false);
  });

  it('shows one placed letter, then two, then never more than two', () => {
    expect(trainCard(p, placed(p, 1), opts()).cells.map((x) => x.ch)).toEqual(['A', '?']);
    expect(trainCard(p, placed(p, 2), opts()).cells.map((x) => x.ch)).toEqual(['A', 'B', '?']);
    expect(trainCard(p, placed(p, 3), opts()).cells.map((x) => x.ch)).toEqual(['B', 'C', '?']);
    expect(trainCard(p, placed(p, 4), opts()).cells.map((x) => x.ch)).toEqual(['C', 'D', '?']);
    for (let n = 0; n < 5; n++) expect(trainCard(p, placed(p, n), opts()).cells.length).toBeLessThanOrEqual(3);
    expect(trainCard(p, placed(p, 2), opts()).cells.slice(0, 2).every((x) => x.kind === 'placed' && !x.ring)).toBe(true);
  });

  it('reveals the next letter, ringed, after a slip or a hint', () => {
    const c = trainCard(p, placed(p, 2), opts({ revealed: true }));
    expect(c.cells).toEqual([
      { ch: 'A', kind: 'placed', ring: false },
      { ch: 'B', kind: 'placed', ring: false },
      { ch: 'C', kind: 'next', ring: true },
    ]);
    expect(c.status).toBe('Next letter: C');
  });

  it('hides the following letter again once the revealed one is placed (the view clears revealed on a right tap)', () => {
    // The view keeps `revealed` until a right tap, which places the shown letter and clears it.
    const before = trainCard(p, placed(p, 2), opts({ revealed: true }));
    expect(before.cells[2]).toEqual({ ch: 'C', kind: 'next', ring: true });
    const after = trainCard(p, placed(p, 3), opts({ revealed: false }));
    expect(after.cells[2]).toEqual({ ch: '?', kind: 'unknown', ring: false });
    expect(after.status).toBe('Next letter: unknown');
  });

  it('works on lower-case runs', () => {
    const lower = train('nopqrst');
    expect(trainCard(lower, placed(lower, 2), opts({ revealed: true })).cells.map((x) => x.ch)).toEqual(['n', 'o', 'p']);
  });
});

describe('a finished run', () => {
  it('shows the run’s name and no cells, and an empty status line', () => {
    const p = train('ABCDE');
    for (const practice of [false, true]) {
      const c = trainCard(p, placed(p, 5), opts({ practice, revealed: true, strip: true }));
      expect(c.done).toBe('A to E');
      expect(c.cells).toEqual([]);
      expect(c.status).toBe('');
      expect(c.strip).toBe(false);
    }
  });

  it('spaces a Jumps run’s letters', () => {
    const j = train('ACFG', true);
    expect(trainCard(j, placed(j, 4), opts()).done).toBe('A C F G');
    expect(runName(j)).toBe('A C F G');
    expect(runName(train('ACFG'))).toBe('A to G');
  });
});

describe('Jumps levels on the card', () => {
  const j = train('ACFG', true);

  it('is wide, and shows "A C ?" after two right taps', () => {
    const c = trainCard(j, placed(j, 2), opts());
    expect(c.wide).toBe(true);
    expect(c.cells.map((x) => x.ch)).toEqual(['A', 'C', '?']);
  });

  it('shows the strip only after a hint, and never once done', () => {
    expect(trainCard(j, newFill(j), opts()).strip).toBe(false);
    expect(trainCard(j, newFill(j), opts({ strip: true })).strip).toBe(true);
    expect(trainCard(j, placed(j, 4), opts({ strip: true })).strip).toBe(false);
  });

  it('a plain train never shows the strip or goes wide', () => {
    const p = train('ABCDE');
    const c = trainCard(p, newFill(p), opts({ strip: true }));
    expect(c.strip).toBe(false);
    expect(c.wide).toBe(false);
  });

  it('lights exactly the run’s letters on the A to Z strip', () => {
    const strip = letterStrip(j);
    expect(strip.map((a) => a.ch).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    expect(strip.filter((a) => a.lit).map((a) => a.ch)).toEqual(['A', 'C', 'F', 'G']);
  });
});

describe('the real levels', () => {
  it('Level 2 at ages 5 to 6 starts with "?" and reads its run in the label', () => {
    const p = makePuzzles(1, 7)[0] as FillPrompt;
    expect(p.kind).toBe('train');
    expect(p.gaps).toBeUndefined();
    expect(trainCard(p, newFill(p), opts()).cells).toEqual([{ ch: '?', kind: 'unknown', ring: false }]);
  });

  it('every train level on Levels 1 to 6 keeps its label "X to Y"', () => {
    for (let level = 0; level < 6; level++) {
      expect(LEVELS[level].kind).toBe('train');
      for (const p of makePuzzles(level, 11) as FillPrompt[]) expect(p.label).toMatch(/^\w to \w$/);
    }
  });
});

describe('card sizes', () => {
  it('is a fixed 158px, and a train view needs room for it in place of the shrinking picture', () => {
    expect(TRAIN_CARD_H).toBe(158);
    const t = traySize(5, 390);
    expect(trainMinViewHeight(60, t) - minViewHeight(60, t)).toBe(158 - (80 + 10));
  });

  it('fits 26 strip cells across the card: 13px on a 390 phone, 21px on the tablet', () => {
    expect(stripCell(390)).toBe(13);
    expect(stripCell(596)).toBe(21);
    expect(stripCell(390) * 26).toBeLessThanOrEqual(390 - 32 - 16);
  });
});
