import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import {
  ContactRecord,
  DatabaseSchema,
  formatDateKey,
  formatTimeHHMM,
  getIndonesianDayKey,
  getInitials,
  HistoryRecord,
} from "./types";

const IS_SERVERLESS = Boolean(
  process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
);
const DATA_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "temannetra-data")
  : path.join(process.cwd(), "data");
const DB_PATH = path.join(DATA_DIR, "temannetra.json");
const MAX_HISTORY_RECORDS = 40;
const MAX_CONTACTS = 25;

// In-memory fallback so serverless cold instances never crash on filesystem issues
let memoryDb: DatabaseSchema | null = null;

function createSeedDatabase(): DatabaseSchema {
  const now = new Date();
  const mkTime = (hoursOffset: number) => new Date(now.getTime() - hoursOffset * 60 * 60 * 1000);

  const t1 = mkTime(0.4);
  const t2 = mkTime(2.5);
  const t3 = mkTime(4.8);

  const history: HistoryRecord[] = [
    {
      id: "contoh-1",
      question: "Ada berapa orang di depan saya?",
      judul_hasil: "Ada 3 Orang di Depan",
      kategori: "Deteksi Orang",
      ringkasan_suara:
        "Di depan Anda terdapat tiga orang. Satu orang di kiri berjarak dekat, satu di tengah sedang berjalan jarak sedang, dan satu lagi di kanan agak jauh.",
      rincian: [
        {
          label: "Orang dengan tas ransel",
          detail_posisi: "Sisi kiri depan, berdiri diam",
          estimasi_jarak: "Dekat (sekitar 1,5 meter)",
        },
        {
          label: "Pejalan kaki baju terang",
          detail_posisi: "Tengah jalur, berjalan menjauh",
          estimasi_jarak: "Sedang (sekitar 3 meter)",
        },
        {
          label: "Orang duduk di bangku",
          detail_posisi: "Sisi kanan dekat dinding",
          estimasi_jarak: "Jauh (sekitar 5 meter)",
        },
      ],
      createdAt: t1.toISOString(),
      timeLabel: formatTimeHHMM(t1),
      dayKey: getIndonesianDayKey(t1),
      dateKey: formatDateKey(t1),
      mode: "simulasi",
      hasImage: false,
    },
    {
      id: "contoh-2",
      question: "Tolong bacakan tulisan di papan depan",
      judul_hasil: "Papan Pintu Keluar & Kasir",
      kategori: "Baca Teks",
      ringkasan_suara:
        "Papan di tengah bertuliskan Pintu Keluar dengan panah ke kanan. Di sisi kiri terlihat papan kecil bertuliskan Kasir dan Pembayaran.",
      rincian: [
        {
          label: "Papan Pintu Keluar",
          detail_posisi: "Tengah atas, huruf putih di latar gelap",
          estimasi_jarak: "Sedang (sekitar 3 meter)",
        },
        {
          label: "Tulisan Kasir",
          detail_posisi: "Sisi kiri sejajar dada",
          estimasi_jarak: "Sedang (sekitar 2,5 meter)",
        },
      ],
      createdAt: t2.toISOString(),
      timeLabel: formatTimeHHMM(t2),
      dayKey: getIndonesianDayKey(t2),
      dateKey: formatDateKey(t2),
      mode: "simulasi",
      hasImage: false,
    },
    {
      id: "contoh-3",
      question: "Apakah jalan di depan aman dari rintangan?",
      judul_hasil: "Ada Kursi di Kanan Jalur",
      kategori: "Cek Rintangan",
      ringkasan_suara:
        "Jalur kiri dan tengah cukup aman untuk dilewati. Hati-hati ada satu kursi kayu di sisi kanan berjarak sekitar satu langkah.",
      rincian: [
        {
          label: "Jalur kiri & tengah",
          detail_posisi: "Lantai rata, tidak terlihat benda menghalangi",
          estimasi_jarak: "Dekat hingga sedang",
        },
        {
          label: "Kursi kayu",
          detail_posisi: "Sisi kanan jalur jalan",
          estimasi_jarak: "Dekat (sekitar 1 meter)",
        },
      ],
      createdAt: t3.toISOString(),
      timeLabel: formatTimeHHMM(t3),
      dayKey: getIndonesianDayKey(t3),
      dateKey: formatDateKey(t3),
      mode: "simulasi",
      hasImage: false,
    },
  ];

  const contacts: ContactRecord[] = [];

  return { history, contacts };
}

