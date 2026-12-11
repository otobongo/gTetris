/**
 * The thin hook over the level reducer (six-games brief 3.1): it saves through the progress store
 * (startRun, recordPuzzle, swapPuzzle, spendHint), checks the daily limit with breakBefore on Next,
 * Play Level and New puzzle, runs the 1 s tick only while the reducer says time counts, opens the
 * level card LEVEL_CARD_DELAY_MS after the fourth solve, and plays the kit's two sounds (a slip, a
 * solve). Everything it decides lives in levelRun.ts; this file only wires it to React and the store.
 *
 * When the store has no player to save to, its answers come back empty ('ignored', null) and the
 * reducer carries the level on in memory, as the built games do.
 *
 * Round 2: a level that finishes a chapter awards this game's sticker and shows it on the card
 * (earnedSticker.ts), and a game with `keepDraft` keeps the slips of the puzzle on screen for the
 * session (draft.ts).
 *
 * Age split (item 3): a level whose finish opens a game on the child's Home names it on the card, with
 * "Play <game>" and "Back to games" (newGames.tsx).
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  activePlayer,
  findPlayer,
  progressStore,
  PUZZLES_PER_LEVEL,
  runOf,
  totalStars,
  type ProgressStore,
  type PuzzleRules,
} from '../../shared/progress';
import { go as routerGo, toHref } from '../../shared/router';
import { sfx } from '../../shared/sound';
import { LEVEL_CARD_DELAY_MS, type LevelCardProps } from '../../shared/ui/LevelCard';
import { breakBefore } from '../../screens/logic/session';
import { openedBy } from '../access';
import type { GameId } from '../registry';
import { newGamesCard } from '../newGames';
import { levelStars, levelTotals } from '../run';
import {
  BACK_TO_GAMES,
  GAME_DONE_TITLE,
  HINT_CAP,
  LEVEL_RULE,
  gameDoneFact,
  levelDoneTitle,
  playLabel,
  slipFact,
} from './copy';
import { clearDraft, draftKey, loadDraft, saveDraft, sessionDrafts, type DraftPlace, type DraftStorage } from './draft';
import { claimLevelSticker, type LevelSticker } from './earnedSticker';
import {
  bandInit,
  dotsOf,
  hintCappedOf,
  initLevelRun,
  isTicking,
  levelRunReducer,
  offerShows,
  randomSeed,
  runInit,
  sharedLine,
  slotOf,
  solveResult,
  type BandChange,
  type KitGame,
  type LevelRunAction,
  type LevelRunApi,
  type LevelRunState,
} from './levelRun';
import { levelPath } from './route';

export type { KitGame, LevelRunApi } from './levelRun';

/** One tick of the time signal. */
export const TICK_MS = 1000;
const HOME = '/';

/** Everything the hook reaches outside itself, so tests can pass their own. All optional. */
export interface UseLevelRunOptions {
  /** Defaults to the app's progressStore. */
  store?: ProgressStore;
  /** A new run seed (run-seeded games only). */
  newSeed?: () => number;
  /** The daily-limit check; true when Break took over. Defaults to session.breakBefore on `store`. */
  breakBefore?: (path: string) => boolean;
  /** Navigation for Play Level and the finished card. Defaults to the router's go. */
  go?: (path: string) => void;
  /** Where a keepDraft game keeps its slips. Defaults to window.sessionStorage; null keeps nothing. Never read without keepDraft. */
  drafts?: DraftStorage | null;
}

const pageVisible = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';

