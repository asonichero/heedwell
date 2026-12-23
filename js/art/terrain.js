// Heedwell — the ground, painted whole. A map's terrain grid (one letter a tile) is painted into a single image, every pixel decided by
// the terrain under it with the borders pushed about by noise, so lanes wander, grass creeps over the edges of paths, water has a bank
// and a shine, and no two tiles look the same. Then the small things are scattered on top: tufts, flowers, pebbles, fallen leaves.
//
// Terrain letters:  g grass · G the green's turf · m meadow · f forest floor · d dirt lane · c cobbles · w water · p ploughed field
//                   s garden soil · b boards (indoors) · B dark boards · t flagstones (indoors) · r rug · x nothing (black, outside a room)
//                   k straw (barn, pinfold) · h hearthstone
//
//   Terrain.paint(grid, W, H, seed) → a Pix painter W*16 by H*16
(function (root) {
'use strict';
const P = root.Pix, { ramp, hash2, noise2, fbm, bayer, shade, mix, hex } = P;
const T = 16;

// What each letter looks like, as a colour function of the pixel (x, y) and a stable per-pixel value.
const KIND = {
  g: 'grass', G: 'turf', m: 'meadow', f: 'forest', d: 'dirt', c: 'cobble', w: 'water', p: 'field', s: 'soil', b: 'boards', B: 'darkboards', t: 'flags', r: 'rug', x: 'void', k: 'straw', h: 'hearth', W: 'wallface', D: 'wall',
};
const SOFT = { grass: 1, turf: 1, meadow: 1, forest: 1 };      // (the green things, which blend into one another)
const PRIORITY = { void: 0, water: 9, cobble: 7, dirt: 5, soil: 6, field: 6, straw: 6, grass: 2, turf: 3, meadow: 2, forest: 2, boards: 8, darkboards: 8, flags: 8, rug: 9, hearth: 9 };

function paint(grid, W, H, seed = 7) {
  const p = P.make(W * T, H * T);
  const at = (tx, ty) => { tx = Math.max(0, Math.min(W - 1, tx)); ty = Math.max(0, Math.min(H - 1, ty)); return KIND[grid[ty][tx]] || 'grass'; };
  // The terrain under a pixel, its border wobbled by noise (indoors, kept straight: floors are laid square).
  const indoor = k => k === 'boards' || k === 'darkboards' || k === 'flags' || k === 'rug' || k === 'void' || k === 'hearth';
  const kindAt = (x, y) => {
    const base = at(Math.floor(x / T), Math.floor(y / T));
    if (indoor(base)) return base;
    const ox = (fbm(x / 19, y / 19, seed, 2) - 0.5) * 15, oy = (fbm(x / 19 + 40, y / 19 + 40, seed, 2) - 0.5) * 15;
    const k = at(Math.floor((x + ox) / T), Math.floor((y + oy) / T));
    return indoor(k) ? base : k;
  };
  const kinds = new Array(W * T * H * T);
  for (let y = 0; y < H * T; y++) for (let x = 0; x < W * T; x++) kinds[y * W * T + x] = kindAt(x, y);
  const K = (x, y) => (x < 0 || y < 0 || x >= W * T || y >= H * T) ? null : kinds[y * W * T + x];

  for (let y = 0; y < H * T; y++) for (let x = 0; x < W * T; x++) {
    const k = K(x, y); p.set(x, y, colour(k, x, y, seed));
  }
  // Edges: where a lane, a field or soil meets grass, a dark rim on the lane side and a lighter lip of grass; water gets a bank.
  const src = new Uint8ClampedArray(p.data);
  for (let y = 0; y < H * T; y++) for (let x = 0; x < W * T; x++) {
    const k = K(x, y); if (!k || SOFT[k] || k === 'void') continue;
    const up = K(x, y - 1), dn = K(x, y + 1), lf = K(x - 1, y), rt = K(x + 1, y);
    const soft = n => n && SOFT[n];
    if (k === 'water') {
      // the bank: earth then a shadow on the water's top edges (seen from above and to the south, the far bank casts in)
      if (soft(up) || soft(lf) || soft(rt) || (up && up !== 'water')) p.set(x, y, ramp('earth', 1));
      else if ((K(x, y - 2) && K(x, y - 2) !== 'water') || (K(x - 2, y) && K(x - 2, y) !== 'water') || (K(x + 2, y) && K(x + 2, y) !== 'water')) p.set(x, y, ramp('water', 0));
      else if (K(x, y - 3) && K(x, y - 3) !== 'water') p.set(x, y, ramp('water', 1));
      if (soft(dn) || (dn && dn !== 'water')) p.set(x, y, ramp('water', 6));      // (the near edge catches the light)
      continue;
    }
    if (k === 'void' || indoor(k)) continue;
    if (soft(up) || soft(lf) || soft(rt) || soft(dn)) p.set(x, y, shade(src.slice((y * W * T + x) * 4, (y * W * T + x) * 4 + 4), -0.28));
    else if (soft(K(x, y - 2)) || soft(K(x - 2, y)) || soft(K(x + 2, y))) p.set(x, y, shade(src.slice((y * W * T + x) * 4, (y * W * T + x) * 4 + 4), -0.12));
  }
  // Grass lip over lane edges: the odd tuft of grass leaning onto the path.
  for (let y = 1; y < H * T - 1; y++) for (let x = 1; x < W * T - 1; x++) {
    const k = K(x, y); if (!SOFT[k]) continue;
    const below = K(x, y + 1); if (below && !SOFT[below] && below !== 'water' && below !== 'void' && !indoor(below) && hash2(x, y, seed + 3) < 0.35) { p.set(x, y + 1, ramp(k === 'forest' ? 'leaf' : 'grass', 3)); if (hash2(x, y, seed + 4) < 0.5) p.set(x, y + 2, ramp('grass', 2)); }
  }
  scatter(p, K, W, H, seed);
  return p;
}

// The colour of one pixel of ground.
function colour(k, x, y, seed) {
  const n = fbm(x / 40, y / 40, seed + 11), h = hash2(x, y, seed), b = bayer(x, y);
  switch (k) {
    case 'grass': case 'turf': case 'meadow': case 'forest': {
      const R = k === 'forest' ? 'grass' : k;
      // two broad tones, dithered at the boundary, so the field has patches of light and shade
      let i = n + (b - 0.5) * 0.12 > 0.52 ? 3 : 2;
      if (k === 'forest') i -= 1;
      // blade texture: short vertical strokes
      const stroke = noise2(x / 1.5, y / 4.5, seed + 5);
      if (stroke > 0.84) i += 1; else if (stroke < 0.1) i -= 1;
      return ramp(R, i);
    }
    case 'dirt': {
      const i = n + (b - 0.5) * 0.2 > 0.5 ? 3 : 2;
      if (h < 0.05) return ramp('dirt', i - 1);
      if (h > 0.97) return ramp('dirt', i + 1);
      return ramp('dirt', i);
    }
    case 'soil': { const row = Math.floor(y / 4) % 2; return ramp('earth', (row ? 2 : 1) + (h < 0.08 ? 1 : 0)); }
    case 'field': { const row = (y % 8) < 3; return ramp('earth', row ? 1 : 3) ; }
    case 'straw': { const s = noise2(x / 1.2, y / 3.5, seed + 9); return ramp('straw', s > 0.7 ? 4 : s < 0.25 ? 1 : 2 + (h < 0.1 ? 1 : 0)); }
    case 'cobble': return cobble(x, y, seed);
    case 'water': {
      // calm water: deep in the middle, with soft horizontal ripples catching the light
      const rip = noise2(x / 7, y / 2.2, seed + 21), deep = fbm(x / 30, y / 30, seed + 22);
      let i = deep > 0.5 ? 2 : 3;
      if (rip > 0.82) i = 4; if (rip > 0.9 && (x + y) % 3 === 0) i = 5;
      return ramp('water', i);
    }
    case 'boards': case 'darkboards': {
      // floorboards: planks running across, 4px wide, joins staggered, grain
      const R = k === 'boards' ? 'plank' : 'wood', row = Math.floor(y / 4), off = (row * 37) % 23, inRow = y % 4;
      const join = ((x + off) % 24) === 0;
      if (inRow === 3 || join) return ramp(R, 1);
      const g = noise2(x / 6, row * 3.1, seed + 30);
      return ramp(R, inRow === 0 ? 4 : g > 0.62 ? 2 : 3);
    }
    case 'flags': {
      // big flagstones, 8x8-ish, offset
      const row = Math.floor(y / 8), cx = (x + (row % 2) * 5) % 9, cy = y % 8;
      if (cx === 0 || cy === 0) return ramp('stone', 1);
      return ramp('stone', (hash2(Math.floor((x + (row % 2) * 5) / 9), row, seed) > 0.5 ? 3 : 2) + (cy === 1 ? 1 : 0));
    }
    case 'hearth': { const cx = x % 6, cy = y % 5; return (cx === 0 || cy === 0) ? ramp('stone', 0) : ramp('stone', 2); }
    case 'rug': return [112, 42, 40, 255];
    case 'void': return [20, 14, 18, 255];
  }
  return [255, 0, 255, 255];
}

// Cobbles: rounded stones with a lit top-left, packed in irregular rows.
function cobble(x, y, seed) {
  const cw = 6, chh = 5, row = Math.floor(y / chh), shift = (row % 2) * 3 + Math.floor(hash2(row, 0, seed) * 3);
  const col = Math.floor((x + shift) / cw), lx = (x + shift) % cw, ly = y % chh;
  if (lx === 0 || ly === 0) return ramp('cobble', 1);
  const tone = 2 + Math.floor(hash2(col, row, seed + 1) * 2.4);
  if (lx === 1 && ly === 1) return ramp('cobble', 1);
  if (ly === 1 || lx === 1) return ramp('cobble', tone + 1);
  if (ly === chh - 1 || lx === cw - 1) return ramp('cobble', tone - 1);
  return ramp('cobble', tone);
}

// The small things on the ground: grass tufts (the Stardew look depends on them), flowers in the meadow and about the green, pebbles on
// the lanes, leaf litter in the wood.
const TUFT = [
  ['.l.l.', 'lLlLl', '.dLd.'],
  ['l...l', '.lLl.', '.dLd.'],
  ['.l.', 'lLl', 'dLd'],
];
function scatter(p, K, W, H, seed) {
  const r = P.rng(seed * 31 + 7);
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
    const cx = tx * T + 8, cy = ty * T + 8, k = K(cx, cy);
    const count = k === 'grass' ? 2 : k === 'meadow' ? 3 : k === 'turf' ? 1 : k === 'forest' ? 3 : k === 'dirt' ? 1 : 0;
    for (let n = 0; n < count; n++) {
      const x = tx * T + Math.floor(r() * 14) + 1, y = ty * T + Math.floor(r() * 14) + 1, kk = K(x, y);
      if (kk !== k) continue;
      const roll = r();
      if (SOFT[k]) {
        const R = k === 'forest' ? 'leaf' : k === 'meadow' ? 'meadow' : k === 'turf' ? 'turf' : 'grass';
        if (k === 'meadow' && roll < 0.38) flower(p, x, y, r);
        else if ((k === 'grass' || k === 'turf') && roll < 0.07) flower(p, x, y, r);
        else if (k === 'forest' && roll < 0.3) { p.set(x, y, r() < 0.5 ? [150, 96, 40, 255] : [120, 70, 34, 255]); p.set(x + 1, y, [96, 60, 30, 255]); }
        else if (k === 'forest' && roll < 0.4) { p.set(x, y, ramp('stone', 3)); p.set(x + 1, y, ramp('stone', 2)); p.set(x, y + 1, ramp('stone', 1)); }
        else {
          const t = TUFT[Math.floor(r() * TUFT.length)], key = { l: ramp(R, 4), L: ramp(R, 5), d: ramp(R, 1) };
          if (k === 'forest') { key.l = ramp('leaf', 4); key.L = ramp('leaf', 5); key.d = ramp('leaf', 1); }
          P.stamp(p, x - 2, y - 2, t, key);
        }
      } else if (k === 'dirt' && roll < 0.7) {
        p.set(x, y, ramp('stone', 3)); p.set(x + 1, y, ramp('stone', 4)); p.set(x, y + 1, ramp('dirt', 0)); p.set(x + 1, y + 1, ramp('dirt', 1));
      }
    }
  }
}
const FLOWERS = [[[246, 242, 230], [242, 208, 74]], [[242, 208, 74], [200, 120, 30]], [[214, 96, 140], [250, 210, 120]], [[120, 140, 230], [250, 240, 200]], [[230, 80, 60], [60, 30, 20]], [[250, 250, 250], [250, 220, 90]]];
function flower(p, x, y, r) {
  const [pet, mid] = FLOWERS[Math.floor(r() * FLOWERS.length)];
  p.set(x, y + 2, ramp('grass', 1)); p.set(x, y + 1, ramp('grass', 2));
  p.set(x - 1, y, pet); p.set(x + 1, y, pet); p.set(x, y - 1, pet); p.set(x, y + 1 - 1 + 0, mid);
  p.set(x - 1, y + 1, shade(pet, -0.3)); p.set(x + 1, y + 1, shade(pet, -0.3));
}

root.Terrain = { paint, KIND, T };
})(typeof window !== 'undefined' ? window : globalThis);
