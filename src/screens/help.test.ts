/**
 * Support (critique P1 brief, item 8): the real address, no placeholder copy, and no reply time until the owner
 * gives one. The screen is server-rendered with a stand-in window that only carries the hash; the 2 second hold
 * is a pointer journey and is covered in e2e/help-support.spec.ts.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { emptyState, progressStore } from '../shared/progress';
import { REPLY_TIME, SUPPORT_EMAIL, helpFaqs, supportLine } from './logic/help';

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

beforeEach(() => {
  progressStore.replace(emptyState());
  const maya = progressStore.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' });
  progressStore.setActivePlayer(maya.id);
});

afterEach(() => vi.unstubAllGlobals());

describe('Support: the contact line', () => {
  it('is the real address, with no placeholder', () => {
    expect(SUPPORT_EMAIL).toBe('support@centrapps.com');
    const html = decode(renderAt('#/help'));
    expect(html).toContain('Write to support@centrapps.com.');
    expect(html).not.toContain('PLACEHOLDER: support email');
    expect(html).not.toContain('[PLACEHOLDER: reply time]');
  });

  it('shows the address as plain text, not a link, so only the hold opens the mail app', () => {
    const html = decode(renderAt('#/help'));
    expect(html).not.toContain('href="mailto:');
    expect(html).not.toMatch(/<a[^>]*>[^<]*support@centrapps\.com/);
  });

  it('leaves out "your family account email" while accounts are off, and asks for it once they are on', () => {
    expect(supportLine(false)).toBe('Write to support@centrapps.com. Include the device you use.');
    expect(supportLine(true)).toBe('Write to support@centrapps.com. Include your family account email and the device you use.');
    const html = decode(renderAt('#/help'));
    expect(html).toContain('Include the device you use.');
    expect(html).not.toContain('family account email and the device');
  });

  it('shows no reply time, because none has been given', () => {
    expect(REPLY_TIME).toBe('');
    expect(decode(renderAt('#/help'))).not.toContain('Reply time');
  });

  it('keeps the version and legal placeholders, which this change does not touch', () => {
    expect(decode(renderAt('#/help'))).toContain('Version [PLACEHOLDER: version number]');
  });

  it('has no em or en dashes in the line or the status messages', () => {
    for (const text of [supportLine(false), supportLine(true)]) expect(text).not.toMatch(/[\u2013\u2014]/);
  });
});

describe('Support: what is left as a placeholder', () => {
  it('shows only the version placeholder, which this change keeps, and no other', () => {
    const html = decode(renderAt('#/help'));
    const left = html.match(/\[PLACEHOLDER[^\]]*\]/g) ?? [];
    expect(left).toEqual(['[PLACEHOLDER: version number]']);
  });

  it('no longer has the status line for a missing address', () => {
    expect(decode(renderAt('#/help'))).not.toContain('not set up yet');
  });
});

describe('Support: the sand timer answer', () => {
  it('says ages 3 to 6, with and without accounts', () => {
    for (const active of [false, true]) {
      const faq = helpFaqs(active).find((f) => f.q === 'What happens when the game timer runs out?');
      expect(faq?.a).toBe('The game keeps going, and the level can get at most 2 stars. Ages 3 to 6 play with a sand timer that never costs a star.');
      expect(faq?.a).not.toContain('3 to 4');
    }
  });
});
