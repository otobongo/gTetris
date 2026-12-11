/**
 * The card parts every game builds the new-game moment from (age-split brief 3.3 to 3.6): the line, each new
 * game's Home art, "Play <game>" through the registry route, and "Back to games". The art is server-rendered.
 */
import { createElement, Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NEW_GAME_BACK, newGamesCard } from './newGames';
import type { GameId } from './registry';

const art = (node: unknown) => renderToStaticMarkup(createElement(Fragment, null, node as never));
const arts = (html: string) => html.match(/<span class="sc-art" aria-hidden="true"/g) ?? [];

describe('newGamesCard', () => {
  it('one game: the line, one piece of art hidden from assistive tech, "Play Color Mixer" to its route and "Back to games"', () => {
    const card = newGamesCard(['mixer'])!;
    expect(card.newGames.line).toBe('New game: Color Mixer!');
    const html = art(card.newGames.art);
    expect(arts(html)).toHaveLength(1);
    // Home art is 56x44; at 1.25 it is 70x55, beside the 69 px sticker mosaic.
    expect(html).toContain('width:70px;height:55px');
    expect(card.primary).toEqual({ label: 'Play Color Mixer', href: '#/game/mixer' });
    expect(card.secondary).toEqual({ label: 'Back to games', href: '#/' });
    expect(NEW_GAME_BACK).toBe('Back to games');
  });

  it('two games: the "and" line, two pieces of art, and the first (easiest) game’s button', () => {
    const card = newGamesCard(['mixer', 'numbers'])!;
    expect(card.newGames.line).toBe('New games: Color Mixer and Number Line-up!');
    expect(arts(art(card.newGames.art))).toHaveLength(2);
    expect(card.primary).toEqual({ label: 'Play Color Mixer', href: '#/game/mixer' });
  });

  it('three games: commas and "and", three pieces of art', () => {
    const card = newGamesCard(['mixer', 'numbers', 'builder'])!;
    expect(card.newGames.line).toBe('New games: Color Mixer, Number Line-up and Picture Builder!');
    expect(arts(art(card.newGames.art))).toHaveLength(3);
  });

  it('an empty list gives null, so the card stays as it was', () => {
    expect(newGamesCard([])).toBeNull();
  });

  it('an id not in the registry is left out; only unknown ids give null', () => {
    expect(newGamesCard(['nope' as GameId])).toBeNull();
    const card = newGamesCard(['nope' as GameId, 'drop'])!;
    expect(card.newGames.line).toBe('New game: Brick Drop!');
    expect(card.primary.href).toBe('#/game/drop');
  });

  it('no em or en dash and no "unlock" in any part', () => {
    const card = newGamesCard(['mixer', 'numbers', 'builder'])!;
    const text = [card.newGames.line, card.primary.label, card.secondary.label].join(' ');
    expect(text).not.toMatch(/[–—]/);
    expect(text.toLowerCase()).not.toContain('unlock');
  });
});
