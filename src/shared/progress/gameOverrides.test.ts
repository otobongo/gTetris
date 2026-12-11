/**
 * Saved progress for games by age (age-split brief, item 7): a player's `gameOverrides`, their
 * validation, the store action, the version 4 record, resets, removal and the sync merge.
 */
import { describe, expect, it } from 'vitest';
import { mergeProgress, mergeSnapshot } from '../account/merge';
import { SNAPSHOT_VERSION } from '../account/types';
import { cleanOverrides, removePlayer, resetPlayerProgress, sanitize, setGameOverride } from './model';
import { createProgressStore, type KeyValueStorage } from './store';
import { LEGACY_KEY, MAX_GAME_OVERRIDES, SCHEMA_VERSION, STORAGE_KEY, type GameOverride, type Player, type ProgressState } from './types';

const NOON = new Date(2026, 11, 11, 12, 0).getTime();

function memory(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
  return { data, storage };
}

function setup(initial: Record<string, string> = {}) {
  const mem = memory(initial);
  let n = 0;
  let clock = NOON;
  const store = createProgressStore({ storage: mem.storage, now: () => clock, newId: () => `id-${++n}`, events: null });
  return { store, mem, tick: (ms = 1000) => (clock += ms) };
}

const withLeo = () => {
  const s = setup();
  const leo = s.store.addPlayer({ name: 'Leo', ageBand: '3-4', color: 'orange' });
  return { ...s, leo };
};

/** A raw stored player, as JSON would give it, with the overrides field as written. */
const rawWith = (gameOverrides: unknown, extra: Record<string, unknown> = {}) => ({
  version: 4,
  players: [
    {
      id: 'a',
      name: 'Leo',
      ageBand: '3-4',
      color: 'orange',
      games: { sorter: { unlocked: 2, stars: { 0: 3, 1: 2 }, best: {} } },
      stickers: { star: { earnedAt: 5, seen: true } },
      gameOverrides,
      ...extra,
    },
  ],
  activePlayerId: 'a',
});

const loadPlayer = (raw: unknown): Player => sanitize(raw, NOON).players[0];

/* ---------- Validation ---------- */

describe('sanitize: gameOverrides (7.2)', () => {
  it('keeps valid overrides', () => {
    const p = loadPlayer(rawWith({ drop: 'show', sorter: 'hide' }));
    expect(p.gameOverrides).toEqual({ drop: 'show', sorter: 'hide' });
  });

  it('leaves the field out when there are none', () => {
    for (const v of [undefined, {}, { drop: 'nope' }]) {
      const p = loadPlayer(rawWith(v));
      expect('gameOverrides' in p, JSON.stringify(v)).toBe(false);
    }
  });

  it('drops a non-object or an array', () => {
    for (const v of [null, 'show', 3, true, ['show'], [['drop', 'show']]]) {
      expect('gameOverrides' in loadPlayer(rawWith(v)), JSON.stringify(v)).toBe(false);
      expect(cleanOverrides(v)).toBeNull();
    }
  });

  it('drops __proto__, constructor and prototype keys, and never touches the prototype', () => {
    const raw = JSON.parse('{"__proto__": "show", "constructor": "hide", "prototype": "show", "drop": "show"}');
    const p = loadPlayer(rawWith(raw));
    expect(p.gameOverrides).toEqual({ drop: 'show' });
    expect(Object.keys(p.gameOverrides!)).toEqual(['drop']);
    expect(Object.getPrototypeOf(p.gameOverrides)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).drop).toBeUndefined();
  });

  it('drops an empty key and keys with capitals, digits, spaces, signs or more than 20 letters', () => {
    const bad = { '': 'show', Drop: 'show', DROP: 'hide', drop2: 'show', 'dr op': 'show', ' drop': 'show', 'drop-x': 'hide', ['a'.repeat(21)]: 'show', 'é': 'show' };
    expect(cleanOverrides(bad)).toBeNull();
    expect(cleanOverrides({ ['a'.repeat(20)]: 'show' })).toEqual({ ['a'.repeat(20)]: 'show' });
  });

  it('drops values other than show or hide', () => {
    const raw = { drop: 'Show', mixer: 'HIDE', math: '', builder: 1, numbers: true, sorter: null, letters: { v: 'show' }, pattern: ['hide'], escape: 'hide' };
    expect(cleanOverrides(raw)).toEqual({ escape: 'hide' });
  });

  it(`keeps at most ${MAX_GAME_OVERRIDES} entries, the first ones in key order`, () => {
    const keys = Array.from({ length: 40 }, (_, i) => `g${String.fromCharCode(97 + (i % 26))}${'x'.repeat(Math.floor(i / 26))}`);
    const raw = Object.fromEntries(keys.map((k) => [k, 'show']));
    const out = cleanOverrides(raw)!;
    expect(Object.keys(out)).toEqual(keys.slice(0, MAX_GAME_OVERRIDES));
    expect(MAX_GAME_OVERRIDES).toBe(32);
  });

  it('counts only valid entries toward the cap, and stays quick on a huge map', () => {
    const raw: Record<string, unknown> = {};
    for (let i = 0; i < 50_000; i++) raw[`K${i}`] = 'show';
    raw.drop = 'show';
    const t = performance.now();
    expect(cleanOverrides(raw)).toEqual({ drop: 'show' });
    expect(performance.now() - t).toBeLessThan(1000);
  });

  it('a broken field never breaks the rest of the player', () => {
    for (const v of [null, [], 'x', { __proto__: 'show' }, { drop: { deep: true } }, 12]) {
      const p = loadPlayer(rawWith(v));
      expect(p.name).toBe('Leo');
      expect(p.ageBand).toBe('3-4');
      expect(p.games.sorter.stars).toEqual({ 0: 3, 1: 2 });
      expect(p.stickers).toEqual({ star: { earnedAt: 5, seen: true } });
      expect(p.gameOverrides).toBeUndefined();
    }
  });
});

