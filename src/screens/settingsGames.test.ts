/**
 * Settings, "<name>'s games" (age-split brief, item 5): the panel's place, head, points and lines for each band,
 * the nine rows in the child's Home order with their statuses and three-way controls, the reset sentences, the
 * level picker for a hidden game, and the support question. Settings and the picker are server-rendered through
 * App after a grown-up pass, with a stand-in window that carries only the hash.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { accessFor, homeOrder } from '../games/access';
import { getGame, type GameId } from '../games/registry';
import { emptyState, findPlayer, progressStore, type AgeBand, type Player } from '../shared/progress';
import { gameStatus, gamesLines, pointsText, resetBody } from './Settings';
import { helpFaqs } from './logic/help';
import { afterGameReset, hidesAgainLine, pickerCopy } from './logic/levels';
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
/** The games panel's markup, from its section to the next one. */
const panel = (html: string) => {
  const at = html.indexOf('aria-labelledby="set-games"');
  expect(at).toBeGreaterThan(-1);
  return html.slice(at, html.indexOf('</section>', at));
};
/** The games of the panel's rows, in order, read from their group names. */
const rowGames = (html: string, name: string) => [...panel(html).matchAll(new RegExp(`role="group" aria-label="([^"]+) on ${name}'s Home"`, 'g'))].map((m) => m[1]);

let kid: Player;
function child(band: AgeBand, name = 'Leo') {
  progressStore.replace(emptyState());
  kid = progressStore.addPlayer({ name, ageBand: band, color: 'orange' });
  progressStore.setActivePlayer(kid.id);
}
const me = () => findPlayer(progressStore.getState(), kid.id)!;
const title = (id: GameId) => getGame(id)!.title;

/** Leo after his first new game: Pattern Train 1 to 3 (3, 3, 3), Shape Sorter 1 to 3 (3, 2, 3), Letter Builder 1 (2): 29 points. */
function leoAt29() {
  child('3-4');
  [3, 3, 3].forEach((s, lv) => progressStore.recordStars('pattern', lv, s, kid.id));
  [3, 2, 3].forEach((s, lv) => progressStore.recordStars('sorter', lv, s, kid.id));
  progressStore.recordStars('letters', 0, 2, kid.id);
}

beforeEach(() => {
  grownUpGate.reset();
  settingsReturn.setChild(null);
  settingsReturn.takeToast();
});
afterEach(() => {
  grownUpGate.reset();
  vi.unstubAllGlobals();
});

describe('the panel’s place and gate (5.1)', () => {
  it('follows the age panel and comes before the timer panel', () => {
    child('7-8', 'Maya');
    const html = settings();
    const age = html.indexOf('aria-labelledby="set-age"');
    const games = html.indexOf('aria-labelledby="set-games"');
    const timer = html.indexOf('aria-labelledby="set-timer"');
    expect(age).toBeGreaterThan(-1);
    expect(games).toBeGreaterThan(age);
    expect(timer).toBeGreaterThan(games);
  });

  it('is behind the grown-up check: without a pass Settings does not draw it', () => {
    child('3-4');
    const html = decode(renderAt('#/settings'));
    expect(html).not.toContain('set-games');
    expect(html).not.toContain("Leo's games");
  });
});

