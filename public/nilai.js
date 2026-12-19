// Penilaian uji gerak yang dipakai bersama oleh uji Wi-Fi (Node) dan uji suara (peramban).
const seimbang = (w, b) => { const k = j => { const s = w.filter(x => x.jalan === j); return s.filter(x => (x.nilai > b) === j).length / (s.length || 1); }; return (k(true) + k(false)) / 2; };
export function nilai(w) {
  const J = w.filter(x => x.jalan), K = w.filter(x => !x.jalan), rata = a => a.reduce((p, x) => p + x.nilai, 0) / (a.length || 1); let menang = 0;
  for (const j of J) for (const k of K) menang += j.nilai > k.nilai ? 1 : j.nilai === k.nilai ? .5 : 0;
  // ambang ditentukan dari dua putaran, lalu diuji pada putaran yang belum pernah dilihat
  const putaran = [...new Set(w.map(x => x.putaran))].map(p => {
    const latih = w.filter(x => x.putaran !== p), v = [...new Set(latih.map(x => x.nilai))].sort((a, b) => a - b); let terbaik = [0, 0];
    for (let i = 0; i < v.length - 1; i++) { const b = (v[i] + v[i + 1]) / 2, s = seimbang(latih, b); if (s > terbaik[0]) terbaik = [s, b]; }
    return seimbang(w.filter(x => x.putaran === p), terbaik[1]);
  });
  const benar = putaran.reduce((p, q) => p + q, 0) / (putaran.length || 1);
  return { benar, putaran, auc: menang / (J.length * K.length || 1), kosong: rata(K), jalan: rata(J), n: w.length, putusan: benar >= .8 && Math.min(...putaran) >= .65 ? 'jelas' : benar >= .65 ? 'lemah' : 'tidak' };
}
// Pergeseran Doppler: energi di dekat nada (30-140 Hz: orang berjalan sampai sekitar 1,3 m/detik) dibanding energi di daerah yang lebih jauh (derau biasa), dalam dB.
export function doppler(spektrum, lebarBin, f) {
  const daya = (a, b) => { let s = 0, n = 0; for (const q of [-1, 1]) for (let i = Math.ceil(a / lebarBin); i <= b / lebarBin; i++) { s += 10 ** (Math.max(-200, spektrum[Math.round(f / lebarBin) + q * i]) / 10); n++; } return s / n; };
  return 10 * Math.log10(daya(30, 140) / daya(500, 800));
}
