/**
 * Review of the new-game moment in the kit (age-split brief 3.1 to 3.5), beside unlockCard.test.ts: the card
 * exactly at each threshold and one point below it, in every kit game with its real KitGame; a band change and a
 * grown-up's Show or Hide that land in the middle of a level; and the art and buttons that follow. The hook runs
 * in a real React root with the same stand-in window as unlockCard.test.ts, on the real store over in-memory
 * storage.
 */
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProgressStore, findPlayer, type AgeBand, type KeyValueStorage, type ProgressStore } from '../../shared/progress';
import { LEVEL_CARD_DELAY_MS, type LevelCardProps } from '../../shared/ui/LevelCard';
import { accessFor, unlockPoints } from '../access';
import { GAME as BUILDER } from '../builder/game';
import { MATH } from '../math/game';
import { GAME as MIXER } from '../mixer/game';
import { NUMBERS } from '../numbers/game';
import { GAME as PATTERN } from '../pattern/game';
import type { GameId } from '../registry';
import { GAME as SORTER } from '../sorter/game';
import { BACK_TO_GAMES, playLabel } from './copy';
import type { KitGame, LevelRunApi } from './levelRun';
import { useLevelRun } from './useLevelRun';

const NOW = new Date(2026, 11, 11, 12, 0).getTime();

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
  return { store, id, points: () => unlockPoints(findPlayer(store.getState(), id)) };
}

/**
 * Brings the child to exactly `target` points with stars in Brick Escape (3 at a time, chapters as they come) and
 * Letter Builder Levels 1 to 6 (one star at a time, never a whole chapter), games the kit games here never touch.
 */
function fillTo(store: ProgressStore, id: string, target: number) {
  const points = () => unlockPoints(findPlayer(store.getState(), id));
  // A Brick Escape level at 3 stars adds 6, and 10 more when it ends a chapter.
  for (let lv = 0; points() + 16 <= target; lv++) store.recordStars('escape', lv, 3, id);
  const letters = [0, 0, 0, 0, 0, 0];
  for (let i = 0; points() < target; i = (i + 1) % letters.length) {
    if (letters[i] === 3) continue;
    store.recordStars('letters', i, ++letters[i], id);
  }
  expect(points()).toBe(target);
}

const tap = (fn: () => void) => act(fn);
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

function play<P>(game: KitGame<P>, level: number, store: ProgressStore) {
  return mount<LevelRunApi<P>>(() => useLevelRun(game, level, { store, newSeed: () => 31, breakBefore: () => false, go: () => {}, drafts: null }));
}

/** Solve four puzzles with no slip; `beforeLast` runs just before the fourth. Then wait for the card. */
function finishLevel<P>(h: { current: LevelRunApi<P> }, beforeLast?: () => void): LevelCardProps {
  for (let i = 0; i < 4; i++) {
    if (i === 3) beforeLast?.();
    tap(() => h.current.solve());
    if (i < 3) tap(() => h.current.next());
  }
  wait(LEVEL_CARD_DELAY_MS);
  expect(h.current.card).not.toBeNull();
  return h.current.card!;
}

/**
 * Each kit game at ages 3 to 4, Level 2 (no chapter finishes there): three stars give 3 x weight points. The level
 * lands exactly on the threshold of the game that opens next, or one point below it.
 */
const CROSSINGS: [string, KitGame<unknown>, number, number, GameId, string][] = [
  ['Shape Sorter', SORTER as KitGame<unknown>, 1, 25, 'mixer', 'Color Mixer'],
  ['Pattern Train', PATTERN as KitGame<unknown>, 1, 25, 'mixer', 'Color Mixer'],
  ['Color Mixer', MIXER as KitGame<unknown>, 2, 55, 'numbers', 'Number Line-up'],
  ['Number Line-up', NUMBERS as KitGame<unknown>, 2, 90, 'builder', 'Picture Builder'],
  ['Picture Builder', BUILDER as KitGame<unknown>, 3, 130, 'math', 'Brick Calculator'],
  ['Brick Calculator', MATH as KitGame<unknown>, 3, 175, 'drop', 'Brick Drop'],
];

