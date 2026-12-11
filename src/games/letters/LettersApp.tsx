import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
  DEFAULT_PLAYER_NAME,
  HINTS_PER_RUN,
  findPlayer,
  gameOf,
  progressStore,
  resolveRun,
  runOf,
  totalStars,
  useActivePlayer,
  useSettings,
  type AgeBand,
  type LevelRun,
  type Player,
  type PuzzleOutcome,
  type PuzzleResult,
  type PuzzleRules,
} from '../../shared/progress';
import { isBandMove } from '../../shared/progress/model';
import { go, replace, toHref } from '../../shared/router';
import { letterName, say } from '../../shared/speech';
import { Brick, IconButton, LEVEL_CARD_DELAY_MS, LevelCard, PressButton, PuzzleDots, Screen, TopBar, useLayout, useSolveBurst, type BrickColor } from '../../shared/ui';
import { breakBefore } from '../../screens/logic/session';
import { STICKERS, stickerCells, stickersDue } from '../../screens/logic/stickers';
import { openedBy } from '../access';
import { currentLevel } from '../meta';
import { newGamesCard } from '../newGames';
import type { GameId } from '../registry';
import { STUCK, STUCK_START, lettersLevelStars, lettersSet, levelTotals, puzzleOnScreen, rotateQueue, stuckStep, type StuckEvent } from '../run';
import { capRule } from '../stars';
import {
  BACK_TO_GAMES,
  GAME_DONE_NOTE,
  GAME_DONE_TITLE,
  GAP_LINE,
  gameDoneFact,
  levelFact,
  levelTitle,
  nextLabel,
  offerLine,
  offerName,
  playLabel,
  PRACTICE_LINE,
  PRACTICE_SPEECH,
  spokenSolved,
  swapLine,
} from './copy';
import { LEVELS, isSpelling, makePuzzles, type Prompt } from './levels';
import { LEVEL_RULE, countedResults, isPracticeLevel, lettersCapped, readyAfter } from './logic';
import { meta } from './meta';
import { innerWidth } from './sizing';
import { FillView, MatchView, SoundView } from './Views';
import './letters.css';

const GAME = 'letters';
const HOME = '/';
const levelPath = (level: number) => `/game/letters/${level + 1}`;

/**
 * Letter Builder. `#/game/letters` opens the child's current level (games/meta.ts currentLevel), or
 * the finished state when every level has stars. `#/game/letters/<n>` plays only the current level;
 * any other n goes back to `#/game/letters`. Children never see a level grid (brief 2.1, 7.4).
 */
export default function LettersApp({ params }: { params: string[] }) {
  const player = useActivePlayer();
  const current = currentLevel(meta, gameOf(player, GAME));
  const key = params.join('/');
  const n = params.length ? Number(params[0]) : NaN;
  const asked = Number.isInteger(n) && n >= 1 && n <= LEVELS.length ? n - 1 : -1;
  // Which level may play is decided when the route changes, never while a level is on screen: its
  // fourth solve moves `current` on, and the level card must stay up over the finished level.
  const [entry, setEntry] = useState(() => ({ key, ok: asked >= 0 && asked === current }));
  let ok = entry.ok;
  if (entry.key !== key) {
    ok = asked >= 0 && asked === current;
    setEntry({ key, ok });
  }
  const target = !params.length ? (current === null ? null : levelPath(current)) : ok ? null : '/game/letters';

  useEffect(() => {
    if (target) replace(target);
  }, [target]);

  if (target) return null;
  if (!params.length) return <Finished player={player} />;
  return <Play key={asked} level={asked} player={player} />;
}

/** Avatar and name, as on the board. Puzzle progress lives in the dots under the title. */
function PlayerStrip({ player }: { player: Player | null }) {
  const name = player?.name ?? DEFAULT_PLAYER_NAME;
  return (
    <div className="lb-player">
      <Brick color={player?.color ?? 'blue'} width={34} height={34} radius={12} style={{ fontSize: 18 }}>
        {name.trim().charAt(0).toUpperCase() || '?'}
      </Brick>
      <span className="lb-player__name">{name}</span>
    </div>
  );
}

