/**
 * Home's speaker (critique P1 brief, item 2). Home is server-rendered here for what shows (the speaker and its
 * name, with Voice on and off); the reading itself runs through createReadAloud with a recording voice, a plain
 * event target for the page and fake timers, which is the same code Home's hook drives. The pointer and
 * scrolling journeys on a real page are in e2e/home-read.spec.ts.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { GAMES } from '../games/registry';
import { emptyState, progressStore } from '../shared/progress';
import { READ_INTRO, READ_SETTLE_MS, cardForLine, createReadAloud, readLines, type ReadPage, type ReadState } from './logic/readAloud';

const TEN_LINES = [
  'Pick a game.',
  'Brick Escape.',
  'Brick Drop.',
  'Letter Builder.',
  'Color Mixer.',
  'Shape Sorter.',
  'Pattern Train.',
  'Number Line-up.',
  'Picture Builder.',
  'Brick Calculator.',
];

describe('what the speaker says', () => {
  it('is "Pick a game." and then the nine titles, each with a full stop, from the registry', () => {
    expect(GAMES.map((g) => g.title)).toHaveLength(9);
    expect(readLines(GAMES.map((g) => g.title))).toEqual(TEN_LINES);
  });

  it('lights nothing for the intro and card i for line i + 1', () => {
    expect(READ_INTRO).toBe('Pick a game.');
    expect(cardForLine(null)).toBeNull();
    expect(cardForLine(0)).toBeNull();
    expect(cardForLine(1)).toBe(0);
    expect(cardForLine(9)).toBe(8);
  });

  it('has no em or en dashes', () => {
    for (const line of TEN_LINES) expect(line).not.toMatch(/[\u2013\u2014]/);
  });
});

/** A page that records its listeners and lets a test fire events at chosen targets. */
function fakePage() {
  const listeners = new Map<string, Set<(e: Event) => void>>();
  const page: ReadPage & { fire(type: string, init?: Record<string, unknown>): void; count(): number } = {
    visibilityState: 'visible',
    addEventListener: (type, fn) => void (listeners.get(type) ?? listeners.set(type, new Set()).get(type)!).add(fn),
    removeEventListener: (type, fn) => void listeners.get(type)?.delete(fn),
    fire: (type, init = {}) => listeners.get(type)?.forEach((fn) => fn({ type, ...init } as unknown as Event)),
    count: () => [...listeners.values()].reduce((n, set) => n + set.size, 0),
  };
  return page;
}

/** A recording stand-in for sayInTurn: the test starts and ends lines itself. */
function fakeVoice() {
  const v = {
    lines: [] as string[][],
    onLine: [] as ((i: number | null) => void)[],
    stopped: 0,
    speak: ((lines: string[], onLine: (i: number | null) => void) => {
      v.lines.push(lines);
      v.onLine.push(onLine);
      return () => {
        v.stopped++;
        onLine(null);
      };
    }) as never,
    start: (i: number) => v.onLine.at(-1)!(i),
    end: () => v.onLine.at(-1)!(null),
  };
  return v;
}

