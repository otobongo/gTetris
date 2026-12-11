import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { sfx } from '../sound';
import { Brick } from './Brick';
import { Confetti, confettiLifeMs, type CelebrateKind } from './Confetti';
import { Icon } from './Icon';
import type { BrickColor } from './palette';
import { PressButton } from './PressButton';

/** The level card opens this long after the last dot fills (brief 2.1 step 5, section 8). */
export const LEVEL_CARD_DELAY_MS = 600;

/** One of the card's buttons: a link when `href` is given (Back to games), otherwise a button. */
export interface LevelCardAction {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface LevelCardProps {
  /** "You finished Level 9", "You finished every level!" */
  title: string;
  /** Stars this level earned, 0 to 3. Leave out to show no star row. */
  stars?: number;
  /**
   * The game's star total, in place of the level's star row: the finished state on a later visit shows
   * "78 of 93" with one star (user decision D6), never the last level's stars.
   */
  total?: { stars: number; max: number };
  /** The fact line, which also describes the dialog: "4 puzzles in 31 moves." */
  fact: string;
  /** The star rule line: "3 stars: 28 moves or fewer. 2 stars: 36 or fewer." */
  rule?: string;
  /** The cap line, only when a cap applied (stars.ts capRule). */
  cap?: string;
  /** A last line, as the finished state's "A grown-up can pick a level to play again." */
  note?: string;
  /**
   * The sticker this level just earned (decision 19): its name and its 25 mosaic cells, row by row, as
   * stickerCells() gives them. Drawn under the stars, and read with the fact line.
   */
  sticker?: LevelCardSticker;
  /**
   * Games this level opened on the child's Home (age-split brief, item 3). Drawn under the sticker (or the
   * stars), read with the fact line after the sticker. Without it the card is exactly as before.
   */
  newGames?: LevelCardNewGames;
  /** The green button: "Play Level 10", or "Back to games" on the finished card. Focus starts here. */
  primary: LevelCardAction;
  /** The secondary button under it: "Back to games". */
  secondary?: LevelCardAction;
  /**
   * The Escape key and a tap on the scrim. Between levels the game then shows the same Play button in
   * its controls slot and moves focus there; on the finished card this goes Home.
   */
  onClose: () => void;
  /**
   * Confetti and the completed sound when the card opens (decision 3): 'level' after a level's fourth puzzle,
   * 'game' after the last level's. Leave it out on the finished state of a later visit.
   */
  celebrate?: CelebrateKind;
}

export interface LevelCardSticker {
  name: string;
  cells: (BrickColor | null)[];
}

/** The new-game row: its one line and each new game's Home art, which is decorative. */
export interface LevelCardNewGames {
  /** "New game: Color Mixer!" */
  line: string;
  /** Each new game's Home art, in a row. */
  art: ReactNode;
}

const FOCUSABLE = 'a[href], button:not([disabled])';
/** The mosaic's cell, in px: 5 cells and 4 one-pixel gaps make it 69px square. */
const STICKER_CELL = 13;

/**
 * The one card between two levels, and the finished card (brief 2.1, 2.5, 7.1, 8, 10). A modal dialog
 * inside the screen frame, so on a tablet it scales with the screen like the other game cards:
 * labelled by its title, described by its fact line, focus starts on the primary button and stays
 * inside. It does not hand focus back on close; the game places it (brief 10).
 */
export function LevelCard({ title, stars, total, fact, rule, cap, note, sticker, newGames, primary, secondary, onClose, celebrate }: LevelCardProps) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const chimed = useRef(false);
  const [burst, setBurst] = useState<{ top: number; width: number; still: boolean } | null>(null);

  useEffect(() => {
    (card.current?.querySelector<HTMLElement>('[data-autofocus]') ?? card.current?.querySelector<HTMLElement>(FOCUSABLE))?.focus();
  }, []);

  // The burst starts from the card's top edge, read once it is laid out; it is drawn only after mount, so
  // server-rendered markup stays as it was. It leaves the DOM once the last piece can have ended.
  useLayoutEffect(() => {
    if (!celebrate) return;
    const still = prefersReducedMotion();
    setBurst({ top: card.current?.offsetTop ?? 0, width: card.current?.offsetWidth ?? 0, still });
    const timer = window.setTimeout(() => setBurst(null), confettiLifeMs(celebrate, still));
    return () => window.clearTimeout(timer);
  }, [celebrate]);

