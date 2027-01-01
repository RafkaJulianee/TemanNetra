import React from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AppTab } from "../types";
import { COLORS } from "../theme";

interface BottomNavProps {
  activeTab: AppTab;
  onSelect: (tab: AppTab) => void;
}

const ITEMS: Array<{
  tab: AppTab;
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
}> = [
  { tab: "home", icon: "home", label: "Beranda asisten suara" },
  { tab: "history", icon: "time", label: "Riwayat deteksi" },
  { tab: "detail", icon: "eye", label: "Detail hasil terakhir" },
  { tab: "settings", icon: "notifications", label: "Pengaturan suara dan server" },
];

export function BottomNav({ activeTab, onSelect }: BottomNavProps) {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.wrapper,
        { bottom: Math.max(16, insets.bottom + 8) },
      ]}
      pointerEvents="box-none"
    >
      <View style={styles.pill} accessibilityRole="tablist">
        {ITEMS.map((item) => {
          const active = activeTab === item.tab;
          return (
            <Pressable
              key={item.tab}
              onPress={() => onSelect(item.tab)}
              accessibilityRole="tab"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: active }}
              style={({ pressed }) => [
                styles.button,
                active && styles.buttonActive,
                pressed && styles.buttonPressed,
              ]}
            >
              <Ionicons
                name={item.icon}
                size={24}
                color={active ? COLORS.charcoal : COLORS.white}
              />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: COLORS.charcoal,
    borderRadius: 999,
    padding: 8,
    width: 300,
    elevation: 10,
    shadowColor: "#000000",
    shadowOpacity: 0.24,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  button: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonActive: {
    backgroundColor: COLORS.lavender,
  },
  buttonPressed: {
    opacity: 0.85,
  },
});
