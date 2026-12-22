// Heedwell: the village's tiles, from the LPC Tile Atlas and Atlas 2 (assets/lpc/tiles, credited in CREDITS.md). 32 × 32 pixels a tile.
// Terrain comes in LPC's blocks of 3 × 6: two rows of inner corners (a 2 × 2 ring, beside a lone patch), a 3 × 3 patch with its edges, and a
// row of plain fills. Laid by rule (autotile), so paths, ponds and fields blend into the grass instead of stopping at a square edge.
// Buildings are put together from wall, roof, gable, door and window pieces; props are cut-outs of the atlases with a footprint.
//
//   Tiles.load() → Promise · Tiles.img(atlas) · Tiles.T (32)
//   Tiles.auto(has, x, y, block, rnd) → [col, row]: the piece of a block for a cell, given has(x, y) for its neighbours
//   Tiles.building(spec) → { canvas, w, h, door: { x, y } (in tiles, from its top left), solid: [[x, y], …] }
//   Tiles.PROPS: name → { a, x, y, w, h, foot: [[dx, dy], …] (cells it blocks, from its top left), base (rows from its top to its foot) }
(function (root) {
'use strict';
const T = 32, A = {}, FILES = { t: 'terrain_atlas.png', o: 'base_out_atlas.png', b: 'build_atlas.png', m: 'obj_misk_atlas.png' };
function load() {
  return Promise.all(Object.entries(FILES).map(([k, f]) => A[k] ? null : new Promise((ok, no) => { const i = new Image(); i.onload = () => { A[k] = i; ok(); }; i.onerror = () => no(new Error('no ' + f)); i.src = 'assets/lpc/tiles/' + f; })));
}
const img = a => A[a];
// (a canvas to draw into; outside a browser, for the tests, one that takes the drawing and keeps none of it)
const NOOP = typeof Proxy !== 'undefined' ? new Proxy({}, { get: () => () => {}, set: () => true }) : {};
function canvas(w, h) {
  if (typeof document === 'undefined') return { width: w, height: h, getContext: () => NOOP, headless: true };
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv;
}
function put(g, a, sx, sy, dx, dy, w = 1, h = 1) { if (!A[a]) return; g.drawImage(A[a], sx * T, sy * T, w * T, h * T, dx * T, dy * T, w * T, h * T); }

// ── Terrain blocks: the top left of each block of 3 × 6 in the terrain atlas ──
const BLOCK = {
  dirt: { a: 't', c: 15, r: 0 }, mud: { a: 't', c: 18, r: 0 }, grass: { a: 't', c: 21, r: 0 }, pond: { a: 't', c: 6, r: 9 }, sand: { a: 't', c: 0, r: 9 },
  soil: { a: 't', c: 3, r: 26 }, hedge: { a: 't', c: 6, r: 24 },
};
// (plain fills, for the ground everywhere else: three grasses, and the odd flowered one)
const GRASS = [[21, 5], [22, 5], [23, 5]], FLOWERS = [[21, 11], [22, 11], [23, 11]];
const WATER = [[8, 14], [4, 14], [5, 14]];
// The piece of a block for a cell in a patch of it: its edges where it meets something else, an inner corner where only a diagonal is
// missing, else one of its fills. A cell with nothing on two opposite sides (a strip one cell wide) takes a fill: keep patches two wide.
function auto(has, x, y, B, rnd) {
  const n = has(x, y - 1), s = has(x, y + 1), w = has(x - 1, y), e = has(x + 1, y);
  const c = B.c, r = B.r;
  if (!n && !w) return [c, r + 2]; if (!n && !e) return [c + 2, r + 2]; if (!s && !w) return [c, r + 4]; if (!s && !e) return [c + 2, r + 4];
  if (!n) return [c + 1, r + 2]; if (!s) return [c + 1, r + 4]; if (!w) return [c, r + 3]; if (!e) return [c + 2, r + 3];
  // (inner corners: the ring's piece whose hole lies toward the missing diagonal)
  if (!has(x - 1, y - 1)) return [c + 2, r + 1]; if (!has(x + 1, y - 1)) return [c + 1, r + 1];
  if (!has(x - 1, y + 1)) return [c + 2, r]; if (!has(x + 1, y + 1)) return [c + 1, r];
  return [c + Math.floor((rnd == null ? 0.5 : rnd) * 3) % 3, r + 5];
}

// ── Buildings ──
// spec: { w (tiles), roof (rows), wall (rows), style: 'brick'|'stone', gable: column or null, door: column, windows: [columns], chimney: column,
// sign: column }. Drawn into a canvas of w × (roof + wall) tiles. The door is on the bottom row of the wall.
const STYLE = {
  brick: { wall: [0, 9], roof: [3, 13], rows: [13, 14, 15], door: [3, 9], window: [7, 9] },
  stone: { wall: [0, 2], roof: [3, 13], rows: [13, 14, 15], door: [3, 2], window: [7, 9] },
  plain: { wall: [0, 2], roof: [3, 5], rows: [5, 6, 8], door: [5, 9], window: [8, 9] },
};
function building(spec) {
  const S = STYLE[spec.style] || STYLE.brick, w = spec.w, R = spec.roof || 3, W = spec.wall || 3, h = R + W;
  const cv = canvas(w * T, h * T), g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const col = (x, n) => (x === 0 ? 0 : x === n - 1 ? 2 : 1);
  // roof: its rows top, middle and eave, across the width
  for (let y = 0; y < R; y++) { const row = y === 0 ? S.rows[0] : y === R - 1 ? S.rows[2] : S.rows[1]; for (let x = 0; x < w; x++) put(g, 'b', S.roof[0] + col(x, w), row, x, y); }
  // a front gable over the door, three wide, coming down to the wall
  if (spec.gable != null) { const gx = Math.max(0, Math.min(w - 3, spec.gable - 1)); put(g, 'b', 0, 12, gx, Math.max(0, R - 4), 3, Math.min(4, R)); }
  // the wall: its top (with the cornice), middle rows and foot
  for (let y = 0; y < W; y++) { const row = y === 0 ? 0 : y === W - 1 ? 2 : 1; for (let x = 0; x < w; x++) put(g, 'b', S.wall[0] + col(x, w), S.wall[1] + row, x, R + y); }
  for (const wx of spec.windows || []) put(g, 'b', S.window[0], S.window[1], wx, R + W - 2);
  put(g, 'b', S.door[0], S.door[1], spec.door, R + W - 2, 1, 2);
  if (spec.chimney != null) { g.drawImage(A.b, 1 * T, 13 * T, T, T, spec.chimney * T, -0.4 * T, T, T); }
  if (spec.sign != null) put(g, 'b', spec.signTile ? spec.signTile[0] : 21, spec.signTile ? spec.signTile[1] : 20, spec.sign, R + W - 3);
  const solid = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!(x === spec.door && y === h - 1)) solid.push([x, y]);
  return { canvas: cv, w, h, door: { x: spec.door, y: h - 1 }, solid };
}

// ── Props: a cut-out of an atlas, with the cells at its foot that block walking ──
const P = (a, x, y, w, h, foot, base) => ({ a, x, y, w, h, foot: foot || [[0, h - 1]], base: base == null ? h : base });
const row = (w, y) => Array.from({ length: w }, (_, i) => [i, y]);
const PROPS = {
  // trees and plants
  oak: P('t', 29, 28, 3, 4, [[1, 3]]), tree: P('t', 27, 29, 2, 3, [[0, 2], [1, 2]]), pine: P('t', 30, 0, 2, 5, [[0, 4], [1, 4]]),
  bush: P('t', 24, 12, 3, 3, row(3, 2)), bush2: P('t', 27, 12, 3, 3, row(3, 2)), shrub: P('t', 9, 14, 1, 1), shrub2: P('t', 11, 14, 2, 2, row(2, 1)),
  stump: P('t', 12, 12, 2, 2, [[0, 1], [1, 1]]), rock: P('t', 26, 21, 2, 2, row(2, 1)), rocks: P('t', 21, 21, 1, 1, []), boulder: P('t', 28, 21, 2, 2, row(2, 1)),
  mushroom: P('t', 26, 31, 1, 1, []), reeds: P('t', 26, 29, 1, 2, []), lily: P('t', 7, 30, 1, 1, []), lily2: P('t', 8, 30, 1, 1, []), fern: P('t', 13, 14, 1, 1, []),
  wheat: P('t', 8, 16, 4, 4, [[0, 3], [1, 3], [2, 3], [3, 3]]), hay: P('t', 0, 26, 1, 2, [[0, 1]]),
  corn: P('t', 15, 26, 1, 2, [[0, 1]]), tomato: P('t', 13, 27, 1, 1), cabbage: P('t', 10, 27, 1, 1), sprout: P('t', 11, 25, 1, 1, []), carrot: P('t', 10, 30, 1, 1),
  // the village
  well: P('o', 17, 12, 1, 2, [[0, 1]]), pump: P('o', 18, 12, 1, 2, [[0, 1]]), barrel: P('o', 18, 14, 1, 2, [[0, 1]]), barrel2: P('o', 19, 14, 1, 2, [[0, 1]]),
  bucket: P('o', 15, 14, 1, 1), tub: P('o', 16, 14, 1, 2, [[0, 1]]), barrels: P('b', 29, 8, 3, 2, row(3, 1)),
  firewood: P('m', 3, 11, 2, 2, row(2, 1)), logs: P('m', 0, 11, 2, 2, row(2, 1)), sacks: P('m', 3, 13, 2, 2, row(2, 1)), sack: P('m', 0, 13, 1, 2, [[0, 1]]),
  grain: P('m', 3, 15, 2, 2, row(2, 1)), crates: P('m', 8, 20, 7, 2, row(7, 1)), crate: P('m', 5, 19, 2, 2, row(2, 1)),
  stall: P('m', 5, 14, 3, 5, row(3, 4), 5), hayload: P('b', 11, 20, 2, 3, row(2, 2)), cart: P('b', 18, 20, 2, 2, row(2, 1)),
  bridge: P('t', 16, 16, 3, 2, [], 0), fence: P('b', 25, 11, 3, 1, row(3, 0)), post: P('b', 25, 12, 1, 1, [[0, 0]]),
  lamp: P('t', 12, 16, 1, 3, [[0, 2]]), sign: P('b', 21, 20, 1, 1, [[0, 0]]), tombstone: P('t', 14, 21, 1, 2, [[0, 1]]),
  // inside
  bed: P('m', 0, 29, 2, 3, [[0, 1], [1, 1], [0, 2], [1, 2]]), bedRed: P('m', 10, 29, 2, 3, [[0, 1], [1, 1], [0, 2], [1, 2]]),
  chair: P('m', 2, 29, 1, 1), chairB: P('m', 3, 30, 1, 1), chairL: P('m', 5, 30, 1, 1), chairD: P('m', 16, 30, 1, 1),
  stove: P('m', 6, 28, 1, 4, [[0, 3]]), range: P('m', 7, 30, 1, 2, [[0, 1]]), oven: P('o', 19, 12, 1, 2, [[0, 1]]), fireplace: P('o', 20, 12, 1, 4, [[0, 3]]),
  lampF: P('m', 8, 30, 1, 1), lampT: P('m', 9, 30, 1, 1), table: P('m', 14, 29, 2, 3, [[0, 1], [1, 1], [0, 2], [1, 2]]),
  shelf: P('m', 14, 4, 1, 3, [[0, 2]]), books: P('m', 15, 4, 1, 3, [[0, 2]]), dresser: P('m', 15, 7, 1, 3, [[0, 2]]), wardrobe: P('m', 16, 7, 2, 3, row(2, 2)),
  cupboard: P('m', 18, 7, 2, 3, row(2, 2)), bookcase: P('m', 13, 11, 2, 3, row(2, 2)), curtain: P('m', 18, 29, 1, 3, []), plant: P('m', 19, 30, 1, 2, [[0, 1]]),
  vase: P('m', 21, 30, 1, 2, [[0, 1]]), anvil: P('m', 6, 12, 1, 1), tools: P('m', 6, 13, 3, 1, []), rack: P('m', 7, 11, 2, 2, []),
  counter: P('m', 9, 11, 4, 3, row(4, 1).concat(row(4, 2))), bench: P('m', 12, 14, 3, 3, row(3, 2)), basin: P('o', 18, 13, 1, 1), pans: P('o', 19, 12, 1, 1, []),
  bread: P('m', 12, 18, 1, 1, []), veg: P('m', 8, 21, 7, 1, row(7, 0)), meat: P('m', 0, 19, 2, 2, []), fish: P('m', 5, 25, 2, 2, []),
};
// A prop drawn with its foot at pixel (px, py): its bottom edge (its 'base' rows down from its top) on py.
function drawProp(g, name, x, y) { const p = PROPS[name]; if (!A[p.a]) return; g.drawImage(A[p.a], p.x * T, p.y * T, p.w * T, p.h * T, x * T, y * T, p.w * T, p.h * T); }

root.Tiles = { T, canvas, load, img, put, auto, BLOCK, GRASS, FLOWERS, WATER, building, STYLE, PROPS, drawProp };
})(typeof window !== 'undefined' ? window : globalThis);
