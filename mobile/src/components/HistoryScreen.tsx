import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DAY_KEYS, HistoryRecord, VoicePrefs } from "../types";
import { COLORS } from "../theme";
import { clearHistory, fetchHistory } from "../services/api";
import { speakIndonesian } from "../services/speech";

const CARD_BG = [COLORS.magenta, COLORS.amber, COLORS.sky];

interface HistoryScreenProps {
  prefs: VoicePrefs;
  onBack: () => void;
  onSelectRecord: (record: HistoryRecord) => void;
}

export function HistoryScreen({
  prefs,
  onBack,
  onSelectRecord,
}: HistoryScreenProps) {
  const [selectedDay, setSelectedDay] = useState<string>("Semua");
  const [items, setItems] = useState<HistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (day: string) => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchHistory(day);
      setItems(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal memuat riwayat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(selectedDay);
  }, [load, selectedDay]);

  const handleMenu = () => {
    Alert.alert("Menu Riwayat", "Pilih tindakan untuk riwayat deteksi:", [
      { text: "Muat Ulang", onPress: () => load(selectedDay) },
      {
        text: "Hapus Semua",
        style: "destructive",
        onPress: async () => {
          try {
            await clearHistory();
            setItems([]);
            speakIndonesian("Seluruh riwayat deteksi telah dihapus.", prefs);
          } catch {
            setError("Gagal menghapus riwayat.");
          }
        },
      },
      { text: "Batal", style: "cancel" },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Kembali ke beranda"
          style={styles.iconCircle}
        >
          <Ionicons name="chevron-back" size={22} color={COLORS.charcoal} />
        </Pressable>
        <Text style={styles.title}>Riwayat Deteksi</Text>
        <Pressable
          onPress={handleMenu}
          accessibilityRole="button"
          accessibilityLabel="Menu riwayat"
          style={styles.iconCircle}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={COLORS.charcoal} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.daysRow}
        >
          {DAY_KEYS.map((day) => {
            const active = selectedDay === day;
            return (
              <Pressable
                key={day}
                onPress={() => setSelectedDay(day)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[styles.dayPill, active && styles.dayPillActive]}
              >
                <Text style={[styles.dayText, active && styles.dayTextActive]}>
                  {day}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={COLORS.lavenderDeep} />
          </View>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>Gagal memuat riwayat</Text>
            <Text style={styles.errorBody}>{error}</Text>
            <Pressable onPress={() => load(selectedDay)} style={styles.retryBtn}>
              <Text style={styles.retryText}>Coba Lagi</Text>
            </Pressable>
          </View>
        ) : items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Belum ada riwayat pada hari ini</Text>
            <Text style={styles.emptyBody}>
              Kembali ke beranda untuk mulai bertanya dengan suara.
            </Text>
          </View>
        ) : (
          <View style={styles.timeline}>
            {items.map((item, idx) => {
              const latest = idx === 0;
              const bg = CARD_BG[idx % CARD_BG.length];
              return (
                <View key={item.id} style={styles.row}>
                  <View style={styles.timeCol}>
                    <View style={[styles.timePill, latest && styles.timePillLatest]}>
                      <Text
                        style={[
                          styles.timeText,
                          latest && styles.timeTextLatest,
                        ]}
                      >
                        {item.timeLabel}
                      </Text>
                    </View>
                    <Text style={styles.daySub}>{item.dayKey}</Text>
                  </View>

                  <Pressable
                    onPress={() => onSelectRecord(item)}
                    accessibilityRole="button"
                    accessibilityLabel={`${item.judul_hasil}, pukul ${item.timeLabel}`}
                    style={[styles.card, { backgroundColor: bg }]}
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.catBadge}>
                        <Text style={styles.catText}>{item.kategori}</Text>
                      </View>
                      <Text style={styles.modeTag}>
                        {item.mode === "online" ? "Online" : "Contoh"}
                      </Text>
                    </View>
                    <Text style={styles.cardTitle}>{item.judul_hasil}</Text>
                    <Text style={styles.cardQuestion} numberOfLines={2}>
                      &ldquo;{item.question}&rdquo;
                    </Text>

                    <View style={styles.cardFooter}>
                      <Text style={styles.detailCount}>
                        {item.rincian.length} rincian objek
                      </Text>
                      <Pressable
                        onPress={(e) => {
                          e.stopPropagation();
                          speakIndonesian(item.ringkasan_suara, prefs);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Putar suara ${item.judul_hasil}`}
                        style={styles.playBtn}
                      >
                        <Ionicons name="volume-high" size={16} color={COLORS.white} />
                        <Text style={styles.playText}>Dengar</Text>
                      </Pressable>
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 14,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.bgCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 20, fontWeight: "800", color: COLORS.charcoal },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120 },
  daysRow: { gap: 8, paddingBottom: 18 },
  dayPill: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: COLORS.bgCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  dayPillActive: {
    backgroundColor: COLORS.lavenderDeep,
    borderColor: COLORS.lavenderDeep,
  },
  dayText: { fontSize: 14, fontWeight: "800", color: COLORS.charcoal },
  dayTextActive: { color: COLORS.white },
  centerBox: { paddingVertical: 48, alignItems: "center" },
  errorBox: {
    backgroundColor: COLORS.amber,
    borderRadius: 24,
    padding: 20,
    gap: 8,
  },
  errorTitle: { fontSize: 16, fontWeight: "800", color: COLORS.charcoal },
  errorBody: { fontSize: 14, fontWeight: "600", color: COLORS.charcoal },
  retryBtn: {
    alignSelf: "flex-start",
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 4,
  },
  retryText: { color: COLORS.white, fontWeight: "700", fontSize: 14 },
  emptyBox: {
    backgroundColor: COLORS.bgCanvas,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    gap: 6,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: COLORS.charcoal },
  emptyBody: { fontSize: 14, fontWeight: "500", color: COLORS.muted, textAlign: "center" },
  timeline: { gap: 16 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  timeCol: { width: 64, alignItems: "center", paddingTop: 4 },
  timePill: {
    width: "100%",
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: COLORS.bgCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
  },
  timePillLatest: {
    backgroundColor: COLORS.charcoal,
    borderColor: COLORS.charcoal,
  },
  timeText: { fontSize: 12, fontWeight: "800", color: COLORS.charcoal },
  timeTextLatest: { color: COLORS.white },
  daySub: { fontSize: 11, fontWeight: "700", color: COLORS.muted, marginTop: 4 },
  card: {
    flex: 1,
    borderRadius: 26,
    padding: 16,
    gap: 8,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  catBadge: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  catText: { color: COLORS.white, fontSize: 11, fontWeight: "700" },
  modeTag: { color: COLORS.charcoal, fontSize: 11, fontWeight: "800" },
  cardTitle: { fontSize: 18, fontWeight: "800", color: COLORS.charcoal },
  cardQuestion: { fontSize: 13, fontWeight: "600", color: COLORS.charcoal },
  cardFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  detailCount: { fontSize: 12, fontWeight: "700", color: COLORS.charcoal },
  playBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  playText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },
});
