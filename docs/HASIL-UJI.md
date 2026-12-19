# Hasil uji

Semua angka rumah sungguhan diukur pada 19 Desember 2026 di satu rumah, dengan satu HP (Samsung Galaxy A16) dan satu laptop. Angkanya belum tentu berlaku di rumah atau HP lain.

## 1. Simulasi

`npm run akurasi` menjalankan 20 hari terpisah di rumah contoh: 6 ruangan, 4 penghuni rekaan. Tiap hari, model dilatih satu jam sebelum tengah malam lalu dipakai 24 jam.

| Kondisi | Rata-rata | Terendah | Tertinggi |
|---|---|---|---|
| Tanpa titik acuan | 82,1% | 62,8% | 95,4% |
| Dengan satu titik acuan | 97,4% | 96,1% | 98,0% |

Manfaat utama titik acuan adalah hasil yang stabil. Tanpa titik acuan, akurasi naik turun mengikuti pergeseran daya titik akses.

Awalnya angka tanpa titik acuan ditulis 91% dari satu hari simulasi. Uji otomatis di GitHub memakai zona waktu lain, hasilnya jauh lebih rendah, dan dari situ ketahuan bahwa satu hari tidak cukup. Angka bisa sedikit berbeda di zona waktu selain WIB.

Angka ini menguji apakah programnya bekerja, bukan apakah rumah sungguhan akan seakurat itu.

## 2. Ruangan di rumah sungguhan

Uji silang dua lipat, 269 sampel, 5 ruangan: **64%** benar, sedangkan asal tebak 20%.

- Dua ruangan yang paling sering tertukar adalah kamar dan dapur.
- Sebagian sesi direkam berurutan dalam kunjungan yang sama, jadi angka di hari lain bisa lebih rendah.
- Angka ini menilai model saja, sebelum dibantu pelacak. Akurasi pelacak di rumah sungguhan belum diukur.

Dugaan utama kenapa hasilnya jauh di bawah simulasi: Android hanya mengizinkan sekitar 4 pemindaian Wi-Fi tiap 2 menit. Dalam 90 detik, hasil pindai yang benar-benar baru hanya sekitar 3 atau 4, sedangkan simulasi menganggap setiap sampel baru.

## 3. Zona dari router

Sinyal HP yang sama menurut router, jaringan 5 GHz:

| Tempat | Nilai tengah |
|---|---|
| Di bawah router | -54 dBm |
| Dua ruangan di dekatnya | -68 dBm |
| Tiga ruangan yang jauh | -76 sampai -79 dBm |

Ketiga kelompok terpisah, tetapi ruangan di dalam satu kelompok tidak. Karena itu HP tanpa aplikasi hanya ditampilkan sebagai dekat, sedang, atau jauh. Batas untuk 2,4 GHz belum diukur.

Menambahkan angka router sebagai ciri model ruangan tidak membantu: 90,9% menjadi 90,2% pada 132 sampel dari 3 ruangan. Jadi tidak dipakai.

## 4. Orang tanpa HP, lewat Wi-Fi laptop: gagal

Laptop diam, dan router di ruangan sebelah. Satu orang bergantian diam di luar dan berjalan di antara keduanya, tiga putaran. Ambang ditentukan dari dua putaran, lalu diuji di putaran ketiga.

| | Kosong | Berjalan |
|---|---|---|
| Goyangan RSSI | 1,01 dB | 0,93 dB |

Tebakan benar 52%, hampir sama dengan asal tebak. RSSI hanya satu angka kasar. Mendeteksi tubuh perlu data rinci per frekuensi (CSI), yang tidak tersedia di laptop dan aplikasi Android biasa.

Ulangi dengan `node uji/gerak.js` (Windows).

## 5. Orang tanpa HP, lewat sonar laptop: lemah

Speaker memutar nada 18 sampai 20 kHz, dan mikrofon mencari pergeseran Doppler dari orang yang bergerak. Cara ujinya sama dengan nomor 4.

| | Kosong | Berjalan |
|---|---|---|
| Energi Doppler di atas derau | 0,09 dB | 0,44 dB |

Tebakan benar 62%, di bawah batas 80% yang ditetapkan sebelum pengujian. Versi kedua memakai nada lebih kuat dan rentang frekuensi lebih sempit, dan **belum diuji**.

Ulangi di http://localhost:4310/uji-suara.html.

## Pelajaran

1. Satu kali pengukuran bisa kebetulan bagus. Ulangi di kondisi berbeda dan tulis rentangnya.
2. Simulasi yang bagus tidak menjamin hasil nyata. Batasan sistem operasi, dalam hal ini jatah pindai Android, bisa lebih menentukan daripada modelnya.
3. Menetapkan batas lulus sebelum mengukur mencegah hasil lemah dianggap berhasil.
4. Percobaan murah selama 5 menit menghemat pembangunan fitur yang tidak akan bekerja.
