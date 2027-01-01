import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  AnalyzeResponse,
  ContactRecord,
  HistoryRecord,
  SystemStatus,
} from "../types";

export const DEFAULT_BACKEND_URL = "http://192.168.0.110:3002";
const BACKEND_URL_KEY = "temannetra.mobile.backendUrl.v1";

export function normalizeBaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, "");
}

export async function getBackendUrl(): Promise<string> {
  try {
    const saved = await AsyncStorage.getItem(BACKEND_URL_KEY);
    if (saved && saved.trim()) return normalizeBaseUrl(saved);
  } catch {
    // Fallback to default
  }
  return DEFAULT_BACKEND_URL;
}

export async function setBackendUrl(url: string): Promise<string> {
  const clean = normalizeBaseUrl(url) || DEFAULT_BACKEND_URL;
  await AsyncStorage.setItem(BACKEND_URL_KEY, clean);
  return clean;
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const baseUrl = await getBackendUrl();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => null)) as
      | (T & { error?: string })
      | null;

    if (!response.ok || !data) {
      throw new Error(
        data?.error || `Server mengembalikan status ${response.status}.`
      );
    }
    return data;
  } catch (err) {
    if (err instanceof Error && err.name === "AbortError") {
      throw new Error(
        "Koneksi ke server melebihi batas waktu. Periksa Wi-Fi atau alamat backend di Pengaturan."
      );
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchStatus(): Promise<SystemStatus> {
  return requestJson<SystemStatus>("/api/status");
}

export async function fetchHistory(day?: string): Promise<HistoryRecord[]> {
  const query = day && day !== "Semua" ? `?day=${encodeURIComponent(day)}` : "";
  const res = await requestJson<{ items: HistoryRecord[] }>(`/api/history${query}`);
  return res.items ?? [];
}

export async function fetchHistoryDetail(id: string): Promise<HistoryRecord> {
  const res = await requestJson<{ item: HistoryRecord }>(
    `/api/history/${encodeURIComponent(id)}`
  );
  return res.item;
}

export async function clearHistory(): Promise<void> {
  await requestJson<{ ok: boolean }>("/api/history", { method: "DELETE" });
}

export async function fetchContacts(): Promise<ContactRecord[]> {
  const res = await requestJson<{ items: ContactRecord[] }>("/api/contacts");
  return res.items ?? [];
}

export async function createContact(input: {
  name: string;
  relation: string;
  phone: string;
  color: ContactRecord["color"];
}): Promise<ContactRecord> {
  const res = await requestJson<{ item: ContactRecord }>("/api/contacts", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return res.item;
}

export async function removeContact(id: string): Promise<void> {
  await requestJson<{ ok: boolean }>(`/api/contacts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

export async function analyzeScene(payload: {
  question?: string;
  image?: string;
  audio?: string;
  audioMimeType?: string;
  imagePreview?: string;
}): Promise<AnalyzeResponse> {
  return requestJson<AnalyzeResponse>("/api/analyze", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
