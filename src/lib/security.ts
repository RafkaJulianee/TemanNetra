import { NextRequest, NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, Bucket>();
const MAX_BUCKETS = 2000;

export const ALLOWED_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const ALLOWED_AUDIO_MIME = new Set([
  "audio/m4a",
  "audio/mp4",
  "audio/x-m4a",
  "audio/webm",
  "audio/ogg",
  "audio/mpeg",
  "audio/wav",
]);

export const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;
export const SAFE_PHONE_PATTERN = /^[+0-9()\-\s]{6,22}$/;
const SAFE_PREVIEW_PATTERN = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/;

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim().slice(0, 64);
  }
  return req.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}

export function checkRateLimit(
  req: NextRequest,
  bucketName: string,
  maxRequests: number,
  windowMs = 60_000
): NextResponse | null {
  const now = Date.now();
  const key = `${bucketName}:${getClientIp(req)}`;

  if (rateBuckets.size > MAX_BUCKETS) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }

  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return null;
  }

  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return NextResponse.json(
      { error: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi ya." },
      {
        status: 429,
        headers: { "Retry-After": String(retryAfterSec) },
      }
    );
  }

  existing.count += 1;
  return null;
}

export function verifySameOrigin(req: NextRequest): NextResponse | null {
  const origin = req.headers.get("origin");
  if (!origin) return null; // Allow native mobile / non-browser clients

  try {
    const originHost = new URL(origin).host.toLowerCase();
    const requestHost = (
      req.headers.get("x-forwarded-host") ||
      req.headers.get("host") ||
      ""
    )
      .split(",")[0]
      .trim()
      .toLowerCase();

    if (!requestHost || originHost === requestHost) {
      return null;
    }

    return NextResponse.json(
      { error: "Permintaan ditolak karena sumber tidak valid." },
      { status: 403 }
    );
  } catch {
    return NextResponse.json(
      { error: "Header origin tidak valid." },
      { status: 403 }
    );
  }
}

export function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  // Remove ASCII control characters except newline/tab
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

export function sanitizeImagePreview(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (trimmed.length > 70_000) return undefined;
  if (!SAFE_PREVIEW_PATTERN.test(trimmed)) return undefined;
  return trimmed;
}

export function isValidId(id: string): boolean {
  return SAFE_ID_PATTERN.test(id);
}

export function isValidPhone(phone: string): boolean {
  return SAFE_PHONE_PATTERN.test(phone.trim());
}
