// Server Denah Hidup. Bawaan hanya bisa dibuka dari laptop ini; `--lan` membuka jalur kirim untuk HP di Wi-Fi yang sama (dashboard tetap lokal).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { Simpan } from './simpan.js'; import { Mesin } from './mesin.js'; import { Simulasi } from './simulasi.js'; import { Router, Tersambung } from './router.js';
const AKAR = fileURLToPath(new URL('..', import.meta.url)), PORT = +process.env.PORT || 4310, LAN = process.argv.includes('--lan'), DATA = process.env.DENAH_DATA || path.join(AKAR, 'data'), SIMPAN_HARI = 7, SEHARI = 864e5;
fs.mkdirSync(DATA, { recursive: true });
const denah = JSON.parse(fs.readFileSync(path.join(AKAR, process.env.DENAH_PETA || (fs.existsSync(path.join(AKAR, 'denah.json')) ? 'denah.json' : 'denah-contoh.json')), 'utf8')), hash = s => crypto.createHash('sha256').update(s).digest('hex');
// simulasi terikat pada denahnya: denah berubah, rekaman rekaan dibuat ulang
const simDb = `simulasi-${hash(JSON.stringify(denah)).slice(0, 8)}.db`; for (const f of fs.readdirSync(DATA)) if (/^simulasi.*\.db(-wal|-shm)?$/.test(f) && !f.startsWith(simDb)) fs.rmSync(path.join(DATA, f), { force: true });
const M = { nyata: new Mesin(denah, new Simpan(path.join(DATA, 'nyata.db'))), simulasi: new Mesin(denah, new Simpan(path.join(DATA, simDb))) };
const garam = M.nyata.s.atur('garam') ?? (M.nyata.s.atur('garam', crypto.randomBytes(16).toString('hex')), M.nyata.s.atur('garam'));
const wifi = new Tersambung(M.nyata, new Router(process.env.DENAH_ENV || path.join(AKAR, '.env')), mac => hash(garam + mac).slice(0, 16));
const status = m => ({ ...M[m].keadaan(Date.now()), ...(m === 'nyata' && { wifi: wifi.keadaan() }) });
const WARNA = ['#8fd694', '#e0d56b', '#6aa2f0', '#d98ac0', '#f0a36a', '#5cc9c4', '#b79af0'], kode = new Map(), rekam = new Map(), arus = new Set(); let salah = { n: 0, t: 0 };

// --- simulasi: isi 24 jam ke belakang lalu jalan terus
const sim = new Simulasi(M.simulasi); { const t = Date.now(), a = Math.max(0, ...M.simulasi.s.orang().map(o => M.simulasi.s.akhir(o.id)?.akhir || 0)); if (!M.simulasi.sampel.length) sim.siapkan(t - SEHARI - 36e5); sim.isiMundur(Math.max(a + 2e4, t - SEHARI), t); }
const siar = (mode, d = status(mode)) => { for (const c of arus) if (c.mode === mode) c.res.write(`data: ${JSON.stringify(d)}\n\n`); };
setInterval(() => { sim.langkah(Date.now()); siar('simulasi'); }, 5000); setInterval(() => { M.nyata.sapu(Date.now(), wifi.buta(Date.now())); siar('nyata'); }, 10000);
{ const putar = async () => { try { await wifi.langkah(); } catch (e) { console.error('Router:', e.message); } setTimeout(putar, 10000); }; putar(); }
const bersih = () => { for (const m of Object.values(M)) m.s.buangLama(Date.now() - SIMPAN_HARI * SEHARI); }; bersih(); setInterval(bersih, 36e5);

const balas = (res, kodeH, o) => { res.writeHead(kodeH, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(o)); };
const gagal = (k, m) => Object.assign(new Error(m), { kode: k });
function badan(req) { return new Promise((ok, no) => { if (!/^application\/json/.test(req.headers['content-type'] || '')) return no(gagal(415, 'Harus JSON')); let s = '', n = 0; req.on('data', d => { if ((n += d.length) > 65536) { no(gagal(413, 'Terlalu besar')); req.destroy(); } else s += d; }); req.on('end', () => { try { const o = JSON.parse(s); if (!o || typeof o !== 'object') throw 0; ok(o); } catch { no(gagal(400, 'JSON tidak sah')); } }); req.on('error', no); }); }
const lokal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '');
const perangkat = req => { const t = /^Bearer ([\w-]{20,})$/.exec(req.headers.authorization || '')?.[1], o = t && M.nyata.s.token(hash(t)); if (!o) throw gagal(401, 'Perangkat belum dipasangkan'); return o; };
function sinyalSah(d) { if (!Array.isArray(d) || !d.length || d.length > 80) throw gagal(400, 'Data sinyal tidak sah'); const o = {}; for (const x of d) { const [b, r] = Array.isArray(x) ? x : []; if (typeof b !== 'string' || !/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(b) || !Number.isFinite(r) || r > 0 || r < -120) continue; o[hash(garam + b.toLowerCase()).slice(0, 12)] = Math.round(r); } if (!Object.keys(o).length) throw gagal(400, 'Tidak ada sinyal yang terbaca'); return o; }
function mulaiRekam(id, ruangan, detik) { const o = M.nyata.s.satu(id); if (!o) throw gagal(404, 'Perangkat tidak ada'); if (o.jeda) throw gagal(409, 'Perangkat sedang dijeda'); if (o.acuan ? ruangan !== '_acuan' : !denah.ruangan.some(r => r.id === ruangan)) throw gagal(400, 'Ruangan tidak dikenal');
  const d = Math.max(30, Math.min(300, +detik || 90)), r = { ruangan, sesi: crypto.randomUUID().slice(0, 8), akhir: Date.now() + d * 1000, n: 0 }; rekam.set(id, r); setTimeout(() => { if (rekam.get(id) === r) { rekam.delete(id); if (r.n) M.nyata.latih(); siar('nyata'); } }, d * 1000); return { detik: d, ruangan }; }

