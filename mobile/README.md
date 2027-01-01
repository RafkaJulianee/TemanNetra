# TemanNetra Mobile (React Native / Expo)

Aplikasi native Android & iOS untuk **TemanNetra** yang terhubung langsung ke backend Next.js (`/api/analyze`, `/api/history`, `/api/contacts`, `/api/status`).

## 1. Jalankan Backend di Laptop (wajib tetap aktif)
Di folder utama `c:\Users\USER\Documents\Netra`:
```powershell
npm run dev
```
Pastikan `.env.local` sudah berisi `GEMINI_API_KEY` (atau biarkan kosong untuk mode simulasi).

## 2. Jalankan Aplikasi Native di HP (Expo Go — paling cepat)
1. Install aplikasi **Expo Go** di HP Anda dari Play Store / App Store.
2. Pastikan **HP dan laptop berada di Wi-Fi yang sama** (atau jalankan `ngrok http 3002` lalu masukkan link HTTPS-nya di menu **Pengaturan** aplikasi).
3. Di terminal baru:
   ```powershell
   cd c:\Users\USER\Documents\Netra\mobile
   npm install --no-audit --no-fund
   npx expo start
   ```
4. **Scan QR code** yang muncul menggunakan aplikasi **Expo Go** di HP Android (atau Kamera di iPhone).

## 3. Build File `.apk` Android Asli (Tanpa Android Studio)
Gunakan **EAS Build** (cloud build Expo):
```powershell
npm install -g eas-cli
eas login
cd c:\Users\USER\Documents\Netra\mobile
eas build --platform android --profile preview
```
Setelah selesai, Expo akan memberi link download file **`.apk`** yang bisa langsung di-install di HP Android mana pun.

## Cara Kerja Suara & Kamera di Mobile
- Mengetuk kartu utama **Ketuk & Tanya AI** merekam pertanyaan suara Bahasa Indonesia dengan `expo-av` dan otomatis berhenti setelah ~1,5 detik jeda hening (atau ketuk lagi jika selesai).
- `expo-camera` langsung memotret 1 frame dari kamera belakang disertai getaran (`expo-haptics`).
- Audio + foto dikirim ke backend `POST /api/analyze`, lalu Gemini 3.5 Flash-Lite memahami suara & gambar sekaligus dan mengembalikan JSON terstruktur.
- Jawaban `ringkasan_suara` langsung dibacakan otomatis oleh `expo-speech` (`id-ID`).
