// Mencatat sinyal HP pemilik menurut router selama ia menekan Rekam di aplikasi. Berhenti setelah `perlu` ruangan selesai. HP harus sudah dikaitkan (Perangkat, Beri nama, Milik).
import fs from 'node:fs'; const U = 'http://localhost:4310', perlu = +process.argv[2] || 2, habis = Date.now() + 40 * 6e4, per = {}, j = u => fetch(U + u).then(r => r.json()); let selesai = new Set(), kini = null;
while (Date.now() < habis && selesai.size < perlu) {
  try { const k = await j('/api/keadaan?mode=nyata'), r = await j('/api/rekam'), app = k.orang.filter(o => !o.wifi), o = app.find(o => r[o.id]), h = k.wifi.hp.find(h => app.some(a => a.id === h.milik));
    const ru = o ? r[o.id].ruangan : null; if (kini && ru !== kini && (per[kini]?.length ?? 0) >= 12) selesai.add(kini); kini = ru;
    if (ru && h) (per[ru] ??= []).push([Date.now(), h.kuat, h.pita]); fs.writeFileSync('data/cocok-zona.json', JSON.stringify(per)); } catch {}
  await new Promise(r => setTimeout(r, 5000));
}
for (const r in per) { const x = per[r].slice(4).map(q => q[1]).sort((a, b) => a - b); console.log(r, 'n=' + x.length, 'median', x[x.length >> 1], 'rentang', x[0], x.at(-1), [...new Set(per[r].map(q => q[2]))].join('/')); } if (!Object.keys(per).length) console.log('tidak ada rekaman');
