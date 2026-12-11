/**
 * Batch C of the critique P1 fixes on a page: Letter Builder's run pill and train card (item 11), Jumps and Big
 * jumps (item 12), the solved moment's words and sounds and the level card's celebration in Letter Builder
 * (items 3 and 4), and Shape Sorter's empty holes (item 1). Each is reached the way a child reaches it: keys on
 * the tray, taps on the Hint, speaker, Next and card buttons, through React's own event system.
 *
 * There is no browser here, so the page is a small stand-in DOM. It is a copy of the one in playScreens.test.ts
 * (that file belongs to another batch, and importing a test file would run its suites here too), trimmed to what
 * these tests use. Only true outside boundaries are stand-ins: the page, the browser's voice (speechSynthesis),
 * the sound output (the sfx calls) and the clock (Vitest's fake timers). The app's own progress store, games
 * and level card run as they are.
 */
import { act, createElement, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activePlayer, emptyState, progressStore, runOf, type AgeBand } from '../shared/progress';
import { sfx } from '../shared/sound';
import { confettiLifeMs } from '../shared/ui/Confetti';
import { LEVEL_CARD_DELAY_MS } from '../shared/ui/LevelCard';
import { GAP_LINE } from './letters/copy';
import { letterColor } from './letters/data';
import LettersApp from './letters/LettersApp';
import { LEVELS } from './letters/levels';
import { PICTURE_MIN, TRAIN_CARD_H, minViewHeight, slotSize, trainMinViewHeight, traySize } from './letters/sizing';
import SorterApp from './sorter/SorterApp';
import { SHAPE_SVG, type ShapeId } from './sorter/shapes';

const HTML_NS = 'http://www.w3.org/1999/xhtml';
const ELEMENT = 1;
const TEXT = 3;
const DOCUMENT = 9;

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Listener {
  fn: (e: FakeEvent) => void;
  capture: boolean;
}

/** An event as the browser hands it to a listener; React reads the fields it needs from it. */
interface FakeEvent {
  type: string;
  target: FakeNode;
  currentTarget: FakeNode | null;
  bubbles: boolean;
  cancelable: boolean;
  defaultPrevented: boolean;
  eventPhase: number;
  timeStamp: number;
  isTrusted: boolean;
  stopped: boolean;
  preventDefault(): void;
  stopPropagation(): void;
  stopImmediatePropagation(): void;
  [field: string]: unknown;
}

class FakeNode {
  parentNode: FakeNode | null = null;
  readonly childNodes: FakeNode[] = [];
  readonly listeners = new Map<string, Listener[]>();

  constructor(
    public ownerDocument: FakeDocument | null,
    public readonly nodeType: number,
    public readonly nodeName: string,
  ) {}

  get firstChild(): FakeNode | null {
    return this.childNodes[0] ?? null;
  }
  get lastChild(): FakeNode | null {
    return this.childNodes[this.childNodes.length - 1] ?? null;
  }
  get nextSibling(): FakeNode | null {
    const p = this.parentNode;
    return p ? (p.childNodes[p.childNodes.indexOf(this) + 1] ?? null) : null;
  }
  get previousSibling(): FakeNode | null {
    const p = this.parentNode;
    return p ? (p.childNodes[p.childNodes.indexOf(this) - 1] ?? null) : null;
  }
  get parentElement(): FakeElement | null {
    return this.parentNode instanceof FakeElement ? this.parentNode : null;
  }

  appendChild<T extends FakeNode>(child: T): T {
    child.parentNode?.removeChild(child);
    this.childNodes.push(child);
    child.parentNode = this;
    return child;
  }
  insertBefore<T extends FakeNode>(child: T, before: FakeNode | null): T {
    if (!before) return this.appendChild(child);
    child.parentNode?.removeChild(child);
    const at = this.childNodes.indexOf(before);
    if (at < 0) throw new Error('insertBefore: not a child');
    this.childNodes.splice(at, 0, child);
    child.parentNode = this;
    return child;
  }
  removeChild<T extends FakeNode>(child: T): T {
    const at = this.childNodes.indexOf(child);
    if (at < 0) throw new Error('removeChild: not a child');
    this.childNodes.splice(at, 1);
    child.parentNode = null;
    // As in a browser, focus inside a removed subtree goes back to the body.
    const doc = this.ownerDocument ?? (this as unknown as FakeDocument);
    if (doc.focused && child.contains(doc.focused)) doc.focused = null;
    return child;
  }
  contains(other: FakeNode | null): boolean {
    for (let n = other; n; n = n.parentNode) if (n === this) return true;
    return false;
  }
  getRootNode(): FakeNode {
    let n: FakeNode = this;
    while (n.parentNode) n = n.parentNode;
    return n;
  }
  get isConnected(): boolean {
    return this.getRootNode().nodeType === DOCUMENT;
  }

  get textContent(): string {
    return this.childNodes.map((c) => c.textContent).join('');
  }
  set textContent(value: string | null) {
    for (const c of [...this.childNodes]) this.removeChild(c);
    if (value) this.appendChild(new FakeText(this.ownerDocument, String(value)));
  }

  addEventListener(type: string, fn: (e: FakeEvent) => void, options?: boolean | { capture?: boolean }) {
    const capture = typeof options === 'boolean' ? options : !!options?.capture;
    const list = this.listeners.get(type) ?? [];
    if (!list.some((l) => l.fn === fn && l.capture === capture)) list.push({ fn, capture });
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, fn: (e: FakeEvent) => void, options?: boolean | { capture?: boolean }) {
    const capture = typeof options === 'boolean' ? options : !!options?.capture;
    const list = this.listeners.get(type);
    if (list) this.listeners.set(type, list.filter((l) => l.fn !== fn || l.capture !== capture));
  }
}

class FakeText extends FakeNode {
  constructor(
    doc: FakeDocument | null,
    public data: string,
  ) {
    super(doc, TEXT, '#text');
  }
  get nodeValue(): string {
    return this.data;
  }
  set nodeValue(v: string) {
    this.data = v;
  }
  override get textContent(): string {
    return this.data;
  }
  override set textContent(v: string | null) {
    this.data = v ?? '';
  }
}

/** The style object React writes to: custom properties through setProperty, the rest as fields. */
function makeStyle() {
  const custom = new Map<string, string>();
  return Object.assign(Object.create(null) as Record<string, unknown>, {
    setProperty: (name: string, value: string) => void (value === '' ? custom.delete(name) : custom.set(name, String(value))),
    removeProperty: (name: string) => {
      const was = custom.get(name) ?? '';
      custom.delete(name);
      return was;
    },
    getPropertyValue: (name: string) => custom.get(name) ?? '',
  });
}

class FakeElement extends FakeNode {
  readonly attrs = new Map<string, string>();
  readonly style = makeStyle();
  readonly tagName: string;
  readonly localName: string;
  /** Where the element sits on screen, for drags and hit tests; tests set it. */
  box: Box | null = null;
  readonly captured = new Set<number>();
  scrollLeft = 0;
  scrollTop = 0;
  onclick: unknown = undefined;

  constructor(
    doc: FakeDocument,
    tag: string,
    public readonly namespaceURI: string,
  ) {
    super(doc, ELEMENT, namespaceURI === HTML_NS ? tag.toUpperCase() : tag);
    this.tagName = this.nodeName;
    this.localName = tag.toLowerCase();
  }

