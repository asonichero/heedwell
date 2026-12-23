// Heedwell — buildings from outside, painted in the three-quarter view: the front wall seen straight on, the roof's near slope above it
// seen from above. Built from a few parts (walls of limewash in an oak frame, field stone or boards; roofs of thatch, slate or clay tile;
// leaded windows with shutters and window boxes; plank doors; chimneys; hanging signs) so every house in the village is its own but all
// of a piece.
//
//   Buildings.make(spec) → { img, lit (the windows alone, lamplit, for the evening), w, h, ox, oy, foot: [w, d], doors: [{ tx, kind }] }
//   spec: { w (tiles), d (footprint rows), wall: 'frame'|'stone'|'plank'|'ashlar', roof: 'thatch'|'slate'|'tile', wallH (px), roofH (px),
//           doors: [{ at (tile from the left), kind: 'plank'|'arched'|'double'|'open', colour }], windows: [{ at, y (from the wall's top), w, h, shutters, box }],
//           chimneys: [at], sign: { at, kind }, upper: [{ at }] (upper windows: two storeys), hearth: true (the forge's open front) }
(function (root) {
'use strict';
const P = root.Pix, { ramp, shade, mix, hex, hash2, noise2 } = P;
const OV = 5;      // how far the roof's eaves hang past the walls, each side

function make(spec) {
  const w = spec.w * 16, wallH = spec.wallH || 30, roofH = spec.roofH || 40, W = w + OV * 2, H = roofH + wallH + 2;
  const p = P.make(W, H + 12), lit = P.make(W, H + 12);       // (+12: room above for a chimney)
  const top = 12, wallTop = top + roofH - 4, wallBot = top + roofH + wallH;       // (the wall's top tucks 4px up under the eaves)
  const seed = (spec.seed || 1) * 97 + spec.w * 13 + wallH;
  const x0 = OV, x1 = OV + w - 1;

  // ── The wall ──
  paintWall(p, spec.wall || 'frame', x0, x1, wallTop, wallBot, seed, spec);
  // the stone footing along the bottom
  if (spec.wall !== 'stone' && spec.wall !== 'ashlar') for (let x = x0; x <= x1; x++) for (let y = wallBot - 4; y < wallBot; y++) { const row = y - (wallBot - 4), k = Math.floor((x + (row > 1 ? 2 : 0)) / 4); p.set(x, y, (x + (row > 1 ? 2 : 0)) % 4 === 0 || row === 2 ? ramp('stone', 1) : ramp('stone', 2 + (hash2(k, row > 1 ? 1 : 0, seed) > 0.6 ? 1 : 0))); }
  // ── Windows, doors ──
  const doors = [];
  for (const wd of spec.windows || []) window_(p, lit, x0 + wd.at * 16 + (wd.dx || 3), wallTop + (wd.y != null ? wd.y : 9), wd.w || 10, wd.h || 10, wd, seed);
  for (const up of spec.upper || []) window_(p, lit, x0 + up.at * 16 + (up.dx || 3), wallTop + (up.y != null ? up.y : 6), up.w || 10, up.h || 9, up, seed);
  for (const d of spec.doors || []) { door(p, lit, x0 + d.at * 16, wallBot, d, seed); doors.push({ tx: d.at + (d.kind === 'double' ? 0.5 : 0), kind: d.kind || 'plank' }); }
  if (spec.hearth) hearth(p, lit, x0 + spec.hearth.at * 16, wallBot, spec.hearth.w || 3, wallH);
  // ── The shadow under the eaves ──
  for (let x = x0; x <= x1; x++) for (let y = wallTop; y < wallTop + 5; y++) if (p.alpha(x, y)) p.set(x, y, shade(p.get(x, y), y < wallTop + 3 ? -0.5 : -0.28));
  // ── The roof ──
  paintRoof(p, spec.roof || 'thatch', top, roofH, W, seed, spec);
  for (const c of spec.chimneys || []) chimney(p, OV + c * 16 + 4, top, roofH, seed);
  if (spec.sign) sign(p, x0 + spec.sign.at * 16, wallTop + 5, spec.sign.kind);
  if (spec.derelict) derelict(p, lit, top, roofH, wallTop, wallBot, W, x0, x1, seed);
  p.outline(0.5); lit.outline(0.2);
  return { img: p.canvas(), lit: lit.canvas(), w: W, h: H + 12, ox: OV, oy: H + 12, foot: [spec.w, spec.d || 3], doors, roofTop: top };
}

// Walls.
function paintWall(p, kind, x0, x1, y0, y1, seed, spec) {
  if (kind === 'frame') {
    // limewash panels in an oak frame: posts at the corners and every bay, a rail at mid height (two rails on two storeys), braces in
    // the end bays
    for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) { const n = noise2(x / 3, y / 3, seed); p.set(x, y, ramp('lime', n > 0.7 ? 5 : n < 0.2 ? 3 : 4)); }
    const bay = spec.bay || 16, posts = [];
    for (let x = x0; x <= x1 - 2; x += bay) posts.push(x); posts.push(x1 - 2);
    const rails = spec.upper ? [y0 + Math.round((y1 - y0) * 0.45), y1 - 6] : [y0 + Math.round((y1 - y0) * 0.55)];
    for (const ry of rails) for (let x = x0; x <= x1; x++) { p.set(x, ry, ramp('oak', 3)); p.set(x, ry + 1, ramp('oak', 2)); p.set(x, ry + 2, ramp('oak', 1)); }
    for (const px of posts) for (let y = y0; y < y1; y++) { p.set(px, y, ramp('oak', 3)); p.set(px + 1, y, ramp('oak', 2)); p.set(px + 2, y, ramp('oak', 1)); }
    // braces in the first and last bays
    const ry = rails[rails.length - 1];
    for (const [a, b, s] of [[posts[0] + 3, posts[1] || x1, 1], [posts[posts.length - 2] + 3 || x0, posts[posts.length - 1], -1]]) {
      if (!(b - a > 6)) continue;
      for (let t = 0; t <= 1; t += 1 / ((b - a) * 2)) { const x = Math.round(s > 0 ? a + (b - a) * t : b - 1 - (b - a) * t), y = Math.round(ry - 1 - (ry - y0 - 4) * t); p.set(x, y, ramp('oak', 2)); p.set(x + 1, y, ramp('oak', 1)); }
    }
    return;
  }
  if (kind === 'stone' || kind === 'ashlar') {
    const ash = kind === 'ashlar';
    for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) p.set(x, y, ramp('stone', 1));
    if (ash) {
      // dressed stone in neat courses
      for (let y = y0; y < y1; y++) { const row = Math.floor((y - y0) / 5), ly = (y - y0) % 5; for (let x = x0; x <= x1; x++) { const lx = (x - x0 + (row % 2) * 6) % 12, k = Math.floor((x - x0 + (row % 2) * 6) / 12);
        p.set(x, y, ly === 4 || lx === 0 ? ramp('lime', 1) : ramp('lime', (ly === 0 ? 4 : 3) - (hash2(k, row, seed) > 0.7 ? 1 : 0))); } }
      return;
    }
    // rubble: rounded stones in rough courses
    for (let row = 0; row * 4 < y1 - y0 + 4; row++) for (let k = -1; k * 6 < x1 - x0 + 6; k++) {
      const cx = x0 + k * 6 + (row % 2) * 3 + hash2(k, row, seed) * 2, cy = y0 + row * 4 + 2, rx = 2.8 + hash2(k, row, seed + 1) * 1.2, t = 2 + Math.floor(hash2(k, row, seed + 2) * 2.5);
      p.ellipse(cx, cy, rx, 2, (x, y, nx, ny) => (x < x0 || x > x1 || y < y0 || y >= y1) ? null : ramp('stone', ny < -0.3 ? t + 1 : ny > 0.5 ? t - 1 : t));
    }
    return;
  }
  if (kind === 'plank') {
    for (let y = y0; y < y1; y++) for (let x = x0; x <= x1; x++) { const lx = (x - x0) % 5; p.set(x, y, lx === 0 ? ramp('plank', 1) : lx === 1 ? ramp('plank', 4) : ramp('plank', noise2(x, y / 6, seed) > 0.65 ? 2 : 3)); }
  }
}