/* ---------- The store action ---------- */

describe('setGameOverride (7.3)', () => {
  const base = (): ProgressState => {
    const { store, leo } = withLeo();
    return { ...store.getState(), activePlayerId: leo.id };
  };

  it('sets, replaces and clears an entry, and leaves the field out when empty', () => {
    let s = base();
    s = setGameOverride(s, 'id-1', 'drop', 'show', NOON + 1);
    expect(s.players[0].gameOverrides).toEqual({ drop: 'show' });
    s = setGameOverride(s, 'id-1', 'drop', 'hide', NOON + 2);
    expect(s.players[0].gameOverrides).toEqual({ drop: 'hide' });
    s = setGameOverride(s, 'id-1', 'sorter', 'hide', NOON + 3);
    expect(s.players[0].gameOverrides).toEqual({ drop: 'hide', sorter: 'hide' });
    s = setGameOverride(s, 'id-1', 'drop', null, NOON + 4);
    expect(s.players[0].gameOverrides).toEqual({ sorter: 'hide' });
    s = setGameOverride(s, 'id-1', 'sorter', null, NOON + 5);
    expect('gameOverrides' in s.players[0]).toBe(false);
  });

  it('sets updatedAt on a change', () => {
    const s = setGameOverride(base(), 'id-1', 'mixer', 'show', NOON + 99);
    expect(s.players[0].updatedAt).toBe(NOON + 99);
  });

  it('returns the same state when nothing changes', () => {
    const s0 = base();
    expect(setGameOverride(s0, 'id-1', 'drop', null, NOON + 1)).toBe(s0);
    const s1 = setGameOverride(s0, 'id-1', 'drop', 'show', NOON + 1);
    expect(setGameOverride(s1, 'id-1', 'drop', 'show', NOON + 2)).toBe(s1);
    expect(setGameOverride(s0, 'nobody', 'drop', 'show', NOON + 1)).toBe(s0);
  });

  it('ignores bad ids and values', () => {
    const s0 = base();
    for (const id of ['', 'Drop', 'drop2', '__proto__', 'constructor', 'prototype', 'a'.repeat(21), 'dr op', 3 as unknown as string]) {
      expect(setGameOverride(s0, 'id-1', id, 'show', NOON + 1), String(id)).toBe(s0);
    }
    for (const v of ['yes', 'SHOW', '', undefined, 1, {}] as unknown as GameOverride[]) {
      expect(setGameOverride(s0, 'id-1', 'drop', v, NOON + 1), String(v)).toBe(s0);
    }
  });

  it('reads an old game key as its registry id', () => {
    const s = setGameOverride(base(), 'id-1', 'slide', 'hide', NOON + 1);
    expect(s.players[0].gameOverrides).toEqual({ escape: 'hide' });
  });

  it(`ignores a new entry past ${MAX_GAME_OVERRIDES}, and still replaces or clears one`, () => {
    let s = base();
    const keys = Array.from({ length: MAX_GAME_OVERRIDES }, (_, i) => `g${String.fromCharCode(97 + (i % 26))}${'x'.repeat(Math.floor(i / 26))}`);
    for (const k of keys) s = setGameOverride(s, 'id-1', k, 'show', NOON);
    expect(Object.keys(s.players[0].gameOverrides!)).toHaveLength(MAX_GAME_OVERRIDES);
    expect(setGameOverride(s, 'id-1', 'drop', 'show', NOON + 1)).toBe(s);
    expect(setGameOverride(s, 'id-1', keys[0], 'hide', NOON + 1).players[0].gameOverrides![keys[0]]).toBe('hide');
    expect(Object.keys(setGameOverride(s, 'id-1', keys[0], null, NOON + 1).players[0].gameOverrides!)).toHaveLength(MAX_GAME_OVERRIDES - 1);
  });

  it('the store saves it for the active child or the one named, and a reload reads it back', () => {
    const { store, mem, leo, tick } = withLeo();
    const maya = store.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    tick();
    store.setGameOverride('drop', 'show');
    store.setGameOverride('escape', 'hide', maya.id);
    const saved = JSON.parse(mem.data.get(STORAGE_KEY)!);
    expect(saved.version).toBe(4);
    expect(saved.players[0].gameOverrides).toEqual({ drop: 'show' });
    expect(saved.players[1].gameOverrides).toEqual({ escape: 'hide' });
    expect(saved.players[0].updatedAt).toBe(NOON + 1000);
    store.reload();
    expect(store.getState().players.find((p) => p.id === leo.id)!.gameOverrides).toEqual({ drop: 'show' });
    expect(store.getState().players.find((p) => p.id === maya.id)!.gameOverrides).toEqual({ escape: 'hide' });
  });

  it('a call that changes nothing writes nothing and tells no listener', () => {
    const { store, mem } = withLeo();
    store.setGameOverride('drop', 'show');
    const before = mem.data.get(STORAGE_KEY);
    let calls = 0;
    store.subscribe(() => calls++);
    store.setGameOverride('drop', 'show');
    store.setGameOverride('mixer', null);
    store.setGameOverride('Bad', 'show');
    expect(calls).toBe(0);
    expect(mem.data.get(STORAGE_KEY)).toBe(before);
  });
});

