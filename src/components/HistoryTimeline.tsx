"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  BackIcon,
  CompassIcon,
  MoneyIcon,
  MoreIcon,
  ObstacleIcon,
  PaletteIcon,
  PeopleIcon,
  PillIcon,
  SpeakerIcon,
  TextScanIcon,
  TrashIcon,
} from "./BrandIcon";
import { BottomNav } from "./BottomNav";
import { useVoice } from "./VoiceProvider";
import { clearAllHistory, fetchHistory } from "@/services/api";
import { DAY_KEYS, DetectionCategory, HistoryRecord } from "@/lib/types";

const CARD_PASTELS = [
  "bg-[#F071F5] text-[#1A1A1A]",
  "bg-[#FFC857] text-[#1A1A1A]",
  "bg-[#68C5FF] text-[#1A1A1A]",
];

function CategoryIcon({ category }: { category: DetectionCategory }) {
  if (category === "Deteksi Orang") return <PeopleIcon className="w-5 h-5" />;
  if (category === "Baca Teks") return <TextScanIcon className="w-5 h-5" />;
  if (category === "Cek Rintangan") return <ObstacleIcon className="w-5 h-5" />;
  if (category === "Cek Uang") return <MoneyIcon className="w-5 h-5" />;
  if (category === "Baca Obat") return <PillIcon className="w-5 h-5" />;
  if (category === "Warna & Benda") return <PaletteIcon className="w-5 h-5" />;
  return <CompassIcon className="w-5 h-5" />;
}

