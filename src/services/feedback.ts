let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

function playTone(frequency: number, durationMs: number, volume = 0.14, delayMs = 0): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const startAt = ctx.currentTime + delayMs / 1000;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(frequency, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationMs / 1000);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(startAt);
    oscillator.stop(startAt + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio errors on restricted devices
  }
}

export function vibrate(pattern: number | number[], enabled = true): void {
  if (!enabled || typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    navigator.vibrate(pattern);
  } catch {
    // Ignore unsupported vibration
  }
}

export function feedbackStartListening(sound = true, haptics = true): void {
  if (sound) {
    playTone(587.33, 90, 0.12, 0);
    playTone(783.99, 110, 0.12, 95);
  }
  vibrate(40, haptics);
}

export function feedbackCaptureShutter(sound = true, haptics = true): void {
  if (sound) {
    playTone(987.77, 120, 0.16, 0);
    playTone(659.25, 80, 0.08, 125);
  }
  vibrate([50, 40, 50], haptics);
}

export function feedbackSuccess(sound = true, haptics = true): void {
  if (sound) {
    playTone(523.25, 90, 0.11, 0);
    playTone(659.25, 90, 0.11, 95);
    playTone(783.99, 130, 0.11, 190);
  }
  vibrate(60, haptics);
}

export function feedbackError(sound = true, haptics = true): void {
  if (sound) {
    playTone(320, 140, 0.14, 0);
    playTone(240, 200, 0.14, 150);
  }
  vibrate([120, 60, 120], haptics);
}
