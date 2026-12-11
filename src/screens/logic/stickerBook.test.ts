/**
 * The sticker book by age (age-split brief, item 6): which stickers are in a child's book, the totals of 6.2 for
 * every band and after each game opens, an earned sticker of a hidden game, Show and Hide, and the numbers the
 * book and Home show. Players are built on the real progress store over in-memory storage; the screens are
 * server-rendered through App with a stand-in window that carries only the hash.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';
import { unlockPoints } from '../../games/access';
import { emptyState, findPlayer, progressStore, type AgeBand, type Player, type ProgressStore } from '../../shared/progress';
import { createProgressStore, type KeyValueStorage } from '../../shared/progress';
import { STICKERS, bookCount, bookStickers } from './stickers';

const NOW = new Date(2026, 11, 11, 12, 0).getTime();

function makeStore(band: AgeBand) {
  const data = new Map<string, string>();
  const storage: KeyValueStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  let n = 0;
  const store = createProgressStore({ storage, now: () => NOW, newId: () => `id-${++n}`, events: null });
  const id = store.addPlayer({ name: 'Leo', ageBand: band, color: 'orange' }).id;
  store.setActivePlayer(id);
  return { store, id, player: () => findPlayer(store.getState(), id)! };
}

/** Three stars on Brick Escape levels, one at a time, until the child has at least `target` points. */
function reach(store: ProgressStore, id: string, target: number) {
  for (let lv = 0; unlockPoints(findPlayer(store.getState(), id)) < target; lv++) store.recordStars('escape', lv, 3, id);
}

const DISCOVERIES = STICKERS.filter((s) => s.page === 'discoveries');
const gameStickers = (book: readonly { page: string }[]) => book.filter((s) => s.page === 'games').length;

describe('bookStickers and bookCount (6.1, 6.2)', () => {
  it('a new child of 3 to 4 has 27: the 15 stickers of the four start games and the 12 discoveries', () => {
    const { player } = makeStore('3-4');
    const book = bookStickers(player());
    expect(gameStickers(book)).toBe(15);
    expect(book.filter((s) => s.page === 'discoveries')).toHaveLength(12);
    expect(new Set(book.filter((s) => s.game).map((s) => s.game))).toEqual(new Set(['escape', 'letters', 'sorter', 'pattern']));
    expect(bookCount(player())).toEqual({ got: 0, total: 27 });
  });

  it.each([
    [25, 30],
    [55, 32],
    [90, 35],
    [130, 37],
    [175, 40],
  ])('at 3 to 4, reaching %i points makes the book %i', (points, total) => {
    const { store, id, player } = makeStore('3-4');
    reach(store, id, points);
    expect(bookCount(player()).total).toBe(total);
  });

  it.each(['5-6', '7-8', '9-10'] as const)('ages %s have all 40, Extra play games included', (band) => {
    const { player } = makeStore(band);
    expect(bookCount(player())).toEqual({ got: 0, total: 40 });
    expect(bookStickers(player()).map((s) => s.id)).toEqual(STICKERS.map((s) => s.id));
  });

  it('keeps the STICKERS order', () => {
    const { player } = makeStore('3-4');
    const order = STICKERS.map((s) => s.id);
    const ids = bookStickers(player()).map((s) => s.id);
    expect(ids).toEqual(order.filter((x) => ids.includes(x)));
  });

  it('the 12 discovery stickers are in every book, also when every game is hidden', () => {
    const { store, id, player } = makeStore('7-8');
    for (const g of ['escape', 'drop', 'letters', 'mixer', 'sorter', 'pattern', 'numbers', 'builder', 'math'] as const) store.setGameOverride(g, 'hide', id);
    const book = bookStickers(player());
    expect(book.map((s) => s.id)).toEqual(DISCOVERIES.map((s) => s.id));
    expect(bookCount(player())).toEqual({ got: 0, total: 12 });
  });

  it('an earned sticker of a hidden game stays in the book and counts in both numbers (6.4)', () => {
    const { store, id, player } = makeStore('3-4');
    store.awardSticker('d1', id);
    const book = bookStickers(player()).map((s) => s.id);
    expect(book).toContain('d1');
    expect(book).not.toContain('d2');
    expect(bookCount(player())).toEqual({ got: 1, total: 28 });
  });

  it('Hide takes a game’s unearned stickers out; an earned one stays', () => {
    const { store, id, player } = makeStore('3-4');
    store.awardSticker('s1', id);
    store.setGameOverride('sorter', 'hide', id);
    const book = bookStickers(player()).map((s) => s.id);
    expect(book).toContain('s1');
    expect(book).not.toContain('s2');
    expect(book).not.toContain('s3');
    expect(bookCount(player())).toEqual({ got: 1, total: 25 });
  });

  it('Show adds a waiting game’s stickers', () => {
    const { store, id, player } = makeStore('3-4');
    store.setGameOverride('drop', 'show', id);
    expect(bookCount(player()).total).toBe(30);
    expect(bookStickers(player()).map((s) => s.id)).toEqual(expect.arrayContaining(['d1', 'd2', 'd3']));
  });

  it('Hide at 7 to 8 takes the game out; Show at 9 to 10 changes nothing (Extra play already counts)', () => {
    const older = makeStore('7-8');
    older.store.setGameOverride('math', 'hide', older.id);
    expect(bookCount(older.player()).total).toBe(38);
    const oldest = makeStore('9-10');
    oldest.store.setGameOverride('sorter', 'show', oldest.id);
    expect(bookCount(oldest.player()).total).toBe(40);
  });

  it('no player: the whole set and nothing got', () => {
    expect(bookStickers(null)).toHaveLength(STICKERS.length);
    expect(bookCount(null)).toEqual({ got: 0, total: 40 });
  });
});

