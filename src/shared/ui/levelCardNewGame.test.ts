/**
 * The new-game row on the level card (age-split brief, item 3): where it sits, what VoiceOver reads, the focus
 * start, the card without it, and its reduced-motion lines. The card is rendered as static markup; only its
 * markup and the stylesheet are read.
 */
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { STICKERS, stickerCells } from '../../screens/logic/stickers';
import { LevelCard, type LevelCardProps } from './LevelCard';

const STAR = STICKERS.find((s) => s.id === 's1')!;
const BASE: LevelCardProps = {
  title: 'You finished Level 3',
  stars: 3,
  fact: '4 puzzles, no slips.',
  rule: '3 stars: no slips.',
  primary: { label: 'Play Color Mixer', href: '#/game/mixer' },
  secondary: { label: 'Back to games', href: '#/' },
  onClose: () => {},
};
const NEW_GAME = { line: 'New game: Color Mixer!', art: createElement('span', { className: 'test-art' }) };
const card = (props: Partial<LevelCardProps> = {}) => renderToStaticMarkup(createElement(LevelCard, { ...BASE, ...props }));
const at = (html: string, needle: string) => {
  const i = html.indexOf(needle);
  expect(i, needle).toBeGreaterThan(-1);
  return i;
};
/** The id the card gave itself: every part's id starts with it. */
const cardId = (html: string) => /id="([^"]+)-title"/.exec(html)![1];

describe('the new-game row', () => {
  it('sits after the sticker and before the fact, with its line and its art hidden from assistive tech', () => {
    const html = card({ sticker: { name: STAR.name, cells: stickerCells(STAR) }, newGames: NEW_GAME });
    const id = cardId(html);
    const sticker = at(html, `id="${id}-sticker"`);
    const row = at(html, `<div class="bw-levelcard__newgame" id="${id}-newgame">`);
    const fact = at(html, `id="${id}-fact"`);
    expect(sticker).toBeLessThan(row);
    expect(row).toBeLessThan(fact);
    expect(html).toContain('<span class="bw-levelcard__newgame-art" aria-hidden="true"><span class="test-art"></span></span>');
    expect(html).toContain('<p class="bw-levelcard__newgame-line">New game: Color Mixer!</p>');
  });

  it('sits under the stars when there is no sticker', () => {
    const html = card({ newGames: NEW_GAME });
    expect(at(html, 'bw-levelcard__stars')).toBeLessThan(at(html, 'bw-levelcard__newgame'));
    expect(html).not.toContain('bw-levelcard__sticker');
  });

  it('is read after the fact and the sticker: the description lists fact, sticker and new game in that order', () => {
    const html = card({ sticker: { name: STAR.name, cells: stickerCells(STAR) }, newGames: NEW_GAME });
    const id = cardId(html);
    expect(html).toContain(`aria-describedby="${id}-fact ${id}-sticker ${id}-newgame"`);
  });

  it('with no sticker the description is the fact and the new game', () => {
    const html = card({ newGames: NEW_GAME });
    const id = cardId(html);
    expect(html).toContain(`aria-describedby="${id}-fact ${id}-newgame"`);
  });

  it('keeps the dialog labelled by its title and focus starting on the primary button', () => {
    const html = card({ newGames: NEW_GAME });
    const id = cardId(html);
    expect(html).toContain(`role="dialog" aria-modal="true" aria-labelledby="${id}-title"`);
    const primary = /<a[^>]*data-autofocus="true"[^>]*>([\s\S]*?)<\/a>/.exec(html);
    expect(primary?.[0]).toContain('href="#/game/mixer"');
    expect(primary?.[1]).toContain('Play Color Mixer');
    expect(html.match(/data-autofocus/g)).toHaveLength(1);
  });

  it('without newGames there is no row, and the markup is the card as it was', () => {
    const plain = card();
    expect(plain).not.toContain('bw-levelcard__newgame');
    expect(plain).toContain(`aria-describedby="${cardId(plain)}-fact"`);
    const withSticker = card({ sticker: { name: STAR.name, cells: stickerCells(STAR) } });
    const id = cardId(withSticker);
    expect(withSticker).toContain(`aria-describedby="${id}-fact ${id}-sticker"`);
    expect(withSticker).not.toContain('newgame');
    // An explicit undefined is the same card as leaving the prop out.
    expect(card({ newGames: undefined })).toBe(plain);
  });
});

describe('the new-game row in ui.css', () => {
  const css = readFileSync(new URL('./ui.css', import.meta.url), 'utf8');
  const block = (sel: string) => css.slice(css.indexOf(`${sel} {`), css.indexOf('}', css.indexOf(`${sel} {`)));

  it('settles in with the sticker row and uses only existing tokens', () => {
    const row = block('.bw-levelcard__newgame');
    expect(row).toContain('animation: bw-sticker-in 320ms ease-out');
    expect(row).toContain('gap: var(--bw-sp-5)');
    expect(row).toContain('margin: 0 0 var(--bw-sp-5)');
    expect(block('.bw-levelcard__newgame-art')).toContain('gap: var(--bw-sp-3)');
    const line = block('.bw-levelcard__newgame-line');
    expect(line).toContain('font-size: var(--bw-fs-panel)');
    expect(line).toContain('font-weight: 800');
    expect(line).toContain('color: var(--bw-text)');
  });

  it('fades in over 150 ms with no scale under reduced motion, inside the last reduced-motion block', () => {
    const last = css.lastIndexOf('@media (prefers-reduced-motion: reduce)');
    const reduced = css.slice(last);
    expect(reduced).toContain('.bw-levelcard__newgame { animation: bw-fade-in 150ms linear; }');
    expect(reduced).toContain('.bw-levelcard__newgame { animation-duration: 150ms !important; }');
    // Still the last block: nothing opens another one after it.
    expect(css.indexOf('@media (prefers-reduced-motion: reduce)', last + 1)).toBe(-1);
    expect(css).not.toMatch(/[\u2013\u2014]/);
  });
});
