import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { analyzeImageWithGemini } from "@/lib/gemini";
import { addHistory } from "@/lib/storage";
import {
  AnalysisModeHint,
  ConversationTurn,
  formatDateKey,
  formatTimeHHMM,
  getIndonesianDayKey,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

function extractBase64(dataUrlOrBase64: string): { base64: string; mimeType: string } {
  const trimmed = dataUrlOrBase64.trim();
  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/s.exec(trimmed);
  if (dataUrlMatch) {
    return {
      mimeType: dataUrlMatch[1] || "image/jpeg",
      base64: dataUrlMatch[2].replace(/\s+/g, ""),
    };
  }
  return {
    mimeType: "image/jpeg",
    base64: trimmed.replace(/\s+/g, ""),
  };
}

export async function POST(req: NextRequest) {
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

    const ALLOWED_HINTS: AnalysisModeHint[] = [
      "general",
      "people",
      "text",
      "obstacle",
      "rupiah",
      "medicine",
      "color_find",
      "walk_guard",
    ];

    if (contentType.includes("multipart/form-data")) {
      const formData = (await req.formData()) as unknown as {
        get: (key: string) => unknown;
      };
      const qField = formData.get("question");
      question = typeof qField === "string" ? qField.trim() : "";

      const historyField = formData.get("conversationHistory");
      if (typeof historyField === "string" && historyField.trim()) {
        try {
          const parsed = JSON.parse(historyField);
          if (Array.isArray(parsed)) conversationHistory = parsed;
        } catch {
          // Ignore malformed history
        }
      }

      const imageField = formData.get("image");
      if (imageField instanceof File && imageField.size > 0) {
        if (imageField.size > 8 * 1024 * 1024) {
          return NextResponse.json(
            { error: "Ukuran foto terlalu besar. Maksimal 8 MB." },
            { status: 413 }
          );
        }
        const buffer = Buffer.from(await imageField.arrayBuffer());
        mimeType = imageField.type || "image/jpeg";
        base64Data = buffer.toString("base64");
      } else if (typeof imageField === "string" && imageField.trim()) {
        const extracted = extractBase64(imageField);
        base64Data = extracted.base64;
        mimeType = extracted.mimeType;
      }

      const audioField = formData.get("audio");
      if (audioField instanceof File && audioField.size > 0) {
        const buffer = Buffer.from(await audioField.arrayBuffer());
        audioMimeType = audioField.type || "audio/m4a";
        audioBase64 = buffer.toString("base64");
      } else if (typeof audioField === "string" && audioField.trim()) {
        const extractedAudio = extractBase64(audioField);
        audioBase64 = extractedAudio.base64;
        audioMimeType = extractedAudio.mimeType || "audio/m4a";
      }

      const previewField = formData.get("imagePreview");
      if (typeof previewField === "string" && previewField.startsWith("data:image/")) {
        imagePreview = previewField.slice(0, 120_000);
      }
    } else {
      const body = (await req.json().catch(() => null)) as {
        question?: string;
        image?: string;
        audio?: string;
        audioMimeType?: string;
        imagePreview?: string;
        conversationHistory?: ConversationTurn[];
        modeHint?: string;
        skipHistory?: boolean;
      } | null;

      if (!body) {
        return NextResponse.json(
          { error: "Permintaan tidak valid. Kirim JSON atau FormData." },
          { status: 400 }
        );
      }

      question = typeof body.question === "string" ? body.question.trim() : "";
      if (Array.isArray(body.conversationHistory)) {
        conversationHistory = body.conversationHistory;
      }
      if (
        typeof body.modeHint === "string" &&
        ALLOWED_HINTS.includes(body.modeHint as AnalysisModeHint)
      ) {
        modeHint = body.modeHint as AnalysisModeHint;
      }
      if (body.skipHistory === true) {
        saveHistory = false;
      }
      if (typeof body.image === "string" && body.image.trim()) {
        const extracted = extractBase64(body.image);
        base64Data = extracted.base64;
        mimeType = extracted.mimeType;
      }
      if (typeof body.audio === "string" && body.audio.trim()) {
        const extractedAudio = extractBase64(body.audio);
        audioBase64 = extractedAudio.base64;
        audioMimeType =
          (typeof body.audioMimeType === "string" && body.audioMimeType.trim()) ||
          extractedAudio.mimeType ||
          "audio/m4a";
      }
      if (typeof body.imagePreview === "string" && body.imagePreview.startsWith("data:image/")) {
        imagePreview = body.imagePreview.slice(0, 120_000);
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
    const message =
      err instanceof Error
        ? err.message
        : "Terjadi kesalahan saat menganalisis gambar.";
    const isAbort = err instanceof Error && err.name === "AbortError";
    return NextResponse.json(
      {
        error: isAbort
          ? "Analisis melebihi batas waktu. Periksa koneksi internet Anda lalu coba lagi."
          : message,
      },
      { status: isAbort ? 504 : 500 }
    );
  }
}
