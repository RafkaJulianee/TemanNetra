import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import { ContactRecord, HistoryRecord, SystemStatus, VoicePrefs } from "../types";
import { COLORS, CONTACT_COLORS } from "../theme";
import {
  analyzeScene,
  createContact,
  fetchContacts,
  fetchHistory,
  fetchStatus,
} from "../services/api";
import { speakIndonesian, stopSpeaking } from "../services/speech";
import { ActiveRecordingController, startVoiceRecording } from "../services/recorder";
import { hapticCapture, hapticError, hapticStart } from "../services/feedback";
import { ContactModal } from "./ContactModal";

type Stage = "idle" | "listening" | "capturing" | "analyzing" | "speaking" | "error";

const GREETING = "TemanNetra siap. Ketuk kartu utama untuk mulai bertanya.";

interface HomeScreenProps {
  prefs: VoicePrefs;
  onOpenSettings: () => void;
  onOpenHistory: () => void;
  onOpenResult: (record: HistoryRecord) => void;
}

function getGreetingByHour(): string {
  const h = new Date().getHours();
  if (h < 11) return "Selamat Pagi, Teman";
  if (h < 15) return "Selamat Siang, Teman";
  if (h < 18) return "Selamat Sore, Teman";
  return "Selamat Malam, Teman";
}

