#!/usr/bin/env node
// Heedwell: draws the app icons (a cottage at dusk, in the village's own pixels) in Chromium and writes icons/icon-192.png and icon-512.png.
//   node tools/icons.js
'use strict';
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const ART = `
const cv = document.createElement('canvas'); cv.width = cv.height = 48; const g = cv.getContext('2d');
const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
r(0, 0, 48, 48, '#241820'); r(0, 0, 48, 30, '#3a2a4a'); r(0, 18, 48, 12, '#5a3a50');
r(36, 6, 5, 5, '#f8e8b0'); r(37, 5, 3, 1, '#f8e8b0');
r(0, 34, 48, 14, '#4a6a34'); r(0, 34, 48, 2, '#5a7a3a');
r(9, 24, 30, 16, '#e0d0b0'); r(36, 24, 3, 16, '#b8a888'); r(9, 39, 30, 1, '#6a5040');
for (let y = 0; y < 12; y++) r(6 + y, 13 + y - 1, 36 - 2 * y, 1, y % 3 ? '#8a4a38' : '#a85a40');
r(5, 24, 38, 2, '#5a2a20'); r(30, 8, 4, 8, '#8a7a70');
r(21, 30, 7, 10, '#6a4a30'); r(26, 35, 1, 1, '#e0c060');
r(12, 28, 6, 5, '#ffc860'); r(14, 28, 1, 5, '#6a4a30'); r(31, 28, 5, 5, '#ffc860'); r(33, 28, 1, 5, '#6a4a30');
r(23, 40, 3, 8, '#c8a878');
const out = document.createElement('canvas'); window.icon = n => { out.width = out.height = n; const o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.drawImage(cv, 0, 0, n, n); return out.toDataURL('image/png'); };`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  await p.setContent('<body></body>'); await p.addScriptTag({ content: ART });
  for (const n of [192, 512]) { const d = await p.evaluate(n => window.icon(n), n); fs.writeFileSync(path.join(__dirname, '..', 'icons', `icon-${n}.png`), Buffer.from(d.split(',')[1], 'base64')); }
  await b.close(); console.log('icons written');
})();
