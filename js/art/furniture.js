// Heedwell — what's inside: furniture and fittings, and the walls of rooms. Same painter, same palettes as outside.
//
//   Furniture.make(kind, variant) → a sprite like Props.make's (img, w, h, ox, oy, foot)
//   Furniture.wall(widthTiles, kind) → the back wall of a room, two tiles high (plaster over a wainscot, a beam along the top), as a painter
(function (root) {
'use strict';
const P = root.Pix, { ramp, shade, mix, hex, hash2, noise2 } = P;
const spr = (p, ox, oy, foot) => { p.outline(0.55); return { img: p.canvas(), w: p.w, h: p.h, ox, oy, foot }; };
// a box of wood seen from above and in front: top face and front face
function woodBox(p, x, y, w, topH, frontH, R = 'wood', light = 4) {
  for (let j = 0; j < topH; j++) for (let i = 0; i < w; i++) p.set(x + i, y + j, ramp(R, j === 0 ? light + 1 : (noise2(i / 3, j, 3) > 0.7 ? light - 1 : light)));
  for (let j = 0; j < frontH; j++) for (let i = 0; i < w; i++) p.set(x + i, y + topH + j, ramp(R, j === 0 ? light - 2 : (i % 8 === 0 ? light - 3 : light - 1)));
}

const MAKERS = {
  bed(v = 0) {      // a box bed: head against the wall, a quilt
    const p = P.make(18, 30), q = hex(['#a84a4a', '#4a6a9a', '#6a8a4a', '#8a6aa0', '#c8a050'][v % 5]);
    woodBox(p, 0, 0, 18, 6, 4, 'oak', 3);
    p.rect(1, 6, 16, 20, ramp('wool', 4)); p.ellipse(9, 9, 6, 2.5, ramp('wool', 4)); p.hline(3, 15, 11, ramp('wool', 2));
    p.rect(1, 12, 16, 14, (x, y) => ((x + y) % 6 < 3) ? q : shade(q, -0.15)); p.hline(1, 16, 12, shade(q, 0.3));
    p.rect(0, 26, 18, 4, ramp('oak', 2)); p.hline(0, 17, 26, ramp('oak', 3));
    return spr(p, 0, 30, [1, 2]);
  },
  table(v = 0) { const p = P.make(32, 20); woodBox(p, 0, 0, 32, 10, 3, 'wood', 4); for (const x of [1, 28]) p.rect(x, 13, 3, 7, ramp('wood', 1)); if (v === 1) { p.ellipse(10, 5, 3, 2, ramp('wool', 4)); p.ellipse(22, 5, 4, 2, [190, 140, 80, 255]); } return spr(p, 0, 20, [2, 1]); },
  smalltable() { const p = P.make(16, 18); woodBox(p, 0, 0, 16, 8, 3, 'wood', 4); for (const x of [1, 13]) p.rect(x, 11, 2, 7, ramp('wood', 1)); return spr(p, 0, 18, [1, 1]); },
  chair() { const p = P.make(12, 18); p.rect(2, 0, 8, 7, ramp('wood', 3)); p.hline(2, 9, 0, ramp('wood', 5)); p.rect(1, 7, 10, 4, ramp('wood', 4)); for (const x of [1, 9]) p.rect(x, 11, 2, 7, ramp('wood', 1)); return spr(p, 0, 18, [1, 1]); },
  stool() { const p = P.make(10, 12); p.ellipse(5, 3, 4.5, 2.5, ramp('wood', 4)); for (const x of [1, 7]) p.rect(x, 5, 2, 7, ramp('wood', 1)); return spr(p, 0, 12, [1, 1]); },
  // the settle in the hearing room: a high-backed wooden bench
  settle() { const p = P.make(40, 28); p.rect(0, 0, 40, 14, (x, y) => ramp('oak', y === 0 ? 4 : (x % 10 === 0 ? 1 : 3))); p.rect(0, 14, 40, 6, ramp('oak', 4)); p.hline(0, 39, 14, ramp('oak', 4)); p.rect(0, 20, 40, 5, ramp('oak', 2)); for (const x of [0, 37]) p.rect(x, 0, 3, 28, ramp('oak', 2)); return spr(p, 0, 28, [3, 1]); },
  counter(v = 0) { const w = v ? 16 * v : 48, p = P.make(w, 24); woodBox(p, 0, 0, w, 8, 14, 'plank', 4); for (let x = 2; x < w; x += 12) p.rect(x, 11, 8, 8, ramp('plank', 2)); return spr(p, 0, 24, [w / 16, 1]); },
  oven() { const p = P.make(32, 40); p.ellipse(16, 18, 15, 16, (x, y, nx, ny) => ramp('stone', ny < -0.4 ? 4 : nx > 0.4 ? 2 : 3)); p.rect(1, 18, 30, 20, (x, y) => ramp('stone', (y % 4 === 0 || (x + (y >> 2) * 3) % 7 === 0) ? 1 : 3)); p.ellipse(16, 27, 7, 6, [40, 26, 22, 255]); p.rect(9, 27, 14, 6, [40, 26, 22, 255]); p.ellipse(16, 30, 5, 3, [240, 130, 50, 255]); p.hline(13, 19, 31, [255, 210, 90, 255]); return spr(p, 0, 40, [2, 1]); },
  anvil() { const p = P.make(24, 18); p.rect(2, 2, 18, 3, ramp('iron', 4)); p.rect(20, 3, 4, 2, ramp('iron', 3)); p.rect(4, 5, 14, 2, ramp('iron', 2)); p.rect(8, 7, 7, 4, ramp('iron', 2)); p.rect(5, 11, 13, 7, (x) => ramp('bark', x < 9 ? 3 : 2)); return spr(p, 0, 18, [1, 1]); },
  forgehearth() { const p = P.make(32, 44); p.rect(0, 0, 32, 44, (x, y) => ramp('stone', (y % 5 === 0 || (x + (y / 5 | 0) * 3) % 8 === 0) ? 1 : 2)); p.rect(4, 20, 24, 12, [30, 20, 18, 255]); for (let x = 5; x < 27; x++) { p.set(x, 30, [240, 110, 40, 255]); p.set(x, 29, (x % 3) ? [255, 190, 70, 255] : [220, 80, 30, 255]); p.set(x, 31, [180, 60, 30, 255]); } p.rect(0, 32, 32, 4, ramp('stone', 4)); return spr(p, 0, 44, [2, 1]); },
  fireplace() { const p = P.make(32, 40); p.rect(0, 4, 32, 36, (x, y) => ramp('stone', (y % 5 === 0 || (x + (y / 5 | 0) * 3) % 8 === 0) ? 1 : 3)); p.rect(0, 0, 32, 5, ramp('oak', 3)); p.rect(6, 18, 20, 18, [28, 18, 16, 255]); p.ellipse(16, 33, 7, 3, [240, 120, 40, 255]); p.ellipse(16, 31, 4, 3, [255, 200, 80, 255]); p.rect(9, 34, 14, 2, ramp('wood', 2)); return spr(p, 0, 40, [2, 1]); },
  shelf(v = 0) { const p = P.make(32, 34); p.rect(0, 0, 32, 34, ramp('wood', 2)); for (const y of [2, 12, 22]) { p.rect(1, y + 8, 30, 2, ramp('wood', 4)); for (let x = 2; x < 30; x += 5) { const c = v === 1 ? [[196, 150, 90], [176, 120, 64], [210, 170, 110]][(x + y) % 3] : v === 2 ? [[120, 60, 50], [60, 80, 120], [80, 110, 60], [150, 120, 60]][(x + y) % 4] : [[200, 196, 180], [140, 100, 70], [180, 150, 90]][(x + y) % 3]; p.rect(x, y + (v === 2 ? 1 : 4), 4, v === 2 ? 7 : 4, c.concat(255)); } } return spr(p, 0, 34, [2, 1]); },
  bookcase() { return MAKERS.shelf(2); },
  desk() { const p = P.make(32, 22); woodBox(p, 0, 0, 32, 10, 10, 'oak', 3); p.rect(4, 2, 8, 6, ramp('wool', 4)); p.hline(5, 10, 4, ramp('stone', 2)); p.hline(5, 9, 6, ramp('stone', 2)); p.rect(22, 3, 3, 4, ramp('iron', 1)); p.set(23, 2, [230, 230, 240, 255]); p.rect(14, 2, 6, 7, [196, 160, 110, 255]); return spr(p, 0, 22, [2, 1]); },
  chest() { const p = P.make(20, 16); woodBox(p, 0, 0, 20, 6, 9, 'wood', 3); p.hline(0, 19, 6, ramp('iron', 2)); p.rect(9, 7, 3, 3, ramp('brass', 3)); return spr(p, 0, 16, [1, 1]); },
  barrel() { return root.Props.make('barrel'); },
  sacks() { const p = P.make(24, 18); for (const [x, y] of [[7, 10], [17, 10], [12, 6]]) p.ellipse(x, y, 6, 6, (xx, yy, nx, ny) => ramp('sand', ny < -0.3 ? 4 : nx > 0.4 ? 1 : 3)); return spr(p, 0, 18, [1, 1]); },
  millstone() { const p = P.make(40, 28); p.ellipse(20, 14, 19, 12, (x, y, nx, ny) => ramp('stone', ny < -0.3 ? 4 : 3)); p.ellipse(20, 12, 14, 8, ramp('stone', 4)); p.ellipse(20, 12, 3, 2, ramp('iron', 1)); p.rect(18, 0, 4, 12, ramp('oak', 3)); p.rect(4, 22, 32, 5, ramp('stone', 2)); return spr(p, 0, 28, [2, 1]); },
  workbench() { const p = P.make(40, 22); woodBox(p, 0, 0, 40, 9, 4, 'plank', 4); for (const x of [2, 36]) p.rect(x, 13, 2, 9, ramp('plank', 1)); p.rect(6, 3, 10, 2, ramp('iron', 3)); p.rect(24, 2, 2, 6, ramp('wood', 2)); p.rect(26, 2, 6, 2, ramp('iron', 3)); return spr(p, 0, 22, [2, 1]); },
  loom() { const p = P.make(32, 30); for (const x of [1, 28]) p.rect(x, 0, 3, 30, ramp('wood', 2)); p.rect(1, 2, 30, 2, ramp('wood', 3)); p.rect(4, 6, 24, 14, (x, y) => (x + y) % 2 ? [180, 120, 140, 255] : [150, 96, 120, 255]); p.rect(1, 20, 30, 3, ramp('wood', 4)); return spr(p, 0, 30, [2, 1]); },
  candlerack() { const p = P.make(32, 24); woodBox(p, 0, 6, 32, 6, 10, 'wood', 3); for (let x = 3; x < 30; x += 4) { p.rect(x, 0, 2, 7, [240, 232, 210, 255]); p.vline(x, 0, 6, [255, 250, 236, 255]); } return spr(p, 0, 24, [2, 1]); },
  washtub() { const p = P.make(24, 18); p.ellipse(12, 10, 11, 7, ramp('wood', 3)); p.ellipse(12, 8, 9, 4.5, ramp('water', 3)); p.ellipse(9, 7, 3, 1.5, ramp('wool', 4)); p.hline(1, 23, 12, ramp('iron', 2)); return spr(p, 0, 18, [1, 1]); },
  mangle() { const p = P.make(20, 26); p.rect(2, 0, 3, 26, ramp('iron', 2)); p.rect(15, 0, 3, 26, ramp('iron', 2)); p.rect(2, 6, 16, 4, ramp('wood', 4)); p.rect(2, 11, 16, 4, ramp('wood', 3)); p.ellipse(18, 6, 3, 3, ramp('iron', 3)); return spr(p, 0, 26, [1, 1]); },
  line() { const p = P.make(48, 22); p.rect(1, 0, 2, 22, ramp('wood', 2)); p.rect(45, 0, 2, 22, ramp('wood', 2)); p.hline(2, 46, 3, ramp('straw', 2)); for (const [x, c] of [[6, '#f0ece2'], [16, '#a8c0e0'], [26, '#e8c0c8'], [36, '#f0ece2']]) p.rect(x, 4, 8, 10, (xx, yy) => shade(hex(c), yy % 3 === 0 ? -0.1 : 0)); return spr(p, 0, 22, [3, 1]); },
  rug(v = 0) { const p = P.make(48, 32), c = hex(['#8a3a3a', '#3a5a7a', '#6a5a3a'][v % 3]); p.rect(0, 0, 48, 32, (x, y) => (x < 2 || y < 2 || x > 45 || y > 29) ? shade(c, 0.35) : ((x + y) % 8 === 0 || (x - y + 64) % 8 === 0) ? shade(c, 0.2) : c); return { img: p.canvas(), w: 48, h: 32, ox: 0, oy: 32, foot: [0, 0], flat: true }; },
  plant() { const p = P.make(14, 20); p.rect(3, 12, 8, 8, ramp('tile', 3)); p.hline(2, 11, 12, ramp('tile', 4)); root.Props.canopy(p, [[7, 7, 5], [4, 9, 3], [10, 9, 3]], 'leaf', 9); return spr(p, 0, 20, [1, 1]); },
  wardrobe() { const p = P.make(24, 40); woodBox(p, 0, 0, 24, 4, 36, 'oak', 3); p.vline(12, 6, 38, ramp('oak', 1)); p.set(10, 20, ramp('brass', 4)); p.set(14, 20, ramp('brass', 4)); return spr(p, 0, 40, [2, 1]); },
  keg() { const p = P.make(32, 26); for (const x of [8, 24]) { p.ellipse(x, 13, 7, 9, (xx, yy, nx) => ramp('wood', nx < -0.3 ? 4 : nx > 0.5 ? 1 : 3)); p.hline(x - 6, x + 6, 8, ramp('iron', 2)); p.hline(x - 6, x + 6, 18, ramp('iron', 2)); p.rect(x - 1, 12, 2, 2, ramp('brass', 3)); } return spr(p, 0, 26, [2, 1]); },
  painting(v = 0) { const p = P.make(20, 16); p.rect(0, 0, 20, 16, ramp('brass', 3)); p.rect(2, 2, 16, 12, (x, y) => y < 8 ? [120, 160, 200, 255] : [90, 130, 70, 255]); return { img: p.canvas(), w: 20, h: 16, ox: 0, oy: 16, foot: [0, 0], wall: true }; },
  window() { const p = P.make(16, 18); p.rect(0, 0, 16, 18, ramp('oak', 2)); p.rect(2, 2, 12, 13, (x, y) => (x === 7 || x === 8 || y === 8) ? ramp('oak', 1) : (x - y > 0 && x - y < 3) ? [200, 230, 240, 255] : [140, 190, 220, 255]); p.rect(0, 15, 16, 3, ramp('lime', 4)); return { img: p.canvas(), w: 16, h: 18, ox: 0, oy: 18, foot: [0, 0], wall: true, light: true }; },
  sconce() { const p = P.make(8, 12); p.rect(3, 4, 2, 8, ramp('iron', 2)); p.rect(2, 2, 4, 3, [240, 230, 210, 255]); p.set(3, 0, [255, 220, 120, 255]); p.set(3, 1, [255, 180, 60, 255]); return { img: p.canvas(), w: 8, h: 12, ox: 0, oy: 12, foot: [0, 0], wall: true, glow: true }; },
  hearthrug() { return MAKERS.rug(0); },
};

// The back wall of a room, n tiles wide and two high: a beam at the top, limewashed plaster, a timber wainscot at the bottom.
function wall(n, kind = 'plaster') {
  const p = P.make(n * 16, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < n * 16; x++) {
    let c;
    if (y < 4) c = ramp('oak', y === 0 ? 1 : y === 3 ? 1 : 3);
    else if (kind === 'stone') { const row = Math.floor((y - 4) / 5), lx = (x + (row % 2) * 6) % 12; c = ((y - 4) % 5 === 4 || lx === 0) ? ramp('stone', 1) : ramp('stone', 3 - (hash2(Math.floor((x + (row % 2) * 6) / 12), row, 4) > 0.7 ? 1 : 0)); if (y >= 24) c = shade(c, -0.08); }
    else if (y < 22) { const n_ = noise2(x / 4, y / 4, 5); c = kind === 'paper' ? ((x % 8 < 4) ? [150, 110, 100, 255] : [160, 120, 108, 255]) : ramp('lime', n_ > 0.7 ? 5 : 4); }
    else if (y === 22) c = ramp('wood', 4);
    else c = ramp('wood', (x % 12 === 0) ? 1 : y === 31 ? 1 : 3);
    p.set(x, y, c);
  }
  return p;
}

const cache = new Map();
function make(kind, variant) { const k = kind + ':' + variant; if (!cache.has(k)) cache.set(k, MAKERS[kind](variant)); return cache.get(k); }
root.Furniture = { make, wall, MAKERS };
})(typeof window !== 'undefined' ? window : globalThis);
