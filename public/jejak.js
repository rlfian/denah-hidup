// Mengubah segmen ruangan menjadi posisi di denah untuk waktu t.
// Yang berasal dari sinyal hanya ruangan, aktivitas, dan keyakinan; titik di dalam ruangan adalah ilustrasi.
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const diRumah = r => !['luar', 'jeda', 'belum'].includes(r) && !diZona(r);
export const ZONA = { 'z-dekat': [1.4, 'Dekat router', '#8fd694'], 'z-sedang': [3.4, 'Jarak sedang dari router', '#e0d56b'], 'z-jauh': [5.6, 'Jauh dari router', '#e59a7d'] }, diZona = r => r in ZONA;

// Segmen beruntun di ruangan yang sama digabung menjadi satu kunjungan.
export function kunjungan(segmen) {
  const per = {};
  for (const s of segmen) {
    const a = per[s.id] ??= [], l = a.at(-1);
    if (l && l.ruangan === s.ruangan) { l.akhir = s.akhir; l.bagian.push(s); }
    else a.push({ id: s.id, ruangan: s.ruangan, mulai: s.mulai, akhir: s.akhir, bagian: [s] });
  }
  return per;
}

export class Jejak {
  constructor(d, urutan) { this.d = d; this.urutan = urutan; this.ujung = d.pintu.find(p => p.a === 'luar' || p.b === 'luar'); }
  titik(k) {
    if (!k || !diRumah(k.ruangan)) return [this.ujung.x, this.ujung.y - 1.2];
    const a = this.d.titik[k.ruangan];
    return a[(hash(k.id + k.mulai) + (this.urutan[k.id] || 0)) % a.length];
  }
  // HP tanpa aplikasi hanya diketahui jaraknya. Titik ini sekadar tempat menggambar di lingkar jarak itu, bukan ruangan yang ditebak.
  lingkar(id, z) {
    const R = this.d.router, r = ZONA[z][0], a = []; for (let i = 0; i < 48; i++) { const s = i * Math.PI / 24, x = R.x + Math.cos(s) * r, y = R.y + Math.sin(s) * r; if (this.d.ruangan.some(q => !q.terbuka && !q.privat && x > q.x + .3 && x < q.x + q.w - .3 && y > q.y + .3 && y < q.y + q.h - .3)) a.push([x, y]); }
    return a.length ? a[((this.urutan[id] || 0) * 7 + hash(id)) % a.length] : [R.x, R.y];
  }
  // rute terpendek lewat pintu, supaya sosok tidak menembus dinding
  rute(a, b, p, q) {
    const antre = [[a, []]], lihat = new Set([a]);
    while (antre.length) {
      const [r, j] = antre.shift(); if (r === b) return [p, ...j.map(e => [e.x, e.y]), q];
      for (const e of this.d.pintu) { const n = e.a === r ? e.b : e.b === r ? e.a : null; if (n && !lihat.has(n)) { lihat.add(n); antre.push([n, [...j, e]]); } }
    }
    return [p, q];
  }
  pada(v, t, laju = 1) {
    if (!v?.length) return null;
    let i = v.length - 1; while (i > 0 && v[i].mulai > t) i--;
    const k = v[i]; if (t < k.mulai || (i === v.length - 1 && t - k.akhir > 2e5)) return null;
    const seg = k.bagian.findLast(s => s.mulai <= t) ?? k.bagian[0], dasar = { ruangan: k.ruangan, yakin: seg.yakin, aktivitas: seg.aktivitas, sejak: k.mulai };
    if (diZona(k.ruangan)) { const [x, y] = this.lingkar(k.id, k.ruangan); return { ...dasar, yakin: .68, x, y, arah: Math.atan2(this.d.router.x - x, this.d.router.y - y), pose: 'berdiri', alfa: .9, zona: ZONA[k.ruangan][0] }; }
    const lalu = v[i - 1], A = lalu && diRumah(lalu.ruangan) ? lalu.ruangan : 'luar', B = diRumah(k.ruangan) ? k.ruangan : 'luar';
    const pindah = lalu && A !== B && ![k.ruangan, lalu.ruangan].some(r => r === 'jeda' || r === 'belum');
    if (pindah) {
      const r = this.rute(A, B, this.titik(lalu), this.titik(k)), pj = r.slice(1).map((p, j) => Math.hypot(p[0] - r[j][0], p[1] - r[j][1])), tot = pj.reduce((x, y) => x + y, 0);
      const lama = Math.min(tot / 1.25 * 1000 * Math.max(1, laju * .55), Math.max(2000, (k.akhir - k.mulai) * .6)), f = (t - k.mulai) / lama;
      if (f < 1) {
        let s = f * tot, j = 0; while (j < pj.length - 1 && s > pj[j]) s -= pj[j++];
        const u = Math.min(1, s / (pj[j] || 1)), p = r[j], q = r[j + 1];
        return { ...dasar, x: p[0] + (q[0] - p[0]) * u, y: p[1] + (q[1] - p[1]) * u, arah: Math.atan2(q[0] - p[0], q[1] - p[1]), pose: 'jalan', alfa: B === 'luar' ? Math.min(1, (1 - f) * 4) : A === 'luar' ? Math.min(1, f * 4) : 1 };
      }
    }
    if (B === 'luar') return dasar;
    const asal = this.titik(k), [x, y, j] = asal, a = this.d.titik[k.ruangan];
    if (seg.aktivitas === 'bergerak' && a.length > 1) {
      const n = a[(a.indexOf(asal) + 1) % a.length], pj = Math.hypot(n[0] - x, n[1] - y), c = (t / Math.max(1, laju * .5) / 1000 * .8) % (2 * pj), u = c < pj ? c / pj : 2 - c / pj;
      return { ...dasar, x: x + (n[0] - x) * u, y: y + (n[1] - y) * u, arah: Math.atan2(n[0] - x, n[1] - y) + (c < pj ? 0 : Math.PI), pose: 'jalan', alfa: 1 };
    }
    return { ...dasar, x, y, arah: Math.atan2(this.d.router.x - x, this.d.router.y - y), pose: j || 'berdiri', alfa: 1 };
  }
}