// --- jalur untuk HP (token wajib kecuali saat memasang)
const HP = {
  'POST /api/pasang': async req => { const b = await badan(req), t = Date.now(); if (t - salah.t > 6e4) salah = { n: 0, t }; if (salah.n >= 10) throw gagal(429, 'Terlalu banyak percobaan, tunggu 1 menit'); const k = kode.get(String(b.kode)); if (!k || k.habis < t) { salah.n++; throw gagal(403, 'Kode salah atau kedaluwarsa'); } kode.delete(String(b.kode)); const token = crypto.randomBytes(24).toString('base64url'); M.nyata.s.pasang(k.id, hash(token)); const o = M.nyata.s.satu(k.id); siar('nyata'); return { token, nama: o.nama, acuan: !!o.acuan }; },
  'GET /api/ruangan': async req => { const o = perangkat(req); return { nama: o.nama, jeda: !!o.jeda, acuan: !!o.acuan, ruangan: denah.ruangan.map(({ id, nama }) => ({ id, nama })) }; },
  'POST /api/kirim': async req => { const o = perangkat(req), b = await badan(req), t = Date.now(); if (o.jeda) { M.nyata.terima(o.id, t, {}); return { jeda: true }; } const s = sinyalSah(b.sinyal), r = rekam.get(o.id); if (r && t < r.akhir) { M.nyata.s.simpanSidik(o.id, r.ruangan, r.sesi, t, s); r.n++; } const h = M.nyata.terima(o.id, t, s, Number.isFinite(b.gerak) ? Math.max(0, Math.min(20, b.gerak)) : null); siar('nyata'); return { ...h, rekam: r ? { ruangan: r.ruangan, n: r.n, sisa: Math.max(0, Math.round((r.akhir - t) / 1000)) } : null }; },
  'POST /api/kalibrasi': async req => { const o = perangkat(req), b = await badan(req); return mulaiRekam(o.id, o.acuan ? '_acuan' : b.ruangan, b.detik); },
  'POST /api/jeda-saya': async req => { const o = perangkat(req), b = await badan(req); M.nyata.s.jeda(o.id, !!b.jeda); M.nyata.pelacak.lupakan(o.id); if (b.jeda) M.nyata.terima(o.id, Date.now(), {}); siar('nyata'); return { jeda: !!b.jeda }; },
};
const mode = u => u.searchParams.get('mode') === 'nyata' ? 'nyata' : 'simulasi';
// --- jalur dashboard (hanya dari laptop ini)
const DASBOR = {
  'GET /api/denah': async () => ({ ...denah, simulasi: undefined, lan: LAN ? alamat() : null, simpanHari: SIMPAN_HARI }),
  'GET /api/keadaan': async (q, u) => status(mode(u)),
  'GET /api/riwayat': async (q, u) => { const t = Date.now(), a = +u.searchParams.get('dari') || t - SEHARI, b = +u.searchParams.get('sampai') || t; if (b - a > 8 * SEHARI || b < a) throw gagal(400, 'Rentang waktu tidak sah'); return { dari: a, sampai: b, segmen: M[mode(u)].s.riwayat(a, b) }; },
  'GET /api/akurasi': async (q, u) => M[mode(u)].uji() ?? { akurasi: null },
  'GET /api/rekam': async () => Object.fromEntries([...rekam].map(([id, r]) => [id, { ruangan: r.ruangan, n: r.n, sisa: Math.max(0, Math.round((r.akhir - Date.now()) / 1000)) }])),
  'POST /api/penghuni': async req => { const b = await badan(req), nama = String(b.nama || '').trim().slice(0, 40); if (!nama) throw gagal(400, 'Nama wajib diisi'); if (b.setuju !== true) throw gagal(400, 'Pemilik HP harus sudah setuju'); const n = M.nyata.s.orang(); if (n.length >= 20) throw gagal(400, 'Maksimal 20 perangkat'); const id = 'n-' + crypto.randomUUID().slice(0, 8); M.nyata.s.tambahOrang({ id, nama, warna: WARNA[n.length % WARNA.length], acuan: !!b.acuan }); siar('nyata'); return { id, ...buatKode(id) }; },
  'POST /api/wifi': async req => { const b = await badan(req), h = String(b.id || ''), x = wifi.kini.get(h), nama = String(b.nama || '').trim().slice(0, 40), n = M.nyata.s.orang(); if (!x) throw gagal(404, 'HP ini sudah tidak tersambung'); if (b.setuju !== true) throw gagal(400, 'Pemilik HP harus sudah setuju');
    if (b.milik) { const o = M.nyata.s.satu(String(b.milik)); if (!o || o.id.startsWith('w-')) throw gagal(404, 'Penghuni tidak ada'); M.nyata.s.aturMac(o.id, h); siar('nyata'); return { id: o.id }; }
    if (!nama) throw gagal(400, 'Nama wajib diisi'); if (M.nyata.s.mac(h)) throw gagal(409, 'HP ini sudah diberi nama'); if (n.length >= 20) throw gagal(400, 'Maksimal 20 perangkat');
    const id = 'w-' + crypto.randomUUID().slice(0, 8); M.nyata.s.tambahOrang({ id, nama, warna: WARNA[n.length % WARNA.length] }); M.nyata.s.aturMac(id, h); M.nyata.s.catat(id, x.t, x.z, 'diam', .4); M.nyata.terakhir[id] = { t: x.t, kuat: Math.round(x.halus) }; siar('nyata'); return { id }; },
  'POST /api/kode': async req => { const b = await badan(req); if (!M.nyata.s.satu(b.id)) throw gagal(404, 'Perangkat tidak ada'); return buatKode(b.id); },
  'POST /api/jeda': async req => { const b = await badan(req); if (!M.nyata.s.satu(b.id)) throw gagal(404, 'Perangkat tidak ada'); M.nyata.s.jeda(b.id, !!b.jeda); M.nyata.pelacak.lupakan(b.id); siar('nyata'); return { ok: true }; },
  'POST /api/hapus': async req => { const b = await badan(req); if (!M.nyata.s.satu(b.id)) throw gagal(404, 'Perangkat tidak ada'); M.nyata.s.hapusOrang(b.id); M.nyata.pelacak.lupakan(b.id); rekam.delete(b.id); M.nyata.latih(); siar('nyata'); return { ok: true }; },
  'POST /api/uji-suara': async req => { const b = await badan(req); fs.writeFileSync(path.join(DATA, 'uji-suara.json'), JSON.stringify({ waktu: new Date().toISOString(), ...b })); return { ok: true }; },
  'POST /api/rekam': async req => { const b = await badan(req); return mulaiRekam(b.id, b.ruangan, b.detik); },
};
function buatKode(id) { for (const [k, v] of kode) if (v.id === id || v.habis < Date.now()) kode.delete(k); let k; do k = String(crypto.randomInt(100000, 1000000)); while (kode.has(k)); kode.set(k, { id, habis: Date.now() + 10 * 6e4 }); return { kode: k, menit: 10 }; }
function alamat() { return Object.values(os.networkInterfaces()).flat().filter(i => i.family === 'IPv4' && !i.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(i.address)).map(i => `http://${i.address}:${PORT}`); }
const JENIS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
export const server = http.createServer(async (req, res) => { try { const u = new URL(req.url, 'http://x'), k = `${req.method} ${u.pathname}`;
  if (HP[k]) return balas(res, 200, await HP[k](req));
  if (!lokal(req)) throw gagal(403, 'Dashboard hanya bisa dibuka dari laptop server');
  if (req.method === 'POST' && req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) throw gagal(403, 'Asal permintaan ditolak');
  if (k === 'GET /api/arus') { const c = { res, mode: mode(u) }; res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store' }); res.write(`data: ${JSON.stringify(status(c.mode))}\n\n`); arus.add(c); req.on('close', () => arus.delete(c)); return; }
  if (DASBOR[k]) return balas(res, 200, await DASBOR[k](req, u));
  if (req.method !== 'GET') throw gagal(404, 'Tidak ada');
  const f = path.join(AKAR, 'public', path.normalize(decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname))); if (!f.startsWith(path.join(AKAR, 'public') + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) throw gagal(404, 'Tidak ada');
  res.writeHead(200, { 'content-type': JENIS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'" }); fs.createReadStream(f).pipe(res);
} catch (e) { if (!e.kode) console.error(e); if (!res.headersSent) balas(res, e.kode || 500, { galat: e.kode ? e.message : 'Kesalahan server' }); } });
server.listen(PORT, LAN ? '0.0.0.0' : '127.0.0.1', () => { console.log(`Denah Hidup: http://localhost:${PORT}`); if (LAN) console.log('Alamat untuk aplikasi HP:', alamat().join('  ') || '(tidak ada jaringan lokal)'); });
