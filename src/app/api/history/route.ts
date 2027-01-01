import { NextRequest, NextResponse } from "next/server";
import { clearHistory, listHistory } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  try {
    const day = req.nextUrl.searchParams.get("day") ?? undefined;
    const items = await listHistory(day);
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat riwayat deteksi." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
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
