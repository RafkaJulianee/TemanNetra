"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  DEFAULT_VOICE_PREFS,
  loadVoicePreferences,
  saveVoicePreferences,
  speakIndonesian,
  stopSpeaking,
  VoicePreferences,
} from "@/services/speech";

interface VoiceContextValue {
  prefs: VoicePreferences;
  isSpeaking: boolean;
  updatePrefs: (patch: Partial<VoicePreferences>) => void;
  speak: (text: string, opts?: { interrupt?: boolean }) => Promise<boolean>;
  stop: () => void;
}

const VoiceContext = createContext<VoiceContextValue | null>(null);

export function VoiceProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<VoicePreferences>(DEFAULT_VOICE_PREFS);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    setPrefs(loadVoicePreferences());
    // Pre-warm voices list for Chrome/Android TTS
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("a11y-large", prefs.largeText);
  }, [prefs.largeText]);

  const updatePrefs = useCallback((patch: Partial<VoicePreferences>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveVoicePreferences(next);
      return next;
    });
  }, []);

  const speak = useCallback(
    async (text: string, opts?: { interrupt?: boolean }) => {
      return speakIndonesian(text, {
        rate: prefs.rate,
        pitch: prefs.pitch,
        interrupt: opts?.interrupt ?? true,
        onStart: () => setIsSpeaking(true),
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [prefs.rate, prefs.pitch]
  );

  const stop = useCallback(() => {
    stopSpeaking();
    setIsSpeaking(false);
  }, []);

  return (
    <VoiceContext.Provider value={{ prefs, isSpeaking, updatePrefs, speak, stop }}>
      {children}
    </VoiceContext.Provider>
  );
}

export function useVoice() {
  const ctx = useContext(VoiceContext);
  if (!ctx) {
    throw new Error("useVoice must be used inside VoiceProvider");
  }
  return ctx;
}
