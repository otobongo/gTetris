import { getProgress } from './storage';

// Chrome loads voices asynchronously; ask early so the first say() gets a proper English voice.
try {
  window.speechSynthesis?.getVoices();
  window.speechSynthesis?.addEventListener?.('voiceschanged', () => window.speechSynthesis.getVoices());
} catch {
  /* no speech support */
}

/**
 * Read letters and words aloud with the browser's built-in voice (Web Speech API). Silently no-ops where unsupported.
 * A new line stops the one speaking, unless `queue` is set: then it plays after it (Letter Builder's practice
 * tap says the letter, then the drag note).
 */
export function say(text: string, rate = 0.85, opts: { queue?: boolean } = {}) {
  if (!getProgress().settings.voice) return;
  if (automatedRealVoice()) return;
  try {
    const synth = window.speechSynthesis;
    if (!synth) return;
    if (!opts.queue) {
      synth.cancel();
      speechTurn++;
    }
    synth.speak(utterance(synth, text, rate));
  } catch {
    /* no speech support */
  }
}

/** One utterance with the app's voice choice: rate, pitch and an English voice when the device has one. */
function utterance(synth: SpeechSynthesis, text: string, rate: number): SpeechSynthesisUtterance {
  const u = new SpeechSynthesisUtterance(text);
  u.rate = rate;
  u.pitch = 1.1;
  const voices = synth.getVoices();
  const en = voices.find((v) => /en[-_](US|GB)/i.test(v.lang)) ?? voices.find((v) => v.lang.startsWith('en'));
  if (en) u.voice = en;
  return u;
}

/** How long sayInTurn waits for the first line to start before it gives up (no voice available). */
export const SAY_IN_TURN_WATCHDOG_MS = 2000;

/** The run sayInTurn started last. Held so the browser cannot drop its utterances before their events fire. */
let activeRun: { utterances: SpeechSynthesisUtterance[] } | null = null;

/**
 * Counts the lines that cancel whatever is speaking (say without `queue`, and each sayInTurn). A reading's stop()
 * cancels only while no newer line has come since it began; the browser reports a cancel to the old reading a
 * moment later, and a stop() in between must not cut off the newer line.
 */
let speechTurn = 0;

/**
 * Read `lines` one after another, each as its own utterance, and tell the caller which one is being spoken:
 * `onLine(i)` when line i starts, and `onLine(null)` exactly once when the reading is over. That is on the
 * last line's end, on any error (a cancel by a newer line counts), when no line starts within
 * SAY_IN_TURN_WATCHDOG_MS, or when the returned `stop()` is called. Like `say`, it respects the Voice setting
 * and the automation guard; with Voice off or no speech support it calls `onLine(null)` at once and speaks
 * nothing. It cancels any speech already going. `stop()` cancels the speech only while this reading is still
 * the live one, so it never cuts off a newer line.
 */
export function sayInTurn(lines: string[], onLine: (index: number | null) => void, rate = 0.85): () => void {
  let over = false;
  let watchdog: ReturnType<typeof setTimeout> | undefined;
  const run = { utterances: [] as SpeechSynthesisUtterance[] };
  const finish = () => {
    if (over) return;
    over = true;
    clearTimeout(watchdog);
    if (activeRun === run) activeRun = null;
    onLine(null);
  };
  let synth: SpeechSynthesis | undefined;
  try {
    synth = getProgress().settings.voice && !automatedRealVoice() ? window.speechSynthesis : undefined;
  } catch {
    synth = undefined;
  }
  if (!synth || lines.length === 0) {
    finish();
    return () => {};
  }
  const live = synth;
  const turn = ++speechTurn;
  try {
    live.cancel();
    run.utterances = lines.map((text, i) => {
      const u = utterance(live, text, rate);
      u.onstart = () => {
        if (over) return;
        clearTimeout(watchdog);
        onLine(i);
      };
      u.onend = () => {
        if (i === lines.length - 1) finish();
      };
      u.onerror = finish;
      return u;
    });
    activeRun = run;
    for (const u of run.utterances) live.speak(u);
    watchdog = setTimeout(finish, SAY_IN_TURN_WATCHDOG_MS);
  } catch {
    finish();
  }
  return () => {
    if (over) return;
    try {
      if (turn === speechTurn) live.cancel();
    } catch {
      /* no speech support */
    }
    finish();
  };
}

/** Spoken name for a letter, so "A" is read as the letter, not the article. */
export function letterName(ch: string): string {
  const names: Record<string, string> = { A: 'ay', Z: 'zee' };
  return names[ch.toUpperCase()] ?? ch.toUpperCase();
}

/**
 * True when automation drives the browser (Playwright sets navigator.webdriver) and the real voice is still in place.
 * macOS speaks Web Speech lines through its own speech service, which the browser's --mute-audio does not reach, so
 * test and check runs would talk through the machine's speakers. Journeys that swap speechSynthesis for a plain
 * recording object still get every line.
 */
function automatedRealVoice(): boolean {
  try {
    return (
      typeof navigator !== 'undefined' &&
      navigator.webdriver === true &&
      typeof SpeechSynthesis !== 'undefined' &&
      window.speechSynthesis instanceof SpeechSynthesis
    );
  } catch {
    return false;
  }
}
