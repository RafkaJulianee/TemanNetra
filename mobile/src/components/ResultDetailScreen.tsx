import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { HistoryRecord, VoicePrefs } from "../types";
import { COLORS } from "../theme";
import { fetchHistoryDetail } from "../services/api";
import { speakIndonesian, stopSpeaking } from "../services/speech";

const CARD_STYLES = [
  { bg: COLORS.lavender, text: COLORS.white },
  { bg: COLORS.amber, text: COLORS.charcoal },
  { bg: COLORS.magenta, text: COLORS.charcoal },
  { bg: COLORS.sky, text: COLORS.charcoal },
];

interface ResultDetailScreenProps {
  record: HistoryRecord | null;
  prefs: VoicePrefs;
  autoplay?: boolean;
  onClose: () => void;
}

export function ResultDetailScreen({
  record: initialRecord,
  prefs,
  autoplay,
  onClose,
}: ResultDetailScreenProps) {
  const [record, setRecord] = useState<HistoryRecord | null>(initialRecord);
  const [loading, setLoading] = useState(!initialRecord);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    if (initialRecord) {
      setRecord(initialRecord);
      setLoading(false);
      return;
    }
    setLoading(true);
    fetchHistoryDetail("latest")
      .then((item) => setRecord(item))
      .catch(() => setRecord(null))
      .finally(() => setLoading(false));
  }, [initialRecord]);

  useEffect(() => {
    if (!record || !autoplay) return;
    speakIndonesian(record.ringkasan_suara, prefs, {
      onStart: () => setSpeaking(true),
      onDone: () => setSpeaking(false),
    });
  }, [autoplay, record, prefs]);

  const toggleSpeech = () => {
    if (!record) return;
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    speakIndonesian(record.ringkasan_suara, prefs, {
      onStart: () => setSpeaking(true),
      onDone: () => setSpeaking(false),
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Tutup detail hasil"
          style={styles.iconCircle}
        >
          <Ionicons name="close" size={22} color={COLORS.charcoal} />
        </Pressable>
        <Text style={styles.headerTitle}>Detail Hasil</Text>
        <Pressable
          onPress={toggleSpeech}
          disabled={!record}
          accessibilityRole="button"
          accessibilityLabel={speaking ? "Hentikan suara" : "Putar ulang suara"}
          style={[
            styles.speakerCircle,
            speaking && { backgroundColor: COLORS.lavenderDeep },
          ]}
        >
          <Ionicons name="volume-high" size={22} color={COLORS.white} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.lavenderDeep} style={{ marginTop: 48 }} />
        ) : !record ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Belum Ada Hasil</Text>
            <Text style={styles.emptyBody}>
              Ketuk kartu utama di Beranda untuk mengambil foto dan mendengar jawaban AI.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.statusWrap}>
              <View style={styles.statusPill}>
                <Text style={styles.statusText}>
                  {record.timeLabel} •{" "}
                  {record.mode === "online" ? "Terdeteksi Online" : "Mode Simulasi"}
                </Text>
              </View>
            </View>

            <Text style={styles.headline}>{record.judul_hasil}</Text>
            <Text style={styles.subtitle}>Diambil otomatis dari kamera belakang</Text>

            <View style={styles.badgeWrap}>
              <View style={styles.catBadge}>
                <Text style={styles.catBadgeText}>{record.kategori}</Text>
              </View>
              {record.rincian.map((item, idx) => (
                <View key={`${item.label}-${idx}`} style={styles.objBadge}>
                  <View
                    style={[
                      styles.dot,
                      { backgroundColor: CARD_STYLES[idx % CARD_STYLES.length].bg },
                    ]}
                  />
                  <Text style={styles.objBadgeText}>{item.label}</Text>
                </View>
              ))}
            </View>

            <View style={styles.summaryBox}>
              <Text style={styles.questionText}>
                Pertanyaan: &ldquo;{record.question}&rdquo;
              </Text>
              <Text style={styles.summaryText}>{record.ringkasan_suara}</Text>
              <Pressable onPress={toggleSpeech} style={styles.replayBtn}>
                <Ionicons name="volume-high" size={18} color={COLORS.white} />
                <Text style={styles.replayText}>
                  {speaking ? "Hentikan Suara" : "Putar Ulang Jawaban"}
                </Text>
              </Pressable>
            </View>

            <Text style={styles.sectionTitle}>Rincian Posisi & Jarak</Text>
            <View style={styles.detailStack}>
              {record.rincian.map((item, idx) => {
                const st = CARD_STYLES[idx % CARD_STYLES.length];
                return (
                  <View
                    key={`${item.label}-${idx}`}
                    style={[styles.detailCard, { backgroundColor: st.bg }]}
                  >
                    <View style={styles.detailTop}>
                      <Text style={[styles.detailLabel, { color: st.text }]}>
                        {item.label}
                      </Text>
                      <View style={styles.indexPill}>
                        <Text style={styles.indexText}>#{idx + 1}</Text>
                      </View>
                    </View>
                    <Text style={[styles.detailPos, { color: st.text }]}>
                      {item.detail_posisi}
                    </Text>
                    <View style={styles.distRow}>
                      <Text style={[styles.distLabel, { color: st.text }]}>
                        Estimasi Jarak
                      </Text>
                      <View style={styles.distPill}>
                        <Text style={styles.distValue}>{item.estimasi_jarak}</Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          </>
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
  speakerCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 15, fontWeight: "800", color: COLORS.charcoal },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120 },
  statusWrap: { alignItems: "center", marginBottom: 14 },
  statusPill: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  statusText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  headline: {
    fontSize: 30,
    lineHeight: 35,
    fontWeight: "800",
    color: COLORS.charcoal,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 6,
    marginBottom: 18,
  },
  badgeWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginBottom: 20,
  },
  catBadge: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  catBadgeText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  objBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.bgCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  dot: { width: 9, height: 9, borderRadius: 5 },
  objBadgeText: { fontSize: 12, fontWeight: "700", color: COLORS.charcoal },
  summaryBox: {
    backgroundColor: COLORS.bgCanvas,
    borderRadius: 26,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    marginBottom: 22,
    gap: 10,
  },
  questionText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.muted,
    textTransform: "uppercase",
  },
  summaryText: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: "700",
    color: COLORS.charcoal,
  },
  replayBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 12,
    marginTop: 4,
  },
  replayText: { color: COLORS.white, fontSize: 14, fontWeight: "700" },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.charcoal,
    marginBottom: 12,
  },
  detailStack: { gap: 12 },
  detailCard: { borderRadius: 26, padding: 18, gap: 8 },
  detailTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  detailLabel: { fontSize: 20, fontWeight: "800", flex: 1 },
  indexPill: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  indexText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  detailPos: { fontSize: 18, fontWeight: "600", lineHeight: 24 },
  distRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: "rgba(26,26,26,0.16)",
  },
  distLabel: { fontSize: 13, fontWeight: "700" },
  distPill: {
    backgroundColor: COLORS.white,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  distValue: { fontSize: 12, fontWeight: "800", color: COLORS.charcoal },
  emptyBox: {
    backgroundColor: COLORS.amber,
    borderRadius: 26,
    padding: 24,
    marginTop: 20,
    gap: 8,
  },
  emptyTitle: { fontSize: 22, fontWeight: "800", color: COLORS.charcoal },
  emptyBody: { fontSize: 14, fontWeight: "600", color: COLORS.charcoal },
});
