import { Kamera, dinding, gambarRumah } from '/rumah.js';
import { gambarOrang } from '/manusia.js';
import { Jejak, kunjungan, diRumah, ZONA, diZona } from '/jejak.js';

const $ = s => document.querySelector(s), SEHARI = 864e5, tenang = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (t, a = {}, ...n) => {
  const e = document.createElement(t);
  for (const k in a) k.startsWith('on') ? e.addEventListener(k.slice(2), a[k]) : k === 'style' ? e.style.cssText = a[k] : e.setAttribute(k, a[k]);
  e.append(...n.flat().filter(x => x != null && x !== false)); return e;
};
const jam = (t, d) => new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', ...(d && { second: '2-digit' }) });
async function api(u, b) {
  const r = await fetch(u, b && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }), j = await r.json();
  if (!r.ok) throw new Error(j.galat); return j;
}

const D = await api('/api/denah'), nama = Object.fromEntries(D.ruangan.map(r => [r.id, r.nama])), dd = dinding(D);
D.lebar = Math.max(...D.ruangan.map(r => r.x + r.w)); D.panjang = Math.max(...D.ruangan.map(r => r.y + r.h));
const kam = new Kamera(D);
const S = { mode: new URLSearchParams(location.search).get('mode') === 'nyata' ? 'nyata' : 'simulasi', tab: 'penghuni', langsung: true, main: false, laju: 60, t: Date.now(), hari: 0, selisih: 0, orang: [], v: {}, tampil: {}, saring: '' };
let jejak, arus, tanda = '', panelWaktu = 0, garisWaktu = 0;
const labelR = r => nama[r] ?? ZONA[r]?.[1] ?? { luar: 'HP tidak terdeteksi', jeda: 'Dijeda', belum: 'Belum dikalibrasi', acuan: 'Titik acuan', _acuan: 'posisi tetap' }[r] ?? r;
const kini = () => Date.now() + S.selisih;
const awal = () => S.hari ? new Date(kini() - S.hari * SEHARI).setHours(0, 0, 0, 0) : kini() - SEHARI;
const ujung = () => S.hari ? awal() + SEHARI : kini();

// ---- data
async function muat() {
  const m = S.mode, h = S.hari, r = await api(`/api/riwayat?mode=${m}&dari=${Math.round(awal())}&sampai=${Math.round(ujung())}`);
  if (m !== S.mode || h !== S.hari) return;
  S.v = kunjungan(r.segmen); gambarGaris(); if (S.tab === 'log') panel();
}
function pilihMode(m) {
  Object.assign(S, { mode: m, tampil: {}, v: {}, orang: [], langsung: true, main: false, saring: '', hari: 0 }); $('#hari').value = '0'; tanda = '';
  history.replaceState(0, '', '?mode=' + m); arus?.close(); arus = new EventSource('/api/arus?mode=' + m);
  arus.onmessage = e => {
    const k = JSON.parse(e.data); S.selisih = k.t - Date.now(); Object.assign(S, { orang: k.orang, model: k.model, belum: k.belum, wifi: k.wifi });
    jejak = new Jejak(D, Object.fromEntries(k.orang.map((o, i) => [o.id, i])));
    const q = k.orang.map(o => o.segmen).join();
    if (q !== tanda) { tanda = q; muat(); }
    else if (!S.hari) for (const o of k.orang) { const l = S.v[o.id]?.at(-1); if (l) { l.akhir = l.bagian.at(-1).akhir = o.akhir; l.bagian.at(-1).yakin = o.yakin; } }
    if (S.tab !== 'log' && !$('#isi').contains(document.activeElement)) panel();
  };
  arus.onerror = () => $('#catatan').textContent = 'Sambungan ke server terputus. Mencoba lagi…'; arus.onopen = catatan;
  document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === m)); catatan(); tombol(); panel();
}
// Sosok baru bisa digambar setelah model mengenal minimal 2 ruangan
function kurang() {
  if (S.mode !== 'nyata' || S.model || !S.belum || !S.orang.some(o => o.terpasang)) return null;
  const sudah = D.ruangan.filter(r => !S.belum.includes(r.id)).map(r => r.nama);
  return sudah.length ? `${sudah.join(', ')} sudah terekam. Rekam minimal 1 ruangan lagi supaya sosok muncul di denah.` : 'HP sudah terhubung. Rekam minimal 2 ruangan supaya sosok muncul di denah.';
}
function catatan() {
  const k = kurang(); $('#catatan').classList.toggle('penting', !!k); if (k) { $('#catatan').textContent = k; return; }
  $('#catatan').textContent = S.mode === 'simulasi' ? 'Penghuni dan sinyal di mode ini rekaan. Ruangan ditebak oleh model yang sama dengan data nyata.' : 'Ruangan ditebak dari sinyal Wi-Fi HP. Pose tubuh dan titik di dalam ruangan hanya ilustrasi.';
}

