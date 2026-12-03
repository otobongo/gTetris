/**
 * Brick confetti and the completed sound on the level card (brief item 3, decision 3).
 *
 * The pieces come from a pure, seeded function, so the counts and every range are checked directly. The
 * card's burst and chime run in a real React root on a small stand-in page, since effects never run in
 * static markup. Only the outside boundaries are stand-ins: the document, the window (with or without
 * matchMedia), the audio output and the clock (Vitest's fake timers).
 */
import { readFileSync } from 'node:fs';
import { StrictMode, act, createElement, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { progressStore } from '../progress';
import { sfx } from '../sound';
import { CONFETTI, CONFETTI_COLORS, CONFETTI_SHAPE, confettiLifeMs, confettiPieces, type FlyingPiece, type StillPiece } from './Confetti';
import { LevelCard, type LevelCardProps } from './LevelCard';

const flying = (kind: 'level' | 'game') => confettiPieces(kind, false) as FlyingPiece[];
const still = (kind: 'level' | 'game') => confettiPieces(kind, true) as StillPiece[];
const within = (n: number, [lo, hi]: readonly [number, number]) => n >= lo && n <= hi;

describe('the pieces of a burst', () => {
  it.each([
    ['level', 24, 17, 7],
    ['game', 40, 28, 12],
  ] as const)('%s done: %i pieces, %i with two studs and %i with one', (kind, total, two, one) => {
    const pieces = flying(kind);
    expect(pieces).toHaveLength(total);
    expect(pieces.filter((p) => p.studs === 2)).toHaveLength(two);
    expect(pieces.filter((p) => p.studs === 1)).toHaveLength(one);
    expect(pieces.every((p) => p.still === false)).toBe(true);
  });

  it.each(['level', 'game'] as const)('%s done: every value stays inside its range', (kind) => {
    const spec = CONFETTI[kind];
    for (const p of flying(kind)) {
      expect(p.duration).toBe(spec.duration);
      expect(within(p.delay, spec.delay), `delay ${p.delay}`).toBe(true);
      expect(within(p.rise, spec.rise), `rise ${p.rise}`).toBe(true);
      expect(within(Math.abs(p.drift), spec.drift), `drift ${p.drift}`).toBe(true);
      expect(within(p.fall, spec.fall), `fall ${p.fall}`).toBe(true);
      expect(within(Math.abs(p.turn), CONFETTI_SHAPE.turn), `turn ${p.turn}`).toBe(true);
      expect(within(p.x0, [-0.3, 0.3]), `x0 ${p.x0}`).toBe(true);
    }
  });

  it('level pieces fly 1200 ms after up to 120 ms; game pieces 1600 ms after up to 160 ms', () => {
    expect(CONFETTI.level).toMatchObject({ duration: 1200, delay: [0, 120], rise: [110, 180], drift: [40, 170], fall: [280, 380] });
    expect(CONFETTI.game).toMatchObject({ duration: 1600, delay: [0, 160], rise: [150, 240], drift: [60, 220], fall: [320, 440] });
    expect(CONFETTI_SHAPE).toMatchObject({ startBelow: 12, startSpread: 0.3, turn: [180, 540] });
  });

  it('each piece drifts away from the card’s centre line, and turns both ways across the burst', () => {
    for (const kind of ['level', 'game'] as const) {
      const pieces = flying(kind);
      for (const p of pieces) if (p.x0 !== 0) expect(Math.sign(p.drift)).toBe(Math.sign(p.x0));
      expect(pieces.some((p) => p.turn > 0)).toBe(true);
      expect(pieces.some((p) => p.turn < 0)).toBe(true);
      expect(pieces.some((p) => p.x0 < 0)).toBe(true);
      expect(pieces.some((p) => p.x0 > 0)).toBe(true);
    }
  });

  it('uses only the seven brick colours that show on the scrim: no purple, white or black', () => {
    expect([...CONFETTI_COLORS].sort()).toEqual(['blue', 'green', 'orange', 'pink', 'red', 'teal', 'yellow']);
    const seen = new Set([...confettiPieces('level', false), ...confettiPieces('game', false), ...confettiPieces('game', true)].map((p) => p.color));
    for (const c of seen) expect(CONFETTI_COLORS).toContain(c);
    for (const c of ['purple', 'white', 'black']) expect(seen.has(c as never)).toBe(false);
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });

  it('is the same burst every time, from the fixed seeds 31 and 47', () => {
    expect(CONFETTI.level.seed).toBe(31);
    expect(CONFETTI.game.seed).toBe(47);
    expect(confettiPieces('level', false)).toEqual(confettiPieces('level', false));
    expect(confettiPieces('game', true)).toEqual(confettiPieces('game', true));
    expect(confettiPieces('level', false)).not.toEqual(confettiPieces('game', false).slice(0, 24));
  });

  it.each([
    ['level', 14, 1200],
    ['game', 20, 1600],
  ] as const)('reduced motion, %s done: %i still pieces on an arc 24 to 96 px above the card, tilted -30 to 30 deg', (kind, total, duration) => {
    const pieces = still(kind);
    expect(pieces).toHaveLength(total);
    for (const p of pieces) {
      expect(p.still).toBe(true);
      expect(p).not.toHaveProperty('drift');
      expect(p).not.toHaveProperty('rise');
      expect(p).not.toHaveProperty('fall');
      expect(within(p.lift, [24, 96]), `lift ${p.lift}`).toBe(true);
      expect(within(p.tilt, [-30, 30]), `tilt ${p.tilt}`).toBe(true);
      expect(within(p.x, [-1, 1]), `x ${p.x}`).toBe(true);
      expect(p.duration).toBe(duration);
    }
    // an arc: the ends sit lower than the middle, and the pieces run from one side to the other
    const xs = pieces.map((p) => p.x);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[0]).toBeLessThan(-0.9);
    expect(xs[xs.length - 1]).toBeGreaterThan(0.9);
    const mid = pieces[Math.floor(total / 2)];
    expect(mid.lift).toBeGreaterThan(pieces[0].lift);
    expect(mid.lift).toBeGreaterThan(pieces[total - 1].lift);
    expect(pieces.some((p) => p.studs === 1)).toBe(true);
  });

  it('the layer stays for the longest delay, one flight and 100 ms: 1420 and 1860 ms, or 1300 and 1700 ms still', () => {
    expect(confettiLifeMs('level', false)).toBe(1420);
    expect(confettiLifeMs('game', false)).toBe(1860);
    expect(confettiLifeMs('level', true)).toBe(1300);
    expect(confettiLifeMs('game', true)).toBe(1700);
  });
});

