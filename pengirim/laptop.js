// Laptop ini sebagai sumber sinyal nyata. Pakai: node pengirim/laptop.js KODE   (kode dari dashboard; sesudahnya cukup tanpa kode)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const URL_ = process.env.DENAH_URL || 'http://localhost:4310', T = process.env.DENAH_DATA ? process.env.DENAH_DATA + '/token-laptop' : fileURLToPath(new URL('../data/token-laptop', import.meta.url));
export function urai(teks) { const o = []; let b = null; for (const l of teks.split(/\r?\n/)) { const m = /:\s*((?:[0-9a-f]{2}:){5}[0-9a-f]{2})\s*$/i.exec(l); if (m) { b = m[1]; continue; } const s = /:\s*(\d{1,3})\s*%/.exec(l); if (b && s) { o.push([b, Math.round(+s[1] / 2 - 100)]); b = null; } } return o; }
export function pindai() { return urai(execFileSync('netsh', ['wlan', 'show', 'networks', 'mode=bssid'], { encoding: 'latin1', windowsHide: true })); }
const post = async (p, b, t) => { const r = await fetch(URL_ + p, { method: 'POST', headers: { 'content-type': 'application/json', ...(t && { authorization: 'Bearer ' + t }) }, body: JSON.stringify(b) }), j = await r.json(); if (!r.ok) throw new Error(j.galat); return j; };
if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  if (process.argv[2]) { fs.writeFileSync(T, (await post('/api/pasang', { kode: process.argv[2] })).token, { mode: 0o600 }); console.log('Laptop terpasang.'); }
  if (!fs.existsSync(T)) { console.error('Buat kode di dashboard dulu, lalu: node pengirim/laptop.js KODE'); process.exit(1); }
  const t = fs.readFileSync(T, 'utf8'); console.log('Mengirim sinyal tiap 5 detik. Tekan Ctrl+C untuk berhenti.');
  for (;;) { try { const s = pindai(); if (!s.length) throw new Error('Wi-Fi tidak terbaca (nyalakan Wi-Fi dan izin Lokasi Windows)'); const h = await post('/api/kirim', { sinyal: s }, t); console.log(new Date().toLocaleTimeString('id-ID'), s.length, 'titik akses', h.jeda ? '(dijeda)' : h.rekam ? `merekam ${h.rekam.ruangan}: ${h.rekam.n}` : h.ruangan ?? 'acuan'); } catch (e) { console.error(e.message); } await new Promise(r => setTimeout(r, 5000)); }
}