// ---- panel kanan
function panel() {
  catatan();
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === S.tab));
  $('#isi').replaceChildren(...({ penghuni: pPenghuni, log: pLog, perangkat: pPerangkat })[S.tab]().flat().filter(Boolean));
}
function pPenghuni() {
  const o = S.orang.filter(o => !o.acuan);
  if (!o.length) return S.mode === 'simulasi' ? [el('p', { class: 'redup' }, 'Memuat…')] : [
    el('p', {}, 'Belum ada HP yang terpasang.'), el('p', { class: 'redup' }, 'Tambahkan HP penghuni yang sudah setuju, lalu rekam sinyal di tiap ruangan.'),
    el('div', { class: 'alat' }, el('button', { class: 'utama', onclick: () => { S.tab = 'perangkat'; panel(); } }, 'Tambah perangkat'))];
  return [o.map(o => {
    const p = S.langsung ? o : jejak.pada(S.v[o.id], S.t, S.laju) ?? { ruangan: 'luar' }, ada = diRumah(p.ruangan);
    return el('div', { class: 'orang' }, el('i', { style: 'background:' + o.warna }), el('b', {}, o.nama), el('span', { class: 'kanan' }, ada ? Math.round(p.yakin * 100) + '%' : ''),
      el('small', {}, (p.ruangan === 'belum' && o.wifi ? 'Router belum terbaca' : p.ruangan === 'belum' && o.aktif ? `Sinyal diterima (${o.ap} titik akses), ruangan belum bisa ditebak` : labelR(p.ruangan)) + (ada ? `, ${p.aktivitas}` : '') + (S.v[o.id]?.length && p.ruangan !== 'belum' ? sejak(o.id, p) : '')),
      !ada && !o.wifi && kurang() && o.terpasang && el('div', { class: 'alat', style: 'grid-column:2/4' }, el('button', { class: 'utama', onclick: () => dRekam(o) }, 'Rekam ruangan berikutnya')),
      ada && el('div', { class: 'ukur', title: 'Keyakinan model' }, el('span', { style: `width:${p.yakin * 100}%;background:${o.warna}` })));
  }), el('p', { class: 'redup', style: 'margin-top:14px' }, 'Persentase adalah keyakinan model. Makin yakin, makin rapat garis sosoknya.'),
    o.some(x => x.wifi) && el('p', { class: 'redup', style: 'margin-top:8px' }, 'HP tanpa aplikasi hanya diketahui jaraknya dari router. Sosoknya digambar di lingkar jarak itu, bukan di ruangan sebenarnya.')];
}
const sejak = (id, p) => { const k = S.langsung ? S.v[id].at(-1) : null, t = k ? k.mulai : p.sejak; return t ? ` sejak ${jam(t)}` : ''; };
function kejadian() {
  const o = [];
  for (const id in S.v) S.v[id].forEach((k, i) => {
    const l = S.v[id][i - 1]; if (!l || k.ruangan === 'belum') return;
    o.push({ t: k.mulai, akhir: k.akhir, id, ruangan: k.ruangan, yakin: k.bagian.at(-1).yakin, teks: k.ruangan === 'luar' ? 'tidak terdeteksi lagi' : k.ruangan === 'jeda' ? 'menjeda pelacakan' : (diZona(k.ruangan) ? (diZona(l.ruangan) ? 'kini ' : 'tersambung, ') + labelR(k.ruangan).toLowerCase() : (diRumah(l.ruangan) ? 'pindah ke ' : 'terdeteksi di ') + labelR(k.ruangan)) });
  });
  return o.sort((a, b) => b.t - a.t);
}
function pLog() {
  const per = Object.fromEntries(S.orang.map(o => [o.id, o])), k = kejadian().filter(x => per[x.id] && (!S.saring || x.id === S.saring));
  return [el('div', { class: 'alat' }, el('select', { 'aria-label': 'Saring penghuni', onchange: e => { S.saring = e.target.value; panel(); } }, el('option', { value: '' }, 'Semua penghuni'), S.orang.filter(o => !o.acuan).map(o => el('option', { value: o.id, ...(o.id === S.saring && { selected: '' }) }, o.nama))), el('button', { onclick: () => unduh(k, per) }, 'Unduh CSV')),
    k.length ? k.slice(0, 250).map(x => el('button', { class: 'baris', title: 'Putar dari sini', onclick: () => { Object.assign(S, { t: x.t - 3000, langsung: false, main: true, laju: 1, tampil: {} }); $('#laju').value = '1'; tombol(); } }, el('time', {}, jam(x.t)), el('i', { style: 'background:' + per[x.id].warna }), el('span', {}, `${per[x.id].nama} ${x.teks}`))) : el('p', { class: 'redup' }, 'Belum ada kejadian pada rentang ini.')];
}
function unduh(k, per) {
  const q = s => { s = String(s); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replaceAll('"', '""')}"`; }, iso = t => new Date(t).toLocaleString('sv-SE');
  const isi = '\ufeffmulai,sampai,nama,ruangan,keyakinan\r\n' + k.map(x => [iso(x.t), iso(x.akhir), per[x.id].nama, labelR(x.ruangan), diRumah(x.ruangan) ? x.yakin.toFixed(2) : ''].map(q).join()).join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([isi], { type: 'text/csv' })), download: `denah-hidup-${S.mode}.csv` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
