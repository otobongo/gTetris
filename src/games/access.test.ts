/**
 * Games by age, with unlocks (age-split brief, items 1 and 2): the band table, the rule, the helpers
 * every reader uses, and unlock points from saved stars.
 */
import { describe, expect, it } from 'vitest';
import { AGE_BANDS, STORAGE_KEY, createProgressStore, type AgeBand, type GameOverride, type KeyValueStorage, type Player } from '../shared/progress';
import {
  BAND_RULES,
  CHAPTER_POINTS,
  DISCOVERY,
  GAME_RANK,
  GAME_WEIGHT,
  accessFor,
  accessTable,
  discoveryGame,
  gameAccess,
  hiddenBy,
  homeGames,
  homeOrder,
  isNewGame,
  isShown,
  mostPoints,
  newGameLine,
  nextUnlock,
  openedBy,
  playedGames,
  unlockPoints,
  type AccessState,
} from './access';
import { GAMES, GAME_IDS, getGame, type GameId } from './registry';

const NOON = new Date(2026, 11, 11, 12, 0).getTime();

type Stars = Record<number, number>;

/** A child as the store keeps one, with the stars, overrides and extras given. */
function kid(band: AgeBand, games: Record<string, Partial<Player['games'][string]>> = {}, overrides?: Record<string, GameOverride>, id = 'leo'): Player {
  const p: Player = {
    id,
    name: 'Leo',
    ageBand: band,
    color: 'orange',
    dailyLimit: 20,
    timerMode: 'relaxed',
    unnamed: false,
    createdAt: NOON,
    updatedAt: NOON,
    games: Object.fromEntries(Object.entries(games).map(([g, v]) => [g, { unlocked: 0, stars: {}, best: {}, ...v }])),
    stickers: {},
    today: { day: '2026-12-11', minutes: 0, extraMinutes: 0 },
  };
  if (overrides) p.gameOverrides = overrides;
  return p;
}

/**
 * Stars that give exactly `n` points in the four games open at every age at 3 to 4 (Shape Sorter, Pattern
 * Train, Letter Builder, Brick Escape), never finishing a chapter, so no game that starts hidden is played.
 */
function starsFor(n: number): Record<string, { stars: Stars }> {
  const slots: { game: GameId; level: number; weight: number }[] = [];
  for (const id of ['escape', 'letters', 'pattern', 'sorter'] as const) {
    const g = getGame(id)!;
    for (const c of g.meta!.chapters) for (let i = c.start; i < c.start + c.count - 1; i++) slots.push({ game: id, level: i, weight: GAME_WEIGHT[id] });
  }
  slots.sort((a, b) => b.weight - a.weight);
  const out: Record<string, { stars: Stars }> = {};
  let left = n;
  for (const s of slots) {
    const stars = Math.min(3, Math.floor(left / s.weight));
    if (stars <= 0) continue;
    (out[s.game] ??= { stars: {} }).stars[s.level] = stars;
    left -= stars * s.weight;
  }
  if (left !== 0) throw new Error(`cannot build ${n} points`);
  return out;
}

const at = (band: AgeBand, n: number, overrides?: Record<string, GameOverride>) => kid(band, starsFor(n), overrides);

/** The 1.2 table at 0 points: what each band shows before any star. */
const TABLE: Record<GameId, Record<AgeBand, AccessState>> = {
  sorter: { '3-4': 'open', '5-6': 'open', '7-8': 'open', '9-10': 'extra' },
  pattern: { '3-4': 'open', '5-6': 'open', '7-8': 'open', '9-10': 'extra' },
  letters: { '3-4': 'open', '5-6': 'open', '7-8': 'open', '9-10': 'open' },
  escape: { '3-4': 'open', '5-6': 'open', '7-8': 'open', '9-10': 'open' },
  mixer: { '3-4': 'hidden', '5-6': 'open', '7-8': 'open', '9-10': 'extra' },
  numbers: { '3-4': 'hidden', '5-6': 'open', '7-8': 'open', '9-10': 'extra' },
  builder: { '3-4': 'hidden', '5-6': 'open', '7-8': 'open', '9-10': 'open' },
  math: { '3-4': 'hidden', '5-6': 'open', '7-8': 'open', '9-10': 'open' },
  drop: { '3-4': 'hidden', '5-6': 'open', '7-8': 'open', '9-10': 'open' },
};

