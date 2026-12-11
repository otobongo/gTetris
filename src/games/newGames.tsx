/**
 * The new-game moment on the level card (age-split brief, item 3): the parts a card gets when the level just
 * finished opened one or more games on the child's Home. Every game builds its card from here, so the row, its
 * line and the two buttons are the same in all nine games.
 */
import { GameArt } from '../screens/parts/Art';
import { toHref } from '../shared/router';
import type { LevelCardAction, LevelCardNewGames } from '../shared/ui/LevelCard';
import { newGameLine } from './access';
import { getGame, type GameEntry, type GameId } from './registry';

/** The secondary button of a card that opened a game. */
export const NEW_GAME_BACK = 'Back to games';

export interface NewGamesCard {
  /** The row under the sticker: "New game: Color Mixer!" and each new game's Home art. */
  newGames: LevelCardNewGames;
  /** "Play Color Mixer": the first new game (the easiest, in rank order), through its registry route. */
  primary: LevelCardAction;
  /** "Back to games": Home. */
  secondary: LevelCardAction;
}

/**
 * The card parts for the games a level opened, given in rank order (openedBy). Null when it opened none, so the
 * card stays exactly as it was. An id not in the registry is left out.
 */
export function newGamesCard(ids: readonly GameId[]): NewGamesCard | null {
  const games = ids.map((id) => getGame(id)).filter((g): g is GameEntry => !!g);
  if (!games.length) return null;
  const first = games[0];
  return {
    newGames: {
      line: newGameLine(games.map((g) => g.id)),
      art: games.map((g) => <GameArt key={g.id} art={g.art} scale={1.25} />),
    },
    primary: { label: `Play ${first.title}`, href: toHref(first.route) },
    secondary: { label: NEW_GAME_BACK, href: toHref('/') },
  };
}
