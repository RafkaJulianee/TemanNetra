"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  ArrowRightIcon,
  BellIcon,
  CameraIcon,
  MicIcon,
  MoneyIcon,
  ObstacleIcon,
  PaletteIcon,
  PeopleIcon,
  PillIcon,
  PlusIcon,
  SpeakerIcon,
  TextScanIcon,
} from "./BrandIcon";
import { BottomNav } from "./BottomNav";
import { WalkModeCard } from "./WalkModeCard";
import { SosButtonCard } from "./SosButtonCard";
import { useVoice } from "./VoiceProvider";

const ContactModal = dynamic(
  () => import("./ContactModal").then((mod) => mod.ContactModal),
  { ssr: false }
);
import {
  analyzeScene,
  createContact,
  fetchContacts,
  fetchHistory,
  fetchSystemStatus,
  removeContact,
  SystemStatus,
} from "@/services/api";
import {
  captureRearCameraFrame,
  startRearCamera,
  stopCameraStream,
} from "@/services/camera";
import {
  feedbackCaptureShutter,
  feedbackError,
  feedbackStartListening,
  feedbackSuccess,
} from "@/services/feedback";
import {
  isSpeechRecognitionSupported,
  ListeningSession,
  startIndonesianListening,
} from "@/services/speech";
import {
  AnalysisModeHint,
  ContactRecord,
  ConversationTurn,
  HistoryRecord,
} from "@/lib/types";

type AssistantStage =
  | "idle"
  | "listening"
  | "capturing"
  | "analyzing"
  | "speaking"
  | "error";

const GREETING_SPEECH =
  "Hai, TemanNetra siap nemenin kamu. Cukup ketuk layar sekali untuk mulai, setelah itu kamu tinggal ngomong terus tanpa perlu tekan tombol lagi. Bilang berhenti kalau mau jeda ya.";

const CONTACT_BG: Record<ContactRecord["color"], string> = {
  lavender: "bg-[#8B7BFF] text-[#1A1A1A]",
  sky: "bg-[#68C5FF] text-[#1A1A1A]",
  amber: "bg-[#FFC857] text-[#1A1A1A]",
  magenta: "bg-[#F071F5] text-[#1A1A1A]",
};

const QUICK_PROMPTS: Array<{
  id: string;
  label: string;
  sublabel: string;
  question: string;
  bg: string;
  icon: "people" | "text" | "obstacle" | "money" | "pill" | "palette";
  modeHint: AnalysisModeHint;
}> = [
  {
    id: "people",
    label: "Orang",
    sublabel: "Cek posisi & jumlah",
    question: "Ada berapa orang di depan saya dan di mana posisi serta jaraknya?",
    bg: "bg-[#68C5FF]",
    icon: "people",
    modeHint: "people",
  },
  {
    id: "text",
    label: "Baca Teks",
    sublabel: "Bacakan tulisan depan",
    question: "Tolong bacakan tulisan atau label yang ada di depan saya.",
    bg: "bg-[#FFC857]",
    icon: "text",
    modeHint: "text",
  },
  {
    id: "obstacle",
    label: "Rintangan",
    sublabel: "Cek jalur aman",
    question: "Apakah jalan di depan saya aman atau ada benda penghalang?",
    bg: "bg-[#F071F5]",
    icon: "obstacle",
    modeHint: "obstacle",
  },
  {
    id: "rupiah",
    label: "Cek Uang",
    sublabel: "Kenali nominal Rupiah",
    question: "Ini uang Rupiah berapa nominalnya dan bagaimana kondisinya?",
    bg: "bg-[#FFC857]",
    icon: "money",
    modeHint: "rupiah",
  },
  {
    id: "medicine",
    label: "Obat & EXP",
    sublabel: "Baca dosis & kedaluwarsa",
    question: "Tolong bacakan nama obat atau produk ini, aturan pakainya, dan tanggal kedaluwarsanya.",
    bg: "bg-[#F071F5]",
    icon: "pill",
    modeHint: "medicine",
  },
  {
    id: "color",
    label: "Warna",
    sublabel: "Cek warna & cari benda",
    question: "Warna pakaian atau benda apa yang ada di depan saya dan cocok nggak kalau dipakai?",
    bg: "bg-[#68C5FF]",
    icon: "palette",
    modeHint: "color_find",
  },
];

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 11) return "Selamat Pagi, Teman";
  if (hour < 15) return "Selamat Siang, Teman";
  if (hour < 18) return "Selamat Sore, Teman";
  return "Selamat Malam, Teman";
}

function ShortcutGlyph({
  kind,
}: {
  kind: "people" | "text" | "obstacle" | "money" | "pill" | "palette";
}) {
  if (kind === "people") return <PeopleIcon className="w-6 h-6" />;
  if (kind === "text") return <TextScanIcon className="w-6 h-6" />;
  if (kind === "money") return <MoneyIcon className="w-6 h-6" />;
  if (kind === "pill") return <PillIcon className="w-6 h-6" />;
  if (kind === "palette") return <PaletteIcon className="w-6 h-6" />;
  return <ObstacleIcon className="w-6 h-6" />;
}