/** What to show and say for each puzzle. Speech is read aloud only when the child taps a speaker or a picture. */
function promptText(p: Prompt, practice: boolean): { text: string; speech: string } {
  if (practice && p.kind !== 'match' && p.kind !== 'sound') return { text: PRACTICE_LINE, speech: PRACTICE_SPEECH };
  switch (p.kind) {
    case 'train': {
      // Jumps levels: the same words on screen and from the speaker (item 12).
      if (p.gaps) return { text: GAP_LINE, speech: GAP_LINE };
      const a = p.cells[0];
      const b = p.cells[p.cells.length - 1];
      return { text: `Tap ${a} to ${b} in order.`, speech: `Tap the letters in order, from ${letterName(a)} to ${letterName(b)}.` };
    }
    case 'missing':
      return { text: 'Find the missing letters.', speech: 'Which letters are missing? Fill the gaps.' };
    case 'match':
      return { text: 'Match big and small letters.', speech: 'Match each big letter with its small letter.' };
    case 'sound':
      return { text: 'What does it start with?', speech: `${p.word.word}. What letter does ${p.word.word} start with?` };
    case 'spell':
      return { text: 'Tap the letters to build the word.', speech: p.word!.word };
  }
}

/** The sticker a level card shows: its name and its 25 mosaic cells, row by row. */
export interface NewSticker {
  name: string;
  cells: (BrickColor | null)[];
}

/**
 * Letter Builder stickers the player is due once a level is saved (decision 19): the ids to award now and the
 * first one, for the level card. Only this game's stickers; any other stays for Home and the sticker book.
 */
export function levelSticker(player: Player | null): { ids: string[]; sticker?: NewSticker } {
  const ids = stickersDue(player).filter((id) => STICKERS.find((s) => s.id === id)?.game === GAME);
  const first = STICKERS.find((s) => s.id === ids[0]);
  return first ? { ids, sticker: { name: first.name, cells: stickerCells(first) } } : { ids };
}

/** A fresh run seed: it fixes the level's runs, letters, pictures, word order and trays. */
const newSeed = () => (Math.random() * 2 ** 31) | 0;

/**
 * The seed a level opens with. The stored seed stays while the set is the same or only the band moved
 * (solved puzzles keep their place); a first run or a set version bump gets the fresh seed, as in the kit games.
 */
export function openSeed(stored: { set: string; seed: number } | null | undefined, set: string, fresh: number): number {
  return stored && (stored.set === set || isBandMove(stored.set, set)) ? stored.seed : fresh;
}

/** Where the puzzle on screen stands. */
type Moment = 'play' | 'solved' | 'levelDone';

type Finish = Extract<PuzzleOutcome, { kind: 'finished' }>;

