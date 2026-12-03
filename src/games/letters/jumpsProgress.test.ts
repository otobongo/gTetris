/**
 * Jumps and Big jumps through saved progress (critique P1 item 12, owner answers 1 to 3): Levels 25 and 26 come
 * after every saved level, so a record written before them loads exactly as it was, a child part way through
 * Level 24 still plays Level 24, and Levels 25 and 26 then open one after the other, for every age band (no age
 * rule). Big jumps is the last level: its finish ends the game with the 26-level totals. The fifth chapter has
 * no sticker, so the book stays at 40.
 *
 * Only the outside boundary is a stand-in: the browser's storage, here an in-memory key-value store holding a
 * record in the shape the app wrote before this change. The store, the unlock rule, the picker and Home's
 * lines run as they are.
 */
import { describe, expect, it } from 'vitest';
import {
  createProgressStore,
  type AgeBand,
  type GameProgress,
  type KeyValueStorage,
  type Player,
  type PuzzleRules,
} from '../../shared/progress';
import { lockMessage, homePill, planLevels } from '../../screens/logic/levels';
import { STICKERS, earnedCount, stickersDue } from '../../screens/logic/stickers';
import { currentLevel, isLevelOpen } from '../meta';
import { lettersLevelStars, lettersSet } from '../run';
import { GAME_DONE_TITLE, gameDoneFact, levelTitle, playLabel } from './copy';
import { levelSticker } from './LettersApp';
import { LEVELS } from './levels';
import { meta } from './meta';

const KEY = 'brickwise:v2';
const BANDS: AgeBand[] = ['3-4', '5-6', '7-8', '9-10'];

/** Stars on levels 0 to n - 1. */
const starsUpTo = (n: number, s = 3) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, s]));

/** A v3 record as the app saved it before Levels 25 and 26 existed: one child with this Letter Builder progress. */
function oldRecord(letters: Record<string, unknown>, band: AgeBand = '5-6', extra: Record<string, unknown> = {}) {
  return {
    version: 3,
    players: [
      {
        id: 'maya',
        name: 'Maya',
        ageBand: band,
        color: 'blue',
        dailyLimit: 20,
        timerMode: 'auto',
        unnamed: false,
        createdAt: 1_700_000_000_000,
        updatedAt: 1_700_000_000_000,
        games: { letters, escape: { unlocked: 3, stars: { 0: 3, 1: 2, 2: 1 }, best: { 0: 6 } } },
        stickers: { l1: { earnedAt: 1_700_000_000_500, seen: true }, ...extra },
        today: { day: '2026-12-03', minutes: 4, extraMinutes: 0 },
      },
    ],
    activePlayerId: 'maya',
    settings: { sound: true, music: false, voice: true, alerts: false },
    settingsUpdatedAt: 1_700_000_000_000,
  };
}

/** A browser storage stand-in holding `record` under the app's key. */
function storageWith(record: unknown): KeyValueStorage & { raw: () => string | null } {
  const m = new Map<string, string>([[KEY, JSON.stringify(record)]]);
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), raw: () => m.get(KEY) ?? null };
}

function storeWith(record: unknown) {
  const storage = storageWith(record);
  let t = 1_800_000_000_000;
  const store = createProgressStore({ storage, events: null, now: () => (t += 1000), newId: () => 'new' });
  return { store, storage };
}

const lettersOf = (p: Player | undefined): GameProgress => p!.games.letters;

/** Letter Builder's rules as LettersApp passes them to the store. */
const rules = (band: AgeBand, seed = 77): PuzzleRules => ({ set: lettersSet(band), seed, hintsLeft: 3, keepSolved: true, levelCount: LEVELS.length, stars: lettersLevelStars });

/** Finish a level through the store: four clean solves of the puzzles the run hands out, as the game does. */
function finishLevel(store: ReturnType<typeof createProgressStore>, level: number, band: AgeBand, usedHint = false) {
  const r = rules(band);
  const run = store.startRun('letters', level, r);
  let outcome = null as ReturnType<typeof store.recordPuzzle> | null;
  for (const puzzle of run.queue.slice(0, 4)) {
    outcome = store.recordPuzzle('letters', level, { puzzle, count: 0, usedHint, outOfTime: false }, r);
  }
  return outcome!;
}

