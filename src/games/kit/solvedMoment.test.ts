/**
 * The solved moment in the kit games (P1 brief item 4): the frame carries `is-solved` only once a puzzle is
 * solved, each game hops its own solved bricks from it, and every speaker says the game's solved line once
 * solved (Color Mixer: the line first, then the colour fact). Brick Escape's and Brick Drop's new lines are
 * checked here too, since they replace the move and brick counts.
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { AGE_BANDS } from '../../shared/progress';
import { helpLine as builderHelp, speechOf as builderSpeech, titleLine } from '../builder/copy';
import { GAME as BUILDER } from '../builder/game';
import { helpLines as dropHelp, playSpoken, solvedLine as dropSolved } from '../drop/puzzles';
import { solvedLine as mathSolved, spokenHelp } from '../math/copy';
import { MATH } from '../math/game';
import { chip, helpSolved as mixerSolved } from '../mixer/copy';
import { GAME as MIXER } from '../mixer/game';
import { speechOf as mixerSpeech, startState, tapChoice, tapPaint, viewOf, type MixState } from '../mixer/play';
import type { Puzzle as MixerPuzzle } from '../mixer/puzzles';
import { solvedLine as numbersSolved, spokenText as numbersSpoken } from '../numbers/copy';
import { NUMBERS } from '../numbers/game';
import { helpSolved as patternSolved } from '../pattern/copy';
import { GAME as PATTERN } from '../pattern/game';
import { spokenFor } from '../pattern/play';
import { SOLVED_LINE } from '../slide/puzzles';
import type { LevelRunApi } from './levelRun';
import { PlayScreen } from './PlayScreen';
import { LEVEL_CARD_DELAY_MS } from '../../shared/ui';

const noop = () => {};
const run = (phase: LevelRunApi<null>['phase']): LevelRunApi<null> => ({
  phase,
  level: 2,
  puzzleNo: 0,
  puzzle: null,
  band: '5-6',
  dots: { solved: 1, at: 2 },
  offer: false,
  shared: null,
  slip: noop,
  progress: noop,
  hold: noop,
  solve: noop,
  swap: noop,
  next: noop,
  hint: null,
  card: null,
  round: 0,
  finish: null,
  slot: phase === 'play' ? 'controls' : 'next',
});
const frameClass = (phase: LevelRunApi<null>['phase'], className = 'mix-screen') => {
  const html = renderToStaticMarkup(
    createElement(PlayScreen<null>, {
      run: run(phase),
      className,
      speaker: { label: 'Hear the question', text: 'Can you make green?' },
      line: 'Tap the paint that makes green.',
      lineStyle: 'help',
      top: null,
      children: null,
      controls: null,
    }),
  );
  return /class="(bw-screen__frame[^"]*)"/.exec(html)![1];
};

describe('the kit frame marks the solved moment', () => {
  it('has is-solved in the solved and done phases only, after the game’s own class', () => {
    expect(frameClass('play')).toBe('bw-screen__frame bw-screen__frame--standard bw-play mix-screen');
    expect(frameClass('solved')).toBe('bw-screen__frame bw-screen__frame--standard bw-play mix-screen is-solved');
    expect(frameClass('done')).toBe('bw-screen__frame bw-screen__frame--standard bw-play mix-screen is-solved');
  });

  it('works for a game with no class of its own', () => {
    expect(frameClass('solved', '')).toBe('bw-screen__frame bw-screen__frame--standard bw-play is-solved');
  });
});

/** Every puzzle of every level a kit game can deal, at every band. */
function* everyPuzzle<P>(game: { meta: { levelCount: number }; puzzle: (level: number, n: number, ctx: { seed: number; band: (typeof AGE_BANDS)[number] }) => P }) {
  for (const band of AGE_BANDS)
    for (let level = 0; level < game.meta.levelCount; level++) for (let n = 0; n < 4; n++) yield game.puzzle(level, n, { seed: 7 + level, band });
}

