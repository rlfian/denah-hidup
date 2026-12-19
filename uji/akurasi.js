// Mengukur pelacak pada 24 jam simulasi: dengan dan tanpa perangkat acuan. Ini akurasi SIMULASI, bukan rumah sungguhan.
import fs from 'node:fs'; import { Simpan } from '../server/simpan.js'; import { Mesin } from '../server/mesin.js'; import { Simulasi } from '../server/simulasi.js';
const denah = JSON.parse(fs.readFileSync(new URL('../' + (process.env.DENAH_PETA || 'denah-contoh.json'), import.meta.url)));
export function ukur(acuan, jam = 24, peta = denah) { const m = new Mesin(peta, new Simpan(':memory:')), s = new Simulasi(m, { acuan }), t0 = new Date(2026, 11, 18, 0, 0).getTime(); s.siapkan(t0 - 36e5); let b = 0, n = 0; const mulai = performance.now();
  s.isiMundur(t0, t0 + jam * 36e5, 20e3, (t, h) => h.forEach(([, k, d]) => { if (k === 'luar' || !d?.ruangan) return; n++; if (d.ruangan === k) b++; })); return { akurasi: b / n, n, ms: Math.round(performance.now() - mulai), silang: m.uji()?.akurasi, m }; }
if (process.argv[1]?.endsWith('akurasi.js')) for (const a of [false, true]) { const h = ukur(a); console.log(a ? 'dengan HP acuan:' : 'tanpa HP acuan: ', (h.akurasi * 100).toFixed(1) + '%', `(${h.n} tebakan, ${h.ms} ms, uji silang ${(h.silang * 100).toFixed(1)}%)`); }
