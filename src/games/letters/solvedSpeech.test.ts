/**
 * The solved moment's words (critique P1 item 4): once a puzzle is solved, the top bar speaker and a tap on the
 * help line say its solved line. Trains say letters by their spoken names, Jumps runs name every letter, spelling
 * says the word in lower case so it is read as a word; the other kinds say the line as it is written.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { solvedLine, spokenSolved } from './copy';
import { makePuzzles, type FillPrompt, type MatchPrompt, type SoundPrompt } from './levels';

const fill = (kind: FillPrompt['kind'], letters: string, extra: Partial<FillPrompt> = {}): FillPrompt => ({
  kind,
  cells: letters.split(''),
  given: letters.split('').map(() => false),
  tray: [],
  ...extra,
});

describe('spokenSolved', () => {
  it('a train says its ends by their spoken names: "ay to E, all in order."', () => {
    expect(spokenSolved(fill('train', 'ABCDE'))).toBe('ay to E, all in order.');
    expect(solvedLine(fill('train', 'ABCDE'))).toBe('A to E, all in order.');
    expect(spokenSolved(fill('train', 'TUVWXYZ'))).toBe('T to zee, all in order.');
  });

  it('a lower-case train says the same names', () => {
    expect(spokenSolved(fill('train', 'abcdefg'))).toBe('ay to G, all in order.');
  });

  it('a Jumps run names every letter, comma-spaced', () => {
    expect(spokenSolved(fill('train', 'ACFG', { gaps: true }))).toBe('ay, C, F, G, all in order.');
    expect(spokenSolved(fill('train', 'TWYZ', { gaps: true }))).toBe('T, W, Y, zee, all in order.');
    expect(solvedLine(fill('train', 'ACFG', { gaps: true }))).toBe('A C F G, all in order.');
  });

  it('spelling says the word in lower case', () => {
    expect(spokenSolved(fill('spell', 'SUN', { word: { word: 'sun', emoji: '' } }))).toBe('You built sun.');
    expect(solvedLine(fill('spell', 'SUN', { word: { word: 'sun', emoji: '' } }))).toBe('You built SUN.');
    // No word on the prompt: the cells, still lower case.
    expect(spokenSolved(fill('spell', 'CAT'))).toBe('You built cat.');
  });

  it('missing letters, pairs and first sounds say their solved line as written', () => {
    const missing = fill('missing', 'CDEFGH', { given: [true, false, true, true, false, true] });
    expect(spokenSolved(missing)).toBe('Every gap is filled.');
    const match: MatchPrompt = { kind: 'match', letters: ['A'], upper: [], lower: [] };
    expect(spokenSolved(match)).toBe('Every pair matched.');
    const sound: SoundPrompt = { kind: 'sound', word: { word: 'fish', emoji: '' }, options: [], answer: 'F' };
    expect(spokenSolved(sound)).toBe('Fish starts with F.');
  });

  it('the real Jumps and Big jumps levels', () => {
    expect(spokenSolved(makePuzzles(24, 1)[0])).toBe('ay, C, F, G, all in order.');
    expect(spokenSolved(makePuzzles(25, 1)[0])).toBe('ay, E, I, P, W, all in order.');
  });

  it('has no em or en dashes', () => {
    for (const p of [fill('train', 'ABCDE'), fill('train', 'ACFG', { gaps: true }), fill('spell', 'SUN')]) expect(spokenSolved(p)).not.toMatch(/[–—]/);
  });
});

describe('the speaker on the solved moment (LettersApp)', () => {
  const app = readFileSync(new URL('./LettersApp.tsx', import.meta.url), 'utf8');

  it('says the solved line once the puzzle is solved, the offer line while it shows, else the instruction', () => {
    expect(app).toMatch(/const spoken = offer \? offerLine\(spelling\) : playing \? speech : spokenSolved\(prompt\);/);
  });

  it('gives the help-line tap the same words as the top bar speaker', () => {
    expect(app).toMatch(/helpSpeech: voice \? spoken : null/);
    expect(app.match(/onClick=\{\(\) => say\(spoken\)\}/g)).toHaveLength(2);
  });

  it('no longer plays the win sound when the level card opens: the card’s own chime does', () => {
    expect(app).not.toMatch(/sfx\.win\(\)/);
    expect(app).toMatch(/celebrate="level"/);
    expect(app).toMatch(/celebrate="game"/);
  });
});
