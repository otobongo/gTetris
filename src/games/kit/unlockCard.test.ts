/**
 * The new-game moment in the kit games (age-split brief 3.1 to 3.6): the hook keeps the player from just before
 * the level's last save and the player after it, and a finish that opens a game names it on the card with
 * "Play <game>" and "Back to games". The hook runs in a real React root so its effects run; the page, the window
 * and the clock are stand-ins, as in useLevelRun.r2.test.ts. The progress store is the real one on in-memory
 * storage.
 */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProgressStore, findPlayer, type AgeBand, type KeyValueStorage, type ProgressStore } from '../../shared/progress';
import { LEVEL_CARD_DELAY_MS, type LevelCardProps } from '../../shared/ui/LevelCard';
import { unlockPoints } from '../access';
import { meta as sorterMeta } from '../sorter/meta';
import { sorterSet } from '../run';
import { BACK_TO_GAMES, GAME_DONE_TITLE, levelDoneTitle, playLabel } from './copy';
import type { KitGame, LevelRunApi } from './levelRun';
import { useLevelRun } from './useLevelRun';

const NOW = new Date(2026, 11, 11, 12, 0).getTime();
const SORTER: KitGame<number> = { id: 'sorter', meta: sorterMeta, title: 'Shape Sorter', set: () => sorterSet(), seed: 'fixed', puzzle: (_l, n) => n };

const doc = { visibilityState: 'visible', addEventListener() {}, removeEventListener() {}, activeElement: null, body: null, defaultView: null as unknown };
const win = {
  event: undefined,
  document: doc,
  innerWidth: 390,
  innerHeight: 844,
  HTMLIFrameElement: class {},
  addEventListener() {},
  removeEventListener() {},
  setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
  clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
  clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
};
doc.defaultView = win;

beforeEach(() => {
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', doc);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
});

