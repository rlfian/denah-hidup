# Panduan memakai data nyata

Baca [Privasi dan keamanan](PRIVASI-KEAMANAN.md) dulu. Setiap pemilik HP harus tahu dan setuju.

## 1. Gambar denah rumahmu

Salin `denah-contoh.json` menjadi `denah.json`, lalu ubah isinya. Satuannya meter, dan titik (0,0) ada di pojok depan rumah. Berkas ini tidak ikut Git karena berisi tata letak rumah.

| Bagian | Isi |
|---|---|
| `ruangan` | `id`, `nama`, pojok `x` `y`, ukuran `w` `h`, `warna` |
| `pintu` | Dua ruangan yang terhubung (`a`, `b`) dan letaknya. Pintu keluar memakai `"luar"`. `lebar` boleh diisi |
| `titik` | Tempat sosok berdiri di tiap ruangan. Tambahkan `"duduk"` untuk pose duduk |
| `perabot` | Kotak hiasan: letak, ukuran `w` `d`, tinggi `t` |
| `router` | Letak router dan tingginya |

Pilihan untuk ruangan: `"terbuka": true` untuk teras tanpa dinding, dan `"privat": true` supaya HP tanpa aplikasi tidak digambar di sana.

## 2. Nyalakan server untuk HP

```bash
npm run lan
```

Kalau Windows Firewall bertanya, izinkan hanya untuk jaringan **Private**. Dashboard tetap hanya bisa dibuka dari komputer server.

Di Windows, `Buka Denah Hidup.cmd` melakukan hal yang sama.

## 3. Pasang aplikasi Android

Perlu Android SDK (build-tools 36.0.0 dan platform 36), Java 11 ke atas, Python, dan Git Bash.

```bash
bash android/rakit.sh
adb install android/hasil/denah-hidup.apk
```

1. Di dashboard, buka **Data nyata → Perangkat → Tambah perangkat**, lalu catat kode 6 angka.
2. Di HP, isi alamat server yang tertulis di tab Perangkat, isi kodenya, centang persetujuan, lalu tekan **Pasangkan**.
3. Tekan **Mulai mengirim** dan izinkan lokasi akurat. Android mewajibkannya untuk membaca sinyal Wi-Fi.

## 4. Rekam tiap ruangan

1. Masuk ke ruangan dan tunggu 30 detik, supaya hasil pindai dari ruangan sebelumnya tidak ikut tercatat.
2. Pilih nama ruangannya, lalu tekan **Rekam 90 detik**.
3. Berjalan pelan mengelilingi ruangan dengan layar menyala.
4. Ulangi minimal 2 kali per ruangan, sebaiknya di jam yang berbeda.

Model dilatih ulang sendiri setiap rekaman selesai. Sosok baru muncul setelah ada minimal 2 ruangan. Ruangan yang belum direkam akan ditebak sebagai ruangan lain.

## 5. Titik acuan (disarankan)

Saat menambah perangkat, centang **Perangkat ini diam di tempat**. Letakkan HP bekas di tempat tetap yang tercolok listrik, lalu rekam sekali.

## 6. HP tanpa aplikasi (pilihan)

Hanya untuk router FiberHome HG6045F3. Router lain belum didukung.

1. Salin `.env.example` menjadi `.env`, lalu isi `ROUTER_USER` dan `ROUTER_PASS`.
2. Daftar HP muncul di tab Perangkat dalam sekitar 10 detik.
3. Klik **Beri nama** untuk HP yang pemiliknya setuju. Untuk HP yang sudah memakai aplikasi, pilih namanya di **Milik** supaya tidak muncul dua kali.

![HP tanpa aplikasi digambar di lingkar jarak dari router](gambar/hp-tersambung.png)

*Data contoh dari router tiruan. Letak sosok di lingkar itu ilustrasi.*

## Pemecahan masalah

| Gejala | Yang dicoba |
|---|---|
| Aplikasi: "Server tidak terjangkau" | Pastikan satu Wi-Fi, server dinyalakan dengan `npm run lan`, dan firewall mengizinkan Node |
| Aplikasi: "Wi-Fi tidak terbaca" | Nyalakan Wi-Fi dan Lokasi di HP |
| Sinyal diterima, tetapi sosok tidak muncul | Rekam minimal 2 ruangan |
| Sering tampak "tidak terdeteksi" | Kecualikan aplikasi dari penghemat baterai HP |
| "Nama atau kata sandi router salah" | Perbaiki `.env` lalu simpan. Server sengaja tidak mencoba berulang supaya akun tidak terkunci |
| Port 4310 sudah dipakai | Jalankan dengan port lain, misalnya `PORT=4320 npm start` |

## Variabel lingkungan

| Nama | Bawaan | Guna |
|---|---|---|
| `PORT` | `4310` | Port server |
| `DENAH_DATA` | `data/` | Folder basis data |
| `DENAH_PETA` | `denah.json`, atau `denah-contoh.json` kalau tidak ada | Berkas denah, relatif terhadap folder proyek |
| `DENAH_ENV` | `.env` | Berkas login router |