export function HomeScreen({
  prefs,
  onOpenSettings,
  onOpenHistory,
  onOpenResult,
}: HomeScreenProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView | null>(null);
  const recorderRef = useRef<ActiveRecordingController | null>(null);
  const greetedRef = useRef(false);

  const [stage, setStage] = useState<Stage>("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [level, setLevel] = useState(0);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [latest, setLatest] = useState<HistoryRecord | null>(null);
  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [contactModalVisible, setContactModalVisible] = useState(false);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualText, setManualText] = useState("");
  const [cameraVisible, setCameraVisible] = useState(false);

  const refreshData = useCallback(async () => {
    try {
      const [s, h, c] = await Promise.all([
        fetchStatus(),
        fetchHistory(),
        fetchContacts(),
      ]);
      setStatus(s);
      setLatest(h[0] ?? null);
      setContacts(c);
    } catch {
      // Backend might not be reachable yet until URL is set in Pengaturan
    }
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  useEffect(() => {
    if (!prefs.autoGreet || greetedRef.current) return;
    greetedRef.current = true;
    const t = setTimeout(() => {
      speakIndonesian(GREETING, prefs);
    }, 500);
    return () => clearTimeout(t);
  }, [prefs]);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      stopSpeaking();
    };
  }, []);

  const showErrorAndSpeak = useCallback(
    async (msg: string) => {
      setStage("error");
      setErrorMsg(msg);
      await hapticError(prefs.haptics);
      await speakIndonesian(msg, prefs);
    },
    [prefs]
  );

  const snapAndAnalyze = useCallback(
    async (payload: { audio?: { base64: string; mimeType: string }; question?: string }) => {
      setErrorMsg(null);
      setStage("capturing");
      await hapticCapture(prefs.haptics);

      let imageDataUrl: string | undefined;
      try {
        if (!permission?.granted) {
          const next = await requestPermission();
          if (!next.granted) {
            throw new Error(
              "Izin kamera ditolak. Aktifkan izin kamera di pengaturan HP."
            );
          }
        }
        setCameraVisible(true);
        await new Promise((r) => setTimeout(r, 320));
        if (cameraRef.current) {
          const photo = await cameraRef.current.takePictureAsync({
            base64: true,
            quality: 0.55,
            skipProcessing: true,
          });
          if (photo?.base64) {
            imageDataUrl = `data:image/jpeg;base64,${photo.base64}`;
          }
        }
      } catch (err) {
        setCameraVisible(false);
        if (status?.geminiConfigured) {
          await showErrorAndSpeak(
            err instanceof Error ? err.message : "Gagal mengambil foto kamera."
          );
          return;
        }
      } finally {
        setCameraVisible(false);
      }

      setStage("analyzing");
      try {
        const res = await analyzeScene({
          question: payload.question,
          audio: payload.audio?.base64,
          audioMimeType: payload.audio?.mimeType,
          image: imageDataUrl,
        });
        setLatest(res.record);
        setStage("speaking");
        await speakIndonesian(res.record.ringkasan_suara, prefs, {
          onDone: () => setStage("idle"),
        });
        setStage("idle");
      } catch (err) {
        await showErrorAndSpeak(
          err instanceof Error
            ? err.message
            : "Tidak dapat terhubung ke server TemanNetra. Periksa alamat backend di Pengaturan."
        );
      }
    },
    [permission?.granted, prefs, requestPermission, showErrorAndSpeak, status?.geminiConfigured]
  );

  const finalizeRecording = useCallback(async () => {
    const active = recorderRef.current;
    if (!active) return;
    recorderRef.current = null;
    setLevel(0);
    const audio = await active.stopAndEncode();
    if (!audio) {
      await showErrorAndSpeak(
        "Rekaman suara gagal disimpan. Ketuk kartu utama untuk mencoba lagi."
      );
      return;
    }
    await snapAndAnalyze({ audio });
  }, [showErrorAndSpeak, snapAndAnalyze]);

  const handleHeroPress = async () => {
    if (stage === "listening") {
      await finalizeRecording();
      return;
    }
    if (stage === "speaking") {
      stopSpeaking();
      setStage("idle");
      return;
    }
    if (stage === "capturing" || stage === "analyzing") {
      return;
    }

    setErrorMsg(null);
    stopSpeaking();

    try {
      await hapticStart(prefs.haptics);
      setStage("listening");
      recorderRef.current = await startVoiceRecording({
        onAutoSilence: () => {
          finalizeRecording();
        },
        onLevel: (v) => setLevel(v),
      });
    } catch (err) {
      await showErrorAndSpeak(
        err instanceof Error ? err.message : "Mikrofon gagal diaktifkan."
      );
    }
  };

  const handleManualSubmit = async () => {
    const q = manualText.trim() || "Jelaskan kondisi di depan saya.";
    setManualText("");
    await snapAndAnalyze({ question: q });
  };

  const titleByStage: Record<Stage, string> = {
    idle: "Ketuk & Tanya AI",
    listening: "Mendengarkan...",
    capturing: "Mengambil Foto...",
    analyzing: "Menganalisis...",
    speaking: "Membacakan Jawaban",
    error: "Coba Tanya Lagi",
  };

  const subByStage: Record<Stage, string> = {
    idle: "Tanya kondisi sekitar dengan suara",
    listening: "Bicara sekarang, atau ketuk lagi jika selesai",
    capturing: "Kamera belakang memotret otomatis",
    analyzing: "Menyusun jawaban ramah tunanetra",
    speaking: "Ketuk kartu untuk menghentikan suara",
    error: "Ketuk kartu utama untuk mengulangi",
  };

  return (
    <View style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>TN</Text>
            </View>
            <View>
              <Text style={styles.greeting}>{getGreetingByHour()}</Text>
              <Text style={styles.modeText}>
                {status?.mode === "online"
                  ? "Terhubung Online (Gemini)"
                  : status
                  ? "Mode Simulasi Siap Uji"
                  : "Periksa koneksi backend"}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={onOpenSettings}
            accessibilityRole="button"
            accessibilityLabel="Buka pengaturan suara dan server"
            style={styles.iconCircle}
          >
            <Ionicons name="notifications-outline" size={22} color={COLORS.charcoal} />
          </Pressable>
        </View>

        {/* Headline */}
        <Text style={styles.headline}>Siap Membantu Melihat</Text>

        {/* Contacts Row */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Kontak Darurat & Keluarga</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.contactsRow}
          >
            <View style={styles.contactItem}>
              <Pressable
                onPress={() => setContactModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Tambah kontak darurat"
                style={styles.addContactBtn}
              >
                <Ionicons name="add" size={28} color={COLORS.white} />
              </Pressable>
              <Text style={styles.contactLabel}>Tambah</Text>
            </View>

            {contacts.length === 0 ? (
              <Pressable
                onPress={() => setContactModalVisible(true)}
                style={styles.emptyContactPill}
              >
                <Text style={styles.emptyContactText}>
                  Ketuk + untuk menambah nomor keluarga
                </Text>
              </Pressable>
            ) : (
              contacts.map((c) => (
                <View key={c.id} style={styles.contactItem}>
                  <Pressable
                    onPress={() => {
                      speakIndonesian(`Menghubungi ${c.name}`, prefs);
                      Linking.openURL(`tel:${c.phone.replace(/\s+/g, "")}`);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Telepon ${c.name}, ${c.relation}`}
                    style={[
                      styles.contactCircle,
                      { backgroundColor: CONTACT_COLORS[c.color] },
                    ]}
                  >
                    <Text style={styles.contactInitials}>{c.initials}</Text>
                  </Pressable>
                  <Text style={styles.contactLabel} numberOfLines={1}>
                    {c.name}
                  </Text>
                </View>
              ))
            )}
          </ScrollView>
        </View>

        {/* Hero Stacked Card */}
        <View style={styles.stackWrap}>
          <View style={styles.stackLayerBack} />
          <View style={styles.stackLayerMid} />
          <Pressable
            onPress={handleHeroPress}
            disabled={stage === "capturing" || stage === "analyzing"}
            accessibilityRole="button"
            accessibilityLabel={`${titleByStage[stage]}. ${subByStage[stage]}`}
            style={({ pressed }) => [
              styles.heroCard,
              pressed && { transform: [{ scale: 0.985 }] },
            ]}
          >
            <View style={styles.heroTopRow}>
              <View style={styles.heroStatusPill}>
                <Text style={styles.heroStatusText}>
                  {stage === "idle"
                    ? "Bahasa Indonesia"
                    : stage === "listening"
                    ? "Merekam Suara"
                    : stage === "capturing"
                    ? "Memotret"
                    : stage === "analyzing"
                    ? "Memproses AI"
                    : stage === "speaking"
                    ? "Berbicara"
                    : "Perlu Diulang"}
                </Text>
              </View>
              <View style={styles.heroCamBadge}>
                <Ionicons name="camera" size={20} color={COLORS.charcoal} />
              </View>
            </View>

            <View style={styles.heroCenter}>
              <Text style={styles.heroTitle}>{titleByStage[stage]}</Text>
              <Text style={styles.heroSubtitle}>{subByStage[stage]}</Text>

              <View style={styles.waveRow}>
                {[0.4, 0.75, 1, 0.65, 0.45].map((base, idx) => {
                  const h =
                    stage === "listening"
                      ? Math.max(10, Math.round(12 + level * 26 * base))
                      : Math.round(28 * base);
                  return <View key={idx} style={[styles.waveBar, { height: h }]} />;
                })}
              </View>
            </View>

            <View style={styles.heroBottomRow}>
              <View style={styles.examplePill}>
                <Text style={styles.exampleText}>
                  Contoh: &ldquo;Ada berapa orang di depan?&rdquo;
                </Text>
              </View>
              <View style={styles.heroWhiteBtn}>
                <Ionicons
                  name={
                    stage === "speaking"
                      ? "volume-high"
                      : stage === "capturing"
                      ? "camera"
                      : "mic"
                  }
                  size={28}
                  color={COLORS.charcoal}
                />
              </View>
            </View>
          </Pressable>
        </View>

        {/* Camera capture surface (compact & hidden unless capturing) */}
        <View
          style={[
            styles.cameraBox,
            !cameraVisible && styles.cameraHidden,
          ]}
        >
          <CameraView
            ref={cameraRef}
            style={styles.cameraView}
            facing="back"
          />
        </View>

        {/* Error Box */}
        {errorMsg ? (
          <View style={styles.errorCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.errorHeading}>Perhatian</Text>
              <Text style={styles.errorBody}>{errorMsg}</Text>
            </View>
            <Pressable
              onPress={() => speakIndonesian(errorMsg, prefs)}
              accessibilityRole="button"
              accessibilityLabel="Bacakan ulang pesan peringatan"
              style={styles.errorSpeakerBtn}
            >
              <Ionicons name="volume-high" size={20} color={COLORS.white} />
            </Pressable>
          </View>
        ) : null}

        {/* Quick Actions */}
        <View style={styles.quickRow}>
          <Pressable
            onPress={() => setManualOpen((v) => !v)}
            style={styles.quickBtn}
            accessibilityRole="button"
          >
            <Text style={styles.quickBtnText}>
              {manualOpen ? "Tutup Ketik Manual" : "Ketik Manual"}
            </Text>
          </Pressable>
          <Pressable
            onPress={() => speakIndonesian(GREETING, prefs)}
            style={styles.quickBtn}
            accessibilityRole="button"
          >
            <Ionicons name="volume-high" size={16} color={COLORS.charcoal} />
            <Text style={styles.quickBtnText}>Uji Sapaan</Text>
          </Pressable>
        </View>

        {manualOpen ? (
          <View style={styles.manualCard}>
            <TextInput
              value={manualText}
              onChangeText={setManualText}
              placeholder="Ada berapa orang di depan saya?"
              placeholderTextColor={COLORS.muted}
              style={styles.manualInput}
            />
            <Pressable
              onPress={handleManualSubmit}
              style={styles.manualSubmit}
              accessibilityRole="button"
            >
              <Text style={styles.manualSubmitText}>Ambil Foto & Jawab</Text>
            </Pressable>
          </View>
        ) : null}

        {/* Latest Detection Card */}
        <View style={styles.section}>
          <View style={styles.latestHeader}>
            <Text style={styles.sectionTitle}>Hasil Terakhir</Text>
            <Pressable onPress={onOpenHistory} accessibilityRole="button">
              <Text style={styles.linkText}>Lihat Riwayat</Text>
            </Pressable>
          </View>

          {latest ? (
            <Pressable
              onPress={() => onOpenResult(latest)}
              accessibilityRole="button"
              accessibilityLabel={`Buka hasil terakhir: ${latest.judul_hasil}`}
              style={styles.latestCard}
            >
              <View style={styles.latestTop}>
                <View style={styles.timePill}>
                  <Text style={styles.timePillText}>
                    {latest.timeLabel} •{" "}
                    {latest.mode === "online" ? "Online" : "Simulasi"}
                  </Text>
                </View>
                <Text style={styles.catLabel}>{latest.kategori}</Text>
              </View>
              <View style={styles.latestBottom}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.latestTitle}>{latest.judul_hasil}</Text>
                  <Text style={styles.latestBody} numberOfLines={2}>
                    {latest.ringkasan_suara}
                  </Text>
                </View>
                <View style={styles.arrowCircle}>
                  <Ionicons name="arrow-forward" size={20} color={COLORS.white} />
                </View>
              </View>
            </Pressable>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyTitle}>Belum ada deteksi</Text>
              <Text style={styles.emptyBody}>
                Ketuk kartu utama untuk mulai bertanya dengan suara.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>

      <ContactModal
        visible={contactModalVisible}
        onClose={() => setContactModalVisible(false)}
        onSubmit={async (input) => {
          const created = await createContact(input);
          setContacts((prev) => [...prev, created]);
          speakIndonesian(`Kontak ${created.name} berhasil disimpan.`, prefs);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.white },
  scrollContent: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 120 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: COLORS.white, fontWeight: "800", fontSize: 15 },
  greeting: { fontSize: 14, fontWeight: "700", color: COLORS.muted },
  modeText: { fontSize: 12, fontWeight: "700", color: COLORS.lavenderDeep },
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
  headline: {
    fontSize: 32,
    lineHeight: 37,
    fontWeight: "800",
    color: COLORS.charcoal,
    marginBottom: 18,
  },
  section: { marginBottom: 20 },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.charcoal,
    marginBottom: 10,
  },
  contactsRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  contactItem: { alignItems: "center", width: 64, gap: 6 },
  addContactBtn: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.lavenderDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  contactCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  contactInitials: { fontSize: 16, fontWeight: "800", color: COLORS.charcoal },
  contactLabel: { fontSize: 12, fontWeight: "700", color: COLORS.charcoal },
  emptyContactPill: {
    backgroundColor: COLORS.bgCanvas,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: "rgba(26,26,26,0.22)",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    maxWidth: 230,
  },
  emptyContactText: { fontSize: 13, fontWeight: "600", color: COLORS.muted },
  stackWrap: { marginBottom: 18, paddingTop: 4 },
  stackLayerBack: {
    height: 18,
    marginHorizontal: 26,
    marginBottom: -10,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    backgroundColor: COLORS.sky,
  },
  stackLayerMid: {
    height: 18,
    marginHorizontal: 13,
    marginBottom: -10,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: COLORS.amber,
  },
  heroCard: {
    minHeight: 268,
    borderRadius: 32,
    backgroundColor: COLORS.lavender,
    padding: 22,
    justifyContent: "space-between",
    elevation: 6,
    shadowColor: COLORS.lavenderDeep,
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  heroTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  heroStatusPill: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  heroStatusText: { color: COLORS.white, fontSize: 12, fontWeight: "700" },
  heroCamBadge: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(26,26,26,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroCenter: { marginVertical: 16, gap: 6 },
  heroTitle: {
    fontSize: 30,
    lineHeight: 34,
    fontWeight: "800",
    color: COLORS.white,
  },
  heroSubtitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: "600",
    color: COLORS.white,
  },
  waveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 36,
    marginTop: 8,
  },
  waveBar: {
    width: 6,
    borderRadius: 999,
    backgroundColor: COLORS.charcoal,
  },
  heroBottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  examplePill: {
    backgroundColor: COLORS.white,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    flexShrink: 1,
  },
  exampleText: { color: COLORS.charcoal, fontSize: 12, fontWeight: "800" },
  heroWhiteBtn: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    elevation: 4,
  },
  cameraBox: {
    height: 180,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: COLORS.charcoal,
    marginBottom: 16,
  },
  cameraHidden: {
    position: "absolute",
    width: 1,
    height: 1,
    opacity: 0.01,
    top: -10,
    left: -10,
  },
  cameraView: { flex: 1 },
  errorCard: {
    backgroundColor: COLORS.amber,
    borderRadius: 24,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  errorHeading: { fontSize: 14, fontWeight: "800", color: COLORS.charcoal },
  errorBody: { fontSize: 13, fontWeight: "600", color: COLORS.charcoal, marginTop: 2 },
  errorSpeakerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
  },
  quickRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  quickBtn: {
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: COLORS.bgCanvas,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  quickBtnText: { fontSize: 13, fontWeight: "700", color: COLORS.charcoal },
  manualCard: {
    backgroundColor: COLORS.bgCanvas,
    borderRadius: 24,
    padding: 16,
    gap: 10,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  manualInput: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: "rgba(26,26,26,0.16)",
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.charcoal,
  },
  manualSubmit: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
  },
  manualSubmitText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
  latestHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  linkText: { fontSize: 14, fontWeight: "700", color: COLORS.lavenderDeep },
  latestCard: {
    backgroundColor: COLORS.sky,
    borderRadius: 28,
    padding: 18,
    gap: 12,
  },
  latestTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  timePill: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  timePillText: { color: COLORS.white, fontSize: 11, fontWeight: "800" },
  catLabel: {
    color: COLORS.charcoal,
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  latestBottom: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
  },
  latestTitle: { fontSize: 20, fontWeight: "800", color: COLORS.charcoal },
  latestBody: { fontSize: 13, fontWeight: "600", color: COLORS.charcoal, marginTop: 4 },
  arrowCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    backgroundColor: COLORS.bgCanvas,
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  emptyTitle: { fontSize: 16, fontWeight: "800", color: COLORS.charcoal },
  emptyBody: { fontSize: 13, fontWeight: "500", color: COLORS.muted, marginTop: 4 },
});
