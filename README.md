# GYNARA WORKSPACE

Web app ruang kerja pribadi dengan **To-Do List**, **Wishlist**, dan **Spotify Music Player**.

## Cara Menjalankan Aplikasi
1. Buka folder `gynara-workspace`.
2. Klik dua kali file `start-gynara.bat`, **atau** jalankan di terminal:
   ```powershell
   python -m http.server 5173 --bind 127.0.0.1
   ```
3. Buka browser dan kunjungi `http://127.0.0.1:5173/`.

## Cara Menghubungkan Spotify
1. Buka [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) dan login dengan akun Spotify Anda.
2. Klik **Create app**.
3. Isi **App name** (misal: `GYNARA WORKSPACE`) dan **App description**.
4. Pada bagian **Redirect URI**, masukkan:
   `http://127.0.0.1:5173/`
   lalu klik **Add**.
5. Centang **Web API** dan **Web Playback SDK**, lalu klik **Save**.
6. Masuk ke **Settings** aplikasi Anda dan salin **Client ID**.
7. Tempel **Client ID** ke kolom di panel **Spotify Music** pada GYNARA WORKSPACE, lalu klik **Login dengan Spotify**.

> **Catatan:** Pemutaran musik langsung di browser (Web Playback SDK) membutuhkan akun **Spotify Premium**.
