/**
 * Brick Escape's grid by device (P1 brief item 9): the phone keeps 304px, the tablet grows to 432px, and the
 * stage's free room can only make it smaller. All sizes are frame px.
 */
import { describe, expect, it } from 'vitest';
import { GRID_CAP, boardCell, boardGrid } from './size';

describe('the grid cap', () => {
  it('is 304 on the phone and 432 on the tablet', () => {
    expect(GRID_CAP).toEqual({ phone: 304, tablet: 432 });
  });

  it('with no room measured yet, gives the cap', () => {
    expect(boardGrid('phone', null)).toBe(304);
    expect(boardGrid('tablet', null)).toBe(432);
  });

  it('with plenty of room, gives the cap: the tablet stage at 834x1194 in every state', () => {
    // the stage's height term at 834x1194: counted 2 lines, sand 2 lines, counted 3 lines, sand 3 lines (brief 9)
    for (const h of [471, 461, 449, 440]) expect(boardGrid('tablet', { w: 552, h: h + 52 })).toBe(432);
    expect(boardGrid('phone', { w: 346, h: 600 })).toBe(302);
    expect(boardGrid('phone', { w: 400, h: 600 })).toBe(304);
  });

  it('a short room binds the height: the stage less the frame and its 8px bottom edge', () => {
    expect(boardGrid('tablet', { w: 552, h: 474 })).toBe(422);
    expect(boardGrid('phone', { w: 346, h: 300 })).toBe(248);
  });

  it('a narrow room binds the width: the stage less 22px of frame each side', () => {
    expect(boardGrid('tablet', { w: 400, h: 900 })).toBe(356);
    expect(boardGrid('phone', { w: 300, h: 900 })).toBe(256);
  });

  it('the boundary between the cap and the room is exact', () => {
    expect(boardGrid('tablet', { w: 476, h: 484 })).toBe(432);
    expect(boardGrid('tablet', { w: 475, h: 484 })).toBe(431);
    expect(boardGrid('tablet', { w: 476, h: 483 })).toBe(431);
  });
});

describe('one square', () => {
  it('on the tablet: 108, 72 and 54 for 4, 6 and 8 squares, so every grid is exactly 432', () => {
    expect(boardCell('tablet', null, 4)).toBe(108);
    expect(boardCell('tablet', null, 6)).toBe(72);
    expect(boardCell('tablet', null, 8)).toBe(54);
    for (const n of [4, 6, 8]) expect(boardCell('tablet', null, n) * n).toBe(432);
  });

  it('on the phone, unchanged: 76, 50 and 38', () => {
    expect(boardCell('phone', null, 4)).toBe(76);
    expect(boardCell('phone', null, 6)).toBe(50);
    expect(boardCell('phone', null, 8)).toBe(38);
  });

  it('in landscape the height can bind: an 8x8 square is 52 when the stage is 470 tall', () => {
    expect(boardCell('tablet', { w: 900, h: 470 }, 8)).toBe(52);
  });

  it('never goes under 24, however small the room', () => {
    expect(boardCell('phone', { w: 100, h: 100 }, 8)).toBe(24);
    expect(boardCell('tablet', { w: 0, h: 0 }, 6)).toBe(24);
    expect(boardCell('tablet', { w: -50, h: 20 }, 4)).toBe(24);
  });
});
