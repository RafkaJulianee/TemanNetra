export type DetectionCategory =
  | "Deteksi Orang"
  | "Baca Teks"
  | "Cek Rintangan"
  | "Cek Uang"
  | "Baca Obat"
  | "Warna & Benda"
  | "Umum";

export type AnalysisModeHint =
  | "general"
  | "people"
  | "text"
  | "obstacle"
  | "rupiah"
  | "medicine"
  | "color_find"
  | "walk_guard";

export interface DetectionDetail {
  label: string;
  detail_posisi: string;
  estimasi_jarak: string;
}

export interface AnalysisOutput {
  judul_hasil: string;
  kategori: DetectionCategory;
  ringkasan_suara: string;
  pertanyaan_terdeteksi?: string;
  perlu_peringatan?: boolean;
  rincian: DetectionDetail[];
}

export interface HistoryRecord extends AnalysisOutput {
  id: string;
  question: string;
  createdAt: string; // ISO string
  timeLabel: string; // HH:mm
  dayKey: string; // Sen | Sel | Rab | Kam | Jum | Sab | Min
  dateKey: string; // YYYY-MM-DD
  mode: "online" | "simulasi";
  hasImage: boolean;
  imagePreview?: string; // small thumbnail data URL when available
}

export interface ContactRecord {
  id: string;
  name: string;
  relation: string;
  phone: string;
  color: "lavender" | "sky" | "amber" | "magenta";
  initials: string;
  isExample?: boolean;
  createdAt: string;
}

export interface ConversationTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AnalyzeResponse {
  record: HistoryRecord;
  mode: "online" | "simulasi";
  notice?: string;
}

export interface DatabaseSchema {
  history: HistoryRecord[];
  contacts: ContactRecord[];
}

export const DAY_KEYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
export type DayKey = (typeof DAY_KEYS)[number];

export function getIndonesianDayKey(date: Date): DayKey {
  const jsDay = date.getDay(); // 0=Sun..6=Sat
  const map: DayKey[] = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
  return map[jsDay];
}

export function formatTimeHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