const roots: (() => void)[] = [];
afterEach(() => {
  roots.splice(0).forEach((unmount) => unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function mount<T>(use: () => T) {
  let latest: T | undefined;
  function Probe() {
    latest = use();
    return null;
  }
  const container = { nodeType: 1, nodeName: 'DIV', tagName: 'DIV', namespaceURI: 'http://www.w3.org/1999/xhtml', ownerDocument: doc, textContent: '', addEventListener() {}, removeEventListener() {} };
  const root = createRoot(container as unknown as Element);
  act(() => root.render(createElement(Probe)));
  roots.push(() => act(() => root.unmount()));
  return {
    get current(): T {
      return latest as T;
    },
  };
}

function makeStore(band: AgeBand) {
  const data = new Map<string, string>();
  const storage: KeyValueStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  let n = 0;
  const store = createProgressStore({ storage, now: () => NOW, newId: () => `id-${++n}`, events: null });
  const id = store.addPlayer({ name: 'Leo', ageBand: band, color: 'orange' }).id;
  store.setActivePlayer(id);
  return { store, id };
}

/** Leo's 21 points: Pattern Train Levels 1 to 3 at 3 stars (a chapter), Shape Sorter 1 and 2 (3, 2), Letter Builder 1 (2). */
function leoAt21(store: ProgressStore, id: string) {
  [3, 3, 3].forEach((s, lv) => store.recordStars('pattern', lv, s, id));
  store.recordStars('sorter', 0, 3, id);
  store.recordStars('sorter', 1, 2, id);
  store.recordStars('letters', 0, 2, id);
  expect(unlockPoints(findPlayer(store.getState(), id))).toBe(21);
}

const play = (level: number, store: ProgressStore) =>
  mount<LevelRunApi<number>>(() => useLevelRun(SORTER, level, { store, newSeed: () => 31, breakBefore: () => false, go: () => {} }));
const tap = (fn: () => void) => act(fn);
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Solve four puzzles, then wait for the level card. */
function finishLevel(h: { current: LevelRunApi<number> }): LevelCardProps {
  for (let i = 0; i < 4; i++) {
    tap(() => h.current.solve());
    if (i < 3) tap(() => h.current.next());
  }
  wait(LEVEL_CARD_DELAY_MS);
  expect(h.current.card).not.toBeNull();
  return h.current.card!;
}

describe('a kit level that opens a game (age-split item 3)', () => {
  it('Leo, 3 to 4, at 21 points finishes Shape Sorter Level 3: the card names Color Mixer, with Play Color Mixer first', () => {
    const { store, id } = makeStore('3-4');
    leoAt21(store, id);
    const card = finishLevel(play(2, store));
    expect(card.title).toBe(levelDoneTitle(3));
    expect(card.newGames?.line).toBe('New game: Color Mixer!');
    expect(card.primary).toEqual({ label: 'Play Color Mixer', href: '#/game/mixer' });
    expect(card.secondary).toEqual({ label: BACK_TO_GAMES, href: '#/' });
    expect(card.celebrate).toBe('level');
    // The sticker of the chapter the level finished stays on the same card.
    expect(card.sticker?.name).toBe('Star');
    // The art is Color Mixer's Home art, once.
    const art = renderToStaticMarkup(createElement('div', null, card.newGames!.art as never));
    expect(art.match(/class="sc-art"/g)).toHaveLength(1);
    expect(unlockPoints(findPlayer(store.getState(), id))).toBeGreaterThanOrEqual(25);
  });

  it('closing that card keeps "Play Level 4" one tap away in the controls slot', () => {
    const { store, id } = makeStore('3-4');
    leoAt21(store, id);
    const h = play(2, store);
    finishLevel(h);
    tap(() => h.current.card!.onClose());
    expect(h.current.card).toBeNull();
    expect(h.current.finish?.next).toBe(3);
  });

  it('the same finish at 0 points opens nothing: "Play Level 4" and no row', () => {
    const { store, id } = makeStore('3-4');
    store.recordStars('sorter', 0, 3, id);
    store.recordStars('sorter', 1, 2, id);
    const card = finishLevel(play(2, store));
    expect(card.primary.label).toBe(playLabel(4));
    expect(card.secondary?.label).toBe(BACK_TO_GAMES);
    expect(Reflect.has(card, 'newGames')).toBe(false);
  });

  it('a crossing on the game’s last level: the game-done card gets both buttons', () => {
    const { store, id } = makeStore('3-4');
    for (let lv = 0; lv < sorterMeta.levelCount - 1; lv++) store.recordStars('sorter', lv, 1, id);
    store.recordStars('pattern', 0, 1, id);
    expect(unlockPoints(findPlayer(store.getState(), id))).toBeLessThan(25);
    const card = finishLevel(play(sorterMeta.levelCount - 1, store));
    expect(card.title).toBe(GAME_DONE_TITLE);
    expect(card.celebrate).toBe('game');
    expect(card.newGames?.line).toBe('New game: Color Mixer!');
    expect(card.primary).toEqual({ label: 'Play Color Mixer', href: '#/game/mixer' });
    expect(card.secondary).toEqual({ label: BACK_TO_GAMES, href: '#/' });
  });

  it('the game-done card with nothing opened keeps its one button', () => {
    const { store, id } = makeStore('5-6');
    for (let lv = 0; lv < sorterMeta.levelCount - 1; lv++) store.recordStars('sorter', lv, 1, id);
    const card = finishLevel(play(sorterMeta.levelCount - 1, store));
    expect(card.primary).toEqual({ label: BACK_TO_GAMES, href: '#/' });
    expect(Reflect.has(card, 'secondary')).toBe(false);
    expect(Reflect.has(card, 'newGames')).toBe(false);
  });

  it('a child of 5 to 6 already has every game: no row', () => {
    const { store, id } = makeStore('5-6');
    leoAt21(store, id);
    const card = finishLevel(play(2, store));
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(card.primary.label).toBe(playLabel(4));
  });

  it('Color Mixer set to Show is already on Home: no row', () => {
    const { store, id } = makeStore('3-4');
    leoAt21(store, id);
    store.setGameOverride('mixer', 'show', id);
    const card = finishLevel(play(2, store));
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(card.primary.label).toBe(playLabel(4));
  });

  it('Color Mixer set to Hide stays hidden: no row, though the points are reached', () => {
    const { store, id } = makeStore('3-4');
    leoAt21(store, id);
    store.setGameOverride('mixer', 'hide', id);
    const card = finishLevel(play(2, store));
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(unlockPoints(findPlayer(store.getState(), id))).toBeGreaterThanOrEqual(25);
  });

  it('no player to save to (removed mid-level): the level ends in memory and opens nothing', () => {
    const { store, id } = makeStore('3-4');
    leoAt21(store, id);
    const h = play(2, store);
    store.removePlayer(id);
    const card = finishLevel(h);
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(card.primary.label).toBe(playLabel(4));
  });
});