function setup(opts: { speak?: ReturnType<typeof fakeVoice>['speak'] } = {}) {
  const voice = fakeVoice();
  const page = fakePage();
  const states: ReadState[] = [];
  const reader = createReadAloud({ lines: TEN_LINES, speak: opts.speak ?? voice.speak, onChange: (s) => states.push(s) });
  const detach = reader.attach(page, { ignore: (t) => (t as { speaker?: boolean } | null)?.speaker === true });
  return { voice, page, states, reader, detach, last: () => states.at(-1)! };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the reading', () => {
  it('a tap passes exactly the ten lines and shows the speaker pressed', () => {
    const t = setup();
    t.reader.toggle();
    expect(t.voice.lines).toEqual([TEN_LINES]);
    expect(t.last()).toEqual({ reading: true, line: null });
  });

  it('rings card i while line i + 1 is current, and no other card', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(0);
    expect(cardForLine(t.last().line)).toBeNull();
    for (let line = 1; line <= 9; line++) {
      t.voice.start(line);
      expect(t.last().line).toBe(line);
      expect(cardForLine(t.last().line)).toBe(line - 1);
    }
  });

  it('keeps the last card ringed for 300 ms after the last title, then clears the ring and the speaker', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(9);
    t.voice.end();
    expect(t.last()).toEqual({ reading: true, line: 9 });
    vi.advanceTimersByTime(READ_SETTLE_MS - 1);
    expect(t.last().line).toBe(9);
    vi.advanceTimersByTime(1);
    expect(t.last()).toEqual({ reading: false, line: null });
  });

  it('clears at once when the voice ends before any title (no voice, watchdog, error)', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.end();
    expect(t.last()).toEqual({ reading: false, line: null });
    t.reader.toggle();
    t.voice.start(0);
    t.voice.end();
    expect(t.last()).toEqual({ reading: false, line: null });
  });

  it('ends at once and never shows the speaker pressed when Voice is off (the speech ends before it returns)', () => {
    const t = setup({
      speak: ((_lines: string[], onLine: (i: number | null) => void) => {
        onLine(null);
        return () => {};
      }) as never,
    });
    t.reader.toggle();
    expect(t.last()).toEqual({ reading: false, line: null });
    t.reader.toggle();
    expect(t.last()).toEqual({ reading: false, line: null });
  });

  it('a second tap on the speaker stops it, cancels the speech and a third starts it again', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(3);
    t.reader.toggle();
    expect(t.voice.stopped).toBe(1);
    expect(t.last()).toEqual({ reading: false, line: null });
    t.reader.toggle();
    expect(t.voice.lines).toHaveLength(2);
    expect(t.last().reading).toBe(true);
  });

  it('does not light a card from a line that arrives after it was stopped', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(2);
    t.reader.stop();
    const before = t.states.length;
    t.voice.start(3);
    t.voice.end();
    expect(t.states).toHaveLength(before);
    expect(t.last()).toEqual({ reading: false, line: null });
  });

  it('clears at once, with no 300 ms wait, when the voice ends part of the way through the titles', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(5);
    t.voice.end();
    expect(t.last()).toEqual({ reading: false, line: null });
    vi.advanceTimersByTime(READ_SETTLE_MS * 2);
    expect(t.states.filter((s) => !s.reading)).toHaveLength(1);
  });

  it('start() while reading does not start a second reading', () => {
    const t = setup();
    t.reader.start();
    t.voice.start(2);
    t.reader.start();
    expect(t.voice.lines).toHaveLength(1);
    expect(t.last()).toEqual({ reading: true, line: 2 });
  });

  it('a line from an earlier reading never rings a card in the next one', () => {
    const t = setup();
    t.reader.toggle();
    const old = t.voice.onLine[0];
    t.voice.start(2);
    t.reader.toggle();
    t.reader.toggle();
    t.voice.start(0);
    old(6);
    expect(t.last()).toEqual({ reading: true, line: 0 });
    old(null);
    expect(t.last()).toEqual({ reading: true, line: 0 });
  });

  it('the 300 ms wait of a finished reading does not end a new reading started inside it', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(9);
    t.voice.end();
    t.reader.toggle(); // stops the ringed last card
    t.reader.toggle(); // and starts again
    t.voice.start(1);
    vi.advanceTimersByTime(READ_SETTLE_MS * 2);
    expect(t.last()).toEqual({ reading: true, line: 1 });
  });

  it('stop() with nothing reading does nothing, and so cannot cut off other speech', () => {
    const t = setup();
    t.reader.stop();
    expect(t.states).toEqual([]);
    expect(t.voice.stopped).toBe(0);
  });
});

