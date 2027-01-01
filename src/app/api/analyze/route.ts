import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { analyzeImageWithGemini } from "@/lib/gemini";
import { addHistory } from "@/lib/storage";
import {
  ALLOWED_AUDIO_MIME,
  ALLOWED_IMAGE_MIME,
  checkRateLimit,
  sanitizeImagePreview,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";
import {
  AnalysisModeHint,
  ConversationTurn,
  formatDateKey,
  formatTimeHHMM,
  getIndonesianDayKey,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const MAX_IMAGE_BASE64_LEN = 4_500_000; // ~3.3 MB JPEG/PNG/WebP
const MAX_AUDIO_BASE64_LEN = 3_200_000; // ~2.4 MB audio clip
const ALLOWED_HINTS = new Set<AnalysisModeHint>([
  "general",
  "people",
  "text",
  "obstacle",
  "rupiah",
  "medicine",
  "color_find",
  "walk_guard",
]);

function extractBase64(dataUrlOrBase64: string, fallbackMime: string): {
  base64: string;
  mimeType: string;
} {
  const trimmed = dataUrlOrBase64.trim();
  const dataUrlMatch = /^data:([^;,]+);base64,(.+)$/s.exec(trimmed);
  if (dataUrlMatch) {
    return {
      mimeType: (dataUrlMatch[1] || fallbackMime).toLowerCase().trim(),
      base64: dataUrlMatch[2].replace(/\s+/g, ""),
    };
  }
  return {
    mimeType: fallbackMime,
    base64: trimmed.replace(/\s+/g, ""),
  };
}

function sanitizeConversation(raw: unknown): ConversationTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is { role?: unknown; text?: unknown } =>
        Boolean(item) && typeof item === "object"
    )
    .map((item) => ({
      role: item.role === "assistant" ? ("assistant" as const) : ("user" as const),
      text: sanitizeText(item.text, 500),
    }))
    .filter((item) => item.text.length > 0)
    .slice(-8);
}

