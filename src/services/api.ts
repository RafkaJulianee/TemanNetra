import {
  AnalysisModeHint,
  AnalyzeResponse,
  ContactRecord,
  ConversationTurn,
  HistoryRecord,
} from "@/lib/types";

export interface SystemStatus {
  geminiConfigured: boolean;
  mode: "online" | "simulasi";
  model: string;
}

export async function analyzeScene(payload: {
  question: string;
  image?: string;
  imagePreview?: string;
  conversationHistory?: ConversationTurn[];
  modeHint?: AnalysisModeHint;
  skipHistory?: boolean;
}): Promise<AnalyzeResponse> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new Error("Tidak ada koneksi internet. Sambungkan perangkat lalu coba lagi.");
  }

  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = (await res.json().catch(() => null)) as
    | (AnalyzeResponse & { error?: string })
    | null;

  if (!res.ok || !data?.record) {
    throw new Error(data?.error || "Gagal menganalisis gambar di server.");
  }

  return data;
}

export async function fetchHistory(day?: string): Promise<HistoryRecord[]> {
  const query = day && day !== "Semua" ? `?day=${encodeURIComponent(day)}` : "";
  const res = await fetch(`/api/history${query}`, { cache: "no-store" });
  const data = (await res.json().catch(() => null)) as {
    items?: HistoryRecord[];
    error?: string;
  } | null;
  if (!res.ok) {
    throw new Error(data?.error || "Gagal memuat riwayat deteksi.");
  }
  return data?.items ?? [];
}

export async function fetchHistoryDetail(id: string): Promise<HistoryRecord> {
  const res = await fetch(`/api/history/${encodeURIComponent(id)}`, {
    cache: "no-store",
  });
  const data = (await res.json().catch(() => null)) as {
    item?: HistoryRecord;
    error?: string;
  } | null;
  if (!res.ok || !data?.item) {
    throw new Error(data?.error || "Riwayat deteksi tidak ditemukan.");
  }
  return data.item;
}

export async function removeHistoryItem(id: string): Promise<void> {
  const res = await fetch(`/api/history/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error("Gagal menghapus riwayat.");
  }
}

export async function clearAllHistory(): Promise<void> {
  const res = await fetch("/api/history", { method: "DELETE" });
  if (!res.ok) {
    throw new Error("Gagal mengosongkan riwayat.");
  }
}

export async function fetchContacts(): Promise<ContactRecord[]> {
  const res = await fetch("/api/contacts", { cache: "no-store" });
  const data = (await res.json().catch(() => null)) as {
    items?: ContactRecord[];
    error?: string;
  } | null;
  if (!res.ok) {
    throw new Error(data?.error || "Gagal memuat kontak darurat.");
  }
  return data?.items ?? [];
}

export async function createContact(input: {
  name: string;
  relation: string;
  phone: string;
  color?: ContactRecord["color"];
}): Promise<ContactRecord> {
  const res = await fetch("/api/contacts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = (await res.json().catch(() => null)) as {
    item?: ContactRecord;
    error?: string;
  } | null;
  if (!res.ok || !data?.item) {
    throw new Error(data?.error || "Gagal menyimpan kontak.");
  }
  return data.item;
}

export async function removeContact(id: string): Promise<void> {
  const res = await fetch(`/api/contacts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error("Gagal menghapus kontak.");
  }
}

export async function fetchSystemStatus(): Promise<SystemStatus> {
  const res = await fetch("/api/status", { cache: "no-store" });
  if (!res.ok) {
    throw new Error("Gagal memeriksa status server.");
  }
  return (await res.json()) as SystemStatus;
}
