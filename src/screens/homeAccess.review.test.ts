/**
 * Review of Home by age (age-split brief, item 4), beside homeAccess.test.ts: Extra play under Show and Hide, the
 * New pill at the threshold and around it, a game kept by its stars at ages 3 to 4, a band change between two
 * renders, and the speaker's lines in each case. App is server-rendered with a stand-in window that carries only
 * the hash, as homeAccess.test.ts does.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { unlockPoints } from '../games/access';
import { GAME_IDS, getGame, type GameId } from '../games/registry';
import { emptyState, findPlayer, progressStore, type AgeBand, type Player } from '../shared/progress';
import { homeTitles } from './Home';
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
const home = () => decode(renderAt('#/'));

const cards = (html: string) => [...html.matchAll(/<a class="sc-gamecard[^"]*" href="#\/game\/([a-z]+)"/g)].map((m) => m[1]);
/** The cards of the list after a heading, up to that list's end. */
const listAfter = (html: string, heading: string) => {
  const at = html.indexOf(`>${heading}</h2>`);
  if (at < 0) return [];
  return cards(html.slice(at, html.indexOf('</ul>', at)));
};
/** The markup of one game's card. */
const cardOf = (html: string, id: string) => {
  const at = html.indexOf(`href="#/game/${id}"`);
  expect(at).toBeGreaterThan(-1);
  return html.slice(at, html.indexOf('</a>', at));
};
const titlesOf = (ids: readonly string[]) => ids.map((id) => getGame(id as GameId)!.title);

let kid: Player;
function child(band: AgeBand, name = 'Leo') {
  progressStore.replace(emptyState());
  kid = progressStore.addPlayer({ name, ageBand: band, color: 'orange' });
  progressStore.setActivePlayer(kid.id);
}
const me = () => findPlayer(progressStore.getState(), kid.id)!;
const points = () => unlockPoints(me());

/**
 * Brings the child to exactly `target` points (51 at most), one star at a time, on levels that never finish a
 * chapter: Letter Builder 1 to 6, Pattern Train 4 to 8, Shape Sorter 1, 2, 4, 5, 7 and 8. Each star adds 1.
 */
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
});
afterEach(() => vi.unstubAllGlobals());

