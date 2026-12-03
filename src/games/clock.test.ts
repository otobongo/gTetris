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
