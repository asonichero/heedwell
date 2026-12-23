// Heedwell — the things that stand in the village: trees, hedges, fences and walls, the green's well, lime tree, bell and stocks, benches,
// barrels, haystacks, crops, lanterns, signs, and the animals. Each is painted once into a sprite and drawn in depth order with the people.
//
//   Props.make(kind, variant) → { img (canvas), w, h, ox, oy (the foot: the point that stands on the ground, from the sprite's top-left),
//                                  foot: [w, h] in tiles (what can't be walked through), shadow: { rx, ry } }
(function (root) {
'use strict';
const P = root.Pix, { ramp, shade, mix, hex, hash2, noise2 } = P;

// ── A canopy of leaves, as Stardew's trees are: overlapping round clusters, each lit from the upper left, with leaf-shaped
// scallops at their edges, and a darker rim. ──
function canopy(p, blobs, R, seed, opts = {}) {
  const r = P.rng(seed);
  const n = P.RAMPS[R].length;
  // paint back to front (lower blobs first, so upper ones sit on top)
  const order = blobs.slice().sort((a, b) => a[1] - b[1]);
  for (const [cx, cy, rad] of order) {
    p.ellipse(cx, cy, rad + 0.5, rad * 0.92 + 0.5, (x, y, nx, ny) => {
      // light from the upper left; a scalloped leaf texture
      const lit = -nx * 0.55 - ny * 0.8, leaf = noise2(x / 2.2, y / 1.8, seed);
      let i = Math.round((n - 1) * (0.45 + lit * 0.42 + (leaf - 0.5) * 0.35));
      const edge = nx * nx + ny * ny;
      if (edge > 0.78 && ny > 0) i -= 1;
      return ramp(R, Math.max(1, Math.min(n - 1, i)));
    });
  }
  // leaf highlights: little 2-3px leaf marks in the lit upper parts
  for (const [cx, cy, rad] of order) {
    for (let k = 0; k < rad * 1.6; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * 0.8, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.9);
      if (p.alpha(x, y) === 0 || Math.sin(a) > 0.3) continue;
      p.over(x, y, ramp(R, n - 1)); p.over(x + 1, y, ramp(R, n - 2)); p.over(x, y + 1, ramp(R, n - 3));
    }
    for (let k = 0; k < rad; k++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * 0.85, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.9);
      if (p.alpha(x, y) === 0 || Math.sin(a) < -0.2) continue;
      p.over(x, y, ramp(R, 1)); p.over(x + 1, y + 1, ramp(R, 0));
    }
  }
  // a ragged edge: knock out a few rim pixels and add a few leaf tips
  const src = new Uint8ClampedArray(p.data);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const a = src[(y * p.w + x) * 4 + 3]; if (!a) continue;
    const rim = !src[((y - 1) * p.w + x) * 4 + 3] || !src[((y + 1) * p.w + x) * 4 + 3] || !src[(y * p.w + x - 1) * 4 + 3] || !src[(y * p.w + x + 1) * 4 + 3];
    if (rim && hash2(x, y, seed) < 0.18) { const i = (y * p.w + x) * 4; p.data[i + 3] = 0; }
  }
  if (opts.fruit) for (let k = 0; k < opts.fruit.n; k++) {
    const [cx, cy, rad] = order[Math.floor(r() * order.length)], a = r() * Math.PI * 2, d = r() * rad * 0.8, x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d);
    if (p.alpha(x, y) && p.alpha(x + 1, y + 1)) { p.set(x, y, opts.fruit.c); p.set(x + 1, y, opts.fruit.c); p.set(x, y + 1, shade(opts.fruit.c, -0.35)); p.set(x + 1, y + 1, shade(opts.fruit.c, -0.2)); p.set(x, y, shade(opts.fruit.c, 0.5)); }
  }
  p.outline(0.5);
}

