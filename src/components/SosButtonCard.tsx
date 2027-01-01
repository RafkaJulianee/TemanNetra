"use client";

import React, { useEffect, useRef, useState } from "react";
import { SosIcon } from "./BrandIcon";
import { useVoice } from "./VoiceProvider";
import { ContactRecord } from "@/lib/types";
import { vibrate } from "@/services/feedback";

interface SosButtonCardProps {
  contacts: ContactRecord[];
}

const HOLD_MS = 1500;

function formatWhatsAppPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0")) return `62${digits.slice(1)}`;
  return digits;
}

export function SosButtonCard({ contacts }: SosButtonCardProps) {
  const { prefs, speak } = useVoice();
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [sending, setSending] = useState(false);
  const [selectedContactId, setSelectedContactId] = useState<string>("");
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const timerRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  const selectedContact =
    contacts.find((c) => c.id === selectedContactId) || contacts[0] || null;

  useEffect(() => {
    if (contacts.length > 0 && !selectedContactId) {
      setSelectedContactId(contacts[0].id);
    }
  }, [contacts, selectedContactId]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
    };
  }, []);

  const triggerSos = () => {
    setHolding(false);
    setProgress(0);
    setSending(true);
    setResultUrl(null);
    setFeedbackMsg("Mengambil lokasi GPS kamu...");
    vibrate([120, 60, 120, 60, 180], prefs.haptics);
    speak("Tombol darurat aktif. Lagi ngambil lokasi GPS untuk dikirim lewat WhatsApp.");

    const buildAndOpen = (coordsText: string) => {
      const targetName = selectedContact?.name || "keluarga";
      const message = `DARURAT - TemanNetra!\nSaya butuh bantuan sekarang. ${coordsText}`;
      const waPhone = selectedContact ? formatWhatsAppPhone(selectedContact.phone) : "";
      const url = waPhone
        ? `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`
        : `https://wa.me/?text=${encodeURIComponent(message)}`;

      setResultUrl(url);
      setSending(false);
      setFeedbackMsg(
        selectedContact
          ? `Pesan darurat siap dikirim ke ${targetName}.`
          : "Pesan darurat siap dikirim. Pilih kontak di WhatsApp."
      );
      speak(
        selectedContact
          ? `Lokasi siap. Membuka WhatsApp ke ${targetName}.`
          : "Lokasi siap. Membuka WhatsApp untuk kamu pilih kontaknya."
      );
      window.open(url, "_blank", "noopener,noreferrer");
    };

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      buildAndOpen("Lokasi GPS tidak tersedia di perangkat ini.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(6);
        const lng = pos.coords.longitude.toFixed(6);
        buildAndOpen(`Ini lokasi saya saat ini: https://maps.google.com/?q=${lat},${lng}`);
      },
      () => {
        buildAndOpen("Izin lokasi GPS belum aktif, tolong hubungi saya secepatnya.");
      },
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
    );
  };

  const cancelHold = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
    setProgress(0);
  };

  const startHold = () => {
    if (sending) return;
    cancelHold();
    setHolding(true);
    setFeedbackMsg(null);
    startRef.current = Date.now();
    vibrate(40, prefs.haptics);

    timerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startRef.current;
      const pct = Math.min(100, Math.round((elapsed / HOLD_MS) * 100));
      setProgress(pct);
      if (elapsed >= HOLD_MS) {
        cancelHold();
        triggerSos();
      }
    }, 40);
  };

  return (
    <section
      aria-labelledby="sos-heading"
      className="rounded-[28px] bg-[#FEE2E2] border-2 border-[#991B1B] p-5 text-[#7F1D1D] space-y-3"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#991B1B] text-white">
            <SosIcon className="w-6 h-6" />
          </span>
          <div>
            <h2 id="sos-heading" className="text-lg font-extrabold text-[#7F1D1D]">
              Darurat SOS (WhatsApp)
            </h2>
            <p className="text-xs font-bold text-[#7F1D1D]">
              {selectedContact
                ? `Tujuan: ${selectedContact.name} (${selectedContact.phone})`
                : "Kirim lokasi GPS via WhatsApp"}
            </p>
          </div>
        </div>
      </div>

      {contacts.length > 1 ? (
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {contacts.map((c) => {
            const active = selectedContact?.id === c.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedContactId(c.id)}
                aria-pressed={active}
                className={`min-h-[40px] shrink-0 rounded-full px-3.5 text-xs font-extrabold transition ${
                  active
                    ? "bg-[#991B1B] text-white"
                    : "bg-white text-[#7F1D1D] border border-[#991B1B]/40"
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      ) : null}

      <button
        type="button"
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            triggerSos();
          }
        }}
        disabled={sending}
        aria-label="Tekan dan tahan selama 1,5 detik untuk mengirim lokasi darurat SOS lewat WhatsApp"
        className="relative overflow-hidden w-full min-h-[58px] rounded-full bg-[#991B1B] px-5 text-base font-extrabold text-white select-none active:scale-[0.98] transition disabled:opacity-75"
      >
        <span
          aria-hidden="true"
          style={{ width: `${progress}%` }}
          className="absolute inset-y-0 left-0 bg-[#1A1A1A]/35 transition-all duration-75"
        />
        <span className="relative z-10">
          {sending
            ? "Mengambil Lokasi GPS..."
            : holding
            ? `Tahan terus... ${progress}%`
            : "Tahan 1,5 Detik untuk SOS WhatsApp"}
        </span>
      </button>

      {feedbackMsg ? (
        <div className="flex items-center justify-between gap-3 rounded-[18px] bg-white px-4 py-3 text-sm font-bold text-[#1A1A1A]">
          <span>{feedbackMsg}</span>
          {resultUrl ? (
            <a
              href={resultUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-full bg-[#1A1A1A] px-3.5 py-2 text-xs font-extrabold text-white"
            >
              Buka WA
            </a>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