export async function POST(req: NextRequest) {
  const originBlock = verifySameOrigin(req);
  if (originBlock) return originBlock;

  const rateBlock = checkRateLimit(req, "analyze", 20, 60_000);
  if (rateBlock) return rateBlock;

  try {
    const contentType = req.headers.get("content-type") || "";
    let question = "";
    let base64Data = "";
    let mimeType = "image/jpeg";
    let audioBase64 = "";
    let audioMimeType = "audio/m4a";
    let imagePreview: string | undefined;
    let conversationHistory: ConversationTurn[] = [];
    let modeHint: AnalysisModeHint = "general";
    let saveHistory = true;

    if (contentType.includes("multipart/form-data")) {
      const formData = (await req.formData()) as unknown as {
        get: (key: string) => unknown;
      };
      question = sanitizeText(formData.get("question"), 500);

      const historyField = formData.get("conversationHistory");
      if (typeof historyField === "string" && historyField.trim()) {
        try {
          conversationHistory = sanitizeConversation(JSON.parse(historyField));
        } catch {
          conversationHistory = [];
        }
      }

      const modeField = formData.get("modeHint");
      if (typeof modeField === "string" && ALLOWED_HINTS.has(modeField as AnalysisModeHint)) {
        modeHint = modeField as AnalysisModeHint;
      }

      const imageField = formData.get("image");
      if (imageField instanceof File && imageField.size > 0) {
        if (imageField.size > 3_500_000) {
          return NextResponse.json(
            { error: "Ukuran foto terlalu besar. Maksimal 3,5 MB." },
            { status: 413 }
          );
        }
        const buffer = Buffer.from(await imageField.arrayBuffer());
        mimeType = (imageField.type || "image/jpeg").toLowerCase();
        base64Data = buffer.toString("base64");
      } else if (typeof imageField === "string" && imageField.trim()) {
        const extracted = extractBase64(imageField, "image/jpeg");
        base64Data = extracted.base64;
        mimeType = extracted.mimeType;
      }

      const audioField = formData.get("audio");
      if (audioField instanceof File && audioField.size > 0) {
        if (audioField.size > 2_500_000) {
          return NextResponse.json(
            { error: "Rekaman suara terlalu besar. Maksimal 2,5 MB." },
            { status: 413 }
          );
        }
        const buffer = Buffer.from(await audioField.arrayBuffer());
        audioMimeType = (audioField.type || "audio/m4a").toLowerCase();
        audioBase64 = buffer.toString("base64");
      } else if (typeof audioField === "string" && audioField.trim()) {
        const extractedAudio = extractBase64(audioField, "audio/m4a");
        audioBase64 = extractedAudio.base64;
        audioMimeType = extractedAudio.mimeType;
      }

      imagePreview = sanitizeImagePreview(formData.get("imagePreview"));
    } else {
      const body = (await req.json().catch(() => null)) as {
        question?: unknown;
        image?: unknown;
        audio?: unknown;
        audioMimeType?: unknown;
        imagePreview?: unknown;
        conversationHistory?: unknown;
        modeHint?: unknown;
        skipHistory?: unknown;
      } | null;

      if (!body || typeof body !== "object") {
        return NextResponse.json(
          { error: "Permintaan tidak valid. Kirim JSON atau FormData." },
          { status: 400 }
        );
      }

      question = sanitizeText(body.question, 500);
      conversationHistory = sanitizeConversation(body.conversationHistory);

      if (
        typeof body.modeHint === "string" &&
        ALLOWED_HINTS.has(body.modeHint as AnalysisModeHint)
      ) {
        modeHint = body.modeHint as AnalysisModeHint;
      }
      if (body.skipHistory === true) {
        saveHistory = false;
      }
      if (typeof body.image === "string" && body.image.trim()) {
        const extracted = extractBase64(body.image, "image/jpeg");
        base64Data = extracted.base64;
        mimeType = extracted.mimeType;
      }
      if (typeof body.audio === "string" && body.audio.trim()) {
        const extractedAudio = extractBase64(body.audio, "audio/m4a");
        audioBase64 = extractedAudio.base64;
        audioMimeType =
          (typeof body.audioMimeType === "string" &&
            body.audioMimeType.toLowerCase().trim()) ||
          extractedAudio.mimeType;
      }
      imagePreview = sanitizeImagePreview(body.imagePreview);
    }

    if (base64Data) {
      if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
        return NextResponse.json(
          { error: "Format gambar tidak didukung. Gunakan JPEG, PNG, atau WebP." },
          { status: 400 }
        );
      }
      if (base64Data.length > MAX_IMAGE_BASE64_LEN) {
        return NextResponse.json(
          { error: "Ukuran foto terlalu besar. Coba kompres lebih kecil." },
          { status: 413 }
        );
      }
    }

    if (audioBase64) {
      if (!ALLOWED_AUDIO_MIME.has(audioMimeType)) {
        return NextResponse.json(
          { error: "Format audio tidak didukung." },
          { status: 400 }
        );
      }
      if (audioBase64.length > MAX_AUDIO_BASE64_LEN) {
        return NextResponse.json(
          { error: "Rekaman suara terlalu panjang. Maksimal 2,5 MB." },
          { status: 413 }
        );
      }
    }

    if (!question) {
      question = audioBase64
        ? "Pertanyaan suara pengguna"
        : "Jelaskan apa yang terlihat di depan saya saat ini.";
    }

    if (!base64Data && process.env.GEMINI_API_KEY?.trim()) {
      return NextResponse.json(
        { error: "Foto kamera tidak ditemukan. Pastikan izin kamera aktif lalu coba lagi." },
        { status: 400 }
      );
    }

    const { output, mode, notice } = await analyzeImageWithGemini({
      base64Data,
      mimeType,
      question,
      audioBase64: audioBase64 || undefined,
      audioMimeType: audioBase64 ? audioMimeType : undefined,
      conversationHistory,
      modeHint,
    });

    if (!saveHistory && !output.perlu_peringatan) {
      return NextResponse.json({
        record: {
          ...output,
          id: "walk-safe",
          question,
          createdAt: new Date().toISOString(),
          timeLabel: "",
          dayKey: "",
          dateKey: "",
          mode,
          hasImage: Boolean(base64Data),
        },
        mode,
        notice,
      });
    }

    let record;
    try {
      record = await addHistory({
        ...output,
        question: output.pertanyaan_terdeteksi || question,
        mode,
        hasImage: Boolean(base64Data),
        imagePreview,
      });
    } catch {
      const now = new Date();
      record = {
        ...output,
        id: crypto.randomUUID(),
        question: output.pertanyaan_terdeteksi || question,
        createdAt: now.toISOString(),
        timeLabel: formatTimeHHMM(now),
        dayKey: getIndonesianDayKey(now),
        dateKey: formatDateKey(now),
        mode,
        hasImage: Boolean(base64Data),
        imagePreview,
      };
    }

    return NextResponse.json({ record, mode, notice });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === "AbortError";
    const safeMessage = isAbort
      ? "Analisis melebihi batas waktu. Periksa koneksi internet kamu lalu coba lagi."
      : err instanceof Error
      ? sanitizeText(err.message, 220)
      : "Terjadi kesalahan saat menganalisis gambar.";
    return NextResponse.json(
      { error: safeMessage },
      { status: isAbort ? 504 : 500 }
    );
  }
}