// A trunk, flaring into roots, bark in vertical strokes.
function trunk(p, cx, top, bottom, w, seed, R = 'bark') {
  const r = P.rng(seed);
  for (let y = top; y <= bottom; y++) {
    const t = (y - top) / Math.max(1, bottom - top), flare = t > 0.7 ? (t - 0.7) / 0.3 : 0, hw = w / 2 + flare * flare * 4;
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw); x++) {
      const u = (x - (cx - hw)) / (2 * hw); let i = u < 0.25 ? 3 : u < 0.6 ? 2 : 1;
      if (noise2(x / 1.2, y / 5, seed) > 0.72) i -= 1;
      p.set(x, y, ramp(R, i));
    }
  }
  // roots: a couple of dark lines out from the base
  for (const s of [-1, 1]) { p.set(Math.round(cx + s * (w / 2 + 3)), bottom, ramp(R, 1)); p.set(Math.round(cx + s * (w / 2 + 4)), bottom, ramp(R, 0)); }
  // a knot
  const ky = Math.round(top + (bottom - top) * (0.3 + r() * 0.3)); p.set(Math.round(cx - 1), ky, ramp(R, 0)); p.set(Math.round(cx), ky, ramp(R, 1));
}

function sprite(p, ox, oy, foot, shadow) { return { img: p.canvas(), w: p.w, h: p.h, ox, oy, foot, shadow }; }