function Play({ level, player }: { level: number; player: Player | null }) {
  const layout = useLayout();
  const { voice } = useSettings();
  // The band the puzzle on screen started with: a band changed later applies from the next puzzle (2.3, D2).
  const [band, setBand] = useState<AgeBand>(() => player?.ageBand ?? '5-6');
  const spelling = isSpelling(level);
  const set = lettersSet(band);
  const [run, setRun] = useState<LevelRun>(() => {
    const stored = runOf(player, GAME, level);
    // keepSolved: a band change keeps the solved puzzles and refills the rest with the new band's words.
    return resolveRun(stored, { set, seed: openSeed(stored, set, newSeed()), hintsLeft: HINTS_PER_RUN, keepSolved: true }, progressStore.now());
  });
  // Words already built when the level opened or the band last changed, so the puzzles never repeat one after a band change.
  const [built, setBuilt] = useState(() => run.solved.map((r) => ({ puzzle: r.puzzle, word: r.word })));
  const puzzles = useMemo(() => makePuzzles(level, run.seed, band, built, player?.id ?? ''), [level, run.seed, band, built, player?.id]);

  const [moment, setMoment] = useState<Moment>('play');
  const [finish, setFinish] = useState<Finish | null>(null);
  const [cardOpen, setCardOpen] = useState(false);
  /** Remounts the puzzle view on Next and on a swap. */
  const [nonce, setNonce] = useState(0);
  const [swapped, setSwapped] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(run.hintsLeft ?? HINTS_PER_RUN);
  /** A counted hint was used on the puzzle on screen: usedHintRef, mirrored for the capped-star mark (decision 25). */
  const [hintOnScreen, setHintOnScreen] = useState(false);
  /** The sticker this level earned, taken when its fourth puzzle was saved (after the award it is no longer due). */
  const [sticker, setSticker] = useState<NewSticker | undefined>(undefined);
  /** The games this level's finish opened on the child's Home, taken with the sticker (age-split 3.2). */
  const [opened, setOpened] = useState<GameId[]>([]);
  const [stuck, setStuck] = useState(STUCK_START);
  const slipsRef = useRef(0);
  const usedHintRef = useRef(false);
  const hintRef = useRef<(() => boolean) | null>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  /** The small burst from the board on a solve (owner, 2026-12-11); the level's fourth solve leaves it to the card. */
  const burst = useSolveBurst();
  /** Where focus goes after the next render: the tray's first tile (after Next or a swap) or the slot's button. */
  const focusNext = useRef<'tray' | 'slot' | null>(null);
  const timer = useRef<number>(0);
  /**
   * When Next or Play last appeared in the tray well, and whether a mouse press has started on it since. The
   * touch that placed the last letter can still send a click to the button that took its place, and a child's
   * quick second tap or click on that letter lands on the button too: a finger or pen click, or the second
   * click of a double-click (detail 2), counts only once the button has been up 350 ms. A single mouse click
   * that began on the button counts at once, and keyboard clicks (detail 0) always count.
   */
  const shownAt = useRef(0);
  const mousePressed = useRef(false);
  const showSlot = () => {
    shownAt.current = performance.now();
    mousePressed.current = false;
  };
  const strayClick = (e: MouseEvent) =>
    e.detail > 0 && !(mousePressed.current && e.detail === 1) && !readyAfter(shownAt.current, performance.now());

  const limit = STUCK.letters[band];
  /** The puzzle on screen. It stays put after a solve, while the run's queue already points at the next one. */
  const [puzzle, setPuzzle] = useState(() => puzzleOnScreen(run));
  const prompt = puzzles[puzzle];
  // Ages 3 to 4 first learn to drag on Level 1, by the band the puzzle on screen started with.
  const practice = isPracticeLevel(band, level + 1);
  const { text, speech } = promptText(prompt, practice);
  const playing = moment === 'play';
  const offer = playing && stuck.offer;
  /**
   * What the top bar speaker says now, and a tap on the help line too: the offer line while it shows, and once
   * the puzzle is solved its solved line, as the help line shows it (critique P1 item 4).
   */
  const spoken = offer ? offerLine(spelling) : playing ? speech : spokenSolved(prompt);
  const levelCount = LEVELS.length;
  const playerId = () => player?.id ?? progressStore.ensureActivePlayer();
  const stuckOn = (e: StuckEvent) => setStuck((s) => stuckStep(s, e, limit));

  // Save the run when the level opens (new, or moved to the new band's set). Nothing else is saved mid-puzzle.
  useEffect(() => {
    if (player) progressStore.startRun(GAME, level, { set, seed: run.seed, hintsLeft: HINTS_PER_RUN, keepSolved: true }, player.id);
    // Once, when the level opens.
  }, []);

  // The time signal: seconds with no right tap, only while the puzzle is on screen, the page is visible and no card is open (3.1).
  useEffect(() => {
    if (!playing || cardOpen || limit.seconds === null) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      stuckOn({ type: 'tick', seconds: 1 });
    }, 1000);
    return () => window.clearInterval(id);
    // stuckOn only reads `limit`, which is fixed for the level.
  }, [playing, cardOpen, limit.seconds]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    const to = focusNext.current;
    if (!to) return;
    focusNext.current = null;
    const el = to === 'slot' ? slotRef.current?.querySelector<HTMLElement>('a, button') : bodyRef.current?.querySelector<HTMLElement>('.lb-tray button');
    el?.focus();
  });

  /**
   * A band changed since the puzzle on screen started (Settings or another tab) takes over here, at the next
   * puzzle: the run moves to the new band's set and keeps its solved puzzles (keepSolved), and the unsolved
   * ones get the new band's words, skipping every word built so far (2.3, 4.3, D2).
   */
  const withBandNow = (from: LevelRun): LevelRun => {
    const live = findPlayer(progressStore.getState(), player?.id ?? '')?.ageBand;
    if (!live || live === band) return from;
    const init = { set: lettersSet(live), seed: from.seed, hintsLeft: HINTS_PER_RUN, keepSolved: true };
    const moved = player ? progressStore.startRun(GAME, level, init, player.id) : resolveRun(from, init, progressStore.now());
    setBand(live);
    setBuilt(moved.solved.map((r) => ({ puzzle: r.puzzle, word: r.word })));
    setRun(moved);
    return moved;
  };

  /** Back to a puzzle's first position: its slips, hint and stuck counts start again. */
  const freshPuzzle = (event: 'start' | 'swap', start: LevelRun) => {
    const from = withBandNow(start);
    setPuzzle(puzzleOnScreen(from));
    slipsRef.current = 0;
    usedHintRef.current = false;
    setHintOnScreen(false);
    stuckOn({ type: event });
    setSwapped(event === 'swap');
    setNonce((x) => x + 1);
    setMoment('play');
    focusNext.current = 'tray';
    burst.clear();
  };

  const rules: PuzzleRules = { set, seed: run.seed, hintsLeft: HINTS_PER_RUN, keepSolved: true, levelCount, stars: lettersLevelStars };
  // A hint saved on a practice puzzle never caps the level (decision 22).
  if (practice) rules.stars = (results) => lettersLevelStars(countedResults(true, results));

  const solved = () => {
    const result: PuzzleResult = { puzzle, count: slipsRef.current, usedHint: usedHintRef.current, outOfTime: false };
    if (prompt.kind === 'spell' && prompt.word) result.word = prompt.word.word;
    // The player from just before the save: the store never changes it in place, so it stays valid.
    const before = findPlayer(progressStore.getState(), playerId());
    let outcome = progressStore.recordPuzzle(GAME, level, result, rules, playerId());
    if (outcome.kind === 'ignored') {
      // The store refused the result (never expected): keep playing on this screen, so a solve is never lost to the child.
      const results = [...run.solved, result];
      outcome =
        results.length >= 4
          ? { kind: 'finished', level, stars: rules.stars(results), results, next: level + 1 < levelCount ? level + 1 : null }
          : { kind: 'saved', run: { ...run, queue: run.queue.filter((x) => x !== puzzle), solved: results } };
    }
    if (outcome.kind === 'saved') {
      setRun(outcome.run);
      setMoment('solved');
      showSlot();
      focusNext.current = 'slot';
      burst.fire(() => boardOf(bodyRef.current));
      return;
    }
    if (outcome.kind !== 'finished') return;
    if (player) {
      // The level is saved: award the stickers it finished for this game, and show the first on the card.
      const due = levelSticker(findPlayer(progressStore.getState(), player.id));
      for (const id of due.ids) progressStore.awardSticker(id, player.id);
      setSticker(due.sticker);
      setOpened([...openedBy(before, findPlayer(progressStore.getState(), player.id))]);
    }
    setFinish(outcome);
    setMoment('levelDone');
    showSlot();
    window.clearTimeout(timer.current);
    // The card plays its own completed chime when it opens (celebrate), so nothing plays here.
    timer.current = window.setTimeout(() => setCardOpen(true), LEVEL_CARD_DELAY_MS);
  };

  const next = () => {
    if (breakBefore(levelPath(level))) return;
    freshPuzzle('start', run);
  };

  const swap = () => {
    // The daily limit first, as at every puzzle boundary (2.4); the swap waits until after Break.
    if (breakBefore(levelPath(level))) return;
    const saved = (player ? progressStore.swapPuzzle(GAME, level, player.id) : null) ?? { ...run, queue: rotateQueue(run.queue) };
    setRun(saved);
    freshPuzzle('swap', saved);
  };

  const askHint = () => {
    if (hintsLeft <= 0 || !playing) return;
    if (!hintRef.current?.()) return;
    // The level's 3 hints are a budget, saved at once: a hint used on a puzzle swapped away stays spent (3.3).
    const left = player ? progressStore.spendHint(GAME, level, player.id) : null;
    setHintsLeft(left ?? Math.max(0, hintsLeft - 1));
    // The practice level is never wrong, so its hint glows and spends but never caps the stars (decision 22).
    if (!practice) {
      usedHintRef.current = true;
      setHintOnScreen(true);
    }
  };

  const playNextLevel = (to: number) => {
    if (breakBefore(levelPath(to))) return;
    go(levelPath(to));
  };

  const closeCard = () => {
    setCardOpen(false);
    if (finish?.next === null) {
      go(HOME);
      return;
    }
    // The tray well then holds the same Play button, and focus goes there (brief 10).
    showSlot();
    focusNext.current = 'slot';
  };

  const hint = (
    <IconButton icon="hint" label="Hint" badge={hintsLeft} disabled={hintsLeft <= 0 || !playing} onClick={askHint} variant="yellow" />
  );

  let slot: ReactNode = null;
  if (moment === 'solved') {
    slot = (
      <PressButton variant="green" size="lg" icon="play" iconEnd className="lb-next bw-appear" onClick={(e) => strayClick(e) || next()}>
        {nextLabel(spelling)}
      </PressButton>
    );
  } else if (moment === 'levelDone' && finish && !cardOpen) {
    slot =
      finish.next === null ? (
        <PressButton variant="green" size="lg" className="lb-next bw-appear" href={toHref(HOME)}>
          {BACK_TO_GAMES}
        </PressButton>
      ) : (
        <PressButton variant="green" size="lg" icon="play" iconEnd className="lb-next bw-appear" onClick={(e) => strayClick(e) || playNextLevel(finish.next!)}>
          {playLabel(finish.next + 1)}
        </PressButton>
      );
  } else if (moment === 'levelDone') {
    // Behind the card the well stays as it was at the last solve, with no controls.
    slot = <span className="lb-next-space" aria-hidden="true" />;
  }

  const viewProps = {
    active: playing,
    onSlip: () => {
      slipsRef.current += 1;
      setSwapped(false);
      stuckOn({ type: 'fail' });
    },
    onProgress: () => {
      setSwapped(false);
      stuckOn({ type: 'progress' });
    },
    onDone: solved,
    hintRef,
    hint,
    innerW: innerWidth(layout.mode, layout.width),
    instruction: swapped ? swapLine(spelling) : text,
    helpOverride: offer ? offerLine(spelling) : null,
    // Ages 3 to 4 get one chime and a short ring when the offer appears (decision 8, by the band of the puzzle on screen).
    offer: offer ? <IconButton icon="swap" label={offerName(spelling)} variant="green" className="bw-appear" cue={band === '3-4'} onClick={swap} /> : null,
    slot: slot ? (
      <div ref={slotRef} className="lb-slot-wrap" onPointerDown={(e) => (mousePressed.current = e.pointerType === 'mouse')}>
        {slot}
      </div>
    ) : undefined,
    practice,
    helpSpeech: voice ? spoken : null,
    // The level's fourth solve: the card's chime follows, so the view leaves out its good sound.
    lastPuzzle: run.solved.length === 3,
  };

  const solvedNow = moment !== 'play';
  const doneCount = moment === 'levelDone' ? 4 : run.solved.length;
  const capped = lettersCapped(practice, hintOnScreen, finish?.results ?? run.solved);
  const dots = <PuzzleDots solved={doneCount} puzzle={solvedNow ? Math.max(1, doneCount) : undefined} noun={spelling ? 'word' : 'puzzle'} capped={capped} />;

  const card = (() => {
    if (!cardOpen || !finish) return null;
    // A finish that opened a game: its row, "Play <game>" and "Back to games" (age-split 3.5).
    const fresh = newGamesCard(opened);
    if (finish.next === null) {
      const total = totalStars(findPlayer(progressStore.getState(), player?.id ?? progressStore.getState().activePlayerId ?? ''), GAME);
      return (
        <LevelCard
          title={GAME_DONE_TITLE}
          stars={finish.stars}
          fact={gameDoneFact(levelCount, total)}
          sticker={sticker}
          newGames={fresh?.newGames}
          primary={fresh?.primary ?? { label: BACK_TO_GAMES, href: toHref(HOME) }}
          secondary={fresh?.secondary}
          onClose={closeCard}
          celebrate="game"
        />
      );
    }
    const totals = levelTotals(countedResults(practice, finish.results));
    return (
      <LevelCard
        title={levelTitle(level + 1)}
        stars={finish.stars}
        fact={levelFact(spelling, totals.count)}
        rule={LEVEL_RULE}
        cap={totals.usedHint ? capRule({ hint: true }) : undefined}
        sticker={sticker}
        newGames={fresh?.newGames}
        primary={fresh?.primary ?? { label: playLabel(finish.next + 1), onClick: () => playNextLevel(finish.next!) }}
        secondary={fresh?.secondary ?? { label: BACK_TO_GAMES, href: toHref(HOME) }}
        onClose={closeCard}
        celebrate="level"
      />
    );
  })();

  return (
    <Screen className="lb-screen" gap={14}>
      {burst.layer}
      <TopBar
        title={`Level ${level + 1}`}
        backLabel="Back to home"
        below={dots}
        action={
          // With Voice off there is nothing to hear, so the right cell is the empty slot (decision 20).
          !voice ? undefined : offer ? (
            // While the offer shows, the speaker reads the offer line (brief 10).
            <IconButton icon="speaker" label="Read the help line aloud" onClick={() => say(spoken)} />
          ) : (
            <IconButton icon="speaker" label={spelling ? 'Say the word' : 'Hear it again'} onClick={() => say(spoken)} />
          )
        }
      />
      {prompt.kind === 'train' && (
        // Train levels: the run's name sits in a pill under the top bar, so the card below can show the next letter (item 11).
        <p className="lb-runpill">{prompt.label}</p>
      )}
      <PlayerStrip player={player} />
      <div className="lb-body" key={`${puzzle}:${nonce}`} ref={bodyRef}>
        {prompt.kind === 'match' ? (
          <MatchView prompt={prompt} {...viewProps} />
        ) : prompt.kind === 'sound' ? (
          <SoundView prompt={prompt} {...viewProps} />
        ) : (
          <FillView prompt={prompt} {...viewProps} />
        )}
      </div>
      {card}
    </Screen>
  );
}

