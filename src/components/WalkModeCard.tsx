"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { FlashIcon, WalkIcon } from "./BrandIcon";
import { useVoice } from "./VoiceProvider";
import { analyzeScene } from "@/services/api";
import {
  isTorchSupported,
  setTorchEnabled,
  snapshotVideoFrame,
  startRearCamera,
  stopCameraStream,
} from "@/services/camera";
import { feedbackError, vibrate } from "@/services/feedback";

const SCAN_INTERVAL_MS = 4500;

export function WalkModeCard() {
  const { prefs, speak, stop } = useVoice();
  const [active, setActive] = useState(false);
  const [statusText, setStatusText] = useState(
    "Kamera memantau rintangan tiap 4,5 detik dan bicara hanya kalau ada bahaya."
  );
  const [lastAlert, setLastAlert] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [brightness, setBrightness] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const intervalRef = useRef<number | null>(null);
  const inFlightRef = useRef(false);
  const warnedDarkRef = useRef(false);
  const lastSpokenRef = useRef("");

  const stopWalkMode = useCallback(
    async (announce = true) => {
      if (intervalRef.current !== null) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      if (streamRef.current) {
        await setTorchEnabled(streamRef.current, false);
        stopCameraStream(streamRef.current);
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setActive(false);
      setTorchOn(false);
      setTorchAvailable(false);
      setBrightness(null);
      warnedDarkRef.current = false;
      inFlightRef.current = false;
      setStatusText(
        "Kamera memantau rintangan tiap 4,5 detik dan bicara hanya kalau ada bahaya."
      );
      if (announce) {
        speak("Mode jalan terus dimatikan.");
      }
    },
    [speak]
  );

  useEffect(() => {
    return () => {
      stopWalkMode(false);
    };
  }, [stopWalkMode]);

  const runScanTick = useCallback(async () => {
    if (inFlightRef.current || !videoRef.current || !streamRef.current) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setStatusText("Koneksi internet terputus, menunggu jaringan kembali.");
      return;
    }

    inFlightRef.current = true;
    try {
      const frame = snapshotVideoFrame(videoRef.current, 960);
      setBrightness(frame.brightness);

      // Auto flash / dark warning
      if (frame.isDark && !warnedDarkRef.current) {
        warnedDarkRef.current = true;
        if (isTorchSupported(streamRef.current)) {
          const ok = await setTorchEnabled(streamRef.current, true);
          if (ok) {
            setTorchOn(true);
            speak("Tempat agak gelap, lampu kamera aku nyalain otomatis ya.");
          }
        } else {
          speak("Sekitar agak gelap nih, coba pindah ke tempat lebih terang atau nyalain senter HP.");
        }
      } else if (!frame.isDark) {
        warnedDarkRef.current = false;
      }

      const res = await analyzeScene({
        question: "Cek bahaya atau rintangan di jalur jalan depan saya sekarang.",
        image: frame.imageDataUrl,
        modeHint: "walk_guard",
        skipHistory: true,
      });

      if (res.record.perlu_peringatan) {
        setLastAlert(res.record.ringkasan_suara);
        setStatusText(`Waspada: ${res.record.ringkasan_suara}`);
        if (lastSpokenRef.current !== res.record.ringkasan_suara) {
          lastSpokenRef.current = res.record.ringkasan_suara;
          vibrate([140, 60, 140], prefs.haptics);
          await speak(res.record.ringkasan_suara, { interrupt: true });
        }
      } else {
        setLastAlert(null);
        setStatusText("Jalur depan aman. Terus memantau otomatis...");
        lastSpokenRef.current = "";
      }
    } catch (err) {
      setStatusText(
        err instanceof Error
          ? err.message
          : "Kendala saat memantau jalur, akan dicoba lagi."
      );
    } finally {
      inFlightRef.current = false;
    }
  }, [prefs.haptics, speak]);

  const toggleWalkMode = async () => {
    if (active) {
      stop();
      await stopWalkMode(true);
      return;
    }

    if (!videoRef.current) return;
    try {
      setStatusText("Membuka kamera belakang...");
      const stream = await startRearCamera(videoRef.current);
      streamRef.current = stream;
      setTorchAvailable(isTorchSupported(stream));
      setActive(true);
      vibrate(60, prefs.haptics);
      setStatusText("Aktif memantau rintangan otomatis...");
      speak(
        "Mode jalan terus aktif. Aku akan langsung kasih tahu kalau ada bahaya atau rintangan di depan."
      );

      // First scan after short warmup, then repeat every 4.5s
      window.setTimeout(() => runScanTick(), 900);
      intervalRef.current = window.setInterval(() => {
        runScanTick();
      }, SCAN_INTERVAL_MS);
    } catch (err) {
      feedbackError(prefs.soundEffects, prefs.haptics);
      const msg =
        err instanceof Error ? err.message : "Kamera belakang gagal dibuka.";
      setStatusText(msg);
      speak(msg);
    }
  };

  const handleToggleTorch = async () => {
    if (!streamRef.current) {
      speak("Aktifkan Mode Jalan Terus dulu untuk menyalakan lampu kamera.");
      return;
    }
    const next = !torchOn;
    const ok = await setTorchEnabled(streamRef.current, next);
    if (ok) {
      setTorchOn(next);
      speak(next ? "Lampu kamera dinyalakan." : "Lampu kamera dimatikan.");
    } else {
      speak("Maaf, perangkat atau browser ini belum mendukung kontrol lampu senter otomatis.");
    }
  };

  return (
    <section
      aria-labelledby="walk-mode-heading"
      className={`rounded-[28px] p-5 a11y-card-edge space-y-4 transition-colors ${
        active
          ? "bg-[#1A1A1A] text-white"
          : "bg-[#F8F9FA] text-[#1A1A1A]"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full ${
              active ? "bg-[#FFC857] text-[#1A1A1A]" : "bg-[#1A1A1A] text-white"
            }`}
          >
            <WalkIcon className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <h2 id="walk-mode-heading" className="text-lg font-extrabold leading-tight">
              Mode Jalan Terus
            </h2>
            <p
              className={`text-xs font-bold mt-0.5 ${
                active ? "text-[#FFC857]" : "text-[#52525B]"
              }`}
            >
              {active
                ? brightness !== null && brightness < 55
                  ? "Aktif • Cahaya Redup"
                  : "Aktif • Pantau Otomatis"
                : "Peringatan rintangan otomatis"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleToggleTorch}
          disabled={!active}
          aria-pressed={torchOn}
          aria-label={
            torchOn ? "Matikan lampu senter kamera" : "Nyalakan lampu senter kamera"
          }
          className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition disabled:opacity-40 ${
            torchOn
              ? "bg-[#FFC857] text-[#1A1A1A]"
              : active
              ? "bg-white/15 text-white"
              : "bg-white text-[#1A1A1A] border border-[#1A1A1A]/15"
          }`}
        >
          <FlashIcon className="w-5 h-5" />
        </button>
      </div>

      <p
        className={`text-sm font-semibold leading-snug ${
          active ? "text-white/90" : "text-[#1A1A1A]/85"
        }`}
      >
        {statusText}
      </p>

      {lastAlert && active ? (
        <div
          role="alert"
          className="rounded-[18px] bg-[#FFC857] px-4 py-3 text-sm font-extrabold text-[#1A1A1A]"
        >
          {lastAlert}
        </div>
      ) : null}

      <div
        className={`overflow-hidden rounded-[20px] bg-black ${
          active ? "block" : "sr-only"
        }`}
      >
        <div className="aspect-video w-full">
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            aria-label="Kamera pemantau jalur jalan"
            className="h-full w-full object-cover"
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={toggleWalkMode}
          aria-pressed={active}
          className={`flex-1 min-h-[56px] rounded-full px-5 text-base font-extrabold active:scale-[0.98] transition ${
            active
              ? "bg-[#FFC857] text-[#1A1A1A]"
              : "bg-[#1A1A1A] text-white hover:bg-[#333333]"
          }`}
        >
          {active ? "Hentikan Mode Jalan" : "Mulai Jalan Terus"}
        </button>
      </div>

      {active && !torchAvailable ? (
        <p className="text-xs font-semibold text-white/75">
          Info: Browser perangkat ini belum membuka kontrol lampu flash otomatis.
        </p>
      ) : null}
    </section>
  );
}
