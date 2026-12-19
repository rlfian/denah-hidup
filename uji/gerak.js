// Uji kelayakan: apakah gerakan orang di antara laptop (diam) dan router terlihat di kekuatan sinyal?
// Fase kosong dan jalan bergantian 3 kali; penilaian memakai putaran yang tidak dipakai menentukan ambang.
import { execFile, spawn } from 'node:child_process'; import fs from 'node:fs'; import readline from 'node:readline/promises'; import { pathToFileURL } from 'node:url'; import { nilai } from '../public/nilai.js'; export { nilai };
const JENDELA = 4000, BUANG = 4000; // ms; awal fase dibuang karena orang masih berpindah tempat

export function jendela(data, fase) { // data [[t, rssi]], fase [{jalan, mulai, akhir, putaran}]
  const o = [];
  for (const f of fase) for (let a = f.mulai + BUANG; a + JENDELA <= f.akhir + 50; a += JENDELA) {
    const x = data.filter(d => d[0] >= a && d[0] < a + JENDELA).map(d => d[1]); if (x.length < 5) continue;
    const m = x.reduce((p, q) => p + q, 0) / x.length; o.push({ jalan: f.jalan, putaran: f.putaran, nilai: Math.sqrt(x.reduce((p, q) => p + (q - m) ** 2, 0) / x.length) });
  }
  return o;
}
const baca = () => new Promise(r => execFile('netsh', ['wlan', 'show', 'interfaces'], { windowsHide: true }, (e, s = '') => r({ rssi: +(s.match(/Rssi\s*:\s*(-?\d+)/i)?.[1] ?? NaN), ap: s.match(/BSSID\s*:\s*([0-9a-f:]{17})/i)?.[1] })));
const bunyi = jalan => spawn('powershell', ['-NoProfile', '-Command', jalan ? '1..3|%{[console]::beep(1200,250);sleep -m 120}' : '[console]::beep(500,1400)'], { windowsHide: true, stdio: 'ignore' });
async function utama() {
  const L = +(process.env.DETIK || 40) * 1000, SIAP = +(process.env.SIAP || 25) * 1000, data = [], ap = new Set(), fase = [], tulis = s => process.stdout.write('\r' + s.padEnd(76));
  console.log(`\n  UJI GERAK\n\n  Siapkan dulu:\n  - Laptop DIAM di ruang depan, tercolok charger, jangan disentuh selama uji.\n  - Minta orang lain tidak lewat antara laptop dan router.\n  - Keraskan suara laptop.\n\n  Aba-aba:\n  - 1 bunyi PANJANG : keluar ke teras, lalu DIAM.\n  - 3 bunyi PENDEK  : JALAN mondar-mandir dari ruang depan ke ruang tengah.\n\n  Bergantian 3 kali, sekitar ${Math.ceil((SIAP + 6 * L) / 6e4)} menit. Selesai ditandai 3 pendek lalu 1 panjang.\n`);
  if (!process.env.LANGSUNG) { const r = readline.createInterface({ input: process.stdin, output: process.stdout }); await r.question('  Tekan ENTER kalau siap... '); r.close(); console.log(); }
  const mulai = Date.now() + SIAP; for (let i = 0; i < 6; i++) fase.push({ jalan: i % 2 === 1, putaran: i >> 1, mulai: mulai + i * L, akhir: mulai + (i + 1) * L });
  bunyi(false); let kini = -1;
  while (Date.now() < fase.at(-1).akhir) {
    const i = fase.findIndex(f => Date.now() >= f.mulai && Date.now() < f.akhir); if (i !== kini && i >= 0) { if (i > 0) bunyi(fase[i].jalan); kini = i; }
    const t = Date.now(), b = await baca(); if (!Number.isNaN(b.rssi)) { data.push([t, b.rssi]); ap.add(b.ap); }
    tulis(i < 0 ? `  Bersiap ke teras... ${Math.ceil((mulai - Date.now()) / 1000)}` : `  [${i + 1}/6] ${fase[i].jalan ? 'JALAN mondar-mandir' : 'DIAM di teras'}  sisa ${Math.max(0, Math.ceil((fase[i].akhir - Date.now()) / 1000))} detik  sinyal ${b.rssi} dBm`);
  }
  bunyi(true); setTimeout(() => bunyi(false), 1600);
  if (data.length < 60) { console.log('\n\n  Sinyal Wi-Fi tidak terbaca. Pastikan laptop tersambung Wi-Fi.'); return; }
  const h = nilai(jendela(data, fase)); fs.mkdirSync('data', { recursive: true });
  fs.writeFileSync(process.env.HASIL || 'data/uji-gerak.json', JSON.stringify({ waktu: new Date().toISOString(), ...h, pindahAP: ap.size > 1, bacaan: data.length, fase, data }));
  console.log(`\n\n  HASIL\n  Goyangan sinyal saat kosong : ${h.kosong.toFixed(2)} dB\n  Goyangan sinyal saat jalan  : ${h.jalan.toFixed(2)} dB\n  Tebakan benar               : ${Math.round(h.benar * 100)}% (asal tebak = 50%)\n  Kesimpulan                  : ${{ jelas: 'gerakan TERLIHAT jelas', lemah: 'ada beda, tetapi LEMAH', tidak: 'gerakan TIDAK terlihat' }[h.putusan]}${ap.size > 1 ? '\n  Catatan: laptop berpindah titik akses di tengah uji, sebaiknya diulang.' : ''}\n`);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await utama();
