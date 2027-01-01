import { NextRequest, NextResponse } from "next/server";
import { addContact, listContacts } from "@/lib/storage";
import { ContactRecord } from "@/lib/types";

export const runtime = "nodejs";

const VALID_COLORS: ContactRecord["color"][] = ["lavender", "sky", "amber", "magenta"];

export async function GET() {
  try {
    const items = await listContacts();
    return NextResponse.json({ items });
  } catch {
    return NextResponse.json(
      { error: "Gagal memuat kontak darurat." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => null)) as {
      name?: string;
      relation?: string;
      phone?: string;
      color?: string;
    } | null;

    if (!body || typeof body.name !== "string" || !body.name.trim()) {
      return NextResponse.json(
        { error: "Nama kontak wajib diisi." },
        { status: 400 }
      );
    }
    if (typeof body.phone !== "string" || !body.phone.trim()) {
      return NextResponse.json(
        { error: "Nomor telepon kontak wajib diisi." },
        { status: 400 }
      );
    }

    const color =
      typeof body.color === "string" &&
      VALID_COLORS.includes(body.color as ContactRecord["color"])
        ? (body.color as ContactRecord["color"])
        : undefined;

    const item = await addContact({
      name: body.name,
      relation: typeof body.relation === "string" ? body.relation : "Keluarga",
      phone: body.phone,
      color,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Gagal menyimpan kontak darurat." },
      { status: 500 }
    );
  }
}
