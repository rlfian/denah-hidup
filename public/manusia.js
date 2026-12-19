// Sosok garis: tubuh disusun dari irisan melingkar sepanjang tulang, seperti hasil pindai. Posenya ilustrasi.
const { sin, cos, PI, hypot, max, min } = Math;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const silang = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const satuan = a => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
// profil: [posisi sepanjang tulang, jari-jari samping, jari-jari depan]
const BADAN = [[0, .155, .115], [.12, .175, .125], [.35, .145, .1], [.6, .17, .12], [.8, .195, .12], [.91, .175, .1], [.96, .09, .07], [1, .055, .055]];
const KEPALA = [[0, .045, .05], [.15, .062, .075], [.45, .078, .098], [.7, .078, .1], [.9, .05, .066], [1, .012, .015]];
const PAHA = [[0, .088, .092], [.5, .075, .078], [1, .054, .056]], BETIS = [[0, .054, .056], [.3, .058, .064], [1, .034, .038]], KAKI = [[0, .036, .04], [.6, .045, .03], [1, .03, .014]];
const LENGAN = [[0, .052, .054], [1, .038, .04]], HASTA = [[0, .038, .04], [.8, .025, .027], [.9, .036, .022], [1, .02, .012]];
const radius = (p, u) => {
  for (let i = 1; i < p.length; i++) if (u <= p[i][0]) { const a = p[i - 1], b = p[i], f = (u - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  return p.at(-1).slice(1);
};

// Koordinat lokal: x = samping, y = depan, z = atas (meter)
export function rangka(pose, f) {
  const jalan = pose === 'jalan', duduk = pose === 'duduk', a = jalan ? sin(f) : 0, n = sin(f * .35) * .008;
  const z = duduk ? .5 : .93 + (jalan ? Math.abs(cos(f)) * .025 : 0), miring = duduk ? -.03 : jalan ? .05 : 0, bahu = z + .53 + n;
  const t = [[[0, 0, z - .06], [0, miring, bahu + .04], BADAN, 22], [[0, miring, bahu + .035], [0, miring + .025, bahu + .285], KEPALA, 13]];
  for (const s of [-1, 1]) {
    const q = a * s; let lutut, mata, siku, tangan;
    if (duduk) { lutut = [s * .12, .42, z + .02]; mata = [s * .12, .4, .07]; }
    else { const k = jalan ? max(0, cos(f) * s) * .5 : 0, g = q * .5; lutut = [s * .095, sin(g) * .43, z - cos(g) * .43]; mata = [s * .095, lutut[1] + sin(g - k) * .42, max(.07, lutut[2] - cos(g - k) * .42)]; }
    t.push([[s * .088, 0, z], lutut, PAHA, 12], [lutut, mata, BETIS, 12], [[mata[0], mata[1] - .04, mata[2] - .025], [mata[0] * 1.1, mata[1] + .17, mata[2] - .045], KAKI, 6]);
    const b = [s * .205, miring, bahu - .05], w = jalan ? -q * .55 : 0;
    if (duduk) { siku = [s * .24, .06, bahu - .31]; tangan = [s * .13, .3, z + .1]; }
    else { siku = [s * .25, miring + sin(w) * .28, b[2] - cos(w) * .28]; tangan = [s * .245, siku[1] + sin(w + .35) * .31, siku[2] - cos(w + .35) * .31]; }
    t.push([b, siku, LENGAN, 9], [siku, tangan, HASTA, 11]);
  }
  return t;
}

const acak = n => { const x = sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// o: {x, y, arah, pose, fase, yakin, warna, alfa, waktu}. Keyakinan rendah = garis lebih jarang dan berkedip.
export function gambarOrang(g, kam, o) {
  const ca = cos(o.arah), sa = sin(o.arah), ke = p => [o.x + p[0] * ca + p[1] * sa, o.y - p[0] * sa + p[1] * ca, p[2]];
  const jelas = max(.25, min(1, (o.yakin - .35) / .55)), skala = kam.skala(o.x, o.y, .9), seg = skala > 55 ? 20 : 14, ember = {};
  let no = 0;
  for (const [A0, B0, prof, n0] of rangka(o.pose, o.fase)) {
    const A = ke(A0), B = ke(B0), d = satuan(sub(B, A)), smp = satuan(silang(d, Math.abs(d[2]) > .85 ? [-sa, -ca, 0] : [0, 0, 1])), dpn = silang(smp, d);
    const n = max(3, Math.round(n0 * (.55 + .45 * jelas) * (skala > 70 ? 1.25 : 1)));
    for (let i = 0; i <= n; i++) {
      no++;
      const u = i / n, [ra, rb] = radius(prof, u), P = [0, 1, 2].map(j => A[j] + (B[j] - A[j]) * u), v = kam.pandang(P), h = acak(no * 3.7);
      const jalur = ember[(h < .62 ? o.warna : h < .84 ? '#5b86e0' : '#e6e08a') + (h > .5 ? '1' : '0')] ??= [];
      let lalu = null;
      for (let k = 0; k <= seg; k++) {
        const s = k / seg * 2 * PI, cx = cos(s), cy = sin(s);
        const hadap = [0, 1, 2].reduce((t, j) => t + (smp[j] * cx + dpn[j] * cy) * v[j], 0);
        const ada = hadap < .12 && acak(no * 31 + k * 7 + (jelas < .95 ? Math.floor(o.waktu / 220 + no) * 13 : 0)) < .35 + .65 * jelas;
        const q = kam.proyeksi([0, 1, 2].map(j => P[j] + smp[j] * cx * ra + dpn[j] * cy * rb));
        if (ada && lalu) jalur.push(lalu, q);
        lalu = q;
      }
    }
  }
  g.lineWidth = max(.7, min(1.7, skala / 75)); g.lineCap = 'round';
  for (const k in ember) {
    const j = ember[k]; g.strokeStyle = k.slice(0, -1); g.globalAlpha = o.alfa * (k.at(-1) === '1' ? .95 : .6) * (.45 + .55 * jelas);
    g.beginPath(); for (let i = 0; i < j.length; i += 2) { g.moveTo(j[i][0], j[i][1]); g.lineTo(j[i + 1][0], j[i + 1][1]); } g.stroke();
  }
  g.globalAlpha = 1;
}