export function HistoryTimeline() {
  const { speak } = useVoice();
  const [selectedDay, setSelectedDay] = useState<string>("Semua");
  const [items, setItems] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  const loadData = useCallback(async (day: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchHistory(day);
      setItems(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal memuat riwayat deteksi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(selectedDay);
  }, [loadData, selectedDay]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const handleClear = async () => {
    setMenuOpen(false);
    try {
      await clearAllHistory();
      setItems([]);
      speak("Seluruh riwayat deteksi telah dihapus.");
    } catch {
      setError("Gagal mengosongkan riwayat.");
    }
  };

  return (
    <div className="min-h-dvh bg-[#FFFFFF] pb-36">
      {/* Header */}
      <header className="relative flex items-center justify-between gap-3 px-5 pt-5 pb-4">
        <Link
          href="/"
          aria-label="Kembali ke beranda"
          className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-95 transition"
        >
          <BackIcon className="w-6 h-6" />
        </Link>

        <h1 className="text-xl font-extrabold tracking-tight text-[#1A1A1A]">
          Riwayat Deteksi
        </h1>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Menu opsi riwayat"
            aria-expanded={menuOpen}
            className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-95 transition"
          >
            <MoreIcon className="w-6 h-6" />
          </button>

          {menuOpen ? (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-52 rounded-[20px] bg-white p-2 shadow-[0_14px_34px_rgba(26,26,26,0.18)] border border-[#1A1A1A]/10 z-30"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  loadData(selectedDay);
                }}
                className="flex w-full min-h-[44px] items-center rounded-[14px] px-3 text-left text-sm font-bold text-[#1A1A1A] hover:bg-[#F8F9FA]"
              >
                Muat ulang riwayat
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={handleClear}
                className="flex w-full min-h-[44px] items-center gap-2 rounded-[14px] px-3 text-left text-sm font-bold text-[#991B1B] hover:bg-[#FEE2E2]"
              >
                <TrashIcon className="w-4 h-4" />
                <span>Hapus semua riwayat</span>
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <main className="px-5">
        {/* Horizontal Day Selector (Sen - Min) */}
        <section aria-label="Pilih hari riwayat" className="pb-6">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {["Semua", ...DAY_KEYS].map((day) => {
              const active = selectedDay === day;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  aria-pressed={active}
                  className={`min-h-[48px] shrink-0 rounded-full px-5 text-sm font-extrabold transition ${
                    active
                      ? "bg-[#614FE0] text-white"
                      : "bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF]"
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </section>

        {/* Vertical Timeline Content */}
        {loading ? (
          <div className="space-y-4" aria-label="Memuat riwayat deteksi">
            {[1, 2, 3].map((k) => (
              <div key={k} className="flex items-start gap-4">
                <div className="h-8 w-16 shrink-0 rounded-full bg-[#F8F9FA]" />
                <div className="h-28 flex-1 rounded-[26px] bg-[#F8F9FA] border border-[#1A1A1A]/5" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[26px] bg-[#FFC857] p-5 text-[#1A1A1A] space-y-3"
          >
            <p className="text-base font-extrabold">Gagal memuat riwayat</p>
            <p className="text-sm font-semibold">{error}</p>
            <button
              type="button"
              onClick={() => loadData(selectedDay)}
              className="min-h-[44px] rounded-full bg-[#1A1A1A] px-5 text-sm font-bold text-white"
            >
              Coba Lagi
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-[28px] bg-[#F8F9FA] p-6 border border-[#1A1A1A]/10 text-center space-y-3">
            <p className="text-lg font-extrabold text-[#1A1A1A]">
              Belum ada deteksi pada hari {selectedDay === "Semua" ? "ini" : selectedDay}
            </p>
            <p className="text-sm font-medium text-[#52525B]">
              Ketuk tombol di bawah untuk kembali ke Beranda dan mulai bertanya dengan suara.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {selectedDay !== "Semua" ? (
                <button
                  type="button"
                  onClick={() => setSelectedDay("Semua")}
                  className="min-h-[44px] rounded-full bg-white border border-[#1A1A1A]/15 px-5 text-sm font-bold text-[#1A1A1A]"
                >
                  Lihat Semua Hari
                </button>
              ) : null}
              <Link
                href="/"
                className="min-h-[44px] inline-flex items-center rounded-full bg-[#1A1A1A] px-5 text-sm font-bold text-white"
              >
                Tanya AI Sekarang
              </Link>
            </div>
          </div>
        ) : (
          <ol className="relative space-y-5">
            {items.map((item, idx) => {
              const isLatest = idx === 0;
              const pastel = CARD_PASTELS[idx % CARD_PASTELS.length];
              return (
                <li key={item.id} className="relative flex items-start gap-3.5">
                  {/* Vertical connecting line */}
                  {idx < items.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute left-[31px] top-10 -bottom-5 w-[2px] bg-[#1A1A1A]/12"
                    />
                  ) : null}

                  {/* Time Pill */}
                  <div className="relative z-10 shrink-0 w-[64px] pt-1">
                    <span
                      className={`inline-flex w-full items-center justify-center rounded-full px-2 py-1.5 text-xs font-extrabold ${
                        isLatest
                          ? "bg-[#1A1A1A] text-white"
                          : "bg-[#F8F9FA] text-[#1A1A1A] border border-[#1A1A1A]/15"
                      }`}
                    >
                      {item.timeLabel}
                    </span>
                    <span className="mt-1 block text-center text-[11px] font-bold text-[#52525B]">
                      {item.dayKey}
                    </span>
                  </div>

                  {/* Pastel Detection Card */}
                  <div className={`min-w-0 flex-1 rounded-[26px] p-4 a11y-card-edge ${pastel}`}>
                    <Link
                      href={`/hasil/${encodeURIComponent(item.id)}?autoplay=1`}
                      aria-label={`${item.judul_hasil}. ${item.kategori}. Pukul ${item.timeLabel}. Ketuk untuk membuka detail dan putar suara.`}
                      className="block rounded-[18px] focus-visible:outline-[#1A1A1A]"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] px-2.5 py-1 text-[11px] font-bold text-white">
                          <CategoryIcon category={item.kategori} />
                          <span>{item.kategori}</span>
                        </span>
                        <span className="text-[11px] font-extrabold text-[#1A1A1A]">
                          {item.mode === "online" ? "Online" : "Contoh"}
                        </span>
                      </div>

                      <p className="text-lg font-extrabold leading-tight">
                        {item.judul_hasil}
                      </p>
                      <p className="mt-1 text-sm font-bold text-[#1A1A1A]/90 line-clamp-2">
                        &ldquo;{item.question}&rdquo;
                      </p>
                    </Link>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1A1A1A]/85">
                        {item.rincian.length} rincian objek
                      </span>
                      <button
                        type="button"
                        onClick={() => speak(item.ringkasan_suara)}
                        aria-label={`Putar suara ringkasan untuk ${item.judul_hasil}`}
                        className="inline-flex min-h-[46px] items-center gap-2 rounded-full bg-[#1A1A1A] px-4 text-xs font-extrabold text-white hover:bg-[#333333] active:scale-95 transition"
                      >
                        <SpeakerIcon className="w-4 h-4" />
                        <span>Dengar</span>
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