let ujiTeks = {};
function pPerangkat() {
  const m = S.model, kunci = S.mode + (m?.sampel ?? 0), uji = el('p', { class: 'redup' }, ujiTeks[kunci] ?? 'Menghitung…');
  if (!ujiTeks[kunci]) api('/api/akurasi?mode=' + S.mode).then(u => { uji.textContent = ujiTeks[kunci] = u.akurasi == null ? 'Akurasi belum bisa diukur. Rekam tiap ruangan minimal 2 kali.' : `Uji silang: ${Math.round(u.akurasi * 100)}% tebakan benar dari ${u.sampel} sampel${S.mode === 'simulasi' ? ' rekaan' : ''}.`; });
  const isi = [el('h2', {}, 'Model ruangan'), el('p', { class: 'redup' }, m ? `Random Forest, ${m.sampel} sampel, ${m.ruangan} ruangan, ${m.ap} titik akses.` : 'Belum dilatih. Perlu rekaman dari minimal 2 ruangan.'), uji,
    S.belum?.length ? el('p', { class: 'redup' }, 'Belum direkam: ' + S.belum.map(labelR).join(', ')) : null, el('h2', {}, 'Perangkat')];
  isi.push(...S.orang.map(o => el('div', { class: 'orang' }, el('i', { style: 'background:' + o.warna }), el('b', {}, o.nama),
    el('span', { class: 'kanan redup' }, o.aktif && o.kuat ? (o.ap ? `${o.ap} AP, ` : '') + `${o.kuat} dBm` : o.wifi ? 'tidak tersambung' : S.mode === 'nyata' && !o.terpasang ? 'belum dipasangkan' : 'tidak terdengar'),
    el('small', {}, o.acuan ? 'Titik acuan, diam di tempat' : labelR(o.ruangan)),
    S.mode === 'nyata' && el('div', { class: 'alat', style: 'grid-column:2/4' }, !o.wifi && el('button', { onclick: () => dRekam(o) }, 'Rekam ruangan'), el('button', { onclick: () => lakukan('/api/jeda', { id: o.id, jeda: !o.jeda }) }, o.jeda ? 'Lanjutkan' : 'Jeda'),
      !o.wifi && el('button', { onclick: async () => dKode(o.nama, await api('/api/kode', { id: o.id })) }, 'Kode baru'), el('button', { onclick: () => dHapus(o) }, 'Hapus')))));
  if (S.mode === 'nyata') isi.push(el('div', { class: 'alat' }, el('button', { class: 'utama', onclick: dTambah }, 'Tambah perangkat')), ...pWifi(),
    el('p', { class: 'redup' }, D.lan ? ['Alamat server untuk HP: ', el('code', {}, D.lan.join(' ') || 'tidak ada jaringan')] : ['HP belum bisa tersambung. Jalankan server dengan ', el('code', {}, 'npm run lan')]),
    el('p', { class: 'redup', style: 'margin-top:8px' }, `Riwayat dihapus otomatis setelah ${D.simpanHari} hari.`));
  return isi;
}

