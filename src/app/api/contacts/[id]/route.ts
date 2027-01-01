import { NextRequest, NextResponse } from "next/server";
import { deleteContactById } from "@/lib/storage";

export const runtime = "nodejs";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const removed = await deleteContactById(id);
    if (!removed) {
      return NextResponse.json(
        { error: "Kontak tidak ditemukan." },
        { status: 404 }
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Gagal menghapus kontak." },
      { status: 500 }
    );
  }
}