async function ensureDbFile(): Promise<DatabaseSchema> {
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const normalized: DatabaseSchema = {
      history: Array.isArray(parsed.history) ? parsed.history : [],
      contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
    };
    memoryDb = normalized;
    return normalized;
  } catch {
    if (memoryDb) return memoryDb;
    const seed = createSeedDatabase();
    memoryDb = seed;
    await writeDb(seed);
    return seed;
  }
}

async function writeDb(db: DatabaseSchema): Promise<void> {
  memoryDb = db;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tempPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
    await fs.writeFile(tempPath, JSON.stringify(db, null, 2), "utf-8");
    await fs.rename(tempPath, DB_PATH);
  } catch {
    // On read-only filesystems, keep state in memoryDb without failing the request
  }
}

export async function listHistory(dayKey?: string): Promise<HistoryRecord[]> {
  const db = await ensureDbFile();
  const sorted = [...db.history].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
  if (dayKey && dayKey !== "Semua") {
    return sorted.filter((item) => item.dayKey === dayKey);
  }
  return sorted;
}

export async function getHistoryById(id: string): Promise<HistoryRecord | null> {
  const db = await ensureDbFile();
  if (id === "latest") {
    const sorted = [...db.history].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    return sorted[0] ?? null;
  }
  return db.history.find((item) => item.id === id) ?? null;
}

export async function addHistory(
  entry: Omit<HistoryRecord, "id" | "createdAt" | "timeLabel" | "dayKey" | "dateKey">
): Promise<HistoryRecord> {
  const db = await ensureDbFile();
  const now = new Date();
  const record: HistoryRecord = {
    ...entry,
    id: crypto.randomUUID(),
    createdAt: now.toISOString(),
    timeLabel: formatTimeHHMM(now),
    dayKey: getIndonesianDayKey(now),
    dateKey: formatDateKey(now),
  };
  db.history = [record, ...db.history].slice(0, MAX_HISTORY_RECORDS);
  await writeDb(db);
  return record;
}

export async function deleteHistoryById(id: string): Promise<boolean> {
  const db = await ensureDbFile();
  const before = db.history.length;
  db.history = db.history.filter((item) => item.id !== id);
  if (db.history.length === before) return false;
  await writeDb(db);
  return true;
}

export async function clearHistory(): Promise<void> {
  const db = await ensureDbFile();
  db.history = [];
  await writeDb(db);
}

export async function listContacts(): Promise<ContactRecord[]> {
  const db = await ensureDbFile();
  return db.contacts;
}

export async function addContact(input: {
  name: string;
  relation: string;
  phone: string;
  color?: ContactRecord["color"];
}): Promise<ContactRecord> {
  const db = await ensureDbFile();
  const palette: ContactRecord["color"][] = ["lavender", "sky", "amber", "magenta"];
  const chosenColor = input.color ?? palette[db.contacts.length % palette.length];
  const record: ContactRecord = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    relation: input.relation.trim() || "Keluarga",
    phone: input.phone.trim(),
    color: chosenColor,
    initials: getInitials(input.name),
    createdAt: new Date().toISOString(),
  };
  db.contacts = [...db.contacts, record].slice(-MAX_CONTACTS);
  await writeDb(db);
  return record;
}

export async function deleteContactById(id: string): Promise<boolean> {
  const db = await ensureDbFile();
  const before = db.contacts.length;
  db.contacts = db.contacts.filter((item) => item.id !== id);
  if (db.contacts.length === before) return false;
  await writeDb(db);
  return true;
}
