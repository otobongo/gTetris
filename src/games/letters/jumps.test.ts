/**
 * Jumps and Big jumps (critique P1 item 12, owner answers 1 to 3 and 8): two train levels with uneven gaps,
 * Levels 25 and 26 in a fifth chapter "Letter jumps", after every saved level, so Levels 1 to 24 keep their
 * numbers, puzzles and stars. No age rule, no new sticker. Big jumps' first run is AEIPW.
 */
import { describe, expect, it } from 'vitest';
import { STICKERS } from '../../screens/logic/stickers';
import { lettersSet } from '../run';
import { currentLevel } from '../meta';
import { letterColor } from './data';
import { CHAPTERS, LEVELS, chapterOf, isSpelling, makePuzzles, trainRunLength, type FillPrompt, type LevelDef } from './levels';
import { meta } from './meta';
import { GAP_LINE, solvedLine } from './copy';

const JUMPS = ['ACFG', 'DFGJ', 'KMNQ', 'RSUX', 'HKLN', 'TWYZ'];
const BIG_JUMPS = ['AEIPW', 'BGMRY', 'CHLRW', 'DJOTZ', 'BFLQX', 'CJNTX'];

const steps = (run: string) => run.split('').slice(1).map((c, i) => c.charCodeAt(0) - run.charCodeAt(i));
type TrainDef = Extract<LevelDef, { kind: 'train' }>;

describe('the two levels', () => {
  it('are Levels 25 and 26, with exactly these runs', () => {
    expect(LEVELS[24]).toEqual({ kind: 'train', name: 'Jumps', from: 'A', to: 'Z', runs: JUMPS });
    expect(LEVELS[25]).toEqual({ kind: 'train', name: 'Big jumps', from: 'A', to: 'Z', runs: BIG_JUMPS });
    expect(LEVELS).toHaveLength(26);
  });

  it('Big jumps starts with AEIPW (owner answer 8), never AEIQW', () => {
    const big = LEVELS[25] as TrainDef;
    expect(big.runs![0]).toBe('AEIPW');
    expect(big.runs).not.toContain('AEIQW');
  });

  it('Jumps: each run has 4 letters whose steps are 1, 2 and 3, once each', () => {
    for (const run of JUMPS) {
      expect(run, run).toHaveLength(4);
      expect([...steps(run)].sort(), run).toEqual([1, 2, 3]);
    }
  });

  it('Big jumps: each run has 5 letters, every step 4 to 8, from A to D up to W to Z', () => {
    for (const run of BIG_JUMPS) {
      expect(run, run).toHaveLength(5);
      for (const s of steps(run)) {
        expect(s, run).toBeGreaterThanOrEqual(4);
        expect(s, run).toBeLessThanOrEqual(8);
      }
      expect('ABCD', run).toContain(run[0]);
      expect('WXYZ', run).toContain(run[run.length - 1]);
    }
    expect(steps('AEIPW')).toEqual([4, 4, 7, 7]);
  });

  it('every run is in ABC order, upper case, and all 12 differ', () => {
    for (const run of [...JUMPS, ...BIG_JUMPS]) {
      expect(run).toMatch(/^[A-Z]+$/);
      expect(steps(run).every((s) => s > 0), run).toBe(true);
    }
    expect(new Set([...JUMPS, ...BIG_JUMPS]).size).toBe(12);
  });

  it('no two neighbouring letters in a run share a brick colour', () => {
    for (const run of [...JUMPS, ...BIG_JUMPS]) {
      for (let i = 1; i < run.length; i++) expect(letterColor(run[i]), `${run} at ${i}`).not.toBe(letterColor(run[i - 1]));
    }
  });

  it('are not spelling levels, and the run length is the run’s own', () => {
    expect(isSpelling(24)).toBe(false);
    expect(isSpelling(25)).toBe(false);
    expect(trainRunLength(LEVELS[24] as TrainDef)).toBe(4);
    expect(trainRunLength(LEVELS[25] as TrainDef)).toBe(5);
  });
});

