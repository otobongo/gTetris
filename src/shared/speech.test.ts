import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * say() and automation: a browser driven by Playwright (navigator.webdriver) must not talk through the machine's
 * speakers with the real voice, but journeys that replace speechSynthesis with a plain recording object still hear
 * every line. The node test environment has no Web Speech, so these tests stand in the few globals say() reads.
 */

let voiceOn = true;
vi.mock('./storage', () => ({ getProgress: () => ({ settings: { voice: voiceOn } }) }));

class FakeSpeechSynthesis {
  speak = vi.fn();
  cancel = vi.fn();
  getVoices = () => [];
  addEventListener = () => {};
}
class FakeUtterance {
  rate = 1;
  pitch = 1;
  voice: unknown = null;
  constructor(public text: string) {}
}

async function load(opts: { webdriver: boolean; synth: { speak: (u: { text: string }) => void } }) {
  vi.resetModules();
  vi.stubGlobal('SpeechSynthesis', FakeSpeechSynthesis);
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('navigator', { webdriver: opts.webdriver });
  vi.stubGlobal('window', { speechSynthesis: opts.synth });
  return import('./speech');
}

afterEach(() => {
  vi.unstubAllGlobals();
  voiceOn = true;
});

describe('say() under automation', () => {
  it('stays silent when automation drives the browser and the real voice is in place', async () => {
    const synth = new FakeSpeechSynthesis();
    const { say } = await load({ webdriver: true, synth });
    say('Choo choo!');
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it('still speaks to a recording object that a journey put in place of the voice', async () => {
    const spoken: string[] = [];
    const synth = { speak: (u: { text: string }) => spoken.push(u.text), cancel: () => {}, getVoices: () => [], addEventListener: () => {} };
    const { say } = await load({ webdriver: true, synth });
    say('capital D');
    expect(spoken).toEqual(['capital D']);
  });

  it('speaks with the real voice when no automation drives the browser', async () => {
    const synth = new FakeSpeechSynthesis();
    const { say } = await load({ webdriver: false, synth });
    say('Blue circle');
    expect(synth.speak).toHaveBeenCalledTimes(1);
    expect((synth.speak.mock.calls[0][0] as FakeUtterance).text).toBe('Blue circle');
  });

  it('says nothing when Voice is off, automation or not', async () => {
    voiceOn = false;
    const synth = new FakeSpeechSynthesis();
    const { say } = await load({ webdriver: false, synth });
    say('Blue circle');
    expect(synth.speak).not.toHaveBeenCalled();
  });
});

/**
 * sayInTurn(): one utterance per line, told which one is speaking. The voice here records every utterance, so a
 * test fires the start and end events itself, the way the browser does.
 */
class RecordingVoice {
  spoken: FakeUtterance[] = [];
  cancel = vi.fn();
  getVoices = () => [];
  addEventListener = () => {};
  speak = (u: { text: string }) => void this.spoken.push(u as FakeUtterance);
}
type Evented = FakeUtterance & { onstart?: () => void; onend?: () => void; onerror?: () => void };
const start = (v: RecordingVoice, i: number) => (v.spoken[i] as Evented).onstart?.();
const end = (v: RecordingVoice, i: number) => (v.spoken[i] as Evented).onend?.();
const fail = (v: RecordingVoice, i: number) => (v.spoken[i] as Evented).onerror?.();

describe('sayInTurn()', () => {
  afterEach(() => vi.useRealTimers());

  it('queues one utterance per line, in order, at rate 0.85', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    sayInTurn(['Pick a game.', 'Brick Escape.', 'Brick Drop.'], () => {});
    expect(voice.spoken.map((u) => u.text)).toEqual(['Pick a game.', 'Brick Escape.', 'Brick Drop.']);
    expect(voice.spoken.map((u) => u.rate)).toEqual([0.85, 0.85, 0.85]);
    expect(voice.cancel).toHaveBeenCalledTimes(1);
  });

  it('tells the caller each line as it starts, and null once after the last one ends', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a', 'b', 'c'], (i) => seen.push(i));
    start(voice, 0);
    end(voice, 0);
    start(voice, 1);
    end(voice, 1);
    expect(seen).toEqual([0, 1]);
    start(voice, 2);
    end(voice, 2);
    end(voice, 2);
    expect(seen).toEqual([0, 1, 2, null]);
  });

  it('stop() cancels the speech and ends the reading exactly once', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['a', 'b'], (i) => seen.push(i));
    start(voice, 0);
    voice.cancel.mockClear();
    stop();
    stop();
    expect(voice.cancel).toHaveBeenCalledTimes(1);
    fail(voice, 0); // the browser reports the cancel as an error
    start(voice, 1); // and a late start is ignored
    expect(seen).toEqual([0, null]);
  });

  it('ends the reading on an error, and a later stop() does not cancel anyone else', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['a', 'b'], (i) => seen.push(i));
    start(voice, 0);
    fail(voice, 0);
    voice.cancel.mockClear();
    stop();
    expect(seen).toEqual([0, null]);
    expect(voice.cancel).not.toHaveBeenCalled();
  });

  it('gives up quietly when no line starts within 2000 ms', async () => {
    vi.useFakeTimers();
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a', 'b'], (i) => seen.push(i));
    vi.advanceTimersByTime(1999);
    expect(seen).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(seen).toEqual([null]);
  });

  it('does not run the watchdog once a line has started', async () => {
    vi.useFakeTimers();
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a', 'b'], (i) => seen.push(i));
    start(voice, 0);
    vi.advanceTimersByTime(10_000);
    expect(seen).toEqual([0]);
  });

  it('speaks nothing and ends at once with Voice off', async () => {
    voiceOn = false;
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a'], (i) => seen.push(i));
    expect(seen).toEqual([null]);
    expect(voice.spoken).toEqual([]);
    expect(voice.cancel).not.toHaveBeenCalled();
  });

  it('speaks nothing and ends at once with no speech support', async () => {
    const { sayInTurn } = await load({ webdriver: false, synth: undefined as never });
    const seen: (number | null)[] = [];
    sayInTurn(['a'], (i) => seen.push(i));
    expect(seen).toEqual([null]);
  });

  it('stays silent under automation while the real voice is in place', async () => {
    const real = new FakeSpeechSynthesis();
    const { sayInTurn } = await load({ webdriver: true, synth: real });
    const seen: (number | null)[] = [];
    sayInTurn(['a'], (i) => seen.push(i));
    expect(seen).toEqual([null]);
    expect(real.speak).not.toHaveBeenCalled();
  });

  it('still reads to a recording voice that a journey put in place of the real one', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: true, synth: voice });
    sayInTurn(['a'], () => {});
    expect(voice.spoken.map((u) => u.text)).toEqual(['a']);
  });

  it('a second reading cancels the first, which ends once with null', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const first: (number | null)[] = [];
    const second: (number | null)[] = [];
    sayInTurn(['a', 'b'], (i) => first.push(i));
    start(voice, 0);
    sayInTurn(['c'], (i) => second.push(i));
    expect(voice.cancel).toHaveBeenCalledTimes(2);
    fail(voice, 0); // the cancel reaches the first reading as an error
    fail(voice, 1);
    expect(first).toEqual([0, null]);
    expect(second).toEqual([]);
    start(voice, 2);
    expect(second).toEqual([0]);
  });
});

