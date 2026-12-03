/* Pure answer checking for Letter Builder. The UI keeps these states in React and only renders them. */
import { HINTS_PER_RUN, type AgeBand } from '../../shared/progress';
import { capRule, capStars } from '../stars';
import type { FillPrompt, MatchPrompt, SoundPrompt, Tile } from './levels';

/* ---------- Stars ---------- */

/** The level card's star rule over the 4 solved puzzles (brief 5, 9.1). */
export const LEVEL_RULE = '3 stars: 1 slip or none. 2 stars: 4 slips or fewer.';

/** Slips are wrong taps. A hint is not a slip: it caps the level at 2 stars (the shared rule, games/stars.ts). */
export const STAR_RULE = `${LEVEL_RULE} ${capRule({ hint: true })}`;

export function starsForSlips(slips: number): number {
  if (slips <= 1) return 3;
  if (slips <= 4) return 2;
  return 1;
}

/** Stars for a finished level: the slip rule, then the shared hint cap, so a hint costs only the third star. */
export function lettersStars(slips: number, usedHint: boolean): number {
  return capStars(starsForSlips(slips), { usedHint });
}

/** Hints per level, shared across its puzzles: a hint spent on a puzzle later swapped away stays spent (brief 3.3). */
export const HINTS_PER_LEVEL = HINTS_PER_RUN;

/**
 * Whether a counted hint caps the level now, so the capped-star mark shows beside the dots (decision 25): a
 * hint used on the puzzle on screen, or on a solved puzzle of the level. Never on the practice level, whose
 * hint does not cap (decision 22). A hint used on a puzzle that was then swapped away is not counted (3.3).
 */
export function lettersCapped(practice: boolean, hintOnScreen: boolean, solved: readonly { usedHint?: boolean }[]): boolean {
  return !practice && (hintOnScreen || solved.some((r) => !!r.usedHint));
}

/**
 * The solved puzzles as the level's stars and card count them. The practice level's hint never caps (decision 22),
 * so a hint saved on one of its puzzles, by a version from before that rule or at another age band, is left out.
 */
export function countedResults<T extends { usedHint: boolean }>(practice: boolean, solved: readonly T[]): readonly T[] {
  return practice ? solved.map((r) => ({ ...r, usedHint: false })) : solved;
}

/* ---------- Fill (train, missing letters, spelling) ---------- */

export interface FillState {
  /** tile id placed in each cell; null = empty. Given cells stay null and are drawn from prompt.cells. */
  placed: (string | null)[];
}

export const newFill = (p: FillPrompt): FillState => ({ placed: p.cells.map(() => null) });

/** Index of the cell the next brick goes into, or -1 when the row is complete. */
export function nextCell(p: FillPrompt, s: FillState): number {
  return p.cells.findIndex((_, i) => !p.given[i] && s.placed[i] === null);
}

export const fillDone = (p: FillPrompt, s: FillState) => nextCell(p, s) === -1;

export function usedIds(s: FillState): Set<string> {
  return new Set(s.placed.filter((x): x is string => x !== null));
}

export type TapResult = 'correct' | 'wrong' | 'ignored';

/** Try a tray brick. Only the right letter for the next cell snaps in; any brick with that letter counts. */
export function tapFill(p: FillPrompt, s: FillState, tileId: string): { state: FillState; result: TapResult } {
  const at = nextCell(p, s);
  const tile = p.tray.find((t) => t.id === tileId);
  if (at < 0 || !tile || usedIds(s).has(tileId)) return { state: s, result: 'ignored' };
  if (tile.ch !== p.cells[at]) return { state: s, result: 'wrong' };
  const placed = s.placed.slice();
  placed[at] = tileId;
  return { state: { placed }, result: 'correct' };
}

/* ---------- The train card (critique P1 item 11) ---------- */