/* ---------- Version and migration ---------- */

describe('version 4 and migration (7.4)', () => {
  const run = { set: 'sorter:1', seed: 0, queue: [2, 3, 4, 5], solved: [0, 1].map((puzzle) => ({ puzzle, count: 1, usedHint: false, outOfTime: false })), updatedAt: 7 };
  const record = (version: unknown) => ({
    version,
    players: [
      {
        id: 'a',
        name: 'Leo',
        ageBand: '3-4',
        color: 'orange',
        dailyLimit: 20,
        timerMode: 'relaxed',
        unnamed: false,
        createdAt: 1,
        updatedAt: 2,
        games: {
          pattern: { unlocked: 3, stars: { 0: 3, 1: 3, 2: 3 }, best: {}, current: 3 },
          sorter: { unlocked: 2, stars: { 0: 3, 1: 2 }, best: {}, runs: { 2: run } },
        },
        stickers: { train: { earnedAt: 3, seen: false } },
        today: { day: '2026-12-11', minutes: 4, extraMinutes: 0 },
      },
    ],
    activePlayerId: 'a',
    settings: { sound: false, music: true, voice: true, alerts: false },
    settingsUpdatedAt: 5,
  });

  it('is version 4, under the same storage key', () => {
    expect(SCHEMA_VERSION).toBe(4);
    expect(STORAGE_KEY).toBe('brickwise:v2');
  });

  for (const version of [3, 2, 99, 'x', undefined]) {
    it(`a record of version ${String(version)} loads with no overrides and everything else untouched, and writes nothing on load`, () => {
      const json = JSON.stringify(record(version));
      const { store, mem } = setup({ [STORAGE_KEY]: json });
      const p = store.getState().players[0];
      expect(store.getState().version).toBe(4);
      expect('gameOverrides' in p).toBe(false);
      expect(p.games.pattern).toEqual({ unlocked: 3, stars: { 0: 3, 1: 3, 2: 3 }, best: {}, current: 3 });
      expect(p.games.sorter.stars).toEqual({ 0: 3, 1: 2 });
      expect(p.games.sorter.runs).toEqual({ 2: run });
      expect(p.stickers).toEqual({ train: { earnedAt: 3, seen: false } });
      expect(p.updatedAt).toBe(2);
      // nothing is rewritten on load
      expect(mem.data.get(STORAGE_KEY)).toBe(json);
    });
  }

  it('the next write saves version 4, still with no overrides', () => {
    const { store, mem } = setup({ [STORAGE_KEY]: JSON.stringify(record(3)) });
    store.recordStars('letters', 0, 2);
    const saved = JSON.parse(mem.data.get(STORAGE_KEY)!);
    expect(saved.version).toBe(4);
    expect('gameOverrides' in saved.players[0]).toBe(false);
    expect(saved.players[0].games.sorter.runs['2'].solved).toHaveLength(2);
  });

  it('a version 4 record with overrides reads them back', () => {
    const r = record(4);
    (r.players[0] as Record<string, unknown>).gameOverrides = { mixer: 'show' };
    const { store } = setup({ [STORAGE_KEY]: JSON.stringify(r) });
    expect(store.getState().players[0].gameOverrides).toEqual({ mixer: 'show' });
  });

  it('corrupt data loads safely', () => {
    for (const raw of ['not json', '{"players": 3}', '[]', 'null', '{"players":[{"id":"a","gameOverrides":"x"}]}']) {
      const { store } = setup({ [STORAGE_KEY]: raw });
      expect(store.getState().version).toBe(4);
      for (const p of store.getState().players) expect(p.gameOverrides).toBeUndefined();
    }
  });
});

