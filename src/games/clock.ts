import type { AgeBand } from '../shared/progress';

/**
 * The clock by age (decision 6), one table for Brick Escape, Brick Drop and Settings. Ages 3 to 6 play
 * with the sand timer, which never ends a game or costs a star; from age 7 the clock counts down, and
 * running out caps the level at 2 stars. The band boundary is 6/7.
 */

/** Clock factor by age band (decision 6): 0 means the sand timer, which never costs a star. */
export const CLOCK_FACTOR: Record<AgeBand, number> = { '3-4': 0, '5-6': 0, '7-8': 1.5, '9-10': 1 };

/** The sand runs over the base time times this, for every band with factor 0 (the slowest factor there is). */
export const SAND_FACTOR = 2;
