import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process';
import { Simpan } from '../server/simpan.js'; import { Pelacak } from '../server/pelacak.js'; import { ukur, rata } from './akurasi.js'; import { urai } from '../pengirim/laptop.js';
import { Jejak, kunjungan } from '../public/jejak.js';
const baca = f => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url))), denah = baca('denah-contoh.json');

for (const [nama, denah] of [['contoh', baca('denah-contoh.json')], ...(fs.existsSync(new URL('../denah.json', import.meta.url)) ? [['rumah', baca('denah.json')]] : [])]) test(nama + ': semua pintu dan titik merujuk ruangan yang ada, titik berada di dalam ruangannya', () => {
  const r = Object.fromEntries(denah.ruangan.map(x => [x.id, x]));
  for (const p of denah.pintu) for (const k of [p.a, p.b]) assert.ok(k === 'luar' || r[k], k);
  for (const k in r) { assert.ok(denah.titik[k]?.length, k); for (const [x, y] of denah.titik[k]) assert.ok(x > r[k].x && x < r[k].x + r[k].w && y > r[k].y && y < r[k].y + r[k].h, `${k} ${x},${y}`); }
});
test('simulasi: akurasi ruangan layak dan perangkat acuan memang membantu', () => {
  const hari = [1, 6, 11, 16], [tanpa, dengan] = [false, true].map(a => rata(hari.map(h => ukur(a, 12, denah, h).akurasi)));
  assert.ok(tanpa > .6, String(tanpa)); assert.ok(dengan > .93, String(dengan)); assert.ok(dengan > tanpa + .05, `${dengan} vs ${tanpa}`);
});
test('pelacak: satu tebakan ragu tidak langsung memindahkan orang', () => {
  const p = new Pelacak(denah), ya = { tamu: .95, dapur: .05 }, ragu = { tamu: .45, dapur: .55 }; let t = 0; for (let i = 0; i < 4; i++) p.terima('a', t += 1e4, ya);
  assert.equal(p.terima('a', t += 1e4, ragu).ruangan, 'tamu'); for (let i = 0; i < 3; i++) p.terima('a', t += 1e4, { dapur: .97, tamu: .03 }); assert.equal(p.terima('a', t += 1e4, { dapur: .97, tamu: .03 }).ruangan, 'dapur');
});
test('simpan: segmen menyambung, celah panjang jadi "luar", kiriman lama diabaikan, hapus menyeluruh', () => {
  const s = new Simpan(':memory:'); s.tambahOrang({ id: 'a', nama: 'A' }); s.catat('a', 1e6, 'tamu', 'diam', .9); s.catat('a', 1.06e6, 'tamu', 'diam', .9); s.catat('a', 2e6, 'dapur', 'diam', .9); s.catat('a', 1.5e6, 'tamu', 'diam', .9);
  const r = s.riwayat(0, 9e9); assert.deepEqual(r.map(x => [x.ruangan, x.mulai, x.akhir]), [['tamu', 1e6, 1.06e6], ['luar', 1.06e6, 2e6], ['dapur', 2e6, 2e6]]);
  s.catat('a', 3e6, 'luar', 'diam', 0); s.catat('a', 4e6, 'luar', 'diam', 0); assert.equal(s.riwayat(0, 9e9).length, 4); s.hapusOrang('a'); assert.equal(s.riwayat(0, 9e9).length, 0);
});
test('jejak: perpindahan lewat pintu, bukan menembus dinding', () => {
  const j = new Jejak(denah, { a: 0 }), v = kunjungan([{ id: 'a', ruangan: 'kamar1', aktivitas: 'diam', mulai: 0, akhir: 6e5, yakin: .9 }, { id: 'a', ruangan: 'kamar2', aktivitas: 'diam', mulai: 6e5, akhir: 12e5, yakin: .9 }]);
  const R = j.rute('kamar1', 'kamar2', [7, 2], [8, 6]); assert.deepEqual(R.slice(1, -1), [[5.75, 4], [6, 4.8]]); const p = j.pada(v.a, 6e5 + 1000); assert.equal(p.pose, 'jalan'); assert.equal(j.pada(v.a, 11e5).ruangan, 'kamar2');
});
test('pengirim laptop: membaca keluaran netsh', () => {
  assert.deepEqual(urai('SSID 1 : Rumah\r\n    BSSID 1                 : aa:bb:cc:dd:ee:01\r\n         Signal             : 84%  \r\n         Channel : 6\r\n    BSSID 2 : aa:bb:cc:dd:ee:02\r\n   Sinyal : 20%\r\n'), [['aa:bb:cc:dd:ee:01', -58], ['aa:bb:cc:dd:ee:02', -90]]);
});

