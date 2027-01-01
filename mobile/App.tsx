import React, { useEffect, useState } from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StyleSheet } from "react-native";
import { AppTab, HistoryRecord, VoicePrefs } from "./src/types";
import { COLORS } from "./src/theme";
import {
  DEFAULT_VOICE_PREFS,
  loadVoicePrefs,
  saveVoicePrefs,
} from "./src/services/speech";
import { HomeScreen } from "./src/components/HomeScreen";
import { HistoryScreen } from "./src/components/HistoryScreen";
import { ResultDetailScreen } from "./src/components/ResultDetailScreen";
import { SettingsScreen } from "./src/components/SettingsScreen";
import { BottomNav } from "./src/components/BottomNav";

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [selectedRecord, setSelectedRecord] = useState<HistoryRecord | null>(null);
  const [autoplayDetail, setAutoplayDetail] = useState(false);
  const [prefs, setPrefs] = useState<VoicePrefs>(DEFAULT_VOICE_PREFS);

  useEffect(() => {
    loadVoicePrefs().then(setPrefs);
  }, []);

  const updatePrefs = (patch: Partial<VoicePrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveVoicePrefs(next);
      return next;
    });
  };

  const openRecord = (record: HistoryRecord, autoplay = false) => {
    setSelectedRecord(record);
    setAutoplayDetail(autoplay);
    setActiveTab("detail");
  };

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <StatusBar style="dark" backgroundColor={COLORS.white} />

        {activeTab === "home" ? (
          <HomeScreen
            prefs={prefs}
            onOpenSettings={() => setActiveTab("settings")}
            onOpenHistory={() => setActiveTab("history")}
            onOpenResult={(rec) => openRecord(rec, false)}
          />
        ) : activeTab === "history" ? (
          <HistoryScreen
            prefs={prefs}
            onBack={() => setActiveTab("home")}
            onSelectRecord={(rec) => openRecord(rec, true)}
          />
        ) : activeTab === "detail" ? (
          <ResultDetailScreen
            record={selectedRecord}
            prefs={prefs}
            autoplay={autoplayDetail}
            onClose={() => setActiveTab("history")}
          />
        ) : (
          <SettingsScreen
            prefs={prefs}
            onUpdatePrefs={updatePrefs}
            onBack={() => setActiveTab("home")}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          onSelect={(tab) => {
            if (tab === "detail") {
              setAutoplayDetail(false);
            }
            setActiveTab(tab);
          }}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
});