describe('the styles', () => {
  const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8');
  const rule = (sel: string) => {
    const at = css.indexOf(`${sel} {`);
    expect(at, sel).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf('}', at));
  };
  const reduced = css.slice(css.lastIndexOf('@media (prefers-reduced-motion: reduce)'));

  it('the layer sits behind the card and never takes a tap', () => {
    expect(rule('.bw-confetti')).toMatch(/position: absolute;[\s\S]*inset: 0;[\s\S]*z-index: 0;[\s\S]*overflow: hidden;[\s\S]*pointer-events: none;/);
    expect(rule('.bw-levelcard')).toMatch(/position: relative;[\s\S]*z-index: 1;/);
  });

  it('a piece is a small studded brick in the brick palette', () => {
    const piece = rule('.bw-confetti__piece');
    expect(piece).toContain('width: 14px');
    expect(piece).toContain('height: 9px');
    expect(piece).toContain('border-radius: 2px');
    expect(piece).toContain('background: var(--c)');
    expect(piece).toContain('box-shadow: inset 0 -2px 0 var(--cd), inset 0 1px 0 var(--cl)');
    const studs = rule('.bw-confetti__piece::before');
    expect(studs).toContain('width: 4px');
    expect(studs).toContain('height: 3px');
    expect(studs).toContain('left: 2px');
    expect(studs).toContain('border-radius: 1.5px 1.5px 0 0');
    expect(studs).toContain('box-shadow: 6px 0 0 var(--c)');
    expect(rule('.bw-confetti__piece.is-one')).toContain('width: 8px');
  });

  it('only transform and opacity animate, peaking at 35 % of the time', () => {
    const keys = css.slice(css.indexOf('@keyframes bw-confetti {'), css.indexOf('@keyframes bw-fade-out'));
    const props = [...keys.matchAll(/([a-z-]+):/g)].map((m) => m[1]).filter((p) => p !== 'animation-timing-function');
    expect(new Set(props)).toEqual(new Set(['transform', 'opacity']));
    expect(keys).toContain('35% { transform: translate(calc(var(--x) * 0.55), var(--y)) rotate(calc(var(--r) / 3)); animation-timing-function: cubic-bezier(0.5, 0, 0.75, 0.4); }');
    expect(keys).toContain('cubic-bezier(0.2, 0.7, 0.4, 1)');
    expect(keys).toContain('100% { transform: translate(var(--x), calc(var(--y) + var(--fall))) rotate(var(--r)); opacity: 0; }');
  });

  it('under reduced motion still pieces fade in and out, inside the existing last reduced-motion block', () => {
    expect(css.match(/@media \(prefers-reduced-motion: reduce\)/g)).toHaveLength(1);
    expect(reduced).toContain('.bw-confetti__piece.is-still { animation: bw-fade-in 150ms linear both, bw-fade-out 150ms linear calc(var(--t) - 150ms) forwards; }');
    expect(reduced).toContain('.bw-confetti__piece.is-still { animation-duration: 150ms, 150ms !important; }');
    expect(reduced).toContain('.bw-levelcard { animation: bw-fade-in 150ms linear; }');
  });

  it('the solved hop rises 8 px and settles with no overshoot, and has a fade for reduced motion', () => {
    expect(css).toContain(
      '@keyframes bw-hop {\n  0% { translate: 0 0; animation-timing-function: cubic-bezier(0.2, 0.7, 0.4, 1); }\n  40% { translate: 0 -8px; animation-timing-function: cubic-bezier(0.6, 0, 0.8, 0.4); }\n  100% { translate: 0 0; }\n}',
    );
    expect(css).toContain('@keyframes bw-hop-fade { 50% { opacity: 0.6; } }');
    expect(css).not.toMatch(/[–—]/);
  });
});

