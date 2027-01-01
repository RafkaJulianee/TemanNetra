import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system";

export interface ActiveRecordingController {
  stopAndEncode: () => Promise<{ base64: string; mimeType: string } | null>;
  cancel: () => Promise<void>;
}

const SILENCE_THRESHOLD_DB = -42;
const SILENCE_DURATION_MS = 1500;
const MAX_RECORDING_MS = 12000;

export async function startVoiceRecording(options: {
  onAutoSilence: () => void;
  onLevel?: (normalized: number) => void;
}): Promise<ActiveRecordingController> {
  const permission = await Audio.requestPermissionsAsync();
  if (!permission.granted) {
    throw new Error(
      "Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan HP agar TemanNetra bisa mendengar suara Anda."
    );
  }

  await Audio.setAudioModeAsync({
    allowsRecordingIOS: true,
    playsInSilentModeIOS: true,
    staysActiveInBackground: false,
  });

  const recording = new Audio.Recording();
  await recording.prepareToRecordAsync({
    ...Audio.RecordingOptionsPresets.LOW_QUALITY,
    isMeteringEnabled: true,
    android: {
      extension: ".m4a",
      outputFormat: Audio.AndroidOutputFormat.MPEG_4,
      audioEncoder: Audio.AndroidAudioEncoder.AAC,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 32000,
    },
    ios: {
      extension: ".m4a",
      outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
      audioQuality: Audio.IOSAudioQuality.LOW,
      sampleRate: 16000,
      numberOfChannels: 1,
      bitRate: 32000,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
    web: {
      mimeType: "audio/webm",
      bitsPerSecond: 32000,
    },
  });

  let detectedSpeech = false;
  let silenceStartedAt: number | null = null;
  let stopped = false;

  recording.setProgressUpdateInterval(200);
  recording.setOnRecordingStatusUpdate((status) => {
    if (stopped || !status.isRecording) return;

    if (status.durationMillis >= MAX_RECORDING_MS) {
      options.onAutoSilence();
      return;
    }

    if (typeof status.metering === "number") {
      const db = status.metering;
      const level = Math.max(0, Math.min(1, (db + 60) / 50));
      options.onLevel?.(level);

      if (db > SILENCE_THRESHOLD_DB) {
        detectedSpeech = true;
        silenceStartedAt = null;
      } else if (detectedSpeech && status.durationMillis > 700) {
        if (silenceStartedAt === null) {
          silenceStartedAt = Date.now();
        } else if (Date.now() - silenceStartedAt >= SILENCE_DURATION_MS) {
          options.onAutoSilence();
        }
      }
    }
  });

  await recording.startAsync();

  const restorePlaybackMode = async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
    } catch {
      // Ignore
    }
  };

  return {
    stopAndEncode: async () => {
      if (stopped) return null;
      stopped = true;
      try {
        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        await restorePlaybackMode();
        if (!uri) return null;
        const base64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
        return { base64, mimeType: "audio/m4a" };
      } catch {
        await restorePlaybackMode();
        return null;
      }
    },
    cancel: async () => {
      if (stopped) return;
      stopped = true;
      try {
        await recording.stopAndUnloadAsync();
      } catch {
        // Ignore
      }
      await restorePlaybackMode();
    },
  };
}
