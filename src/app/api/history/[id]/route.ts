import { NextRequest, NextResponse } from "next/server";
import { deleteHistoryById, getHistoryById } from "@/lib/storage";
import { checkRateLimit, isValidId, verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const rateBlock = checkRateLimit(req, "history-item-get", 60, 60_000);
  if (rateBlock) return rateBlock;

  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "ID riwayat tidak valid." }, { status: 400 });
    }
    const item = await getHistoryById(id);
    if (!item) {
      return NextResponse.json(
        { error: "Riwayat deteksi tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ item });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat detail deteksi." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originBlock = verifySameOrigin(req);
  if (originBlock) return originBlock;

  const rateBlock = checkRateLimit(req, "history-item-del", 30, 60_000);
  if (rateBlock) return rateBlock;

  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "ID riwayat tidak valid." }, { status: 400 });
    }
    const removed = await deleteHistoryById(id);
    if (!removed) {
      return NextResponse.json(
        { error: "Riwayat tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus riwayat." },
      { status: 500 }
    );
  }
}