describe('every way to stop it', () => {
  const reading = () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(4);
    return t;
  };
  const stoppedBy = (t: ReturnType<typeof reading>) => {
    expect(t.voice.stopped).toBe(1);
    expect(t.last()).toEqual({ reading: false, line: null });
  };

  it('a pointerdown on a card', () => {
    const t = reading();
    t.page.fire('pointerdown', { target: { card: true } });
    stoppedBy(t);
  });

  it('a click on the avatar, the sticker line, the gear or the list', () => {
    for (const target of ['avatar', 'stickers', 'gear', 'list']) {
      const t = reading();
      t.page.fire('click', { target: { target } });
      stoppedBy(t);
    }
  });

  it('Escape, but not another key', () => {
    const t = reading();
    t.page.fire('keydown', { key: 'Enter', target: {} });
    expect(t.voice.stopped).toBe(0);
    t.page.fire('keydown', { key: 'Escape' });
    stoppedBy(t);
  });

  it('the page going hidden, but not a visibility change that leaves it visible', () => {
    const t = reading();
    t.page.fire('visibilitychange');
    expect(t.voice.stopped).toBe(0);
    t.page.visibilityState = 'hidden';
    t.page.fire('visibilitychange');
    stoppedBy(t);
  });

  it('leaving Home: detaching removes every listener', () => {
    const t = reading();
    expect(t.page.count()).toBe(4);
    t.detach();
    t.reader.stop();
    expect(t.page.count()).toBe(0);
    stoppedBy(t);
  });

  it('a tap on the speaker itself is not a stop; the speaker toggles it', () => {
    const t = reading();
    t.page.fire('pointerdown', { target: { speaker: true } });
    t.page.fire('click', { target: { speaker: true } });
    expect(t.voice.stopped).toBe(0);
    expect(t.last().reading).toBe(true);
  });

  it('a tap while the last card is still ringed stops it before the 300 ms are up', () => {
    const t = setup();
    t.reader.toggle();
    t.voice.start(9);
    t.voice.end();
    t.page.fire('pointerdown', { target: {} });
    expect(t.last()).toEqual({ reading: false, line: null });
    vi.advanceTimersByTime(1000);
    expect(t.states.filter((s) => !s.reading)).toHaveLength(1);
  });

  it('after every stop, no card is ever ringed again by a late line, a late end or the 300 ms wait', () => {
    const stops: [string, (t: ReturnType<typeof reading>) => void][] = [
      ['speaker', (t) => t.reader.toggle()],
      ['card', (t) => t.page.fire('pointerdown', { target: { card: true } })],
      ['click', (t) => t.page.fire('click', { target: {} })],
      ['Escape', (t) => t.page.fire('keydown', { key: 'Escape' })],
      [
        'hidden',
        (t) => {
          t.page.visibilityState = 'hidden';
          t.page.fire('visibilitychange');
        },
      ],
      [
        'unmount',
        (t) => {
          t.detach();
          t.reader.stop();
        },
      ],
    ];
    for (const [name, stopIt] of stops) {
      const t = reading();
      const onLine = t.voice.onLine[0];
      stopIt(t);
      const after = t.states.length;
      onLine(9);
      onLine(null);
      vi.advanceTimersByTime(READ_SETTLE_MS * 3);
      expect(t.states.slice(after), name).toEqual([]);
      expect(t.last(), name).toEqual({ reading: false, line: null });
    }
  });

  it('the page listens with capture, so a card that stops the event still stops the reading', () => {
    const seen: { type: string; capture?: boolean }[] = [];
    const page: ReadPage = {
      addEventListener: (type, _fn, capture) => void seen.push({ type, capture }),
      removeEventListener: () => {},
    };
    createReadAloud({ lines: TEN_LINES, speak: fakeVoice().speak, onChange: () => {} }).attach(page);
    for (const type of ['pointerdown', 'click', 'keydown']) expect(seen).toContainEqual({ type, capture: true });
    expect(seen.map((s) => s.type)).toContain('visibilitychange');
  });

  it('taps on a page with nothing being read change nothing', () => {
    const t = setup();
    t.page.fire('pointerdown', { target: {} });
    t.page.fire('keydown', { key: 'Escape' });
    expect(t.states).toEqual([]);
  });
});

/* ---------- What Home draws ---------- */

function renderHome(): string {
  vi.stubGlobal('window', {
    location: { hash: '#/', pathname: '/', search: '', replace: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    innerWidth: 390,
    innerHeight: 844,
    setTimeout: () => 0,
    clearTimeout: () => {},
  });
  return renderToString(createElement(App)).replace(/<!-- -->/g, '');
}

describe('Home draws the speaker', () => {
  beforeEach(() => {
    vi.useRealTimers();
    progressStore.replace(emptyState());
    const maya = progressStore.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    progressStore.setActivePlayer(maya.id);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('with Voice on: a button named "Read the games aloud", not pressed, between the greeting and the gear', () => {
    const html = renderHome();
    const speaker = /<button[^>]*aria-label="Read the games aloud"[^>]*>/.exec(html)?.[0];
    expect(speaker).toBeDefined();
    expect(speaker).toContain('aria-pressed="false"');
    expect(speaker).toContain('sc-home__speaker');
    const at = (s: string) => html.indexOf(s);
    expect(at('Hi Maya!')).toBeLessThan(at('Read the games aloud'));
    expect(at('Read the games aloud')).toBeLessThan(at('Settings for grown-ups'));
  });

  it('rings no card before the speaker is tapped', () => {
    expect(renderHome()).not.toContain('is-reading');
  });

  it('keeps every card named in full', () => {
    const html = renderHome();
    expect(html).toContain('aria-label="Brick Escape. Slide bricks out their doors.');
  });

  it('with Voice off: no speaker and no empty slot', () => {
    progressStore.setSetting('voice', false);
    const html = renderHome();
    expect(html).not.toContain('Read the games aloud');
    expect(html).not.toContain('sc-home__speaker');
    expect(html).toContain('Settings for grown-ups');
  });
});
