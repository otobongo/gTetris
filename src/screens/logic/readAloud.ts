import { useEffect, useRef, useState } from 'react';
import { sayInTurn } from '../../shared/speech';

/**
 * Home's speaker (critique P1 brief, item 2): reads "Pick a game." and then each game's title, and says which
 * card is being read so Home can ring it. The reading logic lives here, apart from the screen, so it can be
 * tested with a plain event target for the page and fake timers.
 */

/** The first line the speaker says; it lights no card. */
export const READ_INTRO = 'Pick a game.';

/** How long after the last title ends the ring stays before it clears. */
export const READ_SETTLE_MS = 300;

/** What the speaker says, in order: the intro, then each title with a full stop. */
export function readLines(titles: readonly string[]): string[] {
  return [READ_INTRO, ...titles.map((t) => `${t}.`)];
}

/** The card lit while line `line` is spoken: line 0 is the intro and lights nothing, line i lights card i-1. */
export function cardForLine(line: number | null): number | null {
  return line === null || line < 1 ? null : line - 1;
}

export interface ReadState {
  /** True from the tap until the ring has cleared: the speaker shows pressed. */
  reading: boolean;
  /** The line being spoken, or null between lines and when idle. */
  line: number | null;
}

export const IDLE: ReadState = { reading: false, line: null };

/** The part of the page the controller listens to. A `document` fits. */
export interface ReadPage {
  addEventListener(type: string, listener: (e: Event) => void, capture?: boolean): void;
  removeEventListener(type: string, listener: (e: Event) => void, capture?: boolean): void;
  visibilityState?: string;
}

export interface ReadAloud {
  start(): void;
  stop(): void;
  toggle(): void;
  /** Stops the reading on any tap or click outside the speaker, on Escape and when the page goes hidden. Returns the undo. */
  attach(page: ReadPage, opts?: { ignore?: (target: EventTarget | null) => boolean }): () => void;
}

/**
 * `speak` is `sayInTurn`; tests pass their own. `onChange` receives every new state. Stopping is always silent
 * and immediate; a reading that ends by itself leaves the last card ringed for READ_SETTLE_MS first.
 */
export function createReadAloud(opts: {
  lines: string[];
  speak?: typeof sayInTurn;
  onChange: (state: ReadState) => void;
  settleMs?: number;
}): ReadAloud {
  const { lines, onChange } = opts;
  const speak = opts.speak ?? sayInTurn;
  const settleMs = opts.settleMs ?? READ_SETTLE_MS;
  let state = IDLE;
  let token = 0;
  let stopSpeech: (() => void) | null = null;
  let settle: ReturnType<typeof setTimeout> | undefined;

  const set = (next: ReadState) => {
    state = next;
    onChange(next);
  };

  const stop = () => {
    if (!state.reading) return;
    token++;
    clearTimeout(settle);
    const stopper = stopSpeech;
    stopSpeech = null;
    set(IDLE);
    stopper?.();
  };

  const start = () => {
    if (state.reading) return;
    const mine = ++token;
    set({ reading: true, line: null });
    stopSpeech = speak(lines, (i) => {
      if (mine !== token) return;
      if (i !== null) {
        set({ reading: true, line: i });
        return;
      }
      // The reading is over. After the last title the ring waits a beat; any other end clears it now.
      stopSpeech = null;
      if (state.line === lines.length - 1) {
        settle = setTimeout(() => {
          if (mine === token) set(IDLE);
        }, settleMs);
      } else {
        set(IDLE);
      }
    });
    // Voice off or no speech support ends the reading before speak returns.
    if (mine !== token || !state.reading) stopSpeech = null;
  };

  return {
    start,
    stop,
    toggle: () => (state.reading ? stop() : start()),
    attach(page, o = {}) {
      const onTap = (e: Event) => {
        if (o.ignore?.(e.target)) return;
        stop();
      };
      const onKey = (e: Event) => {
        if ((e as KeyboardEvent).key === 'Escape') stop();
      };
      const onVisibility = () => {
        if (page.visibilityState === 'hidden') stop();
      };
      page.addEventListener('pointerdown', onTap, true);
      page.addEventListener('click', onTap, true);
      page.addEventListener('keydown', onKey, true);
      page.addEventListener('visibilitychange', onVisibility);
      return () => {
        page.removeEventListener('pointerdown', onTap, true);
        page.removeEventListener('click', onTap, true);
        page.removeEventListener('keydown', onKey, true);
        page.removeEventListener('visibilitychange', onVisibility);
      };
    },
  };
}

/**
 * The speaker's state for a screen. `speakerSelector` matches the speaker button: a tap on it is the speaker's
 * own (it toggles), so the page-wide stop skips it. The reading stops when the screen unmounts.
 */
export function useReadAloud(lines: string[], speakerSelector: string) {
  const [state, setState] = useState<ReadState>(IDLE);
  const controller = useRef<ReadAloud | null>(null);
  useEffect(() => {
    const c = createReadAloud({ lines, onChange: setState });
    controller.current = c;
    const detach = c.attach(document, { ignore: (t) => t instanceof Element && !!t.closest(speakerSelector) });
    return () => {
      detach();
      c.stop();
      controller.current = null;
    };
  }, [lines, speakerSelector]);
  return { ...state, toggle: () => controller.current?.toggle(), stop: () => controller.current?.stop() };
}
