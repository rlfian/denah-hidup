// Menggabungkan tebakan model dengan denah (orang tidak menembus dinding) dan koreksi dari perangkat acuan yang diam.
import { tertinggi } from './ml.js';
const median = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
export const BATAS_HILANG = 180e3;

export class Acuan { // perangkat diam: pergeseran sinyalnya terhadap baseline = pergeseran titik akses, bukan gerak orang
  constructor() { this.kini = {}; }
  terima(id, t, sinyal) { const d = (this.kini[id] ??= []); d.push([t, sinyal]); while (d.length && (d.length > 30 || t - d[0][0] > 600e3)) d.shift(); }
  geser(dasar, t) { const g = {};
    for (const id in dasar) { const d = (this.kini[id] || []).filter(x => t - x[0] < 600e3 && x[0] <= t); if (d.length < 3) continue;
      for (const b in dasar[id]) { const v = d.map(x => x[1][b]).filter(x => x != null); if (v.length >= 3) (g[b] ??= []).push(median(v) - dasar[id][b]); } }
    return Object.fromEntries(Object.entries(g).map(([b, v]) => [b, Math.max(-12, Math.min(12, median(v)))])); }
}
export function dasarAcuan(sampel) { const k = {}, o = {}; for (const s of sampel) for (const b in s.sinyal) ((k[s.id] ??= {})[b] ??= []).push(s.sinyal[b]); for (const id in k) { o[id] = {}; for (const b in k[id]) o[id][b] = median(k[id][b]); } return o; }
export const koreksi = (sinyal, geser) => Object.fromEntries(Object.entries(sinyal).map(([b, v]) => [b, v - (geser[b] || 0)]));

export class Pelacak {
  constructor(denah) { this.r = denah.ruangan.map(x => x.id); this.tetangga = Object.fromEntries(this.r.map(r => [r, new Set()])); this.orang = {};
    for (const p of denah.pintu) if (p.a !== 'luar' && p.b !== 'luar') { this.tetangga[p.a].add(p.b); this.tetangga[p.b].add(p.a); } }
  lupakan(id) { delete this.orang[id]; }
  terima(id, t, peluang, gerak) {
    if (!peluang) return null; let o = this.orang[id]; if (!o || t - o.t > BATAS_HILANG) o = this.orang[id] = { b: null, t, r: null, ak: 'diam', bar: 0, g: 0 };
    const dt = Math.min(60, (t - o.t) / 1000), pindah = Math.min(0.35, 0.02 + dt * 0.008), b = {}; let s = 0;
    for (const r of this.r) { let a = 1 / this.r.length; if (o.b) { a = o.b[r] * (1 - pindah) + 0.002; for (const q of this.tetangga[r]) a += o.b[q] * pindah / this.tetangga[q].size; }
      b[r] = a * ((peluang[r] || 0) + 0.03) ** 0.8; s += b[r]; }
    for (const r in b) b[r] /= s; o.b = b; o.t = t; const [r, y] = tertinggi(b);
    if (!o.r || r === o.r) { o.r = r; o.bar = 0; } else if (y > 0.8 || ++o.bar >= 2) { o.r = r; o.bar = 0; }
    if (gerak != null) { o.g = o.g * 0.4 + gerak * 0.6; if (o.g > 0.7) o.ak = 'bergerak'; else if (o.g < 0.35) o.ak = 'diam'; }
    return { ruangan: o.r, yakin: b[o.r], aktivitas: o.ak };
  }
}
