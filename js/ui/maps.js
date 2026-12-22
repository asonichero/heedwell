// Heedwell: the village and the rooms behind its doors, as tile maps (js/ui/tiles.js). The village is laid out by hand: the manor at the head
// of a winding lane, the green with its well in the middle and a path ringing it, the bakery and the inn facing it across the green, the forge,
// chandlery and workshop below, the washhouse by the pond, the farm and its field and the pinfold to the north-west, the meadow and the orchard
// to the north-east, the stream down the east side with the mill on it and a bridge across, two lanes of cottages to the south, and the wood
// in the south-east corner. Paths are drawn as strokes and blended in; trees, hedges, flowers, barrels and the like are scattered along them.
// Every building has a door into its own room, with the places in it where residents work (the oven, the counter, the anvil) and sleep.
//
//   Maps.build() → { maps: id → map, place(R, placeId) → { map, x, y, face } }
//   map: { id, label, w, h, ground (canvas), solid (Uint8Array), objects [{ x, y, w, h, foot (px), draw(g) }], doors ('x,y' → { to, x, y }),
//          spots (name → [x, y, face]), outside: bool }
(function (root) {
'use strict';
const Tl = root.Tiles || (typeof require !== 'undefined' ? require('./tiles.js') : null), T = 32;
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + (s || 0) * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

function grid(w, h) { const a = new Uint8Array(w * h); a.w = w; a.h = h; a.get = (x, y) => x >= 0 && y >= 0 && x < w && y < h && a[y * w + x] === 1; a.set = (x, y, v = 1) => { if (x >= 0 && y >= 0 && x < w && y < h) a[y * w + x] = v; }; return a; }
function disc(G, cx, cy, r) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) G.set(x, y); }
// A path along points, as a stroke r wide either side (r 1.2: three cells, enough for the blend's edges).
function stroke(G, pts, r = 1.2) { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 3); for (let k = 0; k <= n; k++) disc(G, ax + (bx - ax) * k / n, ay + (by - ay) * k / n, r); } }
// (a patch one cell across can't be blended: fill such gaps, and drop lone cells)
function tidy(G) { for (let pass = 0; pass < 2; pass++) for (let y = 0; y < G.h; y++) for (let x = 0; x < G.w; x++) { const n = G.get(x, y - 1), s = G.get(x, y + 1), w = G.get(x - 1, y), e = G.get(x + 1, y); if (!G.get(x, y) && ((n && s) || (w && e))) G.set(x, y); else if (G.get(x, y) && !n && !s) G.set(x, y, 0); else if (G.get(x, y) && !w && !e) G.set(x, y, 0); } }

function newMap(id, w, h, label, outside) {
  return { id, label, w, h, outside, solid: grid(w, h), objects: [], doors: {}, spots: {}, ground: null };
}
function addProp(M, name, x, y, opts) {
  const p = Tl.PROPS[name]; if (!p) throw new Error('no prop ' + name);
  for (const [dx, dy] of p.foot) M.solid.set(x + dx, y + dy);
  M.objects.push({ x, y, w: p.w, h: p.h, foot: (y + (opts && opts.base != null ? opts.base : p.base)) * T, draw: g => Tl.drawProp(g, name, x, y), name });
}
function addBuilding(M, id, x, y, spec) {
  const b = Tl.building(spec);
  for (const [dx, dy] of b.solid) M.solid.set(x + dx, y + dy);
  const door = { x: x + b.door.x, y: y + b.door.y };
  M.objects.push({ x, y, w: b.w, h: b.h, foot: (y + b.h) * T - 2, draw: g => g.drawImage(b.canvas, x * T, y * T), name: id, building: id });
  return door;
}

