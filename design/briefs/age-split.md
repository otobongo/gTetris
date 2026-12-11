# Brief: games by age, with unlocks (design and build)

Status: **draft, waiting for the owner's approval. Nothing is built until it is approved.** Date 2026-12-11, branch `fix/usability-pass` at `5a91448`.
Surface: the web app (`src/`, React 19, Vite, TypeScript, Vitest, Playwright) and its design canvas (`design/canvas/*.dc.html`), phone 390x844 and tablet 834x1194 (inner frame 596x853 at zoom 1.4). Children 3 to 10, mostly iPad and iPhone in Safari. Progress is saved on the device in local storage.

Sources: the owner's decisions `brickwise-usability-wip/age-split-2026-12-11/decisions.md` (decisions 1 to 7 and the start table); the earlier decisions `brickwise-usability-wip/decisions.md` (1 to 41) and `critique-2026-12-02/decisions-p1.md` (1 to 8), none undone here; the house briefs `four-puzzle-levels.md`, `six-games.md`, `missing-screens.md`, `critique-p1.md`; the code on this branch.

**Guide pack.** Batch 2 builders (app screens and boards) load `impeccable` once, before starting: run `/Users/anita/.claude/skills/impeccable/scripts/impeccable context --target <the folder you edit>`, then read only `reference/craft-floor.md`. The context step reports no PRODUCT.md and an incumbent visual system: `src/styles/tokens.css`, the boards and this brief are the authority. Do not run init. Batch 1 (rules and data), the test agents and the security agent load nothing. No nativefit (web app). The brick world stays as it is: purple ground, studded bricks, Baloo 2, the existing tokens. No new colour, font, radius, gradient or token. No emoji. No em or en dashes in copy, code comments or boards. No design review afterwards unless the owner asks.

**What approving this brief approves:** the rule and values in sections 1 to 9, the file split in section 10, and exactly the existing-test edits in section 11.1. No other existing test may be changed, skipped or loosened. Section 13 holds the open questions; the build follows each recommended answer unless the owner answers otherwise.

---

## 0. Rules this brief changes, and rules it keeps

| Earlier rule | Where | Change | Why |
|---|---|---|---|
| Every child sees all nine games, in one list, in one order | missing-screens 3.6, its decision 6 | Ages 3 to 4 start with four games and five more open with points. Ages 9 to 10 see four games under an "Extra play" heading. A grown-up can show or hide any game. Ages 3 to 4 list the games easiest first; ages 5 to 10 keep the 3.6 order. | Owner decisions 1 to 4 (2026-12-11) |
| Today's discovery opens Color Mixer | six-games 11.1, decision 2 | One fixed game per band: 3 to 4 Shape Sorter, 5 to 8 Color Mixer, 9 to 10 Brick Escape. The kicker "Today's discovery" stays. | Owner decision 5 |
| The sticker book counts 40 for every child | missing-screens 3.3, Home's stats line | The book holds the stickers of the games on the child's Home, every sticker the child has earned, and the 12 discovery stickers. | Owner decision 6 |
| "The one exclamation is 'You finished every level!'" | four-puzzle 9, six-games 8 | One more milestone line: "New game: Color Mixer!" | Item 3 |
| Settings Progress rows "in Home order" | six-games 3.4 | Kept. Home order now depends on the band, so the rows follow the child's Home order. | Item 4 |
| `SCHEMA_VERSION` 3 | four-puzzle 6.3 | 4: a player may hold `gameOverrides`. | Item 7 |

