/**
 * The clock by age (P1 brief item 6, decision 6): one table for Brick Escape, Brick Drop and Settings. Ages 3
 * to 6 get the sand timer over the base time x 2, which never ends a game or costs a star; from age 7 the clock
 * counts down. The band boundary is 6/7.
 */
import { describe, expect, it } from 'vitest';
import { AGE_BANDS } from '../shared/progress';
import { timerText } from '../screens/Settings';
import { CLOCK_FACTOR, SAND_FACTOR } from './clock';
import { STAGES } from './drop/stages';
import { AGE_FACTOR, ranOut, timerPlan } from './drop/timer';
import { ageFactor, clockFor } from './slide/SlideGame';

describe('the one table', () => {
  it('gives ages 3 to 6 factor 0 (the sand timer), 7 to 8 x1.5 and 9 to 10 x1; the sand runs at x2', () => {
    expect(CLOCK_FACTOR).toEqual({ '3-4': 0, '5-6': 0, '7-8': 1.5, '9-10': 1 });
    expect(SAND_FACTOR).toBe(2);
  });

  it('is the table both games read', () => {
    for (const band of AGE_BANDS) {
      expect(ageFactor(band), band).toBe(CLOCK_FACTOR[band]);
      expect(AGE_FACTOR[band], band).toBe(CLOCK_FACTOR[band]);
    }
  });
});

describe('Brick Escape at the 6/7 boundary', () => {
  it('ages 5 to 6 in Auto get the sand timer over the base time x 2; 7 to 8 a counted clock at x1.5', () => {
    expect(clockFor(45, '5-6', 'auto')).toEqual({ kind: 'relaxed', seconds: 90, factor: 0 });
    expect(clockFor(45, '3-4', 'auto')).toEqual({ kind: 'relaxed', seconds: 90, factor: 0 });
    expect(clockFor(45, '7-8', 'auto')).toEqual({ kind: 'counted', seconds: 68, factor: 1.5 });
    expect(clockFor(45, '9-10', 'auto')).toEqual({ kind: 'counted', seconds: 45, factor: 1 });
  });

  it('keeps the same allowance at 5 to 6 as the old countdown, now as sand', () => {
    for (const base of [30, 45, 60, 75]) expect(clockFor(base, '5-6', 'auto').seconds).toBe(base * 2);
  });

  it('leaves Relaxed and Off as they were at every age', () => {
    for (const band of AGE_BANDS) {
      expect(clockFor(45, band, 'off'), band).toEqual({ kind: 'off', seconds: 0, factor: CLOCK_FACTOR[band] });
      expect(clockFor(45, band, 'relaxed').kind, band).toBe('relaxed');
    }
    expect(clockFor(45, '9-10', 'relaxed').seconds).toBe(45);
    expect(clockFor(45, '5-6', 'relaxed').seconds).toBe(90);
  });

  it('never gives ages 3 to 6 a counted clock, in any mode', () => {
    for (const band of ['3-4', '5-6'] as const) for (const mode of ['auto', 'relaxed', 'off'] as const) expect(clockFor(45, band, mode).kind).not.toBe('counted');
  });
});

describe('Brick Drop at the 6/7 boundary', () => {
  const stage = STAGES[0];
  const base = stage.goalRows * 15;

  it('ages 5 to 6 in Auto get the sand over the base time x 2; 7 to 8 a countdown at x1.5', () => {
    expect(timerPlan(stage, 'auto', '5-6')).toEqual({ kind: 'relaxed', seconds: base * 2 });
    expect(timerPlan(stage, 'auto', '3-4')).toEqual({ kind: 'relaxed', seconds: base * 2 });
    expect(timerPlan(stage, 'auto', '7-8')).toEqual({ kind: 'countdown', seconds: Math.round(base * 1.5) });
  });

  it('never runs out at ages 5 to 6, however long the puzzle takes', () => {
    const plan = timerPlan(stage, 'auto', '5-6');
    for (const t of [0, base, base * 2, base * 2 + 1, 10_000]) expect(ranOut(plan, t)).toBe(false);
  });

  it('runs out at 7 to 8 once the countdown ends, and not a second before', () => {
    const plan = timerPlan(stage, 'auto', '7-8');
    const secs = Math.round(base * 1.5);
    expect(ranOut(plan, secs - 1)).toBe(false);
    expect(ranOut(plan, secs)).toBe(true);
  });
});