/* ---------- The book and Home for Leo after his first new game (the boards' sample) ---------- */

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

/** Leo, 4: Pattern Train 1 to 3 (3, 3, 3), Shape Sorter 1 to 3 (3, 2, 3), Letter Builder 1 (2), Train and Star earned. */
function leo(): Player {
  progressStore.replace(emptyState());
  const p = progressStore.addPlayer({ name: 'Leo', ageBand: '3-4', color: 'orange' });
  progressStore.setActivePlayer(p.id);
  [3, 3, 3].forEach((s, lv) => progressStore.recordStars('pattern', lv, s, p.id));
  [3, 2, 3].forEach((s, lv) => progressStore.recordStars('sorter', lv, s, p.id));
  progressStore.recordStars('letters', 0, 2, p.id);
  progressStore.awardSticker('p1', p.id);
  progressStore.awardSticker('s1', p.id);
  return findPlayer(progressStore.getState(), p.id)!;
}

afterEach(() => vi.unstubAllGlobals());

describe('what Leo sees (6.3, 4.4)', () => {
  it('Leo has 29 points, 19 stars and 2 of 30 stickers: his five games and the discoveries', () => {
    const p = leo();
    expect(unlockPoints(p)).toBe(29);
    expect(bookCount(p)).toEqual({ got: 2, total: 30 });
    expect(gameStickers(bookStickers(p))).toBe(18);
  });

  it('the book says "2 of 30 stickers" and draws 18 slots on the Games page', () => {
    leo();
    const html = decode(renderAt('#/stickers'));
    expect(html).toContain('2 of 30 stickers');
    expect(html.match(/class="sc-slot"/g)).toHaveLength(18);
    expect(html).not.toContain('Every sticker found!');
  });

  it('Home’s line says "19 stars · 2/30 stickers" and its name the same numbers', () => {
    leo();
    const html = decode(renderAt('#/'));
    expect(html).toContain('19 stars · 2/30 stickers');
    expect(html).toContain('aria-label="19 stars and 2 of 30 stickers. Open the sticker book"');
  });

  it('"Every sticker found!" shows when every sticker in the child’s own book is earned', () => {
    progressStore.replace(emptyState());
    const p = progressStore.addPlayer({ name: 'Leo', ageBand: '3-4', color: 'orange' });
    progressStore.setActivePlayer(p.id);
    for (const s of bookStickers(findPlayer(progressStore.getState(), p.id))) progressStore.awardSticker(s.id, p.id);
    const html = decode(renderAt('#/stickers'));
    expect(html).toContain('27 of 27 stickers');
    expect(html).toContain('Every sticker found!');
  });
});