describe('head and lines (5.3, 5.4)', () => {
  it('ages 3 to 4: "Leo’s games", his points, the next game to open and how points work', () => {
    leoAt29();
    const html = panel(settings());
    expect(html).toContain('<h2 id="set-games" class="sc-panel__title sc-panel__title--sm">Leo\'s games</h2>');
    expect(html).toContain('<span class="sc-accent-text">29 points</span>');
    expect(html).toContain('Ages 3 to 4 start with four games. Next to open: Number Line-up at 55 points.');
    expect(html).toContain('A star earns 1, 2 or 3 points, by game. A finished chapter earns 5 times that.');
    expect(html).toContain("By age follows Leo's age and points. Show and Hide stay until you change them.");
  });

  it('a new child of 3 to 4: 0 points and Color Mixer at 25 next', () => {
    child('3-4');
    const html = panel(settings());
    expect(html).toContain('<span class="sc-accent-text">0 points</span>');
    expect(html).toContain('Next to open: Color Mixer at 25 points.');
  });

  it('one point reads "1 point"', () => {
    expect(pointsText(1)).toBe('1 point');
    expect(pointsText(0)).toBe('0 points');
    expect(pointsText(29)).toBe('29 points');
  });

  it('with no game waiting for points it says so', () => {
    child('3-4');
    for (const id of ['mixer', 'numbers', 'builder', 'math', 'drop'] as const) progressStore.setGameOverride(id, 'show', kid.id);
    expect(gamesLines(me())[0]).toBe('Ages 3 to 4 start with four games. No game is waiting for points.');
  });

  it.each([
    ['5-6', 'Every game is open at ages 5 to 6.'],
    ['7-8', 'Every game is open at ages 7 to 8.'],
    ['9-10', 'At ages 9 to 10, four easier games sit under Extra play.'],
  ] as const)('ages %s: the band line and the By age line, and no points', (band, line) => {
    child(band, 'Maya');
    const html = panel(settings());
    expect(html).toContain(line);
    expect(html).toContain("By age follows Maya's age. Show and Hide stay until you change them.");
    expect(html).not.toContain('points');
    expect(html).not.toContain('sc-accent-text');
    expect(gamesLines(me())).toEqual([line, "By age follows Maya's age. Show and Hide stay until you change them."]);
  });
});

describe('the rows (5.2 to 5.5)', () => {
  it('nine rows in the child’s Home order: rank order at 3 to 4, registry order at 7 to 8 and 9 to 10', () => {
    leoAt29();
    expect(rowGames(settings(), 'Leo')).toEqual(homeOrder('3-4').map(title));
    child('7-8', 'Maya');
    expect(rowGames(settings(), 'Maya')).toEqual(homeOrder('7-8').map(title));
    child('9-10', 'Theo');
    expect(rowGames(settings(), 'Theo')).toEqual(homeOrder('9-10').map(title));
  });

  it('what a grown-up sees for Leo, 4, at 29 points (5.5), with every row on By age', () => {
    leoAt29();
    const html = panel(settings());
    const statuses = [...html.matchAll(/<span class="sc-gamesw__name">([^<]+)<\/span><span class="sc-gamesw__status">([^<]+)<\/span>/g)].map((m) => [m[1], m[2]]);
    expect(statuses).toEqual([
      ['Shape Sorter', 'On Home'],
      ['Pattern Train', 'On Home'],
      ['Letter Builder', 'On Home'],
      ['Brick Escape', 'On Home'],
      ['Color Mixer', 'On Home, opened at 25 points'],
      ['Number Line-up', 'Opens at 55 points'],
      ['Picture Builder', 'Opens at 90 points'],
      ['Brick Calculator', 'Opens at 130 points'],
      ['Brick Drop', 'Opens at 175 points'],
    ]);
    expect(html.match(/aria-pressed="true" aria-label="By age"/g)).toHaveLength(9);
  });

  it('each row is a group named "<game> on <name>’s Home" with By age, Always show and Always hide', () => {
    leoAt29();
    const html = panel(settings());
    const row = html.slice(html.indexOf('role="group" aria-label="Color Mixer on Leo\'s Home"'));
    expect(row.startsWith('role="group"')).toBe(true);
    const group = row.slice(0, row.indexOf('</div>'));
    expect([...group.matchAll(/aria-label="([^"]+)">([^<]+)<\/button>/g)].map((m) => [m[1], m[2]])).toEqual([
      ['By age', 'By age'],
      ['Always show', 'Show'],
      ['Always hide', 'Hide'],
    ]);
  });

  it('Show and Hide show pressed after setGameOverride, with the statuses they give', () => {
    leoAt29();
    progressStore.setGameOverride('drop', 'show', kid.id);
    progressStore.setGameOverride('sorter', 'hide', kid.id);
    const html = panel(settings());
    const pressed = (game: string) => {
      const at = html.indexOf(`aria-label="${game} on Leo's Home"`);
      return /aria-pressed="true" aria-label="([^"]+)"/.exec(html.slice(at))![1];
    };
    expect(pressed('Brick Drop')).toBe('Always show');
    expect(pressed('Shape Sorter')).toBe('Always hide');
    expect(pressed('Pattern Train')).toBe('By age');
    expect(html).toContain('<span class="sc-gamesw__name">Brick Drop</span><span class="sc-gamesw__status">On Home</span>');
    expect(html).toContain('<span class="sc-gamesw__name">Shape Sorter</span><span class="sc-gamesw__status">Hidden</span>');
  });

  it('every status of 5.4, from the game’s why', () => {
    const at = (why: string, state = 'open', n: number | null = null) => gameStatus({ why, state, at: n } as never);
    expect(at('age')).toBe('On Home');
    expect(at('age', 'extra')).toBe('On Home, in Extra play');
    expect(at('points', 'open', 25)).toBe('On Home, opened at 25 points');
    expect(at('played', 'open', 175)).toBe('On Home, played before');
    expect(at('waiting', 'hidden', 55)).toBe('Opens at 55 points');
    expect(at('shown')).toBe('On Home');
    expect(at('hidden', 'hidden')).toBe('Hidden');
  });

  it('a star in a waiting game reads "played before"; ages 9 to 10 name Extra play', () => {
    child('3-4');
    progressStore.recordStars('drop', 0, 1, kid.id);
    expect(gameStatus(accessFor(me()).drop)).toBe('On Home, played before');
    child('9-10', 'Theo');
    expect(gameStatus(accessFor(me()).sorter)).toBe('On Home, in Extra play');
    expect(gameStatus(accessFor(me()).escape)).toBe('On Home');
  });

  it('the Progress rows follow the child’s Home order', () => {
    leoAt29();
    const html = settings();
    const at = html.indexOf('aria-labelledby="set-progress"');
    const rows = [...html.slice(at).matchAll(/class="sc-gamerow__name">([^<]+)</g)].map((m) => m[1]);
    expect(rows).toEqual(homeOrder('3-4').map(title));
  });
});