/**
 * Where the solve burst starts: the view's top block (the picture or train card over the answer row, or the
 * picture over the word), whose positioned card hides each piece until it rises past it. The pairs view has no
 * top block: its upper tray, the row that hops.
 */
const boardOf = (body: HTMLElement | null) => body?.querySelector('.lb-top') ?? body?.querySelector('.lb-tray') ?? null;

/**
 * The finished state (brief 2.5): every level has stars. The top bar names the game, the empty tray
 * well sits behind the scrim, and the card's one button, the Escape key and the scrim all go Home.
 */
function Finished({ player }: { player: Player | null }) {
  return (
    <Screen className="lb-screen" gap={14}>
      <TopBar title="Letter Builder" backLabel="Back to home" />
      <div className="lb-body lb-body--finished">
        <div className="lb-view">
          <div className="lb-top" />
          <div className="lb-well lb-well--empty" aria-hidden="true" />
        </div>
      </div>
      <LevelCard
        title={GAME_DONE_TITLE}
        total={{ stars: totalStars(player, GAME), max: LEVELS.length * 3 }}
        fact={gameDoneFact(LEVELS.length, totalStars(player, GAME))}
        note={GAME_DONE_NOTE}
        primary={{ label: BACK_TO_GAMES, href: toHref(HOME) }}
        onClose={() => go(HOME)}
      />
    </Screen>
  );
}
