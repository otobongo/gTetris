import { useEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { GAMES } from '../games/registry';
import { gameOf, progressStore, totalStars, useActivePlayer, useSettings } from '../shared/progress';
import { toHref } from '../shared/router';
import { Icon, IconButton, Pill, Screen, cx, useLayout } from '../shared/ui';
import { homeCardName, homePill } from './logic/levels';
import { cardForLine, readLines, useReadAloud } from './logic/readAloud';
import { backTarget, grownUpGate, settingsReturn } from './logic/session';
import { STICKERS, earnedCount, stickersDue } from './logic/stickers';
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

/** Home (design/canvas/Hub.dc.html, brief 3.6 and four-puzzle brief 7.2): greeting, sticker line, Today's discovery, all nine games. */
export default function Home() {
  const player = useActivePlayer();
  const { voice } = useSettings();
  const tablet = useLayout().mode === 'tablet';
  // The speaker by the greeting reads "Pick a game." and each game's title, ringing each card as it is read.
  const lines = useMemo(() => readLines(GAMES.map((g) => g.title)), []);
  const read = useReadAloud(lines, '.sc-home__speaker');
  // Voice turned off while reading (from another tab): the speaker goes, so the reading and its ring stop too.
  useEffect(() => {
    if (!voice) read.stop();
  }, [voice]);
  const list = useRef<HTMLUListElement>(null);
  const lit = cardForLine(read.line);
  useEffect(() => {
    if (lit === null) return;
    const card = list.current?.querySelectorAll<HTMLElement>('.sc-gamecard')[lit];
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
  const stickers = earnedCount(player);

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
            aria-label={`${stars} ${stars === 1 ? 'star' : 'stars'} and ${stickers} of ${STICKERS.length} stickers. Open the sticker book`}
          >
            <span className="sc-star">
              <Icon name="star" size={15} />
            </span>
            <span>
              {stars} {stars === 1 ? 'star' : 'stars'} · {stickers}/{STICKERS.length} stickers
            </span>
            <Icon name="chevronRight" size={16} strokeWidth={2.8} />
          </a>
        </div>
        {voice && <IconButton icon="speaker" label="Read the games aloud" pressed={read.reading} onClick={() => read.toggle()} className="sc-home__speaker" />}
        <IconButton icon="gear" label="Settings for grown-ups" href={toHref('/settings')} className="sc-home__gear" />
      </header>

      <div className="sc-scroll sc-home__scroll">
        {/* Today's discovery: the board's sample question. It opens Color Mixer. */}
        <a className="sc-discovery" href={toHref('/game/mixer')} {...cardGuard}>
          <span className="sc-art" aria-hidden="true" style={{ width: 56, height: 44 }}>
            <span className="sc-art__piece sc-art__disc" data-brick="red" style={{ left: 0, top: 4, width: 34, height: 34, opacity: 0.9 }} />
            <span className="sc-art__piece sc-art__disc sc-art__blend" data-brick="blue" style={{ left: 20, top: 4, width: 34, height: 34, opacity: 0.85 }} />
          </span>
          <span className="sc-discovery__text">
            <span className="sc-discovery__kicker">Today's discovery</span>
            <span className="sc-discovery__title">Mix two colors to make a new one</span>
          </span>
        </a>

        <h2 className="sc-h2 sc-home__games-h">Games</h2>
        <ul ref={list} className={cx('sc-games', tablet && 'sc-games--two')}>
          {/* Each card opens the game at the child's current level (brief 2.1); the pill names that level. */}
          {GAMES.map((g, i) => {
            const pill = homePill(g.meta, gameOf(player, g.id), player.ageBand, g.noun);
            return (
              <li key={g.id}>
                <a className={cx('sc-gamecard', !g.playable && 'is-soon', lit === i && 'is-reading')} href={toHref(g.route)} aria-label={homeCardName(g, player)} {...cardGuard}>
                  <GameArt art={g.art} />
                  <span className="sc-gamecard__title">{g.title}</span>
                  <span className="sc-gamecard__sub">{g.sub}</span>
                  <Pill>{pill}</Pill>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </Screen>
  );
}
