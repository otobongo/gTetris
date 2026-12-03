/**
 * The Brick Escape grid size by device (P1 brief item 9). The phone keeps its 304px grid. On the tablet the
 * cap is 432: it fits the stage in every state at 834x1194, so the board never changes size inside a puzzle
 * when the help line wraps differently, and it divides by 4, 6 and 8, so every level's grid is the same size.
 */
export const GRID_CAP = { phone: 304, tablet: 432 } as const;

/** The grid in frame px: the stage less the frame (22 px each side) and its 8 px bottom edge, capped by device. */
export const boardGrid = (mode: 'phone' | 'tablet', room: { w: number; h: number } | null): number =>
  room ? Math.min(GRID_CAP[mode], room.w - 44, room.h - 52) : GRID_CAP[mode];

/** One square in frame px: the grid split over the longer side, never under 24. */
export const boardCell = (mode: 'phone' | 'tablet', room: { w: number; h: number } | null, n: number): number =>
  Math.max(24, Math.floor(boardGrid(mode, room) / n));
