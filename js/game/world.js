// Heedwell — the living village: the clock, the residents walking their routines (HeedSim.whereIs says where each should be; they walk
// there, through doors, and work at their stations inside), the animals, and what the player can come across (evidence, a breach in the act).
(function (root) {
'use strict';
const T = 16, SPEED = 3.0 * T, MIN_PER_SEC = 2;
const H = root.HeedSim, C = root.HeedCast.CAST;
const hashf = (...a) => { let h = 2166136261; for (const c of a.join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 100000) / 100000; };
const tileOf = a => [Math.floor(a.x / T), Math.floor(a.y / T)];
const centre = (tx, ty) => ({ x: tx * T + 8, y: ty * T + 11 });

function lookFor(id) { const c = C[id]; return Object.assign({ sex: c.sex }, c.look); }

function createWorld(G) {
  const maps = G.maps;
  const actors = {};
  function ensure(id) {
    if (actors[id]) return actors[id];
    const a = actors[id] = { id, map: 'village', x: 0, y: 0, dir: 'down', step: 0, path: [], goal: null, want: null, sheet: root.Figure.sheet(lookFor(id)), doing: 'home', placed: false };
    place(a);
    return a;
  }
  // Where an answer from whereIs puts them: a map and a tile. Several at one place spread out a little.
  function resolve(id, w) {
    if (!w) return null;
    let map = w.at && maps[w.at] ? w.at : 'village';
    const m = maps[map];
    let t = m.spots[w.spot];
    if (!t) {
      if (map === 'village') t = m.spots[w.spot] || m.spots.green;
      else { const st = Object.values(m.spots); t = st[Math.floor(hashf(id, w.spot) * st.length)] || [Math.floor(m.W / 2), Math.floor(m.H / 2)]; }
    }
    let [tx, ty] = t;
    const spread = map === 'village' && ['green', 'bench', 'pond', 'well', 'meadow', 'orchard', 'clearing', 'street', 'innYard'].includes(w.spot);
    if (spread) { tx += Math.round((hashf(id, 'sx') - 0.5) * 5); ty += Math.round((hashf(id, 'sy') - 0.5) * 3); }
    else if (map !== 'village' && w.doing !== 'work' && w.doing !== 'sleep') { tx += Math.round((hashf(id, 'ix') - 0.5) * 2); }
    const f = root.HeedMaps.nearestFree(m, tx, ty, 5) || t;
    return { map, tx: f[0], ty: f[1], doing: w.doing };
  }
  // Put them straight there (a new day, a load): no walking.
  function place(a) {
    const g = resolve(a.id, H.whereIs(G.s, a.id)); if (!g) return;
    a.map = g.map; const c = centre(g.tx, g.ty); a.x = c.x; a.y = c.y; a.path = []; a.goal = g; a.want = g; a.doing = g.doing; a.dir = 'down'; a.placed = true;
  }
  function placeAll() { for (const id of Object.keys(G.s.residents)) { ensure(id); const a = actors[id]; a.pinned = false; a.pose = null; a.hidden = false; place(a); } for (const id of Object.keys(actors)) if (!G.s.residents[id]) delete actors[id]; }

  // The next leg toward where they want to be: within one map, a path; across maps, to the door first.
  function plan(a) {
    const g = a.want; if (!g) return;
    const m = maps[a.map], [tx, ty] = tileOf(a);
    let to;
    if (a.map === g.map) to = [g.tx, g.ty];
    else if (a.map !== 'village') to = m.exit;
    else { const b = maps[g.map]; to = b.outside; if (!to) { a.map = g.map; const c = centre(g.tx, g.ty); a.x = c.x; a.y = c.y; return; } }
    const p = root.HeedMaps.path(m, tx, ty, to[0], to[1]);
    a.path = p || []; a.leg = to;
    if (!p) { // nowhere to walk: go there directly (a blocked spot, an odd map)
      if (a.map === g.map) { const c = centre(g.tx, g.ty); a.x = c.x; a.y = c.y; } else cross(a);
    }
  }
  function cross(a) {
    const g = a.want;
    if (a.map !== 'village') { const out = maps[a.map].outside || maps.village.spots.green; a.map = 'village'; const c = centre(out[0], out[1]); a.x = c.x; a.y = c.y; a.dir = 'down'; }
    else if (g && g.map !== 'village') { const m = maps[g.map]; a.map = g.map; const c = centre(m.exit[0], m.exit[1] - 1); a.x = c.x; a.y = c.y; a.dir = 'up'; }
    a.path = [];
  }
  function stepActor(a, dt) {
    if (!a.path.length) {
      const g = a.want; if (!g) return;
      const [tx, ty] = tileOf(a);
      if (a.map === g.map && tx === g.tx && ty === g.ty) { a.moving = false; if (g.doing === 'work') a.dir = workFacing(a); return; }
      if (a.leg && tx === a.leg[0] && ty === a.leg[1] && a.map !== g.map) { cross(a); a.leg = null; return; }
      if (a.replanAt && G.clock < a.replanAt) return;
      a.replanAt = G.clock + 0.7;
      plan(a); return;
    }
    const [nx, ny] = a.path[0], c = centre(nx, ny), dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), v = SPEED * dt * (a.doing === 'incident' ? 1.3 : 1);
    a.moving = true;
    if (Math.abs(dx) > Math.abs(dy)) a.dir = dx > 0 ? 'right' : 'left'; else if (d > 0.1) a.dir = dy > 0 ? 'down' : 'up';
    if (d <= v) { a.x = c.x; a.y = c.y; a.path.shift(); } else { a.x += dx / d * v; a.y += dy / d * v; }
    a.step += dt * 7;
  }
  // At work they face what they work at: up at a counter or anvil (most stations are just below the thing).
  function workFacing(a) { return 'up'; }

  let lastMin = -1;
  function update(dt) {
    // re-ask where everyone should be once a game minute
    if (G.s.min !== lastMin) {
      lastMin = G.s.min;
      for (const id of Object.keys(G.s.residents)) {
        const a0 = ensure(id); if (a0.pinned || a0.pose) continue;
        const a = a0, w = H.whereIs(G.s, id), g = resolve(id, w);
        if (!g) continue;
        a.doing = g.doing; a.inc = w.inc || null;
        if (!a.want || g.map !== a.want.map || g.tx !== a.want.tx || g.ty !== a.want.ty) { a.want = g; a.path = []; a.replanAt = 0; }
      }
      for (const id of Object.keys(actors)) if (!G.s.residents[id]) delete actors[id];
    }
    for (const a of Object.values(actors)) if (!a.pinned && !a.pose) stepActor(a, dt);
    animals.forEach(an => an.update(dt));
  }

  // ── Animals: wander about their home, ducks on the water ──
  const animals = (maps.village.animals || []).map((d, i) => {
    const an = { kind: d.kind, x: d.home[0] * T + 8, y: d.home[1] * T + 8, tx: 0, ty: 0, wait: hashf(i, 'w') * 3, flip: false, frame: 0, t: 0 };
    an.update = dt => {
      an.t += dt;
      if (an.wait > 0) { an.wait -= dt; return; }
      if (!an.goal) { const r = d.range * T; an.goal = { x: d.home[0] * T + 8 + (Math.random() - 0.5) * 2 * r, y: d.home[1] * T + 8 + (Math.random() - 0.5) * 2 * r }; }
      const dx = an.goal.x - an.x, dy = an.goal.y - an.y, dd = Math.hypot(dx, dy), v = (d.kind === 'cow' ? 7 : 11) * dt;
      if (dx) an.flip = dx < 0;
      if (dd < v) { an.goal = null; an.wait = 1.5 + Math.random() * 5; an.frame = 0; return; }
      const nx = an.x + dx / dd * v, ny = an.y + dy / dd * v, m = maps.village, k = Math.floor(ny / T) * m.W + Math.floor(nx / T);
      if (!d.water && m.blocked[k]) { an.goal = null; an.wait = 1; return; }
      an.x = nx; an.y = ny; an.frame = Math.floor(an.t * 4) % 2;
    };
    return an;
  });

  // ── The clock: two game minutes a second while you walk; it stands still while you talk ──
  function tick(dt) {
    G.carry = (G.carry || 0) + dt * MIN_PER_SEC;
    const whole = Math.floor(G.carry); if (!whole) return [];
    G.carry -= whole;
    const events = H.advance(G.s, whole);
    return events;
  }
  return { actors, animals, update, placeAll, place, ensure, tick, resolve, lookFor, stepActor };
}
root.HeedWorld2 = { createWorld, lookFor, T, MIN_PER_SEC };
})(window);
