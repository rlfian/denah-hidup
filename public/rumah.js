// Kamera dan gambar rumah dalam garis kontur (Canvas 2D, tanpa pustaka).
export class Kamera {
  constructor(d) { this.pusat = [d.lebar / 2, d.panjang / 2, .6]; this.az = -.62; this.el = .72; this.jarak = 17.5 * Math.max(1, Math.hypot(d.lebar, d.panjang) / 12.8 * .8); }
  ukur(w, h, kanan, bawah) {
    this.cx = (w - kanan) / 2; this.cy = (h - bawah) / 2 + 20; this.f = Math.min((w - kanan) * 1.02, (h - bawah) * 1.5);
    const ca = Math.cos(this.az), sa = Math.sin(this.az), ce = Math.cos(this.el), se = Math.sin(this.el); this.m = [ca, sa, ce, se];
    this.mata = [this.pusat[0] + sa * ce * this.jarak, this.pusat[1] - ca * ce * this.jarak, this.pusat[2] + se * this.jarak];
  }
  proyeksi(p) {
    const [ca, sa, ce, se] = this.m, x = p[0] - this.pusat[0], y = p[1] - this.pusat[1], z = p[2] - this.pusat[2];
    const X = x * ca + y * sa, Y = -x * sa + y * ca, dalam = Y * ce - z * se + this.jarak, s = this.f / Math.max(.5, dalam);
    return [this.cx + X * s, this.cy - (Y * se + z * ce) * s, dalam];
  }
  skala(x, y, z) { return this.f / Math.max(.5, this.proyeksi([x, y, z])[2]); }
  pandang(p) { const v = [p[0] - this.mata[0], p[1] - this.mata[1], p[2] - this.mata[2]], l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; }
}

// Gabungkan sisi ruangan yang berimpit menjadi dinding tunggal, lengkap dengan letak pintunya.
export function dinding(d) {
  const s = new Map(), o = [];
  for (const r of d.ruangan) if (!r.terbuka) for (const [tegak, c, p, q] of [[0, r.y, r.x, r.x + r.w], [0, r.y + r.h, r.x, r.x + r.w], [1, r.x, r.y, r.y + r.h], [1, r.x + r.w, r.y, r.y + r.h]]) {
    const k = tegak + ':' + c; if (!s.has(k)) s.set(k, []); s.get(k).push([p, q]);
  }
  for (const [k, a] of s) {
    const tegak = k[0] === '1', c = +k.slice(2), g = []; a.sort((p, q) => p[0] - q[0]);
    for (const i of a) { const l = g.at(-1); if (l && i[0] <= l[1] + .01) l[1] = Math.max(l[1], i[1]); else g.push([...i]); }
    for (const [p, q] of g) o.push({ tegak, c, p, q, pintu: d.pintu.filter(e => Math.abs((tegak ? e.x : e.y) - c) < .12 && (tegak ? e.y : e.x) > p - .1 && (tegak ? e.y : e.x) < q + .1).map(e => [tegak ? e.y : e.x, (e.lebar || PINTU * 2) / 2]).sort((x, y) => x[0] - y[0]) });
  }
  return o;
}

const garis = (g, k, a, b) => { const p = k.proyeksi(a), q = k.proyeksi(b); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); };
function kotak(g, k, { x, y, w, d, t }, langkah = .12) {
  const s = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
  for (let z = 0; z <= t + .001; z += Math.min(langkah, t)) for (let i = 0; i < 4; i++) garis(g, k, [...s[i], z], [...s[(i + 1) % 4], z]);
  for (const p of s) garis(g, k, [...p, 0], [...p, t]);
}
const PINTU = .42; // setengah lebar

export function gambarRumah(g, k, d, dd, isi, waktu, tenang) {
  for (const r of d.ruangan) {
    const a = isi[r.id] || 0;
    if (a) {
      g.globalAlpha = .05 + .08 * a; g.fillStyle = r.warna; g.beginPath();
      [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]].forEach((s, i) => { const p = k.proyeksi([...s, 0]); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.fill();
    }
    g.globalAlpha = a ? .28 : .13; g.strokeStyle = a ? r.warna : '#7f8fb5'; g.lineWidth = .8; g.beginPath();
    for (let y = r.y + .5; y < r.y + r.h; y += .5) garis(g, k, [r.x, y, 0], [r.x + r.w, y, 0]);
    if (r.terbuka) { const q = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]]; g.stroke(); g.globalAlpha = .4; g.beginPath(); q.forEach((s, i) => garis(g, k, [...s, 0], [...q[(i + 1) % 4], 0])); }
    g.stroke();
  }
  g.strokeStyle = '#6f8fd8';
  for (const w of dd) {
    const T = (a, z) => w.tegak ? [w.c, a, z] : [a, w.c, z];
    for (let z = 0; z <= d.tinggi; z += .3) {
      g.globalAlpha = z === 0 ? .75 : z > 2.5 ? .34 : .13; g.lineWidth = z === 0 ? 1.3 : .8; g.beginPath(); let a = w.p;
      if (z < 2.1) for (const [p, l] of w.pintu) { garis(g, k, T(a, z), T(p - l, z)); a = p + l; }
      garis(g, k, T(a, z), T(w.q, z)); g.stroke();
    }
    g.globalAlpha = .3; g.beginPath(); for (const a of [w.p, w.q]) garis(g, k, T(a, 0), T(a, d.tinggi));
    for (const [p, l] of w.pintu) { garis(g, k, T(p - l, 0), T(p - l, 2.1)); garis(g, k, T(p + l, 0), T(p + l, 2.1)); garis(g, k, T(p - l, 2.1), T(p + l, 2.1)); }
    g.stroke();
  }
  g.strokeStyle = '#c9c387'; g.globalAlpha = .3; g.lineWidth = .8; g.beginPath(); for (const b of d.perabot) kotak(g, k, b); g.stroke();

  const R = d.router; g.globalAlpha = .95; g.strokeStyle = '#f4efb0'; g.lineWidth = 1.2; g.beginPath();
  const s = [[-.14, -.08], [.14, -.08], [.14, .08], [-.14, .08]];
  for (const z of [R.t, R.t + .03, R.t + .06]) for (let i = 0; i < 4; i++) garis(g, k, [R.x + s[i][0], R.y + s[i][1], z], [R.x + s[(i + 1) % 4][0], R.y + s[(i + 1) % 4][1], z]);
  for (const q of [-1, 1]) garis(g, k, [R.x + q * .1, R.y, R.t], [R.x + q * .13, R.y, R.t + .3]);
  g.stroke();
  for (let i = 0; i < 3; i++) {
    const f = tenang ? (i + 1) / 4 : (waktu / 4200 + i / 3) % 1, rr = .2 + f * 4.2; g.globalAlpha = (1 - f) * .28; g.beginPath();
    for (let a = 0; a <= 48; a++) { const p = k.proyeksi([R.x + Math.cos(a * Math.PI / 24) * rr, R.y + Math.sin(a * Math.PI / 24) * rr, R.t]); a ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }
    g.stroke();
  }
  g.globalAlpha = 1;
}