// ── The village ──
const VW = 64, VH = 54;
const BUILD = {
  manor: [26, 2, { w: 12, roof: 4, wall: 4, style: 'stone', gable: 6, door: 6, windows: [1, 3, 9, 10], chimney: 2 }],
  farm: [4, 3, { w: 6, roof: 3, wall: 3, style: 'brick', gable: 2, door: 2, windows: [4], chimney: 4 }],
  bakery: [17, 17, { w: 6, roof: 3, wall: 3, style: 'brick', gable: 3, door: 3, windows: [1, 5], chimney: 1, sign: 4 }],
  inn: [39, 15, { w: 8, roof: 4, wall: 3, style: 'brick', gable: 3, door: 3, windows: [1, 5, 6], chimney: 6, sign: 2 }],
  forge: [17, 29, { w: 5, roof: 3, wall: 3, style: 'stone', door: 2, windows: [4], chimney: 3 }],
  chandlery: [39, 30, { w: 5, roof: 3, wall: 3, style: 'brick', door: 2, windows: [0, 4], sign: 3 }],
  workshop: [45, 30, { w: 5, roof: 3, wall: 3, style: 'plain', door: 1, windows: [3] }],
  washhouse: [4, 22, { w: 5, roof: 3, wall: 3, style: 'plain', door: 2, windows: [0, 4] }],
  mill: [58, 9, { w: 5, roof: 3, wall: 3, style: 'stone', gable: 2, door: 2, windows: [0, 4] }],
};
// Twelve cottages on two lanes: (x, y) of each top left; doors open onto the lane below.
const COTTAGES = [[2, 35], [8, 36], [14, 35], [22, 36], [28, 35], [34, 36], [5, 44], [11, 45], [19, 44], [26, 45], [33, 44], [40, 45]];

