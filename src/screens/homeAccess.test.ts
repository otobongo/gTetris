/**
 * Home by age (age-split brief, item 4): the cards each band sees and their order, Extra play at ages 9 to 10,
 * Today's discovery per band, the New pill, Show and Hide, an empty Home, and the speaker's lines. App is
 * server-rendered with a stand-in window that carries only the hash, as screensRender.test.ts does.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { GAME_IDS, getGame, type GameId } from '../games/registry';
import { emptyState, findPlayer, progressStore, type AgeBand, type Player } from '../shared/progress';
import { homeTitles } from './Home';
import { readLines } from './logic/readAloud';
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

/** The games on Home's cards, in screen order, read from their links. */
const cards = (html: string) => [...html.matchAll(/<a class="sc-gamecard[^"]*" href="#\/game\/([a-z]+)"/g)].map((m) => m[1]);
/** The cards of one list: the part of the page after a heading, up to the list's end. */
const listAfter = (html: string, heading: string) => {
  const at = html.indexOf(`>${heading}</h2>`);
  if (at < 0) return [];
  return cards(html.slice(at, html.indexOf('</ul>', at)));
};
const discovery = (html: string) => /<a class="sc-discovery" href="([^"]+)">([\s\S]*?)<\/a>/.exec(html);

let kid: Player;
function child(band: AgeBand, name = 'Leo') {
  progressStore.replace(emptyState());
  kid = progressStore.addPlayer({ name, ageBand: band, color: 'orange' });
  progressStore.setActivePlayer(kid.id);
}
const me = () => findPlayer(progressStore.getState(), kid.id)!;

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
});
afterEach(() => vi.unstubAllGlobals());

describe('the lists by band (4.1)', () => {
  it('a new child of 3 to 4: four cards easiest first, the Shape Sorter discovery, no Extra play, 0/27 stickers', () => {
    child('3-4');
    const html = home();
    expect(cards(html)).toEqual(['sorter', 'pattern', 'letters', 'escape']);
    const d = discovery(html);
    expect(d?.[1]).toBe('#/game/sorter');
    expect(d?.[2]).toContain("Today's discovery");
    expect(d?.[2]).toContain('Match each shape to its hole');
    expect(html).not.toContain('Extra play');
    expect(html).toContain('0 stars · 0/27 stickers');
    // A hidden game has no card, no gap and no placeholder.
    for (const id of ['mixer', 'numbers', 'builder', 'math', 'drop']) expect(html).not.toContain(`href="#/game/${id}"`);
  });

  it('at 29 points Color Mixer joins last with the yellow New pill, and its name ends "New game."', () => {
    leoAt29();
    const html = home();
    expect(cards(html)).toEqual(['sorter', 'pattern', 'letters', 'escape', 'mixer']);
    expect(html).toContain('aria-label="Color Mixer. Mix two colors to make a new one. New game."');
    const mixer = html.slice(html.indexOf('href="#/game/mixer"'));
    expect(mixer.slice(0, mixer.indexOf('</a>'))).toContain('<span class="bw-pill bw-pill--yellow">New</span>');
    expect(html.match(/bw-pill--yellow/g)).toHaveLength(1);
    expect(html).toContain('19 stars · 0/30 stickers');
  });

  it('the New pill goes after the first visit: a saved run brings back "Level 1"', () => {
    leoAt29();
    progressStore.startRun('mixer', 0, { set: 'mixer:x', seed: 1 }, kid.id);
    const html = home();
    expect(html).not.toContain('New game.');
    expect(html).toContain('aria-label="Color Mixer. Mix two colors to make a new one. Level 1."');
    expect(html).not.toContain('bw-pill--yellow');
  });

  it('a game a grown-up shows gets no New pill', () => {
    child('3-4');
    progressStore.setGameOverride('mixer', 'show', kid.id);
    const html = home();
    expect(cards(html)).toContain('mixer');
    expect(html).not.toContain('New game.');
  });

  it.each(['5-6', '7-8'] as const)('ages %s: all nine cards in the registry order and the Color Mixer discovery', (band) => {
    child(band, 'Maya');
    const html = home();
    expect(cards(html)).toEqual([...GAME_IDS]);
    expect(discovery(html)?.[1]).toBe('#/game/mixer');
    expect(discovery(html)?.[2]).toContain('Mix two colors to make a new one');
    expect(html).not.toContain('Extra play');
    expect(html).toContain('0 stars · 0/40 stickers');
  });

  it('ages 9 to 10: five main cards, then "Extra play" with four, and the Brick Escape discovery', () => {
    child('9-10', 'Theo');
    const html = home();
    expect(listAfter(html, 'Games')).toEqual(['escape', 'drop', 'letters', 'builder', 'math']);
    expect(html).toContain('<h2 class="sc-h2 sc-home__games-h">Extra play</h2>');
    expect(listAfter(html, 'Extra play')).toEqual(['mixer', 'sorter', 'pattern', 'numbers']);
    expect(cards(html)).toHaveLength(9);
    expect(discovery(html)?.[1]).toBe('#/game/escape');
    expect(discovery(html)?.[2]).toContain('Slide bricks out their doors');
    expect(html).toContain('0/40 stickers');
    // Extra play cards keep their band start levels (decision 10): Shape Sorter at Level 7.
    expect(html).toContain('aria-label="Shape Sorter. Match each shape to its hole. Level 7."');
  });

  it('Show on an Extra play game moves it into the main list', () => {
    child('9-10', 'Theo');
    progressStore.setGameOverride('sorter', 'show', kid.id);
    const html = home();
    expect(listAfter(html, 'Games')).toContain('sorter');
    expect(listAfter(html, 'Extra play')).toEqual(['mixer', 'pattern', 'numbers']);
  });

  it('Show on Brick Drop at 3 to 4 puts it last', () => {
    child('3-4');
    progressStore.setGameOverride('drop', 'show', kid.id);
    expect(cards(home())).toEqual(['sorter', 'pattern', 'letters', 'escape', 'drop']);
  });

  it('Hide on an open game takes its card away at 7 to 8, and the rest keep their order', () => {
    child('7-8', 'Maya');
    progressStore.setGameOverride('math', 'hide', kid.id);
    expect(cards(home())).toEqual(GAME_IDS.filter((id) => id !== 'math'));
  });
});

