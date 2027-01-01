import { NextRequest, NextResponse } from "next/server";
import { deleteContactById } from "@/lib/storage";
import { checkRateLimit, isValidId, verifySameOrigin } from "@/lib/security";

export const runtime = "nodejs";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const originBlock = verifySameOrigin(req);
  if (originBlock) return originBlock;

  const rateBlock = checkRateLimit(req, "contacts-del", 30, 60_000);
  if (rateBlock) return rateBlock;

  try {
    const { id } = await context.params;
    if (!isValidId(id)) {
      return NextResponse.json({ error: "ID kontak tidak valid." }, { status: 400 });
    }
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