const STATUS = { kosong: 'Isi ROUTER_USER dan ROUTER_PASS di berkas .env supaya HP yang tersambung ke Wi-Fi bisa terbaca.', mulai: 'Menghubungi router…', alamat: 'ROUTER_URL di .env harus alamat jaringan rumah, misalnya http://192.168.1.1.', sandi: 'Nama atau kata sandi router di .env salah. Perbaiki lalu simpan; server mencoba lagi sendiri.', kunci: 'Router menolak login karena terlalu banyak percobaan atau akunnya dikunci. Tunggu beberapa menit, lalu simpan ulang .env.', dipakai: 'Ada yang sedang masuk ke halaman router. Dicoba lagi tiap menit.', putus: 'Router tidak terjangkau. Dicoba lagi sebentar lagi.' };
const namaHP = h => h.nama && h.nama !== 'unknown' ? h.nama : 'HP tanpa nama';
function pWifi() {
  const w = S.wifi; if (!w) return [];
  return [el('h2', {}, 'HP tersambung ke Wi-Fi'), w.status !== 'baik' && el('p', { class: 'redup' }, STATUS[w.status] ?? ''),
    ...w.hp.filter(h => !h.milik?.startsWith('w-')).map(h => { const o = S.orang.find(o => o.id === h.milik); return el('div', { class: 'orang' }, el('i', { style: 'background:' + (o?.warna ?? '#55607a') }), el('b', {}, o?.nama ?? namaHP(h)), el('span', { class: 'kanan redup' }, `${h.kuat} dBm`),
      el('small', {}, o && !o.wifi ? 'Ruangannya dari aplikasi' : `${labelR(h.zona)}, ${h.pita === '5G' ? '5' : '2,4'} GHz${o ? '' : '. Tidak dicatat'}`), !o && el('div', { class: 'alat', style: 'grid-column:2/4' }, el('button', { onclick: () => dWifi(h) }, 'Beri nama'))); })];
}
function dWifi(h) {
  const n = el('input', { type: 'text', maxlength: 40 }), s = el('input', { type: 'checkbox' }), g = el('p', { class: 'galat', role: 'alert' }), app = S.orang.filter(o => !o.wifi && !o.router);
  const m = el('select', { onchange: () => { n.disabled = !!m.value; } }, el('option', { value: '' }, 'Orang baru'), app.map(o => el('option', { value: o.id }, `${o.nama} (sudah memakai aplikasi)`)));
  const kirim = async e => { e.preventDefault(); try { await api('/api/wifi', { id: h.id, nama: n.value, milik: m.value, setuju: s.checked }); $('#dialog').close(); document.activeElement?.blur(); } catch (x) { g.textContent = x.message; } };
  dialog(el('h2', {}, 'Beri nama: ' + namaHP(h)), el('form', { onsubmit: kirim }, app.length ? el('label', {}, 'Milik ', m) : null, el('label', {}, 'Nama', n), el('label', {}, s, 'Pemiliknya tahu dan setuju kehadirannya dicatat'), g, el('button', { class: 'utama' }, 'Simpan'))); n.focus();
}

