/**
 * Support with accounts switched on (critique P1 brief, item 8 and owner answer 5): the line asks for the family
 * account email once accounts are on. ACCOUNTS_ACTIVE is a build-time flag, so this file swaps the account
 * module's flag for true and keeps everything else. help.test.ts covers the same screen with accounts off.
 */
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../shared/account', async (importOriginal) => ({ ...(await importOriginal<typeof import('../shared/account')>()), ACCOUNTS_ACTIVE: true }));

import App from '../App';
import { ACCOUNTS_ACTIVE } from '../shared/account';
import { emptyState, progressStore } from '../shared/progress';

function renderHelp(): string {
  vi.stubGlobal('window', {
    location: { hash: '#/help', pathname: '/', search: '', replace: () => {} },
    addEventListener: () => {},
    removeEventListener: () => {},
    matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }),
    innerWidth: 390,
    innerHeight: 844,
    setTimeout: () => 0,
    clearTimeout: () => {},
  });
  return renderToString(createElement(App)).replace(/<!-- -->/g, '').replace(/&#x27;/g, "'");
}

beforeEach(() => {
  progressStore.replace(emptyState());
  progressStore.setActivePlayer(progressStore.addPlayer({ name: 'Maya', ageBand: '7-8', color: 'blue' }).id);
});

afterEach(() => vi.unstubAllGlobals());

describe('Support with accounts on', () => {
  it('asks for the family account email and the device, at the real address', () => {
    expect(ACCOUNTS_ACTIVE).toBe(true);
    const html = renderHelp();
    expect(html).toContain('Write to support@centrapps.com. Include your family account email and the device you use.');
    expect(html).not.toContain('Write to support@centrapps.com. Include the device you use.');
  });

  it('still shows no reply time and no support placeholder', () => {
    const html = renderHelp();
    expect(html).not.toContain('Reply time');
    expect(html).not.toContain('PLACEHOLDER: support email');
  });
});