describe('Extra play under Show and Hide (4.1, owner answer 5)', () => {
  it('Show on Shape Sorter moves it into the main list at its registry place; the speaker and the ring follow', () => {
    child('9-10', 'Theo');
    progressStore.setGameOverride('sorter', 'show', kid.id);
    const html = home();
    expect(listAfter(html, 'Games')).toEqual(['escape', 'drop', 'letters', 'sorter', 'builder', 'math']);
    expect(listAfter(html, 'Extra play')).toEqual(['mixer', 'pattern', 'numbers']);
    expect(homeTitles(me())).toEqual(titlesOf(cards(html)));
  });

  it('Hide on an Extra play game takes its card away; the other three stay under Extra play', () => {
    child('9-10', 'Theo');
    progressStore.setGameOverride('pattern', 'hide', kid.id);
    const html = home();
    expect(listAfter(html, 'Extra play')).toEqual(['mixer', 'sorter', 'numbers']);
    expect(cards(html)).not.toContain('pattern');
    expect(homeTitles(me())).not.toContain('Pattern Train');
    expect(homeTitles(me())).toHaveLength(8);
  });

  it('Hide on all four Extra play games: no Extra play heading and one list', () => {
    child('9-10', 'Theo');
    for (const id of ['mixer', 'sorter', 'pattern', 'numbers'] as const) progressStore.setGameOverride(id, 'hide', kid.id);
    const html = home();
    expect(html).not.toContain('Extra play');
    expect(html.match(/<ul class="sc-games/g)).toHaveLength(1);
    expect(cards(html)).toEqual(['escape', 'drop', 'letters', 'builder', 'math']);
  });

  it('Show on all four Extra play games: nine cards in one list, in the registry order', () => {
    child('9-10', 'Theo');
    for (const id of ['mixer', 'sorter', 'pattern', 'numbers'] as const) progressStore.setGameOverride(id, 'show', kid.id);
    const html = home();
    expect(html).not.toContain('Extra play');
    expect(html.match(/<ul class="sc-games/g)).toHaveLength(1);
    expect(cards(html)).toEqual([...GAME_IDS]);
  });

  it('only Extra play games left: the speaker still shows and reads them', () => {
    child('9-10', 'Theo');
    for (const id of ['escape', 'drop', 'letters', 'builder', 'math'] as const) progressStore.setGameOverride(id, 'hide', kid.id);
    const html = home();
    expect(listAfter(html, 'Extra play')).toEqual(['mixer', 'sorter', 'pattern', 'numbers']);
    expect(html).toContain('aria-label="Read the games aloud"');
    expect(homeTitles(me())).toEqual(['Color Mixer', 'Shape Sorter', 'Pattern Train', 'Number Line-up']);
    expect(html).not.toContain('A grown-up can show games in Settings.');
  });
});

describe('the New pill around the threshold (3.9, owner answer 6)', () => {
  it('24 points: Color Mixer has no card yet', () => {
    child('3-4');
    pointsTo(24);
    expect(cards(home())).toEqual(['sorter', 'pattern', 'letters', 'escape']);
  });

  it('exactly 25 points: Color Mixer joins last with New, and nothing else has the pill', () => {
    child('3-4');
    pointsTo(25);
    const html = home();
    expect(cards(html)).toEqual(['sorter', 'pattern', 'letters', 'escape', 'mixer']);
    expect(cardOf(html, 'mixer')).toContain('<span class="bw-pill bw-pill--yellow">New</span>');
    expect(html.match(/bw-pill--yellow/g)).toHaveLength(1);
  });

  it('the pill stays until the first visit: more stars and runs in other games leave it', () => {
    child('3-4');
    pointsTo(25);
    expect(cardOf(home(), 'mixer')).toContain('>New</span>');
    progressStore.recordStars('escape', 0, 3, kid.id);
    progressStore.startRun('sorter', 8, { set: 'sorter:1', seed: 0 }, kid.id);
    expect(cardOf(home(), 'mixer')).toContain('>New</span>');
    // The first visit saves Color Mixer's run: the pill goes.
    progressStore.startRun('mixer', 0, { set: 'mixer:1', seed: 7 }, kid.id);
    expect(cardOf(home(), 'mixer')).not.toContain('>New</span>');
    expect(cardOf(home(), 'mixer')).toContain('>Level 1</span>');
  });

  it('two games open at once (60 points, no visit): both have New, in rank order at the end', () => {
    child('3-4');
    for (let lv = 0; points() < 60; lv++) progressStore.recordStars('escape', lv, 3, kid.id);
    expect(points()).toBeLessThan(90);
    const html = home();
    expect(cards(html)).toEqual(['sorter', 'pattern', 'letters', 'escape', 'mixer', 'numbers']);
    expect(html.match(/bw-pill--yellow/g)).toHaveLength(2);
    expect(html).toContain(`aria-label="Number Line-up. ${getGame('numbers')!.sub}. New game."`);
  });

  it('a star in the opened game, with no run, is not new: the pill names the level', () => {
    child('3-4');
    pointsTo(25);
    progressStore.recordStars('mixer', 0, 2, kid.id);
    const html = home();
    expect(cardOf(html, 'mixer')).not.toContain('bw-pill--yellow');
    expect(html).not.toContain('New game.');
  });

  it('a move up to 5 to 6 takes the pill away: the game is open by age, not by points', () => {
    child('3-4');
    pointsTo(30);
    expect(home()).toContain('New game.');
    progressStore.updatePlayer(kid.id, { ageBand: '5-6' });
    const html = home();
    expect(html).not.toContain('New game.');
    expect(html).not.toContain('bw-pill--yellow');
  });
});

describe('a game kept by its stars at ages 3 to 4 (owner answer 1)', () => {
  it('a star in Brick Drop at 3 points: Brick Drop is on Home, last in rank order, with no New pill', () => {
    child('3-4');
    progressStore.recordStars('drop', 0, 1, kid.id);
    expect(points()).toBe(3);
    const html = home();
    expect(cards(html)).toEqual(['sorter', 'pattern', 'letters', 'escape', 'drop']);
    expect(cardOf(html, 'drop')).not.toContain('bw-pill--yellow');
    expect(homeTitles(me())).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape', 'Brick Drop']);
  });

  it('Hide wins over the stars: Brick Drop goes', () => {
    child('3-4');
    progressStore.recordStars('drop', 0, 1, kid.id);
    progressStore.setGameOverride('drop', 'hide', kid.id);
    expect(cards(home())).not.toContain('drop');
  });
});

describe('a band change between two renders of Home', () => {
  it('7 to 8, then 3 to 4, then 9 to 10: the cards, the discovery, the sticker line and the speaker follow the band', () => {
    child('7-8', 'Maya');
    let html = home();
    expect(cards(html)).toEqual([...GAME_IDS]);
    expect(html).toContain('href="#/game/mixer"');
    expect(html).toContain('0/40 stickers');

    progressStore.updatePlayer(kid.id, { ageBand: '3-4' });
    html = home();
    expect(cards(html)).toEqual(['sorter', 'pattern', 'letters', 'escape']);
    expect(/<a class="sc-discovery" href="([^"]+)"/.exec(html)?.[1]).toBe('#/game/sorter');
    expect(html).toContain('0/27 stickers');
    expect(homeTitles(me())).toEqual(['Shape Sorter', 'Pattern Train', 'Letter Builder', 'Brick Escape']);

    progressStore.updatePlayer(kid.id, { ageBand: '9-10' });
    html = home();
    expect(listAfter(html, 'Extra play')).toEqual(['mixer', 'sorter', 'pattern', 'numbers']);
    expect(/<a class="sc-discovery" href="([^"]+)"/.exec(html)?.[1]).toBe('#/game/escape');
    expect(html).toContain('0/40 stickers');
  });

  it('a Show set at 3 to 4 still counts after a move to 9 to 10: Color Mixer sits in the main list, not under Extra play', () => {
    child('3-4');
    progressStore.setGameOverride('mixer', 'show', kid.id);
    progressStore.updatePlayer(kid.id, { ageBand: '9-10' });
    const html = home();
    expect(listAfter(html, 'Games')).toContain('mixer');
    expect(listAfter(html, 'Extra play')).toEqual(['sorter', 'pattern', 'numbers']);
  });
});