/** One brick place on the train card: a placed letter, the next letter, or the "?" that hides it. */
export interface TrainCardCell {
  ch: string;
  kind: 'placed' | 'next' | 'unknown';
  /** The next letter shown after a slip or a hint wears the hint's ring. */
  ring: boolean;
}

export interface TrainCard {
  /** Jumps levels: the card takes the full width. */
  wide: boolean;
  /** Practice: "Next" over the next letter, drawn as one big brick. */
  practice: boolean;
  /** Nothing while the run is done. */
  cells: TrainCardCell[];
  /** The run's name once it is done ("A to E", or "A C F G" on Jumps levels), else null. */
  done: string | null;
  /** The hidden status line for VoiceOver: empty once the run is done, as the help line says so. */
  status: string;
  /** Jumps levels after a hint: the A to Z strip above the card row. */
  strip: boolean;
}

/**
 * What the train card shows. Practice: "Next" and the first empty place's letter. Any other run: the last one or
 * two placed letters, then a "?" place, which becomes the next letter's ringed brick after a slip or a hint
 * (`revealed`) until that letter is placed. A finished run shows its name.
 */
export function trainCard(p: FillPrompt, s: FillState, opts: { practice: boolean; revealed: boolean; strip: boolean }): TrainCard {
  const at = nextCell(p, s);
  const wide = !!p.gaps;
  if (at < 0) {
    const done = p.gaps ? p.cells.join(' ') : `${p.cells[0]} to ${p.cells[p.cells.length - 1]}`;
    return { wide, practice: opts.practice, cells: [], done, status: '', strip: false };
  }
  const ch = p.cells[at];
  const strip = wide && opts.strip;
  if (opts.practice) return { wide, practice: true, cells: [{ ch, kind: 'next', ring: false }], done: null, status: `Next: ${ch}`, strip };
  const placed = p.cells.slice(Math.max(0, at - 2), at).map((c): TrainCardCell => ({ ch: c, kind: 'placed', ring: false }));
  const last: TrainCardCell = opts.revealed ? { ch, kind: 'next', ring: true } : { ch: '?', kind: 'unknown', ring: false };
  return { wide, practice: false, cells: [...placed, last], done: null, status: opts.revealed ? `Next letter: ${ch}` : 'Next letter: unknown', strip };
}

/** The A to Z strip on Jumps levels after a hint: every letter, with the run's own letters lit. */
export function letterStrip(p: FillPrompt): { ch: string; lit: boolean }[] {
  return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((ch) => ({ ch, lit: p.cells.some((c) => c.toUpperCase() === ch) }));
}

/* ---------- Practice: Level 1 for ages 3 to 4 ---------- */

/** Ages 3 to 4 first learn to move and drop the letters, on Level 1 only (`level` is 1-based). From Level 2 the order counts. */
export const isPracticeLevel = (band: AgeBand, level: number): boolean => band === '3-4' && level === 1;

/** Practice: a brick goes into its own cell, the first empty one with its letter, whatever the order. Never wrong. */
export function placeOwn(p: FillPrompt, s: FillState, tileId: string): { state: FillState; result: 'correct' | 'ignored'; cell: number } {
  const tile = p.tray.find((t) => t.id === tileId);
  const cell = tile && !usedIds(s).has(tileId) ? p.cells.findIndex((ch, i) => ch === tile.ch && !p.given[i] && s.placed[i] === null) : -1;
  if (cell < 0) return { state: s, result: 'ignored', cell: -1 };
  const placed = s.placed.slice();
  placed[cell] = tileId;
  return { state: { placed }, result: 'correct', cell };
}

/** A box on screen, as getBoundingClientRect gives it. */
export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Practice: a drop counts by the brick the child sees, not only the finger under it. The dragged brick is
 * over the answer row when the two overlap at all top to bottom and by at least a quarter of the brick's
 * width across, so a brick let go a little high (finger on the picture) or a little low still goes in.
 */
