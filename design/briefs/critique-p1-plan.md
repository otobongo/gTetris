# Brickwise: plan for the P1 critique fixes

Date: 2026-12-02. Branch: `fix/usability-pass`. Status: waiting for the owner to read and approve this plan. Nothing has been built yet.

## Where this comes from

On 2026-12-02 an impeccable critique reviewed 28 unique canvas boards and scored them 26 of 40. It found 8 P1 issues. One of them (Brick Escape spoken names) turned out to affect the canvas board only, since the app already names each brick's position and door. The owner then made 8 decisions, saved in `brickwise-usability-wip/critique-2026-12-02/decisions-p1.md`.

## What gets built

| # | Change | App or board | Owner decision |
|---|---|---|---|
| 1 | Shape Sorter: an empty hole becomes a dark recess with a coloured outline of the shape. It fills with solid colour only when the piece lands. | Both | Dark hole, colour rim |
| 2 | Home: one speaker by the greeting says "Pick a game", then reads each game name in turn and lights up each card as it is read. | Both | Header speaker |
| 3 | Level done and game done cards, every game: confetti and a "completed" sound when the card opens. There is no speaker. With reduced motion on, no confetti flies (it fades instead). | Both | Confetti and sound instead of voice |
| 4 | Solved moment: a warm solved line, for example "All the bricks are out!". Best is hidden on the solved screen, and the bricks give a short bounce (a fade under reduced motion). | Both | Cheer and hide Best |
| 5 | Stuck moment: while the New puzzle offer shows, the clock pauses and turns neutral, and Best hides. Moves stays. | Both | Pause clock, hide Best |
| 6 | Clock by age: ages 3 to 6 get the sand timer that never costs a star. Ages 7 to 10 keep the counting clock (Brick Escape and Brick Drop). | Both | From age 7 |
| 7 | Break screen: Switch player asks for the grown-up check (sum or PIN) first. It stays open everywhere else. | Both | Check after the limit |
| 8 | Support: the email is support@centrapps.com, so "Hold to email support" opens the mail app. | Both | Use support@centrapps.com |
| 9 | Brick Escape on iPad: the board is sized from the free space, so an 8x8 cell grows from about 53 to about 80 px. The phone stays as it is. | Both | Found in the critique, no decision needed |
| 10 | Brick Escape board: brick and door names copy the app's `labels.ts`. | Board only | Canvas drift |
| 11 | Letter Builder train levels: "A to D" moves to a small pill under the title, and the big card shows the next letter. On practice (ages 3 to 4) the letter shows as a brick under "Next"; from age 5 the card shows "A B ?" and reveals the letter after a slip or a hint. | App (board done in 2365698) | Owner comment on the canvas, 2026-12-02 |
| 12 | Letter Builder: two new train levels after "A to Z", for ages 7 to 10. "Jumps" has 4 letters with small uneven gaps; "Big jumps" has 5 letters spread over the alphabet. A hint shows a thin A to Z strip. To decide in the brief: this moves "a to m" and "n to z" from Levels 5 and 6 to 7 and 8, which changes the level count and the stickers. | App (board done in 2365698) | Owner comment on the canvas, 2026-12-02 |

## How it runs

### Stage 1: the brief (1 Opus agent, high effort, about 15 minutes)

One design brief covers all ten changes. It makes the design decisions once, so the builders don't each re-decide them:

- what the confetti looks like (brick-shaped pieces in the game colours), how long it lasts and what it does under reduced motion;
- which existing sound plays as "completed" (`src/shared/sound.ts` has `win`, `good` and `line`), or a new one if none fits;
- the solved line for each of the 9 games, in the app's voice, with no em dashes;
- the order and timing Home reads the games in, and how a card lights up;
- the dark hole: colour, outline weight and contrast (at least 3:1 against the panel);
- the size rule for the iPad Brick Escape board;
- the sand timer rule for ages 3 to 6 in both timed games.

It also lists every existing test that has to change and why, for example tests that expect the 5 to 6 counting clock, "Solved in N moves" or Best always showing. **Approving the brief approves those test edits and nothing else.** No other test may be loosened, skipped or deleted.

Guide pack the brief agent loads: the `unslop` cards for layout, colour, interaction, copy and code (web app, so no `nativefit`).

**You approve the brief before anything is built.**

### Stage 2: build (3 agents, each in its own worktree, about 45 to 60 minutes)

The batches touch separate files so they can run at the same time:

| Batch | Model | Changes | Main files |
|---|---|---|---|
| A, game moments | Opus, high | 3, 4, 5, 6, 9, 10 | `src/shared/ui/LevelCard.tsx`, `src/shared/sound.ts`, `src/games/kit/*` (PlayScreen, Finished, levelRun), `src/games/slide/*` (SlideGame, puzzles), `src/games/drop/*` (timer, DropApp), `src/games/letters/LettersApp.tsx`, the matching game boards |
| B, app screens | Sonnet, high | 2, 7, 8 | `src/screens/Home.tsx`, `src/screens/Break.tsx`, `src/screens/Help.tsx`, `src/shared/speech.ts` (only to call `say`), boards Hub, Break, Help |
| C, Shape Sorter and Letter Builder | Opus, high | 1, 11, 12 | `src/games/sorter/sorter.css`, `src/games/sorter/Play.tsx`, board Sorter; `src/games/letters/*` except `LettersApp.tsx`'s level card part, which batch A owns (A changes the card first, then C) |

Each builder commits and pushes its own branch after every item or two, so nothing is lost if a run stops.

### Stage 3: tests (Opus agents at xhigh effort, one per batch)

These agents write and review the tests for each batch: the normal case, edge cases (no sibling on Break, Voice off on Home, reduced motion on the cards, age band boundaries at 6 and 7) and error paths. Every bug they find starts with a failing test.

### Stage 4: merge and check

- Merge the three branches into `fix/usability-pass`.
- Run all unit tests, the typecheck and the full Playwright suite (silent), and report the real numbers.
- Publish the changed boards to the canvas and show you every change.
- Ask whether you want a design check. It isn't run automatically.

## Size and limits

- About 7 agents in all. Weekly usage was at 8% on 2026-12-02.
- Rough time: 15 minutes for the brief, then about 1.5 to 2 hours for build, tests and merge.

## Risks and open points

- **Confetti and sound need care for young children.** The brief keeps the sound short and soft and respects the Sounds setting. Confetti never covers the buttons on the card.
- **The sand timer change affects stars.** Ages 5 to 6 stop losing a star when time runs out. Stars they already earned stay as they are.
- **Real device checks.** Everything is tested in Chromium. iPad Safari, real VoiceOver and real sound output still have to be tried on a device.
- **Not in this plan:** the P2 and P3 findings from the critique, and the three small remaining board differences (the grown-up check before Sign in and Sign up, the Sign up age bands, and "Reset every child's progress" showing with one child).