// The roof's near slope. Thatch: long straw combed down, in courses, the eaves thick and rounded, the ridge capped with a pattern (the
// thatcher's mark). Slate and tile: rows of small overlapping pieces.
function paintRoof(p, kind, top, roofH, W, seed, spec) {
  const hip = spec.hip != null ? spec.hip : Math.round(roofH * 0.35), y0 = top, y1 = top + roofH;
  const edgeX = y => { const t = (y - y0) / roofH; return Math.round(hip * (1 - t)); };      // (the hips: the slope narrows toward the ridge)
  for (let y = y0; y <= y1; y++) {
    const e = edgeX(y);
    for (let x = e; x < W - e; x++) {
      const t = (y - y0) / roofH, side = x < e + hip * 0.6 * (1 - t) + 2 ? -1 : x > W - e - hip * 0.6 * (1 - t) - 3 ? 1 : 0;
      p.set(x, y, roofPixel(kind, x, y, y0, y1, t, side, seed));
    }
  }
  // the eaves: a thick lip along the bottom, its underside dark
  for (let x = edgeX(y1); x < W - edgeX(y1); x++) {
    if (kind === 'thatch') { p.set(x, y1 + 1, ramp('thatch', 1)); p.set(x, y1 + 2, ramp('thatch', 0)); p.set(x, y1 - 1, ramp('thatch', 4)); }
    else { p.set(x, y1 + 1, ramp(kind === 'slate' ? 'slate' : 'tile', 0)); }
  }
  // the ridge
  if (kind === 'thatch') {
    const ry0 = y0, ry1 = y0 + 6;
    for (let y = ry0; y <= ry1; y++) for (let x = hip; x < W - hip; x++) p.set(x, y, ramp('thatch', y === ry0 ? 4 : y === ry1 ? 1 : 3));
    // scallops and crossed spars along it
    for (let x = hip + 2; x < W - hip - 3; x += 7) { p.set(x, ry1 + 1, ramp('thatch', 1)); p.set(x + 1, ry1 + 2, ramp('thatch', 1)); p.set(x + 2, ry1 + 2, ramp('thatch', 1)); p.set(x + 3, ry1 + 1, ramp('thatch', 1)); p.set(x + 1, ry0 + 2, ramp('wood', 2)); p.set(x + 2, ry0 + 3, ramp('wood', 2)); p.set(x + 2, ry0 + 2, ramp('wood', 1)); p.set(x + 1, ry0 + 3, ramp('wood', 1)); }
  } else {
    const R = kind === 'slate' ? 'slate' : 'tile';
    for (let y = y0; y <= y0 + 3; y++) for (let x = hip; x < W - hip; x++) p.set(x, y, ramp(R, y === y0 ? 4 : y === y0 + 3 ? 0 : 3 - ((x >> 2) % 2)));
  }
}
function roofPixel(kind, x, y, y0, y1, t, side, seed) {
  if (kind === 'thatch') {
    const course = (y - y0) % 8, straw = noise2(x / 1.1, y / 6, seed), wobble = noise2(x / 9, y / 9, seed + 1);
    let i = 3;
    if (straw > 0.7) i = 4; else if (straw < 0.28) i = 2;
    if (course === 7) i -= 1; if (course === 0) i += 0;
    if (t > 0.82) i -= 1;      // weathered darker toward the eaves
    if (side < 0) i -= 1; if (side > 0) i -= 2;      // the hips face away from the light
    if (wobble > 0.75 && i > 1) i -= 1;
    return ramp('thatch', i);
  }
  const R = kind === 'slate' ? 'slate' : 'tile', row = Math.floor((y - y0) / 4), ly = (y - y0) % 4, shift = (row % 2) * 4, lx = (x + shift) % 8;
  let i = ly === 0 ? 4 : ly === 3 ? 1 : (hash2(Math.floor((x + shift) / 8), row, seed) > 0.75 ? 2 : 3);
  if (lx === 0 && ly > 0) i = 1;
  if (side < 0) i -= 1; if (side > 0) i -= 1;
  return ramp(R, i);
}