/* ---------- Resets, removal and merge ---------- */

describe('resets and removal (7.6)', () => {
  it('resetting one child, or every child, keeps the overrides', () => {
    const { store, leo } = withLeo();
    const maya = store.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    store.recordStars('sorter', 0, 3, leo.id);
    store.awardSticker('star', leo.id);
    store.setGameOverride('drop', 'show', leo.id);
    store.setGameOverride('mixer', 'hide', maya.id);
    store.resetPlayerProgress(leo.id);
    let p = store.getState().players[0];
    expect(p.games).toEqual({});
    expect(p.stickers).toEqual({});
    expect(p.gameOverrides).toEqual({ drop: 'show' });
    for (const x of store.getState().players) store.resetPlayerProgress(x.id);
    expect(store.getState().players.map((x) => x.gameOverrides)).toEqual([{ drop: 'show' }, { mixer: 'hide' }]);
    p = resetPlayerProgress(store.getState(), leo.id).players[0];
    expect(p.gameOverrides).toEqual({ drop: 'show' });
  });

  it('"Start <game> over" keeps them', () => {
    const { store } = withLeo();
    store.recordStars('sorter', 0, 3);
    store.setGameOverride('sorter', 'show');
    store.resetGame('sorter');
    expect(store.getState().players[0].gameOverrides).toEqual({ sorter: 'show' });
  });

  it('removing a child removes them with the child', () => {
    const { store, leo, mem } = withLeo();
    store.setGameOverride('drop', 'show');
    store.removePlayer(leo.id);
    expect(store.getState().players).toEqual([]);
    expect(mem.data.get(STORAGE_KEY)).not.toContain('gameOverrides');
    expect(removePlayer(store.getState(), 'none')).toBe(store.getState());
  });
});

