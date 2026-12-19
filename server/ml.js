// Model kecil tanpa pustaka: Random Forest untuk menebak ruangan dari sidik sinyal Wi-Fi, dan KNN sebagai pembanding.
export const KOSONG = -100; // titik akses tidak terdengar
export function acak(benih) { let s = benih >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// Pilih titik akses yang cukup sering terdengar, minimal di satu ruangan.
export function kosakata(sampel, maks = 30) {
  const per = {}, hit = {};
  for (const s of sampel) { per[s.ruangan] = (per[s.ruangan] || 0) + 1; for (const b in s.sinyal) { (hit[b] ??= {})[s.ruangan] = (hit[b]?.[s.ruangan] || 0) + 1; } }
  return Object.entries(hit).map(([b, r]) => [b, Math.max(...Object.entries(r).map(([k, n]) => n / per[k]))])
    .filter(x => x[1] >= 0.2).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, maks).map(x => x[0]);
}
export const vektor = (kos, sinyal) => kos.map(b => sinyal[b] ?? KOSONG);

function gini(h, n) { let s = 1; for (const c of h) s -= (c / n) ** 2; return s; }
function tumbuh(X, y, idx, nk, dalam, r) {
  const h = new Array(nk).fill(0); for (const i of idx) h[y[i]]++;
  if (dalam === 0 || idx.length < 4 || h.some(c => c === idx.length)) return { p: h.map(c => c / idx.length) };
  const nf = X[0].length, coba = Math.max(2, Math.ceil(Math.sqrt(nf)) + 1); let best = null;
  for (let c = 0; c < coba; c++) { const f = Math.floor(r() * nf);
    for (let q = 0; q < 8; q++) { const a = X[idx[Math.floor(r() * idx.length)]][f] + (r() - 0.5), L = new Array(nk).fill(0); let n = 0;
      for (const i of idx) if (X[i][f] <= a) { L[y[i]]++; n++; }
      if (!n || n === idx.length) continue; const R = h.map((v, k) => v - L[k]), m = idx.length - n, g = (n * gini(L, n) + m * gini(R, m)) / idx.length;
      if (!best || g < best.g) best = { g, f, a }; } }
  if (!best) return { p: h.map(c => c / idx.length) };
  return { f: best.f, a: best.a, k: tumbuh(X, y, idx.filter(i => X[i][best.f] <= best.a), nk, dalam - 1, r), n: tumbuh(X, y, idx.filter(i => X[i][best.f] > best.a), nk, dalam - 1, r) };
}
export class Hutan {
  constructor(sampel, { pohon = 45, dalam = 10, benih = 7 } = {}) {
    this.kelas = [...new Set(sampel.map(s => s.ruangan))].sort(); this.kos = kosakata(sampel); this.jumlah = sampel.length;
    const X = sampel.map(s => vektor(this.kos, s.sinyal)), y = sampel.map(s => this.kelas.indexOf(s.ruangan)), r = acak(benih);
    this.pohon = this.kos.length ? Array.from({ length: pohon }, () => tumbuh(X, y, X.map(() => Math.floor(r() * X.length)), this.kelas.length, dalam, r)) : [];
  }
  // -> {ruangan: peluang}; null bila tidak ada titik akses yang dikenal
  peluang(sinyal) {
    if (!this.pohon.length || !this.kos.some(b => b in sinyal)) return null;
    const x = vektor(this.kos, sinyal), p = new Array(this.kelas.length).fill(0);
    for (let t of this.pohon) { while (!t.p) t = x[t.f] <= t.a ? t.k : t.n; t.p.forEach((v, i) => p[i] += v); }
    return Object.fromEntries(this.kelas.map((k, i) => [k, p[i] / this.pohon.length]));
  }
}
export function knn(sampel, sinyal, k = 5) {
  const kos = kosakata(sampel), x = vektor(kos, sinyal), n = {};
  sampel.map(s => [vektor(kos, s.sinyal).reduce((a, v, i) => a + (v - x[i]) ** 2, 0), s.ruangan]).sort((a, b) => a[0] - b[0]).slice(0, k).forEach(([d, r]) => n[r] = (n[r] || 0) + 1 / (1 + d));
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0];
}
export const tertinggi = p => Object.entries(p).sort((a, b) => b[1] - a[1])[0];

// Uji jujur: tiap sesi rekaman ditahan utuh, jadi sampel berurutan tidak bocor ke data latih.
export function ujiSilang(sampel) {
  // rekaman yang terputus (kurang dari 8 sampel) tidak cukup untuk diuji sendiri
  const isi = {}; for (const s of sampel) isi[s.sesi] = (isi[s.sesi] || 0) + 1; sampel = sampel.filter(s => isi[s.sesi] >= 8);
  const perRuang = {}; for (const s of sampel) (perRuang[s.ruangan] ??= new Set()).add(s.sesi);
  const n = Math.min(...Object.values(perRuang).map(s => s.size));
  if (Object.keys(perRuang).length < 2 || n < 2) return null;
  const lipat = Math.min(4, n), no = {}; for (const r in perRuang) [...perRuang[r]].sort().forEach((s, i) => no[r + s] = i % lipat);
  let benar = 0, total = 0; const bingung = {};
  for (let l = 0; l < lipat; l++) { const h = new Hutan(sampel.filter(s => no[s.ruangan + s.sesi] !== l), { pohon: 30 });
    for (const s of sampel.filter(s => no[s.ruangan + s.sesi] === l)) { const p = h.peluang(s.sinyal), t = p ? tertinggi(p)[0] : '?'; total++; if (t === s.ruangan) benar++; (bingung[s.ruangan] ??= {})[t] = (bingung[s.ruangan][t] || 0) + 1; } }
  return { akurasi: benar / total, sampel: total, lipat, bingung };
}
