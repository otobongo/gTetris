/**
 * The small brick burst on a puzzle solve (owner, 2026-12-11): its pieces, its styles, where it starts on the
 * board, and the hook's life (one burst per fire, gone when it ends, on clear and on unmount, with no timer
 * left). The games' own wiring is tested on their screens (playScreens.test.ts, p1Screens.test.ts) and in the
 * browser (e2e/solve-burst.spec.ts).
 *
 * The hook runs in a real React root on a small stand-in page. Only the outside boundaries are stand-ins: the
 * document, the window (with or without matchMedia) and the clock (Vitest's fake timers).
 */
import { readFileSync } from 'node:fs';
import { StrictMode, act, createElement, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFETTI, CONFETTI_COLORS, CONFETTI_SHAPE, Confetti, confettiLifeMs, confettiPieces, type FlyingPiece, type StillPiece } from './Confetti';
import { BURST_FRAME, boardBox, useSolveBurst, type BoardRef, type SolveBurst } from './SolveBurst';

const within = (n: number, [lo, hi]: readonly [number, number]) => n >= lo && n <= hi;
const flying = () => confettiPieces('solve', false) as FlyingPiece[];
const still = () => confettiPieces('solve', true) as StillPiece[];

describe('the pieces of the solve burst', () => {
  it('12 pieces, 8 with two studs and 4 with one, half the level card’s 24', () => {
    const pieces = flying();
    expect(pieces).toHaveLength(12);
    expect(pieces.filter((p) => p.studs === 2)).toHaveLength(8);
    expect(pieces.filter((p) => p.studs === 1)).toHaveLength(4);
    expect(pieces.length).toBeLessThan(confettiPieces('level', false).length);
  });

  it('720 ms flights after up to 80 ms: the last piece ends by 800 ms, shorter than the level card’s 1200 ms', () => {
    expect(CONFETTI.solve).toMatchObject({ duration: 720, delay: [0, 80], rise: [56, 104], drift: [16, 72], fall: [150, 220] });
    expect(CONFETTI.solve.delay[1] + CONFETTI.solve.duration).toBe(800);
    expect(CONFETTI.solve.duration).toBeLessThan(CONFETTI.level.duration);
    expect(CONFETTI.solve.rise[1]).toBeLessThan(CONFETTI.level.rise[0]);
  });

  it('every value stays inside its range, every piece drifts away from the board’s centre line', () => {
    const spec = CONFETTI.solve;
    for (const p of flying()) {
      expect(p.duration).toBe(spec.duration);
      expect(within(p.delay, spec.delay), `delay ${p.delay}`).toBe(true);
      expect(within(p.rise, spec.rise), `rise ${p.rise}`).toBe(true);
      expect(within(Math.abs(p.drift), spec.drift), `drift ${p.drift}`).toBe(true);
      expect(within(p.fall, spec.fall), `fall ${p.fall}`).toBe(true);
      expect(within(Math.abs(p.turn), CONFETTI_SHAPE.turn), `turn ${p.turn}`).toBe(true);
      expect(within(p.x0, [-0.3, 0.3]), `x0 ${p.x0}`).toBe(true);
      if (p.x0 !== 0) expect(Math.sign(p.drift)).toBe(Math.sign(p.x0));
    }
  });

  it('spreads evenly, six each side, in the brick colours, the same burst every time from seed 243', () => {
    const pieces = flying();
    expect(pieces.filter((p) => p.x0 < 0)).toHaveLength(6);
    expect(pieces.filter((p) => p.x0 > 0)).toHaveLength(6);
    for (const p of [...pieces, ...still()]) expect(CONFETTI_COLORS).toContain(p.color);
    expect(new Set(pieces.map((p) => p.color)).size).toBeGreaterThanOrEqual(6);
    expect(CONFETTI.solve.seed).toBe(243);
    expect(flying()).toEqual(flying());
  });

  it('reduced motion: 8 still pieces on a low arc, 16 to 52 px above the board, across its width', () => {
    const pieces = still();
    expect(pieces).toHaveLength(8);
    for (const p of pieces) {
      expect(p.still).toBe(true);
      expect(within(p.lift, [16, 52]), `lift ${p.lift}`).toBe(true);
      expect(within(p.tilt, [-30, 30]), `tilt ${p.tilt}`).toBe(true);
      expect(within(p.x, [-1, 1]), `x ${p.x}`).toBe(true);
      expect(p.duration).toBe(720);
    }
    const xs = pieces.map((p) => p.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(pieces[4].lift).toBeGreaterThan(pieces[0].lift);
  });

  it('the layer stays 900 ms (80 + 720 + 100), or 820 ms still: well inside the 600 ms wait plus the card’s burst', () => {
    expect(confettiLifeMs('solve', false)).toBe(900);
    expect(confettiLifeMs('solve', true)).toBe(820);
  });

  it('the level and game bursts are unchanged', () => {
    expect(confettiPieces('level', false)).toHaveLength(24);
    expect(confettiPieces('game', false)).toHaveLength(40);
    expect(confettiLifeMs('level', false)).toBe(1420);
    expect(confettiLifeMs('game', false)).toBe(1860);
  });
});

describe('the solve layer’s markup', () => {
  it('is its own `bw-solveburst` layer, hidden from readers, centred on the board’s centre line', () => {
    const html = renderToStaticMarkup(createElement(Confetti, { kind: 'solve', still: false, top: 200, width: 300, center: 180 }));
    expect(html).toMatch(/^<div class="bw-solveburst" style="--cx:180px" aria-hidden="true">/);
    expect(html).not.toContain('class="bw-confetti"');
    expect(html.match(/class="bw-confetti__piece( is-one)?"/g)).toHaveLength(12);
    // pieces start 12 px below the board's top edge, within the middle 60 % of its width
    expect(html.match(/--top:212px/g)).toHaveLength(12);
    for (const m of html.matchAll(/--x0:(-?[\d.]+)px/g)) expect(Math.abs(Number(m[1]))).toBeLessThanOrEqual(90);
  });

  it('reduced motion: still pieces on an arc over the board, with no travel', () => {
    const html = renderToStaticMarkup(createElement(Confetti, { kind: 'solve', still: true, top: 200, width: 300, center: 180 }));
    expect(html.match(/bw-confetti__piece( is-one)? is-still/g)).toHaveLength(8);
    expect(html).not.toContain('--fall');
    for (const m of html.matchAll(/--top:([\d.]+)px/g)) expect(within(Number(m[1]), [200 - 52, 200 - 16])).toBe(true);
    // overhang 0: the arc stays over the board, half its width either side of the centre line
    for (const m of html.matchAll(/--x0:(-?[\d.]+)px/g)) expect(Math.abs(Number(m[1]))).toBeLessThanOrEqual(150);
  });
});

describe('the styles', () => {
  const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8');
  const rule = (sel: string) => {
    const at = css.indexOf(`${sel} {`);
    expect(at, sel).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };

  it('the layer covers the play frame, takes no tap, never scrolls, and sits under every positioned control', () => {
    expect(rule('.bw-solveburst')).toMatch(/position: absolute;[\s\S]*inset: 0;[\s\S]*z-index: 0;[\s\S]*overflow: hidden;[\s\S]*pointer-events: none;/);
    expect(rule('.bw-screen__frame:is(.bw-play, .esc, .drop-frame, .lb-screen)')).toMatch(/position: relative;[\s\S]*isolation: isolate;/);
    expect(rule('.bw-solveburst .bw-confetti__piece')).toContain('left: calc(var(--cx) + var(--x0))');
  });

  it('reuses the card’s pieces and their reduced-motion fade, in the one reduced-motion block', () => {
    expect(css.match(/@media \(prefers-reduced-motion: reduce\)/g)).toHaveLength(1);
    const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('.bw-confetti__piece.is-still { animation: bw-fade-in 150ms linear both');
    expect(css).not.toMatch(/[–—]/);
  });

  it('Mixer’s paint slots and Builder’s board are positioned, so they stay above the pieces', () => {
    const mixer = readFileSync(new URL('../../games/mixer/mixer.css', import.meta.url), 'utf8');
    const builder = readFileSync(new URL('../../games/builder/builder.css', import.meta.url), 'utf8');
    expect(mixer).toContain('.mix-slot { position: relative; }');
    expect(builder).toContain('.pb-board { position: relative; }');
  });
});

/* ---------- Where the burst starts: boardBox ---------- */

interface Box0 {
  offsetTop?: number;
  offsetLeft?: number;
  offsetWidth?: number;
  offsetParent?: Box0 | null;
  clientTop?: number;
  clientLeft?: number;
  frame?: Box0 | null;
  rect?: { top: number; left: number; width: number };
}

/** A plain stand-in for an element: its offsets, its frame for closest(), and its box on screen. */
function el(b: Box0): Element {
  return {
    ...b,
    closest: (sel: string) => (sel === BURST_FRAME ? ((b.frame ?? null) as unknown as Element | null) : null),
    getBoundingClientRect: b.rect ? () => b.rect! : undefined,
  } as unknown as Element;
}

describe('boardBox: the board’s place in its frame', () => {
  it('adds the offsets up to the frame, in the frame’s own px; transforms (the hop) never count', () => {
    const frame = el({ offsetWidth: 390 });
    const section = el({ offsetTop: 100, offsetLeft: 16, offsetParent: frame as unknown as Box0, frame: frame as unknown as Box0 });
    const board = el({ offsetTop: 40, offsetLeft: 20, offsetWidth: 318, offsetParent: section as unknown as Box0, frame: frame as unknown as Box0 });
    expect(boardBox(board)).toEqual({ top: 140, left: 36, width: 318 });
  });

  it('when the offsets never meet the frame, compares the two boxes on screen, scaled back to frame px (zoom 1.4)', () => {
    const frame = el({ offsetWidth: 596, clientTop: 0, rect: { top: 0, left: 0, width: 834.4 } });
    const board = el({ offsetWidth: 476, offsetParent: null, frame: frame as unknown as Box0, rect: { top: 280, left: 84, width: 666.4 } });
    const box = boardBox(board)!;
    expect(box.top).toBeCloseTo(200, 6);
    expect(box.left).toBeCloseTo(60, 6);
    expect(box.width).toBe(476);
  });

  it('null with no board, or a board outside any screen frame', () => {
    expect(boardBox(null)).toBeNull();
    expect(boardBox(undefined)).toBeNull();
    expect(boardBox(el({ offsetTop: 10, offsetWidth: 100, frame: null }))).toBeNull();
  });
});

/* ---------- The hook in a real React root ---------- */

interface Node0 {
  nodeType: number;
  nodeName: string;
  parentNode: Node0 | null;
  childNodes: Node0[];
  attrs: Map<string, string>;
  style: Record<string, string>;
}

/** A page just large enough for React to draw the frame and the layer into. */
function makePage() {
  const listeners = { addEventListener() {}, removeEventListener() {} };
  const doc: Record<string, unknown> = { ...listeners, activeElement: null, defaultView: null, body: null, documentElement: null };
  const node = (nodeType: number, name: string, ns = 'http://www.w3.org/1999/xhtml'): Node0 => {
    const style = {
      setProperty(k: string, v: string) {
        (style as Record<string, unknown>)[k] = v;
      },
      removeProperty(k: string) {
        delete (style as Record<string, unknown>)[k];
      },
    } as unknown as Record<string, string>;
    const n: Node0 & Record<string, unknown> = {
      ...listeners,
      nodeType,
      nodeName: name.toUpperCase(),
      tagName: name.toUpperCase(),
      namespaceURI: ns,
      ownerDocument: doc,
      parentNode: null,
      childNodes: [],
      attrs: new Map(),
      style,
      textContent: '',
      setAttribute(k: string, v: unknown) {
        n.attrs.set(k, String(v));
      },
      removeAttribute(k: string) {
        n.attrs.delete(k);
      },
      getAttribute(k: string) {
        return n.attrs.get(k) ?? null;
      },
      appendChild(c: Node0) {
        c.parentNode = n;
        n.childNodes.push(c);
        return c;
      },
      insertBefore(c: Node0, ref: Node0 | null) {
        c.parentNode = n;
        n.childNodes = n.childNodes.filter((x) => x !== c);
        const i = ref ? n.childNodes.indexOf(ref) : -1;
        if (i < 0) n.childNodes.push(c);
        else n.childNodes.splice(i, 0, c);
        return c;
      },
      removeChild(c: Node0) {
        n.childNodes = n.childNodes.filter((x) => x !== c);
        c.parentNode = null;
        return c;
      },
      get firstChild() {
        return n.childNodes[0] ?? null;
      },
    };
    return n;
  };
  Object.assign(doc, {
    nodeType: 9,
    createElement: (t: string) => node(1, t),
    createElementNS: (ns: string, t: string) => node(1, t, ns),
    createTextNode: (text: string) => ({ ...node(3, '#text'), nodeValue: text, textContent: text }),
  });
  const win: Record<string, unknown> = {
    ...listeners,
    document: doc,
    event: undefined,
    HTMLIFrameElement: class {},
    setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  };
  doc.defaultView = win;
  return { doc, win, container: node(1, 'div') };
}

describe('useSolveBurst', () => {
  let page: ReturnType<typeof makePage>;
  const roots: (() => void)[] = [];
  /** The hook's api, as the harness last drew it. */
  const api: { current: SolveBurst | null } = { current: null };

  function Harness() {
    const burst = useSolveBurst();
    api.current = burst;
    return createElement('div', { className: 'bw-screen__frame' }, burst.layer);
  }

  beforeEach(() => {
    page = makePage();
    api.current = null;
    vi.stubGlobal('window', page.win);
    vi.stubGlobal('document', page.doc);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
  });

  afterEach(() => {
    roots.splice(0).forEach((u) => u());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  function mount(node: ReactElement = createElement(Harness)) {
    const root = createRoot(page.container as unknown as Element);
    act(() => root.render(node));
    let on = true;
    const unmount = () => {
      if (on) act(() => root.unmount());
      on = false;
    };
    roots.push(unmount);
    return { unmount };
  }
  const frameNode = () => page.container.childNodes[0];
  const layer = () => frameNode().childNodes.find((n) => n.attrs.get('class') === 'bw-solveburst');
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const fire = (board: BoardRef) => act(() => api.current!.fire(board));
  const clear = () => act(() => api.current!.clear());
  /** A board 318 px wide, 140 px down and 36 px in from its frame's edge. */
  const board = () => {
    const frame = el({ offsetWidth: 390 });
    return el({ offsetTop: 140, offsetLeft: 36, offsetWidth: 318, offsetParent: frame as unknown as Box0, frame: frame as unknown as Box0 });
  };
  const reduce = (on: boolean) => {
    page.win.matchMedia = (q: string) => ({ matches: on && q === '(prefers-reduced-motion: reduce)', addEventListener() {}, removeEventListener() {} });
  };

  it('draws nothing until it fires', () => {
    mount();
    expect(layer()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('one fire: one layer of 12 pieces from the board’s top edge and centre line, gone 900 ms later with no timer left', () => {
    mount();
    fire(board());
    const l = layer()!;
    expect(l.attrs.get('aria-hidden')).toBe('true');
    expect(l.style['--cx']).toBe(`${36 + 318 / 2}px`);
    expect(l.childNodes).toHaveLength(12);
    for (const p of l.childNodes) expect(p.style['--top']).toBe('152px');
    wait(899);
    expect(layer()).toBe(l);
    wait(1);
    expect(layer()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('measures the board once the solved screen is drawn: a getter is read after the commit, not at the fire', () => {
    mount();
    let read = 0;
    act(() => {
      api.current!.fire(() => {
        read++;
        return board();
      });
      expect(read).toBe(0);
    });
    expect(read).toBe(1);
    expect(layer()!.childNodes).toHaveLength(12);
  });

  it('clear takes the layer and its timer away at once', () => {
    mount();
    fire(board());
    wait(300);
    clear();
    expect(layer()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
    wait(2000);
    expect(layer()).toBeUndefined();
  });

  it('unmounting mid-burst leaves no timer behind', () => {
    const m = mount();
    fire(board());
    wait(300);
    m.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a second fire mid-burst replaces the first: still one layer, one timer, and it ends 900 ms after the second', () => {
    mount();
    fire(board());
    const first = layer();
    wait(400);
    fire(board());
    expect(frameNode().childNodes.filter((n) => n.attrs.get('class') === 'bw-solveburst')).toHaveLength(1);
    expect(layer()).not.toBe(first);
    expect(vi.getTimerCount()).toBe(1);
    wait(899);
    expect(layer()).toBeDefined();
    wait(1);
    expect(layer()).toBeUndefined();
  });

  it('no board, or a board outside a screen frame: nothing drawn and no timer left', () => {
    mount();
    fire(null);
    expect(layer()).toBeUndefined();
    fire(() => el({ offsetWidth: 100, frame: null }));
    expect(layer()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reduced motion: 8 still pieces, gone after 820 ms; no matchMedia means full motion', () => {
    reduce(true);
    mount();
    fire(board());
    expect(layer()!.childNodes).toHaveLength(8);
    expect(layer()!.childNodes.every((p) => p.attrs.get('class')?.includes('is-still'))).toBe(true);
    wait(819);
    expect(layer()).toBeDefined();
    wait(1);
    expect(layer()).toBeUndefined();
    delete page.win.matchMedia;
    fire(board());
    expect(layer()!.childNodes).toHaveLength(12);
  });

  it('under React’s double mount a fire still draws one burst', () => {
    mount(createElement(StrictMode, null, createElement(Harness)));
    fire(board());
    expect(frameNode().childNodes.filter((n) => n.attrs.get('class') === 'bw-solveburst')).toHaveLength(1);
    expect(layer()!.childNodes).toHaveLength(12);
    wait(900);
    expect(layer()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});
