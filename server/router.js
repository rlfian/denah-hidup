// Membaca daftar HP yang tersambung dari router FiberHome (HG6045F3). Hanya membaca; tidak ada pengaturan router yang diubah.
// Kata sandi diambil dari .env, tidak pernah dicatat, dan hanya dikirim ke alamat router di jaringan rumah.
import fs from 'node:fs'; import crypto from 'node:crypto'; import { parseEnv } from 'node:util';
import { BATAS_HILANG } from './pelacak.js';
const LOKAL = /^http:\/\/(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01])|127\.0)\.\d{1,3}\.\d{1,3}(:\d+)?$/;
const urai = s => String(s ?? '').replaceAll('_point_', '.');
export const sandi = (teks, acak) => { const k = acak.slice(6, 22), c = crypto.createCipheriv('aes-128-cbc', k, k); return (c.update(teks, 'utf8', 'hex') + c.final('hex')).toUpperCase(); };
export const ZONA = ['z-dekat', 'z-sedang', 'z-jauh'];
// Ambang 5 GHz dicocokkan 19 Des 2026 dengan satu HP: di bawah router median -54 dBm, ruang depan median -79 dBm. Ambang 2,4 GHz masih perkiraan. Pindah zona butuh selisih 3 dB supaya tidak bolak-balik.
export function zona(rssi, pita, lama) { const [a, b] = pita === '5G' ? [-62, -72] : [-55, -68], i = ZONA.indexOf(lama), g = j => i < 0 ? 0 : i <= j ? -3 : 3; return rssi >= a + g(0) ? ZONA[0] : rssi >= b + g(1) ? ZONA[1] : ZONA[2]; }

export class Router {
  constructor(env) { this.env = env; this.status = 'kosong'; this.cap = null; this.tunggu = 0; }
  // .env dibaca ulang kalau berubah, jadi server tidak perlu dinyalakan ulang
  segar() { const cap = fs.statSync(this.env, { throwIfNoEntry: false })?.mtimeMs ?? 0; if (cap === this.cap) return; this.cap = cap; const e = cap ? parseEnv(fs.readFileSync(this.env, 'utf8')) : {};
    this.url = (e.ROUTER_URL || 'http://192.168.1.1').replace(/\/+$/, ''); this.user = e.ROUTER_USER?.trim(); this.pass = e.ROUTER_PASS; this.tunggu = 0; this.status = !this.user || !this.pass ? 'kosong' : LOKAL.test(this.url) ? 'mulai' : 'alamat'; }
  async panggil(metode, data) {
    const q = new URLSearchParams({ ...data, ajaxmethod: metode, _: Math.random() }), r = await fetch(this.url + '/cgi-bin/ajax' + (data ? '' : '?' + q), { ...(data && { method: 'POST', body: q.toString(), headers: { 'content-type': 'application/x-www-form-urlencoded' } }), redirect: 'error', signal: AbortSignal.timeout(8000) });
    const s = await r.text(); try { return JSON.parse(s.slice(Math.max(0, s.indexOf('{')))); } catch { throw new Error('jawaban router tidak dikenal'); }
  }
  async masuk() {
    const { acsRandom } = await this.panggil('get_acs_random'), { sessionid } = await this.panggil('get_refresh_sessionid'); if (!acsRandom || acsRandom.length < 22) throw new Error('jenis router tidak didukung');
    const h = await this.panggil('do_login', { username: this.user, loginpd: sandi(this.pass, acsRandom), port: 0, sessionid });
    if (h.login_result === 0 || h.login_result === '0') return true;
    // 2/3/4/9: sandi salah atau akun dikunci. Berhenti total sampai .env diubah, supaya akun tidak terkunci karena dicoba terus.
    if ([2, 3, 4, 9].includes(+h.login_result)) { this.status = +h.login_result === 4 ? 'sandi' : 'kunci'; return false; }
    this.status = +h.login_result === 1 ? 'dipakai' : 'putus'; this.tunggu = Date.now() + 6e4; return false;
  }
  async daftar() {
    this.segar(); if (['kosong', 'alamat', 'sandi', 'kunci'].includes(this.status) || Date.now() < this.tunggu) return null;
    try {
      let j = await this.panggil('get_lan_status');
      if (!Array.isArray(j.lan_status?.data)) { if (!await this.masuk()) return null; j = await this.panggil('get_lan_status'); if (!Array.isArray(j.lan_status?.data)) throw new Error('daftar kosong'); }
      this.status = 'baik';
      return j.lan_status.data.filter(d => +d.Active === 1 && /^(5|2\.4)G$/.test(urai(d.AccessType)) && +d.rssi < 0 && +d.rssi > -120 && /^([0-9a-f]{2}[:-]){5}[0-9a-f]{2}$/i.test(d.MACAddress)).map(d => ({ mac: d.MACAddress.toLowerCase().replaceAll('-', ':'), nama: urai(d.HostName).slice(0, 40), pita: urai(d.AccessType), rssi: +d.rssi }));
    } catch { this.status = 'putus'; this.tunggu = Date.now() + 3e4; return null; }
  }
}

// HP tersambung: yang belum diberi nama hanya ada di memori, tidak pernah ditulis ke riwayat.
export class Tersambung {
  constructor(mesin, router, kunci) { this.m = mesin; this.r = router; this.kunci = kunci; this.kini = new Map(); this.sukses = 0; }
  async langkah(t = Date.now()) {
    const d = await this.r.daftar(); if (!d) { if (t - this.sukses > BATAS_HILANG) this.kini.clear(); return; }
    const s = this.m.s, celah = this.sukses && t - this.sukses < BATAS_HILANG ? 'luar' : 'belum'; this.sukses = t;
    for (const x of d) { const id = this.kunci(x.mac), l = this.kini.get(id), halus = l ? l.halus * .7 + x.rssi * .3 : x.rssi, z = zona(halus, x.pita, l?.pita === x.pita ? l.z : undefined);
      this.kini.set(id, { t, halus, z, pita: x.pita, nama: x.nama, rssi: x.rssi }); const o = s.mac(id); if (!o?.id.startsWith('w-')) continue;
      this.m.terakhir[o.id] = { t, kuat: Math.round(halus) }; s.catat(o.id, t, o.jeda ? 'jeda' : z, 'diam', o.jeda ? 0 : .4, celah); }
    for (const [id, x] of this.kini) if (t - x.t > BATAS_HILANG) this.kini.delete(id);
  }
  // selama router tidak terbaca, kita tidak tahu siapa yang pergi
  buta(t) { return t - this.sukses > 6e4; }
  keadaan() { const s = this.m.s; return { status: this.r.status, hp: [...this.kini].map(([id, x]) => { const o = s.mac(id); return { id, nama: x.nama, pita: x.pita, kuat: Math.round(x.halus), zona: x.z, milik: o?.id ?? null }; }).sort((a, b) => b.kuat - a.kuat) }; }
}
