/**
 * Review of Settings, "<name>'s games" (age-split brief, item 5), beside settingsGames.test.ts: the panel follows the
 * child picked in Settings, not the active one; the lines and statuses one point below a threshold, exactly at it
 * and past the last; a waiting game set to Hide; the head at 1 point; the rows of hidden games in place; the
 * level picker for an Extra play game, a game kept by its stars and another child; and the guard that only the
 * Settings panel, behind the grown-up check, writes a Show or Hide.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { unlockPoints } from '../games/access';
import { getGame } from '../games/registry';
import { emptyState, findPlayer, progressStore, type AgeBand, type Player } from '../shared/progress';
import { gamesLines } from './Settings';
import { pickerCopy } from './logic/levels';
import { grownUpGate, settingsReturn } from './logic/session';

function renderAt(hash: string): string {
  vi.stubGlobal('window', {
    location: { hash, pathname: '/', search: '', replace: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    innerWidth: 390,
    innerHeight: 844,
    setTimeout: () => 0,
    clearTimeout: () => {},
  });
  return renderToString(createElement(App));
}
const decode = (html: string) => html.replace(/<!-- -->/g, '').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const settings = () => {
  grownUpGate.pass();
  return decode(renderAt('#/settings'));
};
const panel = (html: string) => {
  const at = html.indexOf('aria-labelledby="set-games"');
  expect(at).toBeGreaterThan(-1);
  return html.slice(at, html.indexOf('</section>', at));
};
/** [name, status] of every row of the panel, in order. */
const rows = (html: string) =>
  [...panel(html).matchAll(/<span class="sc-gamesw__name">([^<]+)<\/span><span class="sc-gamesw__status">([^<]+)<\/span>/g)].map((m) => [m[1], m[2]]);

let kid: Player;
function child(band: AgeBand, name = 'Leo') {
  progressStore.replace(emptyState());
  kid = progressStore.addPlayer({ name, ageBand: band, color: 'orange' });
  progressStore.setActivePlayer(kid.id);
}
const me = () => findPlayer(progressStore.getState(), kid.id)!;
const points = () => unlockPoints(me());

/** Exactly `target` points (51 at most), one star at a time, on levels that never finish a chapter. */
function pointsTo(target: number) {
  const slots: [string, number][] = [
    ...[0, 1, 2, 3, 4, 5].map((lv): [string, number] => ['letters', lv]),
    ...[3, 4, 5, 6, 7].map((lv): [string, number] => ['pattern', lv]),
    ...[0, 1, 3, 4, 6, 7].map((lv): [string, number] => ['sorter', lv]),
  ];
  for (let s = 1; s <= 3; s++) {
    for (const [game, lv] of slots) {
      if (points() >= target) break;
      progressStore.recordStars(game, lv, s, kid.id);
    }
  }
  expect(points()).toBe(target);
}

beforeEach(() => {
  grownUpGate.reset();
  settingsReturn.setChild(null);
  settingsReturn.takeToast();
});
afterEach(() => {
  grownUpGate.reset();
  settingsReturn.setChild(null);
  vi.unstubAllGlobals();
});

describe('the panel follows the child picked in Settings (5.1)', () => {
  it('Leo (3 to 4) plays; the grown-up picks Maya (7 to 8): the panel is Maya’s, with her band and no points', () => {
    child('3-4');
    pointsTo(29);
    const maya = progressStore.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    progressStore.setGameOverride('drop', 'hide', maya.id);
    settingsReturn.setChild(maya.id);
    const html = panel(settings());
    expect(html).toContain("Maya's games");
    expect(html).not.toContain("Leo's games");
    expect(html).not.toContain('sc-accent-text');
    expect(html).toContain('Every game is open at ages 7 to 8.');
    expect(rows(html)[0]).toEqual(['Brick Escape', 'On Home']);
    expect(rows(html)).toContainEqual(['Brick Drop', 'Hidden']);
    expect(html).toContain('aria-label="Brick Drop on Maya\'s Home"');
  });
});