function village() {
  const M = newMap('village', VW, VH, 'Heedwell', true), R = rng(9);
  const dirt = grid(VW, VH), pond = grid(VW, VH), soil = grid(VW, VH), flowers = grid(VW, VH), keep = grid(VW, VH);
  // the stream: three wide, winding down the east side
  const sx = y => Math.round(54 + 2.2 * Math.sin(y / 7) + 1.2 * Math.sin(y / 3.1));
  for (let y = -1; y <= VH; y++) for (let k = -1; k <= 2; k++) pond.set(sx(y) + k, y);
  // the pond by the washhouse
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) if (((x - 7) / 4.6) ** 2 + ((y - 31.5) / 2.8) ** 2 <= 1) pond.set(x, y);
  // the green: a ring path round it
  const G = [31.5, 26];
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) { const d = Math.hypot(x + 0.5 - G[0], (y + 0.5 - G[1]) * 1.15); if (d > 5.4 && d < 7.6) dirt.set(x, y); if (d <= 5.4) keep.set(x, y); }
  // the lanes and paths
  const door = {};
  for (const [id, [x, y, s]] of Object.entries(BUILD)) door[id] = [x + s.door + 0.5, y + s.roof + s.wall + 0.5];
  stroke(dirt, [door.manor, [32, 13], [30.5, 16.5], [31, 19.5]]);
  stroke(dirt, [door.bakery, [20.5, 23.5], [24.5, 25.5]]);
  stroke(dirt, [door.inn, [42.5, 23], [38.5, 25]]);
  stroke(dirt, [[38.8, 26.5], [46, 26.5], [52, 25.5], [60, 25.5], [60.5, 20], door.mill]);
  stroke(dirt, [[24.2, 27], [15, 27.5], [10, 27], door.washhouse]);
  stroke(dirt, [door.farm, [7.5, 10.5], [14, 11], [22, 13.5], [29.5, 15.5]]);
  stroke(dirt, [door.forge, [19, 37], [22, 33], [26, 31]]);
  stroke(dirt, [door.chandlery, [41.5, 37.5]]); stroke(dirt, [door.workshop, [46.5, 37.5]]);
  stroke(dirt, [[37, 31], [41.5, 37.5]]);
  stroke(dirt, [[31.5, 33.5], [31, 37], [31.5, 41.5]]);
  // Cottage Lane and Low Lane
  stroke(dirt, [[1, 42.5], [8, 43], [16, 42.3], [24, 43], [32, 42.4], [40, 42.8], [44, 41.5], [46.5, 37.5]]);
  stroke(dirt, [[3, 51.5], [12, 52], [20, 51.4], [30, 52], [38, 51.5], [45, 51.8]]);
  stroke(dirt, [[17, 43], [16.5, 47.5], [17, 51.5]]); stroke(dirt, [[38.5, 42.8], [37.5, 47], [38, 51.5]]);
  for (const [x, y] of COTTAGES) stroke(dirt, [[x + 2.5, y + 6.5], [x + 2.5, y + (y < 40 ? 7.5 : 7)]], 1.1);
  // the field
  for (let y = 12; y < 18; y++) for (let x = 2; x < 13; x++) soil.set(x, y);
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) { if (pond.get(x, y)) dirt.set(x, y, 0); if (keep.get(x, y)) dirt.set(x, y, 0); }
  // (the bridge where the east road crosses the stream: path under it, not water)
  const by = 25; for (let k = -2; k <= 3; k++) { pond.set(sx(by) + k, by, 0); pond.set(sx(by) + k, by + 1, 0); }
  tidy(dirt); tidy(pond); tidy(soil);
  // flower meadow and the odd flowered patch
  for (let y = 3; y < 12; y++) for (let x = 40; x < 51; x++) if (hash(x, y, 3) > 0.55) flowers.set(x, y);
  for (let i = 0; i < 40; i++) { const x = Math.floor(hash(i, 1, 7) * VW), y = Math.floor(hash(i, 2, 7) * VH); if (!dirt.get(x, y) && !pond.get(x, y)) flowers.set(x, y); }

  // ground
  const cv = Tl.canvas(VW * T, VH * T), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  for (let y = 0; y < VH; y++) for (let x = 0; x < VW; x++) {
    const f = flowers.get(x, y) ? Tl.FLOWERS : Tl.GRASS, [c, r] = f[Math.floor(hash(x, y) * 3)];
    Tl.put(g, 't', c, r, x, y);
    if (soil.get(x, y)) { const [a, b] = Tl.auto(soil.get, x, y, Tl.BLOCK.soil, hash(x, y, 2)); Tl.put(g, 't', a, b, x, y); }
    if (dirt.get(x, y)) { const [a, b] = Tl.auto(dirt.get, x, y, Tl.BLOCK.dirt, hash(x, y, 3)); Tl.put(g, 't', a, b, x, y); }
    if (pond.get(x, y)) {
      let [a, b] = Tl.auto(pond.get, x, y, Tl.BLOCK.pond, hash(x, y, 4));
      if (b === Tl.BLOCK.pond.r + 5) [a, b] = hash(x, y, 5) > 0.96 ? [6, 14] : [8, 14];
      Tl.put(g, 't', a, b, x, y); M.solid.set(x, y);
    }
  }
  M.ground = cv;
  M.dirt = dirt;
  // the bridge, over the stream
  const bx = sx(by) - 1; M.objects.push({ x: bx, y: by - 0.5, w: 3, h: 2, foot: 0, ground: true, draw: gg => Tl.drawProp(gg, 'bridge', bx, by - 0.5) });

  // buildings, with their doors into their rooms
  const doors = {};
  for (const [id, [x, y, s]] of Object.entries(BUILD)) doors[id] = addBuilding(M, id, x, y, s);
  COTTAGES.forEach(([x, y], i) => { doors['cottage' + (i + 1)] = addBuilding(M, 'cottage' + (i + 1), x, y, { w: 5, roof: 3, wall: 3, style: i % 3 === 2 ? 'plain' : 'brick', door: i % 2 ? 1 : 3, windows: i % 2 ? [3] : [1], chimney: i % 2 ? 3 : 1, gable: i % 4 === 0 ? (i % 2 ? 1 : 3) : null }); });
  M.buildingDoors = doors;
  // the green: the well, benches of flowers, lamps on the ring
  addProp(M, 'well', 31, 24); addProp(M, 'lamp', 24, 21); addProp(M, 'lamp', 39, 30); addProp(M, 'lamp', 33, 12);
  for (const [x, y] of [[28, 23], [35, 28], [27, 28], [35, 23]]) addProp(M, 'shrub', x, y);
  // the manor's garden: hedges and bushes either side of the lane
  for (const x of [27, 35]) addProp(M, 'bush', x, 11); addProp(M, 'tree', 25, 9); addProp(M, 'tree', 38, 9);
  // the farm: its field of crops, hay, a cart; the pinfold fenced off beside it
  for (let y = 13; y < 17; y += 1) for (let x = 3; x < 12; x += 2) addProp(M, ['corn', 'cabbage', 'tomato', 'sprout', 'carrot'][(x + y) % 5], x, y);
  addProp(M, 'hay', 11, 6); addProp(M, 'hay', 12, 6); addProp(M, 'cart', 10, 9); addProp(M, 'barrel', 3, 9);
  for (let x = 15; x <= 21; x += 3) { addProp(M, 'fence', x, 3); addProp(M, 'fence', x, 9); }
  for (let y = 4; y <= 8; y++) { if (y < 6 || y > 7) addProp(M, 'post', 15, y); addProp(M, 'post', 23, y); }
  addProp(M, 'hayload', 19, 5); addProp(M, 'tub', 17, 6);
  // the meadow: wheat, flowers; the orchard in rows by the inn
  addProp(M, 'wheat', 43, 4); addProp(M, 'wheat', 47, 7);
  for (let y = 13; y <= 22; y += 3) for (let x = 48; x <= 51; x += 3) addProp(M, 'tree', x, y);
  // the bakery, inn, forge: what's left outside them
  addProp(M, 'sacks', 15, 21); addProp(M, 'barrel', 23, 21); addProp(M, 'firewood', 23, 19);
  addProp(M, 'barrels', 47, 20); addProp(M, 'barrel2', 38, 21); addProp(M, 'stall', 34, 17);
  addProp(M, 'logs', 23, 31); addProp(M, 'firewood', 14, 33); addProp(M, 'crate', 44, 34); addProp(M, 'logs', 50, 34);
  addProp(M, 'tub', 10, 25); addProp(M, 'bucket', 3, 26); addProp(M, 'reeds', 11, 30); addProp(M, 'reeds', 3, 33); addProp(M, 'lily', 6, 31); addProp(M, 'lily2', 8, 32);
  addProp(M, 'sacks', 63 - 1, 14); addProp(M, 'sack', 57, 13);
  // cottage gardens: a shrub, a barrel, a bucket
  COTTAGES.forEach(([x, y], i) => { const side = i % 2 ? x + 4 : x; addProp(M, ['shrub', 'barrel', 'bucket', 'shrub2'][i % 4], i % 2 ? x - 1 : x + 5, y + 4); void side; });
  // trees: the wood in the south-east, and a border all round, kept off paths, water and buildings
  const free = (x, y, w, h) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (xx < 0 || yy < 0 || xx >= VW || yy >= VH || M.solid.get(xx, yy) || dirt.get(xx, yy) || pond.get(xx, yy) || keep.get(xx, yy)) return false; return true; };
  const plant = (x, y) => { const k = R(), name = k < 0.4 ? 'oak' : k < 0.75 ? 'tree' : 'pine', p = Tl.PROPS[name]; if (free(x, y + p.h - 2, p.w, 2) && free(x, y, p.w, p.h)) { addProp(M, name, x, y); return true; } return false; };
  for (let i = 0; i < 260; i++) { const x = 46 + Math.floor(R() * 18), y = 34 + Math.floor(R() * 20); if (x > sx(y) - 2 || y > 40) plant(x, y); }
  for (let x = -1; x < VW; x += 2) { plant(x + Math.floor(R() * 2), -2); plant(x, VH - 3 + Math.floor(R() * 2)); }
  for (let y = 0; y < VH; y += 3) { plant(-1, y); plant(VW - 2, y); }
  for (let i = 0; i < 70; i++) plant(Math.floor(R() * VW), Math.floor(R() * VH));
  for (let i = 0; i < 50; i++) { const x = Math.floor(R() * VW), y = Math.floor(R() * VH); if (free(x, y, 1, 1)) addProp(M, ['rocks', 'mushroom', 'fern', 'shrub', 'stump'][Math.floor(R() * 5)], x, y); }
  // (the map's edge)
  for (let x = 0; x < VW; x++) { M.solid.set(x, 0); M.solid.set(x, VH - 1); } for (let y = 0; y < VH; y++) { M.solid.set(0, y); M.solid.set(VW - 1, y); }
  // the bridge and the path over it are walkable
  for (let k = -2; k <= 3; k++) { M.solid.set(sx(by) + k, by, 0); M.solid.set(sx(by) + k, by + 1, 0); }
  // where people stand outside
  Object.assign(M.spots, {
    street: [26, 24, 'down'], green: [29, 27, 'right'], well: [31, 26, 'up'], pinfold: [21, 6, 'down'], meadow: [45, 9, 'down'],
    orchard: [50, 17, 'up'], wood: [50, 41, 'left'], farm: [7, 12, 'down'], round: [31, 21, 'down'],
  });
  return M;
}

