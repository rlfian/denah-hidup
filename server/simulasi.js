// Penghuni rekaan. Sinyalnya dihitung dari model rambat (jarak, dinding, derau, pergeseran daya), lalu melewati model dan pelacak yang sama dengan data nyata.
import { acak } from './ml.js';
export const ORANG = [['s-ayah', 'Ayah', '#8fd694'], ['s-ibu', 'Ibu', '#e0d56b'], ['s-kakak', 'Kakak', '#6aa2f0'], ['s-adik', 'Adik', '#d98ac0']];
const AP = [['ap0', null, -38], ['ap1', [-4, 2], -42], ['ap2', [13, 1.5], -41], ['ap3', [3, 12.5], -42], ['ap4', [12, 11], -43], ['ap5', [-3, 9], -44]];
const JADWAL = { // [jam mulai, {ruangan: bobot}]
  's-ayah': [[0, { kamar1: 1 }], [5, { mandi: 2, dapur: 2, tamu: 2, kamar1: 1 }], [7, { luar: 1 }], [17, { tamu: 5, mandi: 1, dapur: 2, kamar1: 1, lorong: .3 }], [22, { kamar1: 1 }]],
  's-ibu': [[0, { kamar1: 1 }], [4.5, { dapur: 5, mandi: 1, tamu: 1 }], [9, { dapur: 3, tamu: 3, kamar1: 2, luar: 1.4, mandi: .6, lorong: .3 }], [17, { dapur: 4, tamu: 4, kamar1: 1 }], [21.5, { kamar1: 1 }]],
  's-kakak': [[0, { kamar2: 1 }], [5.5, { mandi: 1, dapur: 1, kamar2: 2 }], [8, { luar: 1 }], [15, { kamar2: 4, tamu: 2, dapur: 1.5, mandi: .6, luar: 1 }], [23, { kamar2: 1 }]],
  's-adik': [[0, { kamar2: 1 }], [6, { mandi: 1, tamu: 1, dapur: 1 }], [7, { luar: 1 }], [12.5, { tamu: 4, kamar2: 3, dapur: 1.5, luar: 1, mandi: .5 }], [20.5, { kamar2: 1 }]] };
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(6.2832 * r());
const cache = {};
function hari(denah, id, t) { const J = denah.simulasi?.jadwal ?? JADWAL; const d = new Date(t); d.setHours(0, 0, 0, 0); const a = +d, k = id + a; if (cache[k]) return cache[k];
  const r = acak(hash(k)), out = []; let x = a; const akhir = a + 864e5;
  while (x < akhir) { const jam = (x - a) / 36e5, j = J[id].filter(q => q[0] <= jam).pop(), next = a + (J[id].find(q => q[0] > jam)?.[0] ?? 24) * 36e5, b = Object.entries(j[1]), tot = b.reduce((s, q) => s + q[1], 0); let u = r() * tot, ru = b[0][0]; for (const [n, w] of b) { if ((u -= w) <= 0) { ru = n; break; } }
    const lama = ru === 'mandi' ? 6 + r() * 12 : ru === 'lorong' ? 1 + r() * 2 : b.length === 1 ? 999 : 9 + r() * 38, e = Math.min(next + (b.length === 1 ? r() * 15 * 6e4 : 0), x + lama * 6e4, akhir); out.push([x, ru]); x = Math.max(e, x + 6e4); }
  return cache[k] = out; }
export function kenyataan(denah, id, t) { const h = hari(denah, id, t); let i = h.length - 1; while (i && h[i][0] > t) i--; const ru = h[i][1]; if (ru === 'luar') return { ruangan: 'luar' };
  const blok = Math.floor(t / 24e4), r = acak(hash(id + blok)), tt = denah.titik[ru], jam = new Date(t).getHours(), tidur = jam >= 23 || jam < 4, gerak = !tidur && r() < 0.3, q = tt[tidur ? 0 : Math.floor(r() * tt.length)]; let [x, y] = q;
  if (gerak) { const p = tt[Math.floor(r() * tt.length)], f = (Math.sin(t / 5000) + 1) / 2; x += (p[0] - x) * f; y += (p[1] - y) * f; }
  return { ruangan: ru, x, y, gerak }; }
const diRuang = (denah, x, y) => denah.ruangan.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)?.id ?? 'luar';
export function sinyalDi(denah, x, y, t, r, geser = true) { const o = {};
  AP.forEach(([id, p, daya], i) => { const [ax, ay] = p ?? [denah.router.x, denah.router.y], d = Math.max(0.6, Math.hypot(x - ax, y - ay)); let dinding = 0, k = diRuang(denah, ax, ay); for (let f = 0.05; f <= 1; f += 0.05) { const q = diRuang(denah, ax + (x - ax) * f, ay + (y - ay) * f); if (q !== k) { dinding++; k = q; } }
    const bayang = 3.2 * Math.sin(x * 1.7 + i * 2.1) * Math.cos(y * 1.3 - i), g = geser ? 4.5 * Math.sin(t / 36e5 * (0.35 + i * 0.07) + i * 1.9) : 0, v = daya - 28 * Math.log10(d) - 4.2 * dinding + bayang + g + normal(r) * 3.2; if (v > -93) o[id] = Math.round(v); }); return o; }
export class Simulasi {
  constructor(mesin, { acuan = true } = {}) { this.m = mesin; this.r = acak(20261219); this.pakaiAcuan = acuan; this.orang = mesin.denah.simulasi?.orang ?? ORANG; this.posAcuan = mesin.denah.simulasi?.acuan ?? [4.8, 1.5]; }
  siapkan(t0) { const { s, denah } = this.m; s.banyak(() => { this.orang.forEach(([id, nama, warna], i) => s.tambahOrang({ id, nama, warna, dibuat: i + 1 })); if (this.pakaiAcuan) s.tambahOrang({ id: 's-acuan', nama: 'HP bekas (titik acuan)', warna: '#9a9fb0', acuan: true, dibuat: 9 });
      for (const ru of denah.ruangan) for (let z = 0; z < 4; z++) for (let i = 0; i < 18; i++) { const x = ru.x + 0.4 + this.r() * (ru.w - 0.8), y = ru.y + 0.4 + this.r() * (ru.h - 0.8); s.simpanSidik(this.orang[2][0], ru.id, 'sesi' + z, t0 + i, sinyalDi(denah, x, y, t0, this.r)); }
      if (this.pakaiAcuan) for (let i = 0; i < 25; i++) s.simpanSidik('s-acuan', '_acuan', 'dasar', t0 + i, sinyalDi(denah, ...this.posAcuan, t0, this.r)); }); this.m.latih(); }
  langkah(t) { const h = []; if (this.pakaiAcuan) this.m.terima('s-acuan', t, sinyalDi(this.m.denah, ...this.posAcuan, t, this.r));
    for (const [id] of this.orang) { const k = kenyataan(this.m.denah, id, t); if (k.ruangan === 'luar') { h.push([id, 'luar', null]); continue; } const d = this.m.terima(id, t, sinyalDi(this.m.denah, k.x, k.y, t, this.r), k.gerak ? 0.9 + this.r() * 0.6 : this.r() * 0.25); h.push([id, k.ruangan, d]); } this.m.sapu(t); return h; }
  isiMundur(dari, sampai, langkah = 20e3, cb) { this.m.s.banyak(() => { for (let t = dari; t <= sampai; t += langkah) { const h = this.langkah(t); cb?.(t, h); } }); }
}
