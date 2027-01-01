export interface CapturedFrame {
  imageDataUrl: string; // ~720p JPEG for /api/analyze
  thumbnailDataUrl: string; // compact preview stored in history
  width: number;
  height: number;
  brightness: number; // 0 (pitch black) .. 255 (bright white)
  isDark: boolean;
}

const DARK_BRIGHTNESS_THRESHOLD = 55;

export async function startRearCamera(videoEl: HTMLVideoElement): Promise<MediaStream> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Perangkat atau browser ini tidak mendukung akses kamera.");
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
      audio: false,
    });
    videoEl.srcObject = stream;
    videoEl.playsInline = true;
    videoEl.muted = true;
    await videoEl.play();
    return stream;
  } catch (err) {
    const name = err instanceof Error ? err.name : "";
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      throw new Error(
        "Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser agar TemanNetra dapat melihat sekitar."
      );
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      throw new Error("Kamera tidak ditemukan pada perangkat ini.");
    }
    throw new Error("Gagal membuka kamera belakang. Pastikan tidak sedang dipakai aplikasi lain.");
  }
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => track.stop());
}

export async function setTorchEnabled(
  stream: MediaStream | null,
  enabled: boolean
): Promise<boolean> {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.applyConstraints !== "function") return false;

  try {
    const capabilities =
      typeof track.getCapabilities === "function"
        ? (track.getCapabilities() as { torch?: boolean })
        : {};
    if (!capabilities.torch) return false;

    await track.applyConstraints({
      advanced: [{ torch: enabled } as MediaTrackConstraintSet],
    });
    return true;
  } catch {
    return false;
  }
}

export function isTorchSupported(stream: MediaStream | null): boolean {
  if (!stream) return false;
  const track = stream.getVideoTracks()[0];
  if (!track || typeof track.getCapabilities !== "function") return false;
  const capabilities = track.getCapabilities() as { torch?: boolean };
  return Boolean(capabilities.torch);
}

function estimateCanvasBrightness(canvas: HTMLCanvasElement): number {
  const sampleCanvas = document.createElement("canvas");
  sampleCanvas.width = 48;
  sampleCanvas.height = 36;
  const sctx = sampleCanvas.getContext("2d");
  if (!sctx) return 128;

  sctx.drawImage(canvas, 0, 0, 48, 36);
  const { data } = sctx.getImageData(0, 0, 48, 36);
  let total = 0;
  const pixels = data.length / 4;
  for (let i = 0; i < data.length; i += 4) {
    total += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
  }
  return pixels > 0 ? Math.round(total / pixels) : 128;
}

function waitForFrame(videoEl: HTMLVideoElement, timeoutMs = 2000): Promise<void> {
  return new Promise((resolve) => {
    if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
      window.setTimeout(resolve, 180);
      return;
    }
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      window.setTimeout(resolve, 180);
    };
    videoEl.addEventListener("loadeddata", done, { once: true });
    videoEl.addEventListener("canplay", done, { once: true });
    window.setTimeout(done, timeoutMs);
  });
}

export function snapshotVideoFrame(videoEl: HTMLVideoElement, maxEdge = 1280): CapturedFrame {
  const srcW = videoEl.videoWidth || 1280;
  const srcH = videoEl.videoHeight || 720;

  const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
  const width = Math.max(320, Math.round(srcW * scale));
  const height = Math.max(240, Math.round(srcH * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Gagal memproses gambar dari kamera.");
  }
  ctx.drawImage(videoEl, 0, 0, width, height);

  const brightness = estimateCanvasBrightness(canvas);
  const imageDataUrl = canvas.toDataURL("image/jpeg", 0.72);

  const thumbScale = Math.min(1, 320 / Math.max(width, height));
  const thumbCanvas = document.createElement("canvas");
  thumbCanvas.width = Math.max(120, Math.round(width * thumbScale));
  thumbCanvas.height = Math.max(90, Math.round(height * thumbScale));
  const thumbCtx = thumbCanvas.getContext("2d");
  let thumbnailDataUrl = "";
  if (thumbCtx) {
    thumbCtx.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height);
    thumbnailDataUrl = thumbCanvas.toDataURL("image/jpeg", 0.55);
  }

  return {
    imageDataUrl,
    thumbnailDataUrl,
    width,
    height,
    brightness,
    isDark: brightness < DARK_BRIGHTNESS_THRESHOLD,
  };
}

export async function captureRearCameraFrame(
  videoEl: HTMLVideoElement,
  existingStream?: MediaStream | null
): Promise<CapturedFrame & { torchAutoEnabled: boolean }> {
  let ownedStream: MediaStream | null = null;
  let torchAutoEnabled = false;

  try {
    const activeStream = existingStream || (videoEl.srcObject as MediaStream | null);
    if (!activeStream) {
      ownedStream = await startRearCamera(videoEl);
    }

    await waitForFrame(videoEl);
    let frame = snapshotVideoFrame(videoEl, 1280);

    // Auto-enable torch when environment is dark and re-snap once
    const targetStream = ownedStream || existingStream || (videoEl.srcObject as MediaStream | null);
    if (frame.isDark && targetStream) {
      const turnedOn = await setTorchEnabled(targetStream, true);
      if (turnedOn) {
        torchAutoEnabled = true;
        await new Promise((r) => window.setTimeout(r, 380));
        frame = snapshotVideoFrame(videoEl, 1280);
      }
    }

    return { ...frame, torchAutoEnabled };
  } finally {
    if (ownedStream) {
      await setTorchEnabled(ownedStream, false);
      stopCameraStream(ownedStream);
      videoEl.srcObject = null;
    }
  }
}
