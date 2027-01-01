"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CloseIcon,
  CompassIcon,
  MoneyIcon,
  ObstacleIcon,
  PaletteIcon,
  PeopleIcon,
  PillIcon,
  SpeakerIcon,
  TextScanIcon,
} from "./BrandIcon";
import { BottomNav } from "./BottomNav";
import { useVoice } from "./VoiceProvider";
import { fetchHistoryDetail } from "@/services/api";
import { DetectionCategory, HistoryRecord } from "@/lib/types";

const DETAIL_CARD_STYLES = [
  {
    bg: "bg-[#8B7BFF]",
    titleClass: "text-white",
    bodyClass: "text-white",
    pillClass: "bg-[#1A1A1A] text-white",
  },
  {
    bg: "bg-[#FFC857]",
    titleClass: "text-[#1A1A1A]",
    bodyClass: "text-[#1A1A1A]",
    pillClass: "bg-[#1A1A1A] text-white",
  },
  {
    bg: "bg-[#F071F5]",
    titleClass: "text-[#1A1A1A]",
    bodyClass: "text-[#1A1A1A]",
    pillClass: "bg-[#1A1A1A] text-white",
  },
  {
    bg: "bg-[#68C5FF]",
    titleClass: "text-[#1A1A1A]",
    bodyClass: "text-[#1A1A1A]",
    pillClass: "bg-[#1A1A1A] text-white",
  },
];

function CategoryGlyph({ category }: { category: DetectionCategory }) {
  if (category === "Deteksi Orang") return <PeopleIcon className="w-5 h-5" />;
  if (category === "Baca Teks") return <TextScanIcon className="w-5 h-5" />;
  if (category === "Cek Rintangan") return <ObstacleIcon className="w-5 h-5" />;
  if (category === "Cek Uang") return <MoneyIcon className="w-5 h-5" />;
  if (category === "Baca Obat") return <PillIcon className="w-5 h-5" />;
  if (category === "Warna & Benda") return <PaletteIcon className="w-5 h-5" />;
  return <CompassIcon className="w-5 h-5" />;
}

