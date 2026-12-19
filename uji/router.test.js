import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { Router, Tersambung, zona, sandi } from '../server/router.js'; import { Mesin } from '../server/mesin.js'; import { Simpan } from '../server/simpan.js'; import { Jejak, kunjungan } from '../public/jejak.js'; import { routerTiruan } from './router-tiruan.js';
const denah = JSON.parse(fs.readFileSync(new URL('../denah-contoh.json', import.meta.url))), A = 'aa:bb:cc:00:00:01', B = 'aa:bb:cc:00:00:02';
const siap = async (t, pass = 'rahasia-uji') => { const r = await routerTiruan(), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'denah-r-')), env = path.join(dir, '.env'); fs.writeFileSync(env, `ROUTER_URL=${r.url}\nROUTER_USER=uji\nROUTER_PASS=${pass}\n`); t.after(async () => { await r.tutup(); fs.rmSync(dir, { recursive: true, force: true }); }); return { r, env }; };

test('router: enkripsi sama dengan skrip router asli', () => assert.equal(sandi('test1234', 'ABCDEFGHIJKLMNOPQRSTUVWXYZabc'), '81F1BBCEE36A22843EA32551EECBD85E'));
test('router: masuk, membaca, masuk lagi kalau sesi habis, dan hanya memakai perintah baca', async t => {
  const { r, env } = await siap(t), x = new Router(env); r.s.hp = [{ mac: A, nama: 'HP_point_A', rssi: -60 }, { mac: B, rssi: -70, aktif: 0 }, { mac: 'zz', rssi: -50 }];
  assert.deepEqual(await x.daftar(), [{ mac: A, nama: 'HP.A', pita: '5G', rssi: -60 }]); await x.daftar(); assert.equal(r.s.percobaan, 1); r.s.masuk = false; assert.equal((await x.daftar()).length, 1); assert.equal(r.s.percobaan, 2);
  assert.deepEqual([...r.s.metode].sort(), ['do_login', 'get_acs_random', 'get_lan_status', 'get_refresh_sessionid']);
});
test('router: sandi salah hanya dicoba sekali sampai .env diperbaiki', async t => {
  const { r, env } = await siap(t, 'salah'), x = new Router(env); for (let i = 0; i < 5; i++) assert.equal(await x.daftar(), null); assert.equal(r.s.percobaan, 1); assert.equal(x.status, 'sandi');
  fs.writeFileSync(env, fs.readFileSync(env, 'utf8').replace('salah', 'rahasia-uji')); fs.utimesSync(env, new Date(), new Date(Date.now() + 5000)); assert.deepEqual(await x.daftar(), []); assert.equal(x.status, 'baik');
});
test('router: alamat di luar jaringan rumah ditolak', async t => { const { env } = await siap(t); fs.writeFileSync(env, 'ROUTER_URL=http://contoh.com\nROUTER_USER=a\nROUTER_PASS=b\n'); const x = new Router(env); assert.equal(await x.daftar(), null); assert.equal(x.status, 'alamat'); });
test('zona: ada jeda 3 dB supaya tidak bolak-balik', () => { assert.equal(zona(-60, '5G'), 'z-dekat'); assert.equal(zona(-64, '5G', 'z-dekat'), 'z-dekat'); assert.equal(zona(-66, '5G', 'z-dekat'), 'z-sedang'); assert.equal(zona(-61, '5G', 'z-sedang'), 'z-sedang'); assert.equal(zona(-58, '5G', 'z-sedang'), 'z-dekat'); assert.equal(zona(-80, '5G'), 'z-jauh'); assert.equal(zona(-70, '2.4G'), 'z-jauh'); });
test('tersambung: hanya yang diberi nama dicatat; pergi jadi "luar", router putus bukan', async () => {
  let d = [{ mac: A, nama: 'a', pita: '5G', rssi: -60 }, { mac: B, nama: 'b', pita: '5G', rssi: -80 }]; const s = new Simpan(':memory:'), m = new Mesin(denah, s), w = new Tersambung(m, { daftar: async () => d, status: 'baik' }, x => 'h' + x.slice(-1)), T = 1e12, jalan = async (a, b) => { for (let t = a; t <= b; t += 1e4) { await w.langkah(t); m.sapu(t, w.buta(t)); } };
  await jalan(T, T); s.tambahOrang({ id: 'w-1', nama: 'Teman' }); s.aturMac('w-1', 'h1'); await jalan(T + 1e4, T + 1e5);
  const r = () => s.riwayat(0, 9e15).map(x => x.id + ' ' + x.ruangan); assert.deepEqual(r(), ['w-1 z-dekat']); assert.equal(w.keadaan().hp.length, 2); assert.equal(w.keadaan().hp[1].milik, null);
  const penuh = d; d = null; await jalan(T + 11e4, T + 6e5); assert.deepEqual(r(), ['w-1 z-dekat'], 'router putus tidak dianggap pergi'); d = penuh; await jalan(T + 61e4, T + 7e5); assert.deepEqual(r(), ['w-1 z-dekat', 'w-1 belum', 'w-1 z-dekat']);
  d = [penuh[1]]; await jalan(T + 71e4, T + 12e5); assert.equal(r().at(-1), 'w-1 luar'); s.jeda('w-1', true); d = penuh; await jalan(T + 121e4, T + 13e5); assert.equal(r().at(-1), 'w-1 jeda');
});
test('jejak: HP tanpa aplikasi digambar di lingkar jaraknya', () => { const j = new Jejak(denah, { a: 0 }), v = kunjungan([{ id: 'a', ruangan: 'z-sedang', aktivitas: 'diam', mulai: 0, akhir: 1e5, yakin: .4 }]), p = j.pada(v.a, 5e4); assert.ok(Math.abs(Math.hypot(p.x - denah.router.x, p.y - denah.router.y) - 3.4) < .01); assert.equal(p.zona, 3.4); });
