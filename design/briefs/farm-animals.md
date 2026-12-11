# Brief: Brick Farm, the farm animals game (design and build)

Status: **draft, waiting for the owner's approval. Nothing is built until it is approved.** Date 2026-12-11, branch `fix/usability-pass` at `5890e44`.
Surface: the web app (`src/`, React 19, Vite, TypeScript, Vitest, Playwright) and its design canvas (`design/canvas/*.dc.html`), phone 390x844 (and 375x667), tablet 834x1194 (inner frame 596x853 at zoom 1.4). Children 3 to 10, mostly iPad and iPhone in Safari. Progress is saved on the device in local storage. No server.

Sources: the owner's decisions `brickwise-usability-wip/farm-animals-2026-12-11/decisions.md` (1 to 7); the sounds and their licences in `farm-animals-2026-12-11/sounds-raw/` (`SOURCES.md` and 12 raw files); the voice sample script `scratchpad/voice-sample/sample.mjs` and the owner's Aoede sample (`age-split-2026-12-11/voice-Aoede.wav`); the earlier decisions `brickwise-usability-wip/decisions.md` (1 to 41), `critique-2026-12-02/decisions-p1.md` (1 to 8) and `age-split-2026-12-11/decisions.md` (1 to 7), none undone here except where section 0 says so; the house briefs `six-games.md`, `four-puzzle-levels.md`, `critique-p1.md`, `age-split.md`; the code on this branch.

**How this brief was checked.** The art in section 4 was drawn and rendered with the app's own brick CSS and looked at, at both sizes the game uses. The sound recipe in section 3.3 was run on the 12 raw files with ffmpeg 9.0.2, and its measured results are in the table. The existing-test edits in section 9.1 were applied to a scratch copy of the repo with the registry, access, run, sticker and copy changes of this brief: with them, `npx tsc --noEmit` passes, all 4153 unit tests pass, and the affected journey files pass in Playwright at phone and tablet size. Nothing in the repo was changed, and no API was called.

**Guide pack.** Batch C (screens and art) and batch D (boards) load `impeccable` once, before starting: run `/Users/anita/.claude/skills/impeccable/scripts/impeccable context --target <the folder you edit>` from the repo, then read only `reference/craft-floor.md`. The context step reports no PRODUCT.md and an incumbent visual system: `src/styles/tokens.css`, the boards and this brief are the authority. Do not run init. Batches A (audio) and B (logic and data), the test agents and the security agent load nothing. No nativefit (web app). The brick world stays as it is: purple ground, studded bricks, Baloo 2, the existing tokens. No new colour token, font, radius or gradient (section 4.1 explains the two existing dark tones the art uses as faces). No emoji. No em or en dashes in copy, code comments, boards or clip texts. No design review afterwards unless the owner asks.

