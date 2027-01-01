import * as Speech from "expo-speech";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { VoicePrefs } from "../types";

const PREFS_KEY = "temannetra.mobile.voicePrefs.v1";

export const DEFAULT_VOICE_PREFS: VoicePrefs = {
  rate: 1.0,
  pitch: 1.0,
  autoGreet: true,
  haptics: true,
};

export async function loadVoicePrefs(): Promise<VoicePrefs> {
  try {
    const raw = await AsyncStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_VOICE_PREFS;
    const parsed = JSON.parse(raw) as Partial<VoicePrefs>;
    return {
      rate: typeof parsed.rate === "number" ? parsed.rate : 1.0,
      pitch: typeof parsed.pitch === "number" ? parsed.pitch : 1.0,
      autoGreet:
        typeof parsed.autoGreet === "boolean" ? parsed.autoGreet : true,
      haptics: typeof parsed.haptics === "boolean" ? parsed.haptics : true,
    };
  } catch {
    return DEFAULT_VOICE_PREFS;
  }
}

export async function saveVoicePrefs(prefs: VoicePrefs): Promise<void> {
  try {
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

export function stopSpeaking(): void {
  Speech.stop();
}

export function speakIndonesian(
  text: string,
  prefs?: Partial<VoicePrefs>,
  callbacks?: { onStart?: () => void; onDone?: () => void }
): Promise<void> {
  return new Promise((resolve) => {
    if (!text.trim()) {
      callbacks?.onDone?.();
      resolve();
      return;
    }

    Speech.stop();
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      callbacks?.onDone?.();
      resolve();
    };

    Speech.speak(text.trim(), {
      language: "id-ID",
      rate: prefs?.rate ?? 1.0,
      pitch: prefs?.pitch ?? 1.0,
      onStart: () => callbacks?.onStart?.(),
      onDone: finish,
      onStopped: finish,
      onError: finish,
    });
  });
}
