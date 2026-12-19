# Arsitektur

## Alur data

1. **Aplikasi Android** membaca kekuatan sinyal (RSSI) semua titik akses di sekitar dan gerak HP, lalu mengirimnya tiap sekitar 8 detik.
2. **Server** mengganti alamat titik akses (BSSID) dengan hash bergaram, lalu mengoreksi sinyalnya memakai perangkat acuan.
3. **Random Forest** menghasilkan peluang untuk tiap ruangan.
4. **Pelacak** menggabungkan peluang itu dengan posisi sebelumnya dan letak pintu.
5. **SQLite** menyimpan segmen: siapa, ruangan mana, dari jam berapa sampai jam berapa.
6. **Dashboard** menerima keadaan terbaru lewat Server-Sent Events dan mengambil riwayat lewat HTTP.

Mode Simulasi memakai mesin yang sama persis. Yang diganti hanya sumber sinyalnya: model rambat dengan jarak, dinding, derau, dan pergeseran daya titik akses.

![Dashboard dengan rumah contoh](gambar/dashboard.png)

## Model ruangan (`server/ml.js`)

- Ciri: RSSI tiap titik akses. Yang tidak terdengar diisi -100 dBm.
- Maksimal 30 titik akses dipilih dari yang paling sering terdengar.
- 45 pohon, kedalaman maksimal 10, ditulis dari nol. Data dan benih yang sama selalu memberi hasil yang sama.
- Uji silang menahan **satu sesi rekaman utuh**, bukan sampel acak. Sampel yang berurutan hampir kembar, jadi membaginya secara acak akan memberi angka yang terlalu bagus.

## Titik acuan (`server/pelacak.js`)

Daya pancar titik akses bisa berubah sendiri. HP yang diam di satu tempat mencatat perubahan itu, lalu selisihnya dikurangkan dari sinyal HP lain (paling banyak 12 dB).

## Pelacak sadar denah (`server/pelacak.js`)

Filter Bayes sederhana. Peluang tiap ruangan mengalir ke ruangan tetangga lewat pintu, lalu dikalikan dengan tebakan model. Orang baru dianggap pindah kalau keyakinannya di atas 80% atau tebakan yang sama menang dua kali, supaya sosok tidak melompat-lompat.

Perangkat yang diam lebih dari 3 menit ditandai tidak terdeteksi.

## HP tanpa aplikasi (`server/router.js`)

Router FiberHome HG6045F3 menyimpan RSSI tiap HP yang tersambung. Server masuk dengan akun yang diisi pengguna dan membaca daftar itu tiap sekitar 10 detik. RSSI dihaluskan, lalu dibagi ke tiga zona dengan jeda 3 dB supaya tidak bolak-balik.

Kalau router tidak terbaca, riwayat mencatat "tidak ada data", bukan "pergi".

## Tampilan 3D (`public/`)

Digambar dengan Canvas 2D dan proyeksi perspektif sendiri, tanpa three.js. Tubuh manusia disusun dari irisan melingkar. Makin rendah keyakinan model, makin jarang garisnya.

Saat seseorang pindah ruangan, sosoknya berjalan lewat pintu dengan rute terpendek di denah.

## Struktur folder

| Folder | Isi |
|---|---|
| `server/` | HTTP, model, pelacak, penyimpanan, simulasi, router |
| `public/` | Dashboard dan halaman uji sonar |
| `android/` | Aplikasi pengirim (Java), dirakit tanpa Gradle |
| `pengirim/` | Laptop Windows sebagai sumber sinyal |
| `uji/` | Uji otomatis dan alat ukur |
| `denah-contoh.json` | Rumah contoh |

## Keputusan rancangan

| Keputusan | Alasan | Akibat |
|---|---|---|
| Tanpa pustaka npm | Semua bagian bisa dipelajari, dan tidak ada pemasangan | Lebih banyak kode yang harus dirawat sendiri |
| `node:sqlite` | Sudah ada di Node.js | Perlu Node.js 22.13 ke atas |
| Random Forest, bukan jaringan saraf | Datanya hanya ratusan sampel | Tidak menangkap pola urutan waktu; itu tugas pelacak |
| Menyimpan segmen, bukan sinyal mentah | Riwayat kecil dan lebih sedikit data pribadi | Riwayat lama tidak bisa ditebak ulang dengan model baru |
