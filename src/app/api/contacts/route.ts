import { NextRequest, NextResponse } from "next/server";
import { addContact, listContacts } from "@/lib/storage";
import {
  checkRateLimit,
  isValidPhone,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";
import { ContactRecord } from "@/lib/types";

export const runtime = "nodejs";

const VALID_COLORS = new Set<ContactRecord["color"]>([
  "lavender",
  "sky",
  "amber",
  "magenta",
]);

export async function GET(req: NextRequest) {
  const rateBlock = checkRateLimit(req, "contacts-get", 60, 60_000);
  if (rateBlock) return rateBlock;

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
  const originBlock = verifySameOrigin(req);
  if (originBlock) return originBlock;

  const rateBlock = checkRateLimit(req, "contacts-post", 25, 60_000);
  if (rateBlock) return rateBlock;

  try {
    const body = (await req.json().catch(() => null)) as {
      name?: unknown;
      relation?: unknown;
      phone?: unknown;
      color?: unknown;
    } | null;

    if (!body || typeof body !== "object") {
      return NextResponse.json(
        { error: "Permintaan tidak valid." },
        { status: 400 }
      );
    }

    const name = sanitizeText(body.name, 60);
    const relation = sanitizeText(body.relation, 40) || "Keluarga";
    const phone = sanitizeText(body.phone, 22);

    if (!name) {
      return NextResponse.json(
        { error: "Nama kontak wajib diisi." },
        { status: 400 }
      );
    }
    if (!phone || !isValidPhone(phone)) {
      return NextResponse.json(
        { error: "Nomor telepon tidak valid. Gunakan angka 6 sampai 22 digit." },
        { status: 400 }
      );
    }

    const color =
      typeof body.color === "string" &&
      VALID_COLORS.has(body.color as ContactRecord["color"])
        ? (body.color as ContactRecord["color"])
        : undefined;

    const item = await addContact({
      name,
      relation,
      phone,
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
