// Uji halaman sonar dengan ruangan tiruan: keluaran speaker dikembalikan ke mikrofon, ditambah pantulan yang jaraknya berubah saat ada gerakan.
import { buka } from './peramban.mjs';
const b = await buka(['--autoplay-policy=no-user-gesture-required', '--mute-audio']);
const coba = async jenis => {
  const p = await b.newPage({ viewport: { width: 900, height: 760 } }), e = []; p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()));
  await p.route('**/api/uji-suara', r => r.fulfill({ json: { ok: true } }));
  await p.addInitScript(jenis => {
    const asli = AudioNode.prototype.connect; let keluar, tunda;
    const siap = c => { if (keluar) return; keluar = c.createMediaStreamDestination(); const g = c.createGain(); g.gain.value = .02; tunda = c.createDelay(); tunda.delayTime.value = .01; asli.call(tunda, g); asli.call(g, keluar);
      const n = c.createBufferSource(), u = c.createBuffer(1, 48000, 48000), d = u.getChannelData(0); for (let i = 0; i < 48000; i++) d[i] = (Math.random() - .5) * .002; n.buffer = u; n.loop = true; asli.call(n, keluar); n.start();
      const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = .5; lg.gain.value = 0; asli.call(l, lg); asli.call(lg, tunda.delayTime); l.start(); setInterval(() => { lg.gain.value = jenis === 'gerak' && document.querySelector('#aba').classList.contains('jalan') ? .0018 : 0; }, 50); };
    AudioNode.prototype.connect = function (t, ...a) { if (t === this.context.destination) { siap(this.context); if (jenis !== 'bisu') { asli.call(this, keluar); asli.call(this, tunda); } } return asli.call(this, t, ...a); };
    navigator.mediaDevices.getUserMedia = async () => { while (!keluar) { const c = window.__c; if (c) siap(c); await new Promise(r => setTimeout(r, 10)); } return keluar.stream; };
    const A = AudioContext; window.AudioContext = class extends A { constructor(...x) { super(...x); window.__c = this; } };
  }, jenis);
  await p.goto('http://localhost:4310/uji-suara.html?detik=8.2&siap=1'); await p.click('#mulai'); if (jenis === 'gerak') { await p.waitForFunction(() => document.querySelector('#aba').classList.contains('jalan')); await p.waitForTimeout(2500); await p.screenshot({ path: 'data/s.png' }); }
  await p.waitForFunction(() => document.querySelector('#henti').hidden && document.querySelector('#aba').textContent, null, { timeout: 75000 }); const t = await p.evaluate(() => [document.querySelector('#aba').textContent, document.querySelector('#hasil').innerText, document.querySelector('#sisa').textContent].join(' | ').replace(/\s+/g, ' ')); console.log(jenis, '->', t, e);
};
await Promise.all(['gerak', 'diam', 'bisu'].map(coba)); await b.close();
