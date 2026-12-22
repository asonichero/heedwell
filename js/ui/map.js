// Heedwell: the village, drawn. Top-down at a three-quarter angle, Stardew-style, at the avatars' scale (js/ui/avatar.js: 3 cm a pixel, a
// woman 53 pixels tall), so the village is 1920 × 1280 pixels, about 58 m by 38 m: the manor at the top of the lane, one street across the
// middle, the green and its well below it, the bakery and the inn on the street, the forge, the chandlery and the workshop across from them,
// the washhouse by the pond, the farm, the pinfold and the meadow to the north-west, the orchard to the north-east, the mill on the stream,
// and the cottages along the bottom, with the wood in the south-east corner. Everything is drawn in code, in crisp rectangles from subbi's
// colour ramps (js/ui/pix.js), once, into a canvas; the night and the lit windows are laid over it each frame.
//
//   VillageMap.W · VillageMap.H · VillageMap.PLACES (place → { x, y, road }) · VillageMap.BUILDINGS · VillageMap.paint() → canvas
//   · VillageMap.solid(x, y) · VillageMap.route(fromPlace, toPlace) → points · VillageMap.spot(place, i, home?) → { x, y }
//   · VillageMap.night(ctx, t, view) (the dark and the windows, for the hour) · VillageMap.near(x, y) → the place you're at, or null
(function (root) {
'use strict';
const Pix = root.Pix || require('./pix.js');
const W = 1920, H = 1280, STREET = 590, LANE = 960;
const hex = c => Pix.hex(c);
const R = b => { const r = Pix.ramp(b); return { o: hex(r.o), d: hex(r.d), b: hex(r.b), l: hex(r.l) }; };
// (a steady pseudo-random number for a spot on the map)
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + (s || 0) * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// ── What's where ──
// Buildings: footprint (x, y, w, h: the roof's top to the wall's foot), the door on the front wall, and their colours. The wall's foot is
// where the building meets the ground; you walk in front of it, never into it.
const B = (id, place, x, y, w, h, o) => Object.assign({ id, place, x, y, w, h, wall: '#d8c8a8', roof: '#8a4a38', door: { x: x + w / 2 }, beams: false, label: '' }, o);
const BUILDINGS = [
  B('manor', 'manor', 780, 40, 360, 290, { wall: '#d8ccb4', roof: '#4a5a6a', label: 'The manor', windows: 6, chimneys: 2 }),
  B('bakery', 'bakery', 380, 360, 230, 200, { wall: '#e0c8a0', roof: '#9a5a38', label: 'The bakery', beams: true, chimneys: 1 }),
  B('inn', 'inn', 1220, 330, 290, 230, { wall: '#d8c0a0', roof: '#6a4a3a', label: 'The Heedwell Arms', beams: true, windows: 4, chimneys: 1 }),
  B('forge', 'forge', 360, 650, 210, 180, { wall: '#9a9088', roof: '#4a4440', label: 'The forge', chimneys: 1, door: { x: 465 } }),
  B('chandlery', 'chandlery', 1240, 650, 160, 160, { wall: '#d0b890', roof: '#7a5a3a', label: 'The chandlery', beams: true }),
  B('workshop', 'workshop', 1430, 650, 170, 160, { wall: '#b89a78', roof: '#6a5040', label: 'The workshop' }),
  B('washhouse', 'washhouse', 130, 660, 170, 140, { wall: '#c8c0b0', roof: '#6a6a70', label: 'The washhouse' }),
  B('farm', 'farm', 100, 70, 240, 200, { wall: '#d8c0a0', roof: '#8a7a40', label: 'The farm', beams: true, chimneys: 1 }),
  B('mill', 'mill', 1700, 180, 170, 230, { wall: '#c8b8a0', roof: '#6a4a38', label: 'The mill', door: { x: 1760 } }),
];
// Twelve cottages, two rows along the bottom: home to two each (js/village.js HOMES). Cottages not yet repaired are drawn tumbledown.
for (let i = 0; i < 12; i++) {
  // (the front row leaves a gap where the lane comes down to the cottage path)
  const row = i < 6 ? 0 : 1, col = i % 6, x = row ? 400 + col * 200 : [260, 450, 640, 1060, 1250, 1440][col], y = row ? 1110 : 950;
  BUILDINGS.push(B('cottage' + (i + 1), 'cottages', x, y, 140, 130, { wall: ['#e0d0b0', '#d8c8a8', '#e8d8c0'][i % 3], roof: ['#8a4a38', '#7a6040', '#6a5a4a'][i % 3], beams: i % 2 === 0, home: true, label: 'Cottage ' + (i + 1), chimneys: 1 }));
}
const FOOT = b => b.y + b.h;
const doorOf = b => ({ x: b.door.x, y: FOOT(b) + 6 });

// Places: where residents stand there (x, y) and where they join the street (road). Indoor places stand them by the door.
const P = (x, y, rx, ry) => ({ x, y, road: { x: rx == null ? x : rx, y: ry == null ? STREET : ry } });
const bd = id => BUILDINGS.find(b => b.id === id);
const at = id => doorOf(bd(id));
const PLACES = {
  manor: P(at('manor').x + 40, at('manor').y + 10, LANE), study: P(at('manor').x - 40, at('manor').y + 10, LANE),
  street: P(900, STREET), green: P(960, 780, 960), well: P(1010, 790, 960),
  bakery: P(at('bakery').x, at('bakery').y + 6), inn: P(at('inn').x, at('inn').y + 6),
  forge: P(at('forge').x, at('forge').y + 6, at('forge').x, STREET), chandlery: P(at('chandlery').x, at('chandlery').y + 6), workshop: P(at('workshop').x, at('workshop').y + 6),
  washhouse: P(at('washhouse').x, at('washhouse').y + 8, 215), farm: P(at('farm').x, at('farm').y + 6, 220), pinfold: P(480, 300, 480), meadow: P(680, 300, 680),
  orchard: P(1300, 230, 1180), mill: P(at('mill').x, at('mill').y + 8, 1700), wood: P(1760, 1000, 1700),
  cottages: P(LANE, 1096, LANE),
};
// (residents and you come and go along the street, the lane up to the manor, and the paths down to the cottages)
const ROADS = [[0, STREET - 24, W, 48], [LANE - 22, FOOT(bd('manor')), 44, STREET - FOOT(bd('manor'))], [LANE - 20, STREET, 40, 500], [180, FOOT(bd('farm')), 40, STREET - FOOT(bd('farm'))],
  [200, 1084, 1420, 26], [1660, STREET, 40, 420]];
const STREAM = x => 1640 + 18 * Math.sin(x / 140);     // (its middle, by height: it runs down the east side)
const POND = { x: 130, y: 840, w: 170, h: 90 };
// (trees: the orchard in rows, the wood thick in the south-east, and a few along the edges)
const TREES = [];
for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) TREES.push({ x: 1200 + i * 60, y: 90 + j * 70, r: 20, fruit: true });
for (let n = 0; n < 70; n++) { const x = 1700 + hash(n, 1) * 220, y = 860 + hash(n, 2) * 410; if (Math.abs(x - 1760) < 30 && Math.abs(y - 1000) < 40) continue; TREES.push({ x, y, r: 22 + hash(n, 3) * 12 }); }
for (let n = 0; n < 16; n++) TREES.push({ x: 20 + hash(n, 7) * 60, y: 380 + hash(n, 8) * 860, r: 20 + hash(n, 9) * 10 });
const FENCES = [{ x: 400, y: 120, w: 160, h: 150, label: 'The pinfold' }, { x: 590, y: 80, w: 190, h: 200, label: 'The meadow' }];

// ── Painting ──
function paint() {
  const cv = (typeof document !== 'undefined') ? Object.assign(document.createElement('canvas'), { width: W, height: H }) : null;
  if (!cv) return null;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // grass, in 4-pixel cells of three greens, and the odd flower
  // (three close greens, in clumps: the noise smoothed over neighbouring cells, so it reads as turf, not static)
  const gr = Pix.ramp('#6a9a48'), soft = [hex(Pix.mix(gr.b, gr.d, 0.45)), hex(gr.b), hex(Pix.mix(gr.b, gr.l, 0.35))];
  const clump = (cx, cy) => (hash(cx >> 2, cy >> 2, 1) * 0.5 + hash(cx >> 1, cy >> 1, 2) * 0.3 + hash(cx, cy) * 0.2);
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) {
    const v = clump(x >> 2, y >> 2); rect(x, y, 4, 4, v < 0.33 ? soft[0] : v > 0.68 ? soft[2] : soft[1]);
    if (hash(x, y, 9) > 0.985) rect(x + 1, y, 1, 3, hex(gr.d));
    if (v > 0.997) { rect(x + 1, y + 1, 2, 2, ['#f0e070', '#f0f0f0', '#e890b0'][Math.floor(hash(x, y, 3) * 3)]); }
  }
  // roads: packed earth, edged, with pebbles
  const earth = R('#c8a878');
  for (const [x, y, w, h] of ROADS) {
    rect(x, y, w, h, earth.b);
    for (let yy = y; yy < y + h; yy += 3) for (let xx = x; xx < x + w; xx += 3) { const v = hash(xx, yy, 5); if (v > 0.93) rect(xx, yy, 2, 2, earth.d); else if (v < 0.04) rect(xx, yy, 2, 1, earth.l); }
  }
  // the stream, and its bridge where the street crosses
  const water = R('#4a7ab0');
  for (let y = 0; y < H; y += 2) { const m = STREAM(y); rect(m - 26, y, 52, 2, water.b); rect(m - 28, y, 2, 2, water.o); rect(m + 26, y, 2, 2, water.o); if (hash(1, y >> 3) > 0.7) rect(m - 10 + 20 * hash(y, 2), y, 8, 1, water.l); }
  const wood = R('#9a7048');
  rect(STREAM(STREET) - 40, STREET - 28, 80, 56, wood.b); for (let i = 0; i < 80; i += 8) rect(STREAM(STREET) - 40 + i, STREET - 28, 1, 56, wood.d);
  rect(STREAM(STREET) - 40, STREET - 30, 80, 3, wood.o); rect(STREAM(STREET) - 40, STREET + 27, 80, 3, wood.o);
  // the pond by the washhouse
  rect(POND.x, POND.y, POND.w, POND.h, water.b); rect(POND.x, POND.y, POND.w, 2, water.o); rect(POND.x, POND.y + POND.h - 2, POND.w, 2, water.o);
  // the green: a little lighter, with the well
  // (the green: shorter, brighter grass, its edge broken, and daisies)
  const gm = Pix.ramp('#7aac54'), gb = hex(Pix.mix(gm.b, gm.l, 0.15));
  for (let y = 650; y < 910; y += 4) for (let x = 780; x < 1140; x += 4) { const e = Math.min(x - 780, 1136 - x, y - 650, 906 - y); if (e < 12 && hash(x, y, 4) * 12 > e) continue; rect(x, y, 4, 4, hash(x >> 3, y >> 3, 6) > 0.5 ? gb : hex(gm.b)); }
  for (let i = 0; i < 160; i++) rect(790 + hash(i, 4) * 340, 660 + hash(i, 5) * 240, 2, 2, '#f4f0e0');
  const stone = R('#9a9a98');
  rect(990, 744, 44, 30, stone.b); rect(990, 744, 44, 3, stone.l); rect(990, 771, 44, 3, stone.o); rect(996, 750, 32, 14, water.d);
  rect(990, 716, 4, 30, wood.d); rect(1030, 716, 4, 30, wood.d); rect(988, 712, 48, 6, '#7a4a30');
  // fences: the pinfold and the meadow
  for (const f of FENCES) {
    if (f.label === 'The meadow') for (let i = 0; i < 300; i++) rect(f.x + hash(i, 11) * f.w, f.y + hash(i, 12) * f.h, 2, 4, '#d8c070');
    for (let x = f.x; x <= f.x + f.w; x += 16) { rect(x, f.y - 10, 4, 14, wood.d); rect(x, f.y + f.h - 10, 4, 14, wood.d); }
    for (let y = f.y; y <= f.y + f.h; y += 16) { rect(f.x, y - 10, 4, 14, wood.d); rect(f.x + f.w, y - 10, 4, 14, wood.d); }
    rect(f.x, f.y - 6, f.w, 2, wood.b); rect(f.x, f.y + f.h - 6, f.w, 2, wood.b); rect(f.x, f.y, 2, f.h, wood.b); rect(f.x + f.w, f.y, 2, f.h, wood.b);
  }
  // buildings, back to front
  for (const b of BUILDINGS.slice().sort((a, c) => FOOT(a) - FOOT(c))) building(g, rect, b);
  // trees, back to front
  for (const t of TREES.slice().sort((a, c) => a.y - c.y)) tree(rect, t);
  return cv;
}
function building(g, rect, b) {
  const wall = R(b.wall), roof = R(b.roof), wood = R('#6a4a30'), glass = R('#4a5a70');
  const roofH = Math.round(b.h * 0.56), wallY = b.y + roofH, wallH = b.h - roofH;
  // cast shadow, down and to the right
  g.fillStyle = 'rgba(20,30,20,0.28)'; g.fillRect(b.x + 10, FOOT(b) - 4, b.w + 6, 12); g.fillRect(b.x + b.w, b.y + 16, 10, b.h - 12);
  // the front wall: plaster or stone, outlined, shaded on the right, and beams on a timbered one
  rect(b.x, wallY, b.w, wallH, wall.b); rect(b.x + b.w - 6, wallY, 6, wallH, wall.d); rect(b.x, FOOT(b) - 3, b.w, 3, wall.o);
  rect(b.x, wallY, 2, wallH, wall.o); rect(b.x + b.w - 2, wallY, 2, wallH, wall.o);
  if (b.beams) { for (let x = b.x + 18; x < b.x + b.w - 10; x += 36) rect(x, wallY, 4, wallH, wood.b); rect(b.x, wallY + 2, b.w, 4, wood.b); }
  // windows: framed, dark by day (lit at night: VillageMap.night)
  const n = b.windows || (b.w > 200 ? 4 : 2), ww = 18, wh = 16, wy = wallY + Math.round(wallH * 0.28);
  b._windows = [];
  for (let i = 0; i < n; i++) {
    const x = Math.round(b.x + (b.w * (i + 1)) / (n + 1) - ww / 2);
    if (Math.abs(x + ww / 2 - b.door.x) < 26) continue;
    rect(x - 2, wy - 2, ww + 4, wh + 4, wood.d); rect(x, wy, ww, wh, glass.b); rect(x, wy, ww, 3, glass.l); rect(x + ww / 2 - 1, wy, 2, wh, wood.d);
    b._windows.push({ x, y: wy, w: ww, h: wh });
  }
  // the door
  const dx = Math.round(b.door.x - 13), dh = Math.min(38, wallH - 6);
  rect(dx - 2, FOOT(b) - dh - 2, 30, dh + 2, wood.o); rect(dx, FOOT(b) - dh, 26, dh, wood.b); rect(dx + 12, FOOT(b) - dh, 2, dh, wood.d); rect(dx + 20, FOOT(b) - dh / 2, 3, 3, '#e0c060');
  // the roof: rows from the eaves up, darker toward the ridge's shadow side, overhanging the wall; a ridge, and chimneys
  const ov = 8;
  for (let y = b.y; y < wallY + 6; y++) {
    const t = (y - b.y) / (roofH + 6), c = t < 0.12 ? roof.l : (Math.floor((y - b.y) / 7) % 2 ? roof.b : roof.d);
    rect(b.x - ov, y, b.w + 2 * ov, 1, c);
  }
  rect(b.x - ov, b.y, b.w + 2 * ov, 2, roof.o); rect(b.x - ov, wallY + 4, b.w + 2 * ov, 3, roof.o); rect(b.x - ov, b.y, 2, roofH + 6, roof.o); rect(b.x + b.w + ov - 2, b.y, 2, roofH + 6, roof.o);
  for (let i = 0; i < (b.chimneys || 0); i++) { const cx = b.x + (i ? b.w - 50 : 30), stone = R('#8a7a70'); rect(cx, b.y - 22, 18, 28, stone.b); rect(cx, b.y - 22, 18, 3, stone.l); rect(cx + 14, b.y - 22, 4, 28, stone.d); }
  // a sign over a trade's door
  if (!b.home && b.id !== 'manor') { rect(b.door.x + 18, wallY + 6, 26, 14, wood.l); rect(b.door.x + 18, wallY + 6, 26, 2, wood.o); }
}
function tree(rect, t) {
  const leaf = R(t.fruit ? '#5a8a3a' : '#3a6a34'), bark = R('#6a4a30');
  rect(t.x - 4, t.y - 6, 8, 16, bark.b); rect(t.x + 1, t.y - 6, 3, 16, bark.d);
  const rr = t.r;
  for (let y = -rr; y <= rr; y += 2) { const half = Math.round(Math.sqrt(rr * rr - y * y)); rect(t.x - half, t.y - rr - 6 + y, half * 2, 2, y < -rr / 3 ? leaf.l : y > rr / 3 ? leaf.d : leaf.b); }
  rect(t.x - Math.round(rr * 0.7), t.y - 4, Math.round(rr * 1.4), 2, leaf.o);
  if (t.fruit) for (let i = 0; i < 4; i++) rect(t.x - rr / 2 + hash(t.x, i) * rr, t.y - rr - 6 + hash(i, t.y) * rr, 3, 3, '#d03a2a');
}