function inferModeHintFromSpeech(text: string): AnalysisModeHint {
  const q = text.toLowerCase();
  if (/uang|rupiah|nominal|kembalian|lembar|koin/.test(q)) return "rupiah";
  if (/obat|expired|kedaluwarsa|dosis|kemasan|komposisi/.test(q)) return "medicine";
  if (/warna|baju|celana|cocok|cari benda|botol|kunci/.test(q)) return "color_find";
  if (/orang|siapa|wajah|berapa orang/.test(q)) return "people";
  if (/baca|tulisan|teks|label|papan|harga|surat/.test(q)) return "text";
  if (/rintangan|aman|jalan|tangga|kursi|lubang|halangan/.test(q)) return "obstacle";
  return "general";
}

export function HomeAssistant() {
  const { prefs, speak, stop, updatePrefs } = useVoice();

  const [greetingText, setGreetingText] = useState("Selamat Pagi, Teman");
  const [stage, setStage] = useState<AssistantStage>("idle");
  const [transcript, setTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [latestResult, setLatestResult] = useState<HistoryRecord | null>(null);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);

  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState<string | null>(null);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [managingContacts, setManagingContacts] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualQuestion, setManualQuestion] = useState("");
  const [cameraActive, setCameraActive] = useState(false);
  const [sttSupported, setSttSupported] = useState(true);
  const [statusAnnouncement, setStatusAnnouncement] = useState("");
  const [conversation, setConversation] = useState<ConversationTurn[]>([]);
  const [handsFreeActive, setHandsFreeActive] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<ListeningSession | null>(null);
  const greetedRef = useRef(false);
  const conversationRef = useRef<ConversationTurn[]>([]);
  const handsFreeActiveRef = useRef(false);
  const relistenTimerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);
  const startListeningRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    conversationRef.current = conversation;
  }, [conversation]);

  useEffect(() => {
    handsFreeActiveRef.current = handsFreeActive;
  }, [handsFreeActive]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (relistenTimerRef.current !== null) {
        window.clearTimeout(relistenTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setGreetingText(getTimeGreeting());
    setSttSupported(isSpeechRecognitionSupported());
  }, []);

  useEffect(() => {
    let active = true;

    fetchContacts()
      .then((items) => {
        if (!active) return;
        setContacts(items);
        setContactsError(null);
      })
      .catch(() => {
        if (!active) return;
        setContactsError("Gagal memuat kontak darurat.");
      })
      .finally(() => {
        if (active) setContactsLoading(false);
      });

    fetchHistory()
      .then((items) => {
        if (!active) return;
        setLatestResult(items[0] ?? null);
      })
      .catch(() => undefined);

    fetchSystemStatus()
      .then((status) => {
        if (active) setSystemStatus(status);
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!prefs.autoGreet || greetedRef.current) return;
    greetedRef.current = true;

    const timer = window.setTimeout(() => {
      speak(GREETING_SPEECH, { interrupt: true });
    }, 450);

    return () => window.clearTimeout(timer);
  }, [prefs.autoGreet, speak]);

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      stopCameraStream(streamRef.current);
      streamRef.current = null;
    };
  }, []);

  const announceError = useCallback(
    async (message: string) => {
      setStage("error");
      setErrorMessage(message);
      setStatusAnnouncement(message);
      feedbackError(prefs.soundEffects, prefs.haptics);
      await speak(message, { interrupt: true });
    },
    [prefs.haptics, prefs.soundEffects, speak]
  );

  const releaseCamera = useCallback(() => {
    stopCameraStream(streamRef.current);
    streamRef.current = null;
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const clearRelistenTimer = useCallback(() => {
    if (relistenTimerRef.current !== null) {
      window.clearTimeout(relistenTimerRef.current);
      relistenTimerRef.current = null;
    }
  }, []);

  const stopHandsFreeLoop = useCallback(
    async (announce?: string) => {
      handsFreeActiveRef.current = false;
      setHandsFreeActive(false);
      clearRelistenTimer();
      sessionRef.current?.abort();
      sessionRef.current = null;
      releaseCamera();
      stop();
      setStage("idle");
      if (announce) {
        await speak(announce, { interrupt: true });
      }
    },
    [clearRelistenTimer, releaseCamera, speak, stop]
  );

  const scheduleRelisten = useCallback(
    (delayMs = 450) => {
      clearRelistenTimer();
      if (!mountedRef.current || !handsFreeActiveRef.current) return;
      relistenTimerRef.current = window.setTimeout(() => {
        if (!mountedRef.current || !handsFreeActiveRef.current) return;
        startListeningRef.current();
      }, delayMs);
    },
    [clearRelistenTimer]
  );

  const captureAndAnalyze = useCallback(
    async (rawQuestion: string, modeHint?: AnalysisModeHint) => {
      const question =
        rawQuestion.trim() || "Jelaskan kondisi dan objek di depan saya.";
      const resolvedHint = modeHint || inferModeHintFromSpeech(question);
      setTranscript(question);
      setErrorMessage(null);
      setStage("capturing");
      setStatusAnnouncement("Mengambil foto dari kamera belakang.");

      let imageDataUrl: string | undefined;
      let thumbnailDataUrl: string | undefined;
      let cameraWarning: string | null = null;
      let darkWarning = "";

      try {
        feedbackCaptureShutter(prefs.soundEffects, prefs.haptics);
        if (videoRef.current) {
          setCameraActive(true);
          const frame = await captureRearCameraFrame(videoRef.current, streamRef.current);
          imageDataUrl = frame.imageDataUrl;
          thumbnailDataUrl = frame.thumbnailDataUrl;
          if (frame.torchAutoEnabled) {
            darkWarning = "Tadi agak gelap, jadi lampu kamera aku nyalain otomatis ya. ";
          } else if (frame.isDark) {
            darkWarning = "Sekitarnya agak gelap nih, kalau masih kurang jelas boleh nyalain senter HP ya. ";
          }
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Kamera tidak dapat diakses saat ini.";
        if (systemStatus?.geminiConfigured) {
          releaseCamera();
          await announceError(msg);
          handsFreeActiveRef.current = false;
          setHandsFreeActive(false);
          return;
        }
        cameraWarning = msg;
      } finally {
        releaseCamera();
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await announceError(
          "Koneksi internet terputus. Periksa jaringan kamu lalu ketuk kartu utama lagi ya."
        );
        handsFreeActiveRef.current = false;
        setHandsFreeActive(false);
        return;
      }

      setStage("analyzing");
      setStatusAnnouncement("Lagi ngelihat sekitar dan nyiapin jawaban buat kamu.");

      try {
        const response = await analyzeScene({
          question,
          image: imageDataUrl,
          imagePreview: thumbnailDataUrl || undefined,
          conversationHistory: conversationRef.current.slice(-6),
          modeHint: resolvedHint,
        });

        setConversation((prev) =>
          [
            ...prev,
            { role: "user" as const, text: response.record.question || question },
            { role: "assistant" as const, text: response.record.ringkasan_suara },
          ].slice(-8)
        );
        setLatestResult(response.record);
        feedbackSuccess(prefs.soundEffects, prefs.haptics);
        setStage("speaking");
        const spokenAnswer = `${darkWarning}${response.record.ringkasan_suara}`;
        setStatusAnnouncement(`Membacakan hasil: ${spokenAnswer}`);

        if (cameraWarning) {
          setErrorMessage(
            `${cameraWarning} Namun mode simulasi tetap berhasil dijalankan.`
          );
        }

        await speak(spokenAnswer, { interrupt: true });
        if (!mountedRef.current) return;

        // Hands-free loop: automatically open the microphone again after speaking!
        if (handsFreeActiveRef.current) {
          scheduleRelisten(500);
        } else {
          setStage("idle");
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : "Maaf, ada kendala saat menganalisis foto.";
        await announceError(msg);
        if (handsFreeActiveRef.current) {
          scheduleRelisten(1400);
        }
      }
    },
    [
      announceError,
      prefs.haptics,
      prefs.soundEffects,
      releaseCamera,
      scheduleRelisten,
      speak,
      systemStatus?.geminiConfigured,
    ]
  );

  const handleVoiceCommandOrAnalyze = useCallback(
    async (spokenText: string) => {
      const clean = spokenText.trim().toLowerCase();

      // 1. Voice stop command
      if (
        /^(stop|berhenti|sudah|cukup|diam|matikan|selesai|tidur|istirahat)\b/.test(clean) ||
        /\b(matikan suara|berhenti dulu|cukup dulu|stop dulu)\b/.test(clean)
      ) {
        await stopHandsFreeLoop(
          "Oke, mode bebas tangan aku jeda dulu ya. Ketuk kartu utama kapan aja kalau butuh aku lagi."
        );
        return;
      }

      // 2. Repeat last answer without re-taking photo
      if (/^(ulangi|ulang|bacain lagi|apa tadi|gak dengar|kurang jelas)\b/.test(clean)) {
        const lastAi = [...conversationRef.current]
          .reverse()
          .find((t) => t.role === "assistant");
        const repeatText = lastAi
          ? lastAi.text
          : "Belum ada jawaban sebelumnya nih. Coba tanya sesuatu dulu ya.";
        setStage("speaking");
        await speak(repeatText, { interrupt: true });
        if (handsFreeActiveRef.current) scheduleRelisten(450);
        else setStage("idle");
        return;
      }

      // 3. Reset conversation memory by voice
      if (/^(mulai baru|obrolan baru|lupakan tadi|reset obrolan)\b/.test(clean)) {
        setConversation([]);
        setTranscript("");
        setStage("speaking");
        await speak("Siap, kita mulai obrolan baru ya. Mau tanya apa sekarang?", {
          interrupt: true,
        });
        if (handsFreeActiveRef.current) scheduleRelisten(450);
        else setStage("idle");
        return;
      }

      // 4. Normal visual question (auto-detects rupiah/medicine/color/people/text/obstacle!)
      await captureAndAnalyze(spokenText, inferModeHintFromSpeech(spokenText));
    },
    [captureAndAnalyze, scheduleRelisten, speak, stopHandsFreeLoop]
  );

  const startListeningTurn = useCallback(() => {
    if (!mountedRef.current) return;
    if (!isSpeechRecognitionSupported()) {
      setManualOpen(true);
      handsFreeActiveRef.current = false;
      setHandsFreeActive(false);
      announceError(
        "Browser ini belum mendukung suara ke teks. Kamu bisa pakai tombol cepat atau ketik pertanyaan di bawah."
      );
      return;
    }

    setErrorMessage(null);
    setTranscript("");

    if (videoRef.current && !streamRef.current) {
      startRearCamera(videoRef.current)
        .then((stream) => {
          streamRef.current = stream;
          setCameraActive(true);
        })
        .catch(() => undefined);
    }

    feedbackStartListening(prefs.soundEffects, prefs.haptics);
    setStage("listening");
    setStatusAnnouncement(
      handsFreeActiveRef.current
        ? "Mode bebas tangan aktif. Silakan langsung bicara."
        : "Mendengarkan pertanyaan kamu dalam Bahasa Indonesia."
    );

    sessionRef.current = startIndonesianListening({
      silenceMs: 1500,
      onInterim: (text) => {
        setTranscript(text);
      },
      onFinal: (finalText) => {
        sessionRef.current = null;
        if (!finalText) {
          if (handsFreeActiveRef.current) {
            scheduleRelisten(600);
          } else {
            releaseCamera();
            announceError(
              "Suara belum kedengaran nih. Ketuk kartu utama lalu bicara lebih dekat ke mikrofon ya."
            );
          }
          return;
        }
        handleVoiceCommandOrAnalyze(finalText);
      },
      onError: (code, message) => {
        sessionRef.current = null;
        // In hands-free mode, quietly keep listening on silence timeouts!
        if (handsFreeActiveRef.current && code === "no-speech") {
          scheduleRelisten(700);
          return;
        }
        releaseCamera();
        handsFreeActiveRef.current = false;
        setHandsFreeActive(false);
        announceError(message);
      },
    });
  }, [
    announceError,
    handleVoiceCommandOrAnalyze,
    prefs.haptics,
    prefs.soundEffects,
    releaseCamera,
    scheduleRelisten,
  ]);

  useEffect(() => {
    startListeningRef.current = startListeningTurn;
  }, [startListeningTurn]);

  const handleHeroTap = async () => {
    if (stage === "listening" && sessionRef.current) {
      // If user re-taps while hands-free is on and hasn't spoken, pause hands-free cleanly
      if (handsFreeActiveRef.current && !transcript.trim()) {
        await stopHandsFreeLoop("Oke, mode bebas tangan dijeda.");
        return;
      }
      sessionRef.current.stop();
      sessionRef.current = null;
      return;
    }

    if (stage === "speaking") {
      if (handsFreeActiveRef.current) {
        stop();
        scheduleRelisten(250);
      } else {
        stop();
        setStage("idle");
      }
      return;
    }

    if (stage === "capturing" || stage === "analyzing") {
      return;
    }

    stop();
    if (prefs.handsFree) {
      handsFreeActiveRef.current = true;
      setHandsFreeActive(true);
    }
    startListeningTurn();
  };

  const handleQuickPrompt = async (question: string, modeHint: AnalysisModeHint) => {
    if (stage === "capturing" || stage === "analyzing") return;
    if (stage === "listening" && sessionRef.current) {
      sessionRef.current.abort();
      sessionRef.current = null;
    }
    stop();
    await captureAndAnalyze(question, modeHint);
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (stage === "capturing" || stage === "analyzing") return;
    await captureAndAnalyze(manualQuestion);
    setManualQuestion("");
  };

  const handleDeleteContact = async (contact: ContactRecord) => {
    try {
      await removeContact(contact.id);
      setContacts((prev) => prev.filter((item) => item.id !== contact.id));
      speak(`Kontak ${contact.name} dihapus.`);
    } catch {
      announceError("Gagal menghapus kontak darurat.");
    }
  };

  const stageLabel: Record<AssistantStage, string> = {
    idle: "Ketuk & Tanya AI",
    listening: "Mendengarkan...",
    capturing: "Mengambil Foto...",
    analyzing: "Menganalisis...",
    speaking: "Sedang Bicara",
    error: "Coba Tanya Lagi",
  };

  const stageSubtitle: Record<AssistantStage, string> = {
    idle: prefs.handsFree
      ? "Ketuk sekali untuk mulai, habis itu tinggal ngomong terus"
      : conversation.length > 0
      ? "Obrolan tadi masih diingat, silakan lanjut tanya"
      : "Ketuk di mana saja pada kartu ini untuk bicara",
    listening: handsFreeActive
      ? "Bebas tangan aktif, bilang 'berhenti' kalau mau jeda"
      : "Silakan bicara, berhenti otomatis setelah jeda",
    capturing: "Kamera belakang memotret satu frame",
    analyzing: "Lagi ngelihat sekitar dan nyiapin jawaban",
    speaking: handsFreeActive
      ? "Selesai bicara nanti otomatis dengar lagi"
      : "Ketuk kartu ini untuk menghentikan suara",
    error: "Ketuk kartu ini untuk mencoba lagi",
  };

  const busy = stage === "capturing" || stage === "analyzing";

  return (
    <div className="min-h-dvh bg-[#FFFFFF] pb-36">
      <a
        href="#hero-action"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#1A1A1A] focus:px-5 focus:py-3 focus:text-sm focus:font-extrabold focus:text-white"
      >
        Langsung ke tombol tanya utama
      </a>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {statusAnnouncement}
      </div>

      {/* Header */}
      <header className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            aria-hidden="true"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-sm font-extrabold text-white tracking-wide"
          >
            TN
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#52525B] truncate">{greetingText}</p>
            <p className="text-xs font-extrabold text-[#614FE0]">
              {systemStatus?.mode === "online"
                ? "Online • Siap Membantu"
                : "Mode Simulasi Siap Uji"}
            </p>
          </div>
        </div>

        <Link
          href="/pengaturan"
          aria-label="Buka pengaturan suara dan aksesibilitas"
          className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-95 transition"
        >
          <BellIcon className="w-6 h-6" />
        </Link>
      </header>

      <main className="px-5 space-y-6">
        {/* Main Headline */}
        <section className="pt-1">
          <h1 className="text-[32px] leading-[1.12] font-extrabold tracking-tight text-[#1A1A1A]">
            Siap Membantu Melihat
          </h1>
        </section>

        {/* Primary Giant Hero Stacked Card (placed high for immediate blind thumb access) */}
        <section aria-label="Tombol Utama Tanya dengan Suara" className="relative pt-1 space-y-3">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-extrabold text-[#1A1A1A]">
              {handsFreeActive
                ? "Bebas tangan sedang aktif"
                : prefs.handsFree
                ? "Ketuk 1x, lalu ngobrol tanpa tekan tombol lagi"
                : "Mode tekan per pertanyaan"}
            </span>
            <button
              type="button"
              onClick={() => {
                if (handsFreeActive) {
                  stopHandsFreeLoop("Mode bebas tangan dimatikan.");
                  updatePrefs({ handsFree: false });
                } else {
                  const next = !prefs.handsFree;
                  updatePrefs({ handsFree: next });
                  speak(
                    next
                      ? "Mode bebas tangan diaktifkan. Ketuk kartu utama sekali untuk mulai ngobrol terus."
                      : "Mode bebas tangan dimatikan."
                  );
                }
              }}
              aria-pressed={prefs.handsFree}
              className={`min-h-[38px] shrink-0 rounded-full px-3.5 text-xs font-extrabold transition ${
                prefs.handsFree
                  ? "bg-[#1A1A1A] text-white"
                  : "bg-[#F8F9FA] text-[#1A1A1A] a11y-card-edge"
              }`}
            >
              {prefs.handsFree ? "Otomatis: ON" : "Otomatis: OFF"}
            </button>
          </div>
          <div>
          <div
            aria-hidden="true"
            className="mx-6 h-4 rounded-t-[24px] bg-[#68C5FF] -mb-2"
          />
          <div
            aria-hidden="true"
            className="mx-3 h-4 rounded-t-[26px] bg-[#FFC857] -mb-2"
          />

          <button
            id="hero-action"
            type="button"
            onClick={handleHeroTap}
            disabled={busy}
            aria-label={`${stageLabel[stage]}. ${stageSubtitle[stage]}.`}
            aria-pressed={stage === "listening" || stage === "speaking"}
            className="group relative flex w-full min-h-[304px] flex-col justify-between overflow-hidden rounded-[32px] bg-[#8B7BFF] border-2 border-[#1A1A1A]/15 p-6 text-left shadow-[0_18px_36px_rgba(97,79,224,0.28)] active:scale-[0.985] transition disabled:opacity-95"
          >
            {/* Top row */}
            <div className="flex items-center justify-between gap-3 w-full">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-2 text-xs font-extrabold text-white">
                <span
                  aria-hidden="true"
                  className={`h-2.5 w-2.5 rounded-full ${
                    stage === "listening"
                      ? "bg-[#FFC857]"
                      : busy
                      ? "bg-[#68C5FF]"
                      : stage === "speaking"
                      ? "bg-[#F071F5]"
                      : stage === "error"
                      ? "bg-[#FF6B6B]"
                      : "bg-[#68C5FF]"
                  }`}
                />
                {stage === "idle"
                  ? "Siap Mendengar"
                  : stage === "listening"
                  ? "Merekam Suara"
                  : stage === "capturing"
                  ? "Memotret"
                  : stage === "analyzing"
                  ? "Memproses AI"
                  : stage === "speaking"
                  ? "Sedang Bicara"
                  : "Perlu Diulang"}
              </span>

              <span
                aria-hidden="true"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[#1A1A1A]/18 text-[#1A1A1A]"
              >
                <CameraIcon className="w-6 h-6" />
              </span>
            </div>

            {/* Center headline + wave bars */}
            <div className="my-5 space-y-2.5">
              <p className="text-[32px] leading-[1.08] font-extrabold tracking-tight text-white">
                {stageLabel[stage]}
              </p>
              <p className="text-[19px] leading-[1.32] font-bold text-white">
                {stageSubtitle[stage]}
              </p>

              <div aria-hidden="true" className="flex items-center gap-2 pt-2 h-9">
                {[14, 24, 34, 22, 16].map((h, idx) => (
                  <span
                    key={idx}
                    style={{ height: `${h}px` }}
                    className={`voice-bar w-2 rounded-full bg-[#1A1A1A] ${
                      stage === "listening" || stage === "speaking"
                        ? "voice-bar-active"
                        : "opacity-85"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Bottom row */}
            <div className="flex items-end justify-between gap-4 w-full">
              <div className="min-w-0 flex-1">
                {transcript ? (
                  <p className="rounded-[18px] bg-[#1A1A1A] px-4 py-2.5 text-sm font-bold text-white line-clamp-2">
                    &ldquo;{transcript}&rdquo;
                  </p>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-[#1A1A1A]">
                    {conversation.length > 0
                      ? 'Lanjut: "Yang di kiri pegang apa?"'
                      : 'Contoh: "Ada orang di depan?"'}
                  </span>
                )}
              </div>

              <span
                aria-hidden="true"
                className="flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-full bg-white text-[#1A1A1A] shadow-[0_8px_22px_rgba(26,26,26,0.22)] group-hover:scale-105 transition"
              >
                {stage === "speaking" ? (
                  <SpeakerIcon className="w-8 h-8" />
                ) : stage === "capturing" ? (
                  <CameraIcon className="w-8 h-8" />
                ) : (
                  <MicIcon className="w-8 h-8" />
                )}
              </span>
            </div>
          </button>
          </div>
        </section>

        {/* Compact Camera Preview (only visible while capturing) */}
        <div
          className={`overflow-hidden rounded-[26px] bg-[#1A1A1A] border-2 border-[#1A1A1A] ${
            cameraActive ? "block" : "sr-only"
          }`}
        >
          <div className="relative aspect-video w-full">
            <video
              ref={videoRef}
              playsInline
              muted
              autoPlay
              aria-label="Pratinjau kamera belakang saat mengambil gambar"
              className="h-full w-full object-cover"
            />
            <span className="absolute bottom-3 left-3 rounded-full bg-[#1A1A1A]/90 px-3.5 py-1.5 text-xs font-extrabold text-white">
              Kamera belakang aktif
            </span>
          </div>
        </div>

        {/* Spoken & Visual Error Alert */}
        {errorMessage ? (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-[26px] bg-[#FFC857] border-2 border-[#1A1A1A] p-4 text-[#1A1A1A]"
          >
            <div className="min-w-0">
              <p className="text-base font-extrabold">Perhatian</p>
              <p className="text-sm font-bold leading-snug mt-0.5">{errorMessage}</p>
            </div>
            <button
              type="button"
              onClick={() => speak(errorMessage)}
              aria-label="Bacakan ulang pesan peringatan"
              className="flex h-13 w-13 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-white"
            >
              <SpeakerIcon className="w-6 h-6" />
            </button>
          </div>
        ) : null}

        {/* 1-Tap Quick Prompts for Effortless Blind / Noisy-Area Use */}
        <section aria-labelledby="quick-prompts-heading" className="space-y-3">
          <h2 id="quick-prompts-heading" className="text-base font-extrabold text-[#1A1A1A]">
            Tombol Cepat Sekali Ketuk
          </h2>
          <div className="grid grid-cols-3 gap-3">
            {QUICK_PROMPTS.map((item) => (
              <button
                key={item.id}
                type="button"
                disabled={busy}
                onClick={() => handleQuickPrompt(item.question, item.modeHint)}
                aria-label={`${item.label}. ${item.sublabel}. Ketuk untuk langsung foto dan jawab.`}
                className={`flex min-h-[104px] flex-col items-start justify-between rounded-[24px] ${item.bg} a11y-card-edge p-3.5 text-left text-[#1A1A1A] active:scale-95 transition disabled:opacity-60`}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1A1A1A] text-white">
                  <ShortcutGlyph kind={item.icon} />
                </span>
                <span className="pt-2">
                  <span className="block text-sm font-extrabold leading-tight">
                    {item.label}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Mode Jalan Terus + Lampu Senter Otomatis */}
        <WalkModeCard />

        {/* Active Connected Conversation Strip */}
        {conversation.length > 0 ? (
          <section
            aria-labelledby="chat-memory-heading"
            className="rounded-[28px] bg-[#F8F9FA] p-5 a11y-card-edge space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="chat-memory-heading"
                className="text-base font-extrabold text-[#1A1A1A]"
              >
                Obrolan Nyambung
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const lastAi = [...conversation]
                      .reverse()
                      .find((t) => t.role === "assistant");
                    if (lastAi) speak(lastAi.text);
                  }}
                  aria-label="Putar ulang jawaban terakhir"
                  className="flex h-11 w-11 items-center justify-center rounded-full bg-[#1A1A1A] text-white"
                >
                  <SpeakerIcon className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConversation([]);
                    setTranscript("");
                    speak("Oke, kita mulai obrolan baru ya.");
                  }}
                  className="min-h-[44px] rounded-full bg-white border-2 border-[#1A1A1A]/15 px-3.5 text-xs font-extrabold text-[#1A1A1A] hover:bg-[#EBE8FF] transition"
                >
                  Mulai Baru
                </button>
              </div>
            </div>

            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-0.5">
              {conversation.slice(-4).map((turn, idx) => (
                <div
                  key={`${turn.role}-${idx}`}
                  className={
                    turn.role === "user"
                      ? "ml-6 rounded-[20px] bg-[#1A1A1A] px-4 py-3 text-sm font-bold text-white"
                      : "mr-4 rounded-[20px] bg-[#EBE8FF] border border-[#614FE0]/25 px-4 py-3 text-sm font-bold text-[#1A1A1A]"
                  }
                >
                  <span className="block text-[11px] font-extrabold opacity-80 mb-0.5">
                    {turn.role === "user" ? "Kamu" : "TemanNetra"}
                  </span>
                  {turn.text}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Manual & Greeting Controls */}
        <section className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setManualOpen((v) => !v)}
              aria-expanded={manualOpen}
              className="min-h-[54px] rounded-[20px] bg-[#F8F9FA] px-4 text-sm font-extrabold text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-[0.98] transition"
            >
              {manualOpen ? "Tutup Ketik" : "Ketik Manual"}
            </button>

            <button
              type="button"
              onClick={() => speak(GREETING_SPEECH)}
              aria-label="Ulangi sapaan suara TemanNetra"
              className="min-h-[54px] inline-flex items-center justify-center gap-2 rounded-[20px] bg-[#F8F9FA] px-4 text-sm font-extrabold text-[#1A1A1A] a11y-card-edge hover:bg-[#EBE8FF] active:scale-[0.98] transition"
            >
              <SpeakerIcon className="w-5 h-5" />
              <span>Uji Sapaan</span>
            </button>
          </div>

          {!sttSupported && !manualOpen ? (
            <p className="text-xs font-bold text-[#52525B] px-1">
              Browser ini tidak mendukung suara ke teks. Pakai Tombol Cepat di atas atau Ketik Manual.
            </p>
          ) : null}

          {manualOpen ? (
            <form
              onSubmit={handleManualSubmit}
              className="rounded-[26px] bg-[#F8F9FA] p-4 a11y-card-edge space-y-3"
            >
              <label
                htmlFor="manual-question"
                className="block text-sm font-extrabold text-[#1A1A1A]"
              >
                Tulis pertanyaan untuk kamera
              </label>
              <input
                id="manual-question"
                type="text"
                value={manualQuestion}
                onChange={(e) => setManualQuestion(e.target.value)}
                placeholder="Ada berapa orang di depan saya?"
                className="w-full min-h-[54px] rounded-[18px] border-2 border-[#1A1A1A]/20 bg-white px-4 text-base font-semibold text-[#1A1A1A] placeholder:text-[#52525B] focus:border-[#614FE0] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[54px] rounded-full bg-[#1A1A1A] px-5 text-base font-extrabold text-white hover:bg-[#333333] disabled:opacity-60 transition"
              >
                {busy ? "Sedang Memproses..." : "Ambil Foto & Jawab"}
              </button>
            </form>
          ) : null}
        </section>

        {/* Horizontal Family / Emergency Contacts Row */}
        <section aria-labelledby="contacts-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="contacts-heading" className="text-base font-extrabold text-[#1A1A1A]">
              Kontak Darurat & Keluarga
            </h2>
            {contacts.length > 0 ? (
              <button
                type="button"
                onClick={() => setManagingContacts((v) => !v)}
                aria-pressed={managingContacts}
                className="min-h-[44px] rounded-full px-3.5 text-xs font-extrabold text-[#614FE0] hover:bg-[#EBE8FF] transition"
              >
                {managingContacts ? "Selesai" : "Kelola"}
              </button>
            ) : null}
          </div>

          <div className="flex items-start gap-3.5 overflow-x-auto no-scrollbar pb-1">
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setContactModalOpen(true)}
                aria-label="Tambah kontak darurat atau keluarga"
                className="flex h-15 w-15 items-center justify-center rounded-full bg-[#614FE0] text-white hover:bg-[#5240CC] active:scale-95 transition"
              >
                <PlusIcon className="w-7 h-7" />
              </button>
              <span className="text-xs font-extrabold text-[#1A1A1A]">Tambah</span>
            </div>

            {contactsLoading ? (
              <div className="flex items-center gap-3 pt-1">
                <div className="h-15 w-15 rounded-full bg-[#F8F9FA] a11y-card-edge" />
                <div className="h-15 w-15 rounded-full bg-[#F8F9FA] a11y-card-edge" />
              </div>
            ) : contactsError ? (
              <p className="text-sm font-bold text-[#7F1D1D] self-center px-2">
                {contactsError}
              </p>
            ) : contacts.length === 0 ? (
              <button
                type="button"
                onClick={() => setContactModalOpen(true)}
                className="self-center min-h-[60px] rounded-[22px] border-2 border-dashed border-[#1A1A1A]/25 bg-[#F8F9FA] px-4 py-3 text-left text-sm font-bold text-[#1A1A1A] hover:border-[#614FE0] transition"
              >
                Ketuk tombol + untuk simpan nomor keluarga.
              </button>
            ) : (
              contacts.map((contact) => (
                <div
                  key={contact.id}
                  className="relative flex flex-col items-center gap-1.5 shrink-0 w-18"
                >
                  <a
                    href={`tel:${contact.phone.replace(/[^+0-9]/g, "")}`}
                    onClick={() => speak(`Menghubungi ${contact.name}`)}
                    aria-label={`Telepon ${contact.name}, ${contact.relation}, nomor ${contact.phone}`}
                    className={`flex h-15 w-15 items-center justify-center rounded-full text-base font-extrabold a11y-card-edge active:scale-95 transition ${CONTACT_BG[contact.color]}`}
                  >
                    {contact.initials}
                  </a>
                  <span className="max-w-full truncate text-xs font-extrabold text-[#1A1A1A]">
                    {contact.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDeleteContact(contact)}
                    aria-label={`Hapus kontak ${contact.name}`}
                    className={
                      managingContacts
                        ? "absolute -top-1.5 -right-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-[#1A1A1A] text-sm font-extrabold text-white shadow"
                        : "sr-only focus:not-sr-only focus:absolute focus:-top-2 focus:-right-2 focus:h-8 focus:w-8 focus:rounded-full focus:bg-[#1A1A1A] focus:text-white focus:text-sm"
                    }
                  >
                    ×
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Darurat SOS + Kirim Lokasi GPS ke WhatsApp Keluarga */}
        <SosButtonCard contacts={contacts} />

        {/* Latest Detection Preview Card */}
        <section aria-labelledby="latest-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 id="latest-heading" className="text-base font-extrabold text-[#1A1A1A]">
              Hasil Terakhir
            </h2>
            <Link
              href="/riwayat"
              className="min-h-[44px] inline-flex items-center rounded-full px-3 text-sm font-extrabold text-[#614FE0] hover:bg-[#EBE8FF] transition"
            >
              Lihat Riwayat
            </Link>
          </div>

          {latestResult ? (
            <Link
              href={`/hasil/${encodeURIComponent(latestResult.id)}?autoplay=1`}
              aria-label={`Buka hasil terakhir: ${latestResult.judul_hasil}. ${latestResult.ringkasan_suara}`}
              className="block rounded-[28px] bg-[#68C5FF] a11y-card-edge p-5 text-[#1A1A1A] hover:brightness-[0.98] active:scale-[0.99] transition"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="inline-flex items-center rounded-full bg-[#1A1A1A] px-3 py-1 text-xs font-extrabold text-white">
                  {latestResult.timeLabel} •{" "}
                  {latestResult.mode === "online" ? "Online" : "Simulasi"}
                </span>
                <span className="text-xs font-extrabold uppercase tracking-wide text-[#1A1A1A]">
                  {latestResult.kategori}
                </span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xl font-extrabold leading-tight">
                    {latestResult.judul_hasil}
                  </p>
                  <p className="mt-1.5 text-sm font-bold leading-snug text-[#1A1A1A]/90 line-clamp-2">
                    {latestResult.ringkasan_suara}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-white"
                >
                  <ArrowRightIcon className="w-5 h-5" />
                </span>
              </div>
            </Link>
          ) : (
            <div className="rounded-[28px] bg-[#F8F9FA] p-5 a11y-card-edge">
              <p className="text-base font-extrabold text-[#1A1A1A]">
                Belum ada deteksi tersimpan
              </p>
              <p className="mt-1 text-sm font-semibold text-[#52525B]">
                Ketuk kartu utama di atas untuk mengambil foto dan mendengar penjelasan AI.
              </p>
            </div>
          )}
        </section>
      </main>

      <BottomNav />

      <ContactModal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        createFn={createContact}
        onCreated={(created) => {
          setContacts((prev) => [...prev, created]);
          speak(`Kontak ${created.name} berhasil disimpan.`);
        }}
      />
    </div>
  );
}