/**
 * Batch B test review: the paths above leave out a second reading whose cancel has not yet reached the first
 * (a browser reports it a moment later), a newer say() line, the voice ending part of the way through, a
 * failing voice, and the voice choice sayInTurn shares with say.
 */
describe('sayInTurn(): a newer line, a voice that ends early or fails', () => {
  afterEach(() => vi.useRealTimers());

  it('stop() on a reading a newer one replaced does not cancel the newer one, and ends the old one once', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const first: (number | null)[] = [];
    const second: (number | null)[] = [];
    const stopFirst = sayInTurn(['a', 'b'], (i) => first.push(i));
    start(voice, 0);
    sayInTurn(['c', 'd'], (i) => second.push(i));
    // The browser has not yet reported the cancel to the first reading when its stop() comes in.
    voice.cancel.mockClear();
    stopFirst();
    expect(voice.cancel).not.toHaveBeenCalled();
    expect(first).toEqual([0, null]);
    // The cancel's error arrives late and changes nothing; the second reading carries on to its end.
    fail(voice, 0);
    fail(voice, 1);
    start(voice, 2);
    end(voice, 2);
    start(voice, 3);
    end(voice, 3);
    expect(first).toEqual([0, null]);
    expect(second).toEqual([0, 1, null]);
  });

  it('stop() on a reading a newer say() line replaced does not cut that line off', async () => {
    const voice = new RecordingVoice();
    const { say, sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['a', 'b'], (i) => seen.push(i));
    start(voice, 0);
    say('Blue circle');
    expect(voice.spoken.at(-1)?.text).toBe('Blue circle');
    voice.cancel.mockClear();
    stop();
    expect(voice.cancel).not.toHaveBeenCalled();
    expect(seen).toEqual([0, null]);
  });

  it('stop() still cancels its own reading after an older reading has ended', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const stopOld = sayInTurn(['a'], () => {});
    stopOld();
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['b', 'c'], (i) => seen.push(i));
    start(voice, 1);
    voice.cancel.mockClear();
    stop();
    expect(voice.cancel).toHaveBeenCalledTimes(1);
    expect(seen).toEqual([0, null]);
  });

  it('an end on a line before the last is not the end of the reading', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a', 'b', 'c'], (i) => seen.push(i));
    start(voice, 0);
    end(voice, 0);
    end(voice, 1);
    expect(seen).toEqual([0]);
  });

  it('a voice that fails part of the way through ends the reading at once, and later lines light nothing', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a', 'b', 'c', 'd'], (i) => seen.push(i));
    start(voice, 0);
    end(voice, 0);
    start(voice, 1);
    fail(voice, 1);
    start(voice, 2);
    end(voice, 3);
    expect(seen).toEqual([0, 1, null]);
  });

  it('with no lines it speaks nothing, cancels nothing and ends at once', async () => {
    vi.useFakeTimers();
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn([], (i) => seen.push(i));
    expect(seen).toEqual([null]);
    expect(voice.spoken).toEqual([]);
    expect(voice.cancel).not.toHaveBeenCalled();
    stop();
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual([null]);
  });

  it('a voice that throws when asked to speak ends the reading at once, and stop() after it is safe', async () => {
    vi.useFakeTimers();
    const voice = new RecordingVoice();
    voice.speak = () => {
      throw new Error('speech failed');
    };
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['a', 'b'], (i) => seen.push(i));
    expect(seen).toEqual([null]);
    stop();
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual([null]);
  });

  it('stop() ends the reading even when the voice throws on cancel', async () => {
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['a', 'b'], (i) => seen.push(i));
    start(voice, 0);
    voice.cancel.mockImplementation(() => {
      throw new Error('cancel failed');
    });
    expect(() => stop()).not.toThrow();
    expect(seen).toEqual([0, null]);
  });

  it('the watchdog is stopped by stop(), so it never ends the reading a second time', async () => {
    vi.useFakeTimers();
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    const stop = sayInTurn(['a'], (i) => seen.push(i));
    stop();
    vi.advanceTimersByTime(5000);
    expect(seen).toEqual([null]);
  });

  it('a start that comes after the watchdog gave up lights nothing', async () => {
    vi.useFakeTimers();
    const voice = new RecordingVoice();
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    const seen: (number | null)[] = [];
    sayInTurn(['a', 'b'], (i) => seen.push(i));
    vi.advanceTimersByTime(2000);
    start(voice, 0);
    end(voice, 1);
    expect(seen).toEqual([null]);
  });

  it('uses say’s voice: pitch 1.1 and an English voice when the device has one', async () => {
    const voices = [
      { lang: 'fr-FR', name: 'Thomas' },
      { lang: 'en-AU', name: 'Karen' },
      { lang: 'en-GB', name: 'Daniel' },
    ];
    const voice = new RecordingVoice();
    voice.getVoices = () => voices as never;
    const { say, sayInTurn } = await load({ webdriver: false, synth: voice });
    sayInTurn(['a'], () => {});
    say('b');
    for (const u of voice.spoken) {
      expect(u.pitch).toBe(1.1);
      expect(u.voice).toBe(voices[2]);
    }
    expect(voice.spoken.map((u) => u.rate)).toEqual([0.85, 0.85]);
  });

  it('falls back to any English voice, and to the default voice with none', async () => {
    const voice = new RecordingVoice();
    const au = { lang: 'en-AU', name: 'Karen' };
    voice.getVoices = () => [{ lang: 'de-DE', name: 'Anna' }, au] as never;
    const { sayInTurn } = await load({ webdriver: false, synth: voice });
    sayInTurn(['a'], () => {});
    expect(voice.spoken[0].voice).toBe(au);
    voice.getVoices = () => [{ lang: 'de-DE', name: 'Anna' }] as never;
    sayInTurn(['b'], () => {});
    expect(voice.spoken[1].voice).toBeNull();
  });
});