const THRESHOLDS: [GameId, number][] = [
  ['mixer', 25],
  ['numbers', 55],
  ['builder', 90],
  ['math', 130],
  ['drop', 175],
];

const ids = (entries: { id: GameId }[]) => entries.map((e) => e.id);

/* ---------- The table ---------- */

describe('the band table (1.2)', () => {
  it('builds the points it is asked for, so the threshold tests read what they say', () => {
    for (const n of [0, 1, 24, 25, 29, 54, 55, 89, 90, 129, 130, 174, 175]) expect(unlockPoints(at('3-4', n)), String(n)).toBe(n);
    expect(playedGames(at('3-4', 175)).has('mixer')).toBe(false);
  });

  it('at 0 points, accessFor matches the table for every band and game', () => {
    for (const band of AGE_BANDS) {
      const access = accessFor(kid(band));
      for (const id of GAME_IDS) {
        expect(access[id].state, `${id} ${band}`).toBe(TABLE[id][band]);
        expect(access[id].why, `${id} ${band}`).toBe(TABLE[id][band] === 'hidden' ? 'waiting' : 'age');
      }
    }
  });

  it('lists every game once in GAME_RANK, with a weight and a rule in every band', () => {
    expect([...GAME_RANK].sort()).toEqual([...GAME_IDS].sort());
    expect(new Set(GAME_RANK).size).toBe(GAME_IDS.length);
    for (const id of GAME_IDS) {
      expect([1, 2, 3], id).toContain(GAME_WEIGHT[id]);
      for (const band of AGE_BANDS) expect(BAND_RULES[band][id], `${id} ${band}`).toBeDefined();
    }
    expect(Object.keys(BAND_RULES).sort()).toEqual([...AGE_BANDS].sort());
  });

  it('shows every discovery game at 0 points in its band', () => {
    for (const band of AGE_BANDS) {
      expect(isShown(accessFor(kid(band))[DISCOVERY[band]]), band).toBe(true);
      expect(discoveryGame(kid(band)), band).toBe(DISCOVERY[band]);
    }
    expect(DISCOVERY).toEqual({ '3-4': 'sorter', '5-6': 'mixer', '7-8': 'mixer', '9-10': 'escape' });
  });

  it('`at` is the threshold at 3 to 4 and null in every other band', () => {
    for (const [id, n] of THRESHOLDS) {
      expect(accessFor(kid('3-4'))[id].at, id).toBe(n);
      for (const band of ['5-6', '7-8', '9-10'] as const) expect(accessFor(kid(band))[id].at, `${id} ${band}`).toBeNull();
    }
    for (const id of ['sorter', 'pattern', 'letters', 'escape'] as const) expect(accessFor(kid('3-4'))[id].at).toBeNull();
  });
});

/* ---------- The rule ---------- */