// A leaded window: an oak frame, the glass dark with a sky reflection, the lead in diamonds, a sill; shutters and a window box if asked.
function window_(p, lit, x, y, w, h, o, seed) {
  for (let j = -1; j <= h; j++) for (let i = -1; i <= w; i++) p.set(x + i, y + j, ramp('oak', (j === -1 || i === -1) ? 3 : 2));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const diag = (i + j) % 4 === 0 || (i - j + 40) % 4 === 0, refl = i - j > w * 0.2 && i - j < w * 0.2 + 3;
    p.set(x + i, y + j, diag ? [58, 64, 80, 255] : refl ? [150, 190, 214, 255] : j < h / 2 ? [62, 92, 128, 255] : [44, 64, 96, 255]);
    lit.set(x + i, y + j, diag ? [150, 92, 40, 255] : (j < h / 2 ? [255, 214, 120, 255] : [246, 180, 90, 255]));
  }
  // the transom across the middle
  for (let i = 0; i < w; i++) p.set(x + i, y + Math.floor(h / 2), ramp('oak', 1));
  for (let j = 0; j < h; j++) p.set(x + Math.floor(w / 2), y + j, ramp('oak', 1));
  // sill
  for (let i = -2; i <= w + 1; i++) { p.set(x + i, y + h + 1, ramp('lime', 4)); p.set(x + i, y + h + 2, ramp('stone', 1)); }
  if (o.shutters) { const c = hex(o.shutters); for (const sx of [x - 5, x + w + 1]) for (let j = -1; j <= h; j++) for (let i = 0; i < 4; i++) p.set(sx + i, y + j, shade(c, (i === 0 ? 0.25 : i === 3 ? -0.35 : 0) + (j % 3 === 0 ? -0.15 : 0))); }
  if (o.box) { for (let i = -1; i <= w; i++) { p.set(x + i, y + h + 1, ramp('wood', 3)); p.set(x + i, y + h + 2, ramp('wood', 2)); p.set(x + i, y + h + 3, ramp('wood', 1)); }
    for (let i = 0; i < w; i += 2) { const c = [[214, 76, 96], [246, 210, 80], [240, 240, 240], [180, 100, 210]][(i / 2 + seed) % 4].concat(255); p.set(x + i, y + h, c); p.set(x + i + 1, y + h, ramp('leaf', 4)); p.set(x + i, y + h - 1, shade(c, 0.3)); } }
}

