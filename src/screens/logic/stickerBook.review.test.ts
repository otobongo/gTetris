/**
 * Review of the sticker book by age (age-split brief, item 6), beside stickerBook.test.ts: the total one point
 * below and exactly at the first threshold, a game kept by its stars, a band change and back, Hide on an Extra
 * play game, and what the book draws for an earned sticker of a hidden game (its slot in colour, no outline of
 * that game's missing stickers, and the page line over the book's own stickers).
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { unlockPoints } from '../../games/access';
import { emptyState, findPlayer, progressStore, type AgeBand, type Player } from '../../shared/progress';
import { STICKERS, bookCount, bookStickers } from './stickers';

function renderAt(hash: string): string {
  vi.stubGlobal('window', {
    location: { hash, pathname: '/', search: '', replace: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    innerWidth: 390,
    innerHeight: 844,
    setTimeout: () => 0,
    clearTimeout: () => {},
  });
  return renderToString(createElement(App));
}
const decode = (html: string) => html.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
/** The accessible names of the slots drawn on the open page. */
const slots = (html: string) => [...html.matchAll(/<button type="button" class="sc-slot" aria-haspopup="dialog" aria-label="([^"]+)"/g)].map((m) => m[1]);

let kid: Player;
function child(band: AgeBand) {
  progressStore.replace(emptyState());
  kid = progressStore.addPlayer({ name: 'Leo', ageBand: band, color: 'orange' });
  progressStore.setActivePlayer(kid.id);
}
const me = () => findPlayer(progressStore.getState(), kid.id)!;
const points = () => unlockPoints(me());

/** Exactly `target` points (51 at most), one star at a time, on levels that never finish a chapter. */
function pointsTo(target: number) {
  const slots: [string, number][] = [
    ...[0, 1, 2, 3, 4, 5].map((lv): [string, number] => ['letters', lv]),
    ...[3, 4, 5, 6, 7].map((lv): [string, number] => ['pattern', lv]),
    ...[0, 1, 3, 4, 6, 7].map((lv): [string, number] => ['sorter', lv]),
  ];
  for (let s = 1; s <= 3; s++) {
    for (const [game, lv] of slots) {
      if (points() >= target) break;
      progressStore.recordStars(game, lv, s, kid.id);
    }
  }
  expect(points()).toBe(target);
}

afterEach(() => vi.unstubAllGlobals());

describe('the book’s total around the first threshold (6.2)', () => {
  it('24 points: 27, Color Mixer’s stickers are not in yet', () => {
    child('3-4');
    pointsTo(24);
    expect(bookCount(me()).total).toBe(27);
    expect(bookStickers(me()).map((s) => s.id)).not.toContain('m1');
  });

  it('exactly 25 points: 30, with Paint pot, Paintbrush and Rainbow', () => {
    child('3-4');
    pointsTo(25);
    expect(bookCount(me()).total).toBe(30);
    expect(bookStickers(me()).map((s) => s.id)).toEqual(expect.arrayContaining(['m1', 'm2', 'm3']));
  });

  it('a star in Brick Drop at 3 points keeps it on Home, so its three stickers are in the book: 30', () => {
    child('3-4');
    progressStore.recordStars('drop', 0, 1, kid.id);
    expect(points()).toBe(3);
    expect(bookCount(me()).total).toBe(30);
    expect(bookStickers(me()).map((s) => s.id)).toEqual(expect.arrayContaining(['d1', 'd2', 'd3']));
  });
});

describe('a band change and Extra play', () => {
  it('3 to 4 has 27; up to 5 to 6 has 40; back to 3 to 4 has 27 again, and an earned Brick Drop sticker stays all the way', () => {
    child('3-4');
    progressStore.awardSticker('d2', kid.id);
    expect(bookCount(me())).toEqual({ got: 1, total: 28 });
    progressStore.updatePlayer(kid.id, { ageBand: '5-6' });
    expect(bookCount(me())).toEqual({ got: 1, total: 40 });
    progressStore.updatePlayer(kid.id, { ageBand: '3-4' });
    expect(bookCount(me())).toEqual({ got: 1, total: 28 });
    expect(bookStickers(me()).map((s) => s.id)).toContain('d2');
  });

  it('Hide on an Extra play game at 9 to 10 takes its unearned stickers out', () => {
    child('9-10');
    progressStore.setGameOverride('numbers', 'hide', kid.id);
    expect(bookCount(me()).total).toBe(STICKERS.length - STICKERS.filter((s) => s.game === 'numbers').length);
    expect(bookStickers(me()).map((s) => s.id)).not.toContain('n1');
  });
});

describe('what the book draws (6.3, 6.4)', () => {
  it('a new child of 3 to 4: 15 outlines on the Games page, none of a hidden game, and "0 of 27 stickers"', () => {
    child('3-4');
    const html = decode(renderAt('#/stickers'));
    expect(html).toContain('0 of 27 stickers');
    const names = slots(html);
    expect(names).toHaveLength(15);
    for (const game of ['Color Mixer', 'Number Line-up', 'Picture Builder', 'Brick Calculator', 'Brick Drop']) {
      expect(names).not.toContain(`Sticker not found yet, from ${game}`);
    }
  });

  it('an earned Brick Drop sticker while Brick Drop is hidden: its slot shows by name, the other two are left out', () => {
    child('3-4');
    progressStore.awardSticker('d1', kid.id);
    progressStore.markStickersSeen(kid.id);
    const html = decode(renderAt('#/stickers'));
    expect(html).toContain('1 of 28 stickers');
    const names = slots(html);
    expect(names).toHaveLength(16);
    expect(names).toContain('Tiny tower');
    expect(names.filter((n) => n === 'Sticker not found yet, from Brick Drop')).toHaveLength(0);
    expect(html).toContain('1 of 16 on this page');
  });

  it('Home and the book give the same numbers after Hide on a start game', () => {
    child('3-4');
    progressStore.awardSticker('s1', kid.id);
    progressStore.setGameOverride('sorter', 'hide', kid.id);
    expect(decode(renderAt('#/stickers'))).toContain('1 of 25 stickers');
    expect(decode(renderAt('#/'))).toContain('1/25 stickers');
  });
});
