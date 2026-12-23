// Heedwell — the places you can stand: the village and every room behind a door, made ready to draw. Each map has a painted floor
// (one canvas), the things standing on it (sprites, sorted by their feet as they're drawn), what blocks a step, the doors, and the lights.
//
//   HeedMaps.build() → { village: map, manor: map, inn: map, … }
//   map: { id, name, W, H, outdoor, base (canvas), items [{ x, y, img, ox, oy, shadow, lit }], blocked, doors [{ tx, ty, to }], exit, spots {name: [tx, ty]},
//          lights [{ x, y, r, warm }] }
(function (root) {
'use strict';
const T = 16;

function village(V) {
  const base = root.Terrain.paint(V.grid, V.W, V.H, 3).canvas();
  const items = [], lights = [], doors = [];
  for (const o of V.objects) {
    const s = root.Props.make(o.kind, o.variant);
    items.push({ x: o.x, y: o.y, img: s.img, ox: s.ox, oy: s.oy, shadow: s.shadow, kind: o.kind, w: s.w, tx: Math.floor(o.x / T), ty: Math.floor(o.y / T) });
    if (o.kind === 'lantern') lights.push({ x: o.x, y: o.y - 18, r: 56, warm: 1 });
  }
  for (const b of V.buildings) {
    const s = root.Buildings.make(b.spec), bx = b.tx * T, by = (b.ty + b.d) * T;
    items.push({ x: bx, y: by - 1, img: s.img, ox: s.ox, oy: s.oy, lit: s.lit, building: b.id });
    if (b.door && !b.spec.derelict) { doors.push({ tx: b.door[0], ty: b.door[1], to: b.id }); lights.push({ x: b.door[0] * T + 8, y: by - 10, r: 40, warm: 0.7, night: true }); }
  }
  return { id: 'village', name: 'Heedwell', W: V.W, H: V.H, outdoor: true, base, items, blocked: V.blocked, doors, spots: V.places, lights, wheel: V.wheel, animals: V.animals, buildings: V.buildings };
}

// A room: the floor painted as outside is (boards, flags, straw), the walls drawn over it, furniture standing on it.
function room(R) {
  const P = root.Pix, W = R.W, H = R.H;
  const floor = R.grid.map(row => row.replace(/#/g, 'x').replace(/W/g, 'b'));
  const p = root.Terrain.paint(floor, W, H, 11);
  // the tops of walls, seen from above: a dark band with a lit lip
  for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) if (R.raw[ty][tx] === '#') {
    for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
      const below = ty + 1 < H && R.raw[ty + 1][tx] !== '#', edge = below && y >= T - 3;
      p.set(tx * T + x, ty * T + y, edge ? P.ramp('oak', y === T - 1 ? 1 : 2) : ((x + y * 3 + tx * 7) % 23 === 0 ? [46, 34, 30, 255] : [38, 28, 26, 255]));
    }
  }
  const c = p.canvas(), g = c.getContext('2d');
  // the back walls: every run of W along a row whose row above is not W
  for (let ty = 0; ty < H; ty++) {
    let tx = 0;
    while (tx < W) {
      if (R.raw[ty][tx] === 'W' && (ty === 0 || R.raw[ty - 1][tx] !== 'W')) {
        let n = 0; while (tx + n < W && R.raw[ty][tx + n] === 'W') n++;
        g.drawImage(root.Furniture.wall(n, R.wall).canvas(), tx * T, ty * T);
        tx += n;
      } else tx++;
    }
  }
  // the exit: a doormat
  if (R.exit) { const [ex, ey] = R.exit; g.fillStyle = '#6a4a2a'; g.fillRect(ex * T + 1, (ey - 1) * T + 9, 30, 7); g.fillStyle = '#86603a'; g.fillRect(ex * T + 3, (ey - 1) * T + 10, 26, 5); }
  const items = [], lights = [];
  for (const [kind, v, tx, wy] of R.decor) {
    const s = root.Furniture.make(kind, v);
    g.drawImage(s.img, tx * T, wy * T + 22 - s.h);
    if (s.glow) lights.push({ x: tx * T + 4, y: wy * T + 12, r: 46, warm: 1 });
    if (s.light) lights.push({ x: tx * T + 8, y: wy * T + 18, r: 40, warm: 0.2, day: true });
  }
  for (const [kind, v, tx, ty] of R.furniture) {
    const s = root.Furniture.make(kind, v);
    if (s.flat) { g.drawImage(s.img, tx * T, (ty + 1) * T - s.h); continue; }
    items.push({ x: tx * T, y: (ty + 1) * T - 1, img: s.img, ox: s.ox, oy: s.oy - 1, kind, w: s.w, tx, ty, foot: s.foot });
    if (kind === 'fireplace' || kind === 'forgehearth' || kind === 'oven') lights.push({ x: tx * T + 16, y: (ty + 1) * T - 8, r: 70, warm: 1, fire: true });
    if (kind === 'candlerack') lights.push({ x: tx * T + 16, y: ty * T, r: 50, warm: 1 });
  }
  return { id: R.id, name: R.name, W, H, outdoor: false, base: c, items, blocked: R.blocked, doors: [], exit: R.exit, spots: R.stations, lights, rooms: R.rooms, raw: R.raw, wall: R.wall };
}

function build() {
  const V = root.Village.build(), I = root.Interiors.build(), maps = { village: village(V) };
  markSlow(maps.village, V.grid);
  for (const [id, R] of Object.entries(I)) maps[id] = room(R);
  // which village door each room comes out at
  for (const b of V.buildings) if (maps[b.id] && b.door) maps[b.id].outside = b.door;
  return maps;
}

// ── Finding a way (A*, four directions) ──
function walkable(m, x, y) { return x >= 0 && y >= 0 && x < m.W && y < m.H && !m.blocked[y * m.W + x]; }
function path(m, sx, sy, gx, gy, limit = 12000) {
  if (!walkable(m, gx, gy)) { const n = nearestFree(m, gx, gy); if (!n) return null; [gx, gy] = n; }
  if (sx === gx && sy === gy) return [];
  const W = m.W, N = W * m.H, cost = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), heap = [];
  const push = (f, k) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = i * 2 + 1, r = l + 1; let m_ = i; if (l < heap.length && heap[l][0] < heap[m_][0]) m_ = l; if (r < heap.length && heap[r][0] < heap[m_][0]) m_ = r; if (m_ === i) break; [heap[m_], heap[i]] = [heap[i], heap[m_]]; i = m_; } } return top; };
  const sk = sy * W + sx, gk = gy * W + gx; cost[sk] = 0; push(0, sk);
  let n = 0;
  while (heap.length && n++ < limit) {
    const [, k] = pop(); if (k === gk) { const out = []; let q = k; while (q !== sk) { out.push([q % W, Math.floor(q / W)]); q = came[q]; } return out.reverse(); }
    const x = k % W, y = Math.floor(k / W), g = cost[k];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (!walkable(m, nx, ny)) continue;
      const nk = ny * W + nx, ng = g + 1 + (m.slow && m.slow[nk] ? 0.5 : 0);
      if (ng < cost[nk]) { cost[nk] = ng; came[nk] = k; push(ng + Math.abs(gx - nx) + Math.abs(gy - ny), nk); }
    }
  }
  return null;
}
function nearestFree(m, x, y, r = 4) {
  for (let d = 0; d <= r; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d && walkable(m, x + dx, y + dy)) return [x + dx, y + dy];
  return null;
}
// Lanes and the green are quicker to walk than grass: people keep to paths.
function markSlow(m, grid) {
  m.slow = new Uint8Array(m.W * m.H);
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if ('dcBb'.indexOf(grid[y][x]) < 0) m.slow[y * m.W + x] = 1;
}
root.HeedMaps = { build, path, walkable, nearestFree, markSlow, T };
})(window);