// A door at tile column x (its left edge), standing on the wall's foot.
function door(p, lit, x, yb, d, seed) {
  const dw = d.kind === 'double' ? 26 : 12, dh = d.kind === 'double' ? 22 : 20, dx = x + Math.round((16 - dw) / 2) + (d.kind === 'double' ? 8 : 0), dy = yb - dh;
  const c = hex(d.colour || '#6a4426'), arched = d.kind === 'arched';
  // frame
  for (let j = -2; j < dh; j++) for (let i = -2; i < dw + 2; i++) { if (arched && j < 3 && (Math.abs(i - dw / 2 + 0.5) > dw / 2 - (3 - j) + 1)) continue; p.set(dx + i, dy + j, ramp('oak', i < 0 || i >= dw ? 2 : 3)); }
  if (d.kind === 'open') {      // an open doorway: dark inside, the light of a fire
    for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) { p.set(dx + i, dy + j, [30, 22, 22, 255]); lit.set(dx + i, dy + j, [120, 70, 40, 255]); }
  } else for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) {
    if (arched && j < 3 && (Math.abs(i - dw / 2 + 0.5) > dw / 2 - (3 - j))) continue;
    const plank = i % 4, split = d.kind === 'double' && i === Math.floor(dw / 2);
    p.set(dx + i, dy + j, split ? shade(c, -0.6) : plank === 0 ? shade(c, -0.4) : plank === 1 ? shade(c, 0.18) : shade(c, (noise2(i, j / 5, seed) - 0.5) * 0.2));
  }
  if (d.kind !== 'open') {
    // iron strap hinges and a ring
    for (const hy of [dy + 4, dy + dh - 5]) for (let i = 0; i < Math.min(8, dw); i++) p.set(dx + i, hy, ramp('iron', i === 0 ? 1 : 2));
    p.set(dx + dw - 3, dy + Math.floor(dh / 2), ramp('brass', 4)); p.set(dx + dw - 3, dy + Math.floor(dh / 2) + 1, ramp('brass', 2));
  }
  // the step
  for (let i = -3; i < dw + 3; i++) { p.set(dx + i, yb, ramp('stone', 4)); p.set(dx + i, yb + 1, ramp('stone', 2)); }
}

