# Brief: P1 critique fixes, 12 changes (design and build)

Status: **draft, waiting for the owner's approval. Nothing is built until it is approved.** Date 2026-12-02, branch `fix/usability-pass`.
Surface: the web app (`src/`, React 19, Vite, TypeScript) and its design canvas (`design/canvas/*.dc.html`), phone 390x844 and tablet 834x1194 (inner frame 596x853 at zoom 1.4). Children 3 to 10, mostly iPad and iPhone in Safari.

Sources: the plan `design/briefs/critique-p1-plan.md`; the owner's decisions `brickwise-usability-wip/critique-2026-12-02/decisions-p1.md`; the critique files A-games, A-moments, A-app, A-tablet, B-detector; the earlier decisions `brickwise-usability-wip/decisions.md` (none undone here); the house rules in `four-puzzle-levels.md`, `six-games.md` and `missing-screens.md`; the Letter Builder board from commit `2365698`.

**Guide pack for every builder** (load once, before starting; one pass; no design review afterwards unless the owner asks): unslop web cards `guide/layout.md`, `color.md`, `typography.md`, `interaction.md`, `copy.md`, `code.md`. No nativefit (web app). Open a rule in `references/` only by its ID. The brick world stays as it is: purple ground, studded bricks, Baloo 2, the tokens in `src/styles/tokens.css`. No new fonts, no decorative gradients, no glow, no emoji, no em or en dashes in any copy.

**What approving this brief approves:** the design values in sections 1 to 12, the file split in section 13, and exactly the existing-test edits listed in section 14. No other existing test may be changed, skipped or loosened. Section 16 holds the open questions; items that depend on them say so.

---

## 0. Rules this brief changes, and rules it keeps

| Earlier rule | Where | Change | Why |
|---|---|---|---|
| "Nothing loops, no confetti" | missing-screens 2 (Motion), four-puzzle 8 (Motion) | Confetti once, on the level-done card and on the game-done card right after the last level. Never on a puzzle solve, never on the finished state of a later visit. | Owner decision 3 |
| "At most one authored moment per screen, under 400 ms" | missing-screens 2 | The card's confetti runs 1200 ms (level) or 1600 ms (game). The solved hop (320 ms) and the card's confetti never run at the same time. | Owner decision 3 |
| "Speech plays only after a tap; nothing plays on a level card" | four-puzzle 9.2, six-games 9.1 | Kept. The card gets a sound, not speech (decision 3: no speaker on the card). The critique's card speaker (M1) is not built. | Owner decision 3 |
| "The one exclamation is 'You finished every level!'" | four-puzzle 9, six-games 8 | Brick Escape's and Brick Drop's solved lines may carry one exclamation each. The six kit games and Letter Builder keep their solved lines, which six-games 8.9 de-exclaimed on purpose (open question 7). | Owner decision 4 |
| "The ages 3 to 4 sand timer never costs a star" | four-puzzle fixed decision 5, help FAQ | Ages 3 to 6. | Owner decision 6 |
| Break "Switch player (to Main)" | missing-screens 3.4 | Asks for the grown-up check first. | Owner decision 7 |
| Support email `[PLACEHOLDER]` | missing-screens 3.5 | `support@centrapps.com`. | Owner decision 8 |

**Owner change, 2026-12-11: confetti on every puzzle solve.** The owner replaced "Never on a puzzle solve" in the first row. Every solved puzzle in all nine games now gets a small burst from the board: 12 brick pieces over about 0.8 s (`CONFETTI.solve` in `Confetti.tsx`, drawn by `useSolveBurst` in `SolveBurst.tsx`), behind every control, with the still-piece fade under reduced motion. No new sound: each game keeps its own solve sound, and `sfx.done` stays with the level card. The level-done and game-done bursts are unchanged. The level's fourth solve gets no small burst, because the card opens 600 ms later with its bigger burst. So the hop and the card's confetti still never run at the same time (second row), and the small burst never runs on the finished state of a later visit.