describe('the lines and statuses around a threshold (5.4)', () => {
  it('24 points: Color Mixer is next at 25 and reads "Opens at 25 points"', () => {
    child('3-4');
    pointsTo(24);
    const html = panel(settings());
    expect(html).toContain('<span class="sc-accent-text">24 points</span>');
    expect(html).toContain('Next to open: Color Mixer at 25 points.');
    expect(rows(html)[4]).toEqual(['Color Mixer', 'Opens at 25 points']);
  });

  it('exactly 25 points: Color Mixer is on Home, and Number Line-up is next at 55', () => {
    child('3-4');
    pointsTo(25);
    const html = panel(settings());
    expect(html).toContain('Next to open: Number Line-up at 55 points.');
    expect(rows(html)[4]).toEqual(['Color Mixer', 'On Home, opened at 25 points']);
    expect(rows(html)[5]).toEqual(['Number Line-up', 'Opens at 55 points']);
  });

  it('175 points and more: no game waits, and each of the five reads the points it opened at', () => {
    child('3-4');
    for (let lv = 0; points() < 175; lv++) progressStore.recordStars('escape', lv, 3, kid.id);
    const html = panel(settings());
    expect(html).toContain('Ages 3 to 4 start with four games. No game is waiting for points.');
    expect(rows(html).slice(4)).toEqual([
      ['Color Mixer', 'On Home, opened at 25 points'],
      ['Number Line-up', 'On Home, opened at 55 points'],
      ['Picture Builder', 'On Home, opened at 90 points'],
      ['Brick Calculator', 'On Home, opened at 130 points'],
      ['Brick Drop', 'On Home, opened at 175 points'],
    ]);
  });

  it('Hide on the next game: it reads "Hidden" and the line names the game after it', () => {
    child('3-4');
    progressStore.setGameOverride('mixer', 'hide', kid.id);
    const html = panel(settings());
    expect(rows(html)[4]).toEqual(['Color Mixer', 'Hidden']);
    expect(gamesLines(me())[0]).toBe('Ages 3 to 4 start with four games. Next to open: Number Line-up at 55 points.');
  });

  it('a star in a waiting game: "On Home, played before", and the line skips it', () => {
    child('3-4');
    progressStore.recordStars('mixer', 0, 1, kid.id);
    expect(points()).toBe(2);
    const html = panel(settings());
    expect(rows(html)[4]).toEqual(['Color Mixer', 'On Home, played before']);
    expect(html).toContain('Next to open: Number Line-up at 55 points.');
  });

  it('one point reads "1 point" in the head', () => {
    child('3-4');
    progressStore.recordStars('sorter', 0, 1, kid.id);
    expect(panel(settings())).toContain('<span class="sc-accent-text">1 point</span>');
  });

  it('a hidden game keeps its row in its place: nine rows, Shape Sorter first with "Hidden" and Show pressed nowhere', () => {
    child('3-4');
    progressStore.setGameOverride('sorter', 'hide', kid.id);
    const html = panel(settings());
    expect(rows(html)).toHaveLength(9);
    expect(rows(html)[0]).toEqual(['Shape Sorter', 'Hidden']);
    expect(html.match(/aria-pressed="true" aria-label="Always hide"/g)).toHaveLength(1);
    expect(html.match(/aria-pressed="true" aria-label="Always show"/g)).toBeNull();
  });

  it('ages 9 to 10: Extra play games read "On Home, in Extra play"; Show on one reads "On Home"', () => {
    child('9-10', 'Theo');
    progressStore.setGameOverride('pattern', 'show', kid.id);
    const all = Object.fromEntries(rows(settings()));
    expect(all['Shape Sorter']).toBe('On Home, in Extra play');
    expect(all['Pattern Train']).toBe('On Home');
    expect(all['Brick Escape']).toBe('On Home');
  });
});

describe('the level picker (5.7)', () => {
  it('an Extra play game is on Home: no hidden line, and Play for the active child', () => {
    child('9-10', 'Theo');
    expect(pickerCopy(getGame('sorter')!, me(), true).hidden).toBeNull();
    grownUpGate.pass();
    const html = decode(renderAt(`#/settings/levels/sorter/${kid.id}`));
    expect(html).not.toContain('is hidden on');
    expect(html).toMatch(/Play Level \d+/);
  });

  it('a game kept by its stars is on Home: no hidden line', () => {
    child('3-4');
    progressStore.recordStars('drop', 0, 1, kid.id);
    expect(pickerCopy(getGame('drop')!, me(), true).hidden).toBeNull();
  });

  it('a hidden game for another child: the line names that child and the footer sets the level for them', () => {
    child('3-4');
    const maya = progressStore.addPlayer({ name: 'Maya', ageBand: '3-4', color: 'blue' });
    grownUpGate.pass();
    const html = decode(renderAt(`#/settings/levels/drop/${maya.id}`));
    expect(html).toContain('Brick Drop is hidden on Maya’s Home. Show it under Maya’s games in Settings.');
    expect(html).toContain('Set Stage 1 for Maya');
  });

  it('without a grown-up pass the picker for a hidden game shows the check, not the line or the button', () => {
    child('3-4');
    const html = decode(renderAt(`#/settings/levels/drop/${kid.id}`));
    expect(html).not.toContain('is hidden on');
    expect(html).not.toContain('Set Stage 1');
    expect(html).toContain('Grown-up check');
  });
});

describe('only the grown-up panel writes a Show or Hide (5.1, brief 12.4)', () => {
  /** Every source file under src, tests left out. */
  const sources = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) return sources(path);
      return /\.(ts|tsx)$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
    });

  it('outside the progress store itself, setGameOverride has one caller in the app: Settings.tsx', () => {
    const root = new URL('..', import.meta.url).pathname;
    const callers = sources(root)
      .map((f) => f.slice(root.length))
      .filter((f) => !f.startsWith('shared/progress/'))
      .filter((f) => /setGameOverride\(/.test(readFileSync(join(root, f), 'utf8')));
    expect(callers).toEqual(['screens/Settings.tsx']);
  });

  it('Settings and the level picker stay behind the grown-up check: without a pass no panel and no control is drawn', () => {
    child('3-4');
    const html = decode(renderAt('#/settings'));
    expect(html).toContain('Grown-up check');
    expect(html).not.toContain('Always show');
    expect(html).not.toContain('Always hide');
  });
});