describe('a record saved before Levels 25 and 26 loads exactly as it was', () => {
  const run = {
    set: 'letters:1:5-6',
    seed: 4242,
    queue: [2, 3, 4, 5],
    solved: [
      { puzzle: 0, count: 0, usedHint: false, outOfTime: false, word: 'BALLOON' },
      { puzzle: 1, count: 2, usedHint: true, outOfTime: false, word: 'PENGUIN' },
    ],
    updatedAt: 1_700_000_000_400,
    hintsLeft: 2,
  };
  const stars: Record<number, number> = { ...starsUpTo(23, 3), 4: 1, 10: 2 };
  const letters = { unlocked: 23, stars, best: {}, current: 23, runs: { 23: run } };

  it('keeps every star, the current level, the unlocked level and the run on Level 24, and writes nothing on load', () => {
    const { store, storage } = storeWith(oldRecord(letters));
    const before = storage.raw();
    const g = lettersOf(store.getState().players[0]);
    expect(g.stars).toEqual(stars);
    expect(g.unlocked).toBe(23);
    expect(g.current).toBe(23);
    expect(g.runs?.[23]).toEqual(run);
    // A to m (Level 5) keeps its 1 star; nothing moved two places up to Jumps.
    expect(g.stars[4]).toBe(1);
    expect(g.stars[24]).toBeUndefined();
    expect(g.stars[25]).toBeUndefined();
    // Loading a current record is no migration: storage is not rewritten.
    expect(storage.raw()).toBe(before);
  });

  it('the run saved on Level 24 still belongs to its set, so it resumes with its two solved words', () => {
    expect(run.set).toBe(lettersSet('5-6'));
    const { store } = storeWith(oldRecord(letters));
    const resumed = store.startRun('letters', 23, rules('5-6', 9999));
    expect(resumed.seed).toBe(4242);
    expect(resumed.solved.map((r) => r.word)).toEqual(['BALLOON', 'PENGUIN']);
    expect(resumed.hintsLeft).toBe(2);
  });

  it('the child is still on Level 24, with Levels 25 and 26 locked until it is finished', () => {
    const { store } = storeWith(oldRecord(letters));
    const g = lettersOf(store.getState().players[0]);
    expect(currentLevel(meta, g)).toBe(23);
    expect(homePill(meta, g, '5-6', 'Level')).toBe('Level 24');
    expect(isLevelOpen(meta, g, '5-6', 24)).toBe(false);
    expect(isLevelOpen(meta, g, '5-6', 25)).toBe(false);
    const plan = planLevels(meta, g, '5-6');
    expect(plan.levelCount).toBe(26);
    expect(plan.maxStars).toBe(78);
    expect(plan.chapters.map((c) => c.title)).toEqual(['Alphabet Train', 'Big and small', 'First sounds', 'Spell it', 'Letter jumps']);
    expect(plan.chapters[4]).toMatchObject({ note: 'some letters are missing', more: false });
    expect(plan.chapters[4].tiles.map((t) => [t.n, t.state])).toEqual([
      [25, 'locked'],
      [26, 'locked'],
    ]);
    expect(lockMessage(plan, 24, 'Level')).toBe('Finish Level 24 to open Level 25.');
    expect(lockMessage(plan, 25, 'Level')).toBe('Finish Level 24 first. Levels open one at a time.');
  });

  it('finishing Level 24 opens Level 25, then Level 25 opens Level 26, then Level 26 ends the game', () => {
    const { store } = storeWith(oldRecord(letters));
    const at24 = store.recordPuzzle('letters', 23, { puzzle: 2, count: 0, usedHint: false, outOfTime: false, word: 'RAINBOW' }, rules('5-6'));
    expect(at24.kind).toBe('saved');
    const done24 = store.recordPuzzle('letters', 23, { puzzle: 3, count: 0, usedHint: false, outOfTime: false, word: 'PUMPKIN' }, rules('5-6'));
    expect(done24).toMatchObject({ kind: 'finished', level: 23, next: 24 });
    // The level card for Level 24 now offers Level 25, as the board's Level 24 card does.
    expect(levelTitle(24)).toBe('You finished Level 24');
    expect(playLabel(25)).toBe('Play Level 25');

    let g = lettersOf(store.getState().players[0]);
    expect(g.current).toBe(24);
    expect(g.unlocked).toBe(24);
    expect(currentLevel(meta, g)).toBe(24);
    expect(homePill(meta, g, '5-6', 'Level')).toBe('Level 25');
    expect(isLevelOpen(meta, g, '5-6', 24)).toBe(true);
    expect(isLevelOpen(meta, g, '5-6', 25)).toBe(false);
    expect(planLevels(meta, g, '5-6').chapters[4].tiles.map((t) => t.state)).toEqual(['current', 'locked']);
    // Every earlier star stayed put.
    for (let i = 0; i < 23; i++) expect(g.stars[i], `Level ${i + 1}`).toBe(stars[i]);

    expect(finishLevel(store, 24, '5-6')).toMatchObject({ kind: 'finished', level: 24, next: 25 });
    g = lettersOf(store.getState().players[0]);
    expect(currentLevel(meta, g)).toBe(25);
    expect(isLevelOpen(meta, g, '5-6', 25)).toBe(true);
    expect(planLevels(meta, g, '5-6').chapters[4].tiles.map((t) => t.state)).toEqual(['done', 'current']);

    expect(finishLevel(store, 25, '5-6')).toMatchObject({ kind: 'finished', level: 25, next: null });
    g = lettersOf(store.getState().players[0]);
    expect(g.current).toBeUndefined();
    expect(currentLevel(meta, g)).toBeNull();
    expect(homePill(meta, g, '5-6', 'Level')).toBe('All done');
    const plan = planLevels(meta, g, '5-6');
    expect(plan.complete).toBe(true);
    expect(plan.chapters[4].tiles.map((t) => t.state)).toEqual(['done', 'done']);
  });

  it('the Escape record and the earned sticker on the same child are untouched', () => {
    const { store } = storeWith(oldRecord(letters));
    const p = store.getState().players[0];
    expect(p.games.escape).toEqual({ unlocked: 3, stars: { 0: 3, 1: 2, 2: 1 }, best: { 0: 6 } });
    expect(Object.keys(p.stickers)).toEqual(['l1']);
  });
});