test('server: pemasangan, kalibrasi, pelacakan, jeda, dan penolakan akses', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'denah-')), port = 4399, U = `http://localhost:${port}`, p = spawn(process.execPath, ['--no-warnings', 'server/index.js'], { cwd: new URL('..', import.meta.url), env: { ...process.env, PORT: port, DENAH_DATA: dir, DENAH_PETA: 'denah-contoh.json', DENAH_ENV: dir + '/tidak-ada' } });
  t.after(async () => { p.kill(); await new Promise(r => p.once('exit', r)); fs.rmSync(dir, { recursive: true, force: true }); });
  for (let i = 0; i < 100; i++) { try { await fetch(U); break; } catch { await new Promise(r => setTimeout(r, 200)); } }
  const pos = async (u, b, h = {}) => { const r = await fetch(U + u, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }); return [r.status, await r.json()]; };
  assert.equal((await pos('/api/penghuni', { nama: 'Tes' }))[0], 400, 'wajib setuju'); assert.equal((await pos('/api/penghuni', { nama: 'Tes', setuju: true }, { origin: 'http://jahat.com' }))[0], 403, 'asal lain ditolak');
  const [, o] = await pos('/api/penghuni', { nama: 'Tes', setuju: true }); assert.match(o.kode, /^\d{6}$/); assert.equal((await pos('/api/pasang', { kode: '1' }))[0], 403); const [, k] = await pos('/api/pasang', { kode: o.kode }); assert.equal((await pos('/api/pasang', { kode: o.kode }))[0], 403, 'kode sekali pakai');
  const h = { authorization: 'Bearer ' + k.token }, s = (a, b) => ({ sinyal: [['aa:bb:cc:dd:ee:01', a], ['aa:bb:cc:dd:ee:02', b]], gerak: .1 }); assert.equal((await pos('/api/kirim', s(-50, -80)))[0], 401); assert.equal((await pos('/api/kirim', { sinyal: [['x', 5]] }, h))[0], 400);
  assert.equal((await pos('/api/kirim', s(-50, -80), h))[1].ruangan, 'belum'); assert.equal((await pos('/api/kalibrasi', { ruangan: 'tidakada' }, h))[0], 400); assert.equal((await pos('/api/kalibrasi', { ruangan: 'tamu' }, h))[0], 200); const [, q] = await pos('/api/kirim', s(-50, -80), h); assert.equal(q.rekam.n, 1);
  assert.equal((await pos('/api/jeda-saya', { jeda: true }, h))[1].jeda, true); assert.deepEqual((await pos('/api/kirim', s(-50, -80), h))[1], { jeda: true });
  const n = await (await fetch(U + '/api/keadaan?mode=nyata')).text(); assert.ok(n.includes('"jeda"') && !n.includes(k.token) && !n.includes('aa:bb')); assert.equal((await fetch(U + '/..%2fdenah.json')).status, 404); assert.equal((await pos('/api/hapus', { id: o.id }))[0], 200); assert.equal((await pos('/api/kirim', s(-50, -80), h))[0], 401);
});
