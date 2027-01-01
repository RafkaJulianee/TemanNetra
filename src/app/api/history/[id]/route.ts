import { NextRequest, NextResponse } from "next/server";
import { deleteHistoryById, getHistoryById } from "@/lib/storage";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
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
