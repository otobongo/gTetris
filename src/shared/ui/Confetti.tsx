import type { CSSProperties } from 'react';
import { rng } from '../rng';
import { cx } from './cx';
import type { BrickColor } from './palette';

/** Which card is celebrating (decision 3): a level's fourth puzzle, or the last level's. */
export type CelebrateKind = 'level' | 'game';

/**
 * Every burst: the two cards' (decision 3), and the small one from the board on a puzzle solve (owner,
 * 2026-12-11). Only the cards take `celebrate`; the solve burst comes from useSolveBurst (SolveBurst.tsx).
 */
export type ConfettiKind = CelebrateKind | 'solve';

/**
 * The brick colours a piece can take. Purple, white and black are left out: they vanish on the
 * purple scrim or read as holes.
 */
export const CONFETTI_COLORS = ['red', 'yellow', 'green', 'blue', 'orange', 'pink', 'teal'] as const satisfies readonly BrickColor[];

type Range = readonly [number, number];

/**
 * Every value of the burst (brief item 3), so the tests and the canvas read the same numbers. The solve burst
 * is half the level card's in pieces (12) and two thirds in time (720 ms, the last piece done by 800 ms), with
 * shorter flights, so the level card's burst still reads as the bigger moment. Its still pieces sit on a lower
 * arc that stays over the board (lift, overhang).
 */
export const CONFETTI = {
  level: { seed: 31, two: 17, one: 7, duration: 1200, delay: [0, 120], rise: [110, 180], drift: [40, 170], fall: [280, 380], stillTwo: 10, stillOne: 4 },
  game: { seed: 47, two: 28, one: 12, duration: 1600, delay: [0, 160], rise: [150, 240], drift: [60, 220], fall: [320, 440], stillTwo: 14, stillOne: 6 },
  solve: { seed: 243, two: 8, one: 4, duration: 720, delay: [0, 80], rise: [56, 104], drift: [16, 72], fall: [150, 220], stillTwo: 6, stillOne: 2, lift: [16, 52], overhang: 0 },
} as const satisfies Record<ConfettiKind, {
  seed: number;
  two: number;
  one: number;
  duration: number;
  delay: Range;
  rise: Range;
  drift: Range;
  fall: Range;
  stillTwo: number;
  stillOne: number;
  /** The still arc's height and overhang, when the kind has its own (else CONFETTI_SHAPE's). */
  lift?: Range;
  overhang?: number;
}>;

/** Shared by both kinds: where a piece starts, how far it turns, and the still arc under reduced motion. */
export const CONFETTI_SHAPE = {
  /** A piece starts this far below the card's top edge, hidden behind the card. */
  startBelow: 12,
  /** Start x, as a share of the card's width either side of its centre: the middle 60 %. */
  startSpread: 0.3,
  turn: [180, 540] as Range,
  /** Still pieces: height above the card's top edge, how far past each side of the card, and the tilt. */
  lift: [24, 96] as Range,
  overhang: 24,
  tilt: [-30, 30] as Range,
  /** The layer leaves the DOM this long after the last piece can end. */
  linger: 100,
} as const;

/** The still arc of a kind: its own lift and overhang, or the cards' shared ones. */
const arcOf = (kind: ConfettiKind) => {
  const spec = CONFETTI[kind];
  return {
    lift: 'lift' in spec ? spec.lift : CONFETTI_SHAPE.lift,
    overhang: 'overhang' in spec ? spec.overhang : CONFETTI_SHAPE.overhang,
  };
};

/** A piece in flight. Lengths are frame px; `x0` is a share of the card's width from its centre line. */
export interface FlyingPiece {
  still: false;
  color: BrickColor;
  studs: 1 | 2;
  x0: number;
  delay: number;
  duration: number;
  /** Height of the peak above the start, reached at 35 % of the time. */
  rise: number;
  /** Signed: away from the card's centre line. */
  drift: number;
  /** Drop from the peak by the end. */
  fall: number;
  /** Signed, in degrees. */
  turn: number;
}

/** A still piece under reduced motion. `x` is a share of half the card's width plus the overhang (-1 to 1). */
export interface StillPiece {
  still: true;
  color: BrickColor;
  studs: 1 | 2;
  x: number;
  /** Height above the card's top edge. */
  lift: number;
  tilt: number;
  duration: number;
}

export type ConfettiPiece = FlyingPiece | StillPiece;

const round = (n: number) => Math.round(n * 100) / 100;

/** Reduced motion, read when a burst starts. No matchMedia in the page means full motion. */
export const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

/**
 * The pieces of one burst, from a fixed seed, so every card of a kind draws the same burst and the counts
 * and ranges can be tested. `still` gives the reduced-motion arc instead.
 */
