import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { discoveryGame, homeGames, isNewGame } from '../games/access';
import { getGame, type GameEntry } from '../games/registry';
import { gameOf, progressStore, totalStars, useActivePlayer, useSettings, type Player } from '../shared/progress';
import { toHref } from '../shared/router';
import { Icon, IconButton, Pill, Screen, cx, useLayout } from '../shared/ui';
import { homeCardName, homePill } from './logic/levels';
import { cardForLine, readLines, useReadAloud } from './logic/readAloud';
import { backTarget, grownUpGate, settingsReturn } from './logic/session';
import { bookCount, stickersDue } from './logic/stickers';
import { Avatar, GameArt } from './parts/Art';
import './screens.css';

/** How long after Home opens the avatar ignores a tap (app-core-2). */
const AVATAR_GUARD_MS = 700;

/** How long after Home opens from Who's playing a game card ignores a finger tap (decision 35). */
export const CARD_GUARD_MS = 700;

/**
 * True when a game card should ignore this activation: Home has just opened from Who's playing and a
 * finger made it. A second tap on Play as lands on a card where the button was. Mouse, pen and keyboard
 * (pointer type '') always go through.
 */
export function holdCardTap(fromPlayers: boolean, pointerType: string, sinceMount: number): boolean {
  return fromPlayers && pointerType === 'touch' && sinceMount < CARD_GUARD_MS;
}

/** What Home's speaker reads after "Pick a game.": the title of each card on Home in screen order, the main list then Extra play. */
export function homeTitles(player: Player | null): string[] {
  const { main, extra } = homeGames(player);
  return [...main, ...extra].map((g) => g.title);
}

/**
 * Home (design/canvas/Hub.dc.html, brief 3.6 and four-puzzle brief 7.2): greeting, sticker line, Today's discovery
 * and the child's games (age-split brief, item 4): the main list in the band's order, then Extra play at ages 9 to 10.
 * A hidden game has no card, no gap and no discovery.
 */