**What approving this brief approves:** the design and values in sections 1 to 8, the scripts and the API use in section 3 (about 1,250 characters of speech, a few cents at the owner's 2026-11-16 price estimate), and exactly the existing-test edits in section 9.1. No other existing test may be changed, skipped or loosened. Section 11 holds the open questions; the build follows each recommended answer unless the owner answers otherwise. Items marked **(R)** go beyond the owner's words and are recommendations for the owner to approve.

---

## 0. Rules this brief changes, and rules it keeps

| Earlier rule | Where | Change | Why |
|---|---|---|---|
| "Nothing is read aloud unless the child taps a speaker"; "speech only after a tap"; "nothing plays by itself" | four-puzzle 3.2, 7.1 and 10; six-games 9.1 | In Brick Farm only, a puzzle's spoken or sound prompt plays 300 ms after the puzzle appears. Every puzzle appears right after the child's own tap (the Home card, Play Level, Next puzzle, New puzzle), so it still follows a tap. Nothing plays on the level card or at a level's end. | The prompt is the puzzle. A child who cannot read cannot start a listening puzzle without hearing it (open question 2). |
| "All sounds are synthesized with WebAudio, so the app ships no audio files" | `src/shared/sound.ts:3` | Brick Farm ships recorded clips: 12 animal sounds and the Aoede voice clips (section 3). The other sounds stay synthesized. | Owner decisions 3, 4, 7 |
| Speech uses the device voice (`say()`) | `src/shared/speech.ts` | Every spoken line in Brick Farm is a recorded Aoede clip, the stuck offer line included. The device voice is not used in this game. Other games are unchanged. | One voice in the game; owner decision 7 |
| "Hide the speaker when Voice is off" | decision 20 | In Brick Farm the speaker shows when Voice or Sounds is on, because it also replays the animal's sound (section 6.3). | Decision 20's reason (a tap would play nothing) still holds: with both off there is no speaker. |
| "Extra play" exists at ages 9 to 10 only | age-split 1.2, 4.1 | Brick Farm is Extra play at 7 to 8 and 9 to 10. Home at 7 to 8 shows an "Extra play" heading with one card. | Owner decision 6 |
| Ages 3 to 4 start with four games; Home lists them easiest first | age-split 1.2, 4.1 | Five start games. Brick Farm is rank 1, so it is the first card at 3 to 4 (open question 6). | Owner decision 6; it is the easiest game |
| Six kit games (`SLIP_GAMES`) | `src/games/run.ts:12` | Seven: Brick Farm is a kit game that counts slips. | It uses the kit's level, star and stuck rules |
| The sticker book holds 40 (27 at the start of ages 3 to 4) | age-split 6.2 | 45 (32 at the start of ages 3 to 4): five Brick Farm stickers, one per chapter (open question 7). | Every new game's chapter gives a sticker (six-games 3.4) |
| Settings toggles: "Taps and brick sounds", "Reads letters and words aloud" | `Settings.tsx:86-87` | "Taps, bricks and animal sounds", "Reads letters, words and animal names aloud" | The switches now control the farm clips too |

Kept as they are: decisions 1 to 41, P1 decisions 1 to 8 and the age-split answers 1 to 8. In particular: the four-puzzle level rules (6 puzzles a level, 4 solved finish it, the stuck offer swaps for free, Break at a puzzle boundary, children never see a level grid); the stars by slips (3 stars at 1 slip or none, 2 at 4 or fewer); decision 8 (the offer's one chime and 2 s ring at ages 3 to 4); decision 24's pattern (a free target ring at ages 3 to 6, here after a second wrong tap, section 2.8); P1 decision 3 (the level card's confetti and `sfx.done`, no speech on the card); the small solve burst on every solved puzzle (owner, 2026-12-11); the hop; Today's discovery per band (Shape Sorter at 3 to 4); unlock points from saved stars only; no new storage key and no schema change.

---

## 1. Name and subtitle

| Where | Copy |
|---|---|
| Home card title (registry `title`) | **Brick Farm** |
| Home card sub (registry `sub`) | **Hear the animals, then find them** |
| Game id, route, CSS prefix, set | `farm`, `#/game/farm`, `farm-`, `farm:1` |
| Top bar in play | "Level {n}" (kit) |

Why: two words, like Brick Escape, Brick Drop and Brick Calculator; it says what is on the card (a farm made of bricks); Home's speaker reads "Brick Farm." to a child who cannot read. The sub names both halves of the play, hearing and finding, in 32 characters, the length of Color Mixer's. Alternatives are in open question 1.

**Home art** (registry `art`, the 56x44 box, pieces drawn in this order): a yellow brick duck.

| Piece | Kind | Colour | x, y, w, h | Extra |
|---|---|---|---|---|
| Tail | triangle | yellow | 0, 12, 10, 12 | |
| Body | brick | yellow | 2, 20, 40, 16 | stud 8 |
| Head | brick | yellow | 28, 6, 16, 16 | stud 8 |
| Bill | brick | orange | 44, 12, 12, 7 | no stud |
| Eye | disc | black | 36, 10, 4, 4 | |
| Feet | tile | orange | 12, 38, 8, 5 and 28, 38, 8, 5 | radius 2 |

It was rendered at 56x44 and at the level card's 1.25 scale and reads as a duck at both. No other game's art uses a bird.

---

## 2. The play loop

### 2.1 The owner's words, and what this brief adds

The owner: "Children will see an animal and touch the name and the sound or name of the animal will play out."

- **Meet** is exactly that: one big brick animal with its name under it. A tap on the animal or its name plays the name, then the animal's sound. Nothing can go wrong. Meet levels open each set (Levels 1, 4, 7).
- **Read** is the same words for children who read: the animal shows, the child touches its name among three or four names, and the name and sound play (Levels 11, 12).
- **(R) Find** (hear the name, tap the animal), **(R) Listen** (hear the sound, tap the animal) and **(R) the baby chapter** (match a baby to its mother, find a baby by name) turn the meeting into puzzles with a right answer, so the level system, stars, stickers and unlock points work, and a child who has met the animals uses what they learned. The four-puzzle rules need a right answer to solve and slip (six-games decision 1: every screen is a puzzle).

### 2.2 The six forms

| Form | On screen | The child | Right when | Choices |
|---|---|---|---|---|
| Meet | one big animal card with its name | taps the card (animal or name) | always: the puzzle is solved after the name and sound play | 1 |
| Find **(R)** | 2 to 4 animal cards, names hidden | hears "Find the cow.", taps the cow | the tapped card is the target | 2, 3 or 4 |
| Listen **(R)** | 2 to 4 animal cards, names hidden | hears "Who makes this sound?" and a moo, taps the cow | the tapped card is the target | 2, 3 or 4 |
| Read | one animal card, no name; 3 or 4 name tiles below | taps the animal's name | the tapped word is the animal's name | 3 or 4 words |
| Mother **(R)** | a baby card with its name, and 3 adult cards | hears "Who is the lamb’s mother?", taps the sheep | the tapped card is the baby's mother | 3 |
| Baby **(R)** | 4 baby cards, names hidden | hears "Find the lamb.", taps the lamb | the tapped card is the target | 4 |

### 2.3 Levels and chapters: 14 levels x 6 puzzles, 5 chapters

| Level | Chapter (picker title · note) | Form | Targets | Distractors from | Choices |
|---|---|---|---|---|---|
| 1 | 1. Cow, pig, sheep and duck · meet them, then find them | Meet | cow, pig, sheep, duck | | 1 |
| 2 | | Find | set 1 | set 1 | 2 |
| 3 | | Listen | set 1 | set 1 | 2 |
| 4 | 2. Horse, hen, dog and cat · three to pick from | Meet | horse, hen, dog, cat | | 1 |
| 5 | | Find | set 2 | sets 1 and 2 | 3 |
| 6 | | Listen | set 2 | sets 1 and 2 | 3 |
| 7 | 3. Goat, donkey, rooster and turkey · four to pick from | Meet | goat, donkey, rooster, turkey | | 1 |
| 8 | | Find | set 3 | sets 1 to 3 | 4 |
| 9 | | Listen | set 3 | sets 1 to 3 | 4 |
| 10 | 4. All twelve · sounds alike, then read the names | Listen | all 12 | all 12, always with the target's look-alike | 4 |
| 11 | | Read | all 12 | all 12, first letters different from the target's | 3 words |
| 12 | | Read | all 12 | all 12, with a same-first-letter word when one exists, else the look-alike | 4 words |
| 13 | 5. Baby animals · find each baby and its mother **(R)** | Mother | calf, piglet, lamb, chick, foal, kid | the mother plus 2 other adults, one the mother's look-alike (chick: duck) | 3 |
| 14 | | Baby | the 6 babies | the other babies | 4 |

- **Sets** (owner decision 2): set 1 cow, pig, sheep, duck; set 2 horse, hen, dog, cat; set 3 goat, donkey, rooster, turkey. Babies: calf (cow), piglet (pig), lamb (sheep), chick (hen), foal (horse), kid (goat).
- **Look-alikes** (one table, `LOOK_ALIKE` in `animals.ts`): sheep and goat, horse and donkey, hen and rooster, duck and turkey, cow and pig, dog and cat, each both ways. Same first letters: cow and cat; dog, duck and donkey; hen and horse.
- **Why this order.** Each set is met, then found by name, then found by sound: the sound is harder than the word. Choices grow by set (2, 3, 4). Chapter 4 mixes all twelve with look-alike sounds, then reading. The baby chapter is last, so leaving it out (or adding it later) moves no saved level (the Letter Builder lesson, critique-p1 item 12).
- **Without the baby chapter** (open question 4): 12 levels, 4 chapters, 4 stickers; every number that depends on it is given in section 5.4.

### 2.4 Puzzle content (`src/games/farm/puzzles.ts`)

`makePuzzles(level, seed)` builds a level's 6 puzzles from the table above and the run's seed (`seed: 'run'`, set `farm:1`), so a resumed level shows the same puzzles and a replay brings a new order.

- **Meet levels:** puzzles 1 to 4 are the set's animals in the table's order (cow first); puzzles 5 and 6 repeat the first two. The seed changes nothing. The stuck offer never shows on Meet (2.8), so puzzles 5 and 6 are never reached in play; they exist because every level holds 6.
- **Other levels, targets:** with a pool of 4 animals, every animal is the target at least once and two of them (picked by the seed) twice; with 12, six different targets; with 6 babies, each once. No two neighbours in the starting queue share a target, first and last included (Mixer's twin rule).
- **Distractors:** all different from the target and from each other, from the column above; at least one from the current set on Levels 5, 6, 8 and 9, so new animals meet each other.
- **Position:** the right answer appears in every position at least once in a level with 2 or 3 choices, and in at least 3 of the 4 positions with 4.
- **Read words** are the animals' names in lower case ("cow"), the same as the name labels.
- **Difficulty** grows by form (meet, then the word, then the sound, then reading, then babies) and by choice count. A level's 6 puzzles share form and choice count.
- **Age bands:** the same puzzles for every band. The band sets the start level (2.10) and the stuck limits.
- Raise `FARM_SET_VERSION` when a puzzle rule changes, so stored runs restart at puzzle 1 (four-puzzle 6.2).

### 2.5 Choices by age

Choices belong to the level, as in every kit game; the band sets where a child starts.

| Band | Starts at | Choices met in order |
|---|---|---|
| 3 to 4 | Level 1 | 1 (Meet), 2 (Levels 2 and 3), 3 (Levels 5 and 6), 4 (Levels 8 to 10), 3 and 4 words (11, 12), 3 and 4 (13, 14) |
| 5 to 6 | Level 1 | the same |
| 7 to 8 (Extra play) | Level 7 | 1, 4, 4, then chapters 4 and 5 |
| 9 to 10 (Extra play) | Level 7 | the same; ages 9 to 10 also open the first level of every chapter (decision 7) |

A child of 3 or 4 meets 2 choices first, and 3 only after meeting four more animals. Level 7 for ages 7 to 10 follows the owner's "Set 3 (older ages)".

### 2.6 What counts as solved: the reveal

A right tap (or any tap on Meet) starts **the reveal**; the puzzle is solved when the reveal ends.

1. At once: the card shows its right state (the kit's ring and lift, `ChoiceRow` "right"), its name label appears, every other card locks.
2. The name clip plays (the label turns `--bw-accent` while it plays), then **250 ms**, then the animal's sound (the art does one talk pulse, 4.3). Mother: the mother's name, then her sound. Baby: the baby's name, then the mother's sound.
3. When the reveal's time is up, the game calls `run.solve()`: the kit records the result, plays `sfx.win`, fires the small burst from the card, the card hops, the help line shows the solved line, and Next puzzle takes the controls slot.

The reveal's time comes from the clip lengths in the manifest (3.7), not from audio events: the played steps' lengths plus their gaps plus 300 ms, at least 600 ms and at most 4500 ms. With Sounds and Voice both off it is 600 ms, so the right card's ring and name show before Next. A timer makes the solve certain on every device and testable with fake timers.

After the solve, a tap on the Meet card, or on the right card in the other forms, plays the reveal again; it changes nothing. The speaker plays the solved line (3.2).

### 2.7 What a slip does (gentle, never shaming)

A slip is a tap on a wrong card or word. It always counts toward the stuck offer; for stars, the same wrong card again on the same puzzle is no new slip (the kit's key is the tapped id).

1. The kit plays `sfx.wrong` (two soft falling notes) and the card dims and tilts back for 500 ms (`ChoiceRow` "wrong").
2. 350 ms after the tap, the voice says the tapped animal's name ("Pig."): the child learns what they touched. The help line shows "That is the pig." (Read: "That word is cat.").
3. 250 ms after the name, the puzzle's prompt plays again, and the help line returns to the prompt.

No red text (the line stays in `--bw-text`), no "wrong", no "try again", no lost progress. If the slip is the one that brings the stuck offer, the farm plays only the tapped name, 800 ms after the tap (after the kit's offer chime at ages 3 to 4), and no prompt: the help line shows the offer line.

### 2.8 The hint and the stuck offer

- **No Hint button**, as in Mixer, Sorter and Pattern: the screen keeps one kind of control for a child of 3.
- **The target ring (free, no star cap), ages 3 to 6:** after the second wrong tap on a puzzle (any card, the same one included), the right card gets the yellow ring (`--bw-ring`), static, until the puzzle is solved or swapped. Decision 24's pattern for Shape Sorter. Ages 7 to 10: no ring.
- **The stuck offer** (the kit's "This one is tricky. Want a different puzzle?" and New puzzle), from `STUCK.farm` (2.9). The speaker reads the recorded offer clip while it shows.
- **Meet** holds the time signal for the whole puzzle (`run.hold(true)`) and has no slips, so the offer never shows there.
- **Every form** holds the time signal while a clip sequence plays or a reveal is pending: listening time is not stuck time.

### 2.9 Stars and stuck limits

- Stars: the kit's slip rule (`slipLevelStars('farm')`, `LEVEL_STAR_RULES.farm = { three: 1, two: 4 }`). Random tapping on 2 choices averages 2 slips a level (2 stars), on 3 choices 4 (2 stars), on 4 choices 6 (1 star). Meet levels always give 3 stars.
- `STUCK.farm`, Pattern Train's row (one tap a try): 3 to 4 `{ count: 3, seconds: 30 }`, 5 to 6 `{ 3, 40 }`, 7 to 8 `{ 4, 50 }`, 9 to 10 `{ 4, 60 }`.
- No clock, no sand timer.

### 2.10 Start levels and the band

`meta.bandStart = { '7-8': 6, '9-10': 6 }` (Level 7). Ages 3 to 6 start at Level 1 (decision 10). The band changes nothing else in the puzzles.

---

## 3. Audio

### 3.1 The clip list

All files live in `src/games/farm/audio/`. Voice clips are `voice-<id>.m4a`; sounds are `sound-<animal>.m4a`. Every text below is exact, curly apostrophes included.

| Id pattern | Text | Count | Used for |
|---|---|---|---|
| `name-<animal>` | "Cow." "Pig." "Sheep." "Duck." "Horse." "Hen." "Dog." "Cat." "Goat." "Donkey." "Rooster." "Turkey." | 12 | Meet taps, the reveal, slips, Read's wrong words |
| `find-<animal>` | "Find the cow." (and so on) | 12 | Find prompts |
| `says-<animal>` | "The cow says moo." "The pig says oink." "The sheep says baa." "The duck says quack." "The horse says neigh." "The hen says cluck." "The dog says woof." "The cat says meow." "The goat says maa." "The donkey says hee-haw." "The rooster says cock-a-doodle-doo." "The turkey says gobble gobble." | 12 | The speaker on the solved moment |
| `who-<animal>` | "Who says moo?" (and so on, with the same sound words) | 12 | Listen prompts when Sounds is off |
| `line-meet` | "Tap the animal to hear it." | 1 | Meet's speaker |
| `line-listen` | "Who makes this sound?" | 1 | Listen prompts |
| `line-read` | "Tap this animal’s name." | 1 | Read prompts |
| `line-offer` | "This one is tricky. Want a different puzzle?" | 1 | The speaker while the stuck offer shows |
| `name-<baby>` | "Calf." "Piglet." "Lamb." "Chick." "Foal." "Kid." | 6 | Chapter 5 |
| `find-<baby>` | "Find the calf." (and so on) | 6 | Baby prompts |
| `ask-<baby>` | "Who is the calf’s mother?" (and so on) | 6 | Mother prompts |
| `mother-<baby>` | "The cow is the calf’s mother." "The pig is the piglet’s mother." "The sheep is the lamb’s mother." "The hen is the chick’s mother." "The horse is the foal’s mother." "The goat is the kid’s mother." | 6 | The solved line of chapter 5 |
| `sound-<animal>` | the 12 animal sounds (3.3) | 12 | Meet, Listen, the reveal, the solved speaker |

**Totals:** 76 voice clips (52 without chapter 5), 1,251 characters (800 without), and 12 sounds: 88 files. The voice texts live in one list in code (`VOICE_LINES` in `src/games/farm/lines.ts`), built from the same functions as the on-screen copy, so the recorded words and the shown words cannot drift apart (a test checks it, 9.2).

### 3.2 Order and timing, per event

`N` = the name clip, `S` = the animal's sound, gaps in ms. "Voice" steps play only with Voice on, "sound" steps only with Sounds on; a step that is off is left out with its gap.

| Event | Voice and Sounds on | Voice on, Sounds off | Voice off, Sounds on | Both off |
|---|---|---|---|---|
| Meet tap (reveal) | N, 250, S | N | S | nothing; solved after 600 ms |
| Meet speaker | `line-meet` | `line-meet` | S | no speaker |
| Find prompt | `find-<a>` | `find-<a>` | S (the sound stands in for the word) | text only, no speaker |
| Listen prompt | `line-listen`, 300, S | `who-<a>` | S | text "Who says moo?", no speaker |
| Read prompt | `line-read` | `line-read` | nothing; no speaker | text only |
| Mother prompt | `ask-<baby>` | `ask-<baby>` | nothing; no speaker | text only |
| Baby prompt | `find-<baby>` | `find-<baby>` | nothing; no speaker | text only |
| Right tap (reveal) | N, 250, S (Mother: the mother's N and S; Baby: the baby's N, then the mother's S) | N | S | 600 ms, nothing |
| Wrong tap | `sfx.wrong`, 350 from the tap: N of the tapped card, 250, the prompt again | the same without S | `sfx.wrong`, then the prompt again 600 ms after the tap | `sfx.wrong` only |
| Speaker on the solved moment | `says-<a>`, 250, S (chapter 5: `mother-<baby>`, 250, the mother's S) | `says-<a>` | S | no speaker |
| Speaker while the offer shows | `line-offer` | `line-offer` | the prompt | no speaker |

- **The prompt plays 300 ms after the puzzle appears** (section 0), once. Until that first prompt ends (or 2500 ms at most), taps on the choice cards are ignored: no slip, no sound. With no prompt audio there is no wait.
- **One channel.** A new sequence stops the one playing. The speaker, a new puzzle, leaving the screen and the page going hidden stop it too.
- **Why 250 ms between name and sound:** long enough to hear two events ("Cow." then a moo), short enough to feel like one; each voice clip also ends with 80 ms of its own tail. Why 300 ms before a sound in a Listen prompt: the question is a sentence, so a slightly longer pause frames the sound.

### 3.3 The animal sounds: trims, processing and measured results

Every sound: the segment below (copied several times with silence between where shown), then a 60 Hz high-pass, a 15 ms fade in and a fade out of 120 ms (a third of the segment when shorter), each copy faded on its own. Then a gain to **-18 LUFS** integrated (a clip too short for the gate uses its loudest 400 ms), a limiter at **-3 dBFS**, and AAC-LC mono 44.1 kHz 64 kbps in `.m4a`. The trims were chosen from loudness envelopes of the raw files; the owner confirms them by ear in the review reel (3.6), and a trim is changed only in `scripts/farm-sounds.json`.

| Animal | Raw file | Start (s) | Length (s) | Copies, gap | Why | Measured: length, loudness, peak, size |
|---|---|---|---|---|---|---|
| Cow | cow.m4a | 0.00 | 1.42 | 1 | one long moo, very quiet source (-41.8 LUFS, +23.8 dB) | 1.42 s, -17.9 LUFS, -6.3 dBFS, 12.8 KB |
| Pig | pig.wav | 0.00 | 0.74 | 2, 0.15 s | one grunt is 0.74 s; two make "oink oink" | 1.63 s, -18.1, -5.3, 14.9 KB |
| Sheep | sheep.wav | 1.35 | 1.55 | 1 | the loud middle bleat of three | 1.55 s, -18.2, -3.0, 14.1 KB |
| Duck | duck.wav | 0.00 | 0.24 | 3, 0.14 s | one quack is 0.2 s; three make "quack quack quack" | 1.00 s, -19.2, -2.9, 11.7 KB |
| Horse | horse.ogg | 0.00 | 2.27 | 1 | the whole neigh, its tail faded | 2.27 s, -18.0, -4.6, 19.4 KB |
| Hen | hen.m4a | 0.00 | 1.90 | 1 | the busiest clucks of 11 s; 3.95 s is the second choice | 1.90 s, -19.3, -1.8, 18.9 KB |
| Dog | dog.wav | 0.00 | 0.32 | 2, 0.30 s | one bark is 0.2 s; two make "woof woof" | 0.94 s, -18.1, -3.2, 8.4 KB |
| Cat | cat.wav | 0.10 | 1.15 | 1 | the meow, without the silence around it | 1.15 s, -18.0, -5.7, 10.6 KB |
| Goat | goat.mp3 | 0.00 | 1.22 | 1 | the whole maa | 1.22 s, -19.4, -2.8, 12.4 KB |
| Donkey | donkey.wav | 6.30 | 2.40 | 1 | the loudest bray of 22 s | 2.40 s, -18.1, -5.6, 20.8 KB |
| Rooster | rooster.mp3 | 0.00 | 2.05 | 1 | the whole crow | 2.05 s, -18.1, -6.9, 17.9 KB |
| Turkey | turkey.wav | 0.00 | 0.99 | 1 | the whole gobble | 0.99 s, -18.8, -2.8, 9.2 KB |

All 12: 0.94 to 2.40 s (18.5 s in all), -17.9 to -19.4 LUFS, every decoded peak at or below -1.8 dBFS, **171 KB**. The dog is 0.94 s, just under the 1 s floor, because two barks are the sound children know.

### 3.4 The voice clips: recording and processing

- **Model and voice:** `gemini-3.8-flash-tts`, voice **Aoede**, style text "Warm, friendly and slow, speaking to a three year old child. Clear and happy." (the sample the owner picked from), `store: false`, seed 7, then 8 and 9 on retries.
- **One request per line**, 300 ms apart. Separate requests keep each clip clean and let one line be recorded again alone.
- **Checks on each recording**, else it is recorded again with the next seed (3 tries, then the run stops and names the line): audio present; 0.3 to 5 s long; the first sound within 600 ms; **the last 50 ms quieter than -45 dBFS**. That last check matters: in the owner's sample the final word is still loud in the file's last 10 ms, so a clip can come back cut off.
- **Processing:** trim to 20 ms before the first 10 ms window above -45 dBFS and 80 ms after the last; fade in 10 ms and out 30 ms; gain to -18 LUFS, limiter at -3 dBFS (the same rule as the sounds); AAC-LC mono **24 kHz 40 kbps** in `.m4a`. The model's output is 24 kHz, so nothing is resampled up.
- **Expected size:** the sample measured 6.4 KB a second at 48 kbps; at 40 kbps about 5.3 KB a second plus about 1 KB a file. About 117 s of speech gives **about 0.70 MB** for 76 clips (about 0.45 MB for 52). With the sounds, the game ships about **0.87 MB** of audio (0.62 MB without chapter 5). A level loads only its own clips (3.7), about 100 to 250 KB.

### 3.5 Format

AAC-LC in `.m4a`, one rendition, no fallback. Safari on iPad and iPhone decodes it, as do Chrome, Edge and Firefox on their main platforms. It was checked on this Mac: Playwright's own Chromium (the journeys' browser) decodes a 24 kHz mono AAC `.m4a` with `decodeAudioData`. A clip that fails to decode is left out (3.7) and the game still works from pictures and text. If a device report ever shows a browser that cannot decode AAC, the two scripts can add an Opus `.webm` rendition later; nothing for it is built now.

### 3.6 The build-time scripts

Both run by hand on the developer's Mac with `npx tsx`, never in CI and never in `npm run build`. They use Node built-ins and ffmpeg only (no new package). Shared helpers (ffmpeg runs, loudness measure, the manifest write) go in `scripts/farm-audio.ts`.

**`scripts/farm-sounds.ts <raw folder>`** (`npm run farm:sounds -- <folder>`)
1. Reads the recipe `scripts/farm-sounds.json`: per animal the raw file name, its SHA-256, start, length, copies, gap.
2. Checks each raw file's SHA-256 and stops on a mismatch, so every shipped sound traces back to the licensed file. The hashes, taken on 2026-12-11:

| File | SHA-256 |
|---|---|
| cow.m4a | `72ea67736ef664f0cd6d2ef1740f3303f34026471490d2462889ce66b5ff5123` |
| pig.wav | `10e6604177007c4ad49b7a1ecb9dfb8835380f0eeb77dfe3610b3487a75d36b6` |
| sheep.wav | `9a24b7d450ca93c8a7cadb193c3792990acbcd321edc14ec34ca56dba454e0cc` |
| duck.wav | `3651114bd5fd5231e91385e3f176297874877b4ad4d3e5ddc3f08e323e2d3ba1` |
| horse.ogg | `ec30f1a269d0fadbddf1c8e170200ac7be8a493967518a7984d147120a620226` |
| hen.m4a | `cbb29a10a8f586de4ed81d68a5e19b068ba5b8250c5bc3c687a5447fbeb94f50` |
| dog.wav | `9fbb648ce383a081ce894205922a9e51d47882af09d755cd8c9cd6b794c64d2b` |
| cat.wav | `c5ae80383913b599b697bdb03481807dce908b44497f68583183530c6490f9d4` |
| goat.mp3 | `fddc8bfe2ef7b7a1e8408c4e0150df67ed27f913b63c3b48482ac015883b3410` |
| donkey.wav | `2f4ed7ead67ff07eddeaad33d6a69d039727644307a456b63a908b6e8fe07aaa` |
| rooster.mp3 | `52af602bf8a43df363dab8a58b338e07ad63ccd14f63c53695f87181a6d8c517` |
| turkey.wav | `22f8ccc607352f9e0842414855e819cd6d24dae42b3d014a9a02aabb43b95e00` |

3. Runs the chain of 3.3, writes `src/games/farm/audio/sound-<animal>.m4a` and its manifest entry, and prints one table line per sound (the 3.3 columns).
4. Every ffmpeg output carries `-map_metadata -1 -fflags +bitexact -flags:a +bitexact -movflags +faststart`, so a re-run gives the same bytes and no file carries tool or user metadata.
5. Writes a review reel, `scripts/.farm-review/reel.m4a` (git-ignored): for each animal its name clip (when recorded), 250 ms, its sound, then 800 ms. The owner listens to it before the screens are built (8.2).

The raw files are not committed (the donkey alone is 6.4 MB). They stay in the owner's folder; the recipe and hashes make the output reproducible.

**`scripts/farm-voice.ts`** (`npm run farm:voice`; flags `--dry-run`, `--only <id,id>`, `--force`)
1. `--dry-run` prints the lines, their count and characters, and calls nothing.
2. Reads the key with `execFileSync('security', ['find-generic-password', '-s', 'gemini-api-key', '-w'])`: no shell, kept in one variable in memory. It is never printed, logged, written to a file, put in a URL, in argv or in any child process's environment (ffmpeg runs with `env: { PATH }` only). It is sent only in the `x-goog-api-key` header of `POST https://generativelanguage.googleapis.com/v1beta/interactions`, with the body of `sample.mjs`.
3. HTTP 429 or 5xx: wait 2 s, retry with the next seed (3 tries). Any other error stops the run with the status and the first 200 characters of the response body, never the request.
4. Caches each raw recording as `scripts/.voice-cache/<id>-<first 8 hex of sha256(text + style + voice + model)>.wav` (git-ignored), so a re-run records only changed or new lines and never bills twice. `--force` ignores the cache.
5. Processes (3.4), writes `src/games/farm/audio/voice-<id>.m4a` and its manifest entry with the text's hash.
6. Its pure parts (the request body, the checks, the cache name, the processing plan) take their dependencies as arguments, so tests run them with a fake fetch and a fake key reader (9.2).

`.gitignore` gains `scripts/.voice-cache` and `scripts/.farm-review`. `package.json` gains `"farm:sounds": "tsx scripts/farm-sounds.ts"` and `"farm:voice": "tsx scripts/farm-voice.ts"`.

### 3.7 Files, loading and playback

| File | What |
|---|---|
| `src/games/farm/audio/*.m4a` | the 88 clips, committed |
| `src/games/farm/audio/clips.json` | the manifest, written only by the scripts: per id `{ file, kind: 'voice' or 'sound', ms, lufs, peakDb, textHash (voice) or source (sound) }` |
| `src/games/farm/audio/SOURCES.md` | the licence record (3.9) |
| `src/games/farm/audio.ts` | the URL map, `import.meta.glob('./audio/*.m4a', { eager: true, query: '?url', import: 'default' })`, joined with `clips.json`; `clipsFor(level)` lists one level's clips |

Vite 8 knows `.m4a` as an asset, so `vite.config.ts` does not change. It hashes each file into `dist/assets/`, so a changed clip gets a new URL and an unchanged one stays cached; a clip under the 4 KB inline limit (some one-word clips) becomes a `data:` URL in the bundle, which `fetch` reads the same way. Nothing is fetched from another origin.

**The player, `src/shared/clips.ts` (new, shared so the app-wide voice plan can reuse it):**

```ts
export type ClipChannel = 'voice' | 'sound';
export interface ClipStep { url: string; channel: ClipChannel; ms: number; gapBeforeMs?: number }
export type ClipEnd = 'done' | 'cut' | 'stopped';
/** Fetches and decodes clips once; resolves when each is ready or has failed. Keeps at most 64 decoded clips. */
export function loadClips(urls: readonly string[]): Promise<void>;
/** True when every url is decoded. */
export function clipsReady(urls: readonly string[]): boolean;
/** Plays the steps in order on the shared AudioContext, leaving out a step whose channel is off in Settings.
 *  A new call stops the one playing ('cut'). onStep(i) as step i starts, onStep(null) and onEnd once at the end. */
export function playClips(steps: readonly ClipStep[], hooks?: { onStep?: (i: number | null) => void; onEnd?: (end: ClipEnd) => void }): () => void;
export function stopClips(): void;
```

- Steps are scheduled on the `AudioContext` clock, so the gaps are exact. Each `onStep` and the end run on timers from the manifest lengths, plus a 500 ms watchdog, so they fire even where audio events do not (and in Vitest's node, where there is no `AudioContext`, with fake timers).
- A clip that failed to load is left out as 0 ms, with one `console.warn` per url.
- **Preload:** when a level opens, `loadClips(clipsFor(level))`. Puzzle 1's prompt waits for its clips, at most 3 s; after that it does not play by itself (the speaker plays it once ready). The biggest level, Level 10, uses 50 clips, under the cap of 64; past the cap the least recently played clip is dropped first (decoded audio takes memory: about 250 KB a clip).
- **Shared context:** `src/shared/sound.ts` exports `audioContext()` (creates or resumes the one context whatever the settings); `sfx` keeps its Sounds check.
- **iOS unlock:** `unlockAudio()` in `sound.ts`, installed once in `src/main.tsx`: on `pointerup`, `touchend` and `keydown` (capture, passive) it creates or resumes the context and starts a one-frame silent buffer; it removes its listeners once the context is `running`. With Sounds and Voice both off it does nothing. Without it, iOS would block the first prompt after the Home card tap, because the game screen mounts after that tap's handler has returned.
- **Stops:** the farm screen calls `stopClips()` on unmount and when the page goes hidden.

### 3.8 Sounds and Voice

**Decision:** the animal sounds follow **Sounds**; every spoken line (names, prompts, the solved line, the offer) follows **Voice**.

Why: a grown-up who turns Sounds off in a quiet place expects no moo, and one who turns Voice off expects no speaking; one switch per kind of audio is what the Settings rows already promise. The game never leans on a channel that is off: Find falls back to the animal's sound, Listen to the spoken "Who says moo?", and with both off every puzzle still works from the pictures and the help line's text (Meet solves 600 ms after the tap). The Settings notes say so: Sounds "Taps, bricks and animal sounds", Voice "Reads letters, words and animal names aloud".

### 3.9 The licence record

`src/games/farm/audio/SOURCES.md`, written by batch A and kept with the files:
- **Sounds:** for each animal the shipped file, the source page, the licence (CC0, or public domain by author release for the horse), the author, "checked on the file's page 2026-12-11", the raw file name and SHA-256, and the trim (start, length, copies, gap) and processing. Copied from the owner's `SOURCES.md`; no fact is added.
- **Voice:** model, voice, style text, seeds, the recording date, and each clip's text.
- No credit screen in the app: CC0 and the public domain release ask for none.

---

## 4. The brick animals

### 4.1 How they are built

- **Like the stickers:** each animal is a grid of strings in `src/games/farm/art.ts`, **16 columns x 12 rows**, facing right. Each row is split into bricks: runs of one colour cut into pieces of at most 4 studs, starting 2 studs in on odd rows (a brick bond), so the animal reads as built, not as pixels. Each brick is the shared `Brick` with `stud={cell}`, `cols={length}`, `radius={2}`; gap 1 px (2 px when a cell is 16 px or more). Decorative (`aria-hidden`); the card carries the name.
- **Grass:** every card stands its animal on 2 rows of green studded bricks, full card width, in the same bond. The grass is part of the card (`Animal` draws it), not of each grid.
- **Legend:** `.` empty, `w` white, `x` black, `k` pink, `y` yellow, `o` orange, `r` red, `b` blue, `t` teal, `g` green, plus two faces: **`a` tan** and **`s` grey**.
- **Tan and grey use existing tokens, no new value.** Farm animals need brown and grey, which the 10 brick colours lack. `a` draws a yellow brick with its dark tone as the face (`--c: var(--brick-yellow-dark)`, `--cl: var(--brick-yellow)`, `--cd: var(--brick-yellow-dark)`); `s` draws a white brick with its dark tone (`--brick-white-dark`, highlight `--brick-white`). The variables go on the brick's inline style; no token, rule or shared component changes. Open question 5 offers the strict 10 colours instead.
- **Contrast on the card** (`--bw-panel` #30257a, section 6.4): white 10.9:1, yellow 7.8:1, grey 6.2:1, teal 6.0:1, orange 4.8:1, pink 4.5:1, tan 4.4:1, blue 3.8:1, red 3.2:1, green grass 4.5:1. Black is 0.9:1, so black is never a whole silhouette: it marks eyes and patches inside lighter bricks, hooves on the grass, and small parts that touch the panel (the sheep's and lamb's faces, manes and tails, tail tufts, the cow's top patch, nostrils and the dog's nose), which the brick's lit edge (`--cl` and the white top inset) shows, as the renders confirm. At most 28% of an animal's bricks are black (the lamb). Orange-dark (2.6:1) is not used.

### 4.2 The grids and what makes each one recognisable

Drafts, rendered and checked at 160 px (a phone choice card) and 320 px (a Meet card). The art agent may move single bricks; every distinguishing feature listed must stay. The owner approves them on the `FarmAnimals` contact sheet before the game uses them (8.2).

**Cow** · white body with black patches, front-facing head with two grey horns, ears out, two eyes, a big pink muzzle with nostrils, pink udder, tail with a black tuft.
```
..........s...s.
.........wwwwwww
..........wxwxw.
.wwwxxxwwwwwwww.
w.wxxxxwwwkkkkk.
w.wwxxwwwwkxkxk.
w.wwwwwxxwwkkk..
w.wwwwxxxww.....
x.wwwwwwwww.....
..ww.kk..ww.....
..ww.....ww.....
..xx.....xx.....
```
**Pig** · all pink and round, a flat snout with two black nostrils, a pointed ear, a curly tail, short legs.
```
................
............kk..
.k.....kkkkkkk..
k...kkkkkkkkkkk.
.k.kkkkkkkkkxkkk
..kkkkkkkkkkkkkx
..kkkkkkkkkkkkkx
..kkkkkkkkkkkkk.
..kkkkkkkkkkkk..
...kkkkkkkkkk...
...kk.....kk....
...kk.....kk....
```
**Sheep** · a white woolly cloud with a bumpy top (the studs are the wool), a black face with one white eye, thin black legs.
```
................
...w.w.w.w......
..wwwwwwwwww....
.wwwwwwwwwwwwxx.
wwwwwwwwwwwxxxxx
.wwwwwwwwwwxxwxx
wwwwwwwwwwwxxxxx
.wwwwwwwwwwwxxx.
..wwwwwwwwwww...
...w.w.w.w.w....
...x.x...x.x....
...x.x...x.x....
```
**Duck** · yellow, a flat orange bill pointing forward, a tan wing, a tail that points up, orange feet.
```
................
..........yyy...
.........yyyyy..
.........yyxyyoo
.........yyyyooo
..........yyy...
y.........yyy...
yy....yyyyyyyy..
yyyyyyaaayyyyyy.
yyyyyyyaaayyyyy.
.yyyyyyyyyyyyy..
....oo....oo....
```
**Horse** · tan, long legs, a long neck with a black mane, a long face with a white nose, two ears, a black tail, black hooves.
```
...........aa...
..........xaaa..
.........xaaxaa.
.........xaaaaaa
........xaaa.aaw
........xaaa....
..aaaaaaaaaa....
xaaaaaaaaaaa....
xaaaaaaaaaaa....
x.aa......aa....
x.a.a....a.a....
..x.x....x.x....
```
**Hen** · white and round, a red comb on top and a red wattle, a yellow beak, white tail feathers up, two thin yellow legs.
```
................
..........rr....
.........rwww...
.w.......wwxwy..
ww.......wwwwyy.
www......wwwr...
wwwwwwwwwwww....
wwwwwwwwwwww....
.wwwwwwwwww.....
..wwwwwwww......
.....y..y.......
....yy.yy.......
```
**Dog** · orange, a floppy tan ear, a black nose at the end of the snout, a pink tongue, a red collar, a tail up.
```
................
..........ooo...
.........ooooo..
.........ooxoooo
o........aooooox
.o.......aaooo..
..o......rrrk...
..ooooooooooo...
..ooooooooooo...
..ooooooooooo...
..oo.o....o.oo..
..oo.o....o.oo..
```
**Cat** · grey, sitting, two pointed ears, green eyes, a pink nose, black stripes, a long tail along the ground.
```
.........s...s..
.........ss.ss..
.........sssss..
........ssgsgss.
........sssksss.
.........sssss..
........sssssss.
.......ssxssxss.
.......sssssssss
.s.....sxssssxss
.ss....sssssssss
..sssssssss.ss..
```
**Goat** · white and slim, grey horns that curve back, an ear out to the side, a grey beard under the chin, a short tail up, black hooves.
```
.........ss.....
..........ss....
...........wwww.
..........wwwxww
...........wwwww
..........www.s.
.w.......www..s.
wwwwwwwwwwww....
.wwwwwwwwwww....
.wwwwwwwwwww....
..w.w...w.w.....
..x.x...x.x.....
```
**Donkey** · grey, two very long upright ears, a white nose and belly, a black tail tuft, black hooves.
```
..........s.s...
..........s.s...
..........s.s...
.........ssssss.
.........ssxssw.
........sss.sww.
..ssssssss......
xsssssssss......
..wwwwwwss......
..s.s...s.s.....
..s.s...s.s.....
..x.x...x.x.....
```
**Rooster** · red, standing tall, a big red comb, a yellow head and beak, a tall arched teal tail, yellow legs.
```
..........rrr...
.t.......rrrr...
tt......yyyyy...
tt......yyxyyy..
tt.t....yyyyr...
tttt...yyyyrr...
.ttrrrrrrrr.....
..rrrrrrrrr.....
...rrrrrrr......
....rrrrr.......
.....y.y........
....yy.yy.......
```
**Turkey** · a big fanned tail in rings of orange, red and yellow behind a tan body, a blue head with a red wattle, yellow legs.
```
..ooooo.........
.orrrrro........
orryyyrro...bb..
orryaayrro.bbxb.
oryaaaayro.bbbbr
oryaaaayro..bb.r
oryaaaaaaaaab...
.ryaaaaaaaaa....
..aaaaaaaaaa....
....aaaaaaa.....
......y..y......
.....yy.yy......
```
**Chapter 5, the babies** · drawn smaller on the same grid, standing on the same grass, with a bigger head and shorter body than their mother: **calf** (white, one black patch, pink muzzle, no horns), **piglet** (a small pink pig), **lamb** (a small woolly sheep with a black face), **chick** (a round yellow ball with a tan wing and an orange beak), **foal** (tan, very long legs, a short black mane), **kid** (a small white goat, one horn bud, no beard).
```
calf             piglet           lamb             chick            foal             kid
................ ................ ................ ................ ................ ................
................ ................ ................ ................ ................ ................
................ ................ ................ ................ ...........aa... ................
..........w...w. ................ ................ ................ ..........xaaa.. ...........s....
..........wwwww. ................ ....w.w.w....... .........yyy.... ..........aaxaa. ..........wwww..
..........wxwxw. ..........kk.... ...wwwwwwww.xx.. ........yyyyy... .........xaaaaaw .........wwwxw..
..wxxwwwwwwwwww. .k....kkkkkkk... ..wwwwwwwwwxxxx. ........yyxyyo.. .........xaa.... ..........wwwww.
..xxxwwwwwkkkkk. k...kkkkkkkkxkk. ..wwwwwwwwwxwxx. .......yyyyyyoo. ...aaaaaaaaa.... .w.......www....
..wwwwwwwwkxkxk. .k.kkkkkkkkkkkkx ..wwwwwwwwwwxx.. ......yyaayyy... ..xaaaaaaaaa.... ..wwwwwwwwww....
...wwwwwwww..... ...kkkkkkkkkkkkx ...wwwwwwww..... ......yyyaayy... ..x.a.a..a.a.... ..wwwwwwwwww....
...w.w..w.w..... ....kkkkkkkkkk.. ....x.x..x.x.... .......yyyyy.... ....a.a..a.a.... ...w.w...w.w....
...x.x..x.x..... ....kk.....kk... ....x.x..x.x.... ........o.o..... ....x.x..x.x.... ...x.x...x.x....
```
(In `art.ts` each baby is its own 12-row array of 16-character strings, as above.)

**Kept apart on purpose:** in each set no two animals share a main colour except cow and sheep, which differ in shape and face (a front-facing white head with a pink muzzle, against a black face in a wool cloud). The look-alike pairs keep a visible difference: sheep (wool, black face) and goat (slim, horns, beard); horse (tan, mane) and donkey (grey, long ears); hen (white, small) and rooster (red, tall tail); duck (yellow, flat bill) and turkey (fan tail).

### 4.3 Sizes

`cell` is the stud size in frame px; the art is 16 x 12 cells, the grass 2 rows of cells.

| Use | Formula | Phone 390x844 | Short phone 375x667 | Tablet frame 596x853 (x1.4 on screen) |
|---|---|---|---|---|
| Meet and Read stage (one card) | `min(floor((W - 32) / 16), floor((H - 80) / 14))`, 10 to 28 | 20 (art 320x240) | 19 | 28 (art 448x336) |
| Choice card (2 columns) | `floor((cardW - 20) / 16)`, and the rows must fit the body: 6 to 16 | 9 (card 172 wide, art 144x108) | 9 (card 164 wide) | 15 (card 275 wide, art 240x180) |

`W` and `H` are the body's width and height, measured (`ResizeObserver`), never guessed. Body heights from the kit's frame: about 582 px on the phone, 405 on the short phone, 591 on the tablet frame. Four cards (two rows) need 370 px on the phone (24 + 14 x cell + a 28 px name row each, 14 px gap) and 538 on the tablet frame, so nothing scrolls on any of the three. A shorter screen (iPhone landscape) scrolls the body, as every game does (decision 4).

### 4.4 Motion and reduced motion

| Moment | Full motion | Reduced motion |
|---|---|---|
| Idle | none: animals stand still | none |
| Talk (each time the animal's sound starts) | the art pulses once: `scale` 1 to 1.05 to 1 over 260 ms, `transform-origin: 50% 100%` (it grows from its feet), `--bw-ease` | no scale; the card shows `--bw-ring` for the length of the sound |
| Name spoken | the label's colour turns `--bw-accent` for the name clip | the same (a colour change, no motion) |
| Right tap | the kit's `ChoiceRow` right: ring and 6 px lift | ring, no lift (kit) |
| Wrong tap | the kit's `ChoiceRow` wrong: dim, tilt, back over 500 ms | dim only (kit) |
| Target ring (2.8) | static ring | the same |
| Solved | `bw-hop` 320 ms on `.bw-play.is-solved .farm-card.is-right .farm-art` and `.bw-play.is-solved .farm-stage .farm-art`; the small burst from the same card | `bw-hop-fade 300ms linear`, inside `farm.css`'s reduced-motion block with the `!important` duration pattern of `sorter.css` |
| Name row appearing | 150 ms opacity fade | the same |

Only `transform`, `scale`, `translate`, `opacity` and `box-shadow` change.

### 4.5 Stickers: one per chapter

In `src/screens/logic/stickers.ts`, after `c2`, in the sticker legend (r y g b p o k t):

| Id | Chapter | Name | Art | Read check |
|---|---|---|---|---|
| f1 | 0 | Barn | `['..r..', '.rrr.', 'rrrrr', 'rr.rr', 'rr.rr']` | a red barn with an open door |
| f2 | 1 | Carrot | `['...gg', '..gg.', '.oo..', 'oo...', 'o....']` | a carrot with its leaves |
| f3 | 2 | Corn | `['..y..', '.yyy.', 'gyyyg', 'gyyyg', '.ggg.']` | a corn cob in its husk |
| f4 | 3 | Pumpkin | `['..g..', '.ooo.', 'ooooo', 'ooooo', '.ooo.']` | a pumpkin with a stem |
| f5 | 4 | Chick | `['..yy.', '.yyyo', 'yyyy.', 'yyyy.', '.o.o.']` | a chick with a beak and feet (chapter 5 only) |

All five were rendered at the book's 10 px and the card's 24 px cells. A Nest was tried for f5 and rejected (it read as a crown).

---

## 5. Age and access (`src/games/access.ts`)

### 5.1 The table

| Game | Rank | Weight | 3 to 4 | 5 to 6 | 7 to 8 | 9 to 10 |
|---|---|---|---|---|---|---|
| **Brick Farm** | **1** | **1** | **open** | **open** | **extra** | **extra** |
| Shape Sorter | 2 | 1 | open | open | open | extra |
| Pattern Train | 3 | 1 | open | open | open | extra |
| Letter Builder | 4 | 1 | open | open | open | open |
| Brick Escape | 5 | 2 | open | open | open | open |
| Color Mixer | 6 | 2 | opens at 25 | open | open | extra |
| Number Line-up | 7 | 2 | opens at 55 | open | open | extra |
| Picture Builder | 8 | 3 | opens at 90 | open | open | open |
| Brick Calculator | 9 | 3 | opens at 130 | open | open | open |
| Brick Drop | 10 | 3 | opens at 175 | open | open | open |

```ts
export const GAME_RANK: readonly GameId[] = ['farm', 'sorter', 'pattern', 'letters', 'escape', 'mixer', 'numbers', 'builder', 'math', 'drop'];
export const GAME_WEIGHT = { ..., farm: 1 };
// BAND_RULES: '3-4' farm 'open', '5-6' farm 'open', '7-8' farm 'extra', '9-10' farm 'extra'
```

- **Registry:** `'farm'` is added **last** in `GAME_IDS` and `GAMES`, so the registry order (Home at 5 to 10, missing-screens 3.6) keeps every known card in place; at 5 to 6 Brick Farm is the last card, at 7 to 10 it sits under Extra play (last at 9 to 10).
- **Rank 1:** the easiest game (one tap, nothing to drag, plan or read, two choices first). At 3 to 4 it is the first card. Existing children of 3 to 4 see it at the top once; every known card moves down one place and keeps its order and art (open question 6).
- **Weight 1:** like the other one-tap games.
- **Thresholds unchanged** (25, 55, 90, 130, 175). Brick Farm is open at 3 to 4, so it never waits, is never in `openedBy`, and never gets the New pill.
- **Discovery unchanged:** Shape Sorter at 3 to 4, Color Mixer at 5 to 8, Brick Escape at 9 to 10.
- Comments in `access.ts` and `Home.tsx` that say Extra play is for 9 to 10 say 7 to 10.

### 5.2 Points

Most points: 14 levels x 3 stars x 1 + 5 chapters x 5 x 1 = **67** (12 levels and 4 chapters: 56). All ten games: **1129** (1118). One finish still adds at most 24 points (a level and a chapter of a game of weight 3), under every step between thresholds, so one finish never opens two games.

**Effect on the play model** (age-split 2.3): a typical child of 3 to 4 going round the five start games, one level each at 2 stars, earns about 2 to 4 points more per session than before (a Meet level takes about a minute and always gives 3 stars). Color Mixer still opens in session 2. A keen child who plays nothing but Brick Farm reaches 25 points in about 8 minutes (Levels 1 to 6 with two chapters) and opens Color Mixer in session 1, the same kind of exception the age-split brief accepted for Pattern Train.

### 5.3 Stickers and the book

| Child | Game stickers | Discovery | Total |
|---|---|---|---|
| 3 to 4, start: Escape 5, Letters 4, Sorter 3, Pattern 3, **Farm 5** | 20 | 12 | **32** (was 27) |
| after Color Mixer (+3) | 23 | 12 | 35 |
| after Number Line-up (+2) | 25 | 12 | 37 |
| after Picture Builder (+3) | 28 | 12 | 40 |
| after Brick Calculator (+2) | 30 | 12 | 42 |
| after Brick Drop (+3) | 33 | 12 | 45 |
| 5 to 6, 7 to 8, 9 to 10 (Extra play counts) | 33 | 12 | **45** (was 40) |

### 5.4 Without the baby chapter (open question 4)

12 levels, 4 chapters, stickers f1 to f4, 52 voice clips, no baby art. Every Brick Farm sticker count above drops by one (31 at the start of 3 to 4, 44 for 5 to 10), Brick Farm's most points are 56 and the total 1118. The existing-test edits of 9.1 then use those numbers; nothing else changes.

### 5.5 Settings, Help and Home copy

| Where | Today | New |
|---|---|---|
| `gamesLines`, ages 3 to 4, first line | "Ages 3 to 4 start with four games. ..." | "Ages 3 to 4 start with five games. Next to open: {Color Mixer} at {25} points." / "Ages 3 to 4 start with five games. No game is waiting for points." |
| `gamesLines`, ages 7 to 8 | "Every game is open at ages 7 to 8." | "At ages 7 to 8, Brick Farm sits under Extra play." |
| `gamesLines`, ages 9 to 10 | "At ages 9 to 10, four easier games sit under Extra play." | "At ages 9 to 10, five easier games sit under Extra play." |
| `gamesLines`, ages 5 to 6 | "Every game is open at ages 5 to 6." | unchanged |
| Help FAQ, "Why does my child see only some games?" | "Ages 3 to 4 start with four games, ... Ages 9 to 10 find four easier games under Extra play. ..." | "Ages 3 to 4 start with five games, and more open as your child earns stars. Ages 7 to 10 find easier games under Extra play. In Settings, under your child’s games, you can show or hide any game." |
| Settings toggles | "Taps and brick sounds" / "Reads letters and words aloud" | "Taps, bricks and animal sounds" / "Reads letters, words and animal names aloud" |
| Settings games panel | nine rows | ten rows, in the child's Home order (Brick Farm first at 3 to 4, last at 5 to 10) |
| Home's speaker | the titles on Home | the same rule; "Brick Farm." joins in screen order |

The FAQ no longer counts the Extra play games, so the next new game does not change it again.

---

## 6. Screens and states

### 6.1 Files and frame

`src/games/farm/`: `animals.ts`, `lines.ts`, `copy.ts`, `levels.ts`, `puzzles.ts`, `play.ts` (pure: judging, the steps of 3.2, `revealMs`, `speakerShown`, the help line), `meta.ts`, `game.ts` (the `KitGame`), `audio.ts`, `art.ts`, `Animal.tsx` (a grid and its grass as bricks), `Card.tsx` (the card of 6.4), `FarmPlay.tsx`, `FarmApp.tsx` (`GameApp` and `Finished`, as `SorterApp`), `farm.css`. The frame is the kit's `PlayScreen`: top bar ("Level N", the dots, the speaker), help row (prompt style, 18/800, 44 characters at most), body, controls slot, level card.

### 6.2 Layout per form, top to bottom

| Form | Body | Controls slot |
|---|---|---|
| Meet | one stage card, centred | empty (58 px); Next after the solve |
| Find, Listen, Baby | `.farm-grid`: 2 columns, gap 14 (`--bw-sp-6`); 2 cards in one row, 3 as 2 then 1 centred, 4 as 2 x 2; centred in the body | empty; Next after the solve |
| Mother | the same 2 x 2 grid: top left is the baby (an inset well tile, its name shown), then the 3 mother choices. **Kit change, backward compatible:** `ChoiceRow` gains `lead?: ReactNode`, drawn first inside its group, which holds the baby tile, so the grid stays one group; without `lead` its markup is today's. | empty; Next |
| Read | one stage card with no name row, centred | the name tiles, gap 14 (the kit's `.bw-choices`): 3 in one row (each about 110 px wide on the phone) or 4 as 2 x 2 (172 x 60); `--bw-slot-min` 64 or 134 |

The board's group is `role="group"`, named "Animals" (Find, Listen, Mother, Baby) or "Names" (Read).

### 6.3 The speaker

The kit's `IconButton` icon `speaker`, 54x54, top bar right. Name "Hear the question" (Find, Listen, Read, Mother, Baby), "Hear the help line" (Meet), and the kit's "Read the help line aloud" while the offer shows. It shows when the moment has audio for the current settings (`speakerShown`, the 3.2 table); otherwise the top bar keeps its empty right cell. It shows `pressed` while a farm clip sequence plays. A tap plays the moment's steps from 3.2 (and stops what plays). **Kit change, backward compatible:** `PlayScreenProps.speaker` gains `play?: () => void`, `shown?: boolean` and `pressed?: boolean`; without them every other game behaves exactly as today.

### 6.4 Values

| Part | Value |
|---|---|
| Card (choice, stage) | `--bw-panel` face; `box-shadow: inset 0 0 0 3px var(--bw-purple-top), 0 var(--bw-raise) 0 var(--bw-purple-edge)`; radius `--bw-r-lg` (20); padding 10 px 10 px 0; `overflow: hidden`; the grass runs edge to edge; a name row under it; a `button` |
| Pressed | `translateY(var(--bw-press-shift))`, shadow raise `--bw-raise-pressed`, over `--bw-fast` with `--bw-ease` |
| Right, wrong | the kit's `ChoiceRow` classes; the card keeps its edge through `--bw-choice-shadow` |
| Target ring | `box-shadow: var(--bw-ring), inset 0 0 0 3px var(--bw-purple-top), 0 var(--bw-raise) 0 var(--bw-purple-edge)` |
| Baby well tile (Mother) | `--bw-well`, `--bw-well-shadow`, radius 20, its name always shown |
| Name row | choice cards 22/800 (`--bw-fs-tile`), line height 1.1, height 28 px reserved and hidden (`visibility: hidden`) until the reveal, so nothing moves; Meet stage 32/800 (`--bw-fs-display`), always shown; `--bw-text`, `--bw-accent` while the name is spoken; white on the panel 10.9:1, accent 7.8:1 |
| Name tiles (Read) | the kit's `ChoiceRow` with class `farm-word`: raised purple (`linear-gradient(180deg, var(--bw-purple-top), var(--bw-purple-bottom))`, `0 var(--bw-raise) 0 var(--bw-purple-edge)`), radius `--bw-r-md`, min height 60, 24/800 (`--bw-fs-title`), white (6.3:1 on `--bw-purple-top`) |
| Help row | the kit's prompt style |
| Focus and hover | `outline: var(--bw-focus)` with `outline-offset: var(--bw-focus-offset)` on every card, tile and the stage (as `.bw-choice`); no hover style (touch first, as the kit's choices); a locked card keeps `aria-disabled` and `cursor: default` (kit) |
| Touch targets | cards 164 to 275 px, tiles 60 px or more, speaker 54, Next 58: every child control is 54 pt or more |

### 6.5 Copy

Child lines are short, calm and literal, with no exclamation (the kit's "You finished every level!" stays the one). Animal names inside a line are lower case; braces mark values. Curly apostrophes.

| Where | Copy |
|---|---|
| Help, Meet | "Tap the animal to hear it." |
| Help, Find | "Find the {cow}." |
| Help, Listen | "Who makes this sound?"; with Sounds off "Who says {moo}?" |
| Help, Read | "Tap this animal’s name." |
| Help, Mother | "Who is the {lamb}’s mother?" |
| Help, Baby | "Find the {lamb}." |
| Help, after a wrong tap | "That is the {pig}." (Read: "That word is {cat}.") until the prompt plays again |
| Help, solved | "The {cow} says {moo}." (chapter 5: "The {sheep} is the {lamb}’s mother.") |
| Offer, swapped, level card, finished | the kit's lines (six-games 8.1) |
| Name labels and tiles | "cow", "pig", ... "turkey", "calf", ... "kid" |
| Chapter titles and notes | section 2.3 |

The longest line is 44 characters (the offer); every help line fits two lines at 390 px.

### 6.6 VoiceOver

| Element | Name, role |
|---|---|
| Meet stage | button "Hear the {cow}" |
| Choice card | button "{Cow}" (the animal's name, capitalised); after the solve `aria-disabled`, as `ChoiceRow` |
| Baby tile (Mother) | button "Hear the {lamb}"; a tap plays its name and is never an answer |
| Read stage | `role="img"`, "Picture of a {cow}" (as Picture Builder names its model) |
| Name tile | button "{cow}" |
| Speaker | 6.3 |
| Help line | the kit's `role="status"`, so the prompt, the slip line and the solved line are read |
| Art and grass | `aria-hidden` |

Focus: after Next, the first card (Meet: the stage; Read: the first tile); on a solve, Next (kit). The offer never takes focus (kit).

### 6.7 States

| State | What shows |
|---|---|
| play | the cards; the prompt plays after 300 ms; the speaker pressed while it plays; card taps wait for the first prompt (3.2) |
| reveal | the right card ringed and lifted with its name; the name, then the sound; the others locked |
| slip | the tapped card dims and comes back; "That is the pig."; the name, then the prompt |
| target (3 to 6) | the right card's static ring after a second wrong tap |
| solved | the small burst from the card, the hop, `sfx.win`, the solved line, Next puzzle |
| stuck | the kit's offer and its cue at 3 to 4; the speaker plays `line-offer` |
| levelDone | the kit's card: "You finished Level {n}", stars, "4 puzzles, no slips.", the rule line, the chapter's sticker on Levels 3, 6, 9, 12 and 14, confetti and `sfx.done` |
| gameDone | the kit's card after Level 14: "You finished every level!", "14 levels, {n} of 42 stars." |
| finished (a later visit) | the kit's `Finished` with an empty stage card (grass, no animal) behind the scrim |

---

## 7. Canvas boards

| Board | Props (levers) and content |
|---|---|
| `Farm` (new, phone) | `device` (phone, phoneShort, tablet), `level` (1, 2, 3, 5, 8, 10, 11, 12, 13, 14), `puzzle` (1 to 4), `moment` (play, prompt, reveal, slip, target, solved, stuck, levelDone, gameDone), `audio` (both, voiceOff, soundsOff, off: the speaker and the Listen line follow 3.2), `sticker` (none, new), `motion` (full, reduced), `band` (3-4, 7-8: the target ring shows at 3-4 only). The art comes from the same strings as `art.ts`. The level card's confetti as the other game boards. |
| `FarmTablet` (new) | declares and passes every lever, `device="tablet"` |
| `FarmAnimals` (new, 834x1194) | the contact sheet: the 18 animals in 6 columns at the choice card's size (cell 9) with their names, then the 12 adults at the stage size (cell 20) in 3 columns; under each, its distinguishing features from 4.2. The owner approves it before the game code uses the art (8.2). |
| Thin wrappers, phone | `FarmMeet` (level 1, play), `FarmFind` (level 2, play), `FarmListen` (level 9, prompt), `FarmRead` (level 12, play), `FarmMother` (level 13, play), `FarmSlip` (level 5, slip), `FarmTarget` (level 3, target, band 3-4), `FarmSolved` (level 8, solved), `FarmStuck` (level 9, stuck), `FarmDone` (level 3, levelDone, sticker new), `FarmQuiet` (level 6, play, audio off: "Who says meow?", no speaker), `FarmShort` (level 8, play, phoneShort 375x667: four cards fit) |
| Thin wrapper, tablet | `FarmDoneTablet` (level 3, levelDone, sticker new) |
| `LevelsFarm` (new, phone) | the grown-up picker for Brick Farm: 5 chapters, 14 tiles |
| `Levels` | the `game` lever gains `farm` |
| `Hub`, `HubTablet` | Brick Farm's card in every `kid` value: `leo4` and `leo4new` first ("Level 1"); `maya7` gains the "Extra play" heading with Brick Farm ("Level 7"); `theo10`'s Extra play gains Brick Farm last; the sticker line totals of 5.3 ("16 stars · 1/32 stickers", "19 stars · 2/35 stickers", Maya and Theo "/45") |
| `Stickers` | the five stickers on the Games page; Leo "2 of 35 stickers", the others 45 |
| `Grownups`, `GrownupsTablet` | the games panel with ten rows and the 5.5 lines; the toggles' new notes |
| `Help` | the FAQ of 5.5 |
| `canvas.json` | note `row17` at x 0, y 24900, kind `title1`, `maxW` 9242: "17. Brick Farm: meet, find, listen, read and the baby animals". Boards at y 25200: `Farm` 0, `FarmMeet` 470, `FarmFind` 940, `FarmListen` 1410, `FarmRead` 1880, `FarmMother` 2350, `FarmSlip` 2820, `FarmTarget` 3290, `FarmSolved` 3760, `FarmStuck` 4230, `FarmDone` 4700, `FarmQuiet` 5170, `FarmShort` 5640 (375x667), `LevelsFarm` 6110, then `FarmTablet` 6580, `FarmDoneTablet` 7494, `FarmAnimals` 8408. Appended to `order`, all `is_interactive: true`. No existing board moves. |

Boards are silent: the sound review is the reel (3.6). Titles follow the house: "Brick Farm: puzzle solved (phone)".

---

## 8. Batches and file ownership

### 8.1 Who owns what

No file is in two batches. Each builder works in its own worktree, commits and pushes after every item or two in the owner's commit style, and never commits a failing unit test (the commit gate runs Vitest; Playwright runs after the merge).

| Batch | Items | Model | Files it owns |
|---|---|---|---|
| A, audio | 3 | Opus 5.5, high | `scripts/farm-audio.ts`, `scripts/farm-sounds.ts`, `scripts/farm-voice.ts`, `scripts/farm-sounds.json` (all new); `src/games/farm/audio/` (the 88 `.m4a`, `clips.json`, `SOURCES.md`); `.gitignore`; `package.json` (the two scripts). Tests: `scripts/farm-audio.test.ts` (new). |
| B, logic and data | 2, 5, and 3.7's player | Opus 5.5, high | `src/games/farm/animals.ts`, `lines.ts`, `copy.ts`, `levels.ts`, `puzzles.ts`, `play.ts`, `meta.ts`, `game.ts`, `audio.ts` (new); `src/shared/clips.ts` (new); `src/shared/sound.ts`; `src/main.tsx`; `src/games/run.ts`; `src/games/access.ts`; `src/games/registry.ts`; `src/screens/logic/stickers.ts`; `src/screens/Settings.tsx`; `src/screens/logic/help.ts`; `src/screens/Home.tsx` (comment only). Tests: the 14 files of 9.1, and the new `src/games/farm/puzzles.test.ts`, `play.test.ts`, `copy.test.ts`, `meta.test.ts`, `access.test.ts`, `audio.test.ts`, `src/shared/clips.test.ts`, `src/shared/unlockAudio.test.ts`. |
| C, screens and art | 4, 6 | Opus 5.5, high | `src/games/farm/art.ts`, `Animal.tsx`, `Card.tsx`, `FarmPlay.tsx`, `FarmApp.tsx`, `farm.css` (new); `src/games/kit/PlayScreen.tsx`, `src/games/kit/ChoiceRow.tsx` (the two optional props of 6.2 and 6.3); `src/App.tsx`. Tests: `src/games/farm/art.test.ts`, `screens.test.ts` (new). |
| D, boards | 7 | Sonnet 5.5, high | every board in section 7 and `canvas.json`. |
| T, journeys | 9.3, 9.4 | Opus 5.5, xhigh | `e2e/audio.ts` (new stub), `e2e/farm.spec.ts`, `e2e/farm-audio.spec.ts` (new), `e2e/app.ts` (the farm helpers), and the existing journeys of 9.1's e2e table. |

**One commit, one change.** Batch B passes `'farm'` into the registry, `access.ts`, `run.ts` and `stickers.ts` in the same commit as the 9.1 unit-test edits, because those tests fail between the two (the six-games commit rule).

### 8.2 Order and gates

1. **Day one, in parallel:** D draws `FarmAnimals` from section 4.2. A builds `farm-sounds.ts` and runs it (no key needed). B's first commit lands `animals.ts`, `lines.ts`, the `FarmPuzzle` type and the `clips.ts` API, typed and documented, within its first hour; A and C branch from it.
2. A's first commit adds an empty `clips.json` (`{}`), so B's `audio.ts` builds before any clip exists. A then runs `farm-voice.ts` (the API calls this brief approves), checks every clip, and writes the review reel. The manifest tests of 9.2 land after A's clips.
3. **Gate:** the owner approves the `FarmAnimals` sheet and listens to the reel. A rejected animal or clip is fixed by its owner (C for art in `art.ts`, D redraws the sheet; A for a clip) before the gate closes.
4. C builds the screens on B's logic; D builds the play boards; T writes the journeys; a test agent per code batch (Opus 5.5 xhigh) writes and reviews the new unit tests of 9.2 in that batch's files only.
5. **Security:** the focused review of section 10 before the PR is marked ready.
6. Merge order into `fix/usability-pass`: B, then A, then C, then D, then T.

### 8.3 Rough size (estimates, not measured)

| Stage | Wall time | Tokens |
|---|---|---|
| A audio | 2 to 3 hours | 0.8M to 1.5M |
| B logic and data, with the 9.1 edits | 3 to 4 hours | 1.5M to 2.5M |
| C screens and art | 3 to 4 hours | 1.5M to 2.5M |
| D boards | 2 to 3 hours | 1M to 2M |
| T journeys and the test agents | 3 to 4 hours | 2M to 3M |
| Security | about 1 hour | 0.5M to 1M |
| **Total** | **about 10 to 14 hours over one or two days** | **about 7M to 12M** |

### 8.4 Risks

1. **iOS audio after the Home tap.** The unlock in 3.7 covers it; the first real-device check (12) proves it.
2. **A cut-off or odd TTS clip.** The end check and the reel catch it; one line can be recorded again alone.
3. **Recognisable art at 160 px.** Checked in renders; the owner's gate on `FarmAnimals` decides.
4. **AAC in CI's Linux Chromium.** Checked only on this Mac. If `farm-audio.spec.ts` fails there, the clips still work for children (Safari); the fix is the Opus rendition of 3.5, decided with the owner.
5. **gitleaks on binary audio.** If it flags an `.m4a`, stop and ask (section 10).
6. **The auto-play rule.** If the owner answers no to open question 2, Find and Listen need the speaker first: the prompt step of 3.2 moves to the speaker and the "ignore taps during the first prompt" rule goes.

---

## 9. Tests

### 9.1 Existing tests that change

The owner's approval covers exactly these edits. Line numbers are today's. Every unit edit below was applied to a scratch copy with this brief's registry, access, run, sticker and copy changes: with them `npx tsc --noEmit` passes and all 4153 unit tests pass; without them 77 tests fail and the typecheck reports 5 errors. Numbers assume the baby chapter (5.4 gives the others).

**Unit tests (Vitest)**

| # | File:line | Test | Asserts today | New assertion |
|---|---|---|---|---|
| 1 | `src/games/access.test.ts:94-104` | shared `TABLE`, read by "at 0 points, accessFor matches the table" (`:124`) and "points change nothing at 5 to 10" (`:503`) | nine rows (a type error once `GameId` has `farm`) | adds `farm: { '3-4': 'open', '5-6': 'open', '7-8': 'extra', '9-10': 'extra' }` |
| 2 | `access.test.ts:259-267` | "homeGames: 3 to 4 in rank order; 5 to 8 in registry order; 9 to 10 split" | 3 to 4 `['sorter','pattern','letters','escape']`; 5 to 8 all in main; 9 to 10 extra of four | renamed "...; 5 to 6 in registry order; 7 to 8 and 9 to 10 split"; 3 to 4 `['farm','sorter','pattern','letters','escape']` (and `[... 'mixer','numbers']` at 60 points); 5 to 6 `{ main: [...GAMES], extra: [] }`; 7 to 8 `{ main: GAMES without farm, extra: [farm] }`; 9 to 10 extra `[..., 'farm']` |
| 3 | `access.test.ts:269-274` | "homeGames: Show at 3 to 4 puts the game last" | `[... 'escape','drop']` | `['farm','sorter','pattern','letters','escape','drop']` |
| 4 | `access.test.ts:410-418` | "the most per game matches the table in 2.2, 1062 in all" | `want` of nine; 1062; four start games 442 | renamed "... 1129 in all"; `want` adds `farm: 67`; 1129; "The five games open at 3 to 4 give 509." with `mostPoints('farm')` added |
| 5 | `access.test.ts:537-550` | "Leo finishes Shape Sorter Level 3 through the store" | `:549` main of five | `['farm','sorter','pattern','letters','escape','mixer']` |
| 6 | `access.test.ts:693-707` | "a child moved down from 5 to 6 to 3 to 4 keeps the games with stars" | `:706` main of six | `['farm', ..., 'numbers','drop']` |
| 7 | `access.test.ts:711-724` | "Reset progress hides the games opened by points or by stars" | `:717`, `:722` mains | both start with `'farm'` |
| 8 | `src/games/registry.test.ts:6-12` | "lists the nine Home games in board order, all of them playable" | nine playable ids | renamed "ten"; `'farm'` added last |
| 9 | `src/games/run.test.ts:131-141` | shared `table` of "the STUCK table (3.1)", read by "holds the brief’s limits" (`:148`) | nine rows (a type error) | adds `farm: [[3, 30], [3, 40], [4, 50], [4, 60]]` |
| 10 | `run.test.ts:433-435` | "lists the six kit games" | six ids | renamed "seven"; `['builder','farm','math','mixer','numbers','pattern','sorter']` |
| 11 | `src/games/kit/levelRun.test.ts:62-69` | shared `GAME_FOR: Record<SlipGame, ...>`, read by the two STUCK loops (`:366`, `:379`) | six games (a type error) | adds `farm: kitGame({ id: 'farm', meta: meta(14), title: 'Brick Farm', set: () => 'farm:1' })` |
| 12 | `src/games/kit/levelRun.review.test.ts:45-52` | the same shared `GAME_FOR` | six games (a type error) | the same line |
| 13 | `src/screens/homeAccess.test.ts:65-77` | "a new child of 3 to 4: four cards easiest first, ..., 0/27 stickers" | four cards; "0 stars · 0/27 stickers" | renamed "five cards ..., 0/32 stickers"; `['farm','sorter','pattern','letters','escape']`; "0 stars · 0/32 stickers" |
| 14 | `homeAccess.test.ts:79-88` | "at 29 points Color Mixer joins last with the yellow New pill" | five cards; "19 stars · 0/30 stickers" | `['farm', ..., 'mixer']`; "19 stars · 0/35 stickers" |
| 15 | `homeAccess.test.ts:107-115` | `it.each` 5-6 and 7-8: "all nine cards in the registry order and the Color Mixer discovery" | no "Extra play"; "0/40 stickers" | renamed "all ten cards ..."; `expect(listAfter(html, 'Extra play')).toEqual(band === '7-8' ? ['farm'] : [])`; "0 stars · 0/45 stickers" |
| 16 | `homeAccess.test.ts:117-129` | "ages 9 to 10: five main cards, then "Extra play" with four" | four extra, nine cards, "0/40" | renamed "with five"; extra `[..., 'farm']`; 10 cards; "0/45 stickers" |
| 17 | `homeAccess.test.ts:131-137` | "Show on an Extra play game moves it into the main list" | extra `['mixer','pattern','numbers']` | `[..., 'farm']` |
| 18 | `homeAccess.test.ts:139-143` | "Show on Brick Drop at 3 to 4 puts it last" | five cards | `['farm', ..., 'drop']` |
| 19 | `homeAccess.test.ts:177-187` | "Hide on every shown game: the Games heading, the line for grown-ups, ..." | hides the four start games | hides `'farm'` too |
| 20 | `homeAccess.test.ts:198-201` | "a new child of 3 to 4: "Pick a game." and the four titles" | five lines | renamed "five titles"; `'Brick Farm.'` after "Pick a game." |
| 21 | `homeAccess.test.ts:203-210` | "ages 9 to 10: the main list, then Extra play, never a hidden game" | eight titles | `'Brick Farm'` added last |
| 22 | `homeAccess.test.ts:212-215` | "a 7 to 8 child hears all nine titles, as before" | length 9 | renamed "hears the nine main titles, then Brick Farm under Extra play"; length 10, the tenth "Brick Farm" |
| 23 | `homeAccess.test.ts:217-221` | "no game on Home: nothing to read" | hides the four start games | hides `'farm'` too |
| 24 | `src/screens/homeAccess.review.test.ts:83-90` | "Show on Shape Sorter moves it into the main list at its registry place" | extra of three | `['mixer','pattern','numbers','farm']` |
| 25 | `homeAccess.review.test.ts:92-100` | "Hide on an Extra play game ...; the other three stay under Extra play" | three stay; 8 titles | renamed "the other four stay"; `['mixer','sorter','numbers','farm']`; 9 titles |
| 26 | `homeAccess.review.test.ts:102-109` | "Hide on all four Extra play games: no Extra play heading and one list" | hides four | renamed "all five"; hides `'farm'` too |
| 27 | `homeAccess.review.test.ts:111-118` | "Show on all four Extra play games: nine cards in one list" | shows four | renamed "all five ... ten cards"; shows `'farm'` too |
| 28 | `homeAccess.review.test.ts:120-128` | "only Extra play games left: the speaker still shows and reads them" | four extra, four titles | `'farm'` and `'Brick Farm'` added last |
| 29 | `homeAccess.review.test.ts:132-136` | "24 points: Color Mixer has no card yet" | four cards | `['farm','sorter','pattern','letters','escape']` |
| 30 | `homeAccess.review.test.ts:138-145` | "exactly 25 points: Color Mixer joins last with New" | five cards | `['farm', ..., 'mixer']` |
| 31 | `homeAccess.review.test.ts:160-168` | "two games open at once (60 points, no visit)" | six cards | `['farm', ..., 'mixer','numbers']` |
| 32 | `homeAccess.review.test.ts:191-199` | "a star in Brick Drop at 3 points: Brick Drop is on Home, last in rank order" | five cards and titles | `'farm'` and `'Brick Farm'` first |
| 33 | `homeAccess.review.test.ts:210-229` | "7 to 8, then 3 to 4, then 9 to 10: the cards, the discovery, the sticker line and the speaker follow the band" | "0/40", four cards, "0/27", four titles, four extra, "0/40" | "0/45"; `'farm'` first; "0/32"; `'Brick Farm'` first; extra `[..., 'farm']`; "0/45" |
| 34 | `homeAccess.review.test.ts:231-238` | "a Show set at 3 to 4 still counts after a move to 9 to 10" | extra of three | `['sorter','pattern','numbers','farm']` |
| 35 | `src/screens/homeRead.test.ts:29-32` | "is "Pick a game." and then the nine titles" | 9 titles; `TEN_LINES` | renamed "ten titles"; 10; `[...TEN_LINES, 'Brick Farm.']` (`TEN_LINES` stays for the reading tests) |
| 36 | `src/screens/settingsGames.test.ts:94-102` | "ages 3 to 4: "Leo’s games", his points, the next game to open" | "four games" | "five games" |
| 37 | `settingsGames.test.ts:117-121` | "with no game waiting for points it says so" | "four games" | "five games" |
| 38 | `settingsGames.test.ts:122-135` | `it.each` band lines | 7-8 "Every game is open at ages 7 to 8."; 9-10 "four easier games" | 7-8 "At ages 7 to 8, Brick Farm sits under Extra play."; 9-10 "At ages 9 to 10, five easier games sit under Extra play." |
| 39 | `settingsGames.test.ts:148-164` | "what a grown-up sees for Leo, 4, at 29 points" | nine statuses; 9 "By age" | `['Brick Farm','On Home']` first; 10 |
| 40 | `settingsGames.test.ts:320-327` | `it.each` "the question follows "How does my child replay a level?"" | the FAQ answer | the 5.5 answer |
| 41 | `src/screens/settingsGames.review.test.ts:85-99` | "Leo (3 to 4) plays; the grown-up picks Maya (7 to 8)" | "Every game is open at ages 7 to 8." | "At ages 7 to 8, Brick Farm sits under Extra play." |
| 42 | `settingsGames.review.test.ts:103-110` | "24 points: Color Mixer is next at 25" | `rows(html)[4]` | `rows(html)[5]` |
| 43 | `settingsGames.review.test.ts:112-119` | "exactly 25 points: Color Mixer is on Home" | `[4]`, `[5]` | `[5]`, `[6]` |
| 44 | `settingsGames.review.test.ts:121-133` | "175 points and more: no game waits" | "four games"; `slice(4)` | "five games"; `slice(5)` |
| 45 | `settingsGames.review.test.ts:135-141` | "Hide on the next game: it reads "Hidden"" | `[4]`; "four games" | `[5]`; "five games" |
| 46 | `settingsGames.review.test.ts:143-150` | "a star in a waiting game: "On Home, played before"" | `[4]` | `[5]` |
| 47 | `settingsGames.review.test.ts:158-166` | "a hidden game keeps its row in its place: nine rows, Shape Sorter first" | 9 rows; row 0 Shape Sorter | renamed "ten rows, Shape Sorter second"; 10; row 0 `['Brick Farm','On Home']`, row 1 `['Shape Sorter','Hidden']` |
| 48 | `src/screens/logic/screens.test.ts:111-115` | "has the 40 board stickers with unique ids and 5 x 5 art" | 40, 40 | renamed "has the 45 stickers ..."; 45, 45 |
| 49 | `src/games/letters/jumpsProgress.test.ts:268`, `:275-276` | describe "stickers: the fifth chapter gives none, and the book stays at 40"; "has 40 stickers in the book, 4 of them Letter Builder’s" | 40 | describe renamed "... and Letter Builder keeps its four"; "has 45 stickers ..."; 45. Letter Builder's four and no fifth-chapter sticker stay asserted. |
| 50 | `src/screens/logic/stickerBook.review.test.ts:60-65` | "24 points: 27" | 27 | renamed "32"; 32 |
| 51 | `stickerBook.review.test.ts:67-72` | "exactly 25 points: 30" | 30 | "35"; 35 |
| 52 | `stickerBook.review.test.ts:74-80` | "a star in Brick Drop at 3 points ...: 30" | 30 | "35"; 35 |
| 53 | `stickerBook.review.test.ts:84-93` | "3 to 4 has 27; up to 5 to 6 has 40; back to 3 to 4 has 27 again ..." | 28, 40, 28 | renamed "32 ... 45 ... 32"; 33, 45, 33 |
| 54 | `stickerBook.review.test.ts:104-113` | "a new child of 3 to 4: 15 outlines on the Games page ... "0 of 27 stickers"" | "0 of 27"; 15 | renamed "20 outlines ... "0 of 32 stickers""; "0 of 32"; 20 |
| 55 | `stickerBook.review.test.ts:115-126` | "an earned Brick Drop sticker while Brick Drop is hidden" | "1 of 28"; 16 names; "1 of 16 on this page" | "1 of 33"; 21; "1 of 21 on this page" |
| 56 | `stickerBook.review.test.ts:128-134` | "Home and the book give the same numbers after Hide on a start game" | "1 of 25", "1/25" | "1 of 30", "1/30" |
| 57 | `src/screens/logic/stickerBook.test.ts:37-44` | "a new child of 3 to 4 has 27: the 15 stickers of the four start games ..." | 15; four games; 27 | renamed "has 32: the 20 stickers of the five start games ..."; 20; the set adds `'farm'`; 32 |
| 58 | `stickerBook.test.ts:45-56` | `it.each` "at 3 to 4, reaching %i points makes the book %i" | (25, 30) (55, 32) (90, 35) (130, 37) (175, 40) | (25, 35) (55, 37) (90, 40) (130, 42) (175, 45) |
| 59 | `stickerBook.test.ts:58-62` | `it.each` "ages %s have all 40, Extra play games included" | 40 | renamed "all 45"; 45 |
| 60 | `stickerBook.test.ts:71-77` | "the 12 discovery stickers are in every book, also when every game is hidden" | hides nine games | hides `'farm'` too |
| 61 | `stickerBook.test.ts:79-86` | "an earned sticker of a hidden game stays in the book" | total 28 | 33 |
| 62 | `stickerBook.test.ts:88-97` | "Hide takes a game’s unearned stickers out" | total 25 | 30 |
| 63 | `stickerBook.test.ts:99-104` | "Show adds a waiting game’s stickers" | 30 | 35 |
| 64 | `stickerBook.test.ts:106-113` | "Hide at 7 to 8 takes the game out; Show at 9 to 10 changes nothing" | 38, 40 | 43, 45 |
| 65 | `stickerBook.test.ts:115-118` | "no player: the whole set and nothing got" | 40 | 45 |
| 66 | `stickerBook.test.ts:154-159` | "Leo has 29 points, 19 stars and 2 of 30 stickers: his five games ..." | 30; 18 | renamed "2 of 35 stickers: his six games ..."; 35; 23 |
| 67 | `stickerBook.test.ts:161-167` | "the book says "2 of 30 stickers" and draws 18 slots" | "2 of 30"; 18 | renamed with 35 and 23; "2 of 35"; 23 |
| 68 | `stickerBook.test.ts:169-174` | "Home’s line says "19 stars · 2/30 stickers"" | "2/30", "2 of 30" | renamed; "2/35", "2 of 35" |
| 69 | `stickerBook.test.ts:176-184` | ""Every sticker found!" shows when every sticker in the child’s own book is earned" | "27 of 27" | "32 of 32" |

**Unit count: 69 edits** in 14 files: 65 test definitions (some generate one test per band or value) and 4 shared setup constants (rows 1, 9, 11, 12). No assertion is removed or loosened: each keeps its check and counts the new game.

**Journeys (Playwright)** were run the same way: the affected files against the scratch copy, at phone and tablet size. The rows below are the journeys that fail with the change and pass with the edit.

| # | File:line | Test | Asserts today | New assertion |
|---|---|---|---|---|
| 70 | `e2e/age-home.spec.ts:53-62` | "a new child sees four cards easiest first, and the discovery opens Shape Sorter Level 1" | four titles; "0 of 27 stickers" | renamed "five cards"; `'Brick Farm'` first; "0 of 32 stickers" |
| 71 | `age-home.spec.ts:64-67` | "the speaker reads five lines and rings the four cards" | four titles | renamed "six lines ... five cards"; `'Brick Farm'` first |
| 72 | `age-home.spec.ts:77-88` | "five main cards, then "Extra play" with four" | extra of four | renamed "with five"; `'Brick Farm'` last in the Extra play list |
| 73 | `age-home.spec.ts:90-93` | "the ring walks the main list, then Extra play" | nine titles | `'Brick Farm'` added last |
| 74 | `age-home.spec.ts:146-168` | "Show on Brick Drop puts it last on Home; Hide on Shape Sorter ...; By age brings both back" | the two Home lists at `:156` and `:166` | both start with `'Brick Farm'` |
| 75 | `age-home.spec.ts:180-192` | "starting Shape Sorter over names Color Mixer, and Home no longer shows it" | four titles at `:191` | `'Brick Farm'` first |
| 76 | `age-home.spec.ts:194-208` | "the panel fits: every row’s control keeps "By age" on one line" | 9 rows | 10 rows |
| 77 | `e2e/age-review.spec.ts:100-113` | "a move from 7 to 8 down to 3 to 4: the cards, the discovery, the sticker line and the speaker follow at once" | 9 cards, then 4; four titles; "0 of 27" | 10 cards (Brick Farm under Extra play), then 5; `'Brick Farm'` first in the titles and the reading; "0 of 32" |
| 78 | `age-review.spec.ts:115-125` | "a Hide from another tab: the card goes and the speaker skips it" | 9 cards, then 7; seven titles | 10, then 8; `'Brick Farm'` last in the reading |
| 79 | `age-review.spec.ts:129-144` | "a new age in the age panel changes the games panel at once, and Home follows" | "Every game is open at ages 7 to 8."; first row Shape Sorter; four titles | "At ages 7 to 8, Brick Farm sits under Extra play."; first row Brick Farm; `'Brick Farm'` first |
| 80 | `age-review.spec.ts:164-193` | "the reset confirms say games hide again only for a child who would lose one" | four titles at `:192` | `'Brick Farm'` first |
| 81 | `age-review.spec.ts:195-208` | "ages 9 to 10: Show on Shape Sorter moves it into the main list, and the speaker reads it there" | extra of three; nine titles | extra `[..., 'Brick Farm']`; `'Brick Farm'` last in the reading |
| 82 | `age-review.spec.ts:230-237` | "the sticker book’s speaker counts the child’s own book: 0 of 27 at ages 3 to 4" | "0 of 27" twice | renamed "0 of 32"; "0 of 32" twice |
| 83 | `age-review.spec.ts:332-347` | "Settings: every "By age", "Show" and "Hide" label sits on one line" | 27 items | 30 items |
| 84 | `e2e/age-unlock.spec.ts:69-100` | "the card names Color Mixer with its art ...; Back to games finds it last on Home with New" | 5 cards | 6 cards; Color Mixer still last |
| 85 | `e2e/home-read.spec.ts:9-20` | shared `TEN_LINES` (Maya, 7 to 8), read by "the speaker reads the ten lines and rings each card in order" (`:34-56`) and "a tap on a card mid-read opens that game" (`:84-95`) | ten lines | `'Brick Farm.'` added last (it sits under Extra play at 7 to 8); the constant is renamed `HOME_LINES` and the test at `:34` "the speaker reads the eleven lines ..." |
| 86 | `home-read.spec.ts:339-362` | "with the speaker in the row, the sticker line breaks after the stars and keeps "0/40 stickers" together" | "0 stars · 0/40 stickers" | renamed "0/45"; "0 stars · 0/45 stickers" |
| 87 | `e2e/screens-r2.spec.ts:388-396` | "a child with game stickers reads the coming-soon line on Discoveries, not 0 of 12" (run four times by `discoveryCases`) | `/^\d+ of 28 on this page$/` | `/^\d+ of 33 on this page$/` |

**Journey count: 18 edits** in 5 files: 17 test definitions (most run at phone and tablet size; row 87 runs four times) and 1 shared constant (row 85). Like the unit rows, every one only adds Brick Farm where the app now shows it, or raises a count.

**Total: 87 existing-test edits** (69 unit, 18 journeys) in 19 files. If the owner declines the baby chapter, the same rows change with the numbers of 5.4.

Checked and left unchanged on purpose: `e2e/start-level.spec.ts` (its game list is fixed and has no Brick Farm), `e2e/kit-r2.spec.ts` (its own list of six kit games), `e2e/postmerge-kit.spec.ts` (it counts `STICKERS.length`), `e2e/card-moments.spec.ts` and `e2e/solve-burst.spec.ts` (their own maps of nine games; five full-motion solve-burst runs missed their timing under the load of a parallel run, on games this brief does not touch, and all pass with three workers), `e2e/settings-children.spec.ts`, `e2e/frame-short.spec.ts`, `e2e/screens-r2.spec.ts` apart from row 87, `e2e/routes.spec.ts`, `e2e/fixes.spec.ts`, `e2e/shell.spec.ts`, `e2e/mixer.spec.ts`, `e2e/solved-moment.spec.ts`, `e2e/help-support.spec.ts`, `e2e/settings.spec.ts`, `e2e/grownups.spec.ts`, `e2e/postmerge-letters.spec.ts` and `e2e/age-routes.spec.ts`: they pass with the change. The other 35 journey files (one game each, or the account and Break screens) were not run; a search shows that none reads Home's cards, the sticker totals, the games panel or the FAQ. The full `npm run test:e2e` after the build still runs every one (section 12).

### 9.2 New tests, per item

Test work runs on its own agent per code batch (Opus 5.5 at xhigh), separate from the agents that write the code, and a second Opus xhigh agent reviews the tests of batch B (the content generator and the player are large-tier). Behaviour, not internals; the only fakes are the outside edges (`fetch`, `security`, `AudioContext`, the clock).

**Item 1, name and registry** (`src/games/farm/meta.test.ts`): the entry's id, title, sub, noun, route; the art pieces inside 56x44; 14 levels split exactly into chapters 3, 3, 3, 3, 2 with their titles and notes; `bandStart` 6 for 7 to 8 and 9 to 10 and none below.

**Item 2, the play loop** (`puzzles.test.ts`, `play.test.ts`, `copy.test.ts`):
- Every level over 200 seeds: 6 puzzles; the form and choice count of 2.3; targets from the pool and distractors from their column, all different; every pool animal a target at least once (4-animal pools: two twice); no neighbouring twins, first and last included; positions spread (2.4); Level 10 holds each target's look-alike; Level 11 has no same-first-letter word; Level 12 has one when the alphabet allows; Level 13 holds the mother and her look-alike (chick: duck); same seed, same puzzles; Meet levels in the table's order whatever the seed.
- Errors: a level or puzzle number out of range throws; an unknown id throws.
- `judge`: right and wrong with the tapped id as the key.
- The steps of 3.2 for each of its 11 events and the four setting pairs (table-driven); `revealMs` between 600 and 4500 and equal to the steps plus gaps plus 300; `speakerShown` for every form and pair.
- The help line for play, slip, solved and the Sounds-off Listen line; Read's "That word is".
- The target ring after the second wrong tap at 3 to 4 and 5 to 6, never at 7 to 10, and not after one; Meet never shows the offer and holds the time.
- Copy: every line within 44 characters, no em or en dash, no exclamation, curly apostrophes; every `VOICE_LINES` text equals the copy function that shows it.
- Stuck and stars (also in `play.test.ts`): `STUCK.farm` at the limit and one below for each band; the star rule at 1, 2, 4 and 5 slips; a Meet level always gives 3 stars.

**Item 3, audio** (`audio.test.ts`, `src/shared/clips.test.ts`, `src/shared/unlockAudio.test.ts`, `scripts/farm-audio.test.ts`):
- Manifest: every `VOICE_LINES` id has a `voice-<id>.m4a` file and a manifest entry whose `textHash` matches today's text (copy changed without recording fails); every animal has its sound; voice 0.3 to 5 s, sounds 0.9 to 2.5 s; loudness within 1.5 LU of -18 and peak at or below -1 dBFS; each file starts with an MP4 `ftyp` box and holds an `mp4a` track; all files under 1.1 MB together; `clipsFor(level)` holds only that level's animals plus the shared lines.
- Player: order and gaps; a step of a channel that is off is left out with its gap; `onStep` in order and `onEnd` exactly once for done, cut (a new call) and stopped; the 500 ms watchdog ends a run with no audio events; a clip that failed to decode is skipped; no `AudioContext` (node) still runs the timers; at most 64 decoded clips are kept; `stopClips` on a hidden page.
- Unlock: resumes on `pointerup`, `touchend` and `keydown`, removes its listeners once running, does nothing with both settings off.
- Scripts, with a fake fetch and a fake key reader: the request goes only to the interactions URL with the key only in `x-goog-api-key`; the key is never in a logged string, the argv of a child process or its environment; 429 and 5xx retry with the next seed, other errors stop without echoing the request; a recording whose last 50 ms are loud is retried; the cache name changes with text, style, voice or model; the recipe has 12 entries, each file's hash, lengths that give 0.9 to 2.5 s, and copies of at least 1; the gain is target minus measured, and a clip the gate cannot read uses its loudest 400 ms.

**Item 4, the art** (`src/games/farm/art.test.ts`): 18 grids of 12 rows x 16 characters, legend characters only; no two grids equal; every distinguishing feature of 4.2 present by colour and place (for example the cow's pink muzzle cells in its head, the pig's two black nostrils at its front edge, the donkey's two grey columns at least 3 tall above its head, the turkey's blue head and its fan of orange, red and yellow); each baby has fewer filled cells than its mother; brick runs of 4 or less with the odd-row offset; black is under 30% of every animal's filled cells (the lamb has the most, 28%).

**Item 5, age and access** (`src/games/farm/access.test.ts`): Brick Farm's access per band (open, open, extra, extra; why `age`), rank 1 and weight 1; never waiting, never in `openedBy`, never New; Home at 7 to 8 shows one Extra play card and its speaker reads it last; the five farm stickers map to the five chapters and award on Levels 3, 6, 9, 12 and 14; the book totals of 5.3 for each band; with Hide, Brick Farm's route goes Home and its unearned stickers leave the book.

**Item 6, the screens** (`src/games/farm/screens.test.ts`, server-rendered with a test store): every form's markup and group name; the card and tile names of 6.6; the name row hidden in play and shown after the reveal; the speaker's name, `pressed` while a sequence plays, and its absence by 3.2; Meet holds the time; the controls slot heights for Read; the finished state's empty stage; `PlayScreen` without the new `speaker` fields, and `ChoiceRow` without `lead`, render exactly today's markup.

### 9.3 New journeys (Playwright)

`e2e/audio.ts`: an `AudioContext` stub installed before the page loads, which records each buffer started (its url and start time) and fires `ended` from the manifest length; like `e2e/speech.ts`. A "solve like a child" helper `solveFarmPuzzle(page)` in `e2e/app.ts` reads the target from the help line (Find, Mother, Baby), the stage's image name (Read) or the stub's last played sound (Listen), and taps by accessible name.

`e2e/farm.spec.ts` (phone and tablet unless tagged):
- A new child of 3 to 4: Brick Farm is the first card; it opens `#/game/farm/1`; four Meet taps play `name-<a>` then `sound-<a>` 250 ms apart (the stub's log); the level card shows "You finished Level 1", 3 stars, "4 puzzles, no slips."; Play Level 2.
- Level 2: the prompt `find-<a>` plays about 300 ms after the puzzle shows; a card tap during it does nothing; a wrong tap logs the tapped name, then the prompt, and the help line goes "That is the {x}." and back; the second wrong tap rings the right card; the third brings the offer and `line-offer` on the speaker; New puzzle brings a different puzzle. **@phone-only**
- Level 3 with Sounds off: the help line reads "Who says {moo}?" and `who-<a>` plays; with Voice off only the sound plays; with both off there is no speaker and the puzzle still solves by tapping. **@phone-only**
- A child of 7 to 8: Home shows "Extra play" with Brick Farm, which opens Level 7.
- Reduced motion: the talk shows the ring and no scale; the solve runs `bw-hop-fade`.
- Fit: on the phone and the tablet four cards fit with no scroll; @phone-only at 375x667 too.
- The last level gives the game-done card, then the finished state on a later visit.

`e2e/farm-audio.spec.ts` (phone only): with the real `AudioContext`, every clip url of the manifest fetches with status 200 and decodes; after the first tap the context is `running`.

### 9.4 Edge cases each owner covers

| Case | Expected | Where tested |
|---|---|---|
| Sounds off | Listen speaks "Who says moo?"; reveals speak the name only; the speaker shows | `play.test.ts`, `farm.spec.ts` |
| Voice off | Find plays the sound as its prompt; Read, Mother and Baby have no speaker; no spoken line anywhere | `play.test.ts`, `farm.spec.ts` |
| Both off | no audio, no speaker, help line text, Meet solves after 600 ms | `play.test.ts`, `screens.test.ts`, `farm.spec.ts` |
| Reduced motion | ring for the talk, hop fade, the kit's still confetti | `farm.spec.ts` |
| Quick double taps | one reveal, one solve and one record (the kit's round token and `ChoiceRow`); a double tap on Next acts once (kit) | `play.test.ts`, `farm.spec.ts` |
| A tap during the first prompt | ignored, no slip | `play.test.ts`, `farm.spec.ts` |
| A wrong tap, then the right one at once | the right reveal cuts the slip's audio; one slip counted | `play.test.ts` |
| A clip fails to load | it is left out; the reveal still solves; the help line text shows | `clips.test.ts`, `play.test.ts` |
| A slow network | puzzle 1's prompt waits up to 3 s, then plays only from the speaker | `play.test.ts` |
| The page goes hidden mid-reveal | audio stops; the solve still happens on the timer | `play.test.ts` |
| Leaving mid-reveal | audio stops; nothing is recorded; the puzzle comes back | `play.test.ts` |
| Every band | start levels 1, 1, 7, 7; STUCK rows; the target ring at 3 to 6 only; the offer cue at 3 to 4 | `meta.test.ts`, `play.test.ts` |
| A grown-up hides Brick Farm | its route goes Home (age-split 8.1), its unearned stickers leave the book | `src/games/farm/access.test.ts` |

---

## 10. Security and privacy

The app stays local: no new storage key, no schema change (Brick Farm's runs are a new game id under `games`, which `sanitize` already keys by string), no runtime call to any other origin (the clips are the app's own hashed assets). The new risk is the build-time key. A focused review runs before the PR is marked ready: a separate Opus 5.5 agent at xhigh, `/security-review` on the branch plus these checks, with critical and high findings fixed first.

1. **The key:** read only through `execFile` with no shell from the Keychain item `gemini-api-key`; held in memory; never logged, printed, cached, written, in a URL, in argv or in a child's environment; sent only in the `x-goog-api-key` header over HTTPS to `generativelanguage.googleapis.com`; error output never shows request headers.
2. **The repo:** `scripts/.voice-cache` and `scripts/.farm-review` are git-ignored; no key or token in `clips.json`, `SOURCES.md` or the scripts; gitleaks passes on every new file. If gitleaks flags a binary `.m4a`, the builder stops and asks the owner; no allow rule is added without the owner.
3. **Inputs:** the scripts read only the owner's raw files (hash-checked) and the API's audio; ffmpeg runs with argument arrays, never a shell string.
4. **The app:** `clips.ts` fetches only urls from `import.meta.glob`; it never builds a url from input; decoded audio is never put into the DOM.
5. **OWASP Top 10 for web:** A02 cryptographic failures and secrets (item 1), A05 security misconfiguration (items 2 and 4), A08 software and data integrity (the raw-file hashes and the text hashes).

---

## 11. Open questions for the owner (recommended answer first)

1. **The name.**
   - **Brick Farm (recommended):** two words, one of the "Brick" family, and the art is a farm of bricks.
   - Farm Sounds: says the hearing half only.
   - Farm Friends: warmer, less concrete.
2. **Prompts that play by themselves** (section 0).
   - **Yes, in Brick Farm only (recommended):** the prompt plays 300 ms after each puzzle appears, which always follows the child's own tap. A child who cannot read needs to hear the question.
   - No: the child taps the speaker first. Most children of 3 will not find it, and Find and Listen then become guessing.
3. **The Find and Listen levels, beyond your words.**
   - **Approve them (recommended):** Meet stays the start of every set, and Find and Listen give the levels a right answer, stars, stickers and points.
   - Meet only: three short levels with no wrong answer; the game teaches no recall and every level gives 3 stars.
4. **The baby chapter.**
   - **Build it now as chapter 5, Levels 13 and 14 (recommended):** it gives children of 5 to 10, who start at Level 7, new words to learn. 6 brick babies, 24 voice clips, 1 sticker.
   - Later: it goes after Level 12 whenever it is built, so no saved level moves.
   - Never: 12 levels, 4 chapters (5.4).
5. **Brown and grey animals.**
   - **Use the existing dark tones as faces, tan and grey (recommended):** a tan horse, dog ear and turkey, a grey cat and donkey; no new colour value or token (4.1).
   - Strict 10 brick colours: the horse orange like the dog, the dog's ear and the turkey's body orange, the donkey and the cat white; they look less like themselves, and two animals of set 2 share a colour.
6. **Brick Farm's place on Home at ages 3 to 4.**
   - **First, as the easiest game (recommended):** new children meet the gentlest game first; existing children see every card move down one place, once.
   - Fifth, after the four games they know: no known card moves, but the rank no longer means "easiest first".
7. **Stickers.**
   - **Five Brick Farm stickers, one per chapter (recommended):** the book becomes 45 (32 at the start of 3 to 4); 22 of the 69 unit-test edits exist only for the sticker totals.
   - No stickers: the book stays at 40 and 27 and those 22 edits go, but a child finishing a Brick Farm chapter gets nothing on the card.

---

## 12. Done when

- Brick Farm is on Home: first at 3 to 4, last at 5 to 6, under Extra play at 7 to 10, with its duck art; its route plays the current level, and the finished state shows after the last level.
- All 14 levels (12 without chapter 5) play as section 2: Meet, Find, Listen, Read, Mother and Baby, with the reveal, the gentle slip, the target ring at 3 to 6, the stuck offer, stars, the chapter stickers, the small burst, the hop, the level card and the game-done card.
- The 88 clips (64 without chapter 5) are in `src/games/farm/audio/` with `clips.json` and `SOURCES.md`, made by the two scripts from the recipe, the hashes and `VOICE_LINES`; the owner has approved the reel; every clip meets 3.3 and 3.4; the total is under 1.1 MB.
- Sounds and Voice behave as the 3.2 table on iPhone and iPad Safari; the first prompt plays after the Home card tap on iOS.
- The 18 animals (12 without chapter 5) match the approved `FarmAnimals` sheet; every child control is 54 pt or more; reduced motion follows 4.4.
- `access.ts` holds the 5.1 table; the sticker book, Home, Settings and Help show the 5.3 and 5.5 numbers and copy.
- The boards of section 7 render at 390x844, 375x667 (`FarmShort`) and 834x1194 with no clipped text, and the app matches them.
- No new colour token, font, radius or gradient; no emoji; no em or en dash in copy, clip texts, code or boards.
- The edits in 9.1 are the only changes to existing tests; every new test of 9.2 and 9.3 exists and passes.
- `npm test`, `npm run typecheck`, `npm run build` and the full `npm run test:e2e` pass after the merge, with the real counts reported. The commit gate is never bypassed.
- The security review of section 10 is done and its critical and high findings are fixed before the PR is marked ready.
- Real device checks still owed and listed for the owner: iPhone and iPad Safari for the first prompt after the Home tap, the sound levels on the device speaker, Sounds off and Voice off; real VoiceOver on the cards and the speaker; a child of 3 or 4 trying Levels 1 to 3.