describe('Today’s discovery (4.2)', () => {
  it.each([
    ['3-4', 'sorter'],
    ['5-6', 'mixer'],
    ['7-8', 'mixer'],
    ['9-10', 'escape'],
  ] as const)('ages %s: Hide on %s gives no discovery card', (band, id) => {
    child(band);
    progressStore.setGameOverride(id, 'hide', kid.id);
    const html = home();
    expect(discovery(html)).toBeNull();
    expect(html).not.toContain("Today's discovery");
  });

  it('the discovery shows the game’s own Home art', () => {
    child('3-4');
    const d = discovery(home())!;
    expect(d[2]).toContain('<span class="sc-art" aria-hidden="true" style="width:56px;height:44px"');
    // Shape Sorter's own pieces, not the old red and blue paint discs.
    expect(d[2]).toContain('sc-art__triangle');
    expect(d[2]).not.toContain('sc-art__blend');
  });
});

describe('a Home with no game (4.1)', () => {
  it('Hide on every shown game: the Games heading, the line for grown-ups, no speaker and no discovery', () => {
    child('3-4');
    for (const id of ['sorter', 'pattern', 'letters', 'escape'] as const) progressStore.setGameOverride(id, 'hide', kid.id);
    const html = home();
    expect(cards(html)).toEqual([]);
    expect(html).toContain('>Games</h2>');
    expect(html).toContain('<p class="sc-sub">A grown-up can show games in Settings.</p>');
    expect(html).not.toContain('Read the games aloud');
    expect(discovery(html)).toBeNull();
    expect(html).not.toContain('<ul');
  });

  it('with games on Home and Voice on, the speaker shows; with Voice off it does not', () => {
    child('3-4');
    expect(home()).toContain('aria-label="Read the games aloud"');
    progressStore.setSetting('voice', false);
    expect(home()).not.toContain('Read the games aloud');
  });
});

describe('the speaker reads only the cards on Home (4.3)', () => {
  it('a new child of 3 to 4: "Pick a game." and the four titles, in screen order', () => {
    child('3-4');
    expect(readLines(homeTitles(me()))).toEqual(['Pick a game.', 'Shape Sorter.', 'Pattern Train.', 'Letter Builder.', 'Brick Escape.']);
  });

  it('ages 9 to 10: the main list, then Extra play, never a hidden game', () => {
    child('9-10', 'Theo');
    progressStore.setGameOverride('drop', 'hide', kid.id);
    const titles = homeTitles(me());
    expect(titles).toEqual(['Brick Escape', 'Letter Builder', 'Picture Builder', 'Brick Calculator', 'Color Mixer', 'Shape Sorter', 'Pattern Train', 'Number Line-up']);
    // The same order as the cards on screen.
    expect(titles).toEqual(cards(home()).map((id) => getGame(id as GameId)!.title));
  });

  it('a 7 to 8 child hears all nine titles, as before', () => {
    child('7-8', 'Maya');
    expect(homeTitles(me())).toHaveLength(9);
  });

  it('no game on Home: nothing to read', () => {
    child('3-4');
    for (const id of ['sorter', 'pattern', 'letters', 'escape'] as const) progressStore.setGameOverride(id, 'hide', kid.id);
    expect(homeTitles(me())).toEqual([]);
  });
});
