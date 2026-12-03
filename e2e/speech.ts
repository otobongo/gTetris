/**
 * A speech stub that behaves like the browser's voice where it matters to a read-aloud journey: lines queue,
 * each one fires `onstart` when it begins and `onend` when it is done, and `cancel()` ends what is playing and
 * what is waiting with `onerror`. It is not a SpeechSynthesis, so the app's automation guard lets it speak,
 * and it makes no sound. Install it before the first goto.
 */
import type { Page } from '@playwright/test';

export interface SpeechLog {
  /** Every line the app queued, in order. */
  spoken: string[];
  /** How many times the app called cancel(). */
  cancels: number;
  /** The line playing now, or null. */
  playing: string | null;
}

/**
 * Replace the voice with the stub. Each line takes `lineMs` to play, or, with `manual`, plays until the test
 * calls advanceSpeech (the first line still starts by itself). Manual is for checking one line's state without
 * racing a timer.
 */
export async function stubSpeech(page: Page, { lineMs = 150, manual = false }: { lineMs?: number; manual?: boolean } = {}) {
  await page.addInitScript(({ lineMs, manual }) => {
    type U = { text: string; onstart?: () => void; onend?: () => void; onerror?: () => void };
    const log: SpeechLog = { spoken: [], cancels: 0, playing: null };
    (window as unknown as { __speech: SpeechLog }).__speech = log;
    let queue: U[] = [];
    let current: U | null = null;
    let timer: number | undefined;
    const finish = () => {
      const u = current;
      current = null;
      log.playing = null;
      u?.onend?.();
      next();
    };
    const next = () => {
      if (current || !queue.length) return;
      const u = queue.shift()!;
      current = u;
      log.playing = u.text;
      u.onstart?.();
      if (!manual) timer = window.setTimeout(finish, lineMs);
    };
    (window as unknown as { __speechAdvance: () => void }).__speechAdvance = finish;
    // The line playing fails (a synthesis error, not a cancel): it reports an error and the queue goes on.
    (window as unknown as { __speechFail: () => void }).__speechFail = () => {
      const u = current;
      window.clearTimeout(timer);
      current = null;
      log.playing = null;
      u?.onerror?.();
      next();
    };
    const voice = {
      speak: (u: U) => {
        log.spoken.push(u.text);
        queue.push(u);
        // Like a browser, begin on the next turn, not inside speak().
        window.setTimeout(next, 0);
      },
      cancel: () => {
        log.cancels++;
        window.clearTimeout(timer);
        const dropped = [...(current ? [current] : []), ...queue];
        current = null;
        queue = [];
        log.playing = null;
        for (const u of dropped) window.setTimeout(() => u.onerror?.(), 0);
      },
      getVoices: () => [],
      addEventListener: () => {},
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, get: () => voice });
  }, { lineMs, manual });
}

/** With `manual` on: wait for a line to be playing, then end it, so the next one starts. */
export async function advanceSpeech(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { __speech: SpeechLog }).__speech.playing !== null);
  await page.evaluate(() => (window as unknown as { __speechAdvance: () => void }).__speechAdvance());
}

/** With `manual` on: wait for a line to be playing, then make it fail with an error, as a broken voice does. */
export async function failSpeech(page: Page): Promise<void> {
  await page.waitForFunction(() => (window as unknown as { __speech: SpeechLog }).__speech.playing !== null);
  await page.evaluate(() => (window as unknown as { __speechFail: () => void }).__speechFail());
}

/** What the stub has heard so far. */
export const speechLog = (page: Page): Promise<SpeechLog> => page.evaluate(() => ({ ...(window as unknown as { __speech: SpeechLog }).__speech }));
