"use client";

export type ChimeKind = "order" | "alert" | "ready" | "cash";

const AUDIO_PREF_KEY = "platebeam_v2_sound_enabled";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(AUDIO_PREF_KEY) === "1";
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUDIO_PREF_KEY, enabled ? "1" : "0");
}

export async function unlockAndEnableSound(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === "suspended") {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  setSoundEnabled(true);
  playChime("ready", true);
  return true;
}

const PATTERNS: Record<ChimeKind, Array<{ freq: number; delay: number; dur: number }>> = {
  // Ascending triad for new kitchen orders
  order: [
    { freq: 523.25, delay: 0, dur: 0.14 },
    { freq: 659.25, delay: 0.1, dur: 0.14 },
    { freq: 783.99, delay: 0.2, dur: 0.22 },
  ],
  // Urgent two-tone for waiter calls & service recovery
  alert: [
    { freq: 880, delay: 0, dur: 0.12 },
    { freq: 659.25, delay: 0.14, dur: 0.16 },
  ],
  // Bright pass-ready chime
  ready: [
    { freq: 659.25, delay: 0, dur: 0.12 },
    { freq: 830.61, delay: 0.09, dur: 0.12 },
    { freq: 987.77, delay: 0.18, dur: 0.2 },
  ],
  // Crisp register chime
  cash: [
    { freq: 783.99, delay: 0, dur: 0.1 },
    { freq: 1046.5, delay: 0.1, dur: 0.22 },
  ],
};

export function playChime(kind: ChimeKind, force = false): void {
  if (!force && !isSoundEnabled()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  if (ctx.state === "suspended") {
    void ctx.resume().catch(() => {});
  }

  const now = ctx.currentTime;
  const notes = PATTERNS[kind];

  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(note.freq, now + note.delay);

    gain.gain.setValueAtTime(0.0001, now + note.delay);
    gain.gain.exponentialRampToValueAtTime(0.14, now + note.delay + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + note.delay);
    osc.stop(now + note.delay + note.dur + 0.02);
  }
}