  setAttribute(name: string, value: unknown) {
    this.attrs.set(name, String(value));
    // A subtree turned inert loses focus, as a browser's focus fixup does.
    const doc = this.ownerDocument!;
    if (name === 'inert' && doc.focused && this.contains(doc.focused)) doc.focused = null;
    if (name === 'disabled' && doc.focused === this) doc.focused = null;
  }
  setAttributeNS(_ns: string | null, name: string, value: unknown) {
    this.setAttribute(name, value);
  }
  getAttribute(name: string): string | null {
    return this.attrs.get(name) ?? null;
  }
  hasAttribute(name: string): boolean {
    return this.attrs.has(name);
  }
  /** For Vitest's printout of an element in a failed check. */
  getAttributeNames(): string[] {
    return [...this.attrs.keys()];
  }
  removeAttribute(name: string) {
    this.attrs.delete(name);
  }
  removeAttributeNS(_ns: string | null, name: string) {
    this.attrs.delete(name);
  }
  get id(): string {
    return this.getAttribute('id') ?? '';
  }
  get className(): string {
    return this.getAttribute('class') ?? '';
  }
  get classList() {
    const list = this.className.split(/\s+/).filter(Boolean);
    return { contains: (c: string) => list.includes(c) };
  }
  get dataset(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [k, v] of this.attrs) if (k.startsWith('data-')) out[k.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())] = v;
    return out;
  }
  get children(): FakeElement[] {
    return this.childNodes.filter((c): c is FakeElement => c instanceof FakeElement);
  }

  focus() {
    this.ownerDocument!.focus(this);
  }
  blur() {
    if (this.ownerDocument!.focused === this) this.ownerDocument!.focused = null;
  }
  matches(selector: string): boolean {
    return matchesList(this, parseList(selector));
  }
  closest(selector: string): FakeElement | null {
    const list = parseList(selector);
    for (let n: FakeNode | null = this; n; n = n.parentNode) if (n instanceof FakeElement && matchesList(n, list)) return n;
    return null;
  }
  querySelectorAll(selector: string): FakeElement[] {
    const list = parseList(selector);
    return descendants(this).filter((el) => matchesList(el, list));
  }
  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  getBoundingClientRect() {
    const b = this.box ?? { left: 0, top: 0, width: 0, height: 0 };
    return { left: b.left, top: b.top, right: b.left + b.width, bottom: b.top + b.height, x: b.left, y: b.top, width: b.width, height: b.height };
  }
  setPointerCapture(id: number) {
    this.captured.add(id);
  }
  hasPointerCapture(id: number) {
    return this.captured.has(id);
  }
  releasePointerCapture(id: number) {
    this.captured.delete(id);
  }
}

class FakeDocument extends FakeNode {
  readonly documentElement: FakeElement;
  readonly head: FakeElement;
  readonly body: FakeElement;
  focused: FakeElement | null = null;
  visibilityState: 'visible' | 'hidden' = 'visible';
  /** True while the test drives the page from the keyboard: `:focus-visible` matches the focused element then. */
  keyboard = false;
  defaultView: EventStop | null = null;

  constructor() {
    super(null, DOCUMENT, '#document');
    this.documentElement = this.appendChild(new FakeElement(this, 'html', HTML_NS));
    this.head = this.documentElement.appendChild(new FakeElement(this, 'head', HTML_NS));
    this.body = this.documentElement.appendChild(new FakeElement(this, 'body', HTML_NS));
  }

  get activeElement(): FakeElement {
    return this.focused ?? this.body;
  }
  createElement(tag: string) {
    return new FakeElement(this, tag, HTML_NS);
  }
  createElementNS(ns: string, tag: string) {
    return new FakeElement(this, tag, ns);
  }
  createTextNode(text: string) {
    return new FakeText(this, text);
  }
  createComment() {
    return new FakeNode(this, 8, '#comment');
  }

  /** focus(), as a browser allows it: a connected, focusable element outside anything inert. */
  focus(el: FakeElement) {
    if (!el.isConnected || isInert(el) || !isFocusable(el)) return;
    this.focused = el;
  }

  /** Every element under a screen point, topmost first. */
  elementsFromPoint(x: number, y: number): FakeElement[] {
    return descendants(this.documentElement)
      .filter((el) => el.box && x >= el.box.left && x <= el.box.left + el.box.width && y >= el.box.top && y <= el.box.top + el.box.height)
      .reverse();
  }
}

function descendants(root: FakeNode): FakeElement[] {
  const out: FakeElement[] = [];
  const walk = (n: FakeNode) => {
    for (const c of n.childNodes) {
      if (c instanceof FakeElement) {
        out.push(c);
        walk(c);
      }
    }
  };
  walk(root);
  return out;
}

const isInert = (el: FakeElement) => !!el.closest('[inert]');

function isFocusable(el: FakeElement): boolean {
  if (el.hasAttribute('tabindex')) return true;
  if (el.localName === 'button' || el.localName === 'input' || el.localName === 'select' || el.localName === 'textarea') return !el.hasAttribute('disabled');
  return el.localName === 'a' && el.hasAttribute('href');
}

/* ---------- A selector engine for the selectors the app and these tests use ---------- */

type Simple =
  | { kind: 'tag'; name: string }
  | { kind: 'class'; name: string }
  | { kind: 'id'; name: string }
  | { kind: 'attr'; name: string; value: string | null }
  | { kind: 'not'; list: Compound[][] }
  | { kind: 'pseudo'; name: string };
type Compound = Simple[];

const parsed = new Map<string, Compound[][]>();