describe('sync merge (7.7)', () => {
  const two = () => {
    const { store, leo, tick } = withLeo();
    const base = store.getState();
    return { base, leo, store, tick };
  };

  it('the newer profile overrides win, whichever side is newer', () => {
    const { base, leo } = two();
    const local = setGameOverride(base, leo.id, 'drop', 'show', NOON + 10);
    const remote = setGameOverride(base, leo.id, 'drop', 'hide', NOON + 20);
    expect(mergeProgress(local, remote).players[0].gameOverrides).toEqual({ drop: 'hide' });
    expect(mergeProgress(remote, local).players[0].gameOverrides).toEqual({ drop: 'hide' });
  });

  it('a newer profile with no overrides clears the older ones, both ways', () => {
    const { base, leo } = two();
    const withShow = setGameOverride(base, leo.id, 'drop', 'show', NOON + 10);
    const cleared = setGameOverride(withShow, leo.id, 'drop', null, NOON + 20);
    expect('gameOverrides' in mergeProgress(withShow, cleared).players[0]).toBe(false);
    expect('gameOverrides' in mergeProgress(cleared, withShow).players[0]).toBe(false);
    // and the other way round: the newer side holds the override
    expect(mergeProgress(base, withShow).players[0].gameOverrides).toEqual({ drop: 'show' });
  });

  it("a pulled snapshot's broken overrides are cleaned", () => {
    const { base, leo } = two();
    const remote = JSON.parse(JSON.stringify(base));
    remote.players[0].updatedAt = NOON + 50;
    remote.players[0].gameOverrides = JSON.parse('{"__proto__":"show","drop":"show","Mixer":"hide","math":"maybe","numbers":"hide"}');
    const merged = mergeSnapshot(base, { snapshotVersion: SNAPSHOT_VERSION, takenAt: NOON, progress: remote }, NOON + 100);
    const p = merged.players.find((x) => x.id === leo.id)!;
    expect(p.gameOverrides).toEqual({ drop: 'show', numbers: 'hide' });
    expect(Object.getPrototypeOf(p.gameOverrides)).toBe(Object.prototype);
  });

  it('a snapshot dated in the future cannot win the merge after the local edit', () => {
    const { base, leo } = two();
    const local = setGameOverride(base, leo.id, 'drop', 'show', NOON + 200);
    const remote = JSON.parse(JSON.stringify(base));
    remote.players[0].updatedAt = NOON + 10_000_000;
    remote.players[0].gameOverrides = { drop: 'hide' };
    // capAtNow brings the remote time down to now (NOON + 100), older than the local edit.
    const merged = mergeSnapshot(local, { snapshotVersion: SNAPSHOT_VERSION, takenAt: NOON, progress: remote }, NOON + 100);
    expect(merged.players[0].gameOverrides).toEqual({ drop: 'show' });
  });
});

/* ---------- Test review (batch 1): gaps and mutation survivors ---------- */

/** 'a', 'b', ... 'z', 'ba', 'bb', ...: a distinct lowercase key for each number. */
const letters = (i: number): string => {
  let s = '';
  do {
    s = String.fromCharCode(97 + (i % 26)) + s;
    i = Math.floor(i / 26);
  } while (i > 0);
  return s;
};