// ---- dialog
const lakukan = async (u, b) => { try { await api(u, b); document.activeElement?.blur(); } catch (e) { dialog(el('p', { class: 'galat' }, e.message)); } };
function dialog(...n) { const d = $('#dialog'); d.replaceChildren(...n, el('div', { class: 'alat', style: 'justify-content:flex-end;margin-top:18px' }, el('button', { onclick: () => d.close() }, 'Tutup'))); if (!d.open) d.showModal(); return d; }
function dKode(n, k) {
  dialog(el('h2', {}, 'Pasangkan ' + n), el('p', { class: 'kode' }, k.kode), el('p', {}, `Berlaku ${k.menit} menit, sekali pakai.`),
    el('p', { class: 'redup', style: 'margin-top:10px' }, 'Di HP, masukkan alamat server dan kode ini. Di laptop ini, jalankan:'), el('code', {}, `node pengirim/laptop.js ${k.kode}`));
}
function dTambah() {
  const n = el('input', { type: 'text', maxlength: 40, required: '' }), a = el('input', { type: 'checkbox' }), s = el('input', { type: 'checkbox' }), g = el('p', { class: 'galat', role: 'alert' });
  const kirim = async e => { e.preventDefault(); try { dKode(n.value, await api('/api/penghuni', { nama: n.value, acuan: a.checked, setuju: s.checked })); } catch (x) { g.textContent = x.message; } };
  dialog(el('h2', {}, 'Tambah perangkat'), el('form', { onsubmit: kirim }, el('label', {}, 'Nama penghuni atau perangkat', n), el('label', {}, a, 'Perangkat ini diam di tempat (titik acuan)'), el('label', {}, s, 'Pemiliknya tahu dan setuju lokasinya di rumah dicatat'), g, el('button', { class: 'utama' }, 'Buat kode'))); n.focus();
}
function dHapus(o) {
  dialog(el('h2', {}, `Hapus ${o.nama}?`), el('p', {}, 'Riwayat dan rekaman kalibrasinya ikut terhapus permanen.'),
    el('div', { class: 'alat' }, el('button', { class: 'utama', onclick: async () => { tanda = ''; await lakukan('/api/hapus', { id: o.id }); $('#dialog').close(); } }, 'Hapus perangkat')));
}
function dRekam(o) {
  const r = el('select', {}, o.acuan ? el('option', { value: '_acuan' }, 'Posisi tetap perangkat') : D.ruangan.map(r => el('option', { value: r.id }, r.nama)));
  const st = el('p', { class: 'redup', role: 'status' }, o.acuan ? 'Letakkan perangkat di tempat tetapnya.' : 'Berjalan pelan mengelilingi ruangan sambil membawa perangkat selama 90 detik.'); let iv;
  const pantau = async () => { const q = (await api('/api/rekam'))[o.id]; st.textContent = q ? `Merekam ${labelR(q.ruangan)}: ${q.n} sampel, sisa ${q.sisa} detik` : 'Selesai, model dilatih ulang.'; if (!q) { clearInterval(iv); b.disabled = false; } };
  const b = el('button', { class: 'utama', onclick: async () => { try { await api('/api/rekam', { id: o.id, ruangan: r.value, detik: 90 }); b.disabled = true; iv = setInterval(pantau, 1000); } catch (e) { st.textContent = e.message; } } }, 'Mulai merekam');
  dialog(el('h2', {}, 'Rekam ruangan: ' + o.nama), el('label', {}, 'Ruangan ', r), st, el('div', { class: 'alat' }, b)).addEventListener('close', () => clearInterval(iv), { once: true });
}