const MAKERS = {
  // An oak: a broad, heavy crown on a stout trunk.
  oak(v = 0) {
    const s = 101 + v * 13, p = P.make(56, 72), r = P.rng(s);
    trunk(p, 28, 34, 66, 7, s);
    const blobs = [[28, 24, 17], [16, 30, 12], [40, 30, 12], [22, 14, 11], [36, 15, 11], [28, 36, 12], [12, 22, 8], [44, 22, 8]].map(([x, y, rr]) => [x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, rr]);
    const top = P.make(56, 72); canopy(top, blobs, 'leaf', s); p.draw(top);
    return sprite(p, 28, 66, [1, 1], { rx: 18, ry: 6 });
  },
  // An apple tree in the orchard: low, round, spreading, with apples.
  apple(v = 0) {
    const s = 201 + v * 7, p = P.make(44, 54), r = P.rng(s);
    trunk(p, 22, 30, 50, 5, s);
    const blobs = [[22, 20, 13], [12, 24, 9], [32, 24, 9], [17, 12, 8], [28, 12, 8], [22, 28, 9]].map(([x, y, rr]) => [x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, rr]);
    const top = P.make(44, 54); canopy(top, blobs, 'leaf', s, { fruit: { n: 10, c: [204, 52, 40, 255] } }); p.draw(top);
    return sprite(p, 22, 50, [1, 1], { rx: 14, ry: 5 });
  },
  // The old lime tree on the green, bigger than the rest, with the bench round it drawn separately.
  lime(v = 0) {
    const s = 301, p = P.make(84, 100), r = P.rng(s);
    trunk(p, 42, 50, 92, 11, s);
    const blobs = [[42, 34, 24], [24, 42, 16], [60, 42, 16], [30, 20, 15], [54, 20, 15], [42, 50, 16], [14, 32, 10], [70, 32, 10], [42, 12, 12]].map(([x, y, rr]) => [x + (r() - 0.5) * 3, y + (r() - 0.5) * 3, rr]);
    const top = P.make(84, 100); canopy(top, blobs, 'turf', s); p.draw(top);
    return sprite(p, 42, 92, [2, 1], { rx: 30, ry: 9 });
  },
  // A fir, for the wood's edge: tiers of dark needles.
  pine(v = 0) {
    const s = 401 + v * 5, p = P.make(36, 64), r = P.rng(s);
    trunk(p, 18, 44, 60, 4, s);
    const top = P.make(36, 64);
    for (let k = 0; k < 5; k++) {
      const y0 = 4 + k * 9, hw = 5 + k * 3 + r() * 1.5;
      top.poly([[18, y0 - 2], [18 + hw, y0 + 12], [18 - hw, y0 + 12]], (x, y) => { const u = (x - 18) / hw, d = noise2(x / 1.5, y / 2, s); return ramp('pine', Math.max(0, Math.min(5, Math.round(3 - u * 1.6 + (d - 0.5) * 1.6 - (y - y0) / 14)))); });
    }
    top.outline(0.45); p.draw(top);
    return sprite(p, 18, 60, [1, 1], { rx: 11, ry: 4 });
  },
  // A birch: pale trunk with dark marks, a light, airy crown.
  birch(v = 0) {
    const s = 501 + v * 3, p = P.make(36, 64), r = P.rng(s);
    for (let y = 26; y <= 60; y++) for (let x = 16; x <= 19; x++) p.set(x, y, x === 16 ? ramp('lime', 3) : x === 19 ? ramp('lime', 1) : ramp('lime', 5));
    for (let k = 0; k < 8; k++) { const y = 28 + Math.floor(r() * 30); p.set(17, y, ramp('iron', 1)); p.set(18, y, ramp('iron', 2)); }
    const blobs = [[18, 18, 11], [10, 24, 7], [26, 24, 7], [18, 8, 8]].map(([x, y, rr]) => [x + (r() - 0.5) * 2, y + (r() - 0.5) * 2, rr]);
    const top = P.make(36, 64); canopy(top, blobs, 'meadow', s); p.draw(top);
    return sprite(p, 18, 60, [1, 1], { rx: 10, ry: 4 });
  },
  // A bush, round and low.
  bush(v = 0) {
    const s = 601 + v * 11, p = P.make(24, 20), r = P.rng(s);
    canopy(p, [[12, 11, 8], [7, 13, 5.5], [17, 13, 5.5], [12, 7, 5]].map(([x, y, rr]) => [x + (r() - 0.5) * 1.5, y, rr]), 'hedge', s, v % 3 === 1 ? { fruit: { n: 4, c: [214, 90, 150, 255] } } : v % 3 === 2 ? { fruit: { n: 4, c: [244, 238, 220, 255] } } : {});
    return sprite(p, 12, 18, [1, 1], { rx: 9, ry: 3 });
  },
  // A length of hedge, one tile, joined to its neighbours: mask says which sides join (n e s w).
  hedge(mask = 0) {
    const s = 700 + mask, p = P.make(20, 28);
    const blobs = [[10, 14, 9], [5, 16, 6], [15, 16, 6], [10, 9, 6]];
    if (mask & 2) blobs.push([19, 14, 8]); if (mask & 8) blobs.push([1, 14, 8]); if (mask & 1) blobs.push([10, 4, 8]); if (mask & 4) blobs.push([10, 22, 8]);
    canopy(p, blobs, 'hedge', s);
    return sprite(p, 10, 24, [1, 1], { rx: 9, ry: 3 });
  },
  // Wattle hurdle fence, one tile: woven hazel between stakes. dir: 'h' or 'v'.
  hurdle(dir = 'h') {
    const p = P.make(16, 22);
    if (dir === 'h') {
      for (let y = 8; y < 18; y++) for (let x = 0; x < 16; x++) { const row = Math.floor((y - 8) / 2), wv = ((x + row * 4) % 8) < 4; p.set(x, y, ramp('wood', (y - 8) % 2 === 0 ? (wv ? 4 : 3) : (wv ? 2 : 1))); }
      for (const sx of [1, 9]) for (let y = 5; y < 19; y++) { p.set(sx, y, ramp('oak', 3)); p.set(sx + 1, y, ramp('oak', 1)); }
      p.outline(0.5);
      return sprite(p, 8, 18, [1, 1], null);
    }
    for (let y = 0; y < 20; y++) for (let x = 6; x < 10; x++) { const wv = ((y + x * 2) % 6) < 3; p.set(x, y, ramp('wood', x === 6 ? 4 : x === 9 ? 1 : wv ? 3 : 2)); }
    for (const sy of [2, 10]) { p.set(6, sy, ramp('oak', 3)); p.set(9, sy, ramp('oak', 3)); }
    p.outline(0.5);
    return sprite(p, 8, 20, [1, 1], null);
  },
  // White picket fence, one tile.
  picket(dir = 'h') {
    const p = P.make(16, 20);
    if (dir === 'h') {
      p.rect(0, 9, 16, 2, ramp('lime', 3)); p.rect(0, 14, 16, 2, ramp('lime', 2));
      for (const x of [1, 6, 11]) { p.rect(x, 5, 3, 13, ramp('lime', 4)); p.set(x + 1, 4, ramp('lime', 5)); p.vline(x + 2, 6, 17, ramp('lime', 2)); }
      p.outline(0.55); return sprite(p, 8, 17, [1, 1], null);
    }
    p.rect(7, 0, 2, 18, ramp('lime', 3)); for (const y of [2, 8, 14]) p.rect(6, y, 4, 3, ramp('lime', 4));
    p.outline(0.55); return sprite(p, 8, 18, [1, 1], null);
  },
  // A low drystone wall, one tile: rounded field stones packed in courses, a turf cap, lit from above.
  wall(dir = 'h') {
    const p = P.make(16, 22), sd = dir === 'h' ? 9 : 10;
    const stones = dir === 'h' ? [] : [];
    if (dir === 'h') { for (let row = 0; row < 3; row++) for (let k = -1; k < 5; k++) stones.push([k * 4.5 + (row % 2) * 2.2 + 2, 10 + row * 3.4, 2.6, 1.9, k * 3 + row]); }
    else { for (let row = 0; row < 7; row++) for (let k = 0; k < 2; k++) stones.push([5.5 + k * 5 + (row % 2) * 1.5, 1.5 + row * 2.9, 2.8, 1.8, k * 7 + row]); }
    p.rect(dir === 'h' ? 0 : 4, dir === 'h' ? 9 : 0, dir === 'h' ? 16 : 8, dir === 'h' ? 11 : 21, ramp('stone', 0));
    for (const [cx, cy, rx, ry, id] of stones) p.ellipse(cx, cy, rx, ry, (x, y, nx, ny) => { if (x < 0 || x > 15) return null; const t = 2 + Math.floor(hash2(id, 1, sd) * 2.2); return ramp('stone', ny < -0.35 ? t + 2 : ny > 0.45 || nx > 0.6 ? t - 1 : t); });
    if (dir === 'h') { p.rect(0, 7, 16, 3, (x, y) => ramp('hedge', y === 7 ? 4 : 3 + (hash2(x, y, 4) > 0.6 ? 1 : 0))); for (let x = 0; x < 16; x += 3) p.set(x + (hash2(x, 0, 5) > 0.5 ? 1 : 0), 6, ramp('hedge', 4)); }
    p.outline(0.45); return sprite(p, 8, 19, [1, 1], null);
  },
  // The village well: a round stone drum, a little roof on posts, a winch and a bucket.
  well() {
    const p = P.make(32, 44);
    // drum
    p.ellipse(16, 30, 13, 6, (x, y, nx, ny) => ramp('stone', 4));
    for (let y = 30; y < 40; y++) for (let x = 3; x <= 29; x++) { const u = (x - 16) / 13; if (Math.abs(u) > 1) continue; const row = Math.floor((y - 30) / 3), col = Math.floor((x + row * 2) / 4);
      p.set(x, y, (y - 30) % 3 === 2 || (x + row * 2) % 4 === 0 ? ramp('stone', 1) : ramp('stone', 3 - (u > 0.4 ? 1 : 0) + (hash2(col, row, 2) > 0.7 ? 1 : 0))); }
    p.ellipse(16, 40, 13, 3, (x, y, nx, ny) => ny > 0 ? null : ramp('stone', 1));
    p.ellipse(16, 30, 10, 4, ramp('water', 0)); p.ellipse(16, 30, 9, 3, ramp('water', 1)); p.hline(12, 18, 29, ramp('water', 3));
    // posts and roof
    for (const x of [4, 27]) { p.rect(x, 12, 2, 20, ramp('oak', 3)); p.vline(x + 1, 12, 31, ramp('oak', 1)); }
    p.poly([[1, 13], [16, 2], [31, 13], [29, 16], [3, 16]], (x, y) => ramp('thatch', y < 6 ? 4 : y < 11 ? 3 : 2) );
    for (let y = 5; y < 16; y += 3) p.hline(3, 29, y, null);
    for (let k = 0; k < 40; k++) { const x = 4 + (k * 7) % 24, y = 6 + (k * 3) % 9; p.over(x, y, ramp('thatch', 1)); }
    // winch, rope, bucket
    p.hline(5, 27, 18, ramp('oak', 2)); p.vline(16, 19, 26, ramp('straw', 2));
    p.rect(14, 24, 5, 4, ramp('wood', 3)); p.hline(14, 18, 24, ramp('iron', 3)); p.hline(14, 18, 27, ramp('iron', 2));
    p.outline(0.55);
    return sprite(p, 16, 40, [2, 1], { rx: 14, ry: 4 });
  },
  // The curfew bell on its frame.
  bell() {
    const p = P.make(24, 44);
    for (const x of [2, 20]) { p.rect(x, 6, 3, 36, ramp('oak', 3)); p.vline(x + 2, 6, 41, ramp('oak', 1)); }
    p.rect(1, 4, 22, 3, ramp('oak', 3)); p.hline(1, 22, 4, ramp('oak', 4)); p.poly([[0, 4], [12, 0], [24, 4]], ramp('oak', 2));
    p.vline(12, 7, 9, ramp('iron', 2));
    p.poly([[9, 10], [15, 10], [17, 20], [7, 20]], (x, y) => ramp('brass', x < 11 ? 4 : x > 14 ? 1 : 3)); p.hline(6, 18, 20, ramp('brass', 1)); p.set(12, 21, ramp('iron', 1));
    p.vline(18, 20, 34, ramp('straw', 2));      // the rope
    p.outline(0.55);
    return sprite(p, 12, 41, [2, 1], { rx: 11, ry: 3 });
  },
  // The stocks.
  stocks() {
    const p = P.make(32, 28);
    for (const x of [3, 27]) { p.rect(x, 8, 3, 18, ramp('oak', 3)); p.vline(x + 2, 8, 25, ramp('oak', 1)); }
    p.rect(1, 10, 30, 7, ramp('wood', 3)); p.hline(1, 30, 10, ramp('wood', 4)); p.hline(1, 30, 13, ramp('wood', 1)); p.hline(1, 30, 16, ramp('wood', 2));
    for (const x of [9, 16, 23]) { p.ellipse(x, 13, 2, 1.5, ramp('oak', 0)); }
    p.rect(2, 22, 28, 3, ramp('wood', 2)); p.hline(2, 29, 22, ramp('wood', 4));
    p.outline(0.55);
    return sprite(p, 16, 25, [2, 1], { rx: 14, ry: 3 });
  },
  // A bench (seen from the front).
  bench() {
    const p = P.make(32, 18);
    p.rect(1, 2, 30, 4, ramp('wood', 3)); p.hline(1, 30, 2, ramp('wood', 4)); p.hline(1, 30, 5, ramp('wood', 1));
    p.rect(0, 8, 32, 4, ramp('wood', 4)); p.hline(0, 31, 11, ramp('wood', 2));
    for (const x of [2, 28]) { p.rect(x, 12, 2, 5, ramp('oak', 2)); p.rect(x, 5, 2, 3, ramp('oak', 2)); }
    p.outline(0.55); return sprite(p, 16, 16, [2, 1], { rx: 14, ry: 2 });
  },
  // The bench round the lime tree: a ring, its near half (drawn in front of the trunk).
  ringbench() {
    const p = P.make(56, 22);
    p.ellipse(28, 9, 26, 9, (x, y, nx, ny) => ny < 0.1 ? null : ramp('wood', ny > 0.7 ? 2 : 4));
    p.ellipse(28, 9, 19, 5, (x, y, nx, ny) => null);
    for (let x = 2; x < 54; x++) for (let y = 0; y < 22; y++) { const nx = (x + 0.5 - 28) / 26, ny = (y + 0.5 - 9) / 9, inner = ((x + .5 - 28) / 19) ** 2 + ((y + .5 - 9) / 6) ** 2; if (nx * nx + ny * ny <= 1 && inner > 1 && ny > 0.05) p.set(x, y, ramp('wood', ny > 0.75 ? 2 : (x % 6 === 0) ? 2 : 4)); }
    for (const x of [6, 18, 38, 50]) p.rect(x, 15, 2, 5, ramp('oak', 2));
    p.outline(0.55); return sprite(p, 28, 18, [0, 0], null);
  },
  barrel() { const p = P.make(14, 18); p.ellipse(7, 10, 6, 7.5, (x, y, nx) => ramp('wood', nx < -0.4 ? 4 : nx > 0.5 ? 1 : 3)); for (const y of [4, 10, 15]) p.hline(1, 13, y, ramp('iron', 2)); p.ellipse(7, 4, 5, 2, ramp('wood', 2)); p.outline(0.55); return sprite(p, 7, 17, [1, 1], { rx: 6, ry: 2 }); },
  crate() { const p = P.make(16, 18); p.rect(1, 4, 14, 13, ramp('wood', 3)); p.rect(1, 1, 14, 4, ramp('wood', 4)); for (const y of [8, 12]) p.hline(1, 14, y, ramp('wood', 1)); p.line(2, 6, 13, 15, ramp('wood', 2)); p.outline(0.55); return sprite(p, 8, 17, [1, 1], { rx: 7, ry: 2 }); },
  haystack() {
    const p = P.make(40, 36);
    p.ellipse(20, 22, 18, 14, (x, y, nx, ny) => { const s = noise2(x / 1.3, y / 3, 5); return ramp('straw', Math.max(0, Math.min(4, Math.round(2.6 - nx * 0.8 - ny * 1.4 + (s - 0.5) * 1.6)))); });
    p.rect(2, 22, 36, 12, (x, y) => { const u = (x - 20) / 18; if (Math.abs(u) > 1) return null; const s = noise2(x / 1.3, y / 3, 6); return ramp('straw', Math.max(0, Math.min(4, Math.round(2 - u * 0.9 + (s - 0.5) * 1.6 - (y - 22) / 14)))); });
    p.outline(0.5); return sprite(p, 20, 33, [2, 1], { rx: 18, ry: 4 });
  },
  lantern() { const p = P.make(10, 30); p.rect(4, 8, 2, 22, ramp('iron', 2)); p.rect(2, 2, 6, 7, ramp('iron', 1)); p.rect(3, 3, 4, 5, [250, 210, 110, 255]); p.set(3, 3, [255, 240, 190, 255]); p.hline(1, 8, 1, ramp('iron', 3)); p.outline(0.4); return sprite(p, 5, 29, [1, 1], null); },
  signpost() { const p = P.make(24, 30); p.rect(11, 6, 3, 24, ramp('oak', 3)); p.vline(13, 6, 29, ramp('oak', 1)); p.poly([[2, 4], [19, 4], [23, 8], [19, 12], [2, 12]], ramp('wood', 4)); p.hline(4, 17, 7, ramp('wood', 2)); p.hline(4, 14, 9, ramp('wood', 2)); p.outline(0.55); return sprite(p, 12, 29, [1, 1], { rx: 4, ry: 1 }); },
  // Five-bar field gate, closed or open.
  gate(open = 0) {
    const p = P.make(32, 22);
    for (const x of [0, 29]) { p.rect(x, 2, 3, 19, ramp('oak', 3)); p.vline(x + 2, 2, 20, ramp('oak', 1)); }
    if (!open) { for (const y of [5, 9, 13, 17]) p.rect(3, y, 26, 2, (x, yy) => ramp('wood', yy === y ? 4 : 2)); p.line(3, 17, 28, 5, ramp('wood', 3)); p.vline(15, 5, 18, ramp('wood', 3)); }
    else { for (let y = 4; y < 19; y++) p.rect(3, y, 3, 1, ramp('wood', y % 4 === 1 ? 4 : 2)); }
    p.outline(0.55); return sprite(p, 16, 20, [2, 1], null);
  },
  // A row of crops on soil, one tile. kind: cabbage, beans, wheat, flowers
  crop(kind = 'cabbage') {
    const p = P.make(16, 20), r = P.rng(kind.length * 7);
    if (kind === 'cabbage') for (const [x, y] of [[4, 12], [12, 12], [8, 18]]) { p.ellipse(x, y - 3, 3.5, 3, (xx, yy, nx, ny) => ramp('meadow', ny < -0.3 ? 5 : nx > 0.3 ? 2 : 4)); p.set(x - 1, y - 4, ramp('meadow', 5)); }
    if (kind === 'beans') for (const x of [3, 8, 13]) { p.vline(x, 2, 18, ramp('wood', 3)); for (let y = 4; y < 18; y += 2) { p.set(x - 1, y, ramp('leaf', 4)); p.set(x + 1, y + 1, ramp('leaf', 3)); } }
    if (kind === 'wheat') for (let x = 1; x < 16; x += 2) { const h = 8 + Math.floor(r() * 4); p.vline(x, 20 - h, 19, ramp('straw', 2)); p.set(x, 20 - h, ramp('straw', 4)); p.set(x, 21 - h, ramp('straw', 3)); }
    if (kind === 'flowers') for (let k = 0; k < 6; k++) { const x = 2 + Math.floor(r() * 12), y = 8 + Math.floor(r() * 10), c = [[214, 96, 140], [240, 200, 70], [150, 120, 220], [240, 240, 240]][k % 4]; p.vline(x, y, y + 3, ramp('leaf', 3)); p.set(x, y, c.concat(255)); p.set(x - 1, y, shade(c.concat(255), -0.2)); p.set(x + 1, y, shade(c.concat(255), -0.2)); p.set(x, y - 1, shade(c.concat(255), 0.3)); }
    p.outline(0.4); return sprite(p, 8, 18, [0, 0], null);
  },
  // A woodpile against a wall.
  woodpile() { const p = P.make(24, 16); for (let row = 0; row < 3; row++) for (let k = 0; k < 4 - (row === 2 ? 1 : 0); k++) { const x = 3 + k * 6 + row * 3 - (row === 2 ? 0 : 0), y = 12 - row * 4; p.ellipse(x, y, 3, 2.2, (xx, yy, nx, ny) => nx * nx + ny * ny < 0.3 ? ramp('wood', 5) : ramp('wood', 2)); p.set(x, y, ramp('wood', 3)); } p.outline(0.55); return sprite(p, 12, 15, [1, 1], { rx: 10, ry: 2 }); },
  // A cart.
  cart() { const p = P.make(40, 28); p.rect(4, 6, 30, 10, ramp('wood', 3)); p.hline(4, 33, 6, ramp('wood', 5)); p.hline(4, 33, 11, ramp('wood', 2)); p.line(34, 14, 40, 20, ramp('oak', 3)); p.ellipse(12, 20, 7, 7, (x, y, nx, ny) => { const d = nx * nx + ny * ny; return d > 0.7 ? ramp('oak', 2) : d < 0.08 ? ramp('iron', 2) : ((Math.round(Math.atan2(ny, nx) * 6 / Math.PI) % 2) ? null : ramp('oak', 3)); }); p.outline(0.55); return sprite(p, 20, 27, [2, 1], { rx: 16, ry: 3 }); },
  // A tub of water (the forge's slack tub, the washhouse's tubs).
  tub() { const p = P.make(18, 14); p.ellipse(9, 8, 8, 5.5, ramp('wood', 3)); p.ellipse(9, 6, 7, 3.5, ramp('water', 2)); p.hline(5, 11, 5, ramp('water', 4)); p.hline(1, 17, 9, ramp('iron', 2)); p.outline(0.55); return sprite(p, 9, 13, [1, 1], { rx: 8, ry: 2 }); },
  // Reeds at the water's edge.
  reeds() { const p = P.make(16, 20), r = P.rng(3); for (let k = 0; k < 7; k++) { const x = 2 + Math.floor(r() * 12), h = 8 + Math.floor(r() * 8); p.vline(x, 20 - h, 19, ramp('meadow', 2 + (k % 2))); if (k % 3 === 0) { p.vline(x, 20 - h, 22 - h, ramp('earth', 1)); } } p.outline(0.35); return sprite(p, 8, 19, [0, 0], null); },
  // A stepping-stone / rock.
  rock(v = 0) { const p = P.make(16, 12); p.ellipse(8, 7, 6 + v, 4, (x, y, nx, ny) => ramp('stone', ny < -0.3 ? 4 : nx > 0.4 ? 1 : 3)); p.outline(0.5); return sprite(p, 8, 10, [1, 1], { rx: 6, ry: 2 }); },
  // A stump.
  stump() { const p = P.make(16, 14); p.rect(3, 6, 10, 6, (x) => ramp('bark', x < 6 ? 3 : x > 10 ? 1 : 2)); p.ellipse(8, 6, 5, 2.5, ramp('wood', 4)); p.ellipse(8, 6, 2.5, 1.2, ramp('wood', 3)); p.outline(0.5); return sprite(p, 8, 12, [1, 1], { rx: 6, ry: 2 }); },
  // The duck house on the pond.
  duckhouse() { const p = P.make(20, 22); p.rect(9, 12, 2, 10, ramp('oak', 2)); p.rect(3, 6, 14, 8, ramp('wood', 3)); p.poly([[1, 7], [10, 0], [19, 7]], ramp('tile', 3)); p.ellipse(10, 10, 2.5, 2.5, ramp('oak', 0)); p.outline(0.55); return sprite(p, 10, 21, [1, 1], null); },
  // A trough.
  trough() { const p = P.make(28, 12); p.rect(1, 2, 26, 7, ramp('wood', 3)); p.rect(3, 3, 22, 3, ramp('water', 2)); p.hline(1, 26, 2, ramp('wood', 5)); for (const x of [3, 23]) p.rect(x, 9, 2, 3, ramp('oak', 2)); p.outline(0.55); return sprite(p, 14, 11, [2, 1], null); },
  // The pinfold's round wall is built from wall tiles; the pinfold gate is the gate.
  // A flowerbed by a door.
  flowerbed() { const p = P.make(16, 12); p.rect(0, 5, 16, 6, ramp('earth', 2)); for (let k = 0; k < 7; k++) { const x = 1 + k * 2, c = [[214, 96, 140], [240, 200, 70], [240, 240, 240], [200, 80, 70]][k % 4].concat(255); p.set(x, 4 + (k % 2), c); p.set(x, 6 + (k % 2), ramp('leaf', 3)); } p.outline(0.4); return sprite(p, 8, 11, [0, 0], null); },
  // A scarecrow.
  scarecrow() { const p = P.make(20, 34); p.rect(9, 8, 2, 26, ramp('oak', 3)); p.rect(2, 12, 16, 2, ramp('oak', 3)); p.rect(5, 11, 10, 11, ramp('cloth', 2)); p.ellipse(10, 7, 4, 4, ramp('straw', 3)); p.rect(5, 1, 10, 3, ramp('wood', 2)); p.hline(3, 16, 4, ramp('wood', 1)); p.outline(0.55); return sprite(p, 10, 33, [1, 1], { rx: 6, ry: 2 }); },
};

