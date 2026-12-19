# Privasi dan keamanan

## Aturan memakai

- Pasang aplikasi atau beri nama HP **hanya kalau pemiliknya tahu dan setuju**. Memantau orang diam-diam merugikan mereka dan bisa melanggar hukum.
- Siapa pun boleh berhenti kapan saja: lewat tombol jeda atau berhenti di HP, atau minta dihapus dari dashboard.
- Pertimbangkan untuk tidak merekam kamar mandi dan kamar tidur orang lain.
- Jangan memakainya sebagai alat keamanan. Orang tanpa HP yang terdaftar tidak terlihat.

## Data yang disimpan

Semuanya ada di folder `data/` pada komputer server. Tidak ada yang dikirim ke internet.

| Data | Bentuk | Lama |
|---|---|---|
| Riwayat ruangan | Nama, ruangan, jam mulai dan selesai | 7 hari |
| Rekaman kalibrasi | Sinyal per ruangan | Sampai perangkat dihapus |
| Alamat titik akses dan HP | Hash bergaram, bukan alamat asli | Sampai perangkat dihapus |
| Token HP | Hash SHA-256 | Sampai perangkat dihapus |
| HP tersambung yang belum diberi nama | Hanya di memori, tampil di dashboard | Hilang 3 menit setelah HP terputus |

Uji sonar memakai mikrofon di peramban. Suaranya tidak direkam atau disimpan, hanya angka ringkasannya.

## Perlindungan

- Tanpa `--lan`, server hanya mendengarkan di `127.0.0.1`.
- Dengan `--lan`, jaringan rumah hanya bisa memakai jalur perangkat. Dashboard menolak permintaan dari komputer lain, kepala `Host` asing, dan `Origin` asing.
- Kode pemasangan 6 angka berlaku 10 menit, sekali pakai, dan dibatasi 10 percobaan salah per menit.
- Aplikasi Android selalu menampilkan notifikasi saat mengirim dan menolak alamat di luar jaringan lokal.
- Login router dibaca dari `.env`, tidak dicatat, dan hanya dikirim ke alamat jaringan lokal. Server hanya masuk dan membaca daftar perangkat.

## Risiko yang tersisa

- **HTTP tanpa enkripsi.** Orang di Wi-Fi yang sama bisa menyadap kiriman HP, termasuk tokennya. Pakai hanya di Wi-Fi berkata sandi.
- **Basis data tidak dienkripsi.** Siapa pun yang bisa membuka akun komputer server bisa membaca riwayatnya.
- **`.env` berisi akses ke router.** Jangan dibagikan atau diunggah.
- **Login router tidak benar-benar terlindungi.** Router mengirim kunci enkripsinya lewat HTTP biasa, jadi penyadap di jaringan yang sama bisa membuka kata sandinya. Ini bawaan router.
- **APK ditandatangani kunci debug**, cocok untuk dipasang sendiri, bukan untuk disebarkan.

## Melaporkan masalah keamanan

Gunakan **Security → Report a vulnerability** di halaman GitHub repo ini, dan jangan sertakan data penghuni.