describe('a child who had finished all 24 levels before the update', () => {
  // What the store wrote after Level 24's fourth solve: unlocked one past it, and no current level.
  const finished = { unlocked: 24, stars: starsUpTo(24, 3), best: {} };

  it('is no longer done: Level 25 is current and open, Level 26 locked behind it', () => {
    const { store } = storeWith(oldRecord(finished));
    const g = lettersOf(store.getState().players[0]);
    expect(g).toEqual(finished);
    expect(currentLevel(meta, g)).toBe(24);
    expect(homePill(meta, g, '7-8', 'Level')).toBe('Level 25');
    expect(isLevelOpen(meta, g, '7-8', 24)).toBe(true);
    expect(isLevelOpen(meta, g, '7-8', 25)).toBe(false);
    const plan = planLevels(meta, g, '7-8');
    expect(plan.complete).toBe(false);
    expect(plan.stars).toBe(72);
    expect(plan.chapters.slice(0, 4).every((c) => c.tiles.every((t) => t.state === 'done'))).toBe(true);
    expect(plan.chapters[4].tiles.map((t) => t.state)).toEqual(['current', 'locked']);
  });

  it('a record with only the old unlocked value (23) still opens Level 25, from the stars', () => {
    const { store } = storeWith(oldRecord({ unlocked: 23, stars: starsUpTo(24, 2), best: {} }));
    const g = lettersOf(store.getState().players[0]);
    expect(g.unlocked).toBe(24);
    expect(currentLevel(meta, g)).toBe(24);
    expect(isLevelOpen(meta, g, '5-6', 24)).toBe(true);
  });

  it.each(BANDS)('ages %s: plays Level 25, then 26, in order, and Level 26 finishes the game', (band) => {
    const { store } = storeWith(oldRecord(finished, band));
    const first = finishLevel(store, 24, band, true);
    // A hint caps Jumps at 2 stars, as on every train level.
    expect(first).toMatchObject({ kind: 'finished', level: 24, stars: 2, next: 25 });
    const last = finishLevel(store, 25, band);
    expect(last).toMatchObject({ kind: 'finished', level: 25, stars: 3, next: null });
    const g = lettersOf(store.getState().players[0]);
    expect(currentLevel(meta, g, band)).toBeNull();
    const total = Object.values(g.stars).reduce((a, b) => a + b, 0);
    expect(total).toBe(24 * 3 + 2 + 3);
    // The finished-game card after Level 26, and the finished state on a later visit, say the same.
    expect(GAME_DONE_TITLE).toBe('You finished every level!');
    expect(gameDoneFact(LEVELS.length, total)).toBe('26 levels, 77 of 78 stars.');
  });
});