export function overlapsDrop(brick: Rect, drop: Rect): boolean {
  const bw = brick.right - brick.left;
  if (bw <= 0 || brick.bottom <= brick.top || drop.right <= drop.left || drop.bottom <= drop.top) return false;
  const across = Math.min(brick.right, drop.right) - Math.max(brick.left, drop.left);
  const down = Math.min(brick.bottom, drop.bottom) - Math.max(brick.top, drop.top);
  return down > 0 && across >= bw / 4;
}

/* ---------- Next and Play ---------- */

/** How long Next and Play wait after they appear before a pointer click that did not start on them counts. */
export const NEXT_READY_MS = 350;

/** True once a button shown at `shownAt` has been up `ms` (both in ms on the same clock). */
export const readyAfter = (shownAt: number, now: number, ms = NEXT_READY_MS): boolean => now - shownAt >= ms;

/** Keyboard: find a free tray brick showing this letter (case-insensitive), preferring the correct one. */
export function tileForKey(p: FillPrompt, s: FillState, key: string): string | null {
  const used = usedIds(s);
  const free = p.tray.filter((t) => !used.has(t.id) && t.ch.toUpperCase() === key.toUpperCase());
  return free[0]?.id ?? null;
}

/** Hint: a free brick that fits the next cell. */
export function hintFill(p: FillPrompt, s: FillState): string | null {
  const at = nextCell(p, s);
  if (at < 0) return null;
  const used = usedIds(s);
  return p.tray.find((t) => !used.has(t.id) && t.ch === p.cells[at])?.id ?? null;
}

/* ---------- Match (upper with lower case) ---------- */

export interface MatchState {
  /** uppercase letters already paired */
  matched: string[];
  selected: { side: 'upper' | 'lower'; id: string } | null;
}

export const newMatch = (): MatchState => ({ matched: [], selected: null });

export const matchDone = (p: MatchPrompt, s: MatchState) => s.matched.length === p.letters.length;

function tileOf(p: MatchPrompt, side: 'upper' | 'lower', id: string): Tile | undefined {
  return (side === 'upper' ? p.upper : p.lower).find((t) => t.id === id);
}

export type MatchResult = 'select' | 'pair' | 'wrong' | 'ignored';

export function tapMatch(
  p: MatchPrompt,
  s: MatchState,
  side: 'upper' | 'lower',
  id: string,
): { state: MatchState; result: MatchResult; other?: string } {
  const tile = tileOf(p, side, id);
  if (!tile || s.matched.includes(tile.ch.toUpperCase())) return { state: s, result: 'ignored' };
  const sel = s.selected;
  if (!sel || sel.side === side) return { state: { ...s, selected: { side, id } }, result: 'select' };
  const other = tileOf(p, sel.side, sel.id)!;
  if (other.ch.toUpperCase() === tile.ch.toUpperCase()) {
    return { state: { matched: [...s.matched, tile.ch.toUpperCase()], selected: null }, result: 'pair', other: sel.id };
  }
  return { state: { ...s, selected: null }, result: 'wrong', other: sel.id };
}

/** Hint: the partner of the selected brick, or else both bricks of the first unpaired letter. */
export function hintMatch(p: MatchPrompt, s: MatchState): string[] {
  if (s.selected) {
    const t = tileOf(p, s.selected.side, s.selected.id)!;
    const list = s.selected.side === 'upper' ? p.lower : p.upper;
    const partner = list.find((x) => x.ch.toUpperCase() === t.ch.toUpperCase());
    return partner ? [partner.id] : [];
  }
  const letter = p.upper.find((t) => !s.matched.includes(t.ch))?.ch;
  if (!letter) return [];
  return [p.upper.find((t) => t.ch === letter)!.id, p.lower.find((t) => t.ch === letter.toLowerCase())!.id];
}

/* ---------- First sounds ---------- */

export const checkSound = (p: SoundPrompt, ch: string) => ch.toUpperCase() === p.answer.toUpperCase();

export const hintSound = (p: SoundPrompt) => p.options.find((t) => t.ch === p.answer)?.id ?? null;