describe('gameAccess: the rule (1.3)', () => {
  it('opens each game exactly at its threshold, by points, and not one point before', () => {
    for (const [id, n] of THRESHOLDS) {
      expect(accessFor(at('3-4', n - 1))[id], `${id} at ${n - 1}`).toEqual({ state: 'hidden', why: 'waiting', at: n });
      expect(accessFor(at('3-4', n))[id], `${id} at ${n}`).toEqual({ state: 'open', why: 'points', at: n });
    }
  });

  it('the same saved stars read by band: Color Mixer at 30 points', () => {
    expect(accessFor(at('3-4', 30)).mixer).toEqual({ state: 'open', why: 'points', at: 25 });
    expect(accessFor(at('5-6', 30)).mixer).toEqual({ state: 'open', why: 'age', at: null });
    expect(accessFor(at('7-8', 30)).mixer).toEqual({ state: 'open', why: 'age', at: null });
    expect(accessFor(at('9-10', 30)).mixer).toEqual({ state: 'extra', why: 'age', at: null });
  });

  it('a star in Brick Drop opens it at 3 to 4 (played); a run with 3 solved puzzles and no star does not', () => {
    expect(accessFor(kid('3-4', { drop: { stars: { 0: 1 } } })).drop).toEqual({ state: 'open', why: 'played', at: 175 });
    const solved = [0, 1, 2].map((puzzle) => ({ puzzle, count: 4, usedHint: false, outOfTime: false }));
    const run = { set: 'drop:1', seed: 0, queue: [3, 4, 5], solved, updatedAt: NOON };
    const withRun = kid('3-4', { drop: { runs: { 0: run }, current: 0, best: { 0: 900 }, unlocked: 5 } });
    expect(accessFor(withRun).drop).toEqual({ state: 'hidden', why: 'waiting', at: 175 });
  });

  it('points come before played: a game past its threshold with stars reads why points', () => {
    const p = kid('3-4', { ...starsFor(30), mixer: { stars: { 0: 1 } } });
    expect(accessFor(p).mixer.why).toBe('points');
  });

  it('Show opens a waiting game, and moves a 9 to 10 Extra play game into main', () => {
    expect(accessFor(kid('3-4', {}, { drop: 'show' })).drop).toEqual({ state: 'open', why: 'shown', at: 175 });
    expect(accessFor(kid('9-10', {}, { sorter: 'show' })).sorter).toEqual({ state: 'open', why: 'shown', at: null });
    const { main, extra } = homeGames(kid('9-10', {}, { sorter: 'show' }));
    expect(ids(main)).toContain('sorter');
    expect(ids(extra)).not.toContain('sorter');
  });

  it('Hide hides an open game at every band, also one opened by points or played', () => {
    for (const band of AGE_BANDS) {
      for (const id of GAME_IDS) expect(accessFor(kid(band, {}, { [id]: 'hide' }))[id].state, `${id} ${band}`).toBe('hidden');
      expect(accessFor(kid(band, {}, { escape: 'hide' })).escape.why).toBe('hidden');
    }
    expect(accessFor(at('3-4', 60, { mixer: 'hide' })).mixer).toEqual({ state: 'hidden', why: 'hidden', at: 25 });
    expect(accessFor(kid('3-4', { drop: { stars: { 0: 3 } } }, { drop: 'hide' })).drop.state).toBe('hidden');
  });

  it('ignores an override value other than show or hide, and one for an id not in the registry', () => {
    const odd = { drop: 'yes', mixer: 'SHOW', escape: '', letters: 1, slide: 'hide', toString: 'hide' } as unknown as Record<string, GameOverride>;
    const access = accessFor(kid('3-4', {}, odd));
    expect(access.drop.state).toBe('hidden');
    expect(access.mixer.state).toBe('hidden');
    expect(access.escape).toEqual({ state: 'open', why: 'age', at: null });
    expect(access.letters).toEqual({ state: 'open', why: 'age', at: null });
    expect(gameAccess('drop', '3-4', 0, false, 'maybe' as GameOverride)).toEqual({ state: 'hidden', why: 'waiting', at: 175 });
    // an inherited key never reads as an override
    const proto = Object.create({ drop: 'show' }) as Record<string, GameOverride>;
    expect(accessTable('3-4', 0, new Set(), proto).drop.state).toBe('hidden');
  });

  it('accessFor(null) shows every game, as before anyone is set up', () => {
    for (const p of [null, undefined]) {
      const access = accessFor(p);
      for (const id of GAME_IDS) expect(access[id]).toEqual({ state: 'open', why: 'age', at: null });
    }
    expect(unlockPoints(null)).toBe(0);
    expect(playedGames(null).size).toBe(0);
  });

  it('accessTable reads the played set and the overrides it is given', () => {
    const t = accessTable('3-4', 0, new Set<GameId>(['math']), { builder: 'show' });
    expect(t.math).toEqual({ state: 'open', why: 'played', at: 130 });
    expect(t.builder).toEqual({ state: 'open', why: 'shown', at: 90 });
    expect(t.drop.state).toBe('hidden');
  });

  it('a NaN or negative points value opens nothing by points', () => {
    expect(gameAccess('mixer', '3-4', Number.NaN, false).state).toBe('hidden');
    expect(gameAccess('mixer', '3-4', -5, false).state).toBe('hidden');
  });
});

