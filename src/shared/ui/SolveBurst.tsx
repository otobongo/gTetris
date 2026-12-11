import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Confetti, confettiLifeMs, prefersReducedMotion } from './Confetti';

/** The screen frame a solve burst is drawn in (Screen.tsx). Game frames are positioned and isolated (ui.css). */
export const BURST_FRAME = '.bw-screen__frame';

/** Where a board sits in its frame, in the frame's own px: its top edge, its left edge and its width. */
export interface BoardBox {
  top: number;
  left: number;
  width: number;
}

/** The few layout fields boardBox reads, so a test page can hand in plain objects. */
interface Laid {
  offsetTop?: number;
  offsetLeft?: number;
  offsetWidth?: number;
  offsetParent?: Element | null;
  clientTop?: number;
  clientLeft?: number;
  getBoundingClientRect?: () => { top: number; left: number; width: number };
  closest?: (selector: string) => Element | null;
}

/**
 * The board's box inside its screen frame. The offsets add up from the board to the frame, which is its
 * positioned ancestor (ui.css), so the numbers are in the frame's own px on the zoomed tablet frame too, as the
 * level card's offsetTop is. Offsets leave out transforms, so a board mid-hop gives its resting place. If the
 * chain never meets the frame, the two boxes on screen are compared instead, scaled back to frame px. Null when
 * there is no board or no frame.
 */
export function boardBox(from: Element | null | undefined): BoardBox | null {
  const board = from as (Element & Laid) | null | undefined;
  if (!board || typeof board.closest !== 'function') return null;
  const frame = board.closest(BURST_FRAME) as (Element & Laid) | null;
  if (!frame) return null;
  const width = board.offsetWidth ?? 0;
  let top = 0;
  let left = 0;
  let el: (Element & Laid) | null | undefined = board;
  while (el && el !== frame) {
    top += el.offsetTop ?? 0;
    left += el.offsetLeft ?? 0;
    el = el.offsetParent as (Element & Laid) | null | undefined;
  }
  if (el === frame) return { top, left, width };
  const b = board.getBoundingClientRect?.();
  const f = frame.getBoundingClientRect?.();
  if (!b || !f) return { top: 0, left: 0, width };
  const scale = frame.offsetWidth ? f.width / frame.offsetWidth : 1;
  return {
    top: (b.top - f.top) / scale - (frame.clientTop ?? 0),
    left: (b.left - f.left) / scale - (frame.clientLeft ?? 0),
    width,
  };
}

/** A board, or a way to find it once the solved screen is drawn. */
export type BoardRef = Element | null | undefined | (() => Element | null | undefined);

interface Shot {
  id: number;
  still: boolean;
  /** Null until the solved screen is laid out and the board measured. */
  box: BoardBox | null;
}

export interface SolveBurst {
  /**
   * One small burst from this board's top edge (owner, 2026-12-11). The board is measured once the solved screen
   * is laid out (help lines and buttons change on a solve and can move it), before it is painted. A burst still
   * flying gives way to the new one. Nothing is drawn when the board is not in a screen frame.
   */
  fire: (board: BoardRef) => void;
  /** Takes the burst away now, pieces and timer: Next, a swap, leaving the screen. */
  clear: () => void;
  /** The layer to draw as the screen frame's child, or null. */
  layer: ReactNode;
}

/**
 * The small brick burst on a puzzle solve, in every game (owner, 2026-12-11): 12 pieces over about 0.8 s from
 * the board, behind everything in the play frame, so no piece ever covers or takes a tap meant for a control.
 * Reduced motion gets the cards' still-piece fade. The game calls `fire` once, where its solve happens (never on
 * a later visit to a solved state), and draws `layer` inside its Screen. The layer leaves the DOM once its last
 * piece can have ended; `clear`, or leaving the screen, takes it and its timer away at once.
 */
export function useSolveBurst(): SolveBurst {
  const [shot, setShot] = useState<Shot | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const count = useRef(0);
  const board = useRef<BoardRef>(null);

  const api = useMemo(() => {
    const stop = () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current);
      timer.current = undefined;
    };
    const clear = () => {
      stop();
      board.current = null;
      setShot(null);
    };
    return {
      fire(from: BoardRef) {
        const still = prefersReducedMotion();
        stop();
        board.current = from;
        count.current += 1;
        setShot({ id: count.current, still, box: null });
        timer.current = window.setTimeout(() => {
          timer.current = undefined;
          setShot(null);
        }, confettiLifeMs('solve', still));
      },
      clear,
      stop,
    };
  }, []);

  useEffect(() => api.stop, [api]);

  // The solved screen is committed: measure the board now, before the browser paints it.
  const waiting = shot && !shot.box ? shot.id : 0;
  useLayoutEffect(() => {
    if (!waiting) return;
    const from = board.current;
    const box = boardBox(typeof from === 'function' ? from() : from);
    if (box) setShot((s) => (s && s.id === waiting ? { ...s, box } : s));
    else api.clear();
  }, [waiting, api]);

  const box = shot?.box;
  const layer = shot && box ? <Confetti key={shot.id} kind="solve" still={shot.still} top={box.top} width={box.width} center={box.left + box.width / 2} /> : null;
  return { fire: api.fire, clear: api.clear, layer };
}