Kept as they are: decisions 1 to 41 of `decisions.md`. In particular decision 8 (the stuck offer's one chime and 2 s ring, no speech, no focus move), 17 (Escape's speaker in its tools row), 20 (no speaker with Voice off), 21 (Letters' tappable help line), D4 ("Choo choo!" and "You found them!" after the child's tap), D6 (the finished state shows the game's star total).

---

## 1. Shape Sorter: an empty hole is a dark recess with a coloured rim (batch C)

**Today.** An empty hole draws the piece's own shape in its own colour with an inset shadow (`src/games/sorter/Play.tsx:43-52` `Shape sunk`, `sorter.css:76-82`). On the board the holes read as pieces already in place (critique G11).

**Design.**

| Part | Value |
|---|---|
| Hole tile | Unchanged: 92x92 (76x76 on short screens), radius 22, `rgb(0 0 0 / 0.12)` over the holes panel (`sorter.css:58-73`). |
| Recess | The cut-out is the exact shape of the piece, at the hole's shape size (70 px, or 62 px on short screens). Fill: a vertical shade from `--bw-display` (#121034) at 0 % to `--bw-well` (#1d1550) at 40 % and 100 %, so the top lip reads as shadowed. This is the system's "inset is a slot" colour (missing-screens 2). |
| Rim | The shape's outline in the colour's **light shade**, `--brick-<colour>-light`, 5 px wide, **inset**: drawn inside the cut-out's edge, never a ring outside it, so the hole keeps the piece's exact outline and the landed piece covers it fully. |
| How it is drawn | One inline SVG per empty hole (`.sort-hole__outline`, `aria-hidden`), viewBox 0 0 100 100, at the shape size. The shape is drawn twice from one geometry: filled with the recess shade, and stroked with `stroke-width: 10px; vector-effect: non-scaling-stroke; stroke-linejoin: round`, clipped by a `clipPath` of the same geometry, so exactly 5 frame px show inside the edge at any size. Ids come from `useId()`. A CSS inset of a clip-path is not used: on the star it would leave a rim under 1 px. |
| Geometry | New `SHAPE_SVG` in `src/games/sorter/shapes.ts`, the same points as `SHAPE_STYLE` (`shapes.ts:27-36`): circle `cx 50 cy 50 r 50`; square `rect 0 0 100 100 rx 8.6`; rectangle `rect x 0 y 22 w 100 h 56 rx 8.6`; triangle `50,4 98,94 2,94`; star `50,0 61,35 98,35 68,57 79,91 50,70 21,91 32,57 2,35 39,35`; hexagon `25,3 75,3 100,50 75,97 25,97 0,50`; diamond `50,0 90,50 50,100 10,50`; pentagon `50,2 98,38 80,96 20,96 2,38`. (rx 8.6 is 6 px at 70 px, as the square's `border-radius: 6px`.) |
| Ghosts in the tray | Unchanged (solid shape at 0.2, scale 0.85). |

**Contrast** (WCAG ratios computed from the token hex values; the panel's lightest point is its gradient top #4a3ca8, and the hole tile there is #413594):

| Colour | Rim (light shade) | Rim vs recess #1d1550 | Rim vs panel top #4a3ca8 | Rim vs hole tile #413594 |
|---|---|---|---|---|
| yellow | #ffe266 | 12.80 | 6.52 | 7.55 |
| red | #ff7a6e | 6.48 | 3.30 | 3.82 |
| blue | #7cc0ff | 8.50 | 4.33 | 5.01 |
| green | #5fe06e | 9.70 | 4.94 | 5.72 |
| pink | #ff9fd4 | 8.75 | 4.46 | 5.16 |
| purple | #c79bff | 7.50 | 3.82 | 4.42 |

Every rim is at least 3:1 against both the recess and the panel. The base colours would not be: against the panel top red #f03a3a is 2.15, blue #2f8cff 2.52 and purple #9b4dff 1.96. The light shade is the brick's own lit top edge, so the rim reads as the same colour as the piece.

**When a piece lands.** The outline SVG gives way to the solid piece shape (`Shape`, the tray piece's look: base colour with its bevel) at the hole's shape size, which covers the rim. The shape settles from `scale(1.08)` to `scale(1)` over `--bw-base` (200 ms) with `--bw-ease`. The tile keeps today's filled ring `0 0 0 3px rgb(255 255 255 / 0.6)` and becomes `role="img"` "Filled red circle hole", as today. The wrong-hole wash and shake, the ages 3 to 6 target ring (decision 24) and the hole tapped first (decision 33) are unchanged.

**Colour levels** (Levels 4 to 9). Shape Sorter has no colour marks today: six-games 11.1 decision 3 chose CVD-safe colour pairs (`src/games/kit/colorPairs.ts`: never red with green, blue with purple, red with pink, blue with green) plus colour names in every label, the spoken name on a right placement and the wrong line ("Same shape, but this hole is red."). Escape's colour marks are geometric shapes, which in a shape sorter would read as a second shape to match, so they are not borrowed. The new hole keeps the full hue in its rim, so two same-shape holes stay as far apart as they are today. A visual cue beyond colour would be new: **open question 4**.

**Reduced motion.** No scale on landing: the solid shape fades in over 150 ms (opacity 0 to 1), with the existing `!important` duration pattern of `sorter.css:243-258` so the global 0.01 ms rule does not erase it. The outline itself never moves.

**Files.** `src/games/sorter/shapes.ts` (`SHAPE_SVG`), `src/games/sorter/Play.tsx` (`HoleShape` for empty holes; `Shape` stays for filled holes, pieces and ghosts), `src/games/sorter/sorter.css` (`.sort-hole__outline`, the land settle, reduced motion; `.sort-shape.is-sunk` goes).

**Canvas.** `Sorter.dc.html`: empty holes drawn the same way (recess shade, 5 px light-shade inset rim, the same geometry), filled holes unchanged. Every Sorter wrapper follows by import.

**New tests.** `src/games/sorter/holes.test.ts`: `SHAPE_SVG` has a shape for each of the 8 shapes and its points equal the `SHAPE_STYLE` polygons; the rim colour for each of the 6 colours is its `-light` token; the contrast table above recomputed with a small WCAG helper (each value 3:1 or more, and the three base colours under 3:1 against #4a3ca8, so the reason stays true). `e2e/sorter-holes.spec.ts` (phone and tablet): an empty hole holds `.sort-hole__outline` and no solid shape; after a placement the hole holds the solid shape and no outline; Level 5 (colour level) draws two different rim colours on same-shape holes; reduced motion (`page.emulateMedia({ reducedMotion: 'reduce' })`): the landed shape has no transform animation.

**Done when** an empty hole is dark with a 5 px inset rim in the light shade on every shape and both hole sizes, a landed piece fills it solid, the board matches, and the tests above pass.

---

## 2. Home: one speaker by the greeting reads the games (batch B)

**Today.** Home's header is the avatar link, the greeting block ("Hi Maya!" and the sticker link) and the gear (`src/screens/Home.tsx:68-96`, `screens.css:330-349`). There is no speaker.

**Placement.** In the header row, directly after the greeting block and before the gear: avatar, greeting block, **speaker**, gear. The greeting block changes from `flex: 1` to `flex: 0 1 auto` and the gear gets `margin-inline-start: auto`, so on a tablet the speaker sits right after the greeting and on a phone the three 54 pt buttons line up at the right. The speaker is the shared `IconButton`, icon `speaker`, 54x54, purple, `pressed` while reading. The header keeps its height (68.4 frame px with a one-line greeting): on phones of 390 px and less, the sticker line may wrap inside its 54 pt link (add `text-wrap: balance` to its text), which keeps `e2e/screens-r2.spec.ts`'s 68.9 px header limit true (if any size in that test grows past it, the builder stops and reports; the test is not loosened). An inline speaker after "Hi Maya!" was rejected: it needs a second header row and about 42 px more.

It shows at every age, as the speakers in the games and on Break do, and only with Voice on (decision 20). With Voice off there is no speaker and no empty slot; the greeting block simply has the room.

**What it says, in order** (each line a separate utterance at `say`'s rate 0.85):
1. "Pick a game."
2. The nine card titles in list order, each with a full stop: "Brick Escape." "Brick Drop." "Letter Builder." "Color Mixer." "Shape Sorter." "Pattern Train." "Number Line-up." "Picture Builder." "Brick Calculator." Titles come from the registry (`GAMES`), so a new game joins by itself. Today's discovery card is not read and not lit.

**How a card lights up.** While its title is spoken the card gets `is-reading`: `box-shadow: var(--bw-ring), 0 var(--bw-raise) 0 var(--bw-purple-edge)`, the app's yellow selection ring (4 px #ffc21a, 7.2:1 on the ground) outside the card with its raise kept. Nothing else changes (no size, padding, border or transform), so there is no layout shift; the list's 6 px inset already leaves room for the ring. It fades in with the card's existing 100 ms box-shadow transition (none under reduced motion, `screens.css:756`). If the lit card is not fully inside the scrolling list, the list scrolls it in with `scrollIntoView({ block: 'nearest' })`, smooth, or instant under reduced motion. Focus never moves.

**Timing.** Driven by the voice itself: a card lights when its utterance's `start` event fires and stays lit until the next one starts; "Pick a game." lights nothing; 300 ms after the last utterance ends the ring clears and the speaker shows unpressed. A title takes about 0.9 to 1.2 s at rate 0.85, so the read-out runs about 11 to 13 s. If no `start` event arrives within 2000 ms of the tap (no voice available), the read-out ends quietly: ring off, speaker unpressed.

**How a tap stops it.** The read-out stops, the speech is cancelled and the ring clears on: a second tap on the speaker; a `pointerdown` or `click` anywhere else on Home (a card, the discovery card, the avatar, the sticker line, the gear, the list); the Escape key; leaving Home (unmount); the page going hidden (`visibilitychange`). A tap on a card stops the reading and opens that game as usual; the 700 ms card guard after "Play as" (decision 35) is unchanged.

**Speech helper.** New `sayInTurn(lines, onLine)` in `src/shared/speech.ts`, beside `say` and sharing its voice choice, rate, pitch, the Voice setting and the automation guard: it cancels any speech, queues one utterance per line, calls `onLine(i)` on each utterance's `start`, and calls `onLine(null)` exactly once on the last `end`, on any `error` (which also covers a cancel), on the 2000 ms watchdog, or when its returned `stop()` is called. With Voice off or no speech support it calls `onLine(null)` at once and speaks nothing.

**VoiceOver.** The speaker is a real button named "Read the games aloud", with `aria-pressed`. A VoiceOver double tap starts the read-out in the app's own voice, over which VoiceOver may also speak; focus stays on the speaker. The ring is visual only: no card's name or state changes and no live region is used, so nothing is announced twice. A VoiceOver swipe does not stop the read-out (it sends no pointer event); a double tap on another control does (it sends a click). Each card keeps its full name (`homeCardName`).

**Files.** `src/screens/Home.tsx`, `src/screens/screens.css`, `src/shared/speech.ts`.

**Canvas.** `Hub.dc.html`: the speaker in the header row as above; new levers `read` (`off`, `on`: speaker pressed and the Brick Drop card ringed) and `voice` (`on`, `off`: no speaker). `HubTablet.dc.html` declares and passes both.

**New tests.** `src/shared/speech.test.ts` (new cases beside the existing ones): lines spoken in order at rate 0.85; `onLine(i)` on each start; `onLine(null)` once after the last end; `stop()` cancels and calls `onLine(null)` once; an error ends it; the 2000 ms watchdog with no start ends it; Voice off speaks nothing and ends at once; a second `sayInTurn` cancels the first. `src/screens/homeRead.test.ts` (Home rendered with a DOM, Vitest fake timers): the speaker shows with Voice on and is absent with Voice off; its name and `aria-pressed`; a tap passes exactly the ten lines above; card i carries `is-reading` while line i+1 is current and no other card does; pointerdown on a card, Escape, unmount and a hidden page each stop it. `e2e/home-read.spec.ts` with a new helper file `e2e/speech.ts` (a speech stub that fires `onstart` and `onend`): the ring walks the cards in order and scrolls the last ones into view on the phone; a card tap mid-read opens the game and cancels the speech; Voice off: no speaker; tablet: the speaker sits right of the greeting.

**Done when** the speaker reads "Pick a game." and the nine names with each card ringed in turn, every stop path works, Voice off hides it, the header height test still passes, and the board shows both levers.

---

## 3. Level-done and game-done cards: brick confetti and a "completed" sound (batch A, with C for Letters and Sorter boards)

**Where it lives.** Once, in the shared `LevelCard` (`src/shared/ui/LevelCard.tsx`). New prop:

```ts
/** Confetti and the completed sound when the card opens (decision 3): 'level' after a level's fourth puzzle,
    'game' after the last level's. Leave it out on the finished state of a later visit. */
celebrate?: 'level' | 'game';
```

Callers: the kit's `useLevelRun.ts:270-296` (`'game'` when `finish.next === null`, else `'level'`), `SlideGame.tsx:803-815` (`card.home ? 'game' : 'level'`), `drop/Play.tsx:725-750` (`done.next === null ? 'game' : 'level'`), `LettersApp.tsx:417-446` (`finish.next === null ? 'game' : 'level'`). The finished states (`kit/Finished.tsx`, `EscapeFinished`, `DropApp.tsx`, Letters' `Finished`) pass nothing: no confetti and no sound on a later visit.

**Pieces.** New `src/shared/ui/Confetti.tsx` (exported from `src/shared/ui/index.ts`), drawn by a pure `confettiPieces(kind, still)` from the seeded `src/shared/rng.ts` (fixed seeds 31 for level, 47 for game), so counts and ranges are testable.

| | Level done | Game done |
|---|---|---|
| Pieces | 24: 17 two-stud, 7 one-stud | 40: 28 two-stud, 12 one-stud |
| Duration per piece | 1200 ms | 1600 ms |
| Start delay | 0 to 120 ms | 0 to 160 ms |
| Start point | the card's top edge, 12 px below it (so a piece starts hidden behind the card), x within the middle 60 % of the card | same |
| Rise to the peak (at 35 % of the time) | 110 to 180 px above the start | 150 to 240 px |
| Sideways drift by the end | 40 to 170 px, away from the card's centre line | 60 to 220 px |
| Fall from the peak by the end | 280 to 380 px | 320 to 440 px |
| Turn by the end | 180 to 540 deg, either way | same |

A piece is a small brick in the brick palette, through `[data-brick]` (`tokens.css:154-161`): red, yellow, green, blue, orange, pink, teal (no purple, white or black, which vanish on the scrim). Two-stud: body 14x9 px, radius 2, `background: var(--c)`, `box-shadow: inset 0 -2px 0 var(--cd), inset 0 1px 0 var(--cl)`; two studs as a `::before` of 4x3 px, radius `1.5px 1.5px 0 0`, at left 2 px and (by box-shadow) 8 px, 3 px above the body. One-stud: body 8x9 px, one stud at left 2 px. Sizes are frame px, so the tablet zoom scales them.

**Motion.** One keyframe `bw-confetti` in `src/shared/ui/ui.css`, driven per piece by CSS variables (`--x0`, `--x`, `--y`, `--fall`, `--r`, `--d`, `--t`): 0 % at the start point, opacity 0; 8 % opacity 1; 35 % at the peak (`translate(calc(var(--x) * 0.55), var(--y))`, a third of the turn), reached with `cubic-bezier(0.2, 0.7, 0.4, 1)`; then falling with `cubic-bezier(0.5, 0, 0.75, 0.4)` to `translate(var(--x), calc(var(--y) + var(--fall)))` and the full turn at 100 %; opacity 1 until 80 %, 0 at 100 %. Only `transform` and `opacity` animate. The layer is removed from the DOM when the last piece ends (longest delay plus duration plus 100 ms).

**Never in the way.** The layer `.bw-confetti` is the scrim's first child, before the card: `position: absolute; inset: 0; z-index: 0; overflow: hidden; pointer-events: none`, `aria-hidden="true"`. The card gains `position: relative; z-index: 1` (added to the existing `.bw-levelcard` block, `ui.css:406-418`). So every piece passes behind the card and its buttons, never over them, and every tap reaches the card or the scrim as today. The start point is read once from the card's `offsetTop` in a layout effect; the card is always centred horizontally. The layer is rendered only after mount, so server-rendered card HTML (the `parts.r2.test.ts` snapshots) does not change.

**Reduced motion** (read with `window.matchMedia?.('(prefers-reduced-motion: reduce)')` when the card opens): no flight. 14 still pieces (level) or 20 (game) sit along an arc 24 to 96 px above the card's top edge, across the card's width plus 24 px each side, each at a fixed tilt of -30 to 30 deg; they fade in over 150 ms, hold, and fade out over 150 ms, 1200 ms in all (1600 ms for game done). Its CSS goes inside the existing last `@media (prefers-reduced-motion: reduce)` block of `ui.css` (lines 483-500), never in a new block after it: `levelParts.test.ts:141` reads the last block. It uses the same `!important` duration pattern as that block.

**Sound.** A new soft chime in `src/shared/sound.ts`, played once when a celebrating card mounts (a ref guards React's development double mount):

```ts
/** A level or the whole game is done (decision 3): a soft rising chime when the level card opens. */
done: () => { [784, 1047, 1319].forEach((f, i) => tone(f, 0.5, 'sine', 0.07, i * 0.07)); tone(1568, 0.7, 'sine', 0.05, 0.21); },
```

G5, C6 and E6 rising 70 ms apart, then a held G6: about 0.9 s, sine at 0.05 to 0.07, softer than `win` (triangle at 0.14), which still plays on the fourth solve 600 ms earlier. It follows `settings.sound` like every `sfx` (`sound.ts:6-15`); Sounds off silences it and the confetti still shows. Voice does not affect it. **Game done uses the same chime**: one meaning, "completed"; it differs only by the bigger, longer burst above.

Sound clashes to remove: `LettersApp.tsx:310` plays `sfx.win()` when its card opens; that call goes (the card's chime takes its place). Letter Builder's view plays `sfx.good()` 650 ms after a solve (`Views.tsx:454-455`), 50 ms after the card opens on a level's fourth solve: on that solve only, the view leaves out `sfx.good()` and keeps its spoken cheer ("Choo choo!", "You found them!", the word), which D4 keeps. `LettersApp` passes the view a `lastPuzzle` flag (`run.solved.length === 3` before the solve).

**Files.** Batch A: `src/shared/ui/LevelCard.tsx`, `src/shared/ui/Confetti.tsx` (new), `src/shared/ui/index.ts`, `src/shared/ui/ui.css`, `src/shared/sound.ts`, `src/games/kit/useLevelRun.ts`, `src/games/slide/SlideGame.tsx`, `src/games/drop/Play.tsx`. Batch C: `src/games/letters/LettersApp.tsx`, `src/games/letters/Views.tsx`.

**Canvas.** Every main game board's level card at the `levelDone` moment (the last level's game-done card included), never at `gameDone` (the later-visit finished state): the same layer behind the card with the same counts, sizes, colours, ranges and timing (positions need not match the app's), and a `motion` lever (`full`, `reduced`) where a board lacks one. Batch A: `Escape`, `Drop`, `Mixer`, `Numbers`, `Pattern`, `Math`, `Builder`, and their `*DoneTablet` wrappers pass `motion` through. Batch C: `Letters` (it has `motion`), `Sorter`, `LettersDoneTablet`, `SorterDoneTablet`.

**New tests.** `src/shared/ui/confetti.test.ts`: 24 and 40 pieces with the stud split above; every value inside its range; only the seven colours; still mode gives 14 and 20 pieces with no travel; a `LevelCard` with `celebrate` mounts the layer once (after mount), with `aria-hidden="true"`, as the scrim's first child, and removes it 1420 ms (level) and 1860 ms (game) after the card opens, 1300 and 1700 ms for still pieces, with fake timers; `sfx.done` is called once per opened card (spied), also under React's double mount; no layer and no `sfx.done` without `celebrate`; no `matchMedia` in the environment means full motion. `e2e/card-moments.spec.ts` (phone and tablet): on Color Mixer Level 1's level card, during the burst `document.elementFromPoint` at the centre of "Play Level 2" returns that button; the layer is gone 1.5 s after the card opens; the finished state on a later visit has no layer; reduced motion: the pieces have no transform animation; with Sounds off a recorded `AudioContext` makes no tones while the layer still shows.

**Done when** every game's level-done and game-done card bursts once behind the card with the chime, the finished state does neither, reduced motion shows still pieces that fade, and the tests above pass.

---

## 4. The solved moment: a warm line, Best hidden, one hop (batch A, with C for Sorter and Letter Builder)

**Which games show Best or a move count today.** Only Brick Escape: its status panel shows "Moves 6" and "Best 4" (`SlideGame.tsx:713-714`), and its card counts moves. Brick Drop shows Rows and Next and counts bricks and score on its card, no Best. The six kit games and Letter Builder show neither (Picture Builder's "5 of 10 bricks right" is progress, not a count against a best).

**Solved lines.** The critique's copy problem is Escape's count line ("Solved in 6 moves." under "Best 4", M2); Drop's "Cleared with 14 bricks." has the same flaw. Both change to the owner's style. The other seven already say what the child made; six-games 8.9 removed their exclamation versions on purpose, so they stay as they are (open question 7). The speaker says the same line on the solved moment in every game.

| Game | Solved line on screen | The speaker on the solved moment | Change |
|---|---|---|---|
| Brick Escape | "All the bricks are out!" | the same line | new: `SOLVED_LINE` in `slide/puzzles.ts` replaces `solvedLine(moves)` (`:64`) |
| Brick Drop | "You cleared {3} rows!" ("You cleared 1 row!") with the puzzle's goal rows | the same line | new: `drop/puzzles.ts:131` `solvedLine(rows)`; `helpLines`' fourth parameter becomes the goal rows and `Play.tsx:549` passes `goal` instead of `g.placed` |
| Letter Builder, train | "{A} to {E}, all in order." | spoken form: "ay to E, all in order." (`letterName`) | the speaker changes: today it repeats the instruction after a solve (`LettersApp.tsx:213`) |
| Letter Builder, Jumps and Big jumps | "{A C F G}, all in order." (the run's letters, spaced, as the board's done card shows them) | "ay, C, F, G, all in order." | new kind of train (item 12) |
| Letter Builder, missing letters, pairs, first sounds, spelling | "Every gap is filled." / "Every pair matched." / "{Fish} starts with {F}." / "You built {SUN}." | the same line (spelling: "You built sun.", the word in lower case so it is said as a word) | the speaker changes, as for trains |
| Color Mixer | "You made {green}." / "They make {orange}." | "{solved line} {result text}": "You made green. Blue and yellow make green, like grass and leaves." | the speaker changes: `mixer/play.ts:121-124` `speechOf` reads the solved line instead of the chip once solved |
| Shape Sorter | "Every shape is home." | unchanged: the line, then the fact | none |
| Pattern Train | prompt "Pattern complete.", help "{Yellow triangle} comes next." | unchanged: the train with its answer, then the help line | none |
| Number Line-up | "Stairs going up: 1, 2, 3, 4, 5, 6." / "Stairs going down: 6, 5, 4, 3, 2, 1." / "In order: {15, 20, 25, 30, 35, 40}." | unchanged: the solved line | none |
| Picture Builder | "You built the {house}." / "You built the {house} from memory." | unchanged: the title line, then the solved line | none |
| Brick Calculator | "{3} plus {4} makes {7}." / "{7} take away {3} makes {4}." | unchanged: the solved line | none |

**Best on the solved screen.** Brick Escape hides "Best" while the phase is `solved` or `done` (and while the stuck offer shows, item 5) with `visibility: hidden`, so "Moves" keeps its place and nothing in the row shifts; the hidden Best leaves the accessibility tree. "Moves" stays.

**The hop.** When a puzzle is solved (and on the fourth solve, before the card), the game's own solved bricks make one short hop. It is a single rise and settle with no overshoot (unslop INT-02): it animates the `translate` property, which adds to any transform the element already has.

| | Value |
|---|---|
| Keyframes (`ui.css`, batch A) | `@keyframes bw-hop { 0% { translate: 0 0; animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1); } 40% { translate: 0 -8px; animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4); } 100% { translate: 0 0; } }` |
| Duration | 320 ms, once, no fill (8 px is frame px: 11 px on the tablet) |
| Reduced motion | `@keyframes bw-hop-fade { 50% { opacity: 0.6; } }`, 300 ms linear (two 150 ms fades), set inside each game's existing reduced-motion block with the `!important` duration pattern |
| Trigger | the frame gets `is-solved` while the phase is not `play`: kit `PlayScreen.tsx:121` `cx('bw-play', className, run.phase !== 'play' && 'is-solved')` (last, so `kit/screens.test.ts:285` still sees `bw-play mix-screen` in play); Escape `<Screen className={cx('esc', phase !== 'play' && 'is-solved')}>`; Drop `drop-frame is-solved` while solved or done; Letter Builder's views already set `is-done` |

| Game | The element that hops |
|---|---|
| Brick Escape | `.esc.is-solved .esc-board` (the tray with its doors) |
| Brick Drop | `.drop-frame.is-solved .drop-well` |
| Letter Builder | `.lb-fill.is-done .lb-slots`, `.lb-match.is-done .lb-tray`, `.lb-sound.is-done .lb-word` |
| Color Mixer | `.bw-play.is-solved .mix-bowl` |
| Shape Sorter | `.bw-play.is-solved .sort-holes__grid` (the filled shapes inside the panel) |
| Pattern Train | `.bw-play.is-solved .pat-train:not(.pat-ghost)` |
| Number Line-up | `.bw-play.is-solved .num-well__towers` |
| Picture Builder | `.bw-play.is-solved .pb-board` |
| Brick Calculator | `.bw-play.is-solved .calc-frames` |

**Files.** Batch A: `ui.css` (keyframes), `kit/PlayScreen.tsx`, `slide/SlideGame.tsx`, `slide/puzzles.ts`, `slide/slide.css`, `drop/Play.tsx`, `drop/puzzles.ts`, `drop/drop.css`, `mixer/play.ts`, `mixer/mixer.css`, `numbers/numbers.css`, `pattern/pattern.css`, `math/calc.css`, `builder/builder.css`. Batch C: `sorter/sorter.css`, `letters/letters.css`, `letters/copy.ts` (`spokenSolved(p)` and the Jumps line), `letters/LettersApp.tsx` (the speaker on the solved moment).

**Canvas.** Batch A: `Escape` (solved help line "All the bricks are out!", Best hidden at `solved` and `levelDone`, the hop), `Drop` (solved line, the hop), `Mixer`, `Numbers`, `Pattern`, `Math`, `Builder` (the hop; Mixer's speaker text once solved). Batch C: `Sorter` (the hop), `Letters` (the hop; the spoken solved line; the Jumps line "A C F G, all in order.", where the board says "A to G, all in order." today).

**New tests.** `src/games/kit/solvedMoment.test.ts`: the kit frame has `is-solved` only in the solved and done phases; for each kit game the speaker text on the solved moment starts with or ends with its solved line (Mixer: starts with it). `src/games/letters/solvedSpeech.test.ts`: `spokenSolved` for each kind (train uses `letterName`, spelling is lower case, Jumps spaces the letters), and the top bar speaker and the help-line tap say it once solved. `e2e/solved-moment.spec.ts` (phone and tablet): Escape at 7 to 8 after a solve shows "All the bricks are out!", Best is hidden and Moves shows; Drop Stage 1 shows "You cleared 3 rows!"; each of the nine games' hop element runs `bw-hop` on a solve (`getAnimations()` names); reduced motion runs `bw-hop-fade` instead.

**Done when** Escape and Drop show and say their new lines, every game says its solved line from the speaker, Best is hidden on Escape's solved screen, every game hops once (fades under reduced motion), and the tests above and the edits in section 14 pass.

---

## 5. The stuck moment: the clock pauses and turns neutral, Best hides (batch A)

Only Brick Escape and Brick Drop have a clock; the kit games and Letter Builder have none, and only Escape shows Best.

**Brick Escape.** While the stuck offer shows (`offer`, `SlideGame.tsx:668`):
- The clock pauses: in the 1 s interval (`SlideGame.tsx:326-334`) `setTLeft` is skipped while the offer shows. The stuck time signal keeps its own tick as today; it does not matter while the offer is up, because the offer stays until progress or a swap.
- The clock turns neutral: `timerColor` (`:665`) is `'paused'`. The hourglass and the bar fill use `--bw-decor` #8e85d6 (3.87:1 on the panel #30257a for the icon; 5.31:1 for the fill on its track #1a1246); the digits use `--bw-text-2` #c9c2ff (7.57:1 on #30257a). No amber, no pink. The hidden "Time left" text becomes "Time left 0:07, paused".
- The relaxed sand timer (now ages 3 to 6, item 6) pauses the same way and turns neutral: `SandTimer` gets `paused?: boolean`, which sets `data-paused` and draws the glass and the fill in `--bw-decor`.
- Best hides (`visibility: hidden`); Moves stays and keeps counting.

**What resumes it.** The offer hides on progress, and only then: a brick leaving the board resumes the clock from where it stopped, in the colour its time left gives (ok, low, out). "New puzzle" puts a different board on screen with a fresh clock at full time. Restart, Undo, Hint and moves that leave no brick out do not resume it, because the offer stays up through them (four-puzzle 3.2). Leaving the level drops the unfinished puzzle, as today.

**Brick Drop.** The offer shows only on the "Out of room" sheet (`drop/Play.tsx:693-722`), where play has stopped, so the clock is already still. While that sheet shows with "New puzzle", the timer row behind it turns neutral: `data-state="paused"` on `.drop-timer` (the same three colours as Escape, the clock's `aria-label` "Time left 1:08, paused"), or `paused` on the sand timer. "Try again" brings the row back to its own colour and the clock resumes at the first press, as today (D1); "New puzzle" starts a fresh clock. Without the offer the sheet keeps today's colours.

**Files.** `src/games/slide/SlideGame.tsx`, `src/games/slide/slide.css` (`[data-state='paused']` rules), `src/games/drop/Play.tsx`, `src/games/drop/drop.css`, `src/shared/ui/SandTimer.tsx`, `src/shared/ui/ui.css` (`.bw-sand[data-paused]`).

**Canvas.** `Escape` at `stuck`: the board's stuck sample stops showing 0:07 in amber; the clock shows paused in the neutral colours, Best hidden, Moves shown. `Drop` at `stuck`: the timer row neutral behind the sheet.

**New tests.** In `src/shared/ui/sandTimer.test.ts` (new cases only): `paused` sets `data-paused` and keeps the fill width. `e2e/stuck-clock.spec.ts` (phone; fake clock): Escape at 7 to 8 with three Restarts (three failed tries, that band's limit) brings the offer, then 10 s pass and the clock text is unchanged, its state is `paused`, Best is hidden and Moves shows; a brick leaving resumes it and the colour returns; "New puzzle" shows the full time; at 5 to 6 the sand fill stops moving while the offer shows; Drop at 7 to 8 three times out of room shows the sheet with "New puzzle" and the row `paused`, and "Try again" restores `ok`.

**Done when** both games behave as above and the tests pass.

---

## 6. Clock by age: the sand timer for ages 3 to 6 (batch A; the FAQ line is batch B)

**The rule.** One table, new file `src/games/clock.ts`:

```ts
/** Clock factor by age band (decision 6): 0 means the sand timer, which never costs a star. */
export const CLOCK_FACTOR: Record<AgeBand, number> = { '3-4': 0, '5-6': 0, '7-8': 1.5, '9-10': 1 };
/** The sand runs over the base time times this, for every band with factor 0 (the slowest factor there is). */
export const SAND_FACTOR = 2;
```

- Brick Escape: `ageFactor(band)` (`SlideGame.tsx:64-66`) returns `CLOCK_FACTOR[band]`; `clockFor` (`:75-81`) is otherwise unchanged, so with `auto` at 3 to 6 the clock is `{ kind: 'relaxed', seconds: base x 2, factor: 0 }`.
- Brick Drop: `AGE_FACTOR` (`drop/timer.ts:16`) becomes `CLOCK_FACTOR`; `timerPlan` (`:22-29`) is otherwise unchanged.
- Settings: `FACTOR` (`Settings.tsx:35`) becomes `CLOCK_FACTOR`.

So ages 5 to 6 keep the same allowance (base x 2) as a sand timer, never a countdown, and running out never sets `outOfTime`. The `relaxed` and `off` modes are unchanged at every age. The band boundary is 6/7: `'5-6'` gets the sand, `'7-8'` the counted clock. A band changed mid-puzzle applies from the next puzzle (D2).

**Stars already earned stay.** Nothing stored is rewritten: finished levels keep their stars, and solved puzzles already saved in a run keep their `outOfTime` flag, as after a band change (four-puzzle 2.3).

**Settings timer copy** (`Settings.tsx:554-563`):

| Mode | Copy |
|---|---|
| Auto, ages 3 to 6 (factor 0) | "Ages 3 to 6 get a gentle sand timer. It never ends a game or costs a star." (new) |
| Relaxed, any age | "A gentle sand timer for fun. It never ends a game or costs a star." (unchanged) |
| Auto, ages 7 to 10 | unchanged ("Time is set by the level ... at most 2 stars.") |
| Off | unchanged |

The three level times show "Relaxed" for ages 3 to 6 in Auto, as they do for 3 to 4 today.

**Help FAQ answer** (`src/screens/logic/help.ts:14`, batch B): "The game keeps going, and the level can get at most 2 stars. Ages 3 to 6 play with a sand timer that never costs a star."

**Files.** Batch A: `src/games/clock.ts` (new), `src/games/slide/SlideGame.tsx`, `src/games/drop/timer.ts` (and its comments at `:7` and `:26`), `src/screens/Settings.tsx`. Batch B: `src/screens/logic/help.ts`.

**Canvas.** Batch A: `Grownups.dc.html` (`factor(age)` returns 0 up to age 6; the Auto copy for 3 to 6 above), `Main.dc.html` (`band(age)`: up to age 6 is "Relaxed play", "No countdown. A friendly sand timer just for fun, and it never ends the game."), `Signup.dc.html` (ages 5 to 6: "Ages 5 to 6: a sand timer with no countdown, starting at the first levels."). Batch B: `Help.dc.html` (the FAQ answer).

**New tests.** `src/games/clock.test.ts`: the table; `clockFor` and `timerPlan` at the 6/7 boundary in both games (5 to 6 relaxed with base x 2, 7 to 8 counted with base x 1.5); `ranOut` false at 5 to 6 however long; Settings' Auto copy for 3 to 4 and 5 to 6 and the unchanged copy for 7 to 8. `e2e/clock-by-age.spec.ts`: a 5 to 6 child sees the sand timer and no clock or caption in Escape Level 1 and Drop Stage 1; a 7 to 8 child sees the counted clock; a 5 to 6 child whose stored Level 1 has 2 stars still has 2 stars after playing on.

**Done when** both games give ages 3 to 6 the sand timer, Settings and the FAQ say so, the boards match, and the tests and the edits in section 14 pass.

---

## 7. Break: Switch player asks for the grown-up check (batch B)

**Today.** "Switch player" is a link straight to Who's playing (`Break.tsx:127-131`), shown only with siblings.

**Design.**
- "Switch player" becomes a `button` (same look, `sc-btn sc-btn--secondary sc-btn--switch`, same label). It still shows only when the family has more than one child; with one child there is no button and nothing changes.
- A tap opens a new view `'switch'` in place, the same panel as "Grown-ups: add time" (`Break.tsx:138-142`): `GrownUpCheck` (`Controls.tsx:112-130`), so the sum when no family PIN is set and the PIN when one is (decision 14), with the PIN's lock, forgot path and its clear-PIN hold as they are. Its intro line, under the "Grown-up check" heading: "A grown-up answers, then picks who plays next."
- The speaker and the child view hide while the panel shows, as for add time.
- Cancel returns to the Break view, and focus goes back to the "Switch player" button.
- A pass goes to Who's playing (`go('/players')`). It does not mark any grown-up pass for other screens. Who's playing is unchanged; a child at the limit who is picked again lands on Break again (App's rule).
- Everywhere else switching stays open: Home's avatar link and Who's playing are unchanged.

**Files.** `src/screens/Break.tsx` (and `screens.css` only if the button needs a reset rule).

**Canvas.** `Break.dc.html`: "Switch player" opens the gate; a new lever `for` (`time`, `switch`) picks the intro line and where a pass goes (`extend` or Main), used by the `gate`, `gatePin` and `gatePinLocked` states.

**New tests.** `src/screens/breakSwitch.test.ts` (rendered with a DOM): with two children "Switch player" is a button, not a link; a tap shows the check with the intro line; Cancel shows Break again with focus on the button; a right sum goes to `/players`; with a PIN set the PIN check shows; with one child there is no button. `e2e/break-switch.spec.ts`: a child at the limit taps Switch player, Cancel, then Switch player and a right answer, lands on Who's playing and the sibling plays; the PIN path (2580 in the existing PIN fixture) does the same.

**Done when** switching from Break needs the check, Cancel and pass behave as above, one child shows no button, and the board matches.

---

## 8. Support: the real email (batch B)

- `SUPPORT_EMAIL` (`Help.tsx:10`) = `'support@centrapps.com'`. The hold then opens `mailto:support@centrapps.com` and the status line reads "Opening your email app." (the existing branch at `:30-35`).
- The line (`Help.tsx:69`): "Write to support@centrapps.com. Include your family account email and the device you use." The address is plain, selectable text, not a link, so only the 2 s hold opens the mail app (missing-screens 3.5). Whether to keep "your family account email" while accounts are off: **open question 5**.
- Reply time (`Help.tsx:104`): the owner gave no value, so the line is not rendered. `const REPLY_TIME = ''` and `{REPLY_TIME && <p className="sc-helper">Reply time: {REPLY_TIME}</p>}`. No time is invented.
- "Version [PLACEHOLDER: version number]" and the legal placeholders stay; they are not in this change.

**Canvas.** `Help.dc.html`: the line at `:41`, the reply time line at `:55` removed, `supportEmail = 'support@centrapps.com'` at `:149`.

**New tests.** `src/screens/help.test.ts`: the rendered Support screen contains "support@centrapps.com", no "[PLACEHOLDER: support email]" and no "Reply time"; with fake timers a 2 s hold sets `window.location.href` to `mailto:support@centrapps.com` and the status line says "Opening your email app."; a short hold says "Keep holding for 2 seconds to open your email app."

**Done when** the email shows and opens, no reply time shows, and the board matches.

---

## 9. Brick Escape on iPad: the board grows into the free space (batch A)

**Today.** `useCell` (`SlideGame.tsx:97-113`) caps the grid at 304 frame px on every device: `grid = min(304, room.w - 44, room.h - 44 - 8)`, `cell = max(24, floor(grid / n))`. On the iPad the board is 348 frame px wide (487 screen px, 58 % of the width).

**Rule.** A pure function in a new file `src/games/slide/size.ts`, used by `useCell` with `useLayout().mode`:

```ts
export const GRID_CAP = { phone: 304, tablet: 432 } as const;
/** The grid in frame px: the stage less the frame (22 px each side) and its 8 px bottom edge, capped by device. */
export const boardGrid = (mode: 'phone' | 'tablet', room: { w: number; h: number } | null) =>
  room ? Math.min(GRID_CAP[mode], room.w - 44, room.h - 52) : GRID_CAP[mode];
```

`cell = max(24, floor(boardGrid(mode, room) / n))`. The phone keeps 304, so nothing changes there. On the tablet the cap is 432 because:
- it fits the stage in every state at 834x1194: the frame is 596x852 (zoom 1.4), the content 814 tall; the stage is 814 less the top bar 54, the status panel (83 counted, 93 sand, 42 off), the help line (22 per line), the tools 63 and four 12 px gaps, so the height term is 471 (counted, 2 lines), 461 (sand, 2 lines), 449 (counted, 3 lines) and 440 (sand, 3 lines). No line in the game runs past three lines at the help line's 34ch. So the cap binds every time and **the board never changes size inside a puzzle** when the help line wraps differently;
- 432 divides by 4, 6 and 8, so every grid is exactly 432 and no level's board is smaller than another's.

**Worked sizes at 834x1194, zoom 1.4** (frame px, then screen px):

| Grid | Cell today | Cell new | Board today | Board new |
|---|---|---|---|---|
| 4x4 | 76 (106) | 108 (151) | 348 (487) | 476 (666) |
| 6x6 | 50 (70) | 72 (101) | 348 (487) | 476 (666) |
| 8x8 | 38 (53) | 54 (76) | 348 (487) | 476 (666) |

The board then takes 80 % of the width. The same cap holds on other iPads: 744x1133 (zoom 1.25) and 1024x1366 (zoom 1.6) give a taller frame, and in landscape (1194x834, zoom 1) the height term is about 453 counted and 422 with the sand timer and three help lines, where the height binds and an 8x8 cell is 52 frame px instead of 54. Door hit areas (`exitHit`), target rings and brick marks scale with the cell as today. The estimates come from the CSS; the e2e test measures them.

**Canvas.** `Escape.dc.html:520`: `var cell = Math.floor((device === 'tablet' ? 432 : 304) / N)`; `EscapeTablet` follows.

**New tests.** `src/games/slide/boardSize.test.ts`: phone cap 304; tablet cap 432; a short room binds the height and a narrow one the width; null room gives the cap; the 24 px floor. `e2e/escape-tablet.spec.ts` (tablet project): one well on Levels 1, 5 and 9 measures 108, 72 and 54 frame px (151, 101, 76 screen px, within 1); the board's box is the same before and after the first move; the phone project still measures 76, 50 and 38.

**Done when** the iPad board is 476 frame px wide on every grid, the phone is unchanged, and the tests pass.

---

## 10. Brick Escape board: brick and door names copy `labels.ts` (batch A, canvas only)

`Escape.dc.html:615` and `:638` name doors "white door" and bricks "white brick". The app names them with `brickLabel` and `doorLabel` (`src/games/slide/labels.ts:23-38`). The board ports both, word for word:
- Bricks: "White brick, 2 long, row 1, columns 1 to 2" (colour capitalised; size "1 square", "N long" or "W wide, H tall"; the rows and columns it covers, counted from 1).
- Open doors: "White door, right side, row 2" (side, then the rows or columns it spans).
- Iced doors: "Frozen door, top side, column 3, melts after 2 more bricks leave" (or "... melts when every red brick is out"; "1 more brick leaves" for one).
- The board's "frozen until" and "slides left and right only" brick suffixes go: no board level has frozen or one-way bricks, and the app has neither (four-puzzle 4.1).
- Doors (`:79`) and stones (`:76`) get `role="img"`, as the app's do (`SlideGame.tsx:730`, `:969`); stones keep "Stone block, it never moves".

No app code changes and no tests. **Done when** a board brick, door and stone read exactly as the app's on the same board state.

---

## 11. Letter Builder train levels: the run's name in a pill, the next letter on the card (batch C)

The app matches the board from commit `2365698` (`Letters.dc.html`, wrappers `LettersTrain`, `LettersJumps`, `LettersBigJumps`). Train levels only (the `train` kind, Jumps and Big jumps included); missing letters keeps today's label card, spelling its picture.

**The pill.** The run's name ("A to D", the prompt's `label`) leaves the card and sits in a pill under the top bar, above the player strip (`LettersApp.tsx:450-464`: rendered between `TopBar` and `PlayerStrip`): `<p class="lb-runpill">`, 16/800, line height 20 px, padding `4px 14px`, radius 999, `--bw-well` ground, `--bw-text-2` text (9.9:1), tabular numbers, centred. It is 28 px tall; with the column's 14 px gap and the card's 158 px with no top margin, the train's top edge stays where it was (old: 10 px margin plus a 190 px picture). On Jumps levels the pill reads first to last ("A to G").

**The card** (`.lb-traincard`, in `FillView` in place of `.lb-picture--label`, `Views.tsx:543`): 230 px wide (full width on Jumps levels, `is-wide`), 158 px tall and fixed (`flex: none`; the view's minimum height grows by 158 plus the 14 px gap in `sizing.ts`, so a short screen scrolls the body instead of squashing the card); padding `12px 8px`; radius `--lb-r-frame` (36); the frame's look of `.lb-picture` (`linear-gradient(180deg, var(--lb-frame-top), var(--bw-panel))`, `inset 0 0 0 4px var(--bw-purple-top), 0 8px 0 var(--bw-purple-edge)`); a column, centred, gap 8 px (12 px when the strip shows). It is a `div`, not a button.

| State | The card shows |
|---|---|
| Practice (Level 1, ages 3 to 4) | "Next" (16/800, line height 20 px, `--bw-text-2`, `aria-hidden`), then the next place's letter as its own brick: 80x84, letter 52 px, studs 21x11 inset 14, radius 16. The next place is the first empty one, the one with the yellow border. |
| Any other train run, before the first right tap | a "?" place: 56x60, radius 13, `3px dashed var(--bw-accent)`, `rgb(0 0 0 / 0.15)` fill, "?" 36/800 in `--bw-yellow-top` |
| After right taps | the last one or two placed letters as bricks (56x60, letter 36 px, studs 14x8 inset 10, radius 11), then the "?" place: "A B ?" |
| After a slip or a hint | the "?" place turns into the next letter's brick, ringed `outline: 4px solid var(--bw-accent); outline-offset: 3px`. It stays revealed until that letter is placed; the next right tap hides the following letter again. |
| Run done | the run's name (36/800/1.1, tabular; on Jumps levels the letters spaced, "A C F G") over "All in order" (18/800/1.25, `--bw-text-2`), gap 4 |

Card bricks use the app's letter bricks (`.lb-brick` with `data-brick={letterColor(ch)}`), so yellow, teal and white letters keep their dark ink (`letters.css:242-244`); the board draws them white, which is corrected on the board. Stud sizes follow the tray's ratios (`sizing.ts:63-65`).

**VoiceOver line.** Inside the card, a visually hidden `<p class="lb-sr" role="status">` reads, as the board does: practice "Next: {D}"; revealed "Next letter: {D}"; hidden "Next letter: unknown"; run done, nothing (the help line already says it is solved). The card's drawn bricks and the "?" are `aria-hidden`. The pill is plain text, read in order after the top bar.

**Help line and speaker.** Unchanged for plain trains ("Tap A to D in order.", then "What comes next?"; the speaker "Tap the letters in order, from ay to D."). Jumps levels: item 12.

**Files.** `src/games/letters/Views.tsx` (the card; `revealed` state set by a slip or a hint, cleared by a right tap or a new puzzle), `src/games/letters/LettersApp.tsx` (the pill), `src/games/letters/logic.ts` (a pure `trainCard(prompt, fill, { practice, revealed, strip })` returning the cells, the "?" or revealed brick, the done label and the status line, so the rules are unit tested), `src/games/letters/letters.css`, `src/games/letters/sizing.ts`.

**Canvas.** `Letters.dc.html`: the card bricks take the app's ink rule (dark letters on yellow, teal and white). Nothing else: the board is the design.

**New tests.** `src/games/letters/trainCard.test.ts`: practice shows "Next" and the first empty place's letter; a fresh run shows only "?"; one and two placed letters, then never more than two; a slip or a hint reveals the next letter and a right tap hides it again; the done label (plain and Jumps); every status line, including empty when done; practice never shows "?". `e2e/letters-train.spec.ts` (phone and tablet): the pill text equals the run; the card shows "A B ?" after two right taps on Level 2 at ages 5 to 6; a wrong tap reveals the ringed letter; the hidden status line reads "Next letter: unknown", then "Next letter: {X}" after the slip; practice at ages 3 to 4 shows "Next" and the letter; the train's top edge is within 1 px of its place before this change.

**Done when** every train level shows the pill and the card exactly as the board, VoiceOver hears the status line, and the tests and the edits in section 14 pass.

---

## 12. Letter Builder: Jumps and Big jumps (batch C; placement is open question 1)

**The levels.** Two new train levels with uneven gaps between letters, tapped in ABC order. A hint lights the run on a thin A to Z strip.

**Data shape** (`src/games/letters/levels.ts`). The train def gains fixed runs:

```ts
| { kind: 'train'; name: string; from: string; to: string; lower?: boolean; guide?: boolean; run?: number;
    /** Fixed runs, one per puzzle in order (Jumps levels): the letters to tap, upper case, in ABC order with gaps. */
    runs?: readonly string[] }
```

```ts
{ kind: 'train', name: 'Jumps', from: 'A', to: 'Z', runs: ['ACFG', 'DFGJ', 'KMNQ', 'RSUX', 'HKLN', 'TWYZ'] },
{ kind: 'train', name: 'Big jumps', from: 'A', to: 'Z', runs: ['AEIQW', 'BGMRY', 'CHLRW', 'DJOTZ', 'BFLQX', 'CJNTX'] },
```

Puzzles 1 to 4 are the board's runs, in the board's order; 5 and 6 are new and follow the board's rules. **Jumps:** 4 letters whose three steps are 1, 2 and 3 in some order (ACFG 2,3,1; DFGJ 2,1,3; KMNQ 2,1,3; RSUX 1,2,3; HKLN 3,1,2; TWYZ 3,2,1). **Big jumps:** 5 letters, every step 4 to 8, first letter A to D, last W to Z (AEIQW 4,4,8,6; BGMRY 5,6,5,7; CHLRW 5,4,6,5; DJOTZ 6,5,5,6; BFLQX 4,6,5,7; CJNTX 7,4,6,4). In the app's colour cycle (`data.ts:8`, a step of 8 repeats a colour) every pair of neighbours differs except I and Q in AEIQW, both red; the board's run is kept (open question 8).

`trainPuzzles` (`levels.ts:193-208`): with `runs`, puzzle k is `runs[k]` (no seeded starts), its tray is the run's letters scrambled by `freshTray` from the run's seed, `guide` is false, `label` is "{first} to {last}", and the prompt gets `gaps: true` (new optional `FillPrompt.gaps`). `trainRunLength` returns the run's length. The run seed orders nothing else, so a resumed level shows the same puzzles. Nothing else in `makePuzzles` changes, so no set version is raised.

**On screen** (as the board's `jumps` and `bigJumps` stages):
- The card is full width (`is-wide`) and shows "A B ?" as in item 11.
- The help line is "Tap them in ABC order. Some letters are missing." from the start and kept up the whole run (never "What comes next?"), except the slip note ("Not that one. Try again.") and the offer line. The top bar speaker and the help-line tap say the same words.
- A hint glows the next brick, reveals the next letter on the card (item 11) and shows the A to Z strip above the card row for the rest of that puzzle: 26 cells in one row, each `floor((innerW - 48) / 26)` px wide (13 px on a 390 phone, 21 on the tablet), 22 px tall, radius 4, letters 16/800 when a cell is 20 px or more, else 13/800; the strip `--bw-well`, radius 8, padding `3px 0`; the run's letters lit as small bricks (`data-brick` with the app's ink, `inset 0 -2px 0 rgb(0 0 0 / 0.22)` shading, `text-shadow 0 1px 0 rgb(0 0 0 / 0.3)`), the others in a new local `--lb-strip-ink: #a59de6` (6.7:1 on the well). `aria-hidden`; the status line carries the meaning.
- Stars, slips, the 3-hint budget, the stuck limits, "Next puzzle", "Choo choo!" after a solve: as every train level.
- Solved line "A C F G, all in order." (item 4).

**Placement: renumbering breaks saved progress.** Progress is keyed by the 0-based level index (`GameProgress.stars`, `best`, `runs`, `current`, `unlocked`). Putting the two levels after A to Z (the board's Levels 5 and 6) moves every Letter Builder level from 5 to 24 up two places, not only "a to m" and "n to z": without a migration a child's Level 5 stars (a to m) would show on Jumps, Level 7's (missing letters) on "a to m", and so on to the end. Adding them "at the end of the chapter" (after missing letters, Levels 8 and 9) renumbers Levels 8 to 24 the same way. Only adding them after the last level keeps every index. **Open question 1** decides; the build below is the recommended option A.

| | Option A (recommended): after the last level | Option B: the board's place |
|---|---|---|
| Level numbers | Jumps 25, Big jumps 26; Levels 1 to 24 keep their numbers | Jumps 5, Big jumps 6; "a to m" 7, "n to z" 8, missing letters 9, every later level up two; 26 levels |
| Chapter | a fifth chapter, "Letter jumps", note "some letters are missing", start 24, count 2 | Alphabet Train grows from 7 to 9 levels |
| Saved progress | nothing moves; a child's Level 5 stars stay on "a to m" | a one-time move of each child's Letter Builder record on load: every stored index from 4 up moves up two (stars, best, runs, current; `unlocked` +2 when 5 or more), guarded so it runs exactly once per record, even with an old open tab writing back; a data change, so per the owner's rules it gets integration tests and the full security review |
| Stickers | earned stickers stay (stored by id); chapters 1 to 4 keep their levels, so their stickers mean the same; the new chapter has no sticker (open question 3) | earned stickers stay; the Big A sticker (chapter 1) then needs 9 levels |
| Existing tests | 6 edits (section 14, rows 22 to 27) and the Jumps part of the helper in row 18 | about 25 more, renumbering Letter Builder seeds and routes in e2e and unit tests; listed in an addendum for approval before batch C builds the placement |
| Board | `LettersJumps` and `LettersBigJumps` show Levels 25 and 26; the last level is 26 | the spelling samples move from Levels 16, 17 and 24 to 18, 19 and 26 |

**Ages 7 to 10.** The level system cannot hold a level back by age today: decision 10's start level only picks where a child who has never played a game begins, and Letter Builder has none (its start is Level 1 for every band, decision 10 and `src/games/startLevel.r2.test.ts:139`). So in option A the two levels are open to every band in their place, after Level 24, where the children who reach them are older. A start level for 7 to 10 at Level 25, or passing over them at 3 to 6, are alternatives: **open question 2**.

**The level picker.** It reads `meta.chapters` (`letters/meta.ts`), so in option A it shows a fifth chapter "Letter jumps · some letters are missing" with tiles 25 and 26 and the usual states; ages 9 to 10 see Level 25 open as a chapter's first level (decision 7). Home's pill, the Settings row, Break's line and the finished totals ("26 levels, 60 of 78 stars.") follow from `levelCount` 26.

**Files.** `src/games/letters/levels.ts`, `src/games/letters/copy.ts` (`GAP_LINE`, the Jumps solved line), `src/games/letters/LettersApp.tsx` (`promptText` for gaps), `src/games/letters/Views.tsx` (the strip and the kept help line), `src/games/letters/letters.css`.

**Canvas.** Option A: `Letters.dc.html` `trainLevels()` levels 25 and 26 and the comment "come after Level 24"; the last level becomes Big jumps (its `levelDone` shows the game-done card, "26 levels, N of 78 stars."; Level 24's shows "You finished Level 24" and "Play Level 25"); `Levels.dc.html` with `game=letters` lists the fifth chapter.

**New tests.** `src/games/letters/jumps.test.ts`: the two defs and their runs exactly; each Jumps run's steps are 1, 2 and 3 once each; each Big jumps run's steps are 4 to 8 with first letter A to D and last W to Z; all 12 runs differ; `makePuzzles` gives the runs in order with `gaps: true`, labels "A to G" and so on, trays holding exactly the run's letters and never in answer order, the same puzzles for the same seed; the chapters split the 26 levels exactly; `isSpelling` false. `e2e/letters-jumps.spec.ts`: a child on Level 25 (option A seeds) sees the wide card and the kept help line, a wrong tap reveals the next letter, a hint shows the strip with the run's letters lit, four puzzles finish the level and Level 26 follows; Level 26 finishes the game with "26 levels, ..." and the finished state after.

**Done when** both levels play as the board with the six runs each, the placement follows the owner's answer, saved progress is untouched (option A), and the tests and the edits in section 14 pass.

---

## 13. Batches and file ownership

Three builders in their own worktrees, at the same time. No file is in two batches except the two named below, each with an owner and an order. Each builder commits and pushes after every item or two, with the owner's commit style, and never commits a failing unit test (the commit gate runs Vitest; Playwright runs in Stage 4).

| Batch | Items | Model | Files it owns |
|---|---|---|---|
| A, game moments | 3, 4, 5, 6, 9, 10 | Opus, high | `src/shared/ui/LevelCard.tsx`, `Confetti.tsx` (new), `SandTimer.tsx`, `index.ts`, `ui.css`; `src/shared/sound.ts`; `src/games/clock.ts` (new); `src/games/kit/PlayScreen.tsx`, `useLevelRun.ts`; `src/games/slide/SlideGame.tsx`, `puzzles.ts`, `slide.css`, `size.ts` (new); `src/games/drop/Play.tsx`, `timer.ts`, `puzzles.ts`, `drop.css`; `src/games/mixer/play.ts`, `mixer.css`; `src/games/numbers/numbers.css`; `src/games/pattern/pattern.css`; `src/games/math/calc.css`; `src/games/builder/builder.css`; `src/screens/Settings.tsx`. Tests: `src/games/slide/puzzles.test.ts`, `src/games/drop/timer.test.ts`, `src/games/drop/puzzles.test.ts`, `src/games/mixer/play.test.ts`, `src/shared/ui/sandTimer.test.ts` (new cases), `e2e/escape.spec.ts`, `e2e/escape-r2.spec.ts`, `e2e/drop.spec.ts`, `e2e/stuck.spec.ts`, and its new test files. Boards: `Escape`, `EscapeTablet`, `Drop`, `Mixer`, `Numbers`, `Pattern`, `Math`, `Builder` and their `*DoneTablet` wrappers, `Grownups`, `Main`, `Signup`. |
| B, app screens | 2, 7, 8, and the FAQ line of 6 | Sonnet, high | `src/screens/Home.tsx`, `Break.tsx`, `Help.tsx`, `screens.css`; `src/screens/logic/help.ts`; `src/shared/speech.ts`. Tests: `src/screens/logic/screensRender.test.ts`, `src/shared/speech.test.ts` (new cases), `e2e/speech.ts` (new helper), and its new test files. Boards: `Hub`, `HubTablet`, `Break`, `Help`. |
| C, Shape Sorter and Letter Builder | 1, 11, 12, and the Sorter and Letter Builder parts of 3 and 4 | Opus, high | `src/games/sorter/Play.tsx`, `sorter.css`, `shapes.ts`; `src/games/letters/levels.ts`, `logic.ts`, `copy.ts`, `LettersApp.tsx`, `Views.tsx`, `letters.css`, `sizing.ts`. Tests: `e2e/app.ts`, `e2e/letters-practice.spec.ts`, `e2e/letters.spec.ts`, `e2e/letters-r2.spec.ts`, `e2e/postmerge-letters.spec.ts`, `e2e/fixes.spec.ts`, `src/games/letters/letters.test.ts`, `src/screens/logic/levels.edges.test.ts`, and its new test files. Boards: `Sorter`, `SorterDoneTablet`, `Letters`, `LettersDoneTablet`, `LettersJumps`, `LettersBigJumps`, `Levels`. |

**Shared, with an owner and an order.**
- `src/games/letters/LettersApp.tsx`: owner C, whole file. It needs A's `celebrate` prop. **Order:** A's first commit lands the API only (`LevelCard` `celebrate`, `Confetti.tsx`, `sfx.done`, the `bw-hop` keyframes in `ui.css`, the `index.ts` export), within its first hour; C merges that commit into its branch before touching the card or adding the hop to `sorter.css` and `letters.css`.
- `e2e/stuck.spec.ts`: owner A. A makes both its edits, including C's one-line locator at `:202` (`.lb-runpill`, named here), so the file is edited once. Playwright is not in the commit gate, and Stage 4 runs it after all three merges.
- Stage 4 merge order into `fix/usability-pass`: A, then C, then B.
- `canvas.json` is not edited: no board is added.

**Test agents (Stage 3).** One Opus agent at xhigh per batch writes and reviews the new tests listed in each item, in that batch's files only.

**Security.** Option A of item 12 changes no stored data, so no full security review is triggered by this brief. If the owner picks option B, its one-time move is a data change and gets the full review (Opus at xhigh, `/security-review` plus OWASP Top 10 for web) before the PR is marked ready.

---

## 14. Existing tests that change

The owner's approval covers exactly these edits. Line numbers are today's. Rows marked "(option A)" follow open question 1's recommended answer.

| # | File:line | Test | Asserts today | Why it changes | New assertion |
|---|---|---|---|---|---|
| 1 | `src/games/slide/puzzles.test.ts:21`, `:53-56` | "the solved line counts the moves" | `solvedLine(6)` is "Solved in 6 moves." and `solvedLine(1)` "Solved in 1 move." | Item 4: the line is the owner's cheer and no longer counts moves | Renamed "the solved line cheers, with no move count"; imports `SOLVED_LINE`; `expect(SOLVED_LINE).toBe('All the bricks are out!')` |
| 2 | `src/games/slide/puzzles.test.ts:94` | "has no em or en dashes and no old praise lines" | `solvedLine(6)` is in the checked list | `solvedLine` goes | `SOLVED_LINE` in its place; the checks stay |
| 3 | `src/games/slide/puzzles.test.ts:111-116` | "auto counts the clock from ages 5 to 6, and gives ages 3 to 4 the sand timer" | `clockFor(30, '5-6', 'auto')` is `{ kind: 'counted', seconds: 60, factor: 2 }` | Item 6 | Renamed "auto counts the clock from ages 7 to 8, and gives ages 3 to 6 the sand timer"; line 113: `{ kind: 'relaxed', seconds: 60, factor: 0 }`; lines 112, 114, 115 unchanged |
| 4 | `src/games/drop/timer.test.ts:22-27` | "counts down in auto mode: base time times the age factor" | the loop over `'5-6', '7-8', '9-10'` gives a countdown | Item 6: 5 to 6 is relaxed | Renamed "counts down in auto mode from ages 7 to 8: base time times the age factor"; the loop is over `'7-8', '9-10'` |
| 5 | `src/games/drop/puzzles.test.ts:43-50` | "gives each puzzle a clock of its goal rows x 15 s x the age factor, so Stage 12 allows 4 min at ages 5 to 6 and 3 min at 7 to 8" | line 45: `timerPlan(goal, 'auto', '5-6')` is `{ kind: 'countdown', seconds: 240 }` | Item 6 | Renamed "... so Stage 12 allows 4 min of sand at ages 3 to 6 and a 3 min clock at 7 to 8"; line 45: `{ kind: 'relaxed', seconds: 240 }`; lines 46 to 49 unchanged |
| 6 | `src/games/drop/puzzles.test.ts:194-197` | "says the solved and out-of-room lines" | `solvedLine(14)` is "Cleared with 14 bricks." | Item 4 | `expect(solvedLine(3)).toBe('You cleared 3 rows!')` and `expect(solvedLine(1)).toBe('You cleared 1 row!')`; the out-of-room line unchanged |
| 7 | `src/games/mixer/play.test.ts:366-372` | "reads only the Guess question until the right colour is tapped" | line 371: once solved, "What do red and yellow make? Red and yellow make orange, like a sunset." | Item 4: the speaker says the solved line | Line 371: "They make orange. Red and yellow make orange, like a sunset."; line 369 unchanged |
| 8 | `e2e/escape.spec.ts:57` | "a new child goes from Level 1 into Level 2" | the help line is `Solved in ${moves} moves.` | Item 4 | `toHaveText('All the bricks are out!')`; the comment on line 55 says "the help line cheers" |
| 9 | `e2e/escape-r2.spec.ts:180` | `ages ${band}: Level 1 by taps alone, and the level card counts the taps as moves` (3 to 4 and 9 to 10) | the help line is `Solved in N moves.` | Item 4 | `toHaveText('All the bricks are out!')` |
| 10 | `e2e/escape-r2.spec.ts:195` | "a puzzle of Level 1 by synthetic clicks alone, as VoiceOver and Switch Control send them" | the same | Item 4 | `toHaveText('All the bricks are out!')` |
| 11 | `e2e/drop.spec.ts:48` | "a child clears the four puzzles of Stage 1 and goes straight into Stage 2" | the help line contains `Cleared with ${plan.bricks} bricks.` | Item 4 | `toContainText('You cleared 3 rows!')`; the comment on line 46 says "the help line cheers the rows cleared" |
| 12 | `e2e/drop.spec.ts:168-174` | `Stage ${stage} at ages ${band} keeps its cell size on the phone and the tablet` | `TODAY['5-6']` is `{ 3: 36, 9: 28 }` (the countdown row) | Item 6: ages 5 to 6 now have the taller sand timer row, the 3 to 4 layout | `TODAY['5-6']` is `{ 3: 35, 9: 27 }`; the comment says "Ages 3 to 6 have the taller sand timer row; ages 7 and up have the countdown row." |
| 13 | `e2e/drop.spec.ts:190-195` | `ages ${band}: Stage ${stage} keeps its cell size, with the tiles in a row above the well` | `LANDSCAPE['5-6']` is `{ 3: 35, 9: 27 }` | Item 6, as row 12 | `LANDSCAPE['5-6']` is `{ 3: 34, 9: 26 }` |
| 14 | `e2e/drop.spec.ts:243-244` | `ages ${band}: Stage 3 cells grow by at least 3px` | `STAGE3_BEFORE['5-6']` is 23 | Item 6, as row 12 | `STAGE3_BEFORE['5-6']` is 22; the comment says "22px at ages 3 to 6 (the sand timer row is taller), 23px at 7 and up" |
| 15 | `e2e/stuck.spec.ts:220-235` | "Brick Drop: the first brick waits, and running out of room twice brings New puzzle" (ages 5 to 6) | the `.drop-timer__clock` label stays the same behind the intro and while the first brick waits | Item 6: at 5 to 6 there is no clock, only the sand timer | `const sand = page.locator('.drop-sand .bw-sand__fill'); const full = await sand.getAttribute('style');` and both checks become `await expect(sand).toHaveAttribute('style', full!)`; the comment says the sand is found by its class; every other line unchanged |
| 16 | `e2e/stuck.spec.ts:202` | "Letter Builder: 40 s with no right tap brings the offer, and hidden time does not count" | reads the first letter from `.lb-picture--label` | Item 11: the run's name moves to the pill | `page.locator('.lb-runpill')` (edited by batch A, the file's owner) |
| 17 | `src/screens/logic/screensRender.test.ts:226-230` | "answers what running out of time costs, as the star rules do (F5)" | the FAQ says "Ages 3 to 4 play with a sand timer that never costs a star." | Item 6 | "The game keeps going, and the level can get at most 2 stars. Ages 3 to 6 play with a sand timer that never costs a star." |
| 18 | `e2e/app.ts:438-448` | helper `lettersAnswer`, used by `solveLettersPuzzle` and many journeys | reads a train run from `.lb-picture--label` | Items 11 and 12: the name moves to the pill, and a Jumps run is not a range | Reads `.lb-runpill`; for a level whose def has `runs`, reads the run from `LEVELS[level].runs[(await savedRun(page, 'letters', level)).queue[0]]`, the level taken from the URL; spelling unchanged |
| 19 | `e2e/letters-practice.spec.ts:210` | "ages 3 to 4 on Level 1: a letter let go off the train goes back to the tray, and nothing counts" | drags a tile onto `.lb-picture--label` | Item 11: the card is `.lb-traincard` | `page.locator('.lb-traincard')` |
| 20 | `e2e/letters-practice.spec.ts:440` | "ages 3 to 4 on Level 1: the train lights only while the brick is over it, and a letter carried off goes back" | measures `.lb-picture--label` | Item 11 | `page.locator('.lb-traincard')` |
| 21 | `e2e/letters-practice.spec.ts:525` | `ages ${ageBand} on Level 1: a letter let go off the train ...` (3 to 4 and 5 to 6) | drags onto `.lb-picture--label` | Item 11 | `page.locator('.lb-traincard')` |
| 22 | `src/games/letters/letters.test.ts:77-85` (option A) | "has ~24 levels split exactly into chapters" | `LEVELS.length` is 24 | Item 12 adds two levels | Renamed "has ~26 levels split exactly into chapters"; `toBe(26)`; the chapter walk unchanged |
| 23 | `src/screens/logic/levels.edges.test.ts:67-69` (option A) | "ships 31 Brick Escape levels, 24 Letter Builder levels and the Brick Drop stages, with no empty chapter in the middle" | Letter Builder `levelCount` is 24 | Item 12 | Renamed with "26 Letter Builder levels"; `toBe(26)` |
| 24 | `e2e/letters.spec.ts:246-266` (option A) | "finishing the last level shows the finished card, then the finished state on later visits" | seeds `starsUpTo(23)`; Home says "Level 24"; `/game/letters/24`; four words; "24 levels, 72 of 72 stars." | The last level is Big jumps, Level 26, a train | `starsUpTo(25)`; "Level 26"; `/game/letters/26`; `buildAndGoOn(page, n)` (puzzles, not words); `` `26 levels, ${25 * 3 + 3} of 78 stars.` ``; the rest unchanged |
| 25 | `e2e/postmerge-letters.spec.ts:69-89` (option A) | "the game's last level shows its chapter's sticker on the finished-game card" | Level 24's card is "You finished every level!" with "New sticker: Pencil." | Level 24 is no longer the last level, and the last chapter has no sticker | Renamed "the last spelling level shows its chapter's sticker on its level card"; the heading assertion is "You finished Level 24"; the seed, the URL, the sticker line and the saved stickers unchanged |
| 26 | `e2e/letters-r2.spec.ts:212-217` (option A) | "the game's last level saves its chapter's sticker with any still due @phone-only" | after Level 24, "You finished every level!" | As row 25 | Renamed "Level 24, the end of Spell it, saves its chapter's sticker with any still due @phone-only"; the heading is "You finished Level 24"; the saved stickers unchanged |
| 27 | `e2e/fixes.spec.ts:338`, `:351` (option A) | "the finished state shows each game’s total stars, not the last level’s" | `letters: { stars: withLast3(24) }` and "49 of 72 stars" | Item 12 | `withLast3(26)` and "53 of 78 stars" |

**Count:** 27 rows: 26 test definitions (some generate one test per band or stage) and 1 shared helper. Rows 22 to 27 hold for option A only; option B replaces them with its addendum.

Tests checked and left unchanged on purpose: `levelParts.test.ts` (its `.bw-levelcard` block keeps both values, and the new reduced-motion rules go inside the last block); `parts.r2.test.ts` (the confetti mounts after render); `kit/screens.test.ts:285` (`is-solved` is added last and only once solved); `e2e/screens-r2.spec.ts` header height (the speaker joins the header row); `drop/timer.test.ts:16-20` and `:29-33`, `sandTimer.test.ts`, `stars.test.ts` (still true); `drop/puzzles.r2.test.ts:115` (still `[solvedLine(12)]`, the twelve now meaning rows); every Escape and Drop journey at ages 7 to 8.

---

## 15. Canvas changes, all items

| Board | Item | Batch | Change |
|---|---|---|---|
| `Sorter` | 1, 3, 4 | C | outline holes; confetti at `levelDone` and `motion`; the hop |
| `SorterDoneTablet` | 3 | C | passes `motion` |
| `Hub`, `HubTablet` | 2 | B | the speaker; levers `read`, `voice` |
| `Escape` | 3, 4, 5, 9, 10 | A | confetti and `motion`; "All the bricks are out!" and Best hidden at `solved`; the hop; the stuck clock paused and neutral with Best hidden; the tablet cell rule; names from `labels.ts`, `role="img"` on doors and stones |
| `EscapeTablet`, `EscapeDoneTablet` | 3, 9 | A | follow by import; `EscapeDoneTablet` passes `motion` |
| `Drop`, `DropDoneTablet` | 3, 4, 5 | A | confetti and `motion`; "You cleared 3 rows!"; the hop; the stuck sheet's neutral timer row |
| `Mixer`, `Numbers`, `Pattern`, `Math`, `Builder` and their `*DoneTablet` | 3, 4 | A | confetti and `motion`; the hop; Mixer's speaker text once solved |
| `Letters`, `LettersDoneTablet` | 3, 4, 11, 12 | C | confetti; the hop; the spoken solved line; dark ink on yellow, teal and white card bricks; the Jumps solved line; option A level numbers 25 and 26 and the 26-level totals |
| `LettersJumps`, `LettersBigJumps` | 12 | C | option A: Levels 25 and 26 |
| `Levels` (`game=letters`) | 12 | C | option A: the fifth chapter |
| `Grownups`, `Main`, `Signup` | 6 | A | the sand timer up to age 6 |
| `Break` | 7 | B | Switch player opens the check; lever `for` |
| `Help` | 6, 8 | B | the FAQ line; the email; no reply time |

---

## 16. Open questions for the owner (recommended answer first)

1. **Where do Jumps and Big jumps go?** (item 12)
   - **A (recommended): after the last level, as Levels 25 and 26,** in a fifth chapter "Letter jumps". No saved progress moves and every star stays on its level; 6 test edits. The board's numbers become 25 and 26, and children meet the jumps after the spelling levels.
   - B: the board's place, Levels 5 and 6. "a to m" and "n to z" move to 7 and 8 and every later level up two, which needs a one-time move of each child's saved Letter Builder progress, integration tests, a full security review and about 25 more test edits, in an addendum you approve before batch C builds the placement. Item 11 and the levels' content are the same either way.
2. **Should the jumps be held back by age?** (item 12)
   - **No age rule (recommended):** every band meets them in their place. Letter Builder has no start level (decision 10), and holding a level back would be a new rule in the current-level rule, the unlock rule, the store's next level, the stickers and the totals.
   - Children aged 7 to 10 who have never played Letter Builder start at Level 25, then 26, then Level 1 (decision 10's start rule, as some kit games already do); this changes three start-level tests.
   - Ages 3 to 6 pass over both levels (the new rule above).
3. **A sticker for the fifth chapter?** (item 12, option A)
   - **Not in this batch (recommended):** the book stays at 40 and the chapter gives no sticker. A fifth Letter Builder sticker needs its own 5x5 art and your review.
   - Add one now, with art drawn by batch C for your review; the sticker totals and the tests that count them change.
4. **Shape Sorter colour levels: a cue besides colour?** (item 1)
   - **Keep decision 3 of the six-games brief (recommended):** colour is the puzzle on those levels; CVD-safe pairs, the full hue in the rim, names in VoiceOver, the spoken name and the wrong line.
   - Add the colour's name in small type under each hole on colour levels (helps readers only; the holes panel grows).
   - Marks on pieces and holes (reverses that decision, and shape-like marks would confuse a shape task).
5. **Support's "Include your family account email" while accounts are off?** (item 8)
   - **Show it only when accounts are active (recommended):** otherwise the line ends "Include the device you use." (`ACCOUNTS_ACTIVE`, as the FAQ already does).
   - Keep the sentence as it is.
6. **Support reply time.** You gave none, so the line stays hidden. Give a time when you have one and it shows.
7. **The other seven games' solved lines** (item 4).
   - **Keep them as they are (recommended):** they already name what the child made; the six-games brief removed their exclamation versions on purpose (8.9); the hop gives every game the cheer.
   - Add one exclamation to each ("You made green!"); this reverses six-games 8.9 and changes about 60 more test lines.
8. **Big jumps run AEIQW** puts I and Q, both red in the app's colours, side by side (the board's colours differ). **Keep the board's run (recommended)**, or use AEIPW (steps 4, 4, 7, 7).

---

## 17. Done for the whole change

- Every item's own done line holds, on phone 390x844 and tablet 834x1194, in the app and on its boards.
- No new colour, font, radius or gradient beyond those named here; one local variable (`--lb-strip-ink`); no emoji; no em or en dashes anywhere in the copy.
- The edits in section 14 are the only changes to existing tests; every new test in items 1 to 12 exists in the files named and passes.
- `npm test`, `npm run typecheck`, `npm run build` and the full `npm run test:e2e` (silent) pass after the Stage 4 merge, with the real counts reported. The commit gate is never bypassed.
- Real device checks are still owed and listed for the owner: iPad Safari for the confetti, the hop and the board size; iPhone Safari for the Home read-out; real VoiceOver for Home and the train card; real sound output for the chime.

---

## 18. Owner answers (2026-12-03)

The owner approved this brief, including exactly the 27 existing test edits in section 14, and answered section 16:

1. Jumps and Big jumps go after the last level: Levels 25 and 26 in a fifth chapter, "Letter jumps" (option A). No saved data moves. Rows 22 to 27 of section 14 apply.
2. No age limit on those levels: every band meets them in order.
3. No sticker for the fifth chapter for now. The sticker book stays at 40.
4. Shape Sorter colour levels: keep colour-blind-safe colour pairs plus the spoken and labelled colour names. No marks, no printed colour word.
5. Support: hide "Include your family account email" while accounts are off; show it once they are on.
6. Support reply time stays hidden until the owner gives one.
7. The other seven games keep their solved lines. Only Brick Escape and Brick Drop get the new cheering lines.
8. Big jumps run AEIQW becomes AEIPW in the app and on the Letters board.