// Animals: small sprites with two frames. Sheep, cow, duck, goose, hen.
function animal(kind, frame = 0, flip = false) {
  let p;
  if (kind === 'sheep') {
    p = P.make(20, 16);
    p.ellipse(9, 7, 8, 5.5, (x, y, nx, ny) => { const c = noise2(x / 1.5, y / 1.5, 3); return ramp('wool', Math.max(1, Math.min(4, Math.round(3 - ny * 1.2 - nx * 0.4 + (c - 0.5))))); });
    p.ellipse(16, 6, 3, 2.5, ramp('iron', 2)); p.set(17, 5, ramp('wool', 4)); p.set(14, 4, ramp('iron', 1));
    const lg = frame ? [[4, 1], [7, 0], [11, 1], [13, 0]] : [[4, 0], [7, 1], [11, 0], [13, 1]];
    for (const [x, o] of lg) p.rect(x, 12, 1, 3 - o, ramp('iron', 1));
  } else if (kind === 'cow') {
    p = P.make(28, 20);
    p.ellipse(12, 9, 11, 6, (x, y, nx, ny) => (noise2(x / 4, y / 4, 8) > 0.55 ? ramp('iron', 1) : ramp('lime', 4 - (ny > 0.3 ? 1 : 0))));
    p.ellipse(23, 8, 4, 3.5, ramp('lime', 4)); p.rect(25, 9, 3, 3, [214, 160, 150, 255]); p.set(21, 4, ramp('lime', 2)); p.set(25, 4, ramp('lime', 2)); p.set(23, 7, ramp('iron', 0));
    const lg = frame ? [[3, 1], [7, 0], [16, 1], [19, 0]] : [[3, 0], [7, 1], [16, 0], [19, 1]];
    for (const [x, o] of lg) p.rect(x, 14, 2, 5 - o, ramp('lime', 2));
  } else if (kind === 'duck' || kind === 'goose') {
    const goose = kind === 'goose'; p = P.make(14, 14);
    const body = goose ? ramp('wool', 4) : [140, 110, 70, 255];
    p.ellipse(6, 9, 5, 3.5, (x, y, nx, ny) => ny > 0.4 ? shade(body, -0.25) : body);
    p.rect(9, goose ? 2 : 4, 2, goose ? 6 : 4, goose ? ramp('wool', 4) : [40, 100, 60, 255]); p.ellipse(10, goose ? 2 : 4, 2, 1.6, goose ? ramp('wool', 4) : [40, 100, 60, 255]);
    p.set(12, goose ? 2 : 4, [236, 150, 40, 255]); p.set(13, goose ? 2 : 4, [236, 150, 40, 255]); p.set(10, goose ? 1 : 3, ramp('iron', 0));
    p.rect(5, 12, 1, 2 - frame, [236, 150, 40, 255]); p.rect(7, 12, 1, 1 + frame, [236, 150, 40, 255]);
  } else if (kind === 'hen') {
    p = P.make(12, 12); p.ellipse(5, 7, 4, 3.5, [176, 96, 52, 255]); p.ellipse(8, 4, 2, 2, [176, 96, 52, 255]); p.set(8, 2, [210, 40, 40, 255]); p.set(10, 4, [236, 170, 40, 255]); p.set(8, 4, ramp('iron', 0)); p.rect(4, 10, 1, 2 - frame, [236, 170, 40, 255]); p.rect(6, 10, 1, 1 + frame, [236, 170, 40, 255]);
  }
  p.outline(0.55);
  return flip ? p.flipped() : p;
}

const cache = new Map();
function make(kind, variant) {
  const key = kind + ':' + variant; if (cache.has(key)) return cache.get(key);
  const s = MAKERS[kind](variant); cache.set(key, s); return s;
}
root.Props = { make, animal, canopy, trunk, MAKERS };
})(typeof window !== 'undefined' ? window : globalThis);
