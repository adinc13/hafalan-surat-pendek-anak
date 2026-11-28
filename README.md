# Hafalan Surat Pendek

Web untuk membantu anak menghafal 21 surat pendek (urutan Prioritas, Level 1–3). Putar satu surat atau satu ayat, ulang terus, ulang N kali, sambung bertahap (1, 1–2, 1–3 …), jeda "Giliranmu" untuk menirukan, sembunyikan teks untuk tes hafalan, atur kecepatan.

## Data

`node scripts/build-data.mjs <folder mp3> [nomor surat…]` membuat `src/data/surahs.json` dan menyalin mp3 ke `public/audio/`:

- **Teks Arab & latin:** Kemenag RI (Mushaf Standar Indonesia) lewat equran.id, dicocokkan dengan quran.com huruf per huruf dan harakat pendek per huruf. Beda konvensi tulis (alif kecil, ya' bertitik, letak hamzah) dinormalkan; beda huruf/harakat lain menggagalkan build.
- **Batas ayat:** deteksi jeda hening (ffmpeg). Basmalah di awal rekaman dikenali dengan membandingkan bunyinya ke Al-Fatihah ayat 1, lalu dilewati (hanya Al-Fatihah yang memakai basmalah, sebagai ayat 1). Jeda di tengah ayat digabung berdasarkan panjang teks. Panjang audio tiap ayat harus 0,6–1,6× panjang yang diharapkan.
- Peta khusus per surat bisa ditulis di `src/data/surah-list.json` (contoh: Al-Fatihah ayat 7 = potongan 7 + 8).

## Jalankan

```bash
npm install
npm run dev -- --host
npm test
```

Deploy: push ke `main` (GitHub Actions → GitHub Pages).

## Atribusi

- Teks & latin: Kemenag RI (Lajnah Pentashihan Mushaf Al-Qur'an), via equran.id.
- Huruf: LPMQ Isep Misbah — Kemenag RI.
- Audio: murattal anak (sumber milik pembuatnya).