/** The state a Mixer puzzle is in once the child gets it right. */
function solvedMix(p: MixerPuzzle): MixState {
  if (p.form === 'guess') return tapChoice(p, startState(p), p.answer).state;
  for (const a of p.shelf) {
    const one = tapPaint(p, startState(p), a).state;
    if (one.solved) return one;
    for (const b of p.shelf) {
      const two = tapPaint(p, one, b).state;
      if (two.solved) return two;
    }
  }
  throw new Error('no solve');
}

describe('every speaker says its solved line once solved', () => {
  it('Color Mixer: the solved line, then the colour fact, in place of the question', () => {
    let seen = 0;
    for (const p of everyPuzzle(MIXER)) {
      const s = solvedMix(p);
      const said = mixerSpeech(chip(p).text, viewOf(p, s));
      expect(said.startsWith(`${mixerSolved(p)} `), said).toBe(true);
      expect(said).not.toContain(chip(p).text);
      // before the solve the question still leads
      expect(mixerSpeech(chip(p).text, viewOf(p, startState(p)))).toBe(chip(p).text);
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });

  it('Color Mixer: the solved line is the one the help line shows', () => {
    for (const p of everyPuzzle(MIXER)) expect(viewOf(p, solvedMix(p)).help).toBe(mixerSolved(p));
  });

  it('Number Line-up: the solved line alone', () => {
    for (const p of everyPuzzle(NUMBERS)) expect(numbersSpoken(p, 'any help line', true)).toBe(numbersSolved(p));
  });

  it('Brick Calculator: the solved line alone, whatever help was showing', () => {
    for (const p of everyPuzzle(MATH)) for (const help of ['start', 'slip', 'full'] as const) expect(spokenHelp(p, true, help)).toBe(mathSolved(p));
  });

  it('Pattern Train: the train with its answer, then the solved help line', () => {
    for (const p of everyPuzzle(PATTERN)) expect(spokenFor(p, true).endsWith(` ${patternSolved(p.answer)}`)).toBe(true);
  });

  it('Picture Builder: the title line, then the solved line', () => {
    for (const p of everyPuzzle(BUILDER)) {
      const solved = builderHelp(p, { view: 'hidden', wrong: 0, solved: true });
      expect(builderSpeech(titleLine(p, 'hidden'), solved).endsWith(solved)).toBe(true);
    }
  });

  it('Brick Escape cheers with no move count, and its speaker reads the same line', () => {
    expect(SOLVED_LINE).toBe('All the bricks are out!');
    expect(SOLVED_LINE).not.toMatch(/\d|move/i);
  });

  it('Brick Drop cheers the puzzle’s goal rows, one row in the singular, and its speaker says it', () => {
    expect(dropSolved(3)).toBe('You cleared 3 rows!');
    expect(dropSolved(1)).toBe('You cleared 1 row!');
    expect(dropSolved(12)).toBe('You cleared 12 rows!');
    expect(dropHelp('solved', 0, false, 3)).toEqual(['You cleared 3 rows!']);
    expect(playSpoken(dropHelp('solved', 0, false, 3), 3, 'Use the buttons.')).toBe('You cleared 3 rows!');
    // other phases do not use the rows
    expect(dropHelp('paused', 0, false, 3)).toEqual(['Paused. Press any button to play.']);
    expect(dropHelp('playing', 0, false, 3)).toEqual([]);
  });

  it('only Escape and Drop gain an exclamation; the lines have no dashes', () => {
    for (const line of [SOLVED_LINE, dropSolved(3)]) {
      expect(line.match(/!/g)).toHaveLength(1);
      expect(line).not.toMatch(/[–—]/);
    }
  });
});

describe('each game hops its own solved bricks', () => {
  const css = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const reducedOf = (text: string) => text.slice(text.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
  const HOPS: [string, string][] = [
    ['../mixer/mixer.css', '.bw-play.is-solved .mix-bowl'],
    ['../numbers/numbers.css', '.bw-play.is-solved .num-well__towers'],
    ['../math/calc.css', '.bw-play.is-solved .calc-frames'],
    ['../builder/builder.css', '.bw-play.is-solved .pb-board'],
    ['../slide/slide.css', '.esc.is-solved .esc-board'],
    ['../drop/drop.css', '.drop-frame.is-solved .drop-well'],
  ];

  it.each(HOPS)('%s: %s runs bw-hop for 320 ms, once, with no fill', (file, sel) => {
    const text = css(file);
    const full = text.slice(0, text.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(full).toContain(`${sel} { animation: bw-hop 320ms; }`);
    expect(reducedOf(text)).toContain(`${sel} { animation: bw-hop-fade 300ms linear; }`);
  });

  it('Pattern Train hops the finished train right away on a solve (no car arrives then), never the leaving ghost', () => {
    const text = css('../pattern/pattern.css');
    expect(text).toContain('.bw-play.is-solved .pat-train:not(.pat-ghost) { animation: bw-hop 320ms; }');
    expect(reducedOf(text)).toContain('.bw-play.is-solved .pat-train:not(.pat-ghost) { animation: bw-hop-fade 300ms linear 150ms; }');
  });

  /*
   * Decision 3 and brief section 0: the solved hop and the card's confetti never run at the same time. On the
   * fourth solve the card opens LEVEL_CARD_DELAY_MS after the frame gets is-solved, so every hop, with any delay
   * it has, must be over by then, in full motion and under reduced motion.
   */
  it('every hop, delay included, is over before the level card opens, so it never runs with the confetti', () => {
    const tokens = css('../../styles/tokens.css');
    const token = (name: string) => {
      const m = new RegExp(`${name}:\\s*([\\d.]+)ms`).exec(tokens);
      if (!m) throw new Error(`no ${name} in tokens.css`);
      return Number(m[1]);
    };
    const ms = (t: string): number => {
      if (t.startsWith('calc(')) {
        const inner = t.slice(5, -1).replace(/var\((--[\w-]+)\)/g, (_, n: string) => `${token(n)}ms`);
        return inner.split('+').reduce((sum, part) => sum + ms(part.trim()), 0);
      }
      return t.endsWith('ms') ? Number(t.slice(0, -2)) : Number(t.slice(0, -1)) * 1000;
    };
    const TIME = /calc\((?:[^()]|\([^()]*\))*\)|\b[\d.]+m?s\b/g;
    let hops = 0;
    for (const file of ['../mixer/mixer.css', '../numbers/numbers.css', '../math/calc.css', '../builder/builder.css', '../slide/slide.css', '../drop/drop.css', '../pattern/pattern.css']) {
      for (const [, value] of css(file).matchAll(/animation:\s*([^;]+);/g)) {
        // the animation list's entries, split at top-level commas only
        const entries: string[] = [];
        let depth = 0;
        let at = 0;
        for (let i = 0; i < value.length; i++) {
          if (value[i] === '(') depth++;
          else if (value[i] === ')') depth--;
          else if (value[i] === ',' && depth === 0) {
            entries.push(value.slice(at, i).trim());
            at = i + 1;
          }
        }
        entries.push(value.slice(at).trim());
        for (const entry of entries.filter((e) => /^bw-hop(-fade)?\b/.test(e))) {
          const [duration, delay = '0ms'] = entry.match(TIME) ?? [];
          expect(duration, `${file}: ${entry}`).toBeDefined();
          expect(ms(duration!) + ms(delay), `${file}: ${entry}`).toBeLessThanOrEqual(LEVEL_CARD_DELAY_MS);
          hops++;
        }
      }
    }
    expect(hops).toBeGreaterThanOrEqual(14);
  });

  it('under reduced motion every opacity dip keeps its 300 ms past the global 0.01 ms rule', () => {
    const ui = reducedOf(css('../../shared/ui/ui.css'));
    expect(ui).toMatch(/\.esc\.is-solved \.esc-board,\s*\.drop-frame\.is-solved \.drop-well \{ animation-duration: 300ms !important; \}/);
    for (const [file, sel] of HOPS.slice(0, 4)) expect(reducedOf(css(file)), file).toContain(`${sel} { animation-duration: 300ms !important; }`);
    expect(reducedOf(css('../pattern/pattern.css'))).toContain('.bw-play.is-solved .pat-train:not(.pat-ghost) { animation-duration: 300ms !important; }');
  });
});
