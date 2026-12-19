// Mengukur pelacak pada simulasi 24 jam, diulang di banyak hari, dengan dan tanpa perangkat acuan. Ini akurasi SIMULASI, bukan rumah sungguhan.
// Satu hari saja tidak cukup: tanpa titik acuan, hasilnya bisa 63% atau 95% tergantung pergeseran daya titik akses hari itu.
// Pakai: node uji/akurasi.js [jumlah hari, bawaan 20]
import fs from 'node:fs'; import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Simpan } from '../server/simpan.js'; import { Mesin } from '../server/mesin.js'; import { Simulasi } from '../server/simulasi.js';
const denah = JSON.parse(fs.readFileSync(new URL('../' + (process.env.DENAH_PETA || 'denah-contoh.json'), import.meta.url)));
export function ukur(acuan, jam = 24, peta = denah, hari = 1) {
  const m = new Mesin(peta, new Simpan(':memory:')), s = new Simulasi(m, { acuan }), t0 = +new Date(2026, 11, hari); s.siapkan(t0 - 36e5); let b = 0, n = 0;
  s.isiMundur(t0, t0 + jam * 36e5, 20e3, (t, h) => h.forEach(([, k, d]) => { if (k === 'luar' || !d?.ruangan) return; n++; if (d.ruangan === k) b++; }));
  return { akurasi: b / n, n };
}
export const rata = a => a.reduce((x, y) => x + y, 0) / a.length;
if (!isMainThread && workerData?.akurasi) { for (const hari of workerData.akurasi) parentPort.postMessage([ukur(false, 24, denah, hari), ukur(true, 24, denah, hari)]); }
else if (process.argv[1]?.endsWith('akurasi.js')) {
  const n = Math.max(1, +process.argv[2] || 20), w = Math.min(n, 4, os.availableParallelism()), hasil = [];
  await Promise.all(Array.from({ length: w }, (_, i) => new Promise((ok, gagal) => new Worker(new URL(import.meta.url), { workerData: { akurasi: Array.from({ length: n }, (_, h) => h + 1).filter(h => h % w === i) } }).on('message', h => hasil.push(h)).on('error', gagal).on('exit', ok))));
  const p = x => (x * 100).toFixed(1) + '%';
  ['tanpa HP acuan: ', 'dengan HP acuan:'].forEach((nama, i) => { const a = hasil.map(h => h[i].akurasi); console.log(nama, 'rata-rata', p(rata(a)), `(${p(Math.min(...a))} sampai ${p(Math.max(...a))}, ${a.length} hari, ${hasil.reduce((s, h) => s + h[i].n, 0)} tebakan)`); });
}