Kept as they are: decisions 1 to 41 and P1 decisions 1 to 8. In particular: decision 10 (a band's start level, so an Extra play game opens at its harder start level, as today); decision 19 (the new sticker on the level card); P1 decision 3 (no speaker on the level card, confetti and `sfx.done`); P1 decision 2 (Home's speaker, now reading only the games on Home); decision 20 (no speaker with Voice off); decision 35 (Home's 700 ms card guard); speech only after a tap; D5 and D6 of the four-puzzle brief. Stars, levels, runs and stickers of every game stay saved whatever Home shows (owner decision 7).

---

## 1. The rule

### 1.1 Where it lives

One new file, `src/games/access.ts`, beside `meta.ts`, `registry.ts` and `run.ts`. It holds every decision about which games a child sees, as pure functions with no React and no storage. Every reader takes its answer from here: the route rule, Home, the sticker book, Settings, the level picker and the level card.

### 1.2 The table

The owner's start table, with the thresholds from item 2. "Opens at N" means hidden until the child has N unlock points.

| Game | Rank | Weight | 3 to 4 | 5 to 6 | 7 to 8 | 9 to 10 |
|---|---|---|---|---|---|---|
| Shape Sorter | 1 | 1 | open | open | open | extra |
| Pattern Train | 2 | 1 | open | open | open | extra |
| Letter Builder | 3 | 1 | open | open | open | open |
| Brick Escape | 4 | 2 | open | open | open | open |
| Color Mixer | 5 | 2 | opens at 25 | open | open | extra |
| Number Line-up | 6 | 2 | opens at 55 | open | open | extra |
| Picture Builder | 7 | 3 | opens at 90 | open | open | open |
| Brick Calculator | 8 | 3 | opens at 130 | open | open | open |
| Brick Drop | 9 | 3 | opens at 175 | open | open | open |

```ts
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
```

### 1.3 The function

```ts
export type AccessState = 'open' | 'extra' | 'hidden';
/** Why: the band table, points reached, stars already in the game, waiting for points, or a grown-up's Show or Hide. */
export type AccessWhy = 'age' | 'points' | 'played' | 'waiting' | 'shown' | 'hidden';
export interface GameAccess { state: AccessState; why: AccessWhy; /** The band's threshold for this game, else null. */ at: number | null }

/** One game's state for a child (the pure rule): band, unlock points, a star in this game, the grown-up's choice. */
export function gameAccess(id: GameId, band: AgeBand, points: number, played: boolean, override?: GameOverride): GameAccess;
/** The same for all nine games. */
export function accessTable(band: AgeBand, points: number, played: ReadonlySet<GameId>, overrides: Readonly<Record<string, GameOverride>>): Record<GameId, GameAccess>;
```

The checks, first match wins:
1. Override `'hide'`: `hidden`, why `hidden`, at every age.
2. Override `'show'`: `open`, why `shown`. This puts the game in the main list, an Extra play game included (open question 5).
3. Band rule `'open'` or `'extra'`: that state, why `age`.
4. Band rule N and `points >= N`: `open`, why `points`.
5. Band rule N and `played` (at least one star on a real level of this game): `open`, why `played` (open question 1).
6. Otherwise `hidden`, why `waiting`.

`at` is N whenever the band rule is a number, so Settings can say "Opens at 55 points". `played` and `points` come only from saved stars (item 2). An override value other than `'show'` or `'hide'`, or for a game id not in the registry, is ignored. Points of exactly N open the game.

### 1.4 Helpers in the same file

| Function | Answer |
|---|---|
| `unlockPoints(player)` | The child's points (item 2). Null player: 0. |
| `playedGames(player)` | The games with at least one star on a level below their `levelCount`. |
| `accessFor(player)` | `accessTable` from the saved band, points, played games and `player.gameOverrides`. Null player: every game `open`, why `age` (as today, before anyone is set up). |
| `isShown(access)` | `access.state !== 'hidden'`. |
| `homeOrder(band)` | `GAME_RANK` at ages 3 to 4; `GAME_IDS` (the registry order, missing-screens 3.6) at 5 to 10. |
| `homeGames(player)` | `{ main, extra }`: the `GameEntry`s whose state is `open` and `extra`, each in `homeOrder`. Hidden games are in neither. |
| `discoveryGame(player)` | `DISCOVERY[band]` when it is shown, else null. |
| `nextUnlock(player)` | The first game in `GAME_RANK` whose why is `waiting`, with its `at`; null when none waits. |
| `openedBy(before, after)` | The games hidden for `before` and shown for `after`, in `GAME_RANK` order. Empty when either is null or the ids differ. |
| `hiddenBy(before, after)` | The games shown for `before` and hidden for `after`, in `homeOrder` (reset copy, item 5.6). |
| `isNewGame(player, id)` | True when the why is `points` and the game has no star and no saved run (Home's New pill, item 3.9). |
| `newGameLine(ids)` | The card line (item 3.4). |

---

## 2. Weighted stars

### 2.1 Ranking and weights

The orchestrator's draft is kept. It follows the owner's table order, and the play model in 2.3 gives fair steps with it.

| Rank | Game | Weight | Why it sits here |
|---|---|---|---|
| 1 | Shape Sorter | 1 | Match a shape to its hole. Level 1 has 2 pieces; no reading, no order. |
| 2 | Pattern Train | 1 | One tap per puzzle; the child sees what repeats. |
| 3 | Letter Builder | 1 | Letters and ABC order. Level 1 is the ages 3 to 4 practice level, where nothing is wrong. |
| 4 | Brick Escape | 2 | Planning moves ahead. Open at 3 to 4 by the owner's table, and harder than the three above. |
| 5 | Color Mixer | 2 | Colour names and what two paints make. Taps only. |
| 6 | Number Line-up | 2 | Counting and order, 1 to 6, by swapping towers. |
| 7 | Picture Builder | 3 | Copy a picture square by square, then from memory. |
| 8 | Brick Calculator | 3 | Adding and taking away, with a typed answer. |
| 9 | Brick Drop | 3 | Real time: falling bricks while planning. The hardest at 3 to 4, even at the 1.6x speed of decision 9. |

### 2.2 Unlock points

**Formula.** For each registered game with a level count: every level `i` from 0 to `levelCount - 1` with saved stars `s` (1 to 3) adds `s x weight`. Every chapter with at least one level adds `5 x weight` when each of its levels has at least one star. That is all.

- Letter Builder's "Letter jumps" (no sticker) and Brick Escape's "Master" (one level) count as chapters.
- A star on a level key at or past `levelCount`, a star on an unknown game id, runs, `current`, `best`, `unlocked` and stickers add nothing.
- Points are never stored. Every reader works them out from `player.games[id].stars`, so they cannot drift from the stars. Code: a loop over each game's real level indexes (never over the stored keys), so a broken map cannot slow it.

**The real counts** (from the registry on this branch) and the most each game can give:

| Game | Weight | Levels | Stars | Chapters | Most points |
|---|---|---|---|---|---|
| Shape Sorter | 1 | 9 | 27 | 3 | 42 |
| Pattern Train | 1 | 12 | 36 | 3 | 51 |
| Letter Builder | 1 | 26 | 78 | 5 | 103 |
| Brick Escape | 2 | 31 | 93 | 6 | 246 |
| Color Mixer | 2 | 9 | 27 | 3 | 84 |
| Number Line-up | 2 | 12 | 36 | 2 | 92 |
| Picture Builder | 3 | 12 | 36 | 3 | 153 |
| Brick Calculator | 3 | 12 | 36 | 2 | 138 |
| Brick Drop | 3 | 12 | 36 | 3 | 153 |
| All nine | | 135 | 405 | 30 | 1062 |

The four games open at 3 to 4 can give 442 points at 3 stars everywhere.

**For a grown-up:** a star is 1 point in Shape Sorter, Pattern Train and Letter Builder, 2 in Brick Escape, Color Mixer and Number Line-up, 3 in the last three. A finished chapter is 5, 10 or 15.

### 2.3 Thresholds

**Final: Color Mixer 25, Number Line-up 55, Picture Builder 90, Brick Calculator 130, Brick Drop 175.** Each step needs 5 points more than the step before (25, then 30, 35, 40 and 45 more). The draft was 20, 50, 90, 140 and 200.

**The play model** (estimates, not play data; one table edit tunes them):
- A session is one day at the 20 minute default limit (`LIMIT_DEFAULT`). A typical child of 3 to 4 spends about 15 of those minutes finishing levels; the rest goes to Home, stuck puzzles and swaps.
- Minutes per level (4 puzzles) at 3 to 4: Shape Sorter 2 to 7 (2 to 8 pieces), Pattern Train 2 to 3, Letter Builder 2.5 to 6, Brick Escape 4.5 (4x4) to 9 (6x6), Color Mixer 2.5 to 3.5, Number Line-up 3, Picture Builder 4 to 7, Brick Calculator 3.5, Brick Drop 5.
- Levels a typical child of 3 to 4 can finish: Shape Sorter 9, Pattern Train 9, Letter Builder 11, Brick Escape 8, Color Mixer 9, Number Line-up 8, Picture Builder 5, Brick Calculator 4, Brick Drop 3 (66 in all, 360 points at 2 stars).
- The child goes round the games on Home in order, one level each, 2 stars a level. A slow child plays 10 minutes at 1.8 stars with fewer levels in reach (39); a keen child 20 minutes at 2.5 stars with more (86).

**The session in which each game opens:**

| Child | Thresholds | Color Mixer | Number Line-up | Picture Builder | Brick Calculator | Brick Drop | Levels in reach run out |
|---|---|---|---|---|---|---|---|
| Typical | draft | 2 | 4 | 6 | 9 | 13 | 18 |
| Typical | **final** | **2** | **4** | **6** | **8** | **12** | 18 |
| Slow | draft | 3 | 6 | 9 | 13 | not at 3 to 4 | 13 |
| Slow | **final** | **3** | **7** | **10** | **12** | not at 3 to 4 | 13 |
| Keen | draft | **1** | 2 | 4 | 6 | 8 | 18 |
| Keen | **final** | **2** | **3** | **4** | **6** | **8** | 18 |

A child who plays only one of the four start games opens Color Mixer in session 2 or 3. The one exception is a keen child who plays nothing but Pattern Train (2 minute levels), who opens it in session 1.

**Why the draft changes:**
- **20 becomes 25.** At 20 a keen child opens Color Mixer at the end of the very first session. 25 is about the first chapter of Shape Sorter and Pattern Train at 2 stars (11 points each) and two more levels. The first session belongs to the four games, and the first new game comes in session 2 or 3.
- **Smaller late steps.** In the draft the last step takes a typical child 4 sessions, just when the levels they can do run thin, and Brick Drop at 200 lands in session 13 of 18. At 175 it lands in session 12, when the child has 188 of the 360 points in reach, so about half are still ahead. A typical child who never plays Picture Builder or Brick Calculator still reaches 175: the four start games, Color Mixer and Number Line-up hold 243 reachable points.
- **One finish never opens two games.** One level adds at most 24 points (3 stars x 3, plus a chapter's 5 x 3). Every step after the first is 30 or more.
- **A slow child of 3 to 4 does not reach Brick Drop.** That is intended: it is the real-time game. The child gets it at age 5 (every game is open at 5 to 6), or when a grown-up shows it.

### 2.4 Existing players

Points count every saved star, also stars earned before this ships, because there is no other source. On the first launch after the update, a child of 3 to 4 sees every game whose threshold their saved stars already reach (and every game they have stars in, open question 1), with no moment. The next level card that crosses a threshold shows the moment (item 3). Nothing is written on load.

---

## 3. The new-game moment

### 3.1 When

On the card that opens after a level's fourth solve (`celebrate` `'level'` or `'game'`), in all nine games, when that finish opens at least one game on the child's Home. Never on the finished state of a later visit, never on Home, and never after a band change or a grown-up's Show: those open games with no card.

### 3.2 How it is worked out

Each finish path keeps the player from just before `recordPuzzle` (the store's state is never changed in place, so the old object stays valid) and reads the player after it: `opened = openedBy(before, after)`. It keeps `opened` with the sticker it already keeps, so the card shows both.
- Kit: `useLevelRun.ts` `solve()`, beside `sticker.current = claimLevelSticker(...)`.
- Brick Escape: `SlideGame.tsx` `finishIfSolved`, into the `finish` state beside `sticker`.
- Brick Drop: `drop/Play.tsx` `solved()`, beside `setSticker(stageSticker(...))`.
- Letter Builder: `LettersApp.tsx` `solved()`, beside `setSticker(due.sticker)`.

An `'ignored'` outcome (no player) opens nothing. A game set to Hide is never in `opened`; a game already shown (Show, or played) is never in it either.

### 3.3 Layout

The LevelCard gains one optional prop. Without it the card's markup is exactly today's.

```ts
/** Games this level opened on the child's Home (age-split brief, item 3). Drawn under the sticker, read with the fact line. */
newGames?: LevelCardNewGames;
export interface LevelCardNewGames {
  /** "New game: Color Mixer!" */
  line: string;
  /** Each new game's Home art, decorative. */
  art: ReactNode;
}
```

New file `src/games/newGames.tsx`: `newGamesCard(ids: readonly GameId[])` returns `{ newGames, primary, secondary }` or null for an empty list, so the four games share one builder. The art is `GameArt` (`src/screens/parts/Art.tsx`) at `scale={1.25}` for each game, in a row.

| Part | Value |
|---|---|
| Place | Under the sticker row, or under the stars when there is no sticker; before the fact line. The card's order: title, stars, sticker, new game, fact, rule, cap, buttons. |
| Block | `<div class="bw-levelcard__newgame" id="{id}-newgame">`: flex row, centred, gap `--bw-sp-5` (12), margin `0 0 var(--bw-sp-5)`, `text-align: start`. The same values as `.bw-levelcard__sticker`. |
| Art | `.bw-levelcard__newgame-art`: flex row, `flex: none`, gap `--bw-sp-3` (8). Each game's 56x44 Home art at 1.25 is 70x55, so it lines up with the 69 px sticker mosaic above it. `aria-hidden` (GameArt already is). |
| Line | `.bw-levelcard__newgame-line`: `--bw-fs-panel` 18, weight 800, `--bw-lh-panel`, `--bw-text`, `text-wrap: balance`, margin 0. White on the card's `#5444b8` top is 7.3:1. |
| Height | The block adds about 67 px. The tallest card (a two-line title, stars, a sticker, a new game, the fact, a two-line rule, two buttons) is about 525 px, inside a 375x667 screen less the scrim's 16 px each side. A taller card scrolls inside the scrim, as today. |

### 3.4 Copy

| Where | Copy |
|---|---|
| One game | "New game: {Color Mixer}!" |
| Two games | "New games: {Color Mixer} and {Number Line-up}!" |
| Three or more | "New games: {Color Mixer}, {Number Line-up} and {Picture Builder}!" |
| Primary button | "Play {Color Mixer}": the first new game in rank order |
| Secondary button | "Back to games" |
| Everything else | Unchanged: the title, stars, sticker line, fact, rule and cap |

No "unlock" in any child or grown-up copy.

### 3.5 Buttons and closing

- **Primary** is a link to the new game's registry route (`#/game/mixer`). The route rule opens that game's current level (Level 1 at 3 to 4), and Break first when today's time is used up, as for any game.
- **Secondary** goes Home. On the game-done card (the last level of a game), which today has only "Back to games", the two buttons are the same.
- **Escape key and scrim:** as today. Between levels the card closes and the controls slot shows the game's own "Play Level {n}" with focus on it, so going on with the same game stays one tap away. After the last level they go Home.
- Closing the card means "not now": the new game waits on Home with its New pill (3.9).

### 3.6 Two or more games at once

With these numbers one finish cannot open two games (2.3). The code still handles it: one block, one line naming every new game in rank order, each game's art in the row, and the primary button playing the first (the easiest).

### 3.7 VoiceOver

The card stays a `role="dialog"` labelled by its title. Its description reads the fact, then the sticker line, then the new-game line: `aria-describedby="{id}-fact {id}-sticker {id}-newgame"`, leaving out any part not shown. Focus starts on "Play Color Mixer" (the primary's `data-autofocus`). The art is hidden from assistive tech. No live region and no speech (P1 decision 3). VoiceOver says: "You finished Level 3, dialog. 4 puzzles, no slips. New sticker: Star. New game: Color Mixer! Play Color Mixer, button."

### 3.8 Motion, sound and reduced motion

- The card's confetti and one `sfx.done` as today (P1 item 3). No extra sound, no bigger burst.
- The new-game row settles with the sticker row: `animation: bw-sticker-in 320ms ease-out` (opacity and scale 0.92 to 1). Together they are the card's one authored moment.
- Reduced motion: the still confetti as today, and the row fades in over 150 ms with no scale. Its two lines (`.bw-levelcard__newgame { animation: bw-fade-in 150ms linear; }` and `.bw-levelcard__newgame { animation-duration: 150ms !important; }`) go inside the last `@media (prefers-reduced-motion: reduce)` block of `ui.css`, never in a new block after it, and every existing line there stays as it is (`levelParts.test.ts:141` reads that block).

### 3.9 Afterwards, on Home

The new game's card shows on Home at the end of the list (ages 3 to 4 list games easiest first, item 4.1). Its pill reads "New" in the yellow tone (`Pill tone="yellow"`: `--bw-on-yellow` on `--bw-accent`, 6.7:1) in place of "Level 1", and its accessible name ends "New game." (`homeCardName`). The pill shows while `isNewGame` holds: opened by points, no star and no saved run. Opening the game saves a run (every game does on opening a level), so the pill goes after the first visit. A game opened by a grown-up's Show gets no New pill. Nothing moves on Home.

### 3.10 Files

`src/shared/ui/LevelCard.tsx` (the prop, the block, the description), `src/shared/ui/ui.css`, `src/games/newGames.tsx` (new), `src/games/kit/useLevelRun.ts`, `src/games/slide/SlideGame.tsx`, `src/games/drop/Play.tsx`, `src/games/letters/LettersApp.tsx`. The shapes returned by `slide/puzzles.ts` (`levelCard`, `finishedCard`) do not change (`slide/puzzles.test.ts:88-89` pins them); Escape passes the new parts to `LevelCard` beside them.

---

## 4. Home

### 4.1 The lists

- **Main list** under the existing "Games" heading: the games whose state is `open`, in `homeOrder(band)`.
- **Order.** Ages 3 to 4: rank order, easiest first. Every game that opens later sits after the four start games in the same order, so it always joins at the end and no known card moves. Children who cannot read find games by place and art. Ages 5 to 10 keep the approved 3.6 order, so nothing moves for them (open question 3).
- **Extra play** (ages 9 to 10): an `h2` "Extra play" with the "Games" heading's class (`sc-h2 sc-home__games-h`: 22 px above, 10 px below), then a second `ul.sc-games` with the `extra` games, two columns on the tablet. The same cards, the same pills (their band start levels, decision 10). No note after the heading.
- **Hidden games** have no card, no gap and no placeholder (owner decision 1).
- **No game at all** (only after grown-up choices): the "Games" heading, then `<p class="sc-sub">A grown-up can show games in Settings.</p>`. No speaker and no discovery card.

Phone fit: ages 3 to 4 show 4 to 9 cards, the list scrolls as today when it is longer than the screen. Ages 9 to 10 show nine cards and a heading; the list scrolls as today.

### 4.2 Today's discovery

| Band | Game | Open in that band | Card title (the game's registry sub) |
|---|---|---|---|
| 3 to 4 | Shape Sorter | yes, from the start | "Match each shape to its hole" |
| 5 to 6 | Color Mixer | yes | "Mix two colors to make a new one" |
| 7 to 8 | Color Mixer | yes | "Mix two colors to make a new one" |
| 9 to 10 | Brick Escape | yes, a main game | "Slide bricks out their doors" |

- The kicker "Today's discovery" stays (six-games 8.8). The art becomes the game's Home art (`GameArt`, 56x44), in place of today's red and blue discs, so the card and the game's own card look alike. The link goes to the game's registry route.
- The markup stays `<a class="sc-discovery" href="...">` with no new attribute (`screensRender.test.ts:64` reads it).
- When a grown-up hides the band's game, there is no discovery card.
- At 3 to 4 and 9 to 10 the discovery repeats the first card of the list. That is fine: the big yellow card is the way in for a child who does not scan the list.

### 4.3 The speaker

Home's speaker (P1 item 2) reads "Pick a game." and then the titles of the cards on Home, in screen order: the main list, then Extra play. It never reads a hidden game or the discovery card. The ring counts cards across both lists, and the scroll into view looks for `.sc-gamecard` in the scroll container, not only the first list. The lines are rebuilt when the list changes (a memo on the ids). With no card on Home there is no speaker.

### 4.4 The stats line

"{stars} stars · {got}/{total} stickers", name "{stars} stars and {got} of {total} stickers. Open the sticker book". Stars are every saved star of every game (`totalStars(player)`, owner decision 7, unchanged). The sticker numbers come from the book (item 6).

### 4.5 Files

`src/screens/Home.tsx`, `src/screens/logic/levels.ts` (`homeCardName` adds "New game."), and the helpers from `access.ts` (batch 1). `screens.css` needs no new value; the Extra play list reuses `.sc-games` and `.sc-games--two`.

---

## 5. Settings: the child's games

### 5.1 Place and gate

A new panel right after "{name}'s age", because the age decides the start. Settings is already behind the grown-up check (`GrownUpOnly`: the sum, or the PIN when one is set), so the panel is too. Nothing else on any child screen writes a grown-up choice.

### 5.2 The control

Each game gets the existing `Segmented` control with three items: **By age**, **Show**, **Hide**. A switch cannot hold three states, and a menu hides the choice behind a tap and is new to the app. The Segmented control is already on this screen for the age and the timer, so the grown-up knows it.

| Item | Accessible name | Stored |
|---|---|---|
| By age (default) | "By age" | nothing (no entry) |
| Show | "Always show" | `'show'` |
| Hide | "Always hide" | `'hide'` |

The group's name is "{Color Mixer} on {Leo}'s Home". A tap saves at once: `progressStore.setGameOverride(id, 'show' or 'hide', kid.id)`, or `null` for By age. The Segmented control plays `sfx.tap`. No toast. A game the child is playing right now is not cut off; Home and the route rule follow at the next screen change.

### 5.3 Layout

| Part | Value |
|---|---|
| Panel | `section.sc-panel` `aria-labelledby="set-games"` |
| Head | `.sc-panel__head`: `h2#set-games.sc-panel__title.sc-panel__title--sm` "{Leo}'s games"; at ages 3 to 4 only, on the right, `.sc-accent-text` "{29} points" ("1 point"), as the skills panel shows its stars |
| Lines | `p.sc-sub.sc-sub--small`, copy in 5.4 |
| List | `ul` with no bullets; one `li` per game, nine rows, in `homeOrder(band)`, hidden games in their place |
| Row | flex, `align-items: center`, gap `--bw-sp-5` (12), `min-height: 60px`, padding `--bw-sp-2` (6) top and bottom; rows divided by `2px solid var(--bw-well)`, as the Progress rows |
| Text | left, `flex: 1 1 auto; min-width: 0`, a column: name `--bw-fs-sub` 15/800 white; status `--bw-fs-helper` 13/700 `--bw-text-2` (7.6:1 on the panel); both wrap |
| Control | right, `flex: none; width: 196px`: three items about 58 px wide and at least 44 px tall, so "By age" fits on one line at 15/800 with room to spare |

Unselected items are `--bw-text-2` on `--bw-well` (9.9:1); the pressed item is `--bw-on-yellow` on `--bw-accent` (6.7:1). New classes `sc-gamesw`, `sc-gamesw__row`, `sc-gamesw__text`, `sc-gamesw__name`, `sc-gamesw__status` in `screens.css`, token values only.

### 5.4 Copy

Apostrophes follow the file the line joins: straight in `Settings.tsx`, curly (’) in `levels.ts` and `help.ts`.

| Where | Copy |
|---|---|
| Line 1, ages 3 to 4 | "Ages 3 to 4 start with four games. Next to open: {Number Line-up} at {55} points." With no game waiting: "Ages 3 to 4 start with four games. No game is waiting for points." |
| Line 2, ages 3 to 4 | "A star earns 1, 2 or 3 points, by game. A finished chapter earns 5 times that." |
| Line 1, ages 5 to 6 and 7 to 8 | "Every game is open at ages {5 to 6}." |
| Line 1, ages 9 to 10 | "At ages 9 to 10, four easier games sit under Extra play." |
| Last line | Ages 3 to 4: "By age follows {Leo}'s age and points. Show and Hide stay until you change them." Ages 5 to 10: "By age follows {Maya}'s age. Show and Hide stay until you change them." |

Status under each name, from the game's `why`:

| Why | Status |
|---|---|
| `age`, open | "On Home" |
| `age`, extra | "On Home, in Extra play" |
| `points` | "On Home, opened at {25} points" |
| `played` | "On Home, played before" |
| `waiting` | "Opens at {55} points" |
| `shown` | "On Home" |
| `hidden` | "Hidden" |

### 5.5 What a grown-up sees for Leo (4, 29 points)

Shape Sorter, Pattern Train, Letter Builder, Brick Escape "On Home"; Color Mixer "On Home, opened at 25 points"; Number Line-up "Opens at 55 points"; Picture Builder "Opens at 90 points"; Brick Calculator "Opens at 130 points"; Brick Drop "Opens at 175 points". Every row on By age.

### 5.6 Resets say what hides again

Points come from stars, so a reset can hide a game again. The confirm says so, only when it is true (`hiddenBy` of the player now and the player after the reset).
- **Settings, "Reset {Maya}'s progress":** "Stars, levels and stickers go back to the start on this device. Games opened with stars hide again. This can't be undone." The middle sentence shows only when a game would hide. "Reset every child's progress" adds the same sentence when any child would lose a game.
- **The picker, "Start {Shape Sorter} over"** (`pickerCopy(...).reset`): the helper and the confirm body gain, before "This can’t be undone." in the body and at the end of the helper: "{Color Mixer} hides again until {Leo} earns it." or "{Color Mixer} and {Number Line-up} hide again until {Leo} earns them." The toast is unchanged.

### 5.7 The level picker for a hidden game

The picker still lists every game for a grown-up (Settings' Progress rows link to all nine). For a game hidden on the child's Home:
- Under the intro, in the intro's style: "{Brick Drop} is hidden on {Leo}’s Home. Show it under {Leo}’s games in Settings."
- The footer reads "Set {Stage 1} for {Leo}" even for the active child: it saves the pick and returns to Settings with today's toast ("{Leo} plays {Stage 1} next in {Brick Drop}."), as for another child (D5). It never opens the hidden game.

`pickerCopy` gains a field `hidden: string | null` (the line, or null when the game is shown), worked out from `accessFor(player)`. `Levels.tsx` passes `active && shown` where it passes `active` today, and opens the game only then. The button, the toast and the status lines keep their wording.

### 5.8 Support

One new question in `helpFaqs`, after "How does my child replay a level?", in both account modes: Q "Why does my child see only some games?" A "Ages 3 to 4 start with four games, and more open as your child earns stars. Ages 9 to 10 find four easier games under Extra play. In Settings, under your child’s games, you can show or hide any game."

### 5.9 Files

`src/screens/Settings.tsx` (the panel, the confirm sentence, the Progress rows in `homeOrder`), `src/screens/Levels.tsx`, `src/screens/logic/levels.ts`, `src/screens/logic/help.ts`, `src/screens/screens.css`.

---

## 6. The sticker book

### 6.1 Which stickers are in a child's book

`bookStickers(player)` in `src/screens/logic/stickers.ts`: `STICKERS`, in their order, keeping a sticker when it is a discovery sticker, or the child has earned it, or its game is shown on the child's Home (open or extra). `bookCount(player)` gives `{ got, total }` over that set. `STICKERS` and the 40 stickers themselves do not change; `stickersDue` is unchanged, so a finished chapter still awards its sticker.

### 6.2 Totals

| Child | Game stickers | Discovery | Total |
|---|---|---|---|
| 3 to 4, start: Escape 5, Letters 4, Sorter 3, Pattern 3 | 15 | 12 | **27** |
| 3 to 4 after Color Mixer (+3) | 18 | 12 | 30 |
| after Number Line-up (+2) | 20 | 12 | 32 |
| after Picture Builder (+3) | 23 | 12 | 35 |
| after Brick Calculator (+2) | 25 | 12 | 37 |
| after Brick Drop (+3) | 28 | 12 | 40 |
| 5 to 6, 7 to 8 | 28 | 12 | 40 |
| 9 to 10 (Extra play games count) | 28 | 12 | 40 |

A game set to Hide takes its unearned stickers out of the count; a game set to Show adds them. The 12 discovery stickers stay in every book (open question 8).

### 6.3 Copy

| Where | Copy |
|---|---|
| Top bar sub | "{got} of {total} stickers" |
| Speaker (ages 3 to 6, Voice on) | "Sticker book. You have {got} of {total} stickers. Tap a sticker to see it." |
| All found | "Every sticker found!" when `got === total` |
| Page lines | As today, counted over the book's stickers on that page |
| Home | 4.4 |

### 6.4 A sticker earned in a game that is now hidden

It stays earned, shows in colour in its slot, counts in `got` and in `total`, and opens its card as today: its name, "From {Brick Drop} · {Small bricks}", Say the name and Close. An earned sticker's card has no Play button, so nothing leads into the hidden game. A missing sticker of a hidden game is not in the book.

### 6.5 Files

`src/screens/logic/stickers.ts`, `src/screens/Stickers.tsx`, `src/screens/Home.tsx`.

---

## 7. Saved progress

### 7.1 The new field

```ts
/** A grown-up's choice for one game on one child's Home (Settings, the child's games). No entry: follow age. */
export type GameOverride = 'show' | 'hide';
/** Most overrides kept per child; more are dropped on load. */
export const MAX_GAME_OVERRIDES = 32;
// Player:
  /** Games a grown-up set to always show or always hide, by registry game id. Absent or no entry: by age. */
  gameOverrides?: Record<string, GameOverride>;
```

Only the overrides are stored. Unlocks are never stored: they come from stars (item 2). The field is left out when it is empty, so every existing player object, and every test that compares one, stays as it is. `Player.updatedAt`'s comment adds "or game overrides".

### 7.2 Validation (`sanitize`, through a new `cleanOverrides` in `cleanPlayer`)

- Not an object, or an array: no field.
- Keep an entry only when its key passes `isSafeKey` and `/^[a-z]{1,20}$/` (every registry id does), and its value is exactly `'show'` or `'hide'`. Anything else is dropped, never thrown.
- At most 32 entries, the first 32 kept in key order.
- Nothing about it depends on the version number.

### 7.3 Store action

`setGameOverride(gameId, value: GameOverride | null, playerId?)` in `ProgressStore`, through a pure `setGameOverride(state, playerId, gameId, value, now)` in `model.ts`: the same id and value checks; `null` removes the entry; the field goes when it is empty; a change sets `updatedAt` to now; a call that changes nothing returns the same state, so nothing is written. Settings is its only caller.

### 7.4 Version and migration

- `SCHEMA_VERSION` becomes 4 (`types.ts`). The storage key stays `brickwise:v2`.
- Version 2 and 3 records, and records with any other version value, load through `sanitize` as today. With no `gameOverrides` every game follows age. Nothing is rewritten on load; the next write saves version 4.
- Defaults for existing children: no overrides. Their stars, levels, runs and stickers are untouched. What they see follows 1.3 and 2.4.

### 7.5 What stays saved

Stars, levels, `current`, runs and `best` of a hidden game stay saved and come back when it shows again (owner decision 7). Home's star total counts them. Unlock points count them too: they were earned.

### 7.6 Resets and removal

"Reset {Maya}'s progress" and "Reset every child's progress" clear stars, levels and stickers as today and keep `gameOverrides`: a grown-up's choices are settings, not progress. "Start {game} over" keeps them. Removing a child, and Delete, remove them with the child.

### 7.7 Sync merge (accounts off)

`mergePlayer` already takes the profile from the newer `updatedAt` (`...profile`), so the newer device's overrides win with the name and the age. A pulled snapshot passes `sanitize`, and `capAtNow` caps its `updatedAt`. Only the comment at the top of `merge.ts` changes ("name, age band, colour, limit, timer and game overrides come from the newer edit").

### 7.8 An old tab

A tab still on the old build drops `gameOverrides` on its next write, because its `cleanPlayer` keeps only the fields it knows. This is the same limit four-puzzle 6.3 accepted for runs and `current`. The child's games then follow age again; no star is lost. Rare, and accepted.

---

## 8. Routes

### 8.1 The rule

In `settle` (`src/screens/logic/routes.ts`), for the `game` and `levels` routes, after the unknown-game check and before the playable check:

```ts
const player = activePlayer(state);
if (player && !isShown(accessFor(player)[game.id])) return { name: 'home' };
```

So `#/game/<id>`, `#/game/<id>/<n>`, `#/game/<id>/levels` and the old paths (`#/drop`, `#/drop/3`, `#/slide/2`, `#/letters`) of a game hidden for the active child settle on Home, in one replace.

### 8.2 No flash

App plans the route before it draws (`useMemo` on the path) and draws nothing while it redirects (`if (target) return null`). A hidden game's screen never mounts: no title, no board, no sound, no saved run.

### 8.3 Every other way in

- Home shows no card and no discovery for a hidden game; the sticker book shows no Play button for one; the level card only names games that have just opened.
- Break: a used-up limit still sends Home to Break, and a resume path into a game hidden meanwhile lands on Home.
- No active player: nothing is hidden, as today.
- The grown-up picker route (`#/settings/levels/<game>/<playerId>`) is unchanged and lists every game (5.7).
- The route rule runs when a screen opens, not while it is open, so a game hidden from another tab mid-puzzle is left at the next screen change.

---

## 9. Canvas boards

| Board | Change |
|---|---|
| `Hub` | New lever `kid`: `maya7` (default, today's board; the discovery art becomes Color Mixer's Home art), `leo4` (Leo, 4, orange "L": Shape Sorter "Level 3", Pattern Train "Level 4", Letter Builder "Level 2", Brick Escape "Level 1" in that order; discovery Shape Sorter; "16 stars · 1/27 stickers"), `leo4new` (Leo after Shape Sorter Level 3: Shape Sorter "Level 4", the same three, then Color Mixer with the yellow "New" pill, name "Color Mixer. Mix two colors to make a new one. New game."; "19 stars · 2/30 stickers"), `theo10` (Theo, 10: Brick Escape "Level 14", Brick Drop "Stage 6", Letter Builder "Level 20", Picture Builder "Level 5", Brick Calculator "Level 4"; then "Extra play" and Color Mixer "Level 4", Shape Sorter "Level 7", Pattern Train "Level 4", Number Line-up "Level 9"; discovery Brick Escape; "58 stars · 23/40 stickers"). With `read` on, the second card is ringed. Sample data, marked so in a comment. |
| `HubTablet` | Declares and passes `kid` |
| `Sorter` | New lever `newGame`: `none` (default), `mixer`, `two`. At `levelDone`: the new-game row under the sticker row, with Color Mixer's Home art at 1.25 and "New game: Color Mixer!" (`two`: Color Mixer and Number Line-up, "New games: Color Mixer and Number Line-up!"); primary "Play Color Mixer" to `Mixer` (`MixerTablet` on the tablet), secondary "Back to games"; `cardDescribedBy` adds `sort-card-newgame`; the confetti's start point follows the card's top edge, which rises about 34 px; the `motion` lever's reduced value fades the row |
| `SorterDoneTablet` | Declares and passes `newGame` |
| `Grownups` | New lever `kid` (`maya`, `leo`) for the child shown on load, and `scroll` (`top`, `games`): `games` scrolls the list so the games panel is at its top, in `componentDidMount` as `Levels.dc.html` does. Leo's sample becomes a child of 4 after his first new game: Shape Sorter Level 4, Pattern Train Level 4, Letter Builder Level 2, Brick Escape Level 1, Color Mixer Level 1, 19 stars, 29 points. The games panel of item 5, live on the board (the segmented controls change the statuses, from the table in 1.2). The Progress rows follow each child's Home order. The reset confirm shows the 5.6 sentence for Leo. |
| `GrownupsTablet` | Declares and passes `kid` and `scroll` |
| `Stickers` | Leo's sample (`kid=leo4`) becomes Leo after his first new game: Train and Star earned, Star new; "2 of 30 stickers"; the Games page holds the 18 stickers of his five games; the other children keep 40 |
| `Levels` | With `kid=leo4` and a game Leo cannot see yet (`numbers`, `builder`, `math`, `drop`), the hidden line of 5.7 under the intro |
| `Help` | The FAQ of 5.8 |
| New thin wrappers | `HubYoung` (kid leo4), `HubYoungNew` (kid leo4new), `HubOlder` (kid theo10), `HubOlderTablet`; `SorterUnlock`, `SorterUnlockShort` (device phoneShort, 375x667) and `SorterUnlockTablet`, each `level="3" moment="levelDone" sticker="new" newGame="mixer"`; `GrownupsGames` and `GrownupsGamesTablet` (gate open, kid leo, scroll games); `StickersYoung` (kid leo4) |
| `canvas.json` | Note `row16` at x 0, y 23300, kind `title1`, `maxW` 5952: "16. Games by age: Home, the new game moment, Settings and the sticker book". Boards at y 23600: `HubYoung` 0, `HubYoungNew` 470, `HubOlder` 940, `SorterUnlock` 1410, `SorterUnlockShort` 1880 (375x667), `GrownupsGames` 2350, `StickersYoung` 2820, then the tablets `HubOlderTablet` 3290, `SorterUnlockTablet` 4204, `GrownupsGamesTablet` 5118. Appended to `order`, all `is_interactive: true`. No existing board moves. |

The sample story behind Leo's boards: before, Pattern Train Levels 1 to 3 (3, 3, 3 stars, chapter done, sticker Train), Shape Sorter Levels 1 and 2 (3, 2) and Letter Builder Level 1 (2): 16 stars, 21 points. He finishes Shape Sorter Level 3 with 3 stars (chapter done, sticker Star): 19 stars, 29 points, and Color Mixer opens. Only Shape Sorter's board gets the `newGame` lever: the LevelCard is shared, so one board shows the design for all nine games.

---

## 10. Batches and file ownership

No file is in two batches. Each builder works in its own worktree, commits and pushes after every item or two, with the owner's commit style, and never commits a failing unit test (the commit gate runs Vitest; Playwright runs after the merge).

| Batch | Items | Model | Files it owns |
|---|---|---|---|
| 1, rules and data | 1, 2, 7, 8 | Opus, high | `src/games/access.ts` (new); `src/shared/progress/types.ts`, `model.ts`, `store.ts`, `index.ts`; `src/shared/account/merge.ts` (comment only); `src/screens/logic/routes.ts`. Tests: `src/games/access.test.ts` (new), `src/shared/progress/gameOverrides.test.ts` (new), `src/screens/logic/routesAccess.test.ts` (new), `src/shared/progress/runs.test.ts`, `src/screens/logic/startLevel.r2.test.ts`, `e2e/app.ts`, `e2e/age-routes.spec.ts` (new). |
| 2A, app screens and the card | 3, 4, 5, 6 | Opus, high | `src/screens/Home.tsx`, `Settings.tsx`, `Levels.tsx`, `Stickers.tsx`, `screens.css`; `src/screens/logic/levels.ts`, `stickers.ts`, `help.ts`; `src/shared/ui/LevelCard.tsx`, `ui.css`; `src/games/newGames.tsx` (new); `src/games/kit/useLevelRun.ts`; `src/games/slide/SlideGame.tsx`; `src/games/drop/Play.tsx`; `src/games/letters/LettersApp.tsx`. Tests: `src/games/newGames.test.ts`, `src/shared/ui/levelCardNewGame.test.ts`, `src/games/kit/unlockCard.test.ts`, `src/screens/homeAccess.test.ts`, `src/screens/settingsGames.test.ts`, `src/screens/logic/stickerBook.test.ts`, `e2e/age-home.spec.ts`, `e2e/age-unlock.spec.ts` (all new). |
| 2B, boards | 9 | Sonnet, high | `design/canvas/Hub`, `HubTablet`, `Sorter`, `SorterDoneTablet`, `Grownups`, `GrownupsTablet`, `Stickers`, `Levels`, `Help`, the ten new wrappers, `canvas.json`. |

**Order.** Batch 1's first commit lands the whole API, typed and documented, within its first hour: `access.ts` with every function of 1.3 and 1.4, `GameOverride` and `MAX_GAME_OVERRIDES`, `SCHEMA_VERSION` 4, and the store action. Batches 2A and 2B branch from that commit and run beside the rest of batch 1. Merge order into `fix/usability-pass`: 1, then 2A, then 2B.

**Tests (stage 3).** One Opus agent at xhigh per code batch writes and reviews the new tests of section 11.2 in that batch's files only.

**Security (stage 4).** This changes saved data and adds a grown-up control, so the full review runs before the PR is marked ready: a separate Opus agent at xhigh, `/security-review` plus OWASP Top 10 for web, with the checks in section 12. Critical and high findings are fixed before the PR is ready.

---

## 11. Tests

### 11.1 Existing tests that change

The owner's approval covers exactly these edits. Line numbers are today's.

| # | File:line | Test | Asserts today | Why it changes | New assertion |
|---|---|---|---|---|---|
| 1 | `src/shared/progress/runs.test.ts:173`, `:176-177` | "keeps stars, best and unlocked, adds no runs or current, and marks the record version 3" | `state.version` is 3 and `SCHEMA_VERSION` is 3 | Item 7: the version is 4 | Renamed "... and marks the record version 4"; both `toBe(4)`; the rest unchanged |
| 2 | `src/shared/progress/runs.test.ts:193`, `:198` | "the next write saves version 3 with the runs, and a reload reads them back" | `saved.version` is 3 | Item 7 | Renamed "the next write saves version 4 ..."; `toBe(4)`; the rest unchanged |
| 3 | `src/screens/logic/startLevel.r2.test.ts:15-25` | `setup(band)`, used by "a new child: every screen names the band start level" (`:44-73`) and "ages ${band}: the helper, the confirm and the toast name the level the reset leads to" (`:134-156`) | At ages 3 to 4, `#/game/<id>` opens Level 1 of every game, and a reset hides nothing | Items 1 and 8: at 3 to 4 Color Mixer, Number Line-up, Picture Builder, Brick Calculator and Brick Drop start hidden, so their routes go Home and a reset can hide them. This file tests start levels, not the age split. | After `store.setActivePlayer(added.id)`: for band `'3-4'`, `store.setGameOverride(id, 'show', added.id)` for those five games, with a comment naming this brief. Every assertion stays as it is. |
| 4 | `e2e/app.ts:36-45`, `:64-99`, `:138-141` | Helper `seed`, `PlayerSeed`, `SavedState` | A seeded child of 3 to 4 sees every game | Item 1: those journeys open the five games at 3 to 4 to test the games, not the age split | `PlayerSeed` gains `gameOverrides?: Record<string, 'show' \| 'hide'>`. `seed` writes the seed's own `gameOverrides`; when it has none and the band is `'3-4'`, it writes `'show'` for mixer, numbers, builder, math and drop (a grown-up has shown every game: the state these journeys were written for); otherwise nothing. Pass `{}` for the age rule as it ships. The record stays `version: 3`, so every journey also loads through the 3 to 4 path. `SavedState`'s players gain `gameOverrides?`. |

**Count: 4 edits.** Two test definitions (rows 1 and 2), one shared setup function (row 3, which 2 generated tests use) and one shared e2e helper (row 4, which about 45 existing journeys use with no edit of their own, for example `numbers-r2.spec.ts`, `mixer.spec.ts`, `math-r2.spec.ts`, `drop.spec.ts`, `builder-r2.spec.ts`, `start-level.spec.ts:104`). No assertion is removed or loosened. If any other existing test fails, the builder stops and reports it; it is not edited.

### 11.2 New tests

**Item 1, the rule** (`src/games/access.test.ts`, batch 1):
- Normal: `accessFor` at 0 points matches the table in 1.2 for every band and game.
- Edges: each threshold one below and exactly at it (24 and 25, 54 and 55, 89 and 90, 129 and 130, 174 and 175); band boundaries with the same saved stars (Color Mixer at 30 points: open by points at 3 to 4, open by age at 5 to 6, extra at 9 to 10); a star in Brick Drop opens it at 3 to 4 (why `played`), a run with 3 solved puzzles and no star does not; Show opens a waiting game and moves a 9 to 10 Extra play game into `main`; Hide hides an open game at every band; `at` is the threshold at 3 to 4 and null elsewhere.
- Errors: an override value other than show or hide, or for an id not in the registry, is ignored; `accessFor(null)` shows every game.
- Every `GameId` appears once in `GAME_RANK` and has a weight and a rule in every band; every `DISCOVERY` game is shown at 0 points in its band.
- `homeOrder`, `homeGames` (3 to 4 in rank order; 5 to 10 in registry order; 9 to 10 split), `discoveryGame` (null when hidden), `nextUnlock` (Color Mixer 25 at 0; Number Line-up 55 at 29; skips a game shown or played; null when none waits), `isNewGame` (true after opening by points with no star and no run; false with a run, with Show, at 5 to 6), `newGameLine` (one, two and three names; no em or en dash), `hiddenBy`, and `openedBy` (one game; none; a game set to Hide or Show left out; null players and different ids give none; two at once from players built at 20 and 60 points gives `['mixer', 'numbers']`).

**Item 2, points** (same file):
- 0 for a new child; one star in a game of each weight; the chapter bonus only when every level of the chapter has a star, for every chapter of every game (Letter jumps and Master included).
- A star on a level at or past `levelCount`, or on an unknown game, adds nothing; runs, `current`, `best`, `unlocked` and stickers add nothing.
- The most per game equals the table in 2.2 (42, 51, 103, 246, 84, 92, 153, 138, 153) and 1062 in all.
- The most one finish can add (3 x weight plus 5 x weight) is under the smallest gap between thresholds, so one finish never opens two games: the test keeps the reason in 2.3 true.
- A v3 record's stars give the same points as the same stars recorded through the store.

**Item 3, the moment** (batch 2A):
- `src/games/newGames.test.ts`: one id gives the line, one art (server-rendered, `aria-hidden`) and primary "Play Color Mixer" to `#/game/mixer`, secondary "Back to games"; two ids give the "and" line, two arts and the first game's button; an empty list gives null.
- `src/shared/ui/levelCardNewGame.test.ts`: the row sits after the sticker and before the fact; `aria-describedby` lists fact, sticker and new game (fact and new game with no sticker); the primary keeps `data-autofocus`; with no `newGames` there is no `bw-levelcard__newgame` and the markup is unchanged; the reduced-motion lines sit inside the last reduced-motion block of `ui.css`.
- `src/games/kit/unlockCard.test.ts` (the kit hook on a test store): a 3 to 4 child at 21 points finishing Shape Sorter Level 3 gets the row "New game: Color Mixer!" with primary "Play Color Mixer"; the same finish at 0 points keeps "Play Level 4"; a crossing on a game's last level gives both buttons on the game-done card; a 5 to 6 child, Color Mixer set to Show, Color Mixer set to Hide, and no player each give no row.
- `e2e/age-unlock.spec.ts` (phone and tablet unless tagged), each child seeded with `gameOverrides: {}`:
  - **Shape Sorter (kit):** Leo, 3 to 4, Pattern Train `{0: 3, 1: 3, 2: 3}`, Shape Sorter `{0: 3, 1: 2}`, Letter Builder `{0: 2}` (21 points). He finishes `#/game/sorter/3`. The card shows "New sticker: Star." and "New game: Color Mixer!", focus is on "Play Color Mixer", the confetti layer is there, and the dialog's description holds the line. "Back to games" goes Home, where Color Mixer is the last card with the "New" pill; a tap on it opens `#/game/mixer/1`, and back on Home its pill reads "Level 1". In a second run of the same seed, "Play Color Mixer" opens `#/game/mixer/1`; in a third, the Escape key closes the card and the controls slot shows "Play Level 4" with focus on it.
  - **Letter Builder:** Shape Sorter levels 1 to 3 at 3 stars, Letter Builder levels 1 to 6 at 1 star (20 points); finishing Level 7 shows the sticker Big A and "New game: Color Mixer!".
  - **Brick Escape:** Brick Escape levels 1 to 7 at 1 star, Shape Sorter `{0: 3, 1: 3}` (20 points); finishing Level 8 shows the sticker Open door and "New game: Color Mixer!".
  - **Brick Drop:** `gameOverrides: { drop: 'show' }`; Brick Escape levels 1 to 8, Letter Builder 1 to 7 and Shape Sorter 1 to 9 at 3 stars, Pattern Train `{0: 1}` (127 points); finishing Stage 1 shows "New game: Brick Calculator!".
  - **Fit, @phone-only at 375x667:** the Shape Sorter card with the sticker and the new game keeps both buttons fully on screen.
  - **Reduced motion:** the row's animation is `bw-fade-in` for 150 ms.
  - **Later:** finishing another level that crosses nothing shows no row, and the finished state of a later visit shows none.

**Item 4, Home** (batch 2A):
- `src/screens/homeAccess.test.ts` (App server-rendered, as `screensRender.test.ts` does): a new 3 to 4 child has exactly 4 cards in rank order, the Shape Sorter discovery (`#/game/sorter`, "Match each shape to its hole"), no Extra play and "0 stars · 0/27 stickers"; at 29 points Color Mixer is last with the New pill and "New game." in its name; 5 to 6 and 7 to 8 have 9 cards in registry order and the Color Mixer discovery; 9 to 10 have 5 cards, "Extra play", 4 cards and the Brick Escape discovery; Hide on the discovery game gives no discovery card; Hide on every shown game gives the empty line and no speaker; Show on Brick Drop at 3 to 4 puts it last; the speaker's lines are "Pick a game." and the shown titles in screen order.
- `e2e/age-home.spec.ts`: a new 3 to 4 child sees the 4 cards in order, the discovery opens `#/game/sorter/1`, and the speaker reads 5 lines and rings the 4 cards (the stub voice of `e2e/speech.ts`), on phone and tablet; a 9 to 10 child sees "Extra play" with 4 cards, Shape Sorter there opens Level 7, and the ring walks the main list, then Extra play.

**Item 5, Settings** (batch 2A):
- `src/screens/settingsGames.test.ts` (Settings server-rendered after a grown-up pass): the panel follows the age panel and comes before the timer panel; the heading, points and lines for 3 to 4; the lines for 5 to 6, 7 to 8 and 9 to 10, with no points outside 3 to 4; nine rows in the child's Home order; every status of 5.4; the group names, the items' names and the pressed item; Show and Hide pressed after `setGameOverride`; the reset sentences of 5.6 with one and two games, and none when nothing hides; the picker's `hidden` line (null for a shown game) and its Set button for the active child on a hidden game, with today's toast; the FAQ in both account modes.
- `e2e/age-home.spec.ts`: Settings opens only after the sum check (and the PIN check with the seeded PIN 2580); for Leo, Show on Brick Drop puts it last on Home and saves `gameOverrides.drop` as `'show'`; Hide on Shape Sorter removes its card and the discovery card; By age brings both back and removes the entry; a picker Set for a hidden game returns to Settings with the toast; after a reset of Shape Sorter the confirm names Color Mixer and Home no longer shows it.

**Item 6, the sticker book** (`src/screens/logic/stickerBook.test.ts`, batch 2A): the totals of 6.2 for every band and after each opening; an earned sticker of a hidden game is in the book and counts; Hide removes a game's unearned stickers and Show adds them; the 12 discovery stickers are always in; the book keeps `STICKERS` order; the book renders "2 of 30 stickers" and 18 game slots for Leo; Home's line says "19 stars · 2/30 stickers".

**Item 7, saved progress** (`src/shared/progress/gameOverrides.test.ts`, batch 1):
- `sanitize` keeps valid overrides and leaves the field out when there are none; it drops a non-object, an array, `__proto__`, `constructor` and `prototype` keys, an empty key, keys with capitals, digits, spaces or more than 20 letters, values other than show or hide, and entries past 32; a broken field never breaks the rest of the player.
- `setGameOverride` sets, replaces and clears (null), leaves the field out when empty, ignores bad ids and values, returns the same state when nothing changes, and sets `updatedAt`; the store saves it and a reload reads it back.
- Migration: a real v3 record and a v2 record load with no overrides and their stars, runs and stickers untouched, and the next write saves version 4; a record with version 99 or `'x'` loads the same way.
- Progress resets keep the overrides; removing a child removes them.
- Merge: the newer profile's overrides win both ways; a snapshot's broken overrides are cleaned.

**Item 8, routes** (batch 1):
- `src/screens/logic/routesAccess.test.ts`: for a new 3 to 4 child, `#/game/mixer`, `#/game/mixer/1`, `#/game/mixer/levels`, `#/drop` and `#/drop/3` all give redirect `/` and the home route, while `#/game/sorter` opens its level; at 25 points `#/game/mixer` gives `/game/mixer/1`; Hide on Brick Escape at 7 to 8 sends `#/game/escape` Home and Show at 3 to 4 opens Brick Drop; a hidden game with the limit used up goes to `/break` with `/` to resume; the picker route of a hidden game still opens; with no active player every game opens as today.
- `e2e/age-routes.spec.ts`: a script installed before the page loads records the text of every `h1` that appears; a new 3 to 4 child (`gameOverrides: {}`) opening `#/game/drop` ends on `#/` with "Hi Leo!", and the record holds only "Hi Leo!" (no game title was ever drawn); the same for `#/game/drop/1` and `#/drop`.

### 11.3 Checked and left unchanged on purpose

- `src/shared/ui/parts.r2.test.ts` and `levelParts.test.ts`: the card's markup without `newGames` is today's; the new reduced-motion lines go inside the last block and no existing line changes.
- `src/screens/logic/screensRender.test.ts`: Maya is 7 to 8, so Home keeps the registry order and the Color Mixer discovery, and the discovery link keeps its exact markup; the Settings rows keep the registry order at 7 to 8.
- `src/screens/homeRead.test.ts` and `e2e/home-read.spec.ts`: a 7 to 8 child, so the ten lines and their order stay.
- `src/games/slide/puzzles.test.ts:88-89`: Escape's card helpers keep their shapes.
- `src/games/unlock.shared.test.ts`: it renders the game Apps directly; the route rule lives in `routes.ts`.
- `src/screens/logic/routes.test.ts`, `progressLines.test.ts`, `screensRender.r2.test.ts`: their children of 3 to 4 only open the picker, the book's speaker or Break.
- `e2e/screens-r2.spec.ts` (the band loop taps Brick Escape, which is open at every age), `e2e/start-level.spec.ts` (names, not places), `e2e/postmerge-kit.spec.ts:220` (a 5 to 6 child: 40), the Settings journeys (rows found by name, places restored relative to themselves), and the journeys that move a child to 3 to 4 mid-puzzle (`fixes.spec.ts:141-185`, `drop-r2.spec.ts:104-124` and `:534-561`): they stay on one route, and the route rule runs only on a screen change.

---

## 12. Security review

The full review (section 10) checks at least:

1. **The address bar.** Every path into a hidden game settles on Home in one replace and never mounts the game: `#/game/<id>`, `/<n>`, `/levels`, the old `#/slide`, `#/drop`, `#/letters` paths with and without a level, an out-of-range level, odd case and percent-encoded ids, a query string. Back never returns to a hidden game's address.
2. **No child path in.** Home cards, the discovery card, the sticker book's Play buttons, the level card's Play button (only games that just opened), Break's resume path and Who's playing never lead into a hidden game. The picker, for grown-ups, uses Set, never Play, for one.
3. **Storage is still the boundary it was.** Before this change every child saw every game; a child who edits local storage (band, stars or overrides) can at most get back to that. The change adds no URL parameter, message, route or child screen that writes overrides or points. Points are never stored.
4. **The grown-up check guards the overrides.** `setGameOverride` has one caller, the panel in Settings; Settings stays in `CHECKED_ROUTES` behind `GrownUpOnly` (the sum, or the PIN with its rate limit and the 10 second clear hold); the pass ends after 10 minutes and on leaving the grown-up pages.
5. **Corrupt or hostile saved data.** `cleanOverrides` never throws and never breaks the rest of the player: wrong types, arrays, prototype keys, huge maps, long keys, unknown values. `unlockPoints` is bounded (1062 at most), never NaN, loops over real levels only and ignores unknown games and level keys past the last level. Any `version` value loads. The migration writes nothing on load.
6. **Other tabs and sync.** An override from another tab applies at the next screen change; the newer profile's overrides win a merge; a pulled snapshot passes `sanitize` and `capAtNow`.
7. **An old tab** drops overrides on its next write (7.8): no stars or stickers are lost.
8. **Output.** Child names and game titles in the new copy are rendered as React text; no `dangerouslySetInnerHTML`; game routes come from the registry, never from input.
9. **Privacy.** No new storage key; nothing leaves the device.
10. **OWASP Top 10 for web:** A01 broken access control (items 1 to 4 above), A04 insecure design (unlocks derived from stars, no counter), A08 software and data integrity (items 5 to 7).

---

## 13. Open questions for the owner (recommended answer first)

1. **A child of 3 to 4 who already has stars in a game that starts hidden** (an existing child at launch, a child moved down from 5 to 6, or a game shown and then set back to By age).
   - **The game stays on Home (recommended).** Worked out from stars, so nothing is written and no child loses a game they play. Settings says "On Home, played before".
   - It hides until its points are reached; its stars stay saved and count.
   - A one-time migration writes Show for those games, for children of 3 to 4 only. A data write: more tests, and the grown-up sees Show choices they did not make.
2. **The thresholds.**
   - **25, 55, 90, 130, 175 (recommended),** for the reasons in 2.3.
   - The draft 20, 50, 90, 140, 200: a keen child opens Color Mixer in the first session, and the last step takes a typical child 4 sessions.
3. **Home order.**
   - **Easiest first at ages 3 to 4 only (recommended):** every new game joins at the end, and ages 5 to 10 keep the approved order of missing-screens 3.6.
   - Easiest first at every age: one order everywhere, but every older child's Home reorders once, and the Home read-out journeys change (an estimated 6 more test edits, listed in an addendum for approval).
   - The approved order at every age: at 3 to 4, Color Mixer and Brick Drop join in the middle of the list and push known cards down.
4. **The buttons on a card that opens a new game.**
   - **"Play Color Mixer" and "Back to games" (recommended).** "Play Level 4" comes back in the controls slot when the card is closed.
   - "Play Level 4" first, then "Play Color Mixer", then "Back to games": three buttons, which is a lot for a child of 3 or 4.
5. **Show on an Extra play game (ages 9 to 10).**
   - **It moves the game into the main list (recommended),** so each choice does something at every age.
   - It leaves the game under Extra play; Show then has no effect there.
6. **The New pill on Home.**
   - **Yes, for a game opened by points until its first visit (recommended).**
   - No pill: the card shows "Level 1".
7. **A reset can hide games opened with stars.**
   - **Accept it (recommended):** points come only from saved stars, and the confirm says what hides.
   - Keep opened games open after a reset. That needs a stored list of opened games, against "never a separately stored counter".
8. **Discovery stickers in the count.**
   - **Keep the 12 in every child's book (recommended):** 3 to 4 starts at 27, everyone else stays at 40.
   - Leave them out until discoveries can be earned: every child's total drops by 12 (28 at most), and every Home and book changes.

---

## 14. Done when

- The rule, the table and the thresholds of items 1 and 2 live in `src/games/access.ts`, and every reader takes its answer from there.
- A new child of 3 to 4 sees four games in rank order and the Shape Sorter discovery; a level card that crosses a threshold names the new game with its art, the confetti and the chime; Home then lists it last with the New pill.
- A child of 9 to 10 sees the five main games, then "Extra play" with four; children of 5 to 8 see all nine as today.
- A hidden game's address goes Home with no game drawn; nothing on a child screen leads into a hidden game.
- Settings shows the child's games behind the grown-up check, with points, the next threshold and the three-way control, and Home follows it.
- The sticker book counts the child's games (27 at the start of 3 to 4, 40 for every other band), and an earned sticker of a hidden game stays.
- Saved progress is version 4 with `gameOverrides` only; older records load unchanged; stars, levels and stickers of hidden games stay saved and counted.
- The boards of section 9 render at 390x844, 375x667 (the short Sorter board) and 834x1194 with no clipped text, and the app matches them.
- No new colour, font, radius, gradient or token; no emoji; no em or en dash in copy, code or boards; no "unlock" in user-facing copy.
- The edits in 11.1 are the only changes to existing tests; every new test in 11.2 exists in the files named and passes.
- `npm test`, `npm run typecheck`, `npm run build` and the full `npm run test:e2e` pass after the merge, with the real counts reported. The commit gate is never bypassed.
- The full security review of section 12 is done, and its critical and high findings are fixed, before the PR is marked ready.
- Real device checks still owed and listed for the owner: iPhone Safari Home at 3 to 4 and 9 to 10, the new-game card on an iPhone SE size, the Settings panel on iPad, and real VoiceOver on the card and the three-way controls.

---

## 15. Owner answers (2026-12-11)

The owner approved this brief, including exactly the 4 test edits in section 11, and answered section 13:

1. A child of 3 to 4 with stars in a game that starts hidden keeps that game on Home ("On Home, played before").
2. Thresholds: 25, 55, 90, 130, 175.
3. Home order: easiest first at ages 3 to 4 only; ages 5 to 10 keep the approved order.
4. The new-game card: "Play <game>" and "Back to games".
5. Show on an Extra play game moves it into the main list.
6. The New pill shows on a game opened by points until its first visit.
7. A reset can hide games opened with stars: accepted.
8. Not asked: the recommended answer stands (the 12 discovery stickers stay in every child's book). The owner can change it.
