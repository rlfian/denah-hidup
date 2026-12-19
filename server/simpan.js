// Penyimpanan SQLite bawaan Node. Yang disimpan hanya segmen ruangan, bukan sinyal mentah harian.
import { DatabaseSync } from 'node:sqlite';
import { BATAS_HILANG } from './pelacak.js';
export class Simpan {
  constructor(berkas) { const d = this.d = new DatabaseSync(berkas);
    d.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL; PRAGMA secure_delete=ON;
      CREATE TABLE IF NOT EXISTS orang(id TEXT PRIMARY KEY, nama TEXT NOT NULL, warna TEXT, acuan INT DEFAULT 0, jeda INT DEFAULT 0, token TEXT UNIQUE, dibuat INT);
      CREATE TABLE IF NOT EXISTS segmen(no INTEGER PRIMARY KEY, id TEXT, ruangan TEXT, aktivitas TEXT, mulai INT, akhir INT, yakin REAL);
      CREATE INDEX IF NOT EXISTS iseg ON segmen(id, mulai); CREATE INDEX IF NOT EXISTS iakh ON segmen(akhir);
      CREATE TABLE IF NOT EXISTS sidik(no INTEGER PRIMARY KEY, id TEXT, ruangan TEXT, sesi TEXT, t INT, sinyal TEXT);
      CREATE TABLE IF NOT EXISTS atur(k TEXT PRIMARY KEY, v TEXT);`);
    if (!d.prepare('PRAGMA table_info(orang)').all().some(k => k.name === 'mac')) d.exec('ALTER TABLE orang ADD COLUMN mac TEXT');
    const q = s => d.prepare(s);
    this.q = { akhir: q('SELECT * FROM segmen WHERE id=? ORDER BY mulai DESC, no DESC LIMIT 1'), tambah: q('INSERT INTO segmen(id,ruangan,aktivitas,mulai,akhir,yakin) VALUES(?,?,?,?,?,?)'), panjang: q('UPDATE segmen SET akhir=?, yakin=? WHERE no=?'),
      riwayat: q('SELECT no,id,ruangan,aktivitas,mulai,akhir,yakin FROM segmen WHERE akhir>=? AND mulai<=? ORDER BY mulai, no') }; }
  orang() { return this.d.prepare('SELECT id,nama,warna,acuan,jeda,dibuat,token IS NOT NULL AS terpasang, mac IS NOT NULL AS router FROM orang ORDER BY dibuat, id').all().map(o => ({ ...o, acuan: !!o.acuan, jeda: !!o.jeda, terpasang: !!o.terpasang, router: !!o.router, wifi: o.id.startsWith('w-') })); }
  satu(id) { return this.d.prepare('SELECT * FROM orang WHERE id=?').get(id); }
  token(h) { return this.d.prepare('SELECT * FROM orang WHERE token=?').get(h); }
  tambahOrang(o) { this.d.prepare('INSERT OR REPLACE INTO orang(id,nama,warna,acuan,dibuat,token) VALUES(?,?,?,?,?,?)').run(o.id, o.nama, o.warna ?? null, o.acuan ? 1 : 0, o.dibuat ?? Date.now(), o.token ?? null); }
  mac(h) { return this.d.prepare('SELECT * FROM orang WHERE mac=?').get(h); }
  aturMac(id, h) { this.d.prepare('UPDATE orang SET mac=NULL WHERE mac=?').run(h); this.d.prepare('UPDATE orang SET mac=? WHERE id=?').run(h, id); }
  pasang(id, h) { this.d.prepare('UPDATE orang SET token=? WHERE id=?').run(h, id); }
  jeda(id, j) { this.d.prepare('UPDATE orang SET jeda=? WHERE id=?').run(j ? 1 : 0, id); }
  hapusOrang(id) { for (const t of ['segmen', 'sidik', 'orang']) this.d.prepare(`DELETE FROM ${t} WHERE id=?`).run(id); }
  catat(id, t, ruangan, aktivitas, yakin, celah = 'luar') { const a = this.q.akhir.get(id);
    if (a && t < a.akhir) return; // kiriman terlambat tidak boleh mengacak riwayat
    if (a && a.ruangan === ruangan && a.aktivitas === aktivitas && (t - a.akhir <= BATAS_HILANG || ruangan === 'luar' || ruangan === 'jeda')) { this.q.panjang.run(t, a.yakin * 0.9 + yakin * 0.1, a.no); return; }
    if (a && ruangan === 'luar') { this.q.tambah.run(id, 'luar', 'diam', a.akhir, t, 0); return; }
    if (a && t - a.akhir <= BATAS_HILANG) this.q.panjang.run(t, a.yakin, a.no); else if (a) this.q.tambah.run(id, celah, 'diam', a.akhir, t, 0);
    this.q.tambah.run(id, ruangan, aktivitas, t, t, yakin); }
  akhir(id) { return this.q.akhir.get(id); }
  riwayat(a, b) { return this.q.riwayat.all(a, b); }
  simpanSidik(id, ruangan, sesi, t, sinyal) { this.d.prepare('INSERT INTO sidik(id,ruangan,sesi,t,sinyal) VALUES(?,?,?,?,?)').run(id, ruangan, sesi, t, JSON.stringify(sinyal)); }
  sidik() { return this.d.prepare('SELECT id,ruangan,sesi,t,sinyal FROM sidik ORDER BY no').all().map(s => ({ ...s, sinyal: JSON.parse(s.sinyal) })); }
  hapusSidik() { this.d.exec('DELETE FROM sidik'); }
  buangLama(t) { return this.d.prepare('DELETE FROM segmen WHERE akhir<?').run(t).changes; }
  atur(k, v) { if (v === undefined) return this.d.prepare('SELECT v FROM atur WHERE k=?').get(k)?.v; this.d.prepare('INSERT OR REPLACE INTO atur VALUES(?,?)').run(k, String(v)); }
  banyak(fn) { this.d.exec('BEGIN'); try { fn(); this.d.exec('COMMIT'); } catch (e) { this.d.exec('ROLLBACK'); throw e; } }
}
