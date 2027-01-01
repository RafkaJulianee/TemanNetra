export type DetectionCategory =
  | "Deteksi Orang"
  | "Baca Teks"
  | "Cek Rintangan"
  | "Umum";

export interface DetectionDetail {
  label: string;
  detail_posisi: string;
  estimasi_jarak: string;
}

export interface HistoryRecord {
  id: string;
  question: string;
  judul_hasil: string;
  kategori: DetectionCategory;
  ringkasan_suara: string;
  pertanyaan_terdeteksi?: string;
  rincian: DetectionDetail[];
  createdAt: string;
  timeLabel: string;
  dayKey: string;
  dateKey: string;
  mode: "online" | "simulasi";
  hasImage: boolean;
  imagePreview?: string;
}

export interface ContactRecord {
  id: string;
  name: string;
  relation: string;
  phone: string;
  color: "lavender" | "sky" | "amber" | "magenta";
  initials: string;
  createdAt: string;
}

export interface AnalyzeResponse {
  record: HistoryRecord;
  mode: "online" | "simulasi";
  notice?: string;
}

export interface SystemStatus {
  geminiConfigured: boolean;
  mode: "online" | "simulasi";
  model: string;
}

export interface VoicePrefs {
  rate: number;
  pitch: number;
  autoGreet: boolean;
  haptics: boolean;
}

export const DAY_KEYS = ["Semua", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;
export type AppTab = "home" | "history" | "detail" | "settings";