// ── Rooms ──
// w × h, with a wall three rows tall along the top, wooden floor, a door in the bottom row. what: furniture, as [prop, x, y]; stations,
// as name → [x, y, face].
function room(id, label, w, h, what, stations, seed) {
  const M = newMap(id, w, h, label, false);
  const cv = Tl.canvas(w * T, h * T), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#1a1014'; g.fillRect(0, 0, cv.width, cv.height);
  const ex = Math.floor(w / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (x === 0 || x === w - 1 || (y === h - 1 && x !== ex)) { M.solid.set(x, y); continue; }
    if (y < 3) { Tl.put(g, 'b', x === 1 ? 0 : x === w - 2 ? 2 : 1, 16 + y, x, y); M.solid.set(x, y); continue; }
    const k = hash(x, y, seed); Tl.put(g, 't', k < 0.5 ? 16 : k < 0.85 ? 17 : 18, 20, x, y);
  }
  // the doorway, a mat, and the walls' edges drawn dark
  Tl.put(g, 't', 17, 20, ex, h - 1);
  g.fillStyle = 'rgba(120,40,40,0.55)'; g.fillRect(ex * T + 4, (h - 1) * T + 6, T - 8, T - 12);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(T, 3 * T, (w - 2) * T, 6);
  M.ground = cv;
  for (const [name, x, y] of what) addProp(M, name, x, y);
  Object.assign(M.spots, stations);
  M.exit = { x: ex, y: h - 1 };
  return M;
}
const ROOMS = {
  manor: () => room('manor', 'The manor', 16, 11, [['bookcase', 1, 1], ['books', 3, 1], ['shelf', 4, 1], ['fireplace', 8, 0], ['curtain', 6, 0], ['curtain', 11, 0], ['table', 9, 4], ['chair', 11, 5], ['chairL', 8, 5], ['plant', 14, 1], ['vase', 13, 1], ['lampF', 1, 5], ['wardrobe', 13, 5], ['chairD', 3, 5], ['range', 1, 7], ['dresser', 2, 6]],
    { manor: [5, 4, 'up'], study: [10, 3, 'down'], you: [8, 8, 'up'], kitchen: [1, 9, 'up'] }, 1),
  bakery: () => room('bakery', 'The bakery', 12, 10, [['oven', 1, 1], ['range', 2, 1], ['stove', 3, 0], ['shelf', 8, 1], ['dresser', 9, 1], ['counter', 5, 3], ['bread', 6, 4], ['bread', 7, 4], ['sacks', 9, 5], ['barrel', 10, 6], ['sack', 1, 6]],
    { bakery: [2, 3, 'up'], counter: [6, 3, 'down'], buy: [7, 7, 'up'] }, 2),
  inn: () => room('inn', 'The Heedwell Arms', 14, 11, [['counter', 1, 3], ['barrels', 1, 1], ['barrel2', 5, 1], ['shelf', 6, 1], ['books', 7, 1], ['fireplace', 11, 0], ['table', 8, 4], ['chair', 7, 5], ['chairL', 10, 5], ['table', 10, 7], ['chairD', 12, 8], ['lampF', 12, 3], ['plant', 1, 8]],
    { inn: [3, 3, 'down'], innkeeper: [3, 3, 'down'], server: [6, 6, 'right'], drink: [7, 6, 'up'], drink2: [9, 8, 'right'], drink3: [5, 4, 'left'] }, 3),
  forge: () => room('forge', 'The forge', 11, 10, [['fireplace', 1, 0], ['oven', 2, 1], ['anvil', 4, 4], ['tools', 5, 2], ['rack', 7, 1], ['tub', 8, 4], ['logs', 1, 6], ['barrel', 9, 6]],
    { forge: [4, 5, 'up'], striker: [3, 4, 'right'] }, 4),
  mill: () => room('mill', 'The mill', 10, 10, [['grain', 1, 3], ['grain', 3, 3], ['sacks', 6, 3], ['sack', 8, 3], ['barrel', 8, 6], ['crate', 1, 6]],
    { mill: [5, 5, 'up'], apprentice: [3, 5, 'up'] }, 5),
  chandlery: () => room('chandlery', 'The chandlery', 10, 10, [['shelf', 1, 1], ['books', 2, 1], ['dresser', 3, 1], ['shelf', 8, 1], ['counter', 3, 3], ['lampT', 4, 4], ['barrel', 8, 5]],
    { chandlery: [5, 3, 'down'], buy: [5, 7, 'up'] }, 6),
  workshop: () => room('workshop', 'The workshop', 10, 10, [['bench', 2, 3], ['tools', 5, 1], ['rack', 6, 1], ['logs', 7, 5], ['crate', 1, 6], ['stump', 7, 3]],
    { workshop: [3, 6, 'up'] }, 7),
  washhouse: () => room('washhouse', 'The washhouse', 10, 10, [['tub', 2, 3], ['tub', 4, 3], ['tub', 7, 3], ['bucket', 2, 6], ['bucket', 7, 6], ['basin', 1, 1], ['pump', 8, 1]],
    { washhouse: [4, 5, 'up'] }, 8),
  farm: () => room('farmhouse', 'The farmhouse', 11, 10, [['stove', 1, 0], ['shelf', 3, 1], ['table', 6, 4], ['chair', 5, 5], ['chairL', 8, 5], ['sacks', 8, 1], ['bed', 1, 4]],
    { farmhouse: [7, 7, 'up'] }, 9),
};
function cottage(i) {
  const id = 'cottage' + (i + 1);
  return room(id, 'Cottage ' + (i + 1), 10, 10, [['bed', 1, 3], ['bedRed', 7, 3], ['stove', 4, 0], ['shelf', 2, 1], ['dresser', 6, 1], ['table', 4, 5], ['chair', 3, 6], ['plant', 8, 7]],
    { home: [5, 4, 'down'], bed0: [1, 4, 'down'], bed1: [7, 4, 'down'], table: [6, 6, 'left'], sew: [3, 7, 'right'] }, 20 + i);
}