/** Plays one level of a kit game. The game's Play screen calls it once; GameApp mounts a new Play per level. */
export function useLevelRun<P>(game: KitGame<P>, level: number, options: UseLevelRunOptions = {}): LevelRunApi<P> {
  const store = options.store ?? progressStore;
  const progress = useSyncExternalStore(store.subscribe, store.getState, store.getState);

  const [state, setState] = useState<LevelRunState>(() => {
    const player = activePlayer(store.getState());
    return initLevelRun({
      game,
      level,
      band: player?.ageBand ?? '5-6',
      stored: runOf(player, game.id, level),
      now: store.now(),
      newSeed: options.newSeed ?? randomSeed,
      visible: pageVisible(),
    });
  });
  /** The latest state, read synchronously, so a second tap in the same frame sees the first one's effect. */
  const ref = useRef(state);
  /** The player this level saves to, set once it opens. */
  const pid = useRef<string | null>(null);
  /** The sticker this level earned, taken when its last puzzle was saved (after the award it is no longer due). */
  const sticker = useRef<LevelSticker | undefined>(undefined);
  /** The games this level's finish opened on the child's Home, taken with the sticker (age-split 3.2). */
  const opened = useRef<GameId[]>([]);

  // One set of actions for the life of the level: they read `ref`, never a stale render.
  const actions = useMemo(() => {
    const dispatch = (a: LevelRunAction) => {
      const next = levelRunReducer(ref.current, a);
      if (next === ref.current) return;
      ref.current = next;
      setState(next);
    };
    const go = options.go ?? routerGo;
    const brk =
      options.breakBefore ?? ((path: string) => breakBefore(path, { player: activePlayer(store.getState()), now: store.now(), go: options.go }));
    const playerId = () => pid.current ?? store.getState().activePlayerId ?? '';
    const hasPlayer = () => findPlayer(store.getState(), playerId()) !== null;
    const here = levelPath(game.id, level);
    const playing = () => ref.current.phase === 'play' && !ref.current.leaving;

    // The session draft (decision 13): only for a keepDraft game, and only for a saved player.
    const drafts = game.keepDraft === true ? (options.drafts !== undefined ? options.drafts : sessionDrafts()) : null;
    const placeOf = (s: LevelRunState): DraftPlace => ({ playerId: playerId(), game: game.id, level, set: s.run.set, seed: s.run.seed, puzzleNo: s.puzzleNo });
    const draftOf = (s: LevelRunState): string | null => (drafts && hasPlayer() ? draftKey(placeOf(s)) : null);

    /** A band changed in Settings (or another tab) since the puzzle started: it applies at this boundary (D2). */
    const bandChange = (): BandChange | undefined => {
      const live = findPlayer(store.getState(), playerId())?.ageBand ?? null;
      const init = bandInit(ref.current, live);
      if (!init || !live) return undefined;
      return { band: live, run: hasPlayer() ? store.startRun(game.id, level, init, playerId()) : null, now: store.now() };
    };

    const leaveTo = (next: number | null) => {
      if (next === null) {
        dispatch({ type: 'leave' });
        go(HOME);
        return;
      }
      const to = levelPath(game.id, next);
      if (brk(to)) return;
      dispatch({ type: 'leave' });
      go(to);
    };

    return {
      dispatch,
      open() {
        // Save the run this level continues from (new, or moved to a new set), for the active player.
        pid.current = store.ensureActivePlayer();
        const s = ref.current;
        const before = drafts ? runOf(findPlayer(store.getState(), pid.current), game.id, level) : null;
        dispatch({ type: 'stored', run: store.startRun(game.id, level, runInit(s.cfg, s.band, s.run.seed), pid.current) });
        // The puzzle the stored run put on screen may have a kept draft: its slips come back before the first input.
        // A run that only starts now (none was saved, as after a progress reset) has no drafts: any kept for this
        // level's puzzles are left from the old run, so they all go, or a later puzzle would bring back old slips.
        const key = draftOf(ref.current);
        if (!key) return;
        if (!before) {
          for (let puzzleNo = 0; puzzleNo < PUZZLES_PER_LEVEL; puzzleNo++) clearDraft(drafts, draftKey({ ...placeOf(ref.current), puzzleNo }));
          return;
        }
        const kept = loadDraft(drafts, key);
        if (kept) dispatch({ type: 'restore', slips: kept.slips, wrongKeys: kept.wrongKeys });
      },
      slip(key?: string) {
        if (!playing()) return;
        sfx.wrong();
        const before = ref.current;
        dispatch(key === undefined ? { type: 'slip' } : { type: 'slip', key });
        const after = ref.current;
        if (after.slips === before.slips && after.wrongKeys === before.wrongKeys) return;
        const at = draftOf(after);
        if (at) saveDraft(drafts, at, { slips: after.slips, wrongKeys: [...after.wrongKeys] });
      },
      progress: () => dispatch({ type: 'progress' }),
      hold: (on: boolean) => dispatch({ type: 'hold', on }),
      solve() {
        if (!playing()) return;
        const s = ref.current;
        const rules: PuzzleRules = { ...runInit(s.cfg, s.band, s.run.seed), levelCount: s.cfg.levelCount, stars: (r) => levelStars(s.cfg.game, r) };
        // The player from just before the save: the store never changes it in place, so it stays valid.
        const before = findPlayer(store.getState(), playerId());
        const outcome = store.recordPuzzle(game.id, level, solveResult(s), rules, playerId());
        const key = draftOf(s);
        if (key) clearDraft(drafts, key);
        // The level is saved: a chapter it finished gives this game's sticker now, shown on the card.
        if (outcome.kind === 'finished' && hasPlayer()) {
          sticker.current = claimLevelSticker(store, playerId(), game.id);
          opened.current = [...openedBy(before, findPlayer(store.getState(), playerId()))];
        }
        sfx.win();
        dispatch({ type: 'solve', outcome, round: s.round });
      },
      swap() {
        // New puzzle is the stuck offer's button: only while it shows, so a double tap swaps (and saves) once.
        const s = ref.current;
        if (!offerShows(s)) return;
        // The daily limit first, as at every puzzle boundary; the swap waits until after Break.
        if (brk(here)) return;
        const key = draftOf(s);
        if (key) clearDraft(drafts, key);
        const saved = hasPlayer() ? store.swapPuzzle(game.id, level, playerId()) : null;
        dispatch({ type: 'swap', run: saved, band: bandChange(), round: s.round });
      },
      next() {
        const s = ref.current;
        if (s.leaving) return;
        if (s.phase === 'solved') {
          if (brk(here)) return;
          dispatch({ type: 'next', band: bandChange(), round: s.round });
          return;
        }
        // Play Level N on the level card, or in the controls slot once the card is closed
        if (s.phase === 'done' && s.finish && s.card !== 'waiting') leaveTo(s.finish.next);
      },
      useHint() {
        const s = ref.current;
        if (!s.cfg.hints || !playing() || s.hintsLeft <= 0) return;
        // The budget is saved at once: a hint used on a puzzle swapped away stays spent (four-puzzle 3.3).
        const left = hasPlayer() ? store.spendHint(game.id, level, playerId()) : null;
        dispatch({ type: 'hint', left });
      },
      closeCard() {
        const s = ref.current;
        if (s.finish?.next === null) {
          dispatch({ type: 'leave' });
          go(HOME);
          return;
        }
        dispatch({ type: 'card', to: 'closed' });
      },
      total: () => totalStars(findPlayer(store.getState(), playerId()), game.id),
    };
    // Fixed for the level: GameApp mounts a new Play (and so a new hook) for every level.
  }, []);

  useEffect(() => {
    actions.open();
  }, [actions]);

  // The time signal: 1 s ticks while the puzzle is in play, the page is visible, no card is open and nothing holds it.
  const ticking = isTicking(state);
  useEffect(() => {
    if (!ticking) return;
    const id = window.setInterval(() => {
      if (!pageVisible()) return;
      actions.dispatch({ type: 'tick', seconds: TICK_MS / 1000 });
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [ticking, actions]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onChange = () => actions.dispatch({ type: 'visible', on: pageVisible() });
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [actions]);

  // The level card opens LEVEL_CARD_DELAY_MS after the fourth solve.
  useEffect(() => {
    if (state.card !== 'waiting') return;
    const id = window.setTimeout(() => actions.dispatch({ type: 'card', to: 'open' }), LEVEL_CARD_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [state.card, actions]);

  const { cfg, puzzleNo, band, run } = state;
  const puzzle = useMemo(() => game.puzzle(level, puzzleNo, { seed: run.seed, band }), [game, level, puzzleNo, run.seed, band]);

  const card = useMemo((): LevelCardProps | null => {
    const finish = state.finish;
    if (state.card !== 'open' || !finish) return null;
    // A finish that opened a game: its row, "Play <game>" and "Back to games" (age-split 3.5).
    const fresh = newGamesCard(opened.current);
    const moment = fresh ? { newGames: fresh.newGames } : {};
    if (finish.next === null) {
      return {
        title: GAME_DONE_TITLE,
        stars: finish.stars,
        fact: gameDoneFact(cfg.levelCount, actions.total()),
        primary: fresh?.primary ?? { label: BACK_TO_GAMES, href: toHref(HOME) },
        ...(fresh ? { secondary: fresh.secondary } : {}),
        onClose: actions.closeCard,
        sticker: sticker.current,
        ...moment,
        celebrate: 'game',
      };
    }
    const totals = levelTotals(finish.results);
    return {
      title: levelDoneTitle(level + 1),
      stars: finish.stars,
      fact: slipFact(totals.count),
      rule: LEVEL_RULE,
      cap: cfg.hints && totals.usedHint ? HINT_CAP : undefined,
      primary: fresh?.primary ?? { label: playLabel(finish.next + 1), onClick: actions.next },
      secondary: fresh?.secondary ?? { label: BACK_TO_GAMES, href: toHref(HOME) },
      onClose: actions.closeCard,
      sticker: sticker.current,
      ...moment,
      celebrate: 'level',
    };
    // progress: the star total is read from the store when the card opens
  }, [state.card, state.finish, cfg, level, actions, progress]);

  return {
    phase: state.phase,
    level,
    puzzleNo,
    puzzle,
    band,
    dots: dotsOf(state),
    offer: offerShows(state),
    shared: sharedLine(state),
    slip: actions.slip,
    progress: actions.progress,
    hold: actions.hold,
    solve: actions.solve,
    swap: actions.swap,
    next: actions.next,
    hint: cfg.hints ? { left: state.hintsLeft, use: actions.useHint } : null,
    card,
    round: state.round,
    finish: state.finish,
    slot: slotOf(state),
    hintCapped: hintCappedOf(state),
  };
}