/** "a, b c" into a list of complex selectors, each a list of compounds joined by descendant combinators. */
function parseList(selector: string): Compound[][] {
  const hit = parsed.get(selector);
  if (hit) return hit;
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (const ch of selector) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (ch === ',' && depth === 0) {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  parts.push(cur);
  const list = parts.map((p) => splitCompounds(p.trim()).map(parseCompound));
  parsed.set(selector, list);
  return list;
}

function splitCompounds(complex: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let cur = '';
  for (const ch of complex) {
    if (quote) {
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth--;
    else if (/\s/.test(ch) && depth === 0) {
      if (cur) out.push(cur);
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}

function parseCompound(s: string): Compound {
  const out: Compound = [];
  let i = 0;
  const name = () => {
    const m = /^[\w-]+/.exec(s.slice(i));
    if (!m) throw new Error(`Bad selector: ${s}`);
    i += m[0].length;
    return m[0];
  };
  while (i < s.length) {
    const ch = s[i];
    if (ch === '.') {
      i++;
      out.push({ kind: 'class', name: name() });
    } else if (ch === '#') {
      i++;
      out.push({ kind: 'id', name: name() });
    } else if (ch === '[') {
      const end = s.indexOf(']', i);
      const body = s.slice(i + 1, end);
      const m = /^([\w-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\]]*)))?$/.exec(body);
      if (!m) throw new Error(`Bad attribute selector: ${s}`);
      out.push({ kind: 'attr', name: m[1], value: m[2] ?? m[3] ?? m[4] ?? null });
      i = end + 1;
    } else if (ch === ':') {
      i++;
      const pseudo = name();
      if (pseudo === 'not') {
        let depth = 0;
        const start = i + 1;
        for (; i < s.length; i++) {
          if (s[i] === '(') depth++;
          else if (s[i] === ')' && --depth === 0) break;
        }
        out.push({ kind: 'not', list: parseList(s.slice(start, i)) });
        i++;
      } else out.push({ kind: 'pseudo', name: pseudo });
    } else if (ch === '*') i++;
    else out.push({ kind: 'tag', name: name().toLowerCase() });
  }
  return out;
}

function matchesSimple(el: FakeElement, s: Simple): boolean {
  switch (s.kind) {
    case 'tag':
      return el.localName === s.name;
    case 'class':
      return el.className.split(/\s+/).includes(s.name);
    case 'id':
      return el.id === s.name;
    case 'attr':
      return el.hasAttribute(s.name) && (s.value === null || el.getAttribute(s.name) === s.value);
    case 'not':
      return !matchesList(el, s.list);
    case 'pseudo':
      if (s.name === 'focus-visible') return el.ownerDocument!.keyboard && el.ownerDocument!.focused === el;
      if (s.name === 'focus') return el.ownerDocument!.focused === el;
      if (s.name === 'disabled') return el.hasAttribute('disabled');
      throw new Error(`No :${s.name} here`);
  }
}

const matchesCompound = (el: FakeElement, c: Compound) => c.every((s) => matchesSimple(el, s));

function matchesComplex(el: FakeElement, parts: Compound[]): boolean {
  if (!matchesCompound(el, parts[parts.length - 1])) return false;
  let k = parts.length - 2;
  for (let n = el.parentElement; n && k >= 0; n = n.parentElement) if (matchesCompound(n, parts[k])) k--;
  return k < 0;
}

const matchesList = (el: FakeElement, list: Compound[][]) => list.some((parts) => matchesComplex(el, parts));

/* ---------- Events ---------- */

function makeEvent(type: string, target: FakeNode, init: Record<string, unknown> = {}): FakeEvent {
  const ev: FakeEvent = {
    type,
    target,
    currentTarget: null,
    bubbles: true,
    cancelable: true,
    defaultPrevented: false,
    eventPhase: 0,
    timeStamp: Date.now(),
    isTrusted: true,
    stopped: false,
    preventDefault() {
      ev.defaultPrevented = true;
    },
    stopPropagation() {
      ev.stopped = true;
    },
    stopImmediatePropagation() {
      ev.stopped = true;
    },
    ...init,
  };
  return ev;
}

/** What can sit on an event's path: a node, or the window above the document. */
interface EventStop {
  listeners: Map<string, Listener[]>;
}

/**
 * Dispatch through the path: capture from the top down to the target, then bubble back up. As in a browser,
 * the path of a node in the page goes on past the document to its window (Brick Calculator's keys listen there).
 */
function dispatch(target: FakeNode, ev: FakeEvent): FakeEvent {
  const path: EventStop[] = [];
  for (let n: FakeNode | null = target; n; n = n.parentNode) path.push(n);
  const top = path[path.length - 1];
  if (top instanceof FakeDocument && top.defaultView) path.push(top.defaultView as EventStop);
  const run = (node: EventStop, capture: boolean | null, phase: number) => {
    ev.currentTarget = node as FakeNode;
    ev.eventPhase = phase;
    for (const l of [...(node.listeners.get(ev.type) ?? [])]) if (capture === null || l.capture === capture) l.fn(ev);
  };
  for (let i = path.length - 1; i > 0 && !ev.stopped; i--) run(path[i], true, 1);
  if (!ev.stopped) run(path[0], null, 2);
  if (ev.bubbles) for (let i = 1; i < path.length && !ev.stopped; i++) run(path[i], false, 3);
  ev.currentTarget = null;
  return ev;
}

/* =====================================================================================================
 * The test page: window, document, voice, sound and clock
 * ===================================================================================================== */

let doc: FakeDocument;
let spoken: string[];
let sounds: string[];
const roots: (() => void)[] = [];

function makeWindow(d: FakeDocument) {
  let hash = '#/';
  const listeners = new Map<string, Listener[]>();
  const capture = (options?: boolean | { capture?: boolean }) => (typeof options === 'boolean' ? options : !!options?.capture);
  const win = {
    listeners,
    document: d,
    event: undefined,
    innerWidth: 390,
    innerHeight: 844,
    HTMLIFrameElement: class {},
    location: {
      get hash() {
        return hash;
      },
      set hash(v: string) {
        hash = v.startsWith('#') ? v : `#${v}`;
      },
      pathname: '/',
      search: '',
      replace(url: string) {
        hash = url.slice(url.indexOf('#'));
      },
    },
    speechSynthesis: {
      speak: (u: { text: string }) => void spoken.push(u.text),
      cancel: () => {},
      getVoices: () => [],
      addEventListener: () => {},
    },
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    // Events from the page reach these after the document (see dispatch).
    addEventListener: (type: string, fn: (e: FakeEvent) => void, options?: boolean | { capture?: boolean }) => {
      const list = listeners.get(type) ?? [];
      if (!list.some((l) => l.fn === fn && l.capture === capture(options))) list.push({ fn, capture: capture(options) });
      listeners.set(type, list);
    },
    removeEventListener: (type: string, fn: (e: FakeEvent) => void, options?: boolean | { capture?: boolean }) => {
      const list = listeners.get(type);
      if (list) listeners.set(type, list.filter((l) => l.fn !== fn || l.capture !== capture(options)));
    },
    // Read the timers when called, so Vitest's fake ones are used.
    setTimeout: (fn: () => void, ms?: number) => setTimeout(fn, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    setInterval: (fn: () => void, ms?: number) => setInterval(fn, ms),
    clearInterval: (id: ReturnType<typeof setInterval>) => clearInterval(id),
    requestAnimationFrame: (fn: (t: number) => void) => setTimeout(() => fn(Date.now()), 16),
    cancelAnimationFrame: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    getComputedStyle: () => ({ getPropertyValue: () => '' }),
  };
  d.defaultView = win;
  return win;
}

class Utterance {
  rate = 1;
  pitch = 1;
  voice: unknown = null;
  constructor(public text: string) {}
}

beforeEach(() => {
  doc = new FakeDocument();
  spoken = [];
  sounds = [];
  vi.stubGlobal('window', makeWindow(doc));
  vi.stubGlobal('document', doc);
  vi.stubGlobal('HTMLElement', FakeElement);
  vi.stubGlobal('Element', FakeElement);
  vi.stubGlobal('SpeechSynthesisUtterance', Utterance);
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.useFakeTimers();
  for (const name of ['tap', 'good', 'wrong', 'win', 'done', 'move', 'bump', 'exit', 'line', 'lose'] as const) {
    vi.spyOn(sfx, name).mockImplementation(() => void sounds.push(name));
  }
  progressStore.replace(emptyState());
});

afterEach(() => {
  roots.splice(0).forEach((unmount) => unmount());
  progressStore.replace(emptyState());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A child on this device, active, in an age band. */
function child(band: AgeBand = '5-6', name = 'Maya') {
  const p = progressStore.addPlayer({ name, ageBand: band, color: 'blue' });
  progressStore.setActivePlayer(p.id);
  return p;
}

/** Stars on levels 0 to count - 1, so `count` is the current level. */
function starUpTo(game: string, count: number, stars = 3) {
  for (let i = 0; i < count; i++) progressStore.recordStars(game, i, stars);
}

function mount(node: ReactElement) {
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const root = createRoot(container as unknown as Element);
  act(() => root.render(node));
  let mounted = true;
  const unmount = () => {
    if (!mounted) return;
    mounted = false;
    act(() => root.unmount());
  };
  roots.push(unmount);
  return { container, unmount };
}

const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/* ---------- Reading the page the way assistive tech does ---------- */

/** Hidden from assistive tech: inside aria-hidden="true" or inert. */
const isHidden = (el: FakeElement) => !!el.closest('[aria-hidden="true"]') || isInert(el);

const IMPLICIT: Record<string, string> = { button: 'button', h1: 'heading', h2: 'heading', main: 'main', header: 'banner' };
function roleOf(el: FakeElement): string | null {
  const explicit = el.getAttribute('role');
  if (explicit) return explicit;
  if (el.localName === 'a' && el.hasAttribute('href')) return 'link';
  return IMPLICIT[el.localName] ?? null;
}
const nameOf = (el: FakeElement) => el.getAttribute('aria-label') ?? el.textContent.replace(/\s+/g, ' ').trim();

/** Every element with this role (and name) that assistive tech can reach, in page order. */
function allByRole(role: string, name?: string | RegExp, root: FakeElement = doc.body): FakeElement[] {
  return descendants(root).filter((el) => {
    if (roleOf(el) !== role || isHidden(el)) return false;
    if (name === undefined) return true;
    const n = nameOf(el);
    return typeof name === 'string' ? n === name : name.test(n);
  });
}

function byRole(role: string, name?: string | RegExp, root?: FakeElement): FakeElement {
  const found = allByRole(role, name, root);
  if (found.length !== 1) throw new Error(`Expected one ${role} named ${String(name)}, found ${found.length}: ${allByRole(role, undefined, root).map(nameOf).join(' | ')}`);
  return found[0];
}

const queryRole = (role: string, name?: string | RegExp, root?: FakeElement): FakeElement | null => allByRole(role, name, root)[0] ?? null;
const button = (name: string | RegExp, root?: FakeElement) => byRole('button', name, root);
const card = () => queryRole('dialog');

/* ---------- Acting on the page like a child ---------- */

/**
 * A mouse or finger click on an element, as a browser delivers it: nothing reaches a disabled button or
 * anything inert. The clicked element takes focus, as a click on a button does in Chrome.
 */
function click(el: FakeElement, init: Record<string, unknown> = {}) {
  if (isInert(el) || (el.localName === 'button' && el.hasAttribute('disabled'))) return false;
  act(() => {
    doc.keyboard = false;
    doc.focus(el.closest('button, a[href], [tabindex]') ?? el);
    dispatch(el, makeEvent('click', el, { button: 0, buttons: 0, detail: 1, clientX: 0, clientY: 0, ...init }));
  });
  return true;
}

/** A tap with a finger: pointer down and up on the spot, then the click. */
function tap(el: FakeElement) {
  if (isInert(el)) return false;
  const at = centre(el);
  act(() => {
    dispatch(el, makeEvent('pointerdown', el, { pointerId: 1, button: 0, buttons: 1, clientX: at.x, clientY: at.y, pointerType: 'touch', isPrimary: true }));
  });
  act(() => {
    dispatch(el, makeEvent('pointerup', el, { pointerId: 1, button: 0, buttons: 0, clientX: at.x, clientY: at.y, pointerType: 'touch', isPrimary: true }));
  });
  return click(el, { clientX: at.x, clientY: at.y });
}

const centre = (el: FakeElement) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};


/** A key on the focused element. Enter and Space on a button or link click it, as a browser does (detail 0). */
function press(key: string, init: Record<string, unknown> = {}) {
  act(() => {
    doc.keyboard = true;
    const target = doc.activeElement;
    const ev = dispatch(target, makeEvent('keydown', target, { key, code: key, keyCode: key === 'Enter' ? 13 : key === 'Escape' ? 27 : 0, repeat: false, ...init }));
    const clickable = target.localName === 'button' || (target.localName === 'a' && target.hasAttribute('href'));
    if (!ev.defaultPrevented && clickable && (key === 'Enter' || key === ' ') && !isInert(target) && !target.hasAttribute('disabled')) {
      dispatch(target, makeEvent('click', target, { button: 0, detail: 0 }));
    }
  });
}




/* =====================================================================================================
 * Letter Builder
 * ===================================================================================================== */

const NOT_THAT = 'Not that one. Try again.';
/** The words say() is given for a letter, as speech.ts letterName has them. */
const spokenName = (ch: string) => ({ A: 'ay', Z: 'zee' })[ch.toUpperCase() as 'A' | 'Z'] ?? ch.toUpperCase();

function openLetters(level: number, band: AgeBand = '5-6', opts: { voice?: boolean; params?: string[] } = {}) {
  child(band);
  starUpTo('letters', level);
  if (opts.voice === false) progressStore.setSetting('voice', false);
  return mount(createElement(LettersApp, { params: opts.params ?? [String(level + 1)] }));
}

const q = (sel: string) => doc.body.querySelector(sel);
const pill = () => q('.lb-runpill');
const trainCard = () => q('.lb-traincard');
/** The card's drawn places, left to right: a letter, or "?" for the hidden one. */
const cardRow = () => q('.lb-traincard__row')?.children.map((e) => e.textContent.trim()) ?? [];
const cardStatus = () => {
  const s = q('.lb-traincard .lb-sr');
  expect(s?.getAttribute('role')).toBe('status');
  return s!.textContent;
};
const ringed = () => doc.body.querySelectorAll('.lb-traincard__brick.is-ring').map((e) => e.textContent.trim());
const help = () => q('.lb-help')!.textContent;
const strip = () => q('.lb-traincard .lb-strip');
const said = () => spoken.slice();
const count = (list: string[], item: string) => list.filter((x) => x === item).length;

/** The letters of a plain run from its name on the pill: "A to E" is A, B, C, D, E. */
function range(name: string): string[] {
  const [a, b] = name.split(' to ');
  return Array.from({ length: b.charCodeAt(0) - a.charCodeAt(0) + 1 }, (_, i) => String.fromCharCode(a.charCodeAt(0) + i));
}

/** The answer on screen: a Jumps run from its level's fixed runs and the saved queue, else the pill's range. */
function answer(level: number): string[] {
  const def = LEVELS[level];
  if (def.kind === 'train' && def.runs) return def.runs[runOf(activePlayer(progressStore.getState()), 'letters', level)!.queue[0]].split('');
  return range(pill()!.textContent);
}

const type = (letters: string[]) => letters.forEach((ch) => press(ch));
const hint = () => click(button(/^Hint/));
/** Next puzzle as a keyboard click (detail 0), which the screen never takes for a stray tap. */
const nextPuzzle = () => click(button('Next puzzle'), { detail: 0 });
const confetti = (dialog: FakeElement) => dialog.parentElement!.children.find((c) => c.className === 'bw-confetti') ?? null;

describe('Letter Builder: the run’s pill and the train card (item 11)', () => {
  it('Level 2 at ages 5 to 6: the pill names the run between the top bar and the player strip, and the card starts with "?"', () => {
    openLetters(1);
    const p = pill()!;
    expect(p.localName).toBe('p');
    expect(p.textContent).toMatch(/^A to [A-Z]$/);
    expect(p.previousSibling && (p.previousSibling as FakeElement).className).toContain('bw-topbar');
    expect((p.nextSibling as FakeElement).className).toBe('lb-player');
    // The run's name left the card: no old label picture on a train level.
    expect(q('.lb-picture--label')).toBeNull();
    const c = trainCard()!;
    expect(c.localName).toBe('div');
    expect(c.className).toBe('lb-traincard');
    expect(roleOf(c)).toBeNull();
    expect(cardRow()).toEqual(['?']);
    expect(cardStatus()).toBe('Next letter: unknown');
    expect(q('.lb-traincard__row')!.getAttribute('aria-hidden')).toBe('true');
    expect(q('.lb-traincard__next')).toBeNull();
    const ans = answer(1);
    expect(help()).toBe(`Tap ${ans[0]} to ${ans[ans.length - 1]} in order.`);
  });

  it('right taps show the last one or two placed letters as bricks in their own colours, then "?"', () => {
    openLetters(1);
    const ans = answer(1);
    type([ans[0]]);
    expect(cardRow()).toEqual([ans[0], '?']);
    expect(help()).toBe('What comes next?');
    type([ans[1]]);
    expect(cardRow()).toEqual([ans[0], ans[1], '?']);
    type([ans[2]]);
    expect(cardRow()).toEqual([ans[1], ans[2], '?']);
    const bricks = doc.body.querySelectorAll('.lb-traincard__brick');
    expect(bricks.map((b) => b.getAttribute('data-brick'))).toEqual([letterColor(ans[1]), letterColor(ans[2])]);
    for (const b of bricks) {
      expect(b.className).toContain('lb-brick');
      expect(b.className).not.toContain('is-big');
      expect(b.className).not.toContain('is-ring');
    }
    expect(q('.lb-traincard__unknown')!.textContent).toBe('?');
    expect(cardStatus()).toBe('Next letter: unknown');
  });

  it('a slip reveals the next letter, ringed; a hint after it keeps it; placing it hides the following letter again', () => {
    openLetters(1);
    const ans = answer(1);
    type([ans[0]]);
    press(ans[ans.length - 1]);
    expect(sounds).toContain('wrong');
    expect(help()).toBe(NOT_THAT);
    expect(cardRow()).toEqual([ans[0], ans[1]]);
    expect(ringed()).toEqual([ans[1]]);
    expect(cardStatus()).toBe(`Next letter: ${ans[1]}`);
    expect(q('.lb-traincard__unknown')).toBeNull();

    // A second slip keeps the same letter shown.
    press(ans[ans.length - 1]);
    expect(ringed()).toEqual([ans[1]]);

    hint();
    expect(cardRow()).toEqual([ans[0], ans[1]]);
    expect(ringed()).toEqual([ans[1]]);
    expect(cardStatus()).toBe(`Next letter: ${ans[1]}`);
    // A plain train never shows the A to Z strip.
    expect(strip()).toBeNull();

    type([ans[1]]);
    expect(cardRow()).toEqual([ans[0], ans[1], '?']);
    expect(ringed()).toEqual([]);
    expect(cardStatus()).toBe('Next letter: unknown');
  });

  it('a hint alone, before any right tap, reveals the first letter; placing it hides the next', () => {
    openLetters(1);
    const ans = answer(1);
    hint();
    expect(cardRow()).toEqual([ans[0]]);
    expect(ringed()).toEqual([ans[0]]);
    expect(cardStatus()).toBe(`Next letter: ${ans[0]}`);
    type([ans[0]]);
    expect(cardRow()).toEqual([ans[0], '?']);
    expect(ringed()).toEqual([]);
  });

  it('a reveal never carries to the next puzzle', () => {
    openLetters(1);
    let ans = answer(1);
    press(ans[ans.length - 1]);
    expect(ringed()).toEqual([ans[0]]);
    type(ans);
    nextPuzzle();
    ans = answer(1);
    expect(cardRow()).toEqual(['?']);
    expect(ringed()).toEqual([]);
    expect(cardStatus()).toBe('Next letter: unknown');
  });

  it('once solved, the card names the run over "All in order", the status line empties, and both speakers say the solved line', () => {
    openLetters(1);
    const ans = answer(1);
    const [a, b] = [ans[0], ans[ans.length - 1]];
    click(button('Hear it again'));
    expect(said().at(-1)).toBe(`Tap the letters in order, from ${spokenName(a)} to ${spokenName(b)}.`);
    type(ans);
    expect(help()).toBe(`${a} to ${b}, all in order.`);
    expect(q('.lb-traincard__run')!.textContent).toBe(`${a} to ${b}`);
    expect(q('.lb-traincard__sub')!.textContent).toBe('All in order');
    expect(q('.lb-traincard__done')!.getAttribute('aria-hidden')).toBe('true');
    expect(q('.lb-traincard__row')).toBeNull();
    expect(cardStatus()).toBe('');
    const line = `${spokenName(a)} to ${spokenName(b)}, all in order.`;
    spoken.length = 0;
    click(button('Hear it again'));
    expect(said()).toEqual([line]);
    click(q('.lb-help-tap')!);
    expect(said()).toEqual([line, line]);
  });

  it('practice (Level 1, ages 3 to 4): "Next" over the first empty place’s letter as one big brick, never "?", and a hint never rings it', () => {
    openLetters(0, '3-4');
    const ans = answer(0);
    const next = q('.lb-traincard__next')!;
    expect(next.textContent).toBe('Next');
    expect(next.getAttribute('aria-hidden')).toBe('true');
    expect(cardRow()).toEqual([ans[0]]);
    expect(q('.lb-traincard__brick')!.className).toContain('is-big');
    expect(cardStatus()).toBe(`Next: ${ans[0]}`);
    expect(q('.lb-traincard__unknown')).toBeNull();

    // Practice takes a letter into its own place in any order: the card follows the first empty place.
    type([ans[2]]);
    expect(cardRow()).toEqual([ans[0]]);
    type([ans[0]]);
    expect(cardRow()).toEqual([ans[1]]);
    expect(cardStatus()).toBe(`Next: ${ans[1]}`);
    expect(help()).toBe('Drag each letter to its place.');

    hint();
    expect(cardRow()).toEqual([ans[1]]);
    expect(ringed()).toEqual([]);
    expect(cardStatus()).toBe(`Next: ${ans[1]}`);
    expect(q('.lb-traincard__unknown')).toBeNull();
  });

  it.each([
    [0, '5-6'],
    [0, '7-8'],
    [1, '3-4'],
  ] as const)('Level %i (0-based) at ages %s is not practice: "?" on the card, no "Next", no big brick', (level, band) => {
    openLetters(level, band);
    expect(q('.lb-traincard__next')).toBeNull();
    expect(cardRow()).toEqual(['?']);
    expect(cardStatus()).toBe('Next letter: unknown');
    const ans = answer(level);
    type([ans[0]]);
    expect(cardRow()).toEqual([ans[0], '?']);
    expect(q('.lb-traincard__brick.is-big')).toBeNull();
  });

  it('a solved practice puzzle drops "Next" and shows the run done, as every train does', () => {
    openLetters(0, '3-4');
    const ans = answer(0);
    type(ans);
    expect(q('.lb-traincard__next')).toBeNull();
    expect(q('.lb-traincard__run')!.textContent).toBe(`${ans[0]} to ${ans[ans.length - 1]}`);
    expect(q('.lb-traincard__sub')!.textContent).toBe('All in order');
    expect(cardStatus()).toBe('');
  });

  it('a train view’s least height holds the fixed 158 px card, so a short screen scrolls instead of squashing it', () => {
    openLetters(1);
    const n = answer(1).length;
    const tray = traySize(n, 390);
    const slots = slotSize(n, 390);
    const min = q('.lb-fill')!.style.getPropertyValue('--lb-min');
    expect(min).toBe(`${trainMinViewHeight(slots.h, tray)}px`);
    expect(Number.parseFloat(min) - minViewHeight(slots.h, tray)).toBe(TRAIN_CARD_H - (PICTURE_MIN + 10));
  });

  it('missing letters keep the picture’s least height', () => {
    openLetters(6);
    const view = q('.lb-fill')!;
    const cells = view.querySelector('.lb-slots')!.children.length;
    const tiles = view.querySelector('.lb-tray')!.children.length;
    expect(view.style.getPropertyValue('--lb-min')).toBe(`${minViewHeight(slotSize(cells, 390).h, traySize(tiles, 390))}px`);
  });

  it('a lower-case run (Level 5, a to m) names its run in the pill and draws its placed letters in lower case', () => {
    openLetters(4);
    expect(pill()!.textContent).toMatch(/^[a-z] to [a-z]$/);
    const ans = answer(4);
    type([ans[0], ans[1]]);
    expect(cardRow()).toEqual([ans[0], ans[1], '?']);
  });

  it.each([
    [6, 'missing letters'],
    [7, 'pairs'],
    [11, 'first sounds'],
    [15, 'spelling'],
  ] as const)('Level %i (0-based, %s) has no pill and no train card', (level, _kind) => {
    openLetters(level);
    expect(pill()).toBeNull();
    expect(trainCard()).toBeNull();
  });

  it('missing letters keep their label card', () => {
    openLetters(6);
    expect(q('.lb-picture--label')).not.toBeNull();
  });
});

describe('Letter Builder: Jumps and Big jumps (item 12)', () => {
  it('Level 25: a wide card, the pill first to last, and the gap line on screen and from both speakers, kept after a right tap', () => {
    openLetters(24, '9-10');
    const ans = answer(24);
    expect(ans.join('')).toBe('ACFG');
    expect(pill()!.textContent).toBe('A to G');
    expect(trainCard()!.className).toBe('lb-traincard is-wide');
    expect(cardRow()).toEqual(['?']);
    expect(help()).toBe(GAP_LINE);
    click(button('Hear it again'));
    expect(said().at(-1)).toBe(GAP_LINE);
    click(q('.lb-help-tap')!);
    expect(said().at(-1)).toBe(GAP_LINE);

    type(['A']);
    expect(help()).toBe(GAP_LINE);
    expect(cardRow()).toEqual(['A', '?']);
  });

  it('a slip shows the slip note, then the gap line again; it reveals the next letter but not the strip', () => {
    openLetters(24, '5-6');
    type(['A']);
    press('G');
    expect(help()).toBe(NOT_THAT);
    expect(ringed()).toEqual(['C']);
    expect(cardStatus()).toBe('Next letter: C');
    expect(strip()).toBeNull();
    expect(trainCard()!.className).not.toContain('has-strip');
    wait(1700);
    expect(help()).toBe(GAP_LINE);
  });

  it('a hint lights the run on the A to Z strip for the rest of the puzzle; it goes once the run is done', () => {
    openLetters(24, '5-6');
    type(['A']);
    hint();
    expect(ringed()).toEqual(['C']);
    const s = strip()!;
    expect(s.getAttribute('aria-hidden')).toBe('true');
    expect(trainCard()!.className).toBe('lb-traincard is-wide has-strip');
    const cells = s.children;
    expect(cells.map((c) => c.textContent).join('')).toBe('ABCDEFGHIJKLMNOPQRSTUVWXYZ');
    const lit = cells.filter((c) => c.className.includes('is-lit'));
    expect(lit.map((c) => c.textContent)).toEqual(['A', 'C', 'F', 'G']);
    for (const c of lit) expect(c.getAttribute('data-brick')).toBe(letterColor(c.textContent));
    for (const c of cells.filter((x) => !x.className.includes('is-lit'))) expect(c.hasAttribute('data-brick')).toBe(false);
    // 13 px cells on a 390 phone: under 20 px, so the small letters.
    expect(s.style.getPropertyValue('--lb-strip-cell')).toBe('13px');
    expect(s.className).toBe('lb-strip');

    type(['C']);
    expect(strip()).not.toBeNull();
    expect(ringed()).toEqual([]);
    expect(cardRow()).toEqual(['A', 'C', '?']);
    type(['F', 'G']);
    expect(help()).toBe('A C F G, all in order.');
    expect(q('.lb-traincard__run')!.textContent).toBe('A C F G');
    expect(strip()).toBeNull();
    expect(cardStatus()).toBe('');
    spoken.length = 0;
    click(button('Hear it again'));
    expect(said()).toEqual(['ay, C, F, G, all in order.']);
  });

  it('on the tablet the strip’s cells are 21 px, wide enough for the bigger letters', () => {
    Object.assign(window, { innerWidth: 834, innerHeight: 1194 });
    openLetters(24, '5-6');
    hint();
    const s = strip()!;
    expect(s.style.getPropertyValue('--lb-strip-cell')).toBe('21px');
    expect(s.className).toBe('lb-strip is-big');
  });

  it('Big jumps (Level 26): the strip lights its five letters and the solved line spaces them', () => {
    openLetters(25, '7-8');
    const ans = answer(25);
    expect(ans.join('')).toBe('AEIPW');
    expect(pill()!.textContent).toBe('A to W');
    hint();
    expect(
      strip()!
        .children.filter((c) => c.className.includes('is-lit'))
        .map((c) => c.textContent),
    ).toEqual(ans);
    type(ans);
    expect(help()).toBe('A E I P W, all in order.');
    spoken.length = 0;
    click(q('.lb-help-tap')!);
    expect(said()).toEqual(['ay, E, I, P, W, all in order.']);
  });
});

describe('Letter Builder: the solved moment’s sounds and the level card (items 3 and 4)', () => {
  /**
   * Solve the level's four puzzles by keys, with Next between them. Returns the good sounds counted after each
   * solve (650 ms on, when the view plays it) and the level card, which opens 600 ms after the fourth solve with
   * the card's own chime and nothing before it.
   */
  function solveLevel(level: number) {
    const goods: number[] = [];
    for (let n = 0; n < 3; n++) {
      type(answer(level));
      wait(700);
      goods.push(count(sounds, 'good'));
      nextPuzzle();
    }
    const chimes = count(sounds, 'done');
    type(answer(level));
    wait(LEVEL_CARD_DELAY_MS - 1);
    expect(card()).toBeNull();
    expect(count(sounds, 'done')).toBe(chimes);
    wait(1);
    const dialog = card();
    if (!dialog) throw new Error('No level card');
    expect(count(sounds, 'done')).toBe(chimes + 1);
    wait(100);
    goods.push(count(sounds, 'good'));
    return { goods, dialog };
  }

  it('Jumps: the good sound follows the first three solves only; the fourth leaves it to the card’s chime, and “Choo choo!” follows all four', () => {
    openLetters(24, '5-6');
    // The four chapter stickers are already in the book, as for a child who played Levels 1 to 24.
    for (const id of ['l1', 'l2', 'l3', 'l4']) progressStore.awardSticker(id);
    const { goods, dialog } = solveLevel(24);
    expect(goods).toEqual([1, 2, 3, 3]);
    expect(count(said(), 'Choo choo!')).toBe(4);
    expect(sounds).not.toContain('win');
    expect(count(sounds, 'done')).toBe(1);
    expect(byRole('heading', 'You finished Level 25', dialog)).toBeTruthy();
    expect(dialog.textContent).not.toContain('New sticker');
    expect(button('Play Level 26', dialog)).toBeTruthy();
    // The level's burst: the layer sits behind the card, first in the scrim, hidden from VoiceOver, 24 bricks.
    const layer = confetti(dialog)!;
    expect(dialog.parentElement!.children[0]).toBe(layer);
    expect(layer.getAttribute('aria-hidden')).toBe('true');
    expect(layer.children).toHaveLength(24);
    wait(1420);
    expect(confetti(dialog)).toBeNull();
    expect(count(sounds, 'done')).toBe(1);
    expect(sounds).not.toContain('win');
  });

  it('Big jumps finishes the game: the bigger burst, one chime, the 26-level totals; a later visit shows no burst', () => {
    const app = openLetters(25, '5-6');
    const { goods, dialog } = solveLevel(25);
    expect(goods).toEqual([1, 2, 3, 3]);
    expect(byRole('heading', 'You finished every level!', dialog)).toBeTruthy();
    expect(dialog.textContent).toContain('26 levels, 78 of 78 stars.');
    expect(allByRole('link', undefined, dialog).map(nameOf)).toEqual(['Back to games']);
    expect(allByRole('button', undefined, dialog)).toHaveLength(0);
    expect(confetti(dialog)!.children).toHaveLength(40);
    expect(count(sounds, 'done')).toBe(1);
    wait(1860);
    expect(confetti(dialog)).toBeNull();

    // A later visit: #/game/letters with every level done is the finished state, with no burst and no chime.
    app.unmount();
    mount(createElement(LettersApp, { params: [] }));
    const later = card()!;
    expect(byRole('heading', 'You finished every level!', later)).toBeTruthy();
    expect(later.textContent).toContain('26 levels, 78 of 78 stars.');
    expect(confetti(later)).toBeNull();
    wait(2000);
    expect(count(sounds, 'done')).toBe(1);
  });

  it('under Reduce Motion the Jumps card shows 14 still bricks, and the game card 20', () => {
    window.matchMedia = ((query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)', addEventListener() {}, removeEventListener() {} })) as never;
    const first = openLetters(24, '5-6');
    const levelCard = solveLevel(24).dialog;
    expect(confetti(levelCard)!.children).toHaveLength(14);
    expect(confetti(levelCard)!.children.every((p) => p.className.includes('is-still'))).toBe(true);
    first.unmount();
    mount(createElement(LettersApp, { params: ['26'] }));
    const gameCard = solveLevel(25).dialog;
    expect(confetti(gameCard)!.children).toHaveLength(20);
  });

  it('a plain train’s fourth solve also leaves out the good sound, and its card bursts as a level', () => {
    openLetters(1, '5-6');
    const { goods, dialog } = solveLevel(1);
    expect(goods).toEqual([1, 2, 3, 3]);
    expect(byRole('heading', 'You finished Level 2', dialog)).toBeTruthy();
    expect(confetti(dialog)!.children).toHaveLength(24);
    expect(count(sounds, 'done')).toBe(1);
  });
});

describe('Letter Builder with Voice off (decision 20)', () => {
  it('a plain train: no speaker and no tappable help line; the solved line shows and nothing is said', () => {
    openLetters(1, '5-6', { voice: false });
    expect(queryRole('button', 'Hear it again')).toBeNull();
    expect(q('.lb-help-tap')).toBeNull();
    const ans = answer(1);
    expect(pill()!.textContent).toBe(`${ans[0]} to ${ans[ans.length - 1]}`);
    type(ans);
    wait(700);
    expect(help()).toBe(`${ans[0]} to ${ans[ans.length - 1]}, all in order.`);
    expect(q('.lb-help-tap')).toBeNull();
    expect(queryRole('button', 'Hear it again')).toBeNull();
    expect(said()).toEqual([]);
  });

  it('Jumps: the gap line shows as plain text, the card and the strip work, and nothing is said', () => {
    openLetters(24, '5-6', { voice: false });
    expect(help()).toBe(GAP_LINE);
    expect(q('.lb-help-tap')).toBeNull();
    expect(queryRole('button', 'Hear it again')).toBeNull();
    type(['A']);
    press('G');
    expect(ringed()).toEqual(['C']);
    hint();
    expect(strip()).not.toBeNull();
    type(['C', 'F', 'G']);
    expect(help()).toBe('A C F G, all in order.');
    expect(said()).toEqual([]);
  });
});

/* =====================================================================================================
 * Shape Sorter: the empty holes (item 1)
 * ===================================================================================================== */

const holesGroup = () => byRole('group', 'Holes');
const tray = () => byRole('group', 'Shapes to place');
const openHoles = () => allByRole('button', undefined, holesGroup());
const outlineOf = (hole: FakeElement) => hole.querySelector('svg.sort-hole__outline');

function openSorter(level = 0, band: AgeBand = '5-6') {
  child(band);
  starUpTo('sorter', level);
  return mount(createElement(SorterApp, { params: [String(level + 1)] }));
}

/** The shape an SVG element draws, as SHAPE_SVG writes it. */
function geometry(el: FakeElement) {
  const n = (k: string) => Number(el.getAttribute(k));
  if (el.nodeName === 'circle') return { kind: 'circle', cx: n('cx'), cy: n('cy'), r: n('r') };
  if (el.nodeName === 'rect') return { kind: 'rect', x: n('x'), y: n('y'), width: n('width'), height: n('height'), rx: n('rx') };
  expect(el.nodeName).toBe('polygon');
  return { kind: 'polygon', points: el.getAttribute('points') };
}

/** "red circle hole" or "circle hole": the colour (null on shape levels) and the shape. */
function parseHole(name: string): { color: string | null; shape: ShapeId } {
  const words = name.replace(/ hole$/, '').split(' ');
  return words.length === 2 ? { color: words[0], shape: words[1] as ShapeId } : { color: null, shape: words[0] as ShapeId };
}

describe('Shape Sorter: an empty hole is a dark recess with a rim in its colour’s light shade', () => {
  it('Level 1: one hidden SVG per hole, the recess shade then the rim clipped to the same shape, and no solid shape', () => {
    openSorter(0);
    const holes = openHoles();
    expect(holes.length).toBeGreaterThan(1);
    const ids: string[] = [];
    for (const hole of holes) {
      const { shape } = parseHole(nameOf(hole));
      expect(hole.querySelector('.sort-shape')).toBeNull();
      expect(hole.querySelectorAll('svg')).toHaveLength(1);
      const svg = outlineOf(hole)!;
      expect(svg.getAttribute('aria-hidden')).toBe('true');
      expect(svg.getAttribute('focusable')).toBe('false');
      expect(svg.getAttribute('viewBox')).toBe('0 0 100 100');
      expect(svg.getAttribute('data-shape')).toBe(shape);
      // Every piece on a shape level is yellow, so every rim is yellow's light shade.
      expect(svg.style.getPropertyValue('--sort-rim')).toBe('var(--brick-yellow-light)');

      const [defs, recess, rim] = svg.children;
      expect(svg.children).toHaveLength(3);
      expect(defs.nodeName).toBe('defs');
      const [shade, clip] = defs.children;
      expect(shade.nodeName).toBe('linearGradient');
      expect([shade.getAttribute('x1'), shade.getAttribute('y1'), shade.getAttribute('x2'), shade.getAttribute('y2')]).toEqual(['0', '0', '0', '1']);
      expect(shade.children.map((s) => [s.getAttribute('offset'), s.getAttribute('class')])).toEqual([
        ['0', 'sort-hole__lip'],
        ['0.4', 'sort-hole__deep'],
        ['1', 'sort-hole__deep'],
      ]);
      expect(clip.nodeName).toBe('clipPath');
      const id = shade.getAttribute('id')!.replace(/-shade$/, '');
      expect(id).toMatch(/^sort[\w-]+$/);
      expect(shade.getAttribute('id')).toBe(`${id}-shade`);
      expect(clip.getAttribute('id')).toBe(`${id}-clip`);
      ids.push(id);

      // One geometry, three times: the clip, the recess filled with the shade, and the rim clipped by it.
      expect(clip.children).toHaveLength(1);
      for (const g of [clip.children[0], recess, rim]) expect(geometry(g), shape).toEqual(SHAPE_SVG[shape]);
      expect(recess.getAttribute('fill')).toBe(`url(#${id}-shade)`);
      expect(recess.hasAttribute('class')).toBe(false);
      expect(recess.hasAttribute('clip-path')).toBe(false);
      expect(rim.getAttribute('class')).toBe('sort-hole__rim');
      expect(rim.getAttribute('clip-path')).toBe(`url(#${id}-clip)`);
      expect(rim.hasAttribute('fill')).toBe(false);
    }
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('a placed piece fills its hole with its own solid shape: the outline goes, the other holes keep theirs', () => {
    openSorter(1);
    const [first] = allByRole('button', undefined, tray());
    const name = nameOf(first);
    tap(first);
    tap(button(`${name} hole`, holesGroup()));
    const filled = byRole('img', `Filled ${name} hole`, holesGroup());
    expect(filled.querySelector('svg')).toBeNull();
    const solid = filled.querySelector('.sort-shape')!;
    expect(solid.getAttribute('data-color')).toBe('yellow');
    expect(solid.getAttribute('aria-hidden')).toBe('true');
    expect(filled.className).toContain('is-filled');
    for (const hole of openHoles()) expect(outlineOf(hole)).not.toBeNull();
  });

  it.each([3, 4, 5, 6, 7, 8])('Level %i (0-based), a colour level: every rim is the light shade of the colour its name says', (level) => {
    openSorter(level);
    const rims = new Map<ShapeId, string[]>();
    for (const hole of openHoles()) {
      const { color, shape } = parseHole(nameOf(hole));
      expect(color, nameOf(hole)).not.toBeNull();
      const svg = outlineOf(hole)!;
      expect(svg.style.getPropertyValue('--sort-rim')).toBe(`var(--brick-${color}-light)`);
      expect(svg.getAttribute('data-shape')).toBe(shape);
      rims.set(shape, [...(rims.get(shape) ?? []), color!]);
    }
    // Two holes of one shape never share a rim colour.
    for (const [shape, colors] of rims) expect(new Set(colors).size, shape).toBe(colors.length);
  });

  it('Level 4: a same-shape slip names the hole’s colour, the colour its rim shows; a right placement says the colour and shape', () => {
    openSorter(3);
    const [piece] = allByRole('button', undefined, tray());
    const { color, shape } = parseHole(`${nameOf(piece)} hole`);
    const other = openHoles().find((h) => parseHole(nameOf(h)).shape === shape && parseHole(nameOf(h)).color !== color)!;
    expect(other).toBeTruthy();
    const otherColor = parseHole(nameOf(other)).color!;
    tap(piece);
    tap(other);
    expect(q('.bw-helprow__line')!.textContent).toBe(`Same shape, but this hole is ${otherColor}.`);
    expect(outlineOf(other)!.style.getPropertyValue('--sort-rim')).toBe(`var(--brick-${otherColor}-light)`);

    spoken.length = 0;
    tap(button(nameOf(piece), tray()));
    tap(button(`${color} ${shape} hole`, holesGroup()));
    expect(said()).toEqual([`${color} ${shape}`]);
    const filled = byRole('img', `Filled ${color} ${shape} hole`, holesGroup());
    expect(filled.querySelector('.sort-shape')!.getAttribute('data-color')).toBe(color);
  });
});

/* ---------- The small solve burst (owner, 2026-12-11) ---------- */

describe('Letter Builder: the small solve burst (owner, 2026-12-11)', () => {
  const solveBurst = () => q('.bw-solveburst');
  const frame = () => q('.bw-screen__frame')!;
  const LIFE = confettiLifeMs('solve', false);

  /** The burst right after a solve: the frame's first child, hidden from readers, 12 flying pieces. */
  function expectOneBurst() {
    const layer = solveBurst();
    expect(layer).not.toBeNull();
    expect(doc.body.querySelectorAll('.bw-solveburst')).toHaveLength(1);
    expect(frame().children[0]).toBe(layer);
    expect(layer!.getAttribute('aria-hidden')).toBe('true');
    expect(layer!.children).toHaveLength(12);
    return layer!;
  }

  it.each([
    ['a plain train', 1],
    ['Jumps', 24],
  ])('%s: each of the first three solves bursts once, Next takes it away, and the fourth leaves it to the level card', (_, level) => {
    openLetters(level, '5-6');
    expect(solveBurst()).toBeNull();
    for (let n = 0; n < 3; n++) {
      type(answer(level));
      const layer = expectOneBurst();
      // the view's own good sound and "Choo choo!" follow at 650 ms; the burst is still the same one
      wait(700);
      expect(solveBurst()).toBe(layer);
      // a fast Next, before the burst ends: the pieces go with the solved puzzle
      nextPuzzle();
      expect(solveBurst()).toBeNull();
      wait(LIFE);
      expect(solveBurst()).toBeNull();
    }
    type(answer(level));
    expect(solveBurst()).toBeNull();
    wait(LEVEL_CARD_DELAY_MS);
    const dialog = card()!;
    expect(confetti(dialog)!.children).toHaveLength(24);
    expect(solveBurst()).toBeNull();
    wait(2000);
    expect(solveBurst()).toBeNull();
    // no new sound: no chime but the card's one
    expect(count(sounds, 'done')).toBe(1);
  });

  it('a burst left to run out leaves 900 ms after the solve and never comes back', () => {
    openLetters(1, '5-6');
    type(answer(1));
    const layer = expectOneBurst();
    wait(LIFE - 1);
    expect(solveBurst()).toBe(layer);
    wait(1);
    expect(solveBurst()).toBeNull();
    wait(3000);
    expect(solveBurst()).toBeNull();
  });

  it('reduced motion: the solve shows 8 still pieces', () => {
    window.matchMedia = ((query: string) => ({ matches: query === '(prefers-reduced-motion: reduce)', addEventListener() {}, removeEventListener() {} })) as never;
    openLetters(1, '5-6');
    type(answer(1));
    const layer = solveBurst()!;
    expect(layer.children).toHaveLength(8);
    expect(layer.children.every((p) => p.className.includes('is-still'))).toBe(true);
    wait(confettiLifeMs('solve', true));
    expect(solveBurst()).toBeNull();
  });

  it('leaving the screen mid-burst takes the pieces away with it', () => {
    const app = openLetters(1, '5-6');
    type(answer(1));
    expectOneBurst();
    wait(200);
    app.unmount();
    expect(solveBurst()).toBeNull();
    wait(2000);
    expect(solveBurst()).toBeNull();
  });

  it('the finished state on a later visit never bursts', () => {
    child('5-6');
    starUpTo('letters', LEVELS.length);
    mount(createElement(LettersApp, { params: [] }));
    expect(card()).not.toBeNull();
    wait(2000);
    expect(solveBurst()).toBeNull();
  });
});