describe('the card exactly at a threshold and one point below it, in every kit game', () => {
  it.each(CROSSINGS)('%s: Level 2 lands exactly on the threshold and names the game it opens', (_name, game, weight, at, opens, title) => {
    const { store, id, points } = makeStore('3-4');
    fillTo(store, id, at - 3 * weight);
    expect(accessFor(findPlayer(store.getState(), id))[opens].state).toBe('hidden');
    const card = finishLevel(play(game, 1, store));
    expect(card.stars).toBe(3);
    expect(points()).toBe(at);
    expect(card.newGames?.line).toBe(`New game: ${title}!`);
    expect(card.primary).toEqual({ label: `Play ${title}`, href: `#/game/${opens}` });
    expect(card.secondary).toEqual({ label: BACK_TO_GAMES, href: '#/' });
    expect(card.celebrate).toBe('level');
    const art = renderToStaticMarkup(createElement('div', null, card.newGames!.art as never));
    expect(art.match(/class="sc-art"/g)).toHaveLength(1);
  });

  it.each(CROSSINGS)('%s: one point short of the threshold the card stays as it was', (_name, game, weight, at, opens) => {
    const { store, id, points } = makeStore('3-4');
    fillTo(store, id, at - 3 * weight - 1);
    const card = finishLevel(play(game, 1, store));
    expect(points()).toBe(at - 1);
    expect(accessFor(findPlayer(store.getState(), id))[opens].state).toBe('hidden');
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(card.primary.label).toBe(playLabel(3));
    expect(card.secondary).toEqual({ label: BACK_TO_GAMES, href: '#/' });
  });
});

describe('changes that land in the middle of a level', () => {
  it('a grown-up moves the child from 3 to 4 up to 5 to 6 before the last puzzle: the band opened every game, so no row', () => {
    const { store, id, points } = makeStore('3-4');
    fillTo(store, id, 22);
    const card = finishLevel(play(SORTER as KitGame<unknown>, 1, store), () => store.updatePlayer(id, { ageBand: '5-6' }));
    expect(points()).toBe(25);
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(card.primary.label).toBe(playLabel(3));
  });

  it('a child moved down to 3 to 4 before the last puzzle: the finish that crosses 25 names Color Mixer', () => {
    const { store, id } = makeStore('5-6');
    fillTo(store, id, 22);
    const card = finishLevel(play(SORTER as KitGame<unknown>, 1, store), () => store.updatePlayer(id, { ageBand: '3-4' }));
    expect(card.newGames?.line).toBe('New game: Color Mixer!');
    expect(card.primary).toEqual({ label: 'Play Color Mixer', href: '#/game/mixer' });
  });

  it('a grown-up shows Color Mixer before the last puzzle: it is already on Home, so no row', () => {
    const { store, id } = makeStore('3-4');
    fillTo(store, id, 22);
    const card = finishLevel(play(SORTER as KitGame<unknown>, 1, store), () => store.setGameOverride('mixer', 'show', id));
    expect(Reflect.has(card, 'newGames')).toBe(false);
  });

  it('a grown-up hides Color Mixer before the last puzzle: it stays hidden, so no row', () => {
    const { store, id } = makeStore('3-4');
    fillTo(store, id, 22);
    const card = finishLevel(play(SORTER as KitGame<unknown>, 1, store), () => store.setGameOverride('mixer', 'hide', id));
    expect(Reflect.has(card, 'newGames')).toBe(false);
    expect(card.primary.label).toBe(playLabel(3));
  });

  it('the new game stays on the card when Hide comes after it opened: the card keeps what the finish opened', () => {
    const { store, id } = makeStore('3-4');
    fillTo(store, id, 22);
    const h = play(SORTER as KitGame<unknown>, 1, store);
    const card = finishLevel(h);
    expect(card.newGames?.line).toBe('New game: Color Mixer!');
    // The card is open; a later change in another tab does not rewrite it while the child reads it.
    tap(() => store.setGameOverride('pattern', 'hide', id));
    expect(h.current.card?.newGames?.line).toBe('New game: Color Mixer!');
  });
});
