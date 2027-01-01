import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ContactRecord } from "../types";
import { COLORS, CONTACT_COLORS } from "../theme";

interface ContactModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (input: {
    name: string;
    relation: string;
    phone: string;
    color: ContactRecord["color"];
  }) => Promise<void>;
}

const COLOR_LIST: Array<{ value: ContactRecord["color"]; label: string }> = [
  { value: "lavender", label: "Ungu" },
  { value: "sky", label: "Biru" },
  { value: "amber", label: "Kuning" },
  { value: "magenta", label: "Merah muda" },
];

export function ContactModal({ visible, onClose, onSubmit }: ContactModalProps) {
  const [name, setName] = useState("");
  const [relation, setRelation] = useState("Keluarga");
  const [phone, setPhone] = useState("");
  const [color, setColor] = useState<ContactRecord["color"]>("lavender");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError(null);
    if (!name.trim()) {
      setError("Masukkan nama kontak keluarga.");
      return;
    }
    if (!phone.trim()) {
      setError("Masukkan nomor telepon kontak.");
      return;
    }
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        relation: relation.trim() || "Keluarga",
        phone: phone.trim(),
        color,
      });
      setName("");
      setRelation("Keluarga");
      setPhone("");
      setColor("lavender");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan kontak.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Tambah Kontak Darurat</Text>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Tutup tambah kontak"
              style={styles.closeBtn}
            >
              <Ionicons name="close" size={22} color={COLORS.charcoal} />
            </Pressable>
          </View>

          <Text style={styles.label}>Nama Kontak</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Contoh: Ibu atau Kakak"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
            accessibilityLabel="Nama kontak"
          />

          <Text style={styles.label}>Hubungan</Text>
          <TextInput
            value={relation}
            onChangeText={setRelation}
            placeholder="Keluarga, Sahabat, atau Pendamping"
            placeholderTextColor={COLORS.muted}
            style={styles.input}
            accessibilityLabel="Hubungan dengan kontak"
          />

          <Text style={styles.label}>Nomor Telepon</Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="08xxxxxxxxxx"
            placeholderTextColor={COLORS.muted}
            keyboardType="phone-pad"
            style={styles.input}
            accessibilityLabel="Nomor telepon kontak"
          />

          <Text style={styles.label}>Warna Avatar</Text>
          <View style={styles.colorRow}>
            {COLOR_LIST.map((opt) => {
              const selected = color === opt.value;
              return (
                <Pressable
                  key={opt.value}
                  onPress={() => setColor(opt.value)}
                  accessibilityRole="button"
                  accessibilityLabel={`Warna ${opt.label}`}
                  accessibilityState={{ selected }}
                  style={[
                    styles.swatch,
                    { backgroundColor: CONTACT_COLORS[opt.value] },
                    selected && styles.swatchSelected,
                  ]}
                />
              );
            })}
          </View>

          {error ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              onPress={onClose}
              style={styles.cancelBtn}
              accessibilityRole="button"
            >
              <Text style={styles.cancelText}>Batal</Text>
            </Pressable>
            <Pressable
              onPress={handleSave}
              disabled={saving}
              style={styles.saveBtn}
              accessibilityRole="button"
            >
              <Text style={styles.saveText}>
                {saving ? "Menyimpan..." : "Simpan"}
              </Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(26,26,26,0.55)",
    justifyContent: "flex-end",
    padding: 16,
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderRadius: 28,
    padding: 20,
    gap: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.charcoal,
  },
  closeBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.bgCanvas,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.charcoal,
    marginTop: 4,
  },
  input: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "rgba(26,26,26,0.16)",
    backgroundColor: COLORS.bgCanvas,
    paddingHorizontal: 14,
    fontSize: 16,
    color: COLORS.charcoal,
  },
  colorRow: {
    flexDirection: "row",
    gap: 12,
    marginVertical: 6,
  },
  swatch: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  swatchSelected: {
    borderWidth: 3,
    borderColor: COLORS.charcoal,
  },
  errorBox: {
    backgroundColor: COLORS.dangerBg,
    borderRadius: 14,
    padding: 10,
    marginTop: 4,
  },
  errorText: {
    color: COLORS.dangerText,
    fontSize: 13,
    fontWeight: "700",
  },
  actions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
  },
  cancelBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 999,
    backgroundColor: COLORS.bgCanvas,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.charcoal,
  },
  saveBtn: {
    flex: 1,
    minHeight: 50,
    borderRadius: 999,
    backgroundColor: COLORS.charcoal,
    alignItems: "center",
    justifyContent: "center",
  },
  saveText: {
    fontSize: 16,
    fontWeight: "700",
    color: COLORS.white,
  },
});
