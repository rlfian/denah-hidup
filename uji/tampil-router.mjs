// Memeriksa tampilan fitur HP tersambung memakai router tiruan dan data sementara.
import { buka } from './peramban.mjs'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { routerTiruan } from './router-tiruan.js';
const dir = process.argv[2] ?? fs.mkdtempSync(path.join(os.tmpdir(), 'denah-tampil-'));
const r = await routerTiruan(); r.s.hp = [['Contoh-HP-A', -58], ['Contoh-HP-B', -71], ['Contoh-HP-C', -83], ['Tamu', -66]].map(([nama, rssi], i) => ({ mac: 'aa:bb:cc:00:00:0' + i, nama, rssi }));
fs.writeFileSync(dir + '/.env', `ROUTER_URL=${r.url}\nROUTER_USER=uji\nROUTER_PASS=rahasia-uji\n`);
const p = spawn(process.execPath, ['--no-warnings', 'server/index.js'], { env: { ...process.env, PORT: 4377, DENAH_DATA: dir, DENAH_PETA: 'denah-contoh.json', DENAH_ENV: dir + '/.env' }, stdio: 'inherit' }), U = 'http://localhost:4377';
for (let i = 0; i < 120; i++) { try { await fetch(U); break; } catch { await new Promise(r => setTimeout(r, 250)); } }
const b = await buka(), h = await b.newPage({ viewport: { width: 1440, height: 860 } }), e = []; h.on('pageerror', x => e.push(x.message)); h.on('console', m => m.type() === 'error' && e.push(m.text()));
await h.goto(U + '/?mode=nyata'); await h.click('[data-tab=perangkat]'); await h.waitForTimeout(1500);
for (const n of ['Teman A', 'Teman B', 'Teman C']) { await h.locator('#isi button', { hasText: 'Beri nama' }).first().click(); if (n === 'Teman A') { await h.click('dialog .utama'); await h.waitForTimeout(300); console.log('tanpa setuju:', await h.textContent('dialog .galat')); await h.screenshot({ path: dir + '/c.png' }); } await h.fill('dialog input[type=text]', n); await h.check('dialog input[type=checkbox]'); await h.click('dialog .utama'); await h.waitForTimeout(700); }
await h.waitForTimeout(1500); await h.screenshot({ path: dir + '/a.png' }); await h.click('[data-tab=penghuni]'); await h.waitForTimeout(600); await h.screenshot({ path: dir + '/b.png' });
const s = await (await fetch(U + '/api/keadaan?mode=nyata')).text(); console.log('kata sandi atau alamat HP bocor:', /rahasia-uji|aa:bb/.test(s), 'galat', e); console.log('gambar:', dir); await b.close(); p.kill(); await r.tutup();
