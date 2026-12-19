// Satu "rumah": simpanan + model + pelacak. Dipakai dua kali: data nyata dan simulasi, selalu terpisah.
import { Hutan, ujiSilang } from './ml.js';
import { Acuan, Pelacak, dasarAcuan, koreksi, BATAS_HILANG } from './pelacak.js';
export class Mesin {
  constructor(denah, simpan) { this.denah = denah; this.s = simpan; this.pelacak = new Pelacak(denah); this.acuan = new Acuan(); this.terakhir = {}; this.latih(); }
  latih() { const semua = this.s.sidik(), sah = new Set(this.denah.ruangan.map(r => r.id)); this.sampel = semua.filter(x => sah.has(x.ruangan)); this.dasar = dasarAcuan(semua.filter(x => x.ruangan === '_acuan'));
    this.model = new Set(this.sampel.map(x => x.ruangan)).size >= 2 ? new Hutan(this.sampel) : null; this._uji = undefined; }
  uji() { return this._uji === undefined ? (this._uji = this.sampel.length ? ujiSilang(this.sampel) : null) : this._uji; }
  terima(id, t, sinyal, gerak) { const o = this.s.satu(id); if (!o) return null;
    if (o.jeda) { this.s.catat(id, t, 'jeda', 'diam', 0); this.terakhir[id] = { t }; return { jeda: true }; }
    this.terakhir[id] = { t, ap: Object.keys(sinyal).length, kuat: Math.max(...Object.values(sinyal)) };
    if (o.acuan) { this.acuan.terima(id, t, sinyal); return { acuan: true }; }
    const p = this.model?.peluang(koreksi(sinyal, this.acuan.geser(this.dasar, t)));
    const h = p && this.pelacak.terima(id, t, p, gerak); if (!h) { this.s.catat(id, t, 'belum', 'diam', 0); return { ruangan: 'belum' }; }
    this.s.catat(id, t, h.ruangan, h.aktivitas, h.yakin); return h; }
  // HP yang lama diam dianggap tidak terdeteksi; belum tentu orangnya keluar rumah
  sapu(t, butaWifi = false) { for (const o of this.s.orang()) { if (o.acuan || (o.wifi && butaWifi)) continue; const a = this.s.akhir(o.id); if (!a) continue;
    if (o.jeda) this.s.catat(o.id, t, 'jeda', 'diam', 0); else if (a.ruangan === 'luar' || t - a.akhir > BATAS_HILANG) this.s.catat(o.id, t, 'luar', 'diam', 0); } }
  keadaan(t) { const belum = new Set(this.denah.ruangan.map(r => r.id)); for (const s of this.sampel) belum.delete(s.ruangan);
    return { t, orang: this.s.orang().map(o => { const a = this.s.akhir(o.id), l = this.terakhir[o.id]; return { ...o, ruangan: o.acuan ? 'acuan' : a?.ruangan ?? 'belum', aktivitas: a?.aktivitas, yakin: a?.yakin ?? 0, sejak: a?.mulai, akhir: a?.akhir, segmen: a?.no, ap: l?.ap, kuat: l?.kuat, aktif: !!l && t - l.t < BATAS_HILANG }; }), model: this.model ? { ruangan: this.model.kelas.length, sampel: this.sampel.length, ap: this.model.kos.length } : null, belum: [...belum] }; }
}