/* ---------- Helpers ---------- */

describe('helpers (1.4)', () => {
  it('isShown: open and extra are shown, hidden and missing are not', () => {
    expect(isShown({ state: 'open', why: 'age', at: null })).toBe(true);
    expect(isShown({ state: 'extra', why: 'age', at: null })).toBe(true);
    expect(isShown({ state: 'hidden', why: 'waiting', at: 25 })).toBe(false);
    expect(isShown(undefined)).toBe(false);
  });

  it('homeOrder: rank at 3 to 4, the registry order at 5 to 10', () => {
    expect(homeOrder('3-4')).toEqual(GAME_RANK);
    for (const band of ['5-6', '7-8', '9-10'] as const) expect(homeOrder(band)).toEqual(GAME_IDS);
    expect(homeOrder(null)).toEqual(GAME_IDS);
  });

  it('homeGames: 3 to 4 in rank order; 5 to 8 in registry order; 9 to 10 split', () => {
    expect(homeGames(kid('3-4'))).toEqual({ main: ['sorter', 'pattern', 'letters', 'escape'].map((id) => getGame(id)), extra: [] });
    expect(ids(homeGames(at('3-4', 60)).main)).toEqual(['sorter', 'pattern', 'letters', 'escape', 'mixer', 'numbers']);
    for (const band of ['5-6', '7-8'] as const) expect(homeGames(kid(band))).toEqual({ main: [...GAMES], extra: [] });
    const older = homeGames(kid('9-10'));
    expect(ids(older.main)).toEqual(['escape', 'drop', 'letters', 'builder', 'math']);
    expect(ids(older.extra)).toEqual(['mixer', 'sorter', 'pattern', 'numbers']);
    expect(homeGames(null)).toEqual({ main: [...GAMES], extra: [] });
  });

  it('homeGames: Show at 3 to 4 puts the game last; Hide takes it out of both lists', () => {
    expect(ids(homeGames(kid('3-4', {}, { drop: 'show' })).main)).toEqual(['sorter', 'pattern', 'letters', 'escape', 'drop']);
    const hidden = homeGames(kid('9-10', {}, { letters: 'hide', mixer: 'hide' }));
    expect(ids(hidden.main)).not.toContain('letters');
    expect(ids(hidden.extra)).not.toContain('mixer');
  });

  it('discoveryGame: the band game, or null when it is hidden', () => {
    expect(discoveryGame(kid('3-4', {}, { sorter: 'hide' }))).toBeNull();
    expect(discoveryGame(kid('7-8', {}, { mixer: 'hide' }))).toBeNull();
    expect(discoveryGame(kid('9-10', {}, { escape: 'hide' }))).toBeNull();
    expect(discoveryGame(null)).toBe('mixer');
  });

  it('nextUnlock: Color Mixer 25 at 0; Number Line-up 55 at 29; skips a game shown or played; null when none waits', () => {
    expect(nextUnlock(kid('3-4'))).toEqual({ id: 'mixer', at: 25 });
    expect(nextUnlock(at('3-4', 29))).toEqual({ id: 'numbers', at: 55 });
    expect(nextUnlock(kid('3-4', {}, { mixer: 'show' }))).toEqual({ id: 'numbers', at: 55 });
    expect(nextUnlock(kid('3-4', { mixer: { stars: { 0: 1 } } }))).toEqual({ id: 'numbers', at: 55 });
    expect(nextUnlock(at('3-4', 175))).toBeNull();
    expect(nextUnlock(kid('3-4', {}, { mixer: 'show', numbers: 'show', builder: 'show', math: 'show', drop: 'show' }))).toBeNull();
    // A game set to Hide is not waiting for points either.
    expect(nextUnlock(kid('3-4', {}, { mixer: 'hide' }))).toEqual({ id: 'numbers', at: 55 });
    for (const band of ['5-6', '7-8', '9-10'] as const) expect(nextUnlock(kid(band))).toBeNull();
    expect(nextUnlock(null)).toBeNull();
  });

  it('isNewGame: true after opening by points with no star and no run', () => {
    expect(isNewGame(at('3-4', 25), 'mixer')).toBe(true);
    const run = { set: 'mixer:1', seed: 0, queue: [0, 1, 2, 3, 4, 5], solved: [], updatedAt: NOON };
    expect(isNewGame(kid('3-4', { ...starsFor(25), mixer: { runs: { 0: run } } }), 'mixer')).toBe(false);
    expect(isNewGame(kid('3-4', { ...starsFor(25), mixer: { stars: { 0: 1 } } }), 'mixer')).toBe(false);
    expect(isNewGame(kid('3-4', {}, { mixer: 'show' }), 'mixer')).toBe(false);
    expect(isNewGame(at('5-6', 25), 'mixer')).toBe(false);
    expect(isNewGame(at('3-4', 24), 'mixer')).toBe(false);
    expect(isNewGame(kid('3-4', { drop: { stars: { 0: 1 } } }), 'drop')).toBe(false);
    expect(isNewGame(at('3-4', 25), 'sorter')).toBe(false);
    expect(isNewGame(null, 'mixer')).toBe(false);
    expect(isNewGame(at('3-4', 25), 'nope' as GameId)).toBe(false);
  });

  it('newGameLine: one, two and three names, with no em or en dash', () => {
    expect(newGameLine(['mixer'])).toBe('New game: Color Mixer!');
    expect(newGameLine(['mixer', 'numbers'])).toBe('New games: Color Mixer and Number Line-up!');
    expect(newGameLine(['mixer', 'numbers', 'builder'])).toBe('New games: Color Mixer, Number Line-up and Picture Builder!');
    expect(newGameLine([])).toBe('');
    expect(newGameLine(['nope' as GameId, 'drop'])).toBe('New game: Brick Drop!');
    for (const line of [newGameLine(['mixer']), newGameLine(['mixer', 'numbers']), newGameLine(['mixer', 'numbers', 'builder'])]) {
      expect(line).not.toMatch(/[\u2013\u2014]/);
      expect(line.toLowerCase()).not.toContain('unlock');
    }
  });

  it('openedBy: one game when a finish crosses a threshold', () => {
    expect(openedBy(at('3-4', 21), at('3-4', 29))).toEqual(['mixer']);
  });

  it('openedBy: none when nothing crosses, and none for a game set to Hide or already shown', () => {
    expect(openedBy(at('3-4', 10), at('3-4', 20))).toEqual([]);
    expect(openedBy(at('3-4', 21, { mixer: 'hide' }), at('3-4', 29, { mixer: 'hide' }))).toEqual([]);
    expect(openedBy(at('3-4', 21, { mixer: 'show' }), at('3-4', 29, { mixer: 'show' }))).toEqual([]);
    expect(openedBy(at('5-6', 21), at('5-6', 29))).toEqual([]);
  });

  it('openedBy: none for null players or different children', () => {
    expect(openedBy(null, at('3-4', 29))).toEqual([]);
    expect(openedBy(at('3-4', 21), null)).toEqual([]);
    expect(openedBy(kid('3-4', starsFor(21), undefined, 'a'), kid('3-4', starsFor(29), undefined, 'b'))).toEqual([]);
  });

  it('openedBy: two at once, in rank order, from players built at 20 and 60 points', () => {
    expect(openedBy(at('3-4', 20), at('3-4', 60))).toEqual(['mixer', 'numbers']);
  });

  it('hiddenBy: the games a reset hides, in Home order; none when nothing hides', () => {
    const before = kid('3-4', { ...starsFor(60), drop: { stars: { 0: 1 } } });
    const after = kid('3-4');
    expect(hiddenBy(before, after)).toEqual(['mixer', 'numbers', 'drop']);
    expect(hiddenBy(at('3-4', 30), at('3-4', 30))).toEqual([]);
    expect(hiddenBy(at('5-6', 60), kid('5-6'))).toEqual([]);
    // A game a grown-up has shown stays after a reset.
    expect(hiddenBy(kid('3-4', starsFor(30), { mixer: 'show' }), kid('3-4', {}, { mixer: 'show' }))).toEqual([]);
    expect(hiddenBy(null, after)).toEqual([]);
    expect(hiddenBy(before, kid('3-4', {}, undefined, 'other'))).toEqual([]);
  });
});