/* ---------- The card's burst and chime, in a real React root ---------- */

interface Node0 {
  nodeType: number;
  nodeName: string;
  parentNode: Node0 | null;
  childNodes: Node0[];
  attrs: Map<string, string>;
  style: Record<string, string>;
  offsetTop?: number;
  offsetWidth?: number;
}

/** A page just large enough for React to draw the level card into. */
function makePage() {
  const listeners = { addEventListener() {}, removeEventListener() {} };
  const doc: Record<string, unknown> = { ...listeners, activeElement: null, defaultView: null, body: null, documentElement: null };
  const node = (nodeType: number, name: string, ns = 'http://www.w3.org/1999/xhtml'): Node0 => {
    const style = {
      setProperty(k: string, v: string) { (style as Record<string, unknown>)[k] = v; },
      removeProperty(k: string) { delete (style as Record<string, unknown>)[k]; },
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
      // the card sits 200px down the scrim and is 330px wide
      offsetTop: 200,
      offsetWidth: 330,
      focus() {},
      querySelector() { return null; },
      querySelectorAll() { return []; },
      setAttribute(k: string, v: unknown) { n.attrs.set(k, String(v)); },
      removeAttribute(k: string) { n.attrs.delete(k); },
      getAttribute(k: string) { return n.attrs.get(k) ?? null; },
      hasAttribute(k: string) { return n.attrs.has(k); },
      setAttributeNS(_ns: string, k: string, v: unknown) { n.attrs.set(k, String(v)); },
      appendChild(c: Node0) { c.parentNode = n; n.childNodes.push(c); return c; },
      insertBefore(c: Node0, ref: Node0 | null) {
        c.parentNode = n;
        n.childNodes = n.childNodes.filter((x) => x !== c);
        const i = ref ? n.childNodes.indexOf(ref) : -1;
        if (i < 0) n.childNodes.push(c);
        else n.childNodes.splice(i, 0, c);
        return c;
      },
      removeChild(c: Node0) { n.childNodes = n.childNodes.filter((x) => x !== c); c.parentNode = null; return c; },
      get firstChild() { return n.childNodes[0] ?? null; },
      get className() { return n.attrs.get('class') ?? ''; },
      set className(v: string) { n.attrs.set('class', v); },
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
  const container = node(1, 'div');
  return { doc, win, container };
}

const props = (more: Partial<LevelCardProps> = {}): LevelCardProps => ({
  title: 'You finished Level 1',
  stars: 3,
  fact: 'No slips.',
  primary: { label: 'Play Level 2', onClick: () => {} },
  secondary: { label: 'Back to games', href: '#/' },
  onClose: () => {},
  ...more,
});

describe('the card’s burst and chime (decision 3)', () => {
  let page: ReturnType<typeof makePage>;
  let chimes: number;
  const roots: (() => void)[] = [];

  beforeEach(() => {
    page = makePage();
    chimes = 0;
    vi.stubGlobal('window', page.win);
    vi.stubGlobal('document', page.doc);
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.useFakeTimers();
    vi.spyOn(sfx, 'done').mockImplementation(() => void chimes++);
  });

  afterEach(() => {
    roots.splice(0).forEach((u) => u());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function mount(el: ReactElement) {
    const root = createRoot(page.container as unknown as Element);
    act(() => root.render(el));
    let on = true;
    const unmount = () => {
      if (on) act(() => root.unmount());
      on = false;
    };
    roots.push(unmount);
    return { unmount };
  }
  const scrim = () => page.container.childNodes[0];
  const layer = () => scrim().childNodes.find((n) => n.attrs.get('class') === 'bw-confetti');
  const pieces = () => layer()?.childNodes ?? [];
  const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
  const reduce = (on: boolean) => {
    page.win.matchMedia = (q: string) => ({ matches: on && q === '(prefers-reduced-motion: reduce)', addEventListener() {}, removeEventListener() {} });
  };

  it('server-rendered card markup has no layer, so the saved card snapshots stay as they were', () => {
    const plain = renderToStaticMarkup(createElement(LevelCard, props()));
    expect(renderToStaticMarkup(createElement(LevelCard, props({ celebrate: 'level' })))).toBe(plain);
    expect(renderToStaticMarkup(createElement(LevelCard, props({ celebrate: 'game' })))).toBe(plain);
    expect(plain).not.toContain('bw-confetti');
  });

  it('level done: the layer mounts once, hidden from screen readers, as the scrim’s first child, before the card', () => {
    mount(createElement(LevelCard, props({ celebrate: 'level' })));
    const kids = scrim().childNodes;
    expect(kids).toHaveLength(2);
    expect(kids[0].attrs.get('class')).toBe('bw-confetti');
    expect(kids[0].attrs.get('aria-hidden')).toBe('true');
    expect(kids[1].attrs.get('class')).toBe('bw-levelcard');
    expect(pieces()).toHaveLength(24);
    expect(scrim().childNodes.filter((n) => n.attrs.get('class') === 'bw-confetti')).toHaveLength(1);
  });

  it('pieces start 12 px below the card’s top edge, inside the middle 60 % of its width, in the brick palette', () => {
    mount(createElement(LevelCard, props({ celebrate: 'level' })));
    for (const p of pieces()) {
      expect(p.style['--top']).toBe('212px');
      const x0 = Number.parseFloat(p.style['--x0']);
      expect(Math.abs(x0)).toBeLessThanOrEqual(0.3 * 330);
      expect(CONFETTI_COLORS).toContain(p.attrs.get('data-brick'));
      expect(p.attrs.get('class')).toMatch(/^bw-confetti__piece( is-one)?$/);
      expect(p.style['--t']).toBe('1200ms');
    }
    expect(pieces().filter((p) => p.attrs.get('class')?.includes('is-one'))).toHaveLength(7);
  });

  it('level done: the layer leaves 1420 ms after the card opens', () => {
    mount(createElement(LevelCard, props({ celebrate: 'level' })));
    wait(1419);
    expect(layer()).toBeDefined();
    wait(1);
    expect(layer()).toBeUndefined();
    expect(scrim().childNodes).toHaveLength(1);
    expect(scrim().childNodes[0].attrs.get('class')).toBe('bw-levelcard');
  });

  it('game done: 40 pieces, and the layer leaves 1860 ms after the card opens', () => {
    mount(createElement(LevelCard, props({ title: 'You finished every level!', secondary: undefined, celebrate: 'game' })));
    expect(pieces()).toHaveLength(40);
    expect(pieces()[0].style['--t']).toBe('1600ms');
    wait(1859);
    expect(layer()).toBeDefined();
    wait(1);
    expect(layer()).toBeUndefined();
  });

  it.each([
    ['level', 14, 1300],
    ['game', 20, 1700],
  ] as const)('reduced motion, %s done: %i still pieces above the card, gone after %i ms', (kind, count, life) => {
    reduce(true);
    mount(createElement(LevelCard, props({ celebrate: kind })));
    expect(pieces()).toHaveLength(count);
    for (const p of pieces()) {
      expect(p.attrs.get('class')).toContain('is-still');
      expect(p.style['--x']).toBeUndefined();
      expect(p.style['--fall']).toBeUndefined();
      const top = Number.parseFloat(p.style['--top']);
      expect(top).toBeGreaterThanOrEqual(200 - 96);
      expect(top).toBeLessThanOrEqual(200 - 24);
      expect(Math.abs(Number.parseFloat(p.style['--x0']))).toBeLessThanOrEqual(165 + 24);
    }
    wait(life - 1);
    expect(layer()).toBeDefined();
    wait(1);
    expect(layer()).toBeUndefined();
  });

  it('matchMedia saying no reduced motion, or no matchMedia at all, means the full flight', () => {
    reduce(false);
    const first = mount(createElement(LevelCard, props({ celebrate: 'level' })));
    expect(pieces()).toHaveLength(24);
    expect(pieces().some((p) => p.attrs.get('class')?.includes('is-still'))).toBe(false);
    first.unmount();
    delete page.win.matchMedia;
    mount(createElement(LevelCard, props({ celebrate: 'level' })));
    expect(pieces()).toHaveLength(24);
  });

  it('plays the completed chime once per opened card, also under React’s double mount', () => {
    const first = mount(createElement(StrictMode, null, createElement(LevelCard, props({ celebrate: 'level' }))));
    expect(chimes).toBe(1);
    expect(pieces()).toHaveLength(24);
    wait(1420);
    expect(chimes).toBe(1);
    expect(layer()).toBeUndefined();
    first.unmount();
    mount(createElement(LevelCard, props({ celebrate: 'game' })));
    expect(chimes).toBe(2);
  });

  it('without celebrate, as on the finished state of a later visit: no layer and no chime', () => {
    mount(createElement(LevelCard, props({ stars: undefined, total: { stars: 63, max: 93 }, secondary: undefined })));
    expect(layer()).toBeUndefined();
    expect(scrim().childNodes).toHaveLength(1);
    wait(2000);
    expect(chimes).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a card closed mid-burst leaves no timer behind', () => {
    const m = mount(createElement(LevelCard, props({ celebrate: 'game' })));
    wait(500);
    m.unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(['level', 'game'] as const)('%s done: each flying piece carries its own drift, rise, fall, turn and delay to the CSS', (kind) => {
    mount(createElement(LevelCard, props({ celebrate: kind })));
    const drawn = pieces();
    const data = flying(kind);
    expect(drawn).toHaveLength(data.length);
    drawn.forEach((p, i) => {
      const d = data[i];
      expect(p.attrs.get('data-brick')).toBe(d.color);
      expect(p.attrs.get('class')?.includes('is-one')).toBe(d.studs === 1);
      // the rise is upward, so --y is the negative of it; the fall comes back down from the peak
      expect(p.style['--y']).toBe(`${-d.rise}px`);
      expect(Number.parseFloat(p.style['--y'])).toBeLessThan(0);
      expect(p.style['--x']).toBe(`${d.drift}px`);
      expect(p.style['--fall']).toBe(`${d.fall}px`);
      expect(p.style['--r']).toBe(`${d.turn}deg`);
      expect(p.style['--d']).toBe(`${d.delay}ms`);
      expect(p.style['--x0']).toBe(`${Math.round(d.x0 * 330 * 100) / 100}px`);
      expect(p.style['--t']).toBe(`${CONFETTI[kind].duration}ms`);
    });
  });

  it('reduced motion: each still piece sits at its own place on the arc, with its own tilt', () => {
    reduce(true);
    mount(createElement(LevelCard, props({ celebrate: 'game' })));
    const drawn = pieces();
    const data = still('game');
    drawn.forEach((p, i) => {
      const d = data[i];
      expect(p.style['--top']).toBe(`${Math.round((200 - d.lift) * 100) / 100}px`);
      expect(p.style['--x0']).toBe(`${Math.round(d.x * (165 + 24) * 100) / 100}px`);
      expect(p.style['--r']).toBe(`${d.tilt}deg`);
      expect(p.style['--t']).toBe('1600ms');
      expect(p.style['--d']).toBeUndefined();
    });
  });

  it('a card drawn again mid-burst, with new props, keeps its burst: no second chime, and the layer still leaves on time', () => {
    const root = createRoot(page.container as unknown as Element);
    roots.push(() => act(() => root.unmount()));
    act(() => root.render(createElement(LevelCard, props({ celebrate: 'level' }))));
    expect(chimes).toBe(1);
    wait(700);
    // the game draws the card again with fresh handlers, as a parent re-render does
    act(() => root.render(createElement(LevelCard, props({ celebrate: 'level', onClose: () => {}, primary: { label: 'Play Level 2', onClick: () => {} } }))));
    expect(chimes).toBe(1);
    expect(pieces()).toHaveLength(24);
    wait(719);
    expect(layer()).toBeDefined();
    wait(1);
    expect(layer()).toBeUndefined();
    expect(chimes).toBe(1);
  });

  it('a fast close and a new card: the second card bursts and chimes on its own, and nothing is left running', () => {
    const first = mount(createElement(LevelCard, props({ celebrate: 'level' })));
    wait(100);
    first.unmount();
    expect(vi.getTimerCount()).toBe(0);
    mount(createElement(LevelCard, props({ title: 'You finished Level 2', celebrate: 'level' })));
    expect(chimes).toBe(2);
    expect(pieces()).toHaveLength(24);
    wait(1420);
    expect(layer()).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('sfx.done, the completed chime', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    progressStore.setSetting('sound', true);
  });

  it('G5, C6 and E6 rising 70 ms apart, then a held G6, all soft sine; nothing with Sounds off', () => {
    const notes: { freq: number; at: number; type: string; peak: number }[] = [];
    class FakeAudio {
      state = 'running';
      currentTime = 5;
      destination = {};
      private last = { peak: 0 };
      createGain() {
        const holder = this.last;
        const param = { setValueAtTime() {}, linearRampToValueAtTime(v: number) { holder.peak = v; }, exponentialRampToValueAtTime() {} };
        return { gain: param, connect: (d: unknown) => d };
      }
      createOscillator() {
        const note = { freq: 0, at: 0, type: '', peak: 0 };
        const holder = this.last;
        return {
          set type(v: string) { note.type = v; },
          frequency: { setValueAtTime(f: number) { note.freq = f; } },
          connect: (d: unknown) => d,
          start(t: number) { note.at = t; note.peak = holder.peak; notes.push(note); },
          stop() {},
        };
      }
    }
    vi.stubGlobal('AudioContext', FakeAudio);

    progressStore.setSetting('sound', false);
    sfx.done();
    expect(notes).toEqual([]);

    progressStore.setSetting('sound', true);
    sfx.done();
    expect(notes.map((n) => n.freq)).toEqual([784, 1047, 1319, 1568]);
    expect(notes.every((n) => n.type === 'sine')).toBe(true);
    expect(notes.map((n) => n.at - 5).map((t) => Math.round(t * 100) / 100)).toEqual([0, 0.07, 0.14, 0.21]);
    // softer than the win jingle (triangle at 0.14)
    for (const n of notes) expect(n.peak).toBeLessThanOrEqual(0.07);
    expect(notes[3].peak).toBe(0.05);
  });

  it('follows Sounds alone: Sounds off with Voice on is silent, and Voice off with Sounds on still chimes', async () => {
    // sound.ts keeps one AudioContext once made, so this case takes fresh copies of the sound and progress modules
    vi.resetModules();
    const { sfx } = await import('../sound');
    const { progressStore } = await import('../progress');
    let started = 0;
    class FakeAudio {
      state = 'running';
      currentTime = 0;
      destination = {};
      createGain() {
        const param = { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
        return { gain: param, connect: (d: unknown) => d };
      }
      createOscillator() {
        return { type: 'sine', frequency: { setValueAtTime() {} }, connect: (d: unknown) => d, start() { started++; }, stop() {} };
      }
    }
    vi.stubGlobal('AudioContext', FakeAudio);

    progressStore.setSetting('sound', false);
    progressStore.setSetting('voice', true);
    sfx.done();
    expect(started).toBe(0);

    progressStore.setSetting('sound', true);
    progressStore.setSetting('voice', false);
    sfx.done();
    expect(started).toBe(4);
    progressStore.setSetting('voice', true);
  });

  it('never throws, with Sounds off or on and no audio in the page', () => {
    progressStore.setSetting('sound', false);
    expect(() => sfx.done()).not.toThrow();
    progressStore.setSetting('sound', true);
    expect(() => sfx.done()).not.toThrow();
  });
});