describe('resets say what hides again (5.6)', () => {
  it('Reset Leo’s progress at 29 points: Color Mixer would hide, so the sentence shows', () => {
    leoAt29();
    expect(resetBody([me()])).toBe("Stars, levels and stickers go back to the start on this device. Games opened with stars hide again. This can't be undone.");
  });

  it('with nothing to hide (a new child, or ages 7 to 8) the sentence stays out', () => {
    child('3-4');
    expect(resetBody([me()])).toBe("Stars, levels and stickers go back to the start on this device. This can't be undone.");
    child('7-8', 'Maya');
    progressStore.recordStars('escape', 0, 3, kid.id);
    expect(resetBody([me()])).toBe("Stars, levels and stickers go back to the start on this device. This can't be undone.");
  });

  it('every child: the sentence shows when any child would lose a game', () => {
    leoAt29();
    const leo = me();
    const maya = progressStore.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
    expect(resetBody([findPlayer(progressStore.getState(), maya.id)!])).not.toContain('hide again');
    expect(resetBody([findPlayer(progressStore.getState(), maya.id)!, leo])).toContain('Games opened with stars hide again.');
  });

  it('a game a grown-up shows does not hide on a reset', () => {
    leoAt29();
    progressStore.setGameOverride('mixer', 'show', kid.id);
    expect(resetBody([me()])).not.toContain('hide again');
  });

  it('Start Shape Sorter over for Leo names Color Mixer, before "This can’t be undone." and at the end of the helper', () => {
    leoAt29();
    const reset = pickerCopy(getGame('sorter')!, me(), true).reset;
    expect(reset.helper).toBe('Leo’s levels and stars in Shape Sorter go back to Level 1 on this device. Stickers stay in the sticker book. Color Mixer hides again until Leo earns it.');
    expect(reset.body).toBe('Levels and stars in Shape Sorter go back to Level 1 on this device. Stickers stay. Color Mixer hides again until Leo earns it. This can’t be undone.');
    expect(reset.toast).toBe('Shape Sorter starts again at Level 1 for Leo.');
  });

  it('two games hiding: "Color Mixer and Number Line-up hide again until Leo earns them."', () => {
    child('3-4');
    for (let lv = 0; lv < 12; lv++) progressStore.recordStars('escape', lv, 3, kid.id);
    const before = me();
    expect(accessFor(before).numbers.state).toBe('open');
    const reset = pickerCopy(getGame('escape')!, before, true).reset;
    expect(reset.body).toContain('Color Mixer and Number Line-up hide again until Leo earns them. This can’t be undone.');
    expect(afterGameReset(before, 'escape').games.escape).toBeUndefined();
  });

  it('starting over a game that opened nothing adds no sentence', () => {
    leoAt29();
    const reset = pickerCopy(getGame('letters')!, me(), true).reset;
    expect(reset.body).toBe('Levels and stars in Letter Builder go back to Level 1 on this device. Stickers stay. This can’t be undone.');
  });

  it('hidesAgainLine names one, two and three games and nothing for none', () => {
    expect(hidesAgainLine([], 'Leo')).toBeNull();
    expect(hidesAgainLine(['mixer'], 'Leo')).toBe('Color Mixer hides again until Leo earns it.');
    expect(hidesAgainLine(['mixer', 'numbers'], 'Leo')).toBe('Color Mixer and Number Line-up hide again until Leo earns them.');
    expect(hidesAgainLine(['mixer', 'numbers', 'builder'], 'Leo')).toBe('Color Mixer, Number Line-up and Picture Builder hide again until Leo earns them.');
  });
});

