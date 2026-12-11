/**
 * Which games a child sees (age-split brief, items 1 and 2), as pure functions with no React and no
 * storage. Every reader takes its answer from here: the route rule, Home, the sticker book, Settings,
 * the level picker and the level card.
 *
 * The rule: each age band starts each game open, under "Extra play" (ages 9 to 10), or hidden until the
 * child has a number of unlock points. Points come only from saved stars, weighted by the game's rank
 * (2.2), and are never stored. A grown-up's Show or Hide (`player.gameOverrides`) comes first.
 */
import { AGE_BANDS, type AgeBand, type GameOverride, type Player } from '../shared/progress';
import { GAMES, GAME_IDS, getGame, type GameEntry, type GameId } from './registry';

/* ---------- The table (1.2) ---------- */

/** Difficulty rank, easiest first: Home's order at ages 3 to 4, and the order games open in. */
export const GAME_RANK: readonly GameId[] = ['sorter', 'pattern', 'letters', 'escape', 'mixer', 'numbers', 'builder', 'math', 'drop'];

/** Unlock points per star in each game. */
export const GAME_WEIGHT: Readonly<Record<GameId, 1 | 2 | 3>> = { sorter: 1, pattern: 1, letters: 1, escape: 2, mixer: 2, numbers: 2, builder: 3, math: 3, drop: 3 };

/** A finished chapter adds this many points times the game's weight. */
export const CHAPTER_POINTS = 5;

/** How a band starts each game: open, extra (ages 9 to 10, below the main games), or the points that open it. */
export type BandRule = 'open' | 'extra' | number;

export const BAND_RULES: Readonly<Record<AgeBand, Readonly<Record<GameId, BandRule>>>> = {
  '3-4': { sorter: 'open', pattern: 'open', letters: 'open', escape: 'open', mixer: 25, numbers: 55, builder: 90, math: 130, drop: 175 },
  '5-6': { sorter: 'open', pattern: 'open', letters: 'open', escape: 'open', mixer: 'open', numbers: 'open', builder: 'open', math: 'open', drop: 'open' },
  '7-8': { sorter: 'open', pattern: 'open', letters: 'open', escape: 'open', mixer: 'open', numbers: 'open', builder: 'open', math: 'open', drop: 'open' },
  '9-10': { sorter: 'extra', pattern: 'extra', letters: 'open', escape: 'open', mixer: 'extra', numbers: 'extra', builder: 'open', math: 'open', drop: 'open' },
};

/** Today's discovery, one fixed game per band (owner decision 5). */
export const DISCOVERY: Readonly<Record<AgeBand, GameId>> = { '3-4': 'sorter', '5-6': 'mixer', '7-8': 'mixer', '9-10': 'escape' };

/* ---------- The rule (1.3) ---------- */

export type AccessState = 'open' | 'extra' | 'hidden';

/** Why: the band table, points reached, stars already in the game, waiting for points, or a grown-up's Show or Hide. */
export type AccessWhy = 'age' | 'points' | 'played' | 'waiting' | 'shown' | 'hidden';

export interface GameAccess {
  state: AccessState;
  why: AccessWhy;
  /** The band's threshold for this game, else null. */
  at: number | null;
}

const isBand = (band: unknown): band is AgeBand => typeof band === 'string' && (AGE_BANDS as readonly string[]).includes(band);
const isGameId = (id: unknown): id is GameId => typeof id === 'string' && (GAME_IDS as readonly string[]).includes(id);

/** The band's rule for a game; an unknown band reads as 5 to 6 (every game open), the band a broken record loads as. */
function ruleFor(id: GameId, band: AgeBand): BandRule {
  return BAND_RULES[isBand(band) ? band : '5-6'][id];
}

/**
 * One game's state for a child (the pure rule): band, unlock points, a star in this game, the grown-up's choice.
 * First match wins:
 * 1. Override 'hide': hidden, why hidden, at every age.
 * 2. Override 'show': open, why shown (an Extra play game moves into the main list).
 * 3. Band rule 'open' or 'extra': that state, why age.
 * 4. Band rule N and points >= N: open, why points.
 * 5. Band rule N and played (a star on a real level of this game): open, why played.
 * 6. Otherwise hidden, why waiting.
 * `at` is N whenever the band rule is a number. Any other override value is ignored.
 */
