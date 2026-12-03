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

/** Replace the voice with the stub. Each line takes `lineMs` to play. */
export async function stubSpeech(page: Page, { lineMs = 150 }: { lineMs?: number } = {}) {
  await page.addInitScript((lineMs) => {
    type U = { text: string; onstart?: () => void; onend?: () => void; onerror?: () => void };
    const log: SpeechLog = { spoken: [], cancels: 0, playing: null };
    (window as unknown as { __speech: SpeechLog }).__speech = log;
    let queue: U[] = [];
    let current: U | null = null;
    let timer: number | undefined;
    const next = () => {
      if (current || !queue.length) return;
      const u = queue.shift()!;
      current = u;
      log.playing = u.text;
      u.onstart?.();
      timer = window.setTimeout(() => {
        current = null;
        log.playing = null;
        u.onend?.();
        next();
      }, lineMs);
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
  }, lineMs);
}

/** What the stub has heard so far. */
export const speechLog = (page: Page): Promise<SpeechLog> => page.evaluate(() => ({ ...(window as unknown as { __speech: SpeechLog }).__speech }));