describe('no age rule: every band meets the jumps in order', () => {
  it.each(BANDS)('ages %s: a new child starts at Level 1, and Level 26 is never open before Level 25 has a star', (band) => {
    const fresh: GameProgress = { unlocked: 0, stars: {}, best: {} };
    expect(currentLevel(meta, fresh, band)).toBe(0);
    expect(isLevelOpen(meta, fresh, band, 25)).toBe(false);
    const at25: GameProgress = { unlocked: 24, stars: starsUpTo(24), best: {} };
    expect(isLevelOpen(meta, at25, band, 25)).toBe(false);
    expect(isLevelOpen(meta, { ...at25, stars: { ...at25.stars, 24: 1 } }, band, 25)).toBe(true);
  });

  it('ages 9 to 10 see Level 25 open as the first level of its chapter (decision 7), Level 26 still locked', () => {
    const fresh: GameProgress = { unlocked: 0, stars: {}, best: {} };
    expect(isLevelOpen(meta, fresh, '9-10', 24)).toBe(true);
    expect(isLevelOpen(meta, fresh, '9-10', 25)).toBe(false);
    for (const band of ['3-4', '5-6', '7-8'] as const) expect(isLevelOpen(meta, fresh, band, 24), band).toBe(false);
    expect(planLevels(meta, fresh, '9-10').chapters[4].tiles.map((t) => t.state)).toEqual(['open', 'locked']);
  });

  it('a grown-up pick of Level 26 opens it and makes it current, as for any level', () => {
    const { store } = storeWith(oldRecord({ unlocked: 5, stars: starsUpTo(5), best: {} }));
    store.pickLevel('letters', 25, LEVELS.length);
    const g = lettersOf(store.getState().players[0]);
    expect(g.current).toBe(25);
    expect(currentLevel(meta, g)).toBe(25);
    expect(isLevelOpen(meta, g, '5-6', 25)).toBe(true);
  });
});

describe('stickers: the fifth chapter gives none, and the book stays at 40', () => {
  const player = (stars: Record<number, number>, stickers: string[]): Player => {
    const { store } = storeWith(oldRecord({ unlocked: 0, stars, best: {} }));
    const p = store.getState().players[0];
    return { ...p, stickers: Object.fromEntries(stickers.map((id) => [id, { earnedAt: 1, seen: true }])) };
  };

  it('has 40 stickers in the book, 4 of them Letter Builder’s, one per chapter of Levels 1 to 24', () => {
    expect(STICKERS).toHaveLength(40);
    const letters = STICKERS.filter((s) => s.game === 'letters');
    expect(letters.map((s) => [s.id, s.chapter])).toEqual([
      ['l1', 0],
      ['l2', 1],
      ['l3', 2],
      ['l4', 3],
    ]);
    expect(STICKERS.some((s) => s.game === 'letters' && s.chapter === 4)).toBe(false);
  });

  it('finishing Levels 25 and 26 makes no sticker due, and the earned count stays at the four chapters', () => {
    const all = player(starsUpTo(26), ['l1', 'l2', 'l3', 'l4']);
    expect(stickersDue(all)).toEqual([]);
    expect(levelSticker(all)).toEqual({ ids: [] });
    expect(earnedCount(all)).toBe(4);
  });

  it('a child with all 26 levels and no stickers yet is due exactly the four chapter stickers', () => {
    const all = player(starsUpTo(26), []);
    expect(stickersDue(all).filter((id) => id.startsWith('l'))).toEqual(['l1', 'l2', 'l3', 'l4']);
    expect(levelSticker(all).ids).toEqual(['l1', 'l2', 'l3', 'l4']);
  });

  it('Level 24 still finishes Spell it and earns the Pencil, though it is no longer the last level', () => {
    const at24 = player(starsUpTo(24), ['l1', 'l2', 'l3']);
    expect(levelSticker(at24)).toEqual({ ids: ['l4'], sticker: expect.objectContaining({ name: 'Pencil' }) });
    // Jumps alone, without Big jumps, finishes nothing new.
    expect(levelSticker(player(starsUpTo(25), ['l1', 'l2', 'l3', 'l4']))).toEqual({ ids: [] });
  });
});