export function confettiPieces(kind: ConfettiKind, still: boolean): ConfettiPiece[] {
  const spec = CONFETTI[kind];
  const rand = rng(spec.seed + (still ? 1000 : 0));
  const pick = ([lo, hi]: Range) => round(lo + rand() * (hi - lo));
  const color = () => CONFETTI_COLORS[Math.floor(rand() * CONFETTI_COLORS.length)];

  // the one-stud pieces spread evenly through the two-stud ones, so each size is seen across the burst
  const twos = still ? spec.stillTwo : spec.two;
  const ones = still ? spec.stillOne : spec.one;
  const count = twos + ones;
  const oneAt = new Set(Array.from({ length: ones }, (_, i) => Math.floor(((i + 0.5) * count) / ones)));
  const studs = (i: number): 1 | 2 => (oneAt.has(i) ? 1 : 2);

  if (still) {
    return Array.from({ length: count }, (_, i): StillPiece => {
      // evenly across the arc with a small wobble, never past either end
      const x = round(Math.max(-1, Math.min(1, -1 + (2 * i) / (count - 1) + (rand() - 0.5) * 0.06)));
      const [lo, hi] = arcOf(kind).lift;
      return {
        still: true,
        color: color(),
        studs: studs(i),
        x,
        lift: round(lo + (hi - lo) * (1 - x * x)),
        tilt: pick(CONFETTI_SHAPE.tilt),
        duration: spec.duration,
      };
    });
  }

  return Array.from({ length: count }, (_, i): FlyingPiece => {
    const spread = CONFETTI_SHAPE.startSpread;
    const x0 = round(-spread + rand() * spread * 2);
    // away from the centre line; a piece right on it takes the side its index gives
    const away = x0 === 0 ? (i % 2 ? 1 : -1) : Math.sign(x0);
    return {
      still: false,
      color: color(),
      studs: studs(i),
      x0,
      delay: Math.round(pick(spec.delay)),
      duration: spec.duration,
      rise: pick(spec.rise),
      drift: away * pick(spec.drift),
      fall: pick(spec.fall),
      turn: (rand() < 0.5 ? -1 : 1) * pick(CONFETTI_SHAPE.turn),
    };
  });
}

/** How long the layer stays, from the card opening: the longest delay, one flight and a little more. */
export function confettiLifeMs(kind: ConfettiKind, still: boolean): number {
  const spec = CONFETTI[kind];
  return (still ? 0 : spec.delay[1]) + spec.duration + CONFETTI_SHAPE.linger;
}

export interface ConfettiProps {
  kind: ConfettiKind;
  /** Reduced motion: still pieces that fade in and out. */
  still: boolean;
  /** The card's (or the board's) top edge and width, in px within the layer. */
  top: number;
  width: number;
  /**
   * The board's centre line, in px from the layer's left edge (the solve burst). Leave it out for a card,
   * which is always centred in its scrim.
   */
  center?: number;
}

type Vars = CSSProperties & Record<`--${string}`, string>;

/**
 * Brick confetti behind the level card (decision 3). The scrim's first child: it never takes a tap and
 * screen readers never meet it. Pieces start hidden behind the card's top edge and fly out past its sides.
 *
 * The solve burst (kind 'solve') is the same pieces in a `bw-solveburst` layer behind the whole play frame:
 * they start hidden behind the board's top edge, centred on `center`, and pop out above it.
 */
export function Confetti({ kind, still, top, width, center }: ConfettiProps) {
  const pieces = confettiPieces(kind, still);
  const half = width / 2;
  const { overhang } = arcOf(kind);
  const solve = kind === 'solve';
  const layer: Vars | undefined = solve ? { '--cx': `${round(center ?? half)}px` } : undefined;
  return (
    <div className={solve ? 'bw-solveburst' : 'bw-confetti'} style={layer} aria-hidden="true">
      {pieces.map((p, i) => {
        const style: Vars = p.still
          ? {
              '--x0': `${round(p.x * (half + overhang))}px`,
              '--top': `${round(top - p.lift)}px`,
              '--r': `${p.tilt}deg`,
              '--t': `${p.duration}ms`,
            }
          : {
              '--x0': `${round(p.x0 * width)}px`,
              '--top': `${round(top + CONFETTI_SHAPE.startBelow)}px`,
              '--x': `${p.drift}px`,
              '--y': `${-p.rise}px`,
              '--fall': `${p.fall}px`,
              '--r': `${p.turn}deg`,
              '--d': `${p.delay}ms`,
              '--t': `${p.duration}ms`,
            };
        return <span key={i} className={cx('bw-confetti__piece', p.studs === 1 && 'is-one', p.still && 'is-still')} data-brick={p.color} style={style} />;
      })}
    </div>
  );
}