describe('cleanOverrides: hostile and foreign data', () => {
  it('an array is no field, even one that carries named entries', () => {
    const arr = Object.assign(['show'], { drop: 'show', mixer: 'hide' });
    expect(cleanOverrides(arr)).toBeNull();
    expect('gameOverrides' in loadPlayer(rawWith(arr))).toBe(false);
  });

  it('prototype keys that hold objects never reach Object.prototype', () => {
    for (const json of ['{"__proto__":{"polluted":"show"}}', '{"constructor":{"prototype":{"polluted":"show"}}}', '{"prototype":{"polluted":"show"},"drop":"hide"}']) {
      const out = cleanOverrides(JSON.parse(json));
      expect(({} as Record<string, unknown>).polluted, json).toBeUndefined();
      if (out) expect(Object.getPrototypeOf(out), json).toBe(Object.prototype);
    }
    expect(cleanOverrides(JSON.parse('{"__proto__":{"polluted":"show"}}'))).toBeNull();
    expect(cleanOverrides(JSON.parse('{"prototype":{"polluted":"show"},"drop":"hide"}'))).toEqual({ drop: 'hide' });
  });

  it("a player whose own '__proto__' key holds gameOverrides loads with none", () => {
    const raw = JSON.parse('{"version":4,"players":[{"id":"a","name":"Leo","ageBand":"3-4","__proto__":{"gameOverrides":{"drop":"show"}}}],"activePlayerId":"a"}');
    const p = sanitize(raw, NOON).players[0];
    expect(p.name).toBe('Leo');
    expect('gameOverrides' in p).toBe(false);
    expect(p.gameOverrides).toBeUndefined();
  });

  it('keeps entries for games this build does not know (the rule ignores them)', () => {
    expect(cleanOverrides({ chess: 'show', slide: 'hide', drop: 'show' })).toEqual({ chess: 'show', slide: 'hide', drop: 'show' });
  });

  it('drops values that only look like show or hide', () => {
    const raw = { drop: 'show ', mixer: ' hide', math: 'show\u0000', builder: new String('show'), numbers: 'shоw', pattern: 'hidden', letters: 'hide' };
    expect(cleanOverrides(raw)).toEqual({ letters: 'hide' });
  });

  it('keeps the first 32 of 10,000 valid entries, in key order', () => {
    const keys = Array.from({ length: 10_000 }, (_, i) => `k${letters(i)}`);
    expect(new Set(keys).size).toBe(10_000);
    const out = cleanOverrides(Object.fromEntries(keys.map((k, i) => [k, i % 2 ? 'hide' : 'show'])))!;
    expect(Object.keys(out)).toEqual(keys.slice(0, MAX_GAME_OVERRIDES));
    expect(out[keys[0]]).toBe('show');
    expect(out[keys[1]]).toBe('hide');
  });

  it('a store load survives an overrides field of every JSON type, and keeps the rest of the player', () => {
    const fields = ['"show"', 'true', '0', 'null', '[]', '[{"drop":"show"}]', '{"drop":["show"]}', '{"drop":{"0":"show"}}', '{"drop":null}', `"${'x'.repeat(100_000)}"`];
    for (const v of fields) {
      const json = `{"version":4,"players":[{"id":"a","name":"Leo","ageBand":"3-4","games":{"sorter":{"unlocked":1,"stars":{"0":3},"best":{}}},"gameOverrides":${v}},{"id":"b","name":"Maya","ageBand":"7-8","gameOverrides":{"drop":"hide"}}],"activePlayerId":"a"}`;
      const { store } = setup({ [STORAGE_KEY]: json });
      const [a, b] = store.getState().players;
      expect(a.games.sorter.stars, v.slice(0, 20)).toEqual({ 0: 3 });
      expect(a.gameOverrides, v.slice(0, 20)).toBeUndefined();
      expect(b.gameOverrides, v.slice(0, 20)).toEqual({ drop: 'hide' });
    }
  });

  it('overrides load the same whatever the version: a version 3 record that holds them keeps them', () => {
    for (const version of [1, 2, 3, 4, 99, 'x', null]) {
      expect(loadPlayer({ ...rawWith({ drop: 'show' }), version }).gameOverrides, String(version)).toEqual({ drop: 'show' });
    }
  });
});