export default function Home() {
  const player = useActivePlayer();
  const { voice } = useSettings();
  const tablet = useLayout().mode === 'tablet';
  const { main, extra } = homeGames(player);
  const shown = [...main, ...extra];
  // The speaker by the greeting reads "Pick a game." and the title of each card on Home in screen order, ringing
  // each card as it is read. The lines change only when the cards do.
  const titles = homeTitles(player).join('\n');
  const lines = useMemo(() => readLines(titles ? titles.split('\n') : []), [titles]);
  const read = useReadAloud(lines, '.sc-home__speaker');
  // Voice turned off while reading (from another tab): the speaker goes, so the reading and its ring stop too.
  useEffect(() => {
    if (!voice) read.stop();
  }, [voice]);
  const scroll = useRef<HTMLDivElement>(null);
  const lit = cardForLine(read.line);
  useEffect(() => {
    if (lit === null) return;
    // The ring counts the cards of both lists, so the card is found in the whole scroll area.
    const card = scroll.current?.querySelectorAll<HTMLElement>('.sc-gamecard')[lit];
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    card?.scrollIntoView?.({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
  }, [lit]);
  // The avatar sits where every top-bar Back sits (games, Levels, Stickers). A second tap carried over
  // from Back, or a tap again because nothing seemed to happen, would open Who's playing; for a moment
  // after Home opens the avatar does nothing (app-core-2). A deliberate tap a moment later still works.
  const mountedAt = useRef(Date.now());
  // The router notes a new path before the screen draws, so on Home's first draw the screen just left is known.
  const [fromPlayers] = useState(() => backTarget(['/players'], '') === '/players');
  const lastPointer = useRef('');
  const cardGuard = {
    onPointerDown: (e: PointerEvent<HTMLAnchorElement>) => {
      lastPointer.current = e.pointerType;
    },
    onClick: (e: MouseEvent<HTMLAnchorElement>) => {
      // A keyboard activation has no pointer behind it (detail 0), whatever the last pointer was.
      const type = e.detail === 0 ? '' : lastPointer.current;
      lastPointer.current = '';
      if (holdCardTap(fromPlayers, type, Date.now() - mountedAt.current)) e.preventDefault();
    },
  };

  useEffect(() => {
    mountedAt.current = Date.now();
    grownUpGate.reset();
    settingsReturn.setChild(null);
  }, []);

  // Chapters finished since the last visit turn into stickers.
  useEffect(() => {
    for (const id of stickersDue(player)) progressStore.awardSticker(id, player?.id);
  }, [player]);

  if (!player) return null; // App sends a missing player to Who's playing.

  const stars = totalStars(player);
  const book = bookCount(player);
  const discovery = discoveryGame(player);
  const found = discovery ? getGame(discovery) : undefined;

  /** One game card. `at` is its place among all the cards on Home, for the speaker's ring. */
  const card = (g: GameEntry, at: number) => (
    <li key={g.id}>
      <a className={cx('sc-gamecard', !g.playable && 'is-soon', lit === at && 'is-reading')} href={toHref(g.route)} aria-label={homeCardName(g, player)} {...cardGuard}>
        <GameArt art={g.art} />
        <span className="sc-gamecard__title">{g.title}</span>
        <span className="sc-gamecard__sub">{g.sub}</span>
        <HomePill game={g} player={player} />
      </a>
    </li>
  );

  return (
    <Screen padding="home" gap={14}>
      <header className="sc-home__head">
        <a
          className="sc-avatar-link"
          href={toHref('/players')}
          aria-label="Switch player"
          onClick={(e) => {
            if (Date.now() - mountedAt.current < AVATAR_GUARD_MS) e.preventDefault();
          }}
        >
          <Avatar name={player.name} color={player.color} size={54} radius={16} fontSize={28} />
        </a>
        <div className="sc-home__hello">
          <h1>Hi {player.name}!</h1>
          <a
            className="sc-stats"
            href={toHref('/stickers')}
            aria-label={`${stars} ${stars === 1 ? 'star' : 'stars'} and ${book.got} of ${book.total} stickers. Open the sticker book`}
          >
            <span className="sc-star">
              <Icon name="star" size={15} />
            </span>
            <span>
              {stars} {stars === 1 ? 'star' : 'stars'} · {book.got}/{book.total} stickers
            </span>
            <Icon name="chevronRight" size={16} strokeWidth={2.8} />
          </a>
        </div>
        {voice && shown.length > 0 && <IconButton icon="speaker" label="Read the games aloud" pressed={read.reading} onClick={() => read.toggle()} className="sc-home__speaker" />}
        <IconButton icon="gear" label="Settings for grown-ups" href={toHref('/settings')} className="sc-home__gear" />
      </header>

      <div ref={scroll} className="sc-scroll sc-home__scroll">
        {/* Today's discovery: one fixed game per age band, with that game's Home art. None when it is hidden. */}
        {found && (
          <a className="sc-discovery" href={toHref(found.route)} {...cardGuard}>
            <GameArt art={found.art} />
            <span className="sc-discovery__text">
              <span className="sc-discovery__kicker">Today's discovery</span>
              <span className="sc-discovery__title">{found.sub}</span>
            </span>
          </a>
        )}

        <h2 className="sc-h2 sc-home__games-h">Games</h2>
        {shown.length === 0 && <p className="sc-sub">A grown-up can show games in Settings.</p>}
        {main.length > 0 && (
          <ul className={cx('sc-games', tablet && 'sc-games--two')}>
            {/* Each card opens the game at the child's current level (brief 2.1); the pill names that level. */}
            {main.map((g, i) => card(g, i))}
          </ul>
        )}
        {extra.length > 0 && (
          <>
            <h2 className="sc-h2 sc-home__games-h">Extra play</h2>
            <ul className={cx('sc-games', tablet && 'sc-games--two')}>{extra.map((g, i) => card(g, main.length + i))}</ul>
          </>
        )}
      </div>
    </Screen>
  );
}

/** A game card's pill: "New" in yellow for a game that just opened with points, until the first visit; else the level. */
function HomePill({ game, player }: { game: GameEntry; player: Player }) {
  if (isNewGame(player, game.id)) return <Pill tone="yellow">New</Pill>;
  return <Pill>{homePill(game.meta, gameOf(player, game.id), player.ageBand, game.noun)}</Pill>;
}
