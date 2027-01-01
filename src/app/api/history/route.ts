import { NextRequest, NextResponse } from "next/server";
import { clearHistory, listHistory } from "@/lib/storage";
import { checkRateLimit, sanitizeText, verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const rateBlock = checkRateLimit(req, "history-get", 60, 60_000);
  if (rateBlock) return rateBlock;

  try {
    const rawDay = req.nextUrl.searchParams.get("day");
    const day = rawDay ? sanitizeText(rawDay, 10) : undefined;
    const items = await listHistory(day);
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat riwayat deteksi." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const originBlock = verifySameOrigin(req);
  if (originBlock) return originBlock;

  const rateBlock = checkRateLimit(req, "history-del", 20, 60_000);
  if (rateBlock) return rateBlock;

  try {
    await clearHistory();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus riwayat deteksi." },
      { status: 500 }
    );
  }
}
