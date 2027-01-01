import type { Metadata } from "next";
import { HistoryTimeline } from "@/components/HistoryTimeline";

export const metadata: Metadata = {
  title: "Riwayat Deteksi - TemanNetra",
};

export default function HistoryPage() {
  return <HistoryTimeline />;
}
