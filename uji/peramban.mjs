// Pemeriksaan tampilan memakai Chrome yang sudah terpasang. Perlu: npm install --no-save playwright-core
// PLAYWRIGHT_DARI boleh menunjuk package.json proyek lain yang sudah memilikinya.
import { createRequire } from 'node:module';
export const buka = (args = []) => createRequire(process.env.PLAYWRIGHT_DARI || import.meta.url)('playwright-core').chromium.launch({ channel: 'chrome', args });
