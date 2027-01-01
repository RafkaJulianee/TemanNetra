"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BackIcon, CameraIcon, SpeakerIcon } from "./BrandIcon";
import { BottomNav } from "./BottomNav";
import { useVoice } from "./VoiceProvider";
import { fetchSystemStatus, SystemStatus } from "@/services/api";
import { startRearCamera, stopCameraStream } from "@/services/camera";

export function SettingsPanel() {
  const { prefs, updatePrefs, speak } = useVoice();
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [testingCam, setTestingCam] = useState(false);
  const [camError, setCamError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    fetchSystemStatus()
      .then((res) => {
        setStatus(res);
        setStatusError(null);
      })
      .catch(() => {
        setStatusError("Tidak dapat memeriksa status koneksi server.");
      });

    return () => {
      stopCameraStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  const toggleCameraTest = async () => {
    setCamError(null);
    if (testingCam) {
      stopCameraStream(streamRef.current);
      streamRef.current = null;
      if (videoRef.current) videoRef.current.srcObject = null;
      setTestingCam(false);
      return;
    }

    setTestingCam(true);
    try {
      if (!videoRef.current) return;
      const stream = await startRearCamera(videoRef.current);
      streamRef.current = stream;
      speak("Kamera belakang aktif untuk uji pratinjau.");
    } catch (err) {
      setTestingCam(false);
      const msg =
        err instanceof Error ? err.message : "Kamera belakang gagal dibuka.";
      setCamError(msg);
      speak(msg);
    }
  };

  return (
    <div className="min-h-dvh bg-[#FFFFFF] pb-36">
      <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
        <Link
          href="/"
          aria-label="Kembali ke beranda"
          className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-95 transition"
        >
          <BackIcon className="w-6 h-6" />
        </Link>
        <h1 className="text-xl font-extrabold tracking-tight text-[#1A1A1A]">
          Pengaturan Suara
        </h1>
        <span className="h-13 w-13 shrink-0" aria-hidden="true" />
      </header>

      <main className="px-5 space-y-5">
        {/* Gemini API Status Card */}
        <section
          aria-labelledby="status-heading"
          className={`rounded-[28px] p-5 ${
            status?.geminiConfigured ? "bg-[#68C5FF]" : "bg-[#FFC857]"
          } text-[#1A1A1A]`}
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 id="status-heading" className="text-lg font-extrabold">
              Status Gemini Vision API
            </h2>
            <span className="rounded-full bg-[#1A1A1A] px-3 py-1 text-xs font-extrabold text-white">
              {status?.geminiConfigured ? "Online" : "Simulasi"}
            </span>
          </div>
          {statusError ? (
            <p className="text-sm font-semibold">{statusError}</p>
          ) : status?.geminiConfigured ? (
            <p className="text-sm font-semibold leading-snug">
              Terhubung ke model {status.model}. Kunci API tersimpan aman di backend (.env).
            </p>
          ) : (
            <p className="text-sm font-semibold leading-snug">
              GEMINI_API_KEY belum diisi di file .env. Aplikasi berjalan dalam mode simulasi agar alur suara dan tampilan tetap dapat diuji.
            </p>
          )}
        </section>

        {/* Speech Controls */}
        <section
          aria-labelledby="speech-heading"
          className="rounded-[28px] bg-[#F8F9FA] p-5 border border-[#1A1A1A]/10 space-y-5"
        >
          <h2 id="speech-heading" className="text-lg font-extrabold text-[#1A1A1A]">
            Suara Pembaca (id-ID)
          </h2>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="voice-rate" className="text-sm font-bold text-[#1A1A1A]">
                Kecepatan Bicara
              </label>
              <span className="rounded-full bg-[#1A1A1A] px-2.5 py-0.5 text-xs font-bold text-white">
                {prefs.rate.toFixed(1)}x
              </span>
            </div>
            <input
              id="voice-rate"
              type="range"
              min="0.7"
              max="1.5"
              step="0.1"
              value={prefs.rate}
              onChange={(e) => updatePrefs({ rate: Number(e.target.value) })}
              className="w-full accent-[#614FE0]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label htmlFor="voice-pitch" className="text-sm font-bold text-[#1A1A1A]">
                Nada Suara
              </label>
              <span className="rounded-full bg-[#1A1A1A] px-2.5 py-0.5 text-xs font-bold text-white">
                {prefs.pitch.toFixed(1)}
              </span>
            </div>
            <input
              id="voice-pitch"
              type="range"
              min="0.8"
              max="1.3"
              step="0.1"
              value={prefs.pitch}
              onChange={(e) => updatePrefs({ pitch: Number(e.target.value) })}
              className="w-full accent-[#614FE0]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              speak("Halo, ini adalah contoh suara TemanNetra dengan pengaturan saat ini.")
            }
            className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] px-5 text-base font-bold text-white hover:bg-[#333333] active:scale-[0.99] transition"
          >
            <SpeakerIcon className="w-5 h-5" />
            <span>Uji Suara TemanNetra</span>
          </button>
        </section>

        {/* Toggles */}
        <section
          aria-labelledby="feedback-heading"
          className="rounded-[28px] bg-[#F8F9FA] p-5 border border-[#1A1A1A]/10 space-y-3"
        >
          <h2 id="feedback-heading" className="text-lg font-extrabold text-[#1A1A1A] mb-2">
            Umpan Balik & Sapaan
          </h2>

          {[
            {
              id: "hands-free",
              label: "Mode Bebas Tangan (Ngobrol Terus)",
              desc: "Setelah menjawab, mikrofon otomatis terbuka lagi tanpa perlu ketuk tombol. Ucapkan 'berhenti' untuk menjeda.",
              checked: prefs.handsFree,
              onChange: (val: boolean) => updatePrefs({ handsFree: val }),
            },
            {
              id: "large-text",
              label: "Mode Teks Besar & Garis Tegas",
              desc: "Memperbesar huruf dan menebalkan batas tombol agar lebih mudah dilihat.",
              checked: prefs.largeText,
              onChange: (val: boolean) => updatePrefs({ largeText: val }),
            },
            {
              id: "auto-greet",
              label: "Sapaan otomatis saat dibuka",
              desc: "Membacakan sapaan siap pakai pada halaman utama.",
              checked: prefs.autoGreet,
              onChange: (val: boolean) => updatePrefs({ autoGreet: val }),
            },
            {
              id: "sound-fx",
              label: "Efek bunyi beep",
              desc: "Bunyi singkat saat mulai mendengarkan dan memotret.",
              checked: prefs.soundEffects,
              onChange: (val: boolean) => updatePrefs({ soundEffects: val }),
            },
            {
              id: "haptics",
              label: "Getaran (Haptic Feedback)",
              desc: "Getaran ringan pada perangkat mobile yang mendukung.",
              checked: prefs.haptics,
              onChange: (val: boolean) => updatePrefs({ haptics: val }),
            },
          ].map((item) => (
            <label
              key={item.id}
              htmlFor={item.id}
              className="flex min-h-[64px] items-center justify-between gap-4 rounded-[22px] bg-white px-4 py-3.5 a11y-card-edge"
            >
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-[#1A1A1A]">
                  {item.label}
                </span>
                <span className="block text-xs font-semibold text-[#52525B]">
                  {item.desc}
                </span>
              </span>
              <input
                id={item.id}
                type="checkbox"
                checked={item.checked}
                onChange={(e) => item.onChange(e.target.checked)}
                className="h-7 w-7 shrink-0 accent-[#614FE0]"
              />
            </label>
          ))}
        </section>

        {/* Camera Check */}
        <section className="rounded-[28px] bg-[#8B7BFF] p-5 text-white space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">Uji Kamera Belakang</h2>
            <CameraIcon className="w-6 h-6" />
          </div>
          <p className="text-[18px] font-semibold leading-snug">
            Pastikan izin kamera aktif sebelum menggunakan fitur tanya AI.
          </p>

          <button
            type="button"
            onClick={toggleCameraTest}
            className="w-full min-h-[48px] rounded-full bg-white px-5 text-base font-extrabold text-[#1A1A1A] hover:bg-[#F8F9FA] active:scale-[0.99] transition"
          >
            {testingCam ? "Matikan Pratinjau Kamera" : "Buka Pratinjau Kamera"}
          </button>

          {camError ? (
            <p
              role="alert"
              className="rounded-[18px] bg-[#1A1A1A] px-4 py-3 text-sm font-semibold text-white"
            >
              {camError}
            </p>
          ) : null}

          <div
            className={`overflow-hidden rounded-[22px] bg-[#1A1A1A] ${
              testingCam ? "block" : "sr-only"
            }`}
          >
            <div className="aspect-video w-full">
              <video
                ref={videoRef}
                playsInline
                muted
                autoPlay
                aria-label="Uji pratinjau kamera belakang"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
