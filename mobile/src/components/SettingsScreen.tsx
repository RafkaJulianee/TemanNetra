import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SystemStatus, VoicePrefs } from "../types";
import { COLORS } from "../theme";
import {
  DEFAULT_BACKEND_URL,
  fetchStatus,
  getBackendUrl,
  setBackendUrl,
} from "../services/api";
import { speakIndonesian } from "../services/speech";

interface SettingsScreenProps {
  prefs: VoicePrefs;
  onUpdatePrefs: (patch: Partial<VoicePrefs>) => void;
  onBack: () => void;
}

export function SettingsScreen({
  prefs,
  onUpdatePrefs,
  onBack,
}: SettingsScreenProps) {
  const [urlInput, setUrlInput] = useState(DEFAULT_BACKEND_URL);
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const checkServer = async () => {
    setChecking(true);
    setStatusMsg(null);
    try {
      const s = await fetchStatus();
      setStatus(s);
      setStatusMsg(
        s.geminiConfigured
          ? `Terhubung ke Gemini (${s.model}).`
          : "Terhubung ke server (Mode Simulasi: GEMINI_API_KEY belum diisi)."
      );
    } catch (err) {
      setStatus(null);
      setStatusMsg(
        err instanceof Error
          ? err.message
          : "Gagal terhubung. Pastikan server berjalan dan HP satu Wi-Fi atau pakai link ngrok."
      );
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    getBackendUrl().then((saved) => {
      setUrlInput(saved);
      checkServer();
    });
  }, []);

  const handleSaveUrl = async () => {
    const saved = await setBackendUrl(urlInput);
    setUrlInput(saved);
    await checkServer();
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
        <Text style={styles.title}>Pengaturan Suara</Text>
        <View style={{ width: 48 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.statusCard,
            {
              backgroundColor: status?.geminiConfigured
                ? COLORS.sky
                : COLORS.amber,
            },
          ]}
        >
          <View style={styles.statusTop}>
            <Text style={styles.cardTitle}>Status Gemini API</Text>
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {status?.geminiConfigured ? "Online" : status ? "Simulasi" : "Offline"}
              </Text>
            </View>
          </View>
          <Text style={styles.statusBody}>
            {statusMsg || "Memeriksa koneksi ke server TemanNetra..."}
          </Text>
        </View>

        <View style={styles.box}>
          <Text style={styles.cardTitle}>Alamat Server Backend</Text>
          <Text style={styles.helper}>
            Isi IP LAN laptop (satu Wi-Fi) atau link HTTPS ngrok/Vercel.
          </Text>
          <TextInput
            value={urlInput}
            onChangeText={setUrlInput}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="http://192.168.0.110:3002"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
          />
          <Pressable onPress={handleSaveUrl} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>
              {checking ? "Memeriksa..." : "Simpan & Uji Koneksi"}
            </Text>
          </Pressable>
        </View>

        <View style={styles.box}>
          <Text style={styles.cardTitle}>Kecepatan Bicara ({prefs.rate.toFixed(1)}x)</Text>
          <View style={styles.rateRow}>
            {[0.8, 1.0, 1.2, 1.4].map((r) => (
              <Pressable
                key={r}
                onPress={() => onUpdatePrefs({ rate: r })}
                style={[
                  styles.ratePill,
                  Math.abs(prefs.rate - r) < 0.05 && styles.ratePillActive,
                ]}
              >
                <Text
                  style={[
                    styles.rateText,
                    Math.abs(prefs.rate - r) < 0.05 && styles.rateTextActive,
                  ]}
                >
                  {r.toFixed(1)}x
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={() =>
              speakIndonesian(
                "Halo, ini contoh suara TemanNetra dengan pengaturan saat ini.",
                prefs
              )
            }
            style={styles.primaryBtn}
          >
            <Ionicons name="volume-high" size={18} color={COLORS.white} />
            <Text style={styles.primaryBtnText}>Uji Suara</Text>
          </Pressable>
        </View>

        <View style={styles.box}>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Sapaan otomatis saat dibuka</Text>
              <Text style={styles.helper}>Bacakan sapaan siap pakai di Beranda.</Text>
            </View>
            <Switch
              value={prefs.autoGreet}
              onValueChange={(v) => onUpdatePrefs({ autoGreet: v })}
              trackColor={{ true: COLORS.lavenderDeep, false: "#D4D4D8" }}
            />
          </View>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchLabel}>Getaran (Haptic Feedback)</Text>
              <Text style={styles.helper}>Getaran ringan saat mulai merekam & memotret.</Text>
            </View>
            <Switch
              value={prefs.haptics}
              onValueChange={(v) => onUpdatePrefs({ haptics: v })}
              trackColor={{ true: COLORS.lavenderDeep, false: "#D4D4D8" }}
            />
          </View>
        </View>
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
  scrollContent: { paddingHorizontal: 20, paddingBottom: 120, gap: 16 },
  statusCard: { borderRadius: 28, padding: 20, gap: 8 },
  statusTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badge: {
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  badgeText: { color: COLORS.white, fontSize: 12, fontWeight: "800" },
  statusBody: { fontSize: 14, fontWeight: "600", color: COLORS.charcoal },
  box: {
    backgroundColor: COLORS.bgCanvas,
    borderRadius: 28,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    gap: 12,
  },
  cardTitle: { fontSize: 17, fontWeight: "800", color: COLORS.charcoal },
  helper: { fontSize: 12, fontWeight: "500", color: COLORS.muted },
  input: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: COLORS.white,
    borderWidth: 1.5,
    borderColor: "rgba(26,26,26,0.16)",
    paddingHorizontal: 14,
    fontSize: 15,
    color: COLORS.charcoal,
  },
  primaryBtn: {
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: COLORS.charcoal,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: { color: COLORS.white, fontSize: 15, fontWeight: "700" },
  rateRow: { flexDirection: "row", gap: 8 },
  ratePill: {
    flex: 1,
    minHeight: 44,
    borderRadius: 999,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
  },
  ratePillActive: {
    backgroundColor: COLORS.lavenderDeep,
    borderColor: COLORS.lavenderDeep,
  },
  rateText: { fontSize: 14, fontWeight: "800", color: COLORS.charcoal },
  rateTextActive: { color: COLORS.white },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.white,
    borderRadius: 18,
    padding: 14,
  },
  switchLabel: { fontSize: 14, fontWeight: "800", color: COLORS.charcoal },
});