// The forge's open front: the bay, the hearth glowing at the back, the anvil's silhouette.
function hearth(p, lit, x, yb, tw, wallH) {
  const w = tw * 16 - 4, h = Math.min(wallH - 6, 26), x0 = x + 2, y0 = yb - h;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) p.set(x0 + i, y0 + j, [34, 26, 26, 255]);
  // posts either side
  for (let j = -2; j < h; j++) { for (const i of [-1, 0, w - 1, w]) p.set(x0 + i, y0 + j, ramp('oak', i <= 0 ? 3 : 1)); }
  for (let i = -1; i <= w; i++) { p.set(x0 + i, y0 - 2, ramp('oak', 3)); p.set(x0 + i, y0 - 1, ramp('oak', 2)); }
  // the hearth: a stone hood, coals
  const hx = x0 + 4, hy = y0 + 4;
  for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) p.set(hx + i, hy + j, j < 8 ? ramp('stone', 1 + (i % 4 === 0 ? 0 : 1)) : ramp('stone', 2));
  for (let i = 2; i < 12; i++) { p.set(hx + i, hy + 9, [240, 120, 40, 255]); p.set(hx + i, hy + 10, [200, 70, 30, 255]); p.set(hx + i, hy + 8, (i % 3 === 0) ? [255, 200, 80, 255] : [230, 90, 30, 255]); }
  for (let i = 2; i < 12; i++) for (let j = 7; j < 11; j++) lit.set(hx + i, hy + j, [255, 160, 70, 255]);
  // the anvil
  const ax = x0 + w - 16, ay = yb - 9;
  for (let i = 0; i < 11; i++) { p.set(ax + i, ay, ramp('iron', 4)); p.set(ax + i, ay + 1, ramp('iron', 3)); p.set(ax + i, ay + 2, ramp('iron', 2)); }
  p.set(ax + 11, ay + 1, ramp('iron', 3)); p.set(ax + 12, ay + 1, ramp('iron', 3));
  for (let j = 3; j < 9; j++) for (let i = 3; i < 8; i++) p.set(ax + i, ay + j, j < 5 ? ramp('iron', 2) : ramp('wood', 2));
}

function chimney(p, x, top, roofH, seed) {
  const w = 8, y0 = top - 9, y1 = top + Math.round(roofH * 0.45);
  for (let y = y0; y < y1; y++) for (let i = 0; i < w; i++) { const row = Math.floor((y - y0) / 3), lx = (i + (row % 2) * 2) % 4; p.set(x + i, y, (y - y0) % 3 === 2 || lx === 0 ? ramp('stone', 1) : ramp('stone', i < 2 ? 4 : i > 5 ? 2 : 3)); }
  for (let i = -1; i <= w; i++) { p.set(x + i, y0 - 1, ramp('stone', 4)); p.set(x + i, y0, ramp('stone', 3)); }
  p.set(x + 2, y0 - 1, ramp('stone', 1)); for (let i = 2; i < 6; i++) p.set(x + i, y0 - 1, ramp('iron', 0));
}

// A house left to fall down: holes in the thatch showing the rafters, boards nailed over the windows, the limewash gone green and grey.
function derelict(p, lit, top, roofH, wallTop, wallBot, W, x0, x1, seed) {
  const r = P.rng(seed + 5);
  for (let y = wallTop; y < wallBot; y++) for (let x = x0; x <= x1; x++) if (p.alpha(x, y) && noise2(x / 5, y / 5, seed + 9) > 0.55) p.set(x, y, mix(p.get(x, y), [96, 110, 80, 255], 0.35));
  for (let k = 0; k < 2; k++) {
    const cx = 12 + r() * (W - 24), cy = top + 10 + r() * (roofH - 22), rx = 5 + r() * 4, ry = 3 + r() * 2;
    p.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => ny < -0.4 ? P.ramp('thatch', 0) : ((x % 4) === 0 ? P.ramp('oak', 2) : [30, 22, 20, 255]));
  }
  // boards over every lit window
  for (let y = 0; y < lit.h; y++) for (let x = 0; x < lit.w; x++) if (lit.alpha(x, y)) { lit.data[(y * lit.w + x) * 4 + 3] = 0; p.set(x, y, P.ramp('wood', ((y >> 1) % 2) ? 3 : 2)); }
}