describe('every band in every mode, in both games', () => {
  // Escape's base seconds, and the Drop stage whose goal rows give the same base time (3 rows x 15 s = 45 s)
  const BASE = 45;
  const drop = { goalRows: 3 };
  type Row = { kind: 'off' | 'sand' | 'counted'; seconds: number };
  const TABLE: Record<(typeof AGE_BANDS)[number], Record<'auto' | 'relaxed' | 'off', Row>> = {
    '3-4': { auto: { kind: 'sand', seconds: 90 }, relaxed: { kind: 'sand', seconds: 90 }, off: { kind: 'off', seconds: 0 } },
    '5-6': { auto: { kind: 'sand', seconds: 90 }, relaxed: { kind: 'sand', seconds: 90 }, off: { kind: 'off', seconds: 0 } },
    '7-8': { auto: { kind: 'counted', seconds: 68 }, relaxed: { kind: 'sand', seconds: 68 }, off: { kind: 'off', seconds: 0 } },
    '9-10': { auto: { kind: 'counted', seconds: 45 }, relaxed: { kind: 'sand', seconds: 45 }, off: { kind: 'off', seconds: 0 } },
  };

  for (const band of AGE_BANDS)
    for (const mode of ['auto', 'relaxed', 'off'] as const) {
      const row = TABLE[band][mode];
      it(`ages ${band}, ${mode}: ${row.kind === 'off' ? 'no timer' : `${row.kind} over ${row.seconds} s`} in Brick Escape and Brick Drop alike`, () => {
        const esc = clockFor(BASE, band, mode);
        const plan = timerPlan(drop, mode, band);
        expect(esc.kind).toBe(row.kind === 'sand' ? 'relaxed' : row.kind);
        expect(plan.kind).toBe(row.kind === 'sand' ? 'relaxed' : row.kind === 'counted' ? 'countdown' : 'off');
        expect(esc.seconds).toBe(row.seconds);
        expect(esc.factor).toBe(CLOCK_FACTOR[band]);
        if (plan.kind !== 'off') expect(plan.seconds).toBe(row.seconds);
        // only a counted clock ever runs out, and only once its time is used up
        for (const t of [0, row.seconds - 1, row.seconds, row.seconds * 3]) expect(ranOut(plan, t)).toBe(row.kind === 'counted' && t >= row.seconds);
      });
    }

  it('the boundary is between 6 and 7: the last sand band and the first counted band sit side by side', () => {
    const order = AGE_BANDS.map((b) => clockFor(BASE, b, 'auto').kind);
    expect(order).toEqual(['relaxed', 'relaxed', 'counted', 'counted']);
    expect(AGE_BANDS.map((b) => timerPlan(drop, 'auto', b).kind)).toEqual(['relaxed', 'relaxed', 'countdown', 'countdown']);
    expect(AGE_BANDS.map((b) => CLOCK_FACTOR[b] === 0)).toEqual([true, true, false, false]);
  });

  it('every Drop stage gives ages 3 to 6 sand over twice its base time, never a countdown', () => {
    for (const s of STAGES)
      for (const band of ['3-4', '5-6'] as const) {
        const plan = timerPlan(s, 'auto', band);
        expect(plan).toEqual({ kind: 'relaxed', seconds: Math.round(s.goalRows * 15 * SAND_FACTOR) });
        expect(ranOut(plan, 1_000_000)).toBe(false);
      }
  });
});

describe('Settings: the line under the game timer', () => {
  const SAND_AUTO = 'Ages 3 to 6 get a gentle sand timer. It never ends a game or costs a star.';
  const RELAXED = 'A gentle sand timer for fun. It never ends a game or costs a star.';

  it('Auto at ages 3 to 4 and 5 to 6 names the sand timer', () => {
    expect(timerText('auto', '3-4', 'Leo')).toBe(SAND_AUTO);
    expect(timerText('auto', '5-6', 'Maya')).toBe(SAND_AUTO);
  });

  it('Auto from 7 to 8 is unchanged: the level times the child’s factor, at most 2 stars', () => {
    expect(timerText('auto', '7-8', 'Maya')).toBe(
      "Time is set by the level (harder levels get more) times Maya's age factor (x1.5). Running out never ends the game. The level can then get at most 2 stars.",
    );
    expect(timerText('auto', '9-10', 'Ana')).toContain("Ana's age factor (x1).");
  });

  it('Relaxed keeps its line at every age, and Off its own', () => {
    for (const band of AGE_BANDS) {
      expect(timerText('relaxed', band, 'Maya')).toBe(RELAXED);
      expect(timerText('off', band, 'Maya')).toBe('No timer at all. Stars come from moves and mistakes only.');
    }
  });

  it('has no em or en dashes', () => {
    for (const band of AGE_BANDS) for (const mode of ['auto', 'relaxed', 'off'] as const) expect(timerText(mode, band, 'Maya')).not.toMatch(/[–—]/);
  });
});
