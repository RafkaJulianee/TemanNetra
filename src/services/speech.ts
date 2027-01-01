export interface VoicePreferences {
  rate: number;
  pitch: number;
  autoGreet: boolean;
  haptics: boolean;
  soundEffects: boolean;
  largeText: boolean;
  handsFree: boolean;
}

export const DEFAULT_VOICE_PREFS: VoicePreferences = {
  rate: 1.0,
  pitch: 1.0,
  autoGreet: true,
  haptics: true,
  soundEffects: true,
  largeText: false,
  handsFree: true,
};

const PREFS_STORAGE_KEY = "temannetra.voicePrefs.v1";

export function loadVoicePreferences(): VoicePreferences {
  if (typeof window === "undefined") return DEFAULT_VOICE_PREFS;
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_VOICE_PREFS;
    const parsed = JSON.parse(raw) as Partial<VoicePreferences>;
    return {
      rate:
        typeof parsed.rate === "number" && parsed.rate >= 0.7 && parsed.rate <= 1.5
          ? parsed.rate
          : DEFAULT_VOICE_PREFS.rate,
      pitch:
        typeof parsed.pitch === "number" && parsed.pitch >= 0.8 && parsed.pitch <= 1.3
          ? parsed.pitch
          : DEFAULT_VOICE_PREFS.pitch,
      autoGreet:
        typeof parsed.autoGreet === "boolean"
          ? parsed.autoGreet
          : DEFAULT_VOICE_PREFS.autoGreet,
      haptics:
        typeof parsed.haptics === "boolean"
          ? parsed.haptics
          : DEFAULT_VOICE_PREFS.haptics,
      soundEffects:
        typeof parsed.soundEffects === "boolean"
          ? parsed.soundEffects
          : DEFAULT_VOICE_PREFS.soundEffects,
      largeText:
        typeof parsed.largeText === "boolean"
          ? parsed.largeText
          : DEFAULT_VOICE_PREFS.largeText,
      handsFree:
        typeof parsed.handsFree === "boolean"
          ? parsed.handsFree
          : DEFAULT_VOICE_PREFS.handsFree,
    };
  } catch {
    return DEFAULT_VOICE_PREFS;
  }
}

export function saveVoicePreferences(prefs: VoicePreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors silently
  }
}

function pickIndonesianVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const exact = voices.find((v) => v.lang.toLowerCase() === "id-id");
  if (exact) return exact;
  const partial = voices.find((v) => v.lang.toLowerCase().startsWith("id"));
  return partial ?? null;
}

export function stopSpeaking(): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancel errors
  }
}

export function speakIndonesian(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    interrupt?: boolean;
    onStart?: () => void;
    onEnd?: () => void;
    onError?: () => void;
  }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
      options?.onEnd?.();
      resolve(false);
      return;
    }

    try {
      const synth = window.speechSynthesis;
      if (options?.interrupt !== false) {
        synth.cancel();
      }

      const utterance = new SpeechSynthesisUtterance(text.trim());
      utterance.lang = "id-ID";
      utterance.rate = options?.rate ?? 1.0;
      utterance.pitch = options?.pitch ?? 1.0;

      const voice = pickIndonesianVoice();
      if (voice) {
        utterance.voice = voice;
      }

      let settled = false;
      const done = (ok: boolean) => {
        if (settled) return;
        settled = true;
        options?.onEnd?.();
        resolve(ok);
      };

      utterance.onstart = () => options?.onStart?.();
      utterance.onend = () => done(true);
      utterance.onerror = () => {
        options?.onError?.();
        done(false);
      };

      synth.speak(utterance);

      // Safeguard if browser never fires onend
      const estMs = Math.max(4000, Math.min(25000, text.length * 140));
      window.setTimeout(() => done(true), estMs);
    } catch {
      options?.onError?.();
      resolve(false);
    }
  });
}

// Speech-to-Text wrapper (Web Speech API id-ID)
interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function isSpeechRecognitionSupported(): boolean {
  return Boolean(getSpeechRecognitionCtor());
}

export interface ListeningSession {
  stop: () => void;
  abort: () => void;
}

export function startIndonesianListening(callbacks: {
  silenceMs?: number;
  onInterim: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError: (code: string, message: string) => void;
}): ListeningSession | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    callbacks.onError(
      "unsupported",
      "Browser ini belum mendukung pengenalan suara. Gunakan Google Chrome atau ketik pertanyaan manual."
    );
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = "id-ID";
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  const silenceMs = callbacks.silenceMs ?? 1500;
  let silenceTimer: number | null = null;
  let finalTranscript = "";
  let latestTranscript = "";
  let finished = false;

  const clearSilence = () => {
    if (silenceTimer !== null) {
      window.clearTimeout(silenceTimer);
      silenceTimer = null;
    }
  };

  const finishWithTranscript = () => {
    if (finished) return;
    finished = true;
    clearSilence();
    try {
      recognition.stop();
    } catch {
      // Ignore
    }
    const text = (finalTranscript || latestTranscript).trim();
    callbacks.onFinal(text);
  };

  const scheduleSilenceStop = () => {
    clearSilence();
    silenceTimer = window.setTimeout(() => {
      finishWithTranscript();
    }, silenceMs);
  };

  recognition.onresult = (event) => {
    let interim = "";
    let builtFinal = "";
    for (let i = 0; i < event.results.length; i++) {
      const res = event.results[i];
      const chunk = res[0]?.transcript ?? "";
      if (res.isFinal) {
        builtFinal += `${chunk} `;
      } else {
        interim += chunk;
      }
    }
    finalTranscript = builtFinal.trim();
    latestTranscript = `${finalTranscript} ${interim}`.trim();
    callbacks.onInterim(latestTranscript);
    if (latestTranscript) {
      scheduleSilenceStop();
    }
  };

  recognition.onerror = (event) => {
    if (finished) return;
    finished = true;
    clearSilence();
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      callbacks.onError(
        event.error,
        "Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser agar Anda bisa bertanya dengan suara."
      );
      return;
    }
    if (event.error === "no-speech") {
      callbacks.onError(
        "no-speech",
        "Suara tidak terdengar. Ketuk kartu utama lalu bicara lebih dekat ke mikrofon."
      );
      return;
    }
    if (event.error === "network") {
      callbacks.onError(
        "network",
        "Koneksi internet terputus saat mendengarkan suara. Periksa jaringan Anda lalu coba lagi."
      );
      return;
    }
    callbacks.onError(
      event.error,
      "Terjadi kendala saat mendengarkan suara. Silakan coba lagi atau ketik pertanyaan."
    );
  };

  recognition.onend = () => {
    if (!finished) {
      finishWithTranscript();
    }
  };

  try {
    recognition.start();
  } catch {
    callbacks.onError(
      "start-failed",
      "Mikrofon gagal dijalankan. Pastikan tidak sedang dipakai aplikasi lain."
    );
    return null;
  }

  return {
    stop: () => finishWithTranscript(),
    abort: () => {
      if (finished) return;
      finished = true;
      clearSilence();
      try {
        recognition.abort();
      } catch {
        // Ignore
      }
    },
  };
}
