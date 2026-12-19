// Tangkapan layar untuk pemeriksaan tampilan (server harus sudah menyala)
import { buka } from './peramban.mjs';
const b = await buka(), p = await b.newPage({ viewport: { width: 1440, height: 860 } }), e = [];
p.on('pageerror', x => e.push(x.message)); p.on('console', m => m.type() === 'error' && e.push(m.text()));
await p.goto(process.env.DENAH_URL || 'http://localhost:4310/'); await p.waitForTimeout(2500);
const w = new Date(); w.setHours(19, 0, 0, 0); if (w > new Date()) w.setDate(w.getDate() - 1);
const r = await p.locator('#garis').boundingBox(), f = 1 - (Date.now() - w) / 864e5;
await p.mouse.click(r.x + 92 + f * (r.width - 100), r.y + 20); await p.waitForTimeout(700); await p.screenshot({ path: 'data/a.png' });
await p.selectOption('#laju', '300'); await p.click('#putar'); await p.waitForTimeout(2500); await p.mouse.move(500, 350); for (let i = 0; i < 5; i++) await p.mouse.wheel(0, -120);
await p.click('[data-tab=log]'); await p.waitForTimeout(500); await p.screenshot({ path: 'data/b.png' });
const fps = await p.evaluate(() => new Promise(r => { let n = 0; const a = performance.now(), f = () => { n++; performance.now() - a < 1500 ? requestAnimationFrame(f) : r(Math.round(n / 1.5)); }; f(); }));
await p.click('[data-mode=nyata]'); await p.click('[data-tab=perangkat]'); await p.waitForTimeout(800); await p.screenshot({ path: 'data/c.png' });
await p.setViewportSize({ width: 390, height: 844 }); await p.click('[data-mode=simulasi]'); await p.click('[data-tab=penghuni]'); await p.waitForTimeout(1500); await p.screenshot({ path: 'data/d.png' });
console.log('fps', fps, 'galat', e); await b.close();