describe('the level picker for a hidden game (5.7)', () => {
  it('the hidden line is null for a game on Home and names Settings for a hidden one', () => {
    child('3-4');
    expect(pickerCopy(getGame('sorter')!, me(), true).hidden).toBeNull();
    expect(pickerCopy(getGame('drop')!, me(), true).hidden).toBe('Brick Drop is hidden on Leo’s Home. Show it under Leo’s games in Settings.');
  });

  it('for the active child on a hidden game the picker shows the line and only sets the level, with today’s toast', () => {
    child('3-4');
    grownUpGate.pass();
    const html = decode(renderAt(`#/settings/levels/drop/${kid.id}`));
    expect(html).toContain('Brick Drop is hidden on Leo’s Home. Show it under Leo’s games in Settings.');
    expect(html).toContain('Set Stage 1 for Leo');
    expect(html).not.toContain('Play Stage 1');
    expect(pickerCopy(getGame('drop')!, me(), false).toast(0)).toBe('Leo plays Stage 1 next in Brick Drop.');
  });

  it('a shown game keeps Play for the active child and no hidden line', () => {
    child('3-4');
    grownUpGate.pass();
    const html = decode(renderAt(`#/settings/levels/sorter/${kid.id}`));
    expect(html).toContain('Play Level 1');
    expect(html).not.toContain('is hidden on');
  });

  it('Show in Settings brings Play back', () => {
    child('3-4');
    progressStore.setGameOverride('drop', 'show', kid.id);
    grownUpGate.pass();
    const html = decode(renderAt(`#/settings/levels/drop/${kid.id}`));
    expect(html).toContain('Play Stage 1');
    expect(html).not.toContain('is hidden on');
  });
});

describe('support (5.8)', () => {
  it.each([true, false])('the question follows "How does my child replay a level?" (accounts %s)', (accounts) => {
    const faqs = helpFaqs(accounts);
    const at = faqs.findIndex((f) => f.q === 'How does my child replay a level?');
    expect(faqs[at + 1]).toEqual({
      q: 'Why does my child see only some games?',
      a: 'Ages 3 to 4 start with four games, and more open as your child earns stars. Ages 9 to 10 find four easier games under Extra play. In Settings, under your child’s games, you can show or hide any game.',
    });
  });

  it('no copy on this panel says "unlock" or has an em or en dash', () => {
    leoAt29();
    const html = panel(settings());
    expect(html.toLowerCase()).not.toContain('unlock');
    expect(html).not.toMatch(/[\u2013\u2014]/);
  });
});