/* ---------- Unlock points ---------- */

describe('unlockPoints (2.2)', () => {
  it('is 0 for a new child', () => {
    expect(unlockPoints(kid('3-4'))).toBe(0);
  });

  it('one star is worth the game weight: 1, 2 or 3', () => {
    expect(unlockPoints(kid('3-4', { sorter: { stars: { 0: 1 } } }))).toBe(1);
    expect(unlockPoints(kid('3-4', { mixer: { stars: { 0: 1 } } }))).toBe(2);
    expect(unlockPoints(kid('3-4', { drop: { stars: { 0: 1 } } }))).toBe(3);
    expect(unlockPoints(kid('3-4', { escape: { stars: { 2: 3 } } }))).toBe(6);
  });

  it('adds the chapter bonus only when every level of the chapter has a star, for every chapter of every game', () => {
    for (const g of GAMES) {
      const w = GAME_WEIGHT[g.id];
      for (const c of g.meta!.chapters) {
        const all: Stars = {};
        for (let i = c.start; i < c.start + c.count; i++) all[i] = 1;
        const where = `${g.id} ${c.title}`;
        expect(unlockPoints(kid('3-4', { [g.id]: { stars: all } })), where).toBe(c.count * w + CHAPTER_POINTS * w);
        const missing = { ...all };
        delete missing[c.start + c.count - 1];
        expect(unlockPoints(kid('3-4', { [g.id]: { stars: missing } })), where).toBe((c.count - 1) * w);
      }
    }
    // Letter jumps and Master are chapters too.
    expect(unlockPoints(kid('3-4', { letters: { stars: { 24: 1, 25: 1 } } }))).toBe(2 + 5);
    expect(unlockPoints(kid('3-4', { escape: { stars: { 30: 1 } } }))).toBe(2 + 10);
  });

  it('a star at or past levelCount, or in an unknown game, adds nothing', () => {
    expect(unlockPoints(kid('3-4', { sorter: { stars: { 9: 3, 10: 3, 999: 3 } } }))).toBe(0);
    expect(unlockPoints(kid('3-4', { escape: { stars: { 31: 3 } } }))).toBe(0);
    expect(unlockPoints(kid('3-4', { slide: { stars: { 0: 3 } }, chess: { stars: { 0: 3 } } }))).toBe(0);
    expect(playedGames(kid('3-4', { drop: { stars: { 12: 3 } } })).has('drop')).toBe(false);
  });

  it('runs, current, best, unlocked and stickers add nothing', () => {
    const run = { set: 'sorter:1', seed: 0, queue: [3, 4, 5], solved: [0, 1, 2].map((puzzle) => ({ puzzle, count: 1, usedHint: false, outOfTime: false })), updatedAt: NOON };
    const p = kid('3-4', { sorter: { runs: { 0: run }, current: 5, best: { 0: 900 }, unlocked: 8 }, drop: { best: { 0: 4000 }, unlocked: 11 } });
    p.stickers = { star: { earnedAt: NOON, seen: true }, train: { earnedAt: NOON, seen: false } };
    expect(unlockPoints(p)).toBe(0);
  });

  it('a broken stars map adds nothing and never gives NaN', () => {
    const p = kid('3-4');
    p.games.sorter = { unlocked: 0, stars: { 0: 7, 1: 0.5, 2: -1, 3: Number.NaN, 4: '3' as unknown as number, 5: 2 }, best: {} };
    expect(unlockPoints(p)).toBe(2);
    expect(unlockPoints({ ...kid('3-4'), games: null as unknown as Player['games'] })).toBe(0);
    expect(unlockPoints({ ...kid('3-4'), games: { sorter: { unlocked: 0, stars: null as unknown as Stars, best: {} } } })).toBe(0);
  });

  it('the most per game matches the table in 2.2, 1062 in all', () => {
    const want: Record<GameId, number> = { sorter: 42, pattern: 51, letters: 103, escape: 246, mixer: 84, numbers: 92, builder: 153, math: 138, drop: 153 };
    for (const id of GAME_IDS) expect(mostPoints(id), id).toBe(want[id]);
    const all: Player['games'] = {};
    for (const g of GAMES) all[g.id] = { unlocked: 0, stars: Object.fromEntries(Array.from({ length: g.meta!.levelCount }, (_, i) => [i, 3])), best: {} };
    expect(unlockPoints({ ...kid('3-4'), games: all })).toBe(1062);
    // The four games open at 3 to 4 give 442.
    expect(mostPoints('sorter') + mostPoints('pattern') + mostPoints('letters') + mostPoints('escape')).toBe(442);
  });

  it('one finish never opens two games: the most one level adds is under every step between thresholds', () => {
    const most = Math.max(...GAME_IDS.map((id) => 3 * GAME_WEIGHT[id] + CHAPTER_POINTS * GAME_WEIGHT[id]));
    expect(most).toBe(24);
    const rules = GAME_RANK.map((id) => BAND_RULES['3-4'][id]).filter((r): r is number => typeof r === 'number');
    expect(rules).toEqual([25, 55, 90, 130, 175]);
    const steps = rules.map((n, i) => n - (i === 0 ? 0 : rules[i - 1]));
    expect(Math.min(...steps)).toBeGreaterThan(most);
  });

  it('a v3 record gives the same points as the same stars recorded through the store', () => {
    // Leo after Shape Sorter Level 3 (brief 9): 19 stars, 29 points.
    const stars: Record<string, Stars> = { pattern: { 0: 3, 1: 3, 2: 3 }, sorter: { 0: 3, 1: 2, 2: 3 }, letters: { 0: 2 } };
    const v3 = {
      version: 3,
      players: [{ id: 'a', name: 'Leo', ageBand: '3-4', color: 'orange', games: Object.fromEntries(Object.entries(stars).map(([g, s]) => [g, { unlocked: 0, stars: s, best: {} }])) }],
      activePlayerId: 'a',
    };
    const mem = new Map<string, string>([[STORAGE_KEY, JSON.stringify(v3)]]);
    const storage: KeyValueStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
    const loaded = createProgressStore({ storage, now: () => NOON, events: null }).getState().players[0];

    const fresh = createProgressStore({ storage: null, now: () => NOON, newId: () => 'b', events: null });
    fresh.addPlayer({ name: 'Leo', ageBand: '3-4', color: 'orange' });
    for (const [g, s] of Object.entries(stars)) for (const [level, n] of Object.entries(s)) fresh.recordStars(g, Number(level), n);
    const recorded = fresh.getState().players[0];

    expect(unlockPoints(loaded)).toBe(29);
    expect(unlockPoints(recorded)).toBe(29);
    expect(accessFor(loaded)).toEqual(accessFor(recorded));
  });
});