describe('their puzzles', () => {
  for (const [level, runs] of [
    [24, JUMPS],
    [25, BIG_JUMPS],
  ] as const) {
    it(`Level ${level + 1} gives the runs in order, with gaps, "first to last" labels and scrambled trays`, () => {
      for (const seed of [1, 42, 2024, 987654]) {
        const ps = makePuzzles(level, seed) as FillPrompt[];
        expect(ps).toHaveLength(6);
        ps.forEach((p, k) => {
          expect(p.kind).toBe('train');
          expect(p.cells.join('')).toBe(runs[k]);
          expect(p.gaps).toBe(true);
          expect(p.guide).toBe(false);
          expect(p.given.every((g) => !g)).toBe(true);
          expect(p.label).toBe(`${runs[k][0]} to ${runs[k][runs[k].length - 1]}`);
          const tray = p.tray.map((t) => t.ch);
          expect([...tray].sort().join('')).toBe(runs[k]);
          expect(tray.join(''), `seed ${seed}, puzzle ${k}`).not.toBe(runs[k]);
          expect(new Set(p.tray.map((t) => t.id)).size).toBe(p.tray.length);
        });
      }
    });

    it(`Level ${level + 1} shows the same puzzles for the same seed, so a resumed level matches`, () => {
      expect(makePuzzles(level, 77)).toEqual(makePuzzles(level, 77));
      // Another seed only reorders trays: the runs stay.
      const a = (makePuzzles(level, 77) as FillPrompt[]).map((p) => p.cells.join(''));
      const b = (makePuzzles(level, 78) as FillPrompt[]).map((p) => p.cells.join(''));
      expect(a).toEqual(b);
    });
  }

  it('labels read first to last: "A to G" for ACFG, "A to W" for AEIPW', () => {
    expect((makePuzzles(24, 3)[0] as FillPrompt).label).toBe('A to G');
    expect((makePuzzles(25, 3)[0] as FillPrompt).label).toBe('A to W');
  });

  it('the solved line spaces the run’s letters; the help line is the gap line', () => {
    expect(solvedLine(makePuzzles(24, 3)[0])).toBe('A C F G, all in order.');
    expect(solvedLine(makePuzzles(25, 3)[0])).toBe('A E I P W, all in order.');
    expect(GAP_LINE).toBe('Tap them in ABC order. Some letters are missing.');
  });
});

describe('the fifth chapter, and saved progress on Levels 1 to 24', () => {
  it('splits the 26 levels exactly, with "Letter jumps" last at 24, count 2', () => {
    let at = 0;
    for (const c of CHAPTERS) {
      expect(c.start).toBe(at);
      at += c.count;
    }
    expect(at).toBe(26);
    expect(CHAPTERS[4]).toEqual({ title: 'Letter jumps', note: 'some letters are missing', start: 24, count: 2 });
    expect(chapterOf(24).title).toBe('Letter jumps');
    expect(chapterOf(25).title).toBe('Letter jumps');
    expect(meta.levelCount).toBe(26);
    expect(meta.chapters.map((c) => c.title)).toEqual(['Alphabet Train', 'Big and small', 'First sounds', 'Spell it', 'Letter jumps']);
  });

  it('keeps Levels 1 to 24 where they were, so stored stars stay on their levels', () => {
    expect(LEVELS.slice(0, 24).map((d) => d.name)).toEqual([
      'A to E', 'A to J', 'A to O', 'A to Z', 'a to m', 'n to z', 'Missing letters',
      '3 pairs', '4 pairs', '6 pairs', 'b d p q',
      'Pick of 3', 'More words', 'Pick of 4', 'Small letters',
      'Easy words, with help', 'Easy words', 'More easy words', 'Next words, with help', 'Next words', 'More next words', 'Longer words, with help', 'Longer words', 'Master builder',
    ]);
    expect(CHAPTERS.slice(0, 4).map((c) => [c.start, c.count])).toEqual([[0, 7], [7, 4], [11, 4], [15, 9]]);
    // A to Z keeps its seeded runs, with no fixed runs and no gaps.
    for (const p of makePuzzles(3, 5) as FillPrompt[]) expect(p.gaps).toBeUndefined();
    expect((LEVELS[3] as TrainDef).runs).toBeUndefined();
  });

  it('raises no set version, so runs saved on Levels 1 to 24 resume as they were', () => {
    expect(lettersSet('5-6')).toBe('letters:1:5-6');
  });

  it('a child with stars on all 24 levels now goes on to Level 25; with all 26, the game is finished', () => {
    const stars = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 3]));
    expect(currentLevel(meta, { unlocked: 24, stars: stars(24), best: {} })).toBe(24);
    expect(currentLevel(meta, { unlocked: 25, stars: stars(25), best: {} })).toBe(25);
    expect(currentLevel(meta, { unlocked: 25, stars: stars(26), best: {} })).toBeNull();
    // A child's Level 5 stars (a to m) stay on a to m.
    expect(LEVELS[4].name).toBe('a to m');
  });

  it('every band meets the jumps in order: no start level points at them', () => {
    for (const band of ['3-4', '5-6', '7-8', '9-10'] as const) expect(currentLevel(meta, { unlocked: 0, stars: {}, best: {} }, band)).toBe(0);
  });

  it('adds no sticker for the fifth chapter: Letter Builder keeps its four', () => {
    expect(STICKERS.filter((s) => s.game === 'letters').map((s) => s.id)).toEqual(['l1', 'l2', 'l3', 'l4']);
  });
});