// ── Putting it together ──
let built = null;
function build() {
  if (built) return built;
  const V = village(), maps = { village: V };
  for (const [id, f] of Object.entries(ROOMS)) maps[id === 'farm' ? 'farmhouse' : id] = f();
  for (let i = 0; i < 12; i++) maps['cottage' + (i + 1)] = cottage(i);
  // doors both ways: from the village's door cell into the room, from the room's doorway back out in front of the door
  for (const [bid, d] of Object.entries(V.buildingDoors)) {
    const R = maps[bid === 'farm' ? 'farmhouse' : bid]; if (!R) continue;
    V.doors[d.x + ',' + d.y] = { to: R.id, x: R.exit.x, y: R.exit.y - 1, face: 'up' };
    R.doors[R.exit.x + ',' + R.exit.y] = { to: 'village', x: d.x, y: d.y + 1, face: 'down' };
    R.outsideDoor = { x: d.x, y: d.y };
  }
  built = { maps, place };
  return built;
}
// Where a resident stands for a place (js/village.js PLACES), and which way they face: inside the room for a trade, at their own cottage
// at home, out in the village for the green, the well and the like. Several at one place stand a little apart (i: how many before them).
const WORK = { bakery: 'bakery', inn: 'inn', forge: 'forge', mill: 'mill', chandlery: 'chandlery', workshop: 'workshop', washhouse: 'washhouse', manor: 'manor', study: 'manor' };
const ROLE_SPOT = { counter: 'counter', server: 'server', striker: 'striker', apprentice: 'apprentice', bookkeeper: 'study', cook: 'kitchen' };
function place(R, p, i, doing) {
  const B = build(), maps = B.maps;
  i = i || 0;
  if (p === 'cottages') {
    const m = maps[R.home] || maps.cottage1;
    const s = doing === 'asleep' ? m.spots['bed' + (i % 2)] : (R.role === 'seamstress' && doing === 'work') ? m.spots.sew : i % 2 ? m.spots.table : m.spots.home;
    return { map: m.id, x: s[0], y: s[1], face: s[2], lying: doing === 'asleep' };
  }
  if (WORK[p]) {
    const m = maps[WORK[p]];
    let s = (doing === 'work' && ROLE_SPOT[R.role] && m.spots[ROLE_SPOT[R.role]]) || (doing === 'work' ? m.spots[p] || m.spots[R.role] : null);
    if (!s) s = m.spots['drink' + (i ? i + 1 : '')] || m.spots.drink || m.spots.buy || m.spots[p] || Object.values(m.spots)[0];
    if (p === 'study') s = m.spots.study;
    const off = doing === 'work' ? 0 : i;
    return { map: m.id, x: s[0] + (off % 3) - (off ? 1 : 0), y: s[1], face: s[2] };
  }
  const V = maps.village, s = V.spots[p] || V.spots.green, ang = i * 2.4, r = i ? 1 + Math.floor(i / 4) : 0;
  return { map: 'village', x: Math.round(s[0] + Math.cos(ang) * r), y: Math.round(s[1] + Math.sin(ang) * r * 0.7), face: s[2] };
}

root.Maps = { build, place, VW, VH, rng };
})(typeof window !== 'undefined' ? window : globalThis);