// ---- garis waktu
const gc = $('#garis'), gg = gc.getContext('2d'), KIRI = 92, warnaR = Object.fromEntries(D.ruangan.map(r => [r.id, r.warna]));
function kanvas(c, g) {
  const r = c.getBoundingClientRect(), q = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * q), h = Math.round(r.height * q);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, r.width, r.height); return [r.width, r.height];
}
function gambarGaris() {
  const [w, h] = kanvas(gc, gg), a = awal(), b = ujung(), o = S.orang.filter(o => !o.acuan), X = t => KIRI + (t - a) / (b - a) * (w - KIRI - 8), bh = Math.min(24, (h - 22) / Math.max(1, o.length));
  gg.font = '12.5px "Segoe UI",sans-serif'; gg.textBaseline = 'middle'; gg.textAlign = 'center';
  for (let t = new Date(a).setMinutes(0, 0, 0); t <= b; t += 36e5) {
    const H = new Date(t).getHours(); if (t < a || H % (w < 700 ? 6 : 3)) continue;
    gg.fillStyle = '#93a0b8'; if (X(t) < w - 20) gg.fillText(String(H).padStart(2, '0') + '.00', X(t), h - 8);
    gg.fillStyle = '#1d2636'; gg.fillRect(X(t), 0, 1, h - 18);
  }
  gg.textAlign = 'left';
  o.forEach((p, i) => {
    const y = i * bh; gg.fillStyle = '#dfe6f3'; gg.fillText(p.nama.length > 11 ? p.nama.slice(0, 10) + '…' : p.nama, 0, y + bh / 2);
    for (const k of S.v[p.id] || []) { if (!diRumah(k.ruangan) && !diZona(k.ruangan)) continue; const x = Math.max(KIRI, X(k.mulai)); gg.globalAlpha = .45 + .5 * k.bagian[0].yakin; gg.fillStyle = warnaR[k.ruangan] ?? ZONA[k.ruangan]?.[2]; gg.fillRect(x, y + 3, Math.max(1, Math.min(w - 8, X(k.akhir)) - x), bh - 6); }
    gg.globalAlpha = 1;
  });
  gg.fillStyle = '#fff'; gg.fillRect(X(S.langsung ? b : S.t) - .75, 0, 1.5, h - 18);
  for (const [k, v] of [['valuetext', jam(S.t)], ['valuemin', Math.round(a)], ['valuemax', Math.round(b)], ['valuenow', Math.round(S.t)]]) gc.setAttribute('aria-' + k, v);
}
const cari = e => { const r = gc.getBoundingClientRect(), f = Math.max(0, Math.min(1, (e.clientX - r.left - KIRI) / (r.width - KIRI - 8))); Object.assign(S, { t: awal() + f * (ujung() - awal()), langsung: false, tampil: {} }); tombol(); gambarGaris(); };
gc.onpointerdown = e => { gc.setPointerCapture(e.pointerId); cari(e); };
gc.onpointermove = e => { if (gc.hasPointerCapture(e.pointerId)) cari(e); };
gc.onkeydown = e => { const d = { ArrowLeft: -6e4, ArrowRight: 6e4, PageDown: -36e5, PageUp: 36e5 }[e.key]; if (d) { e.preventDefault(); S.t = Math.max(awal(), Math.min(ujung(), S.t + d)); S.langsung = false; tombol(); gambarGaris(); } };
function tombol() { $('#putar').textContent = S.main && !S.langsung ? 'Jeda' : 'Putar'; $('#langsung').setAttribute('aria-pressed', S.langsung); panelWaktu = 0; }
$('#putar').onclick = () => { if (S.langsung || S.t >= ujung() - 1000) { S.t = awal(); S.main = true; } else S.main = !S.main; S.langsung = false; tombol(); };
$('#langsung').onclick = () => { Object.assign(S, { langsung: true, main: false, tampil: {} }); if (S.hari) { S.hari = 0; $('#hari').value = '0'; muat(); } tombol(); panel(); };
$('#laju').onchange = e => S.laju = +e.target.value;
for (let i = 0; i <= D.simpanHari; i++) $('#hari').append(el('option', { value: i }, i ? new Date(Date.now() - i * SEHARI).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }) : '24 jam terakhir'));
$('#hari').onchange = e => { S.hari = +e.target.value; Object.assign(S, { langsung: !S.hari, main: false, t: S.hari ? awal() : kini(), tampil: {} }); tombol(); muat(); };
document.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => pilihMode(b.dataset.mode));
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.tab = b.dataset.tab; panel(); });

