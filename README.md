# Denah Hidup

[![Uji](https://github.com/rlfian/denah-hidup/actions/workflows/uji.yml/badge.svg)](https://github.com/rlfian/denah-hidup/actions/workflows/uji.yml)

Denah rumah 3D yang menampilkan perkiraan ruangan tiap penghuni dari sinyal Wi-Fi HP mereka, lengkap dengan log dan putar ulang 24 jam. Tanpa kamera, tanpa layanan cloud, dan tanpa pustaka luar.

> **In English:** a learning project in AIoT. It estimates which room each household member's phone is in from Wi-Fi signal strength, using a Random Forest written from scratch, a floor-plan-aware tracker, a native Android sender, and a 3D wireframe dashboard with 24-hour replay. Zero npm dependencies.

![Putar ulang 24 jam di rumah contoh](docs/gambar/putar-ulang.gif)

*Penghuni di gambar ini rekaan. Mode Simulasi menyala otomatis, jadi proyek ini bisa dicoba tanpa alat apa pun.*

## Coba dalam satu menit

Perlu [Node.js](https://nodejs.org) 22.13 atau lebih baru. Tidak ada yang perlu dipasang dengan `npm install`.

```bash
git clone https://github.com/rlfian/denah-hidup.git
cd denah-hidup
npm start
```

Buka http://localhost:4310. Putar denah dengan tetikus, klik garis waktu untuk kembali ke jam tertentu, atau klik satu kejadian di tab **Log** untuk memutarnya.

## Yang bisa dilakukan

| Sumber | Yang diketahui |
|---|---|
| HP dengan aplikasi Android proyek ini | Perkiraan ruangan, keyakinan, diam atau bergerak |
| HP tanpa aplikasi yang tersambung ke Wi-Fi (router FiberHome HG6045F3) | Tersambung atau tidak, dan zona dekat, sedang, atau jauh dari router |
| HP yang tidak tersambung, atau orang tanpa HP | **Tidak terdeteksi** |

Pose tubuh, titik di dalam ruangan, jalur jalan, dan perabot hanyalah ilustrasi. Yang berasal dari sinyal adalah ruangan, waktu, dan keyakinannya.

## Cara kerja

```mermaid
flowchart LR
  A[HP Android<br>RSSI + gerak] -->|HTTP, token| S[Server Node.js]
  R[Router<br>RSSI tiap HP] --> Z[Zona jarak]
  S --> K[Koreksi dari<br>titik acuan]
  K --> F[Random Forest]
  F --> P[Pelacak sadar denah]
  P --> D[(SQLite<br>7 hari)]
  Z --> D
  D --> V[Dashboard 3D<br>langsung + putar ulang]
```

Tiap ruangan direkam 90 detik untuk melatih model. Setelah itu, tebakan model digabung dengan denah: orang lebih mungkin pindah ke ruangan yang terhubung pintu. Penjelasan lengkap ada di [docs/ARSITEKTUR.md](docs/ARSITEKTUR.md).

## Hasil ukur

| Pengujian | Hasil |
|---|---|
| Simulasi 20 hari, 6 ruangan, tanpa titik acuan | rata-rata 82,1% (62,8–95,4%) |
| Simulasi yang sama, satu HP diam sebagai titik acuan | rata-rata 97,4% (96,1–98,0%) |
| **Rumah sungguhan**, 5 ruangan, uji silang 269 sampel | **64%** (asal tebak 20%) |
| Mendeteksi orang tanpa HP dari RSSI laptop | Gagal: 52% (asal tebak 50%) |
| Mendeteksi orang tanpa HP dengan sonar laptop | Lemah: 62% (asal tebak 50%) |

Selisih antara simulasi dan rumah sungguhan adalah pelajaran terpenting proyek ini. Cara mengukur dan percobaan yang gagal dibahas di [docs/HASIL-UJI.md](docs/HASIL-UJI.md).

## Bukan alat keamanan

Yang dilacak adalah HP, bukan orang. **Orang asing yang masuk rumah tidak akan terlihat**, jadi jangan memakai proyek ini sebagai pengganti CCTV atau alarm.

## Dokumentasi

| Dokumen | Isi |
|---|---|
| [Panduan](docs/PANDUAN.md) | Memakai data nyata: denah, aplikasi Android, kalibrasi, router, pemecahan masalah |
| [Arsitektur](docs/ARSITEKTUR.md) | Alur data, model, pelacak, struktur folder |
| [Hasil uji](docs/HASIL-UJI.md) | Angka, cara mengukur, percobaan yang gagal |
| [API](docs/API.md) | Semua jalur HTTP dan formatnya |
| [Privasi dan keamanan](docs/PRIVASI-KEAMANAN.md) | Persetujuan, data yang disimpan, risiko yang tersisa |

## Pengujian

```bash
npm test          # model, pelacak, penyimpanan, server, dan login router tiruan
npm run akurasi   # mengulang angka simulasi di atas
```

## Langkah berikutnya

- Menaikkan akurasi nyata dengan rekaman di jam berbeda dan titik acuan sungguhan
- Mengukur ESP32 (CSI) untuk mendeteksi gerakan tanpa HP
- Memindahkan server ke alat yang selalu menyala, supaya riwayat tidak terputus

## Lisensi

[MIT](LICENSE) © 2026 Rio Alfian. Dikerjakan dengan bantuan [Claude Code](https://claude.com/claude-code).