// ── Walking ──
// Solid: inside a building's footprint, in the stream (save at the bridge), in the pond, a tree's trunk, or off the map.
function solid(x, y) {
  if (x < 4 || y < 30 || x > W - 4 || y > H - 4) return true;
  for (const b of BUILDINGS) if (x > b.x - 4 && x < b.x + b.w + 4 && y > b.y + 20 && y < FOOT(b) + 2) return true;
  const m = STREAM(y); if (Math.abs(x - m) < 24 && Math.abs(y - STREET) > 26) return true;
  if (x > POND.x && x < POND.x + POND.w && y > POND.y && y < POND.y + POND.h) return true;
  for (const t of TREES) if (Math.abs(x - t.x) < 6 && y > t.y - 4 && y < t.y + 10) return true;
  return false;
}
// From one place to another: to its road, along the street (or the lane), and up to the other. (Residents take this; you walk where you like.)
function route(a, b) {
  const A = PLACES[a] || PLACES.street, Bp = PLACES[b] || PLACES.street;
  if (a === b) return [{ x: Bp.x, y: Bp.y }];
  const pts = [{ x: A.road.x, y: A.road.y }];
  if (A.road.y !== STREET) pts.push({ x: A.road.x, y: STREET });
  if (Bp.road.y !== STREET) pts.push({ x: Bp.road.x, y: STREET });
  pts.push({ x: Bp.road.x, y: Bp.road.y }, { x: Bp.x, y: Bp.y });
  return pts;
}
// Where the i-th resident at a place stands (spread out a little; at home, by their own cottage's door).
function spot(place, i, home) {
  if (place === 'cottages' && home) { const b = bd(home); if (b) { const d = doorOf(b); return { x: d.x + (i % 2 ? 22 : -22), y: d.y + 4 }; } }
  const p = PLACES[place] || PLACES.street, ang = i * 2.4, rr = i ? 26 + 8 * Math.floor(i / 3) : 0;
  return { x: Math.round(p.x + Math.cos(ang) * rr), y: Math.round(p.y + Math.abs(Math.sin(ang)) * rr * 0.6) };
}
function near(x, y) {
  let best = null, bd2 = 110 * 110;
  for (const k in PLACES) { const p = PLACES[k], d = (p.x - x) ** 2 + (p.y - y) ** 2; if (d < bd2) { bd2 = d; best = k; } }
  return best;
}
// The night over the village, for the hour: dark blue deepening after dusk, lit windows and the lantern by the well. view: { x, y, w, h }.
function night(g, minute, view) {
  const h = minute / 60;
  const dark = h < 5 ? 0.62 : h < 7 ? 0.62 * (7 - h) / 2 : h < 18 ? 0 : h < 21 ? 0.62 * (h - 18) / 3 : 0.62;
  if (dark <= 0.01) return;
  g.fillStyle = `rgba(14,18,48,${dark.toFixed(3)})`; g.fillRect(view.x, view.y, view.w, view.h);
  g.save(); g.globalCompositeOperation = 'lighter';
  const lit = Math.min(1, dark / 0.4);
  for (const b of BUILDINGS) for (const w of b._windows || []) {
    if (hash(w.x, Math.floor(minute / 90)) < (h >= 23 || h < 5 ? 0.75 : 0.25)) continue;
    g.fillStyle = `rgba(255,190,90,${(0.55 * lit).toFixed(3)})`; g.fillRect(w.x, w.y, w.w, w.h);
    g.fillStyle = `rgba(255,170,60,${(0.12 * lit).toFixed(3)})`; g.fillRect(w.x - 8, w.y - 6, w.w + 16, w.h + 18);
  }
  g.fillStyle = `rgba(255,190,90,${(0.18 * lit).toFixed(3)})`; g.fillRect(970, 700, 84, 110);
  g.restore();
}

const api = { W, H, STREET, LANE, PLACES, BUILDINGS, TREES, ROADS, paint, solid, route, spot, near, night, doorOf, hash };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.VillageMap = api;
})(typeof window !== 'undefined' ? window : globalThis);