  // One soft chime per opened card; the ref keeps React's development double mount from playing it twice.
  useEffect(() => {
    if (!celebrate || chimed.current) return;
    chimed.current = true;
    sfx.done();
  }, [celebrate]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab' || !card.current) return;
    const items = [...card.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (!items.length) return;
    const head = items[0];
    const tail = items[items.length - 1];
    if (e.shiftKey && document.activeElement === head) {
      e.preventDefault();
      tail.focus();
    } else if (!e.shiftKey && document.activeElement === tail) {
      e.preventDefault();
      head.focus();
    }
  };

  const onScrim = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) onClose();
  };

  const shown = stars === undefined || total ? null : Math.min(3, Math.max(0, Math.round(Number.isFinite(stars) ? stars : 0)));
  const whole = (n: number) => Math.max(0, Math.round(Number.isFinite(n) ? n : 0));
  // VoiceOver reads the fact, then the sticker line, then the new-game line (age-split 3.7).
  const describedBy = [`${id}-fact`, sticker && `${id}-sticker`, newGames && `${id}-newgame`].filter(Boolean).join(' ');

  return (
    <div className="bw-levelcard-scrim" onClick={onScrim} onKeyDown={onKeyDown}>
      {celebrate && burst && <Confetti kind={celebrate} still={burst.still} top={burst.top} width={burst.width} />}
      <div ref={card} className="bw-levelcard" role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={describedBy}>
        <h2 id={`${id}-title`} className="bw-levelcard__title">
          {title}
        </h2>
        {shown !== null && (
          <div className="bw-levelcard__stars" role="img" aria-label={`${shown} of 3 stars`}>
            {[0, 1, 2].map((i) => (
              <span key={i} className={i < shown ? 'is-on' : undefined}>
                <Icon name="star" size={48} />
              </span>
            ))}
          </div>
        )}
        {total && (
          <div className="bw-levelcard__total" role="img" aria-label={`${whole(total.stars)} of ${whole(total.max)} stars`}>
            <span className="bw-levelcard__total-star">
              <Icon name="star" size={48} />
            </span>
            <span className="bw-levelcard__total-count" aria-hidden="true">
              {whole(total.stars)} of {whole(total.max)}
            </span>
          </div>
        )}
        {sticker && (
          <div className="bw-levelcard__sticker" id={`${id}-sticker`}>
            <span className="bw-levelcard__mosaic" aria-hidden="true">
              {Array.from({ length: 25 }, (_, i) => {
                const c = sticker.cells[i];
                return c ? <Brick key={i} color={c} stud={STICKER_CELL} radius={2} /> : <span key={i} className="bw-levelcard__cell" />;
              })}
            </span>
            <p className="bw-levelcard__sticker-name">{`New sticker: ${sticker.name}.`}</p>
          </div>
        )}
        {newGames && (
          <div className="bw-levelcard__newgame" id={`${id}-newgame`}>
            <span className="bw-levelcard__newgame-art" aria-hidden="true">
              {newGames.art}
            </span>
            <p className="bw-levelcard__newgame-line">{newGames.line}</p>
          </div>
        )}
        <p id={`${id}-fact`} className="bw-levelcard__fact">
          {fact}
        </p>
        {rule && <p className="bw-levelcard__line">{rule}</p>}
        {cap && <p className="bw-levelcard__line">{cap}</p>}
        {note && <p className="bw-levelcard__line">{note}</p>}
        <div className="bw-levelcard__actions">
          <CardButton action={primary} primary />
          {secondary && <CardButton action={secondary} />}
        </div>
      </div>
    </div>
  );
}

/** Reduced motion, read when the card opens. No matchMedia in the page means full motion. */
const prefersReducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;

function CardButton({ action, primary }: { action: LevelCardAction; primary?: boolean }) {
  const common = {
    variant: primary ? ('green' as const) : ('purple' as const),
    size: primary ? ('lg' as const) : ('md' as const),
    block: true,
    className: primary ? undefined : 'bw-levelcard__secondary',
    'data-autofocus': primary ? true : undefined,
  };
  return action.href !== undefined ? (
    <PressButton {...common} href={action.href} onClick={action.onClick}>
      {action.label}
    </PressButton>
  ) : (
    <PressButton {...common} onClick={action.onClick}>
      {action.label}
    </PressButton>
  );
}