export function ResultDetail({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const autoplay = searchParams.get("autoplay") === "1";
  const { isSpeaking, speak, stop } = useVoice();

  const [record, setRecord] = useState<HistoryRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const autoPlayedRef = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchHistoryDetail(id)
      .then((item) => {
        if (!active) return;
        setRecord(item);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Hasil deteksi tidak ditemukan."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  useEffect(() => {
    if (!record || !autoplay || autoPlayedRef.current) return;
    autoPlayedRef.current = true;
    speak(record.ringkasan_suara, { interrupt: true });
  }, [autoplay, record, speak]);

  const handleToggleSpeech = () => {
    if (!record) return;
    if (isSpeaking) {
      stop();
      return;
    }
    speak(record.ringkasan_suara, { interrupt: true });
  };

  return (
    <div className="min-h-dvh bg-[#FFFFFF] pb-36">
      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
        <Link
          href="/riwayat"
          aria-label="Tutup detail hasil dan kembali ke riwayat"
          className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-95 transition"
        >
          <CloseIcon className="w-6 h-6" />
        </Link>

        <div className="text-center">
          <span className="text-base font-extrabold text-[#1A1A1A]">Detail Hasil</span>
        </div>

        <button
          type="button"
          onClick={handleToggleSpeech}
          disabled={!record}
          aria-label={isSpeaking ? "Hentikan pembacaan suara" : "Putar ulang suara hasil"}
          aria-pressed={isSpeaking}
          className={`flex h-13 w-13 shrink-0 items-center justify-center rounded-full active:scale-95 transition disabled:opacity-40 ${
            isSpeaking
              ? "bg-[#614FE0] text-white"
              : "bg-[#1A1A1A] text-white hover:bg-[#333333]"
          }`}
        >
          <SpeakerIcon className="w-6 h-6" />
        </button>
      </header>

      <main className="px-5">
        {loading ? (
          <div className="space-y-4 pt-4" aria-label="Memuat detail hasil deteksi">
            <div className="mx-auto h-9 w-52 rounded-full bg-[#F8F9FA]" />
            <div className="mx-auto h-10 w-64 rounded-[18px] bg-[#F8F9FA]" />
            <div className="h-28 w-full rounded-[28px] bg-[#F8F9FA]" />
            <div className="h-28 w-full rounded-[28px] bg-[#F8F9FA]" />
          </div>
        ) : error || !record ? (
          <div
            role="alert"
            className="mt-6 rounded-[28px] bg-[#FFC857] p-6 text-center text-[#1A1A1A] space-y-3"
          >
            <h1 className="text-2xl font-extrabold">Belum Ada Hasil</h1>
            <p className="text-sm font-semibold">
              {error || "Belum ada rekaman deteksi untuk ditampilkan."}
            </p>
            <Link
              href="/"
              className="inline-flex min-h-[48px] items-center rounded-full bg-[#1A1A1A] px-6 text-sm font-bold text-white"
            >
              Kembali ke Beranda
            </Link>
          </div>
        ) : (
          <>
            {/* Center Dark Pill: Time & Online/Simulation Status */}
            <div className="flex justify-center pt-1 pb-4">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-2 text-xs font-extrabold text-white">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    record.mode === "online" ? "bg-[#68C5FF]" : "bg-[#FFC857]"
                  }`}
                />
                {record.timeLabel} •{" "}
                {record.mode === "online"
                  ? "Terdeteksi Online"
                  : "Mode Simulasi"}
              </span>
            </div>

            {/* Big Headline & Subtitle */}
            <section className="text-center pb-5">
              <h1 className="text-[30px] leading-[1.15] font-extrabold tracking-tight text-[#1A1A1A]">
                {record.judul_hasil}
              </h1>
              <p className="mt-2 text-sm font-semibold text-[#52525B]">
                Diambil otomatis dari kamera belakang
              </p>
            </section>

            {/* Optional captured thumbnail */}
            {record.imagePreview ? (
              <section className="mb-5 overflow-hidden rounded-[28px] border border-[#1A1A1A]/10 bg-[#1A1A1A]">
                <div className="aspect-video w-full">
                  <img
                    src={record.imagePreview}
                    alt={`Foto kamera untuk pertanyaan: ${record.question}`}
                    className="h-full w-full object-cover"
                    width={640}
                    height={360}
                  />
                </div>
              </section>
            ) : null}

            {/* Small Round Object Indicator Badges */}
            <section aria-label="Indikator objek terdeteksi" className="pb-5">
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#1A1A1A] px-3.5 py-2 text-xs font-bold text-white">
                  <CategoryGlyph category={record.kategori} />
                  <span>{record.kategori}</span>
                </span>
                {record.rincian.map((item, idx) => (
                  <span
                    key={`${item.label}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#F8F9FA] border border-[#1A1A1A]/15 px-3 py-2 text-xs font-bold text-[#1A1A1A]"
                  >
                    <span
                      aria-hidden="true"
                      className={`h-2.5 w-2.5 rounded-full ${
                        idx % 4 === 0
                          ? "bg-[#8B7BFF]"
                          : idx % 4 === 1
                          ? "bg-[#FFC857]"
                          : idx % 4 === 2
                          ? "bg-[#F071F5]"
                          : "bg-[#68C5FF]"
                      }`}
                    />
                    <span className="max-w-[140px] truncate">{item.label}</span>
                  </span>
                ))}
              </div>
            </section>

            {/* Spoken Summary Box */}
            <section
              aria-label="Ringkasan jawaban suara"
              className="mb-6 rounded-[26px] bg-[#F8F9FA] p-5 a11y-card-edge"
            >
              <p className="text-xs font-extrabold uppercase tracking-wide text-[#52525B] mb-1.5">
                Pertanyaan Kamu: &ldquo;{record.question}&rdquo;
              </p>
              <p className="text-lg font-bold leading-relaxed text-[#1A1A1A]">
                {record.ringkasan_suara}
              </p>
              <button
                type="button"
                onClick={handleToggleSpeech}
                className="mt-4 w-full min-h-[54px] inline-flex items-center justify-center gap-2 rounded-full bg-[#1A1A1A] px-5 text-base font-extrabold text-white hover:bg-[#333333] active:scale-[0.98] transition"
              >
                <SpeakerIcon className="w-5 h-5" />
                <span>{isSpeaking ? "Hentikan Suara" : "Putar Ulang Jawaban"}</span>
              </button>
            </section>

            {/* Vertical Stacked Pastel Cards: Rincian Posisi & Jarak */}
            <section aria-labelledby="breakdown-heading">
              <h2
                id="breakdown-heading"
                className="text-lg font-extrabold text-[#1A1A1A] mb-3"
              >
                Rincian Posisi & Jarak
              </h2>

              <ul className="space-y-3.5">
                {record.rincian.map((item, idx) => {
                  const style = DETAIL_CARD_STYLES[idx % DETAIL_CARD_STYLES.length];
                  return (
                    <li
                      key={`${item.label}-${idx}`}
                      className={`rounded-[26px] p-5 a11y-card-edge ${style.bg}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p
                            className={`text-xl font-extrabold leading-tight ${style.titleClass}`}
                          >
                            {item.label}
                          </p>
                          <p
                            className={`mt-1.5 text-[18px] font-semibold leading-snug ${style.bodyClass}`}
                          >
                            {item.detail_posisi}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-extrabold ${style.pillClass}`}
                        >
                          #{idx + 1}
                        </span>
                      </div>
                      <div className="mt-3 pt-3 border-t border-[#1A1A1A]/15 flex items-center justify-between gap-2">
                        <span className={`text-sm font-bold ${style.bodyClass}`}>
                          Estimasi Jarak
                        </span>
                        <span className="rounded-full bg-white px-3.5 py-1 text-xs font-extrabold text-[#1A1A1A]">
                          {item.estimasi_jarak}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          </>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
