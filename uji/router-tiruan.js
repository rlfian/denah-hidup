// Router FiberHome tiruan untuk uji. Memeriksa kata sandi terenkripsi dengan cara yang sama seperti router asli.
import http from 'node:http'; import crypto from 'node:crypto';
export async function routerTiruan({ user = 'uji', pass = 'rahasia-uji', port = 0 } = {}) {
  const s = { masuk: false, percobaan: 0, metode: new Set(), hp: [] }, acak = 'qxiyEl6HTT4VgLkgEDkLVLqxiyElG';
  const srv = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => {
    const q = new URLSearchParams(req.method === 'POST' ? b : req.url.split('?')[1]), m = q.get('ajaxmethod'), balas = o => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ sessionid: 'abc', session_valid: s.masuk ? 1 : 0, ...o })); }; s.metode.add(m);
    if (m === 'get_acs_random') return balas({ acsRandom: acak }); if (m === 'get_refresh_sessionid') return balas({});
    if (m === 'do_login') { s.percobaan++; const k = acak.slice(6, 22), d = crypto.createDecipheriv('aes-128-cbc', k, k); let p; try { p = d.update(q.get('loginpd'), 'hex', 'utf8') + d.final('utf8'); } catch {} s.masuk = q.get('username') === user && p === pass && q.get('sessionid') === 'abc'; return balas({ login_result: s.masuk ? 0 : 4 }); }
    if (m === 'get_lan_status' && s.masuk) return balas({ lan_status: { data: s.hp.map(h => ({ MACAddress: h.mac, HostName: h.nama ?? '', AccessType: h.pita ?? '5G', Active: h.aktif ?? 1, rssi: h.rssi, IPAddress: '192_point_168_point_1_point_9' })) } });
    balas({}); }); });
  await new Promise(r => srv.listen(port, '127.0.0.1', r)); return { s, url: `http://127.0.0.1:${srv.address().port}`, tutup: () => new Promise(r => { srv.close(r); srv.closeAllConnections(); }) };
}