export function gameAccess(id: GameId, band: AgeBand, points: number, played: boolean, override?: GameOverride): GameAccess {
  const rule = ruleFor(id, band);
  const at = typeof rule === 'number' ? rule : null;
  if (override === 'hide') return { state: 'hidden', why: 'hidden', at };
  if (override === 'show') return { state: 'open', why: 'shown', at };
  if (rule === 'open' || rule === 'extra') return { state: rule, why: 'age', at };
  if (points >= rule) return { state: 'open', why: 'points', at };
  if (played === true) return { state: 'open', why: 'played', at };
  return { state: 'hidden', why: 'waiting', at };
}

/** The same for all nine games. Overrides are read only for registry ids, and only from the map's own entries. */
export function accessTable(
  band: AgeBand,
  points: number,
  played: ReadonlySet<GameId>,
  overrides: Readonly<Record<string, GameOverride>>,
): Record<GameId, GameAccess> {
  const out = {} as Record<GameId, GameAccess>;
  const map = overrides !== null && typeof overrides === 'object' ? overrides : {};
  for (const id of GAME_IDS) {
    const override = Object.hasOwn(map, id) ? map[id] : undefined;
    out[id] = gameAccess(id, band, points, played.has(id), override);
  }
  return out;
}

/* ---------- Unlock points (2.2) ---------- */

/** Saved stars on one level, as a whole number from 0 to 3 (anything else counts as 0). */
function starsOn(stars: Record<number, number> | undefined, level: number): number {
  if (!stars || !Object.hasOwn(stars, level)) return 0;
  const s = stars[level];
  return typeof s === 'number' && Number.isInteger(s) && s >= 1 && s <= 3 ? s : 0;
}

/** A player's saved stars for one registry game, or undefined when it has none. */
function starsOf(player: Player, id: GameId): Record<number, number> | undefined {
  const games = player.games;
  if (!games || typeof games !== 'object' || !Object.hasOwn(games, id)) return undefined;
  const stars = games[id]?.stars;
  return stars && typeof stars === 'object' ? stars : undefined;
}

/** The points one game's saved stars give: each level's stars times the weight, and each finished chapter. */
function gamePoints(entry: GameEntry, stars: Record<number, number> | undefined): number {
  const meta = entry.meta;
  if (!meta || !stars) return 0;
  const weight = GAME_WEIGHT[entry.id];
  let points = 0;
  // Over the game's real levels only, never over the stored keys, so a broken map cannot slow this.
  for (let i = 0; i < meta.levelCount; i++) points += starsOn(stars, i) * weight;
  for (const c of meta.chapters) {
    const end = Math.min(c.start + c.count, meta.levelCount);
    if (c.count <= 0 || c.start < 0 || c.start >= end) continue;
    let done = true;
    for (let i = c.start; i < end && done; i++) done = starsOn(stars, i) > 0;
    if (done) points += CHAPTER_POINTS * weight;
  }
  return points;
}

/**
 * The child's unlock points (2.2): for every registry game, each level's saved stars times the game's
 * weight, plus CHAPTER_POINTS times the weight for each chapter whose every level has a star. Stars on a
 * level at or past the game's level count, or on an unknown game, runs, `current`, `best`, `unlocked` and
 * stickers add nothing. Null player: 0. Never stored; at most 1062.
 */
export function unlockPoints(player: Player | null | undefined): number {
  if (!player) return 0;
  let points = 0;
  for (const entry of GAMES) points += gamePoints(entry, starsOf(player, entry.id));
  return points;
}

/** The most points each game can give (every level at 3 stars, every chapter done). */
export function mostPoints(id: GameId): number {
  const entry = getGame(id);
  if (!entry?.meta) return 0;
  const all: Record<number, number> = {};
  for (let i = 0; i < entry.meta.levelCount; i++) all[i] = 3;
  return gamePoints(entry, all);
}

/** The games with at least one star on a level below their level count. Null player: none. */
export function playedGames(player: Player | null | undefined): Set<GameId> {
  const out = new Set<GameId>();
  if (!player) return out;
  for (const entry of GAMES) {
    const stars = starsOf(player, entry.id);
    const count = entry.meta?.levelCount ?? 0;
    for (let i = 0; i < count; i++) {
      if (starsOn(stars, i) > 0) {
        out.add(entry.id);
        break;
      }
    }
  }
  return out;
}

/* ---------- Helpers (1.4) ---------- */

const OPEN_FOR_EVERYONE: GameAccess = { state: 'open', why: 'age', at: null };

/**
 * Every game's access for a player: the saved band, points, played games and the grown-up's overrides.
 * Null player: every game open, why age (as before anyone is set up).
 */
