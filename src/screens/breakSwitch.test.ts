/**
 * Break: Switch player asks for the grown-up check (critique P1 brief, item 7). Break is server-rendered for
 * what shows (the button, the check with its intro line, the PIN check when a PIN is set); the moves between
 * views are checked on nextBreakView, which Break runs; the taps, Cancel with focus back on the button, and
 * a right answer landing on Who's playing run in a real browser in e2e/break-switch.spec.ts.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PIN_ITEM, familyPin } from './logic/familyPin';
import { SWITCH_INTRO, SWITCH_PASS_PATH, nextBreakView, type BreakEvent, type BreakView } from './logic/breakView';
import { emptyState, progressStore } from '../shared/progress';
import Break from './Break';

vi.setConfig({ testTimeout: 30_000 });

const decode = (html: string) => html.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'");

function stubWindow(storage = new Map<string, string>()) {
  vi.stubGlobal('window', {
    location: { hash: '#/break', pathname: '/', search: '', replace: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    innerWidth: 390,
    innerHeight: 844,
    setTimeout: () => 0,
    clearTimeout: () => {},
    localStorage: {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => void storage.set(k, v),
      removeItem: (k: string) => void storage.delete(k),
    },
  });
}

const renderBreak = (initialView?: BreakView) => decode(renderToString(createElement(Break, { initialView })));

beforeEach(() => {
  stubWindow();
  progressStore.replace(emptyState());
  const maya = progressStore.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
  progressStore.setActivePlayer(maya.id);
  progressStore.addMinutesPlayed(maya.dailyLimit);
});

afterEach(() => vi.unstubAllGlobals());

describe('Break with a sibling', () => {
  beforeEach(() => {
    progressStore.addPlayer({ name: 'Leo', ageBand: '5-6', color: 'green' });
  });

  it('shows Switch player as a button, not a link to Who’s playing', () => {
    const html = renderBreak();
    expect(html).toMatch(/<button[^>]*class="sc-btn sc-btn--secondary sc-btn--switch"[^>]*>Switch player<\/button>/);
    expect(html).not.toMatch(/<a [^>]*>\s*Switch player/);
    expect(html).not.toContain('href="#/players"');
  });

  it('keeps Grown-ups: add time beside it', () => {
    expect(renderBreak()).toContain('>Grown-ups: add time</button>');
  });

  it('opens the check with its intro line under the Grown-up check heading, and a sum', () => {
    const html = renderBreak('switch');
    expect(html).toContain('>Grown-up check</h2>');
    expect(html).toContain(`<p class="sc-sub">${SWITCH_INTRO}</p>`);
    expect(html.indexOf('Grown-up check')).toBeLessThan(html.indexOf(SWITCH_INTRO));
    expect(html).toMatch(/What is \d+ \+ \d+\?/);
    expect(html).toContain('>Cancel</button>');
    expect(html).toContain('>Check</button>');
  });

  it('hides the speaker, the saved line and both foot buttons while the check shows', () => {
    const html = renderBreak('switch');
    expect(html).not.toContain('Read it aloud');
    expect(html).not.toContain('Switch player');
    expect(html).not.toContain('Grown-ups: add time');
    expect(html).not.toContain('Build something with real bricks');
  });

  it('shows the sum check for add time with no intro line, as before', () => {
    const html = renderBreak('gate');
    expect(html).toContain('>Grown-up check</h2>');
    expect(html).not.toContain(SWITCH_INTRO);
  });

  it('asks for the PIN, with the same intro line, when a family PIN is set', async () => {
    await familyPin.setPin('2580');
    const html = renderBreak('switch');
    expect(html).toContain('Enter the family PIN.');
    expect(html).toContain(SWITCH_INTRO);
    expect(html).not.toContain('What is');
    expect(html).toContain('Forgot the PIN?');
  });

  it('with the PIN locked, shows the lock line and a Check that cannot be pressed, with Cancel still there', async () => {
    await familyPin.setPin('2580');
    const record = JSON.parse(window.localStorage.getItem(PIN_ITEM)!);
    window.localStorage.setItem(PIN_ITEM, JSON.stringify({ ...record, fails: 3, lockUntil: Date.now() + 30_000 }));
    expect(familyPin.status().lockedForMs).toBeGreaterThan(0);
    const html = renderBreak('switch');
    expect(html).toContain(SWITCH_INTRO);
    expect(html).toMatch(/Too many tries\. Try again in (30|29) seconds\./);
    expect(html).toMatch(/<button type="submit"[^>]*disabled=""[^>]*>Check<\/button>/);
    expect(html).toContain('>Cancel</button>');
    expect(html).toContain('Forgot the PIN?');
  });

  it('shows no placeholder text on Break or on its switch check', () => {
    expect(renderBreak()).not.toContain('PLACEHOLDER');
    expect(renderBreak('switch')).not.toContain('PLACEHOLDER');
  });

  it('asks for the sum again once the PIN is gone', async () => {
    await familyPin.setPin('2580');
    familyPin.clearPin('off');
    expect(renderBreak('switch')).toMatch(/What is \d+ \+ \d+\?/);
  });

  it('keeps the speaker with Voice on and drops it with Voice off, on the Break view', () => {
    expect(renderBreak()).toContain('Read it aloud');
    progressStore.setSetting('voice', false);
    const html = renderBreak();
    expect(html).not.toContain('Read it aloud');
    expect(html).toContain('>Switch player</button>');
  });
});

describe('Break with one child', () => {
  it('has no Switch player button and nothing else changes', () => {
    const html = renderBreak();
    expect(html).not.toContain('Switch player');
    expect(html).toContain('>Grown-ups: add time</button>');
    expect(html).toContain('Time for a break, Maya');
  });
});

describe('the moves between Break’s views', () => {
  const step = (view: BreakView, event: BreakEvent) => nextBreakView(view, event);

  it('Switch player opens the switch check; Cancel returns to Break', () => {
    expect(step('break', 'switchPlayer')).toEqual({ view: 'switch' });
    expect(step('switch', 'cancel')).toEqual({ view: 'break' });
  });

  it('a pass on the switch check goes to Who’s playing, and marks nothing else', () => {
    expect(SWITCH_PASS_PATH).toBe('/players');
    expect(step('switch', 'pass')).toEqual({ view: 'switch', go: '/players' });
  });

  it('add time still goes gate, then extend, and Keep the break and Cancel return to Break', () => {
    expect(step('break', 'addTime')).toEqual({ view: 'gate' });
    expect(step('gate', 'pass')).toEqual({ view: 'extend' });
    expect(step('gate', 'cancel')).toEqual({ view: 'break' });
    expect(step('extend', 'keepBreak')).toEqual({ view: 'break' });
  });

  it('a pass on the Break view itself does nothing', () => {
    expect(step('break', 'pass')).toEqual({ view: 'break' });
  });

  it('has no em or en dashes in the intro line', () => {
    expect(SWITCH_INTRO).not.toMatch(/[\u2013\u2014]/);
  });
});
