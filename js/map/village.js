// Heedwell — the village from outside, laid out as Red's Lessons' village is (asonichero/redlessons js/village.js), at the same scale (a tile
// is about 15 of its units: a person is two tiles tall): one street from the meadow gate in the north-west (the meadow and the wood
// beyond) past the green to the east gate and the farm; the green south of it, with the well, the old lime tree and its bench, the curfew
// bell, the stocks and the duck pond; a lane looping round the green's far side and the mill lane south from it to the stream; the inn
// across the street from the green, the bakery at its east end, the forge round the corner, cottages along the lanes, the orchard north of
// the street past the inn, the pinfold inside the east gate. Heedwell adds the manor (yours, up its own lane north of the street), the
// washhouse by the stream, the chandlery, the carpenter's workshop, the Watcher's cottage, the shepherd's hut in the meadow and the farm.
//
//   Village.build() → { W, H, grid (rows of terrain letters), objects [{ kind, variant, x, y (the foot, px) }], buildings [{ id, name, spec,
//                       tx, ty (footprint's top-left), door: [tx, ty] (the tile in front of the door), interior }], places { name: [tx, ty] },
//                       blocked (Uint8Array W*H), animals [...], wheel {x, y} }
(function (root) {
'use strict';
const W = 104, H = 92;

function build() {
  const g = []; for (let y = 0; y < H; y++) g.push(new Array(W).fill('g'));
  const set = (x, y, k) => { if (x >= 0 && y >= 0 && x < W && y < H) g[y][x] = k; };
  const get = (x, y) => (x >= 0 && y >= 0 && x < W && y < H) ? g[y][x] : null;
  const fill = (x0, y0, x1, y1, k) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, k); };
  const ellipse = (cx, cy, rx, ry, k) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) set(x, y, k); };
  // A lane along a smooth curve through its points, w tiles wide.
  const curve = (pts, wdt, k = 'd') => {
    const P = [pts[0]].concat(pts, [pts[pts.length - 1]]);
    for (let i = 1; i < P.length - 2; i++) for (let t = 0; t <= 1; t += 0.02) {
      const [p0, p1, p2, p3] = [P[i - 1], P[i], P[i + 1], P[i + 2]], t2 = t * t, t3 = t2 * t;
      const x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      ellipse(x, y, wdt / 2, wdt / 2, k);
    }
  };

  // ── The land round the village: the wood to the west and along the north-west, the meadow between it and the hedge, fields to the
  // south and east.
  fill(0, 0, 13, H - 1, 'f'); fill(0, 0, 44, 4, 'f');
  for (let y = 0; y < H; y++) for (let x = 10; x < 18; x++) if (Math.sin(y * 0.4) * 1.5 + 13.5 > x) set(x, y, 'f');
  fill(14, 5, 44, 13, 'm'); fill(14, 14, 15, H - 1, 'm'); fill(45, 3, 60, 13, 'm');
  fill(16, 87, W - 1, H - 1, 'm'); fill(93, 14, W - 1, 86, 'g');
  // the stream: out of the wood, along the south of the village, under the mill, out east
  curve([[0, 66], [8, 70], [18, 75], [30, 78], [44, 80], [58, 82], [72, 81], [86, 83], [103, 84]], 3, 'w');
  // ── The green, its pond ──
  ellipse(53, 46, 11, 6.5, 'G');
  ellipse(57.5, 50, 3.4, 1.9, 'w');
  // ── The lanes ──
  curve([[22, 13], [23, 17], [27, 24], [34, 30], [43, 34], [53, 36.5], [64, 36.5], [74, 39], [84, 45], [91, 50], [103, 50]], 2.6);      // the street
  curve([[64, 37], [65, 43], [64, 49], [60, 54], [53, 55.5], [46, 54], [42, 49], [42, 43], [44, 38]], 2);      // round the green
  curve([[53, 55.5], [54, 62], [56, 70], [58, 79.5]], 2);      // the mill lane
  curve([[49, 36], [49.5, 30], [49.5, 24.5]], 2);      // up to the manor
  curve([[22, 13], [20, 9], [14, 8], [8, 12], [6, 20], [7, 30]], 1.6);      // out through the meadow into the wood, to the clearing
  ellipse(7, 31, 3.5, 2.5, 'f');
  curve([[20, 9], [21.5, 9.6]], 1.4);      // to the shepherd's hut
  // the cobbled yard before the inn, the well's apron
  fill(57, 33, 64, 34, 'c'); ellipse(54, 42.5, 2.4, 1.6, 'c');
  // the pinfold: a round of straw inside its wall
  ellipse(84, 40, 3, 2.4, 'k');
  // the farm's fields, the garden plots
  fill(93, 58, 102, 64, 'p'); fill(93, 66, 102, 72, 'p'); fill(75, 60, 82, 66, 'p');
  fill(28, 17, 32, 18, 's'); fill(38, 24, 42, 25, 's'); fill(67, 26, 71, 27, 's'); fill(44, 14, 55, 16, 's');

  const objects = [], buildings = [], places = {};
  const put = (kind, variant, tx, ty, dx = 8, dy = 15) => objects.push({ kind, variant, x: tx * 16 + dx, y: ty * 16 + dy });

  // ── The buildings (footprint top-left in tiles; the door's tile is the one in front of it) ──
  const house = (id, name, tx, ty, spec, interior) => {
    const b = { id, name, tx, ty, spec, interior: interior || id, w: spec.w, d: spec.d || 3 };
    const d = (spec.doors || [])[0];
    b.door = d ? [tx + Math.floor(d.at + (d.kind === 'double' ? 1 : 0)), ty + b.d] : spec.hearth ? [tx + 1, ty + b.d] : null;
    buildings.push(b);
    if (b.door) { curve([[b.door[0] + 0.5, b.door[1] + 0.5], [b.door[0] + 0.5, b.door[1] + 1.2]], 1.4); }
    return b;
  };
  const sh = c => c;
  house('manor', 'The manor', 43, 18, { w: 13, d: 5, wall: 'ashlar', roof: 'slate', wallH: 44, roofH: 52, hip: 14, seed: 7, doors: [{ at: 6, kind: 'arched', colour: '#4a2a20' }],
    windows: [{ at: 1, y: 14, h: 14 }, { at: 3, y: 14, h: 14 }, { at: 4, y: 14, h: 14 }, { at: 8, y: 14, h: 14 }, { at: 9, y: 14, h: 14 }, { at: 11, y: 14, h: 14 }], chimneys: [1, 11] });
  house('inn', 'The Wheatsheaf', 56, 28, { w: 9, d: 4, wall: 'frame', roof: 'thatch', wallH: 40, roofH: 46, seed: 3, doors: [{ at: 4, kind: 'double', colour: '#3e5a3a' }],
    windows: [{ at: 1, y: 12 }, { at: 2, y: 12 }, { at: 6, y: 12 }, { at: 7, y: 12 }], chimneys: [1, 7], sign: { at: 3, kind: 'inn' } });
  house('bakery', 'The bakery', 66, 41, { w: 6, d: 3, wall: 'frame', roof: 'tile', seed: 9, doors: [{ at: 2, colour: '#8a3a2a' }], windows: [{ at: 0, box: 1 }, { at: 4, box: 1 }], chimneys: [5], sign: { at: 3, kind: 'bakery' } });
  house('forge', 'The forge', 66, 54, { w: 6, d: 3, wall: 'stone', roof: 'slate', seed: 5, hearth: { at: 0, w: 4 }, windows: [{ at: 4, dx: 4 }], chimneys: [1], sign: { at: 4, kind: 'forge' } });
  house('mill', 'The mill', 54, 75, { w: 7, d: 4, wall: 'stone', roof: 'thatch', wallH: 40, roofH: 44, seed: 13, doors: [{ at: 3, colour: '#5a4a3a' }], windows: [{ at: 1, y: 12 }, { at: 5, y: 12 }], chimneys: [], sign: { at: 4, kind: 'mill' } });
  house('cottage1', 'Rose Cottage', 27, 20, { w: 6, d: 3, wall: 'frame', roof: 'thatch', seed: 21, doors: [{ at: 1 }], windows: [{ at: 3, shutters: '#4a6a3a', box: 1 }, { at: 4, dx: 6, shutters: '#4a6a3a' }], chimneys: [4] });
  house('cottage2', 'Lime Cottage', 38, 27, { w: 5, d: 3, wall: 'frame', roof: 'thatch', seed: 22, doors: [{ at: 3, colour: '#5a4a6a' }], windows: [{ at: 1, shutters: '#6a4a6a' }], chimneys: [0] });
  house('cottage3', 'Orchard Cottage', 67, 29, { w: 6, d: 3, wall: 'frame', roof: 'thatch', seed: 23, doors: [{ at: 1, colour: '#3a5a6a' }], windows: [{ at: 3, box: 1 }, { at: 4, dx: 6 }], chimneys: [5] });
  house('cottage4', 'Pond Cottage', 46, 58, { w: 5, d: 3, wall: 'stone', roof: 'thatch', seed: 24, doors: [{ at: 2, colour: '#6a3a2a' }], windows: [{ at: 0, shutters: '#3a5a7a' }, { at: 3, dx: 5, shutters: '#3a5a7a' }], chimneys: [4], derelict: true });
  house('cottage5', 'West Cottage', 31, 37, { w: 5, d: 3, wall: 'frame', roof: 'thatch', seed: 25, doors: [{ at: 1, colour: '#4a3a2a' }], windows: [{ at: 3, shutters: '#7a5a3a' }], chimneys: [4], derelict: true });
  house('watcher', 'The Watcher’s cottage', 33, 47, { w: 5, d: 3, wall: 'frame', roof: 'thatch', seed: 26, doors: [{ at: 3, colour: '#2e3a4e' }], windows: [{ at: 1, shutters: '#2e3a4e' }], chimneys: [0] });
  house('workshop', 'The workshop', 38, 59, { w: 5, d: 3, wall: 'plank', roof: 'tile', seed: 27, doors: [{ at: 2, kind: 'double', colour: '#6a4a2a' }], windows: [{ at: 4, dx: 2 }], chimneys: [], sign: { at: 0, kind: 'saw' } });
  house('chandlery', 'The chandlery', 60, 63, { w: 5, d: 3, wall: 'frame', roof: 'tile', seed: 28, doors: [{ at: 1, colour: '#3a3050' }], windows: [{ at: 3, box: 1 }], chimneys: [4], sign: { at: 2, kind: 'candle' } });
  house('washhouse', 'The washhouse', 25, 70, { w: 6, d: 3, wall: 'frame', roof: 'thatch', seed: 29, doors: [{ at: 2, colour: '#4a6a8a' }], windows: [{ at: 4, shutters: '#4a6a8a' }], chimneys: [0], sign: { at: 3, kind: 'wash' } });
  house('hut', 'The shepherd’s hut', 20, 6, { w: 4, d: 3, wall: 'plank', roof: 'thatch', wallH: 24, roofH: 32, seed: 30, doors: [{ at: 1, colour: '#5a4a3a' }], windows: [{ at: 3, dx: 1, w: 8, h: 8 }], chimneys: [] });
  house('farm', 'The farm cottage', 95, 40, { w: 6, d: 3, wall: 'stone', roof: 'thatch', seed: 31, doors: [{ at: 2, colour: '#4a5a3a' }], windows: [{ at: 0, shutters: '#4a5a3a' }, { at: 4, shutters: '#4a5a3a', box: 1 }], chimneys: [5] });
  house('barn', 'The barn', 94, 51, { w: 8, d: 4, wall: 'plank', roof: 'thatch', wallH: 40, roofH: 48, seed: 32, doors: [{ at: 3, kind: 'double', colour: '#7a3a2a' }], windows: [], chimneys: [] });

  // ── Fences, hedges, walls ──
  const hedgeLine = (pts, skip = []) => { for (const [x, y] of pts) if (!skip.some(([a, b]) => a === x && b === y)) put('hedge', 15, x, y, 8, 14); };
  const hl = []; for (let x = 16; x <= 92; x++) hl.push([x, 14]); for (let x = 16; x <= 92; x++) hl.push([x, 86]);
  for (let y = 15; y < 86; y++) { hl.push([16, y]); hl.push([92, y]); }
  hedgeLine(hl, [[21, 14], [22, 14], [23, 14], [92, 49], [92, 50], [92, 51], [16, 30], [16, 31]].concat(rangeY(16, 64, 70)).concat(rangeX(86, 16, 92).filter(([x]) => (x >= 18 && x <= 22) || (x >= 56 && x <= 60) || (x >= 84 && x <= 90))));
  // (the stream passes the hedge lines: no hedge in the water)
  put('gate', 0, 22, 14, 16, 15); put('gate', 0, 92, 50, 16, 15);
  // garden fences
  const fenceRow = (x0, x1, y, kind = 'picket') => { for (let x = x0; x <= x1; x++) put(kind, 'h', x, y); };
  const fenceCol = (x, y0, y1, kind = 'picket') => { for (let y = y0; y <= y1; y++) put(kind, 'v', x, y); };
  fenceRow(27, 33, 16); fenceCol(26, 16, 19); fenceCol(33, 17, 19);
  fenceRow(37, 43, 23, 'hurdle'); fenceCol(37, 24, 26, 'hurdle'); fenceCol(43, 24, 26, 'hurdle');
  fenceRow(66, 72, 25, 'hurdle'); fenceCol(66, 26, 28, 'hurdle'); fenceCol(72, 26, 28, 'hurdle');
  fenceRow(43, 56, 13, 'wall'); // the manor's kitchen garden wall (north)
  for (let x = 74; x <= 83; x++) put('wall', 'h', x, 59);      // the allotment wall
  // the pinfold's round drystone wall, the gate to the south
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 12) { const x = Math.round(84 + Math.cos(a) * 3.6), y = Math.round(40 + Math.sin(a) * 2.9); if (y >= 42 && Math.abs(x - 84) <= 1) continue; put('wall', Math.abs(Math.cos(a)) > 0.6 ? 'v' : 'h', x, y); }
  put('gate', 0, 84, 43, 8, 15);
  // the farm fences
  fenceRow(93, 102, 57, 'hurdle'); fenceRow(93, 102, 73, 'hurdle'); fenceCol(103, 58, 72, 'hurdle');

  // ── The green ──
  put('well', 0, 54, 42, 0, 14); places.well = [54, 44];
  put('lime', 0, 49, 46, 0, 14); put('ringbench', 0, 49, 46, 0, 18); places.bench = [49, 48];
  put('bell', 0, 44, 46, 0, 14); places.bell = [44, 47];
  put('stocks', 0, 60, 44, 0, 14); places.stocks = [60, 45];
  put('duckhouse', 0, 58, 50); put('reeds', 0, 55, 50); put('reeds', 0, 60, 49); put('reeds', 0, 61, 51);
  put('bench', 0, 56, 47, 0, 14); places.pond = [56, 48]; places.green = [52, 49];
  put('lantern', 0, 37, 50, 14, 14); put('lantern', 0, 59, 32, 4, 14); put('lantern', 0, 48, 24, 4, 14); put('lantern', 0, 51, 24, 12, 14);
  put('signpost', 0, 66, 38); put('signpost', 0, 24, 16);
  // ── About the houses: barrels, crates, woodpiles, the forge's tub, the inn's benches, flowerbeds, crops ──
  put('barrel', 0, 56, 32, 2, 15); put('barrel', 0, 56, 33, 5, 10); put('bench', 0, 61, 34, 0, 12); put('crate', 0, 65, 32, 4, 15);
  put('woodpile', 0, 72, 44, 6, 15); put('barrel', 0, 65, 44, 8, 15);
  put('tub', 0, 71, 58, 8, 14); put('cart', 0, 73, 56, 0, 15); put('barrel', 0, 65, 56, 8, 15);
  put('woodpile', 0, 33, 22, 8, 14); put('flowerbed', 0, 30, 23); put('flowerbed', 0, 31, 23);
  put('flowerbed', 0, 69, 32); put('flowerbed', 0, 70, 32); put('flowerbed', 0, 40, 30);
  put('tub', 0, 31, 73, 8, 14); put('tub', 0, 24, 72, 8, 14); places.washline = [29, 74];
  put('crate', 0, 61, 66, 4, 14); put('woodpile', 0, 43, 61, 4, 14); put('crate', 0, 37, 61, 8, 14);
  put('haystack', 0, 96, 47, 0, 14); put('haystack', 0, 100, 47, 0, 14); put('scarecrow', 0, 97, 61); put('trough', 0, 99, 45, 0, 14); places.haystack = [96, 48];
  for (let x = 28; x <= 32; x++) for (const y of [17, 18]) put('crop', x % 2 ? 'cabbage' : 'beans', x, y);
  for (let x = 38; x <= 42; x++) put('crop', 'beans', x, 24); for (let x = 67; x <= 71; x++) put('crop', x % 2 ? 'flowers' : 'cabbage', x, 26);
  for (let x = 44; x <= 55; x++) for (const y of [14, 15, 16]) if ((x + y) % 3) put('crop', ['cabbage', 'beans', 'flowers'][(x + y) % 3], x, y);
  for (let x = 93; x <= 102; x++) for (let y = 66; y <= 72; y++) put('crop', 'wheat', x, y);
  for (let x = 75; x <= 82; x++) for (let y = 60; y <= 66; y += 2) put('crop', 'cabbage', x, y);
  // the orchard
  for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) put('apple', (i * 4 + k) % 3, 75 + k * 2 + (i % 2), 18 + i * 3); places.orchard = [78, 26];
  // trees in the village
  for (const [x, y, v] of [[36, 19, 0], [25, 28, 1], [45, 39, 2], [40, 44, 1], [76, 45, 0], [73, 50, 2], [62, 58, 1], [44, 66, 0], [35, 63, 2], [66, 70, 1], [75, 72, 0], [29, 46, 1], [27, 56, 2], [21, 60, 0], [20, 40, 1], [86, 56, 2], [88, 30, 0], [62, 24, 1], [37, 77, 2], [50, 72, 1], [78, 35, 2]]) put('oak', v, x, y);
  for (const [x, y] of [[19, 22], [19, 48], [23, 34], [70, 66], [48, 68], [84, 66], [90, 76], [33, 69], [52, 28], [58, 22], [64, 22], [41, 18], [24, 50], [80, 50]]) put('bush', (x + y) % 3, x, y);
  // the wood: dense, mixed, never on the paths
  const r = rngOf(17);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (g[y][x] !== 'f') continue;
    if (r() < 0.2) put(r() < 0.45 ? 'pine' : r() < 0.6 ? 'birch' : 'oak', Math.floor(r() * 3), x, y, 4 + Math.floor(r() * 8), 15);
    else if (r() < 0.03) put('bush', Math.floor(r() * 3), x, y); else if (r() < 0.015) put('stump', 0, x, y); else if (r() < 0.01) put('rock', Math.floor(r() * 2), x, y);
  }
  // trees round the edge of the map, and dotted through the meadow and fields
  for (let x = 44; x < W; x += 2) if (r() < 0.7) put(r() < 0.5 ? 'oak' : 'birch', Math.floor(r() * 3), x, r() < 0.5 ? 1 : 2);
  for (let y = 14; y < H; y += 2) if (r() < 0.6) put('oak', Math.floor(r() * 3), 103, y);
  for (const [x, y] of [[30, 8], [38, 10], [52, 8], [58, 6], [18, 89], [30, 90], [44, 89], [70, 89], [96, 88], [97, 30], [101, 20], [96, 20]]) put('oak', (x + y) % 3, x, y);
  for (const [x, y] of [[26, 10], [33, 7], [41, 9], [49, 10], [55, 11], [18, 12]]) put('bush', (x * y) % 3, x, y);
  // stepping into the wood: the clearing where Rose forages
  places.clearing = [7, 31]; places.meadow = [30, 9]; places.woodEdge = [12, 18];
  // paths kept clear: anything standing on a lane is taken away
  for (let i = objects.length - 1; i >= 0; i--) { const o = objects[i], tx = Math.floor(o.x / 16), ty = Math.floor((o.y - 1) / 16), k = get(tx, ty);
    if ((k === 'd' || k === 'c' || k === 'w') && !['gate', 'lantern', 'signpost', 'bench', 'crop'].includes(o.kind)) objects.splice(i, 1); }
  // ── A bridge where the mill lane would cross (and stepping stones by the washhouse) ──
  const bridges = [[58, 81, 3], [20, 76, 2]];
  for (const [bx, by, n] of bridges) for (let k = 0; k < n; k++) for (let dx = 0; dx < 2; dx++) set(bx + dx, by + k, 'B');
  // ── Places people go (tiles) ──
  for (const b of buildings) if (b.door) places[b.id] = b.door;
  places.eastGate = [91, 50]; places.meadowGate = [22, 15]; places.pinfold = [84, 44]; places.innYard = [60, 35]; places.street = [50, 36]; places.millLane = [55, 64];
  places.field = [97, 62]; places.coop = [101, 44]; places.allotment = [78, 63]; places.manorGarden = [49, 17];

  // ── What can't be walked through ──
  const blocked = new Uint8Array(W * H);
  const block = (x, y) => { if (x >= 0 && y >= 0 && x < W && y < H) blocked[y * W + x] = 1; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (g[y][x] === 'w') block(x, y);
  for (const b of buildings) for (let y = b.ty; y < b.ty + b.d; y++) for (let x = b.tx; x < b.tx + b.w; x++) block(x, y);
  // (props block by their foot tile)
  const FOOT = { oak: 1, apple: 1, lime: 1, pine: 1, birch: 1, bush: 1, hedge: 1, hurdle: 1, picket: 1, wall: 1, well: 1, bell: 1, stocks: 1, barrel: 1, crate: 1, haystack: 1, woodpile: 1, cart: 1, tub: 1, rock: 1, stump: 1, trough: 1, scarecrow: 1, duckhouse: 0, signpost: 1, gate: 0, lantern: 1 };
  for (const o of objects) if (FOOT[o.kind]) { const tx = Math.floor(o.x / 16), ty = Math.floor((o.y - 1) / 16); block(tx, ty); if (o.kind === 'well' || o.kind === 'stocks' || o.kind === 'haystack' || o.kind === 'cart' || o.kind === 'bell') block(tx - 1, ty); if (o.kind === 'lime') { block(tx - 1, ty); } }
  // gates open: walk through them
  for (const o of objects) if (o.kind === 'gate') { const tx = Math.floor(o.x / 16) - 1, ty = Math.floor((o.y - 1) / 16); blocked[ty * W + tx] = 0; blocked[ty * W + tx + 1] = 0; }
  for (const b of buildings) if (b.door) blocked[b.door[1] * W + b.door[0]] = 0;
  // the edge of the world
  for (let x = 0; x < W; x++) { block(x, 0); block(x, H - 1); } for (let y = 0; y < H; y++) { block(0, y); block(W - 1, y); }

  const animals = [
    ...[0, 1, 2, 3, 4, 5].map(i => ({ kind: 'sheep', home: [28 + i * 2, 8 + (i % 2) * 2], range: 5 })),
    ...[0, 1, 2].map(i => ({ kind: 'cow', home: [96 + i * 2, 76 + (i % 2)], range: 3 })),
    ...[0, 1, 2].map(i => ({ kind: 'duck', home: [56 + i, 50], range: 1.5, water: true })),
    ...[0, 1, 2, 3].map(i => ({ kind: 'goose', home: [100 + (i % 2), 43 + (i >> 1)], range: 2 })),
    ...[0, 1, 2].map(i => ({ kind: 'hen', home: [98 + i, 44], range: 2 })),
  ];
  return { W, H, grid: g.map(row => row.join('')), objects, buildings, places, blocked, animals, wheel: { x: 61 * 16 + 4, y: 79 * 16 + 4 } };
}
function rangeY(x, y0, y1) { const a = []; for (let y = y0; y <= y1; y++) a.push([x, y]); return a; }
function rangeX(y, x0, x1) { const a = []; for (let x = x0; x <= x1; x++) a.push([x, y]); return a; }
function rngOf(seed) { let a = seed; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

root.Village = { build, W, H };
})(typeof window !== 'undefined' ? window : globalThis);
