import { nilai, doppler } from './nilai.js';
const $ = s => document.querySelector(s), q = new URLSearchParams(location.search), L = (+q.get('detik') || 32) * 1000, SIAP = (+q.get('siap') || 20) * 1000, JENDELA = 4000, BUANG = 4000;
const tunggu = ms => new Promise(r => setTimeout(r, ms)); let ctx, mik, batal = false;
function berhenti() { batal = true; mik?.getTracks().forEach(t => t.stop()); if (ctx?.state !== 'closed') ctx?.close(); $('#henti').hidden = true; $('#mulai').disabled = false; }
function bunyi(jalan) { const t = ctx.currentTime; for (const [a, l, f] of jalan ? [[0, .2, 1200], [.35, .2, 1200], [.7, .2, 1200]] : [[0, 1.3, 500]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + a); g.gain.linearRampToValueAtTime(.35, t + a + .02); g.gain.setValueAtTime(.35, t + a + l); g.gain.linearRampToValueAtTime(0, t + a + l + .03); o.connect(g).connect(ctx.destination); o.start(t + a); o.stop(t + a + l + .05); } }
const aba = (t, jalan) => { $('#aba').textContent = t; $('#aba').classList.toggle('jalan', !!jalan); };

async function uji() {
  batal = false; $('#mulai').disabled = true; $('#henti').hidden = false; $('#hasil').replaceChildren(); aba('Memeriksa speaker dan mikrofon'); $('#sisa').textContent = 'Izinkan mikrofon kalau peramban bertanya.';
  ctx = new AudioContext({ sampleRate: 48000 }); await ctx.resume();
  mik = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  navigator.wakeLock?.request('screen').catch(() => {});
  const an = ctx.createAnalyser(); an.fftSize = 16384; an.smoothingTimeConstant = 0; an.minDecibels = -200; ctx.createMediaStreamSource(mik).connect(an);
  const S = new Float32Array(an.frequencyBinCount), B = ctx.sampleRate / an.fftSize, osc = ctx.createOscillator(), g = ctx.createGain(); g.gain.value = 0; osc.connect(g).connect(ctx.destination); osc.start();
  const tingkat = async f => { let s = 0; for (let i = 0; i < 4; i++) { await tunggu(120); an.getFloatFrequencyData(S); s += Math.max(S[Math.round(f / B)], S[Math.round(f / B) - 1], S[Math.round(f / B) + 1]); } return s / 4; };
  // mikrofon butuh waktu untuk menyala; sebelum ada data nyata, hasil pemeriksaan tidak berarti
  for (let i = 0, siap = 0; siap < 5; i++) { if (batal) return; if (i > 60) throw new Error('Mikrofon tidak mengirim suara. Periksa apakah mikrofon dimatikan.'); await tunggu(100); an.getFloatFrequencyData(S); siap = S.subarray(0, 6000).every(Number.isFinite) ? siap + 1 : 0; }
  // pilih nada yang paling jelas tertangkap
  let pilih = [-Infinity, 0]; for (const f of [18000, 18500, 19000, 19500, 20000]) { const sunyi = await tingkat(f); osc.frequency.value = f; g.gain.setTargetAtTime(.5, ctx.currentTime, .02); await tunggu(500); const nada = await tingkat(f); g.gain.setTargetAtTime(0, ctx.currentTime, .02); await tunggu(450); if (batal) return; if (Number.isFinite(nada - sunyi) && nada - sunyi > pilih[0]) pilih = [nada - sunyi, f]; }
  const [kuat, F] = pilih;
  if (!(kuat >= 20)) { await simpan({ gagal: 'nada', kuat, F }); berhenti(); aba('Nada tidak tertangkap'); $('#sisa').textContent = `Mikrofon hanya menangkap ${Number.isFinite(kuat) ? kuat.toFixed(0) : 0} dB di atas derau, perlu 20 dB. Naikkan volume ke 100% dan coba lagi.`; return; }
  osc.frequency.value = F; g.gain.setTargetAtTime(.9, ctx.currentTime, .05); $('#grafik').hidden = false;
  const mulai = performance.now() + SIAP, fase = [0, 1, 2, 3, 4, 5].map(i => ({ jalan: i % 2 === 1, putaran: i >> 1, mulai: mulai + i * L, akhir: mulai + (i + 1) * L })), data = []; bunyi(false); let kini = -1, sela = 0, lalu = performance.now();
  while (performance.now() < fase[5].akhir) {
    if (batal) return; const t = performance.now(), i = fase.findIndex(f => t >= f.mulai && t < f.akhir); sela = Math.max(sela, t - lalu); lalu = t;
    if (i !== kini && i >= 0) { if (i) bunyi(fase[i].jalan); kini = i; aba(fase[i].jalan ? 'Jalan mendekat dan menjauh' : 'Di luar ruangan, diam', fase[i].jalan); }
    if (i < 0) { aba('Keluar ruangan'); $('#sisa').textContent = `Mulai dalam ${Math.ceil((mulai - t) / 1000)} detik`; } else $('#sisa').textContent = `Bagian ${i + 1} dari 6, sisa ${Math.ceil((fase[i].akhir - t) / 1000)} detik`;
    an.getFloatFrequencyData(S); const d = doppler(S, B, F); if (Number.isFinite(d)) data.push([t, d]); gambar(data); await tunggu(150);
  }
  bunyi(true); await tunggu(1500); bunyi(false); await tunggu(1500);
  const w = []; for (const f of fase) for (let a = f.mulai + BUANG; a + JENDELA <= f.akhir + 50; a += JENDELA) { const x = data.filter(d => d[0] >= a && d[0] < a + JENDELA).map(d => d[1]); if (x.length >= 5) w.push({ jalan: f.jalan, putaran: f.putaran, nilai: x.reduce((p, r) => p + r, 0) / x.length }); }
  const h = nilai(w); await simpan({ ...h, F, kuat, sela: Math.round(sela), jendela: w }); berhenti();
  aba({ jelas: 'Gerakan terlihat jelas', lemah: 'Ada beda, tetapi lemah', tidak: 'Gerakan tidak terlihat' }[h.putusan], h.putusan === 'jelas'); $('#sisa').textContent = sela > 1500 ? 'Pengukuran sempat terhenti. Biarkan halaman ini tetap di depan, lalu ulangi.' : '';
  const tb = document.createElement('table'); for (const [a, b] of [['Pantulan bergerak saat kosong', h.kosong.toFixed(1) + ' dB'], ['Pantulan bergerak saat jalan', h.jalan.toFixed(1) + ' dB'], ['Tebakan benar (asal tebak 50%)', Math.round(h.benar * 100) + '%'], ['Nada yang dipakai', `${F / 1000} kHz, ${kuat.toFixed(0)} dB di atas derau`]]) { const r = tb.insertRow(); r.insertCell().textContent = a; r.insertCell().textContent = b; } $('#hasil').append(tb);
}
const simpan = o => fetch('/api/uji-suara', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(o) }).catch(() => {});
function gambar(d) { const c = $('#grafik'), k = c.getContext('2d'), x = d.slice(-320), m = Math.max(12, ...x.map(p => p[1])); k.clearRect(0, 0, 640, 120); k.strokeStyle = '#8fd694'; k.lineWidth = 2; k.beginPath(); x.forEach((p, i) => k.lineTo(i * 2, 114 - Math.max(0, p[1]) / m * 104)); k.stroke(); }
$('#mulai').onclick = () => uji().catch(e => { if (batal) return; berhenti(); aba('Uji gagal'); $('#sisa').textContent = e.name === 'NotAllowedError' ? 'Mikrofon belum diizinkan.' : e.name === 'NotFoundError' ? 'Mikrofon tidak ditemukan.' : e.message; });
$('#henti').onclick = () => { berhenti(); aba('Dihentikan'); $('#sisa').textContent = ''; };
