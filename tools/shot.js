// node tools/shot.js <url-or-file> <out.png> [w h] — screenshot a page (for checking the art)
const { chromium } = require('playwright'); const path = require('path');
(async () => { const [,, u, out, w = 1500, h = 900] = process.argv; const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: +w, height: +h } });
  pg.on('console', m => console.log('console:', m.text())); pg.on('pageerror', e => console.log('pageerror:', e.message));
  await pg.goto(u.startsWith('http') ? u : 'file://' + path.resolve(u)); await pg.waitForFunction('window.done', null, { timeout: 60000 }).catch(e => console.log('timeout')); await pg.waitForTimeout(300);
  await pg.screenshot({ path: out }); await b.close(); })();