// A hanging sign on an iron bracket.
const SIGNS = {
  inn: (p, x, y) => { board(p, x, y, '#2e4a34', '#c9a24a'); for (let i = -2; i <= 2; i++) { p.line(x + 7 + i, y + 10, x + 7 + i * 2, y + 4, [232, 192, 88, 255]); p.set(x + 7 + i * 2, y + 3, [240, 210, 110, 255]); } p.hline(x + 5, x + 9, y + 8, [140, 90, 40, 255]); },
  bakery: (p, x, y) => { board(p, x, y, '#efe4c8', '#7a4a2a'); p.ellipse(x + 7, y + 8, 4.5, 2.5, [184, 116, 58, 255]); p.set(x + 5, y + 7, [232, 200, 144, 255]); p.set(x + 8, y + 7, [232, 200, 144, 255]); },
  forge: (p, x, y) => { board(p, x, y, '#a8a49a', '#2e2a28'); for (let a = 0; a < 10; a++) { const t = Math.PI * (0.85 + a * 0.13); p.set(Math.round(x + 7 + Math.cos(t) * 3.5), Math.round(y + 7 + Math.sin(t) * 3.5), [46, 42, 40, 255]); } },
  candle: (p, x, y) => { board(p, x, y, '#3a3050', '#d8c070'); p.rect(x + 6, y + 6, 3, 6, [240, 232, 210, 255]); p.set(x + 7, y + 5, [255, 200, 80, 255]); p.set(x + 7, y + 4, [255, 240, 160, 255]); },
  wash: (p, x, y) => { board(p, x, y, '#4a6a8a', '#e8e0d0'); p.rect(x + 4, y + 6, 7, 5, [230, 230, 236, 255]); p.hline(x + 3, x + 11, y + 5, [120, 90, 60, 255]); },
  mill: (p, x, y) => { board(p, x, y, '#efe4c8', '#5a4a3a'); p.rect(x + 5, y + 5, 5, 6, [230, 220, 196, 255]); p.hline(x + 5, x + 9, y + 7, [160, 130, 90, 255]); },
  saw: (p, x, y) => { board(p, x, y, '#7a5a3a', '#e0d0b0'); p.line(x + 3, y + 10, x + 11, y + 5, [200, 200, 210, 255]); p.line(x + 3, y + 11, x + 11, y + 6, [120, 120, 130, 255]); },
  manor: () => {},
};
function board(p, x, y, bg, fg) {
  for (let i = 0; i < 6; i++) p.set(x + 5 + i, y - 1, [46, 42, 40, 255]);      // bracket
  p.set(x + 5, y, [46, 42, 40, 255]); p.set(x + 10, y, [46, 42, 40, 255]);
  for (let j = 1; j < 14; j++) for (let i = 1; i < 14; i++) p.set(x + i, y + j, (i === 1 || j === 1 || i === 13 || j === 13) ? hex(fg) : hex(bg));
}
function sign(p, x, y, kind) { if (SIGNS[kind]) SIGNS[kind](p, x, y); }

// The mill's wheel, a sprite of its own (it turns: frame 0..3).
function wheel(frame = 0) {
  const p = P.make(40, 44), cx = 20, cy = 22, R = 18;
  for (let y = 0; y < 44; y++) for (let x = 0; x < 40; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + frame * Math.PI / 16;
    if (d > R) continue;
    if (d > R - 3) p.set(x, y, ramp('wood', d > R - 1 ? 1 : 3));
    else if (d < 3) p.set(x, y, ramp('iron', 2));
    else { const spoke = Math.abs(((a / (Math.PI / 4)) % 1 + 1) % 1 - 0.5) > 0.42; if (spoke) p.set(x, y, ramp('wood', 2)); }
  }
  // paddles
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + frame * Math.PI / 16, px = cx + Math.cos(a) * (R + 1), py = cy + Math.sin(a) * (R + 1); p.ellipse(px, py, 2, 2, ramp('wood', 4)); }
  p.outline(0.5);
  return p.canvas();
}

root.Buildings = { make, wheel };
})(typeof window !== 'undefined' ? window : globalThis);
