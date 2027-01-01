# TemanNetra

Aplikasi full-stack mobile-first (Next.js App Router + PWA) sebagai asisten visual berbasis suara dan kamera untuk penyandang tunanetra dan low-vision.

## Fitur Utama

1. **Layar Utama (`/`)**
   - Sapaan suara otomatis dalam Bahasa Indonesia (`id-ID`): *"TemanNetra siap. Ketuk kartu utama untuk mulai bertanya."*
   - Kartu utama Lavender Purple bertumpuk yang seluruh areanya adalah tombol aksesibel (`aria-label` lengkap).
   - Alur otomatis: **Mendengarkan** (STT `id-ID`, berhenti setelah ~1,5 detik jeda) → **Mengambil Foto** (kamera belakang, JPEG ~720p, bunyi beep + getaran) → **Menganalisis** (`POST /api/analyze`) → **Membacakan Jawaban** (TTS `id-ID` otomatis).
   - Input teks manual cadangan untuk pengujian di browser yang belum mendukung Web Speech Recognition.
   - Kontak darurat & keluarga dengan tombol `+` dan panggilan cepat `tel:`.

2. **Layar Riwayat Deteksi (`/riwayat`)**
   - Pemilih hari horizontal (`Semua`, `Sen` sampai `Min`).
   - Timeline vertikal dengan pill waktu gelap untuk deteksi terbaru dan kartu pastel (Magenta Pink, Soft Amber, Sky Blue).
   - Tombol **Dengar** langsung atau ketuk kartu untuk membuka detail hasil dan memutar ulang suara.

3. **Layar Detail Hasil (`/hasil/[id]`)**
   - Pill waktu dan status (`Terdeteksi Online` atau `Mode Simulasi`).
   - Badge indikator objek terdeteksi.
   - Tumpukan kartu pastel vertikal **Rincian Posisi & Jarak**.
   - Tombol putar ulang / hentikan suara di header dan kotak ringkasan.

4. **Layar Pengaturan Suara (`/pengaturan`)**
   - Pengaturan kecepatan bicara, nada suara, sapaan otomatis, efek beep, dan getaran haptik.
   - Status koneksi backend Gemini Vision API (`online` vs `simulasi`).
   - Uji pratinjau kamera belakang.

## Struktur Folder

- `src/app/` — Halaman Next.js App Router & endpoint backend API (`/api/analyze`, `/api/history`, `/api/contacts`, `/api/status`).
- `src/components/` — Komponen antarmuka modular (`HomeAssistant`, `HistoryTimeline`, `ResultDetail`, `SettingsPanel`, `BottomNav`, `ContactModal`, `VoiceProvider`).
- `src/services/` — Layanan client untuk suara (`speech.ts`), kamera (`camera.ts`), beep & haptik (`feedback.ts`), serta pemanggil API (`api.ts`).
- `src/lib/` — Skema data (`types.ts`), penyimpanan JSON lokal (`storage.ts`), dan integrasi Gemini Vision API dengan mode simulasi (`gemini.ts`).
- `public/` — `manifest.webmanifest`, service worker `sw.js`, dan ikon PWA.

## Menjalankan Proyek

1. Pasang dependensi:
   ```bash
   npm install
   ```

2. Buat file `.env.local` (atau `.env`) dari `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
   Isi `GEMINI_API_KEY` dengan kunci API dari Google AI Studio agar `/api/analyze` memanggil model multimodal Gemini (`gemini-3.5-flash-lite` secara default).
   Jika `GEMINI_API_KEY` dibiarkan kosong, backend otomatis berjalan dalam **mode simulasi** sehingga seluruh alur suara, kamera, riwayat, dan tampilan tetap dapat diuji.

3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000`.

> **Catatan perangkat mobile:** Akses kamera dan mikrofon browser membutuhkan konteks aman (`localhost` atau `HTTPS`).