// ---- layar 3D
const c = $('#layar'), g = c.getContext('2d'), jari = new Map(), zum = f => kam.jarak = Math.max(6, Math.min(38, kam.jarak * f)), miring = v => kam.el = Math.max(.12, Math.min(1.5, v)); let cubit = 0;
c.onpointerdown = e => { c.setPointerCapture(e.pointerId); jari.set(e.pointerId, [e.clientX, e.clientY]); cubit = 0; };
c.onpointerup = c.onpointercancel = e => { jari.delete(e.pointerId); cubit = 0; };
c.onpointermove = e => {
  const l = jari.get(e.pointerId); if (!l) return;
  if (jari.size === 1) { kam.az -= (e.clientX - l[0]) * .006; miring(kam.el + (e.clientY - l[1]) * .005); }
  jari.set(e.pointerId, [e.clientX, e.clientY]);
  if (jari.size === 2) { const [a, b] = [...jari.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (cubit) zum(cubit / d); cubit = d; }
};
c.onwheel = e => { e.preventDefault(); zum(Math.exp(e.deltaY * .0012)); };
c.onkeydown = e => { const k = { ArrowLeft: () => kam.az += .1, ArrowRight: () => kam.az -= .1, ArrowUp: () => miring(kam.el + .08), ArrowDown: () => miring(kam.el - .08), '+': () => zum(.9), '-': () => zum(1.1) }[e.key]; if (k) { e.preventDefault(); k(); } };

const HURUF = '"Segoe UI",sans-serif'; let lalu = performance.now();
function bingkai(n) {
  requestAnimationFrame(bingkai); if (n - lalu < 30) return;
  const dt = Math.min(100, n - lalu); lalu = n;
  if (S.langsung) S.t = kini(); else if (S.main) { S.t += dt * S.laju; if (S.t >= ujung()) { S.t = ujung(); S.main = false; tombol(); } }
  const [w, h] = kanvas(c, g), sempit = w <= 820, ada = [], isi = {}, laju = S.langsung ? 1 : S.laju;
  kam.ukur(w, h, sempit ? 0 : 340, sempit ? 210 + h * .32 : 196);
  if (jejak) for (const o of S.orang) {
    if (o.acuan) continue;
    const p = jejak.pada(S.v[o.id], S.t, laju); if (!p || p.x == null) { delete S.tampil[o.id]; continue; }
    let q = S.tampil[o.id]; if (!q || Math.hypot(p.x - q.x, p.y - q.y) > 1.6) q = S.tampil[o.id] = { x: p.x, y: p.y, arah: p.arah, fase: q?.fase ?? 0 };
    const f = Math.min(1, dt / 120), gx = (p.x - q.x) * f, gy = (p.y - q.y) * f, b = p.arah - q.arah; q.x += gx; q.y += gy; q.arah += Math.atan2(Math.sin(b), Math.cos(b)) * f;
    q.fase += p.pose === 'jalan' ? Math.max(dt / 1000 * 4, Math.min(.5, Math.hypot(gx, gy) * 5)) : tenang ? 0 : dt / 1000 * 2;
    isi[p.ruangan] = Math.max(isi[p.ruangan] || 0, p.yakin); ada.push({ ...p, o, x: q.x, y: q.y, arah: q.arah, fase: q.fase });
  }
  gambarRumah(g, kam, D, dd, isi, n, tenang);
  ada.sort((a, b) => kam.proyeksi([b.x, b.y, 0])[2] - kam.proyeksi([a.x, a.y, 0])[2]); const R = kam.proyeksi([D.router.x, D.router.y, D.router.t]);
  for (const p of ada) if (p.zona) { g.strokeStyle = p.o.warna; g.globalAlpha = .3; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i <= 72; i++) { const s = i * Math.PI / 36, q = kam.proyeksi([D.router.x + Math.cos(s) * p.zona, D.router.y + Math.sin(s) * p.zona, .02]); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); }
  for (const p of ada) {
    const q = kam.proyeksi([p.x, p.y, 1.1]); g.strokeStyle = p.o.warna; g.globalAlpha = .12 + .3 * p.yakin; g.lineWidth = 1; g.setLineDash([2, 6]); g.lineDashOffset = tenang ? 0 : -n / 60;
    g.beginPath(); g.moveTo(R[0], R[1]); g.lineTo(q[0], q[1]); g.stroke(); g.setLineDash([]);
    gambarOrang(g, kam, { ...p, warna: p.o.warna, waktu: tenang ? 0 : n });
  }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '13px ' + HURUF;
  for (const r of D.ruangan) { const p = kam.proyeksi([r.x + r.w / 2, r.y + r.h - .25, 0]); g.globalAlpha = isi[r.id] ? .95 : .6; g.fillStyle = isi[r.id] ? r.warna : '#93a0b8'; g.fillText(r.nama, p[0], p[1]); }
  g.font = '600 14px ' + HURUF; const label = [];
  for (const p of ada) {
    const q = kam.proyeksi([p.x, p.y, p.pose === 'duduk' ? 1.5 : 1.98]); let y = q[1]; while (label.some(l => Math.abs(l[0] - q[0]) < 60 && Math.abs(l[1] - y) < 17)) y -= 17; label.push([q[0], y]);
    g.globalAlpha = p.alfa; g.lineWidth = 4; g.strokeStyle = '#04060a'; g.strokeText(p.o.nama, q[0], y); g.fillStyle = p.o.warna; g.fillText(p.o.nama, q[0], y);
  }
  g.globalAlpha = 1;
  if (n - garisWaktu > 200) {
    garisWaktu = n; gambarGaris(); $('#waktu').textContent = new Date(S.t).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long' }) + ', ' + jam(S.t, 1);
    $('#jam').textContent = S.langsung ? `Langsung, ${S.mode === 'nyata' ? S.orang.filter(o => o.aktif && !o.acuan).length : ada.length} HP terdeteksi` : 'Memutar rekaman';
  }
  if (!S.langsung && S.tab === 'penghuni' && n - panelWaktu > 400) { panelWaktu = n; panel(); }
}
pilihMode(S.mode); requestAnimationFrame(bingkai);
setInterval(() => { if (S.langsung) muat().catch(() => {}); }, 6e4);
