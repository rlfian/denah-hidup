# API

Semua isi memakai JSON. Galat dijawab dengan `{ "galat": "penjelasan" }` dan kode HTTP yang sesuai. Ukuran badan maksimal 64 KB.

## Jalur perangkat

Bisa diakses dari jaringan rumah kalau server dijalankan dengan `--lan`. Selain `pasang`, semuanya perlu kepala `Authorization: Bearer <token>`.

| Jalur | Badan | Jawaban |
|---|---|---|
| `POST /api/pasang` | `{ "kode": "123456" }` | `{ token, nama, acuan }`. Kode berlaku 10 menit dan sekali pakai |
| `GET /api/ruangan` | – | `{ nama, jeda, acuan, ruangan: [{ id, nama }] }` |
| `POST /api/kirim` | `{ "sinyal": [["aa:bb:cc:dd:ee:ff", -60]], "gerak": 0.2 }` | `{ ruangan, yakin, aktivitas, rekam }`, atau `{ jeda: true }` |
| `POST /api/kalibrasi` | `{ "ruangan": "dapur", "detik": 90 }` | `{ detik, ruangan }` |
| `POST /api/jeda-saya` | `{ "jeda": true }` | `{ jeda }` |

`sinyal` berisi 1 sampai 80 pasangan alamat titik akses dan RSSI (-120 sampai 0). `gerak` adalah simpangan baku percepatan dalam m/s².

## Jalur dashboard

Hanya dijawab kalau dibuka dari komputer server lewat `localhost` atau `127.0.0.1`. Parameter `mode` berisi `nyata` atau `simulasi` (bawaan).

| Jalur | Guna |
|---|---|
| `GET /api/denah` | Denah, alamat LAN, dan lama penyimpanan |
| `GET /api/keadaan?mode=` | Keadaan terbaru semua penghuni |
| `GET /api/arus?mode=` | Keadaan yang sama sebagai Server-Sent Events |
| `GET /api/riwayat?mode=&dari=&sampai=` | Segmen di antara dua waktu (milidetik), maksimal 8 hari |
| `GET /api/akurasi?mode=` | Hasil uji silang |
| `GET /api/rekam` | Rekaman ruangan yang sedang berjalan |
| `POST /api/penghuni` | `{ nama, acuan, setuju: true }`, menghasilkan kode pemasangan |
| `POST /api/wifi` | `{ id, nama, setuju: true }`, memberi nama HP tersambung. `milik` mengaitkannya ke penghuni yang memakai aplikasi |
| `POST /api/kode` | `{ id }`, membuat kode baru |
| `POST /api/jeda` | `{ id, jeda }` |
| `POST /api/hapus` | `{ id }`, menghapus perangkat beserta riwayat dan rekamannya |
| `POST /api/rekam` | `{ id, ruangan, detik }` |
| `POST /api/uji-suara` | Menyimpan ringkasan uji sonar |

## Nilai `ruangan`

Selain `id` dari denah: `luar` (tidak terdeteksi), `jeda`, `belum` (belum ada data atau model), `acuan`, serta `z-dekat`, `z-sedang`, dan `z-jauh` untuk HP tanpa aplikasi.