export function accessFor(player: Player | null | undefined): Record<GameId, GameAccess> {
  if (!player) {
    const out = {} as Record<GameId, GameAccess>;
    for (const id of GAME_IDS) out[id] = { ...OPEN_FOR_EVERYONE };
    return out;
  }
  return accessTable(player.ageBand, unlockPoints(player), playedGames(player), player.gameOverrides ?? {});
}

/** True when the game is on the child's Home: open or under Extra play. */
export function isShown(access: GameAccess | null | undefined): boolean {
  return !!access && access.state !== 'hidden';
}

/** Home's order: easiest first (GAME_RANK) at ages 3 to 4; the registry order (missing-screens 3.6) at 5 to 10. */
export function homeOrder(band: AgeBand | null | undefined): readonly GameId[] {
  return band === '3-4' ? GAME_RANK : GAME_IDS;
}

/** Home's two lists: the games open (main) and under Extra play, each in homeOrder. Hidden games are in neither. */
export function homeGames(player: Player | null | undefined): { main: GameEntry[]; extra: GameEntry[] } {
  const access = accessFor(player);
  const main: GameEntry[] = [];
  const extra: GameEntry[] = [];
  for (const id of homeOrder(player?.ageBand)) {
    const entry = getGame(id);
    if (!entry) continue;
    if (access[id].state === 'open') main.push(entry);
    else if (access[id].state === 'extra') extra.push(entry);
  }
  return { main, extra };
}

/**
 * Today's discovery: the band's fixed game (DISCOVERY) when it is on the child's Home, else null.
 * Null player: Color Mixer, the discovery before this brief.
 */
export function discoveryGame(player: Player | null | undefined): GameId | null {
  if (!player) return DISCOVERY['5-6'];
  const id = DISCOVERY[isBand(player.ageBand) ? player.ageBand : '5-6'];
  return isShown(accessFor(player)[id]) ? id : null;
}

/** The next game that opens with points: the first in GAME_RANK still waiting, with its threshold; null when none waits. */
export function nextUnlock(player: Player | null | undefined): { id: GameId; at: number } | null {
  if (!player) return null;
  const access = accessFor(player);
  for (const id of GAME_RANK) {
    const a = access[id];
    if (a.why === 'waiting' && a.at !== null) return { id, at: a.at };
  }
  return null;
}

/**
 * The games a change opened: hidden for `before` and shown for `after`, in GAME_RANK order. Empty when
 * either player is missing or they are not the same child. A finish path reads the player just before
 * recordPuzzle and just after it.
 */
export function openedBy(before: Player | null | undefined, after: Player | null | undefined): GameId[] {
  if (!before || !after || before.id !== after.id) return [];
  const was = accessFor(before);
  const now = accessFor(after);
  return GAME_RANK.filter((id) => !isShown(was[id]) && isShown(now[id]));
}

/**
 * The games a change hid: shown for `before` and hidden for `after`, in `after`'s homeOrder (the reset
 * copy, item 5.6). Empty when either player is missing or they are not the same child.
 */
export function hiddenBy(before: Player | null | undefined, after: Player | null | undefined): GameId[] {
  if (!before || !after || before.id !== after.id) return [];
  const was = accessFor(before);
  const now = accessFor(after);
  return homeOrder(after.ageBand).filter((id) => isShown(was[id]) && !isShown(now[id]));
}

/**
 * True for Home's New pill (3.9): the game was opened by points, and has no star and no saved run.
 * Opening the game saves a run, so the pill goes after the first visit. A game shown by a grown-up,
 * or open by age, is never new.
 */
export function isNewGame(player: Player | null | undefined, id: GameId): boolean {
  if (!player || !isGameId(id)) return false;
  if (accessFor(player)[id].why !== 'points') return false;
  if (playedGames(player).has(id)) return false;
  const game = Object.hasOwn(player.games, id) ? player.games[id] : undefined;
  const runs = game?.runs;
  return !runs || Object.keys(runs).length === 0;
}

/**
 * The level card's line (3.4), naming the games in the order given (callers pass GAME_RANK order):
 * "New game: Color Mixer!", "New games: Color Mixer and Number Line-up!",
 * "New games: Color Mixer, Number Line-up and Picture Builder!". Unknown ids are left out; none gives ''.
 */
export function newGameLine(ids: readonly GameId[]): string {
  const titles = ids.map((id) => (isGameId(id) ? getGame(id)?.title : undefined)).filter((t): t is string => !!t);
  if (titles.length === 0) return '';
  if (titles.length === 1) return `New game: ${titles[0]}!`;
  return `New games: ${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}!`;
}