describe('the store action: more edges', () => {
  it('with no active child, or an unknown child id, nothing changes and nothing is written', () => {
    const { store, mem } = setup();
    store.setGameOverride('drop', 'show');
    expect(mem.data.get(STORAGE_KEY)).toBeUndefined();
    const leo = store.addPlayer({ name: 'Leo', ageBand: '3-4', color: 'orange' });
    store.setActivePlayer(null);
    const before = mem.data.get(STORAGE_KEY);
    store.setGameOverride('drop', 'show');
    store.setGameOverride('drop', 'show', 'nobody');
    expect(mem.data.get(STORAGE_KEY)).toBe(before);
    expect(store.getState().players.find((p) => p.id === leo.id)!.gameOverrides).toBeUndefined();
  });

  it('tells each listener once per change', () => {
    const { store } = withLeo();
    let calls = 0;
    store.subscribe(() => calls++);
    store.setGameOverride('drop', 'show');
    store.setGameOverride('drop', 'hide');
    store.setGameOverride('drop', null);
    expect(calls).toBe(3);
  });

  it('a change for one child leaves every other child the same object', () => {
    const { store, leo } = withLeo();
    const maya = store.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    const mayaBefore = store.getState().players.find((p) => p.id === maya.id);
    store.setGameOverride('drop', 'show', leo.id);
    expect(store.getState().players.find((p) => p.id === maya.id)).toBe(mayaBefore);
  });

  it('never changes the state it was given', () => {
    const { store, leo } = withLeo();
    const s0 = store.getState();
    const json0 = JSON.stringify(s0);
    const s1 = setGameOverride(s0, leo.id, 'drop', 'show', NOON + 1);
    expect(JSON.stringify(s0)).toBe(json0);
    const json1 = JSON.stringify(s1);
    setGameOverride(s1, leo.id, 'drop', null, NOON + 2);
    setGameOverride(s1, leo.id, 'mixer', 'hide', NOON + 2);
    setGameOverride(s1, leo.id, 'drop', 'hide', NOON + 2);
    expect(JSON.stringify(s1)).toBe(json1);
  });

  it('reads only own entries of the stored map: an inherited Show is no Show', () => {
    const { store, leo } = withLeo();
    const s0 = store.getState();
    const s: ProgressState = { ...s0, players: [{ ...s0.players[0], gameOverrides: Object.create({ drop: 'show' }) }] };
    const next = setGameOverride(s, leo.id, 'drop', 'show', NOON + 1);
    expect(next).not.toBe(s);
    expect(Object.hasOwn(next.players[0].gameOverrides!, 'drop')).toBe(true);
    expect(next.players[0].gameOverrides).toEqual({ drop: 'show' });
  });

  it('ignores an id that is not a string, even a String object holding an old key', () => {
    const { store, leo } = withLeo();
    const s0 = store.getState();
    for (const id of [new String('slide'), new String('drop'), ['drop'], { toString: () => 'drop' }, null, undefined, 7]) {
      expect(setGameOverride(s0, leo.id, id as unknown as string, 'hide', NOON + 1), String(id)).toBe(s0);
    }
  });

  it('stores a well-formed id the registry does not know, as 7.2 allows; the rule ignores it', () => {
    const { store } = withLeo();
    store.setGameOverride('chess', 'show');
    expect(store.getState().players[0].gameOverrides).toEqual({ chess: 'show' });
  });

  it('works on a child migrated from a v1 record, and the next write is version 4', () => {
    const v1 = JSON.stringify({ stars: { 'slide:0': 3 }, settings: { sound: true } });
    const { store, mem } = setup({ [LEGACY_KEY]: v1 });
    const p = store.getState().players[0];
    expect('gameOverrides' in p).toBe(false);
    expect(JSON.parse(mem.data.get(STORAGE_KEY)!).version).toBe(4);
    store.setGameOverride('escape', 'hide');
    const saved = JSON.parse(mem.data.get(STORAGE_KEY)!);
    expect(saved.version).toBe(4);
    expect(saved.players[0].gameOverrides).toEqual({ escape: 'hide' });
    expect(saved.players[0].games.escape.stars).toEqual({ 0: 3 });
  });
});

describe('removal and merge: more edges', () => {
  it("removing one child keeps the other children's overrides", () => {
    const { store, leo } = withLeo();
    const maya = store.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    store.setGameOverride('drop', 'show', leo.id);
    store.setGameOverride('mixer', 'hide', maya.id);
    store.removePlayer(leo.id);
    expect(store.getState().players.map((p) => [p.id, p.gameOverrides])).toEqual([[maya.id, { mixer: 'hide' }]]);
  });

  it('the newer side wins whole: the two sides never mix', () => {
    const { store, leo } = withLeo();
    const base = store.getState();
    const older = setGameOverride(setGameOverride(base, leo.id, 'drop', 'show', NOON + 10), leo.id, 'sorter', 'hide', NOON + 11);
    const newer = setGameOverride(base, leo.id, 'mixer', 'hide', NOON + 20);
    expect(mergeProgress(older, newer).players[0].gameOverrides).toEqual({ mixer: 'hide' });
    expect(mergeProgress(newer, older).players[0].gameOverrides).toEqual({ mixer: 'hide' });
  });

  it('a child only on the other device arrives with its overrides cleaned', () => {
    const { store } = withLeo();
    const local = store.getState();
    const remote = JSON.parse(JSON.stringify(local));
    remote.players.push({ ...remote.players[0], id: 'other', name: 'Ada', gameOverrides: { drop: 'show', Drop: 'hide', constructor: 'show', math: 7 } });
    const merged = mergeSnapshot(local, { snapshotVersion: SNAPSHOT_VERSION, takenAt: NOON, progress: remote }, NOON + 100);
    expect(merged.players.find((p) => p.id === 'other')!.gameOverrides).toEqual({ drop: 'show' });
  });
});
