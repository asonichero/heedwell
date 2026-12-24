// Heedwell — discipline in the world. When a spanking is decided, the two of them go to the nearest place it can happen (a chair or a stool
// for across a lap, a table to bend over, a chair to put hands on, or just room to stand), and it plays out there, in the village's own
// pixels, as an animation driven by the correction engine (js/engine/correction.js: the pain model, the kicking, defiance, their words and
// their word). Anyone else in the room sees it. If it's yours, the close view opens (js/game/close.js) with the controls; if it's the
// Watcher's or a delegate's, you can walk up and look closer. Corner time, lines and being held after are played out in the world too.
//
//   G.discipline.perform({ by: 'you' | id, who, position ('lap' | 'case' | 'chair' | 'head'), implement, clothes ('over' | 'lowered' | 'bare'), inc })
//     → Promise<{ peak, tooHarsh, word, heldBack, smacks, result }>
//   G.discipline.corner(id, minutes, hands) · G.discipline.lines(id, minutes) · G.discipline.held(by, id) → Promise (once it's begun / over)
//   G.discipline.tick(dt) (every frame, paused or not) · G.discipline.drawables(mapId) → [{ y, draw(ctx) }] · G.discipline.near(x, y, map)
(function (root) {
'use strict';
const T = 16, H = root.HeedSim;
const CAST = () => root.HeedCast.CAST;
const LAP_SEATS = ['chair', 'stool', 'bench', 'crate', 'stump', 'barrel'], LAP_BIG = ['settle', 'bed', 'ringbench'];
const TABLES = ['table', 'smalltable', 'desk', 'workbench'], CHAIRS = ['chair', 'stool', 'bench'];
const FACE = { calm: 'calm', wince: 'wince', gritted: 'grit', crying: 'cry', teary: 'teary', shy: 'smile', pout: 'sulk', defiant: 'defiant' };
const ENGINE_IMPL = { hand: 'hand', hairbrush: 'hairbrush', spoon: 'spoon', paddle: 'paddle', belt: 'belt' };

function createDiscipline(G) {
  const live = [];      // scenes in the world: { kind, map, wx, wy, flip, refX, gl, wl, gkey, wkey, st, c, … }
  const speech = [];    // words said aloud, over heads: { map, x, y, text, until }
  const lookOf = id => id === 'you' ? G.player.look : root.HeedWorld2.lookFor(id);
  const keyOf = id => id === 'you' ? 'you' + G.s.you.looks : id;
  const name = id => CAST()[id].short;
  const actorOf = id => id === 'you' ? G.player : G.world.ensure(id);
  const tileOf = a => [Math.floor(a.x / T), Math.floor(a.y / T)];
  const walk = (m, x, y) => root.HeedMaps.walkable(m, x, y);
  const rect = it => ({ l: it.x - it.ox, t: it.y - it.oy, w: it.img.width, foot: it.y });

  // ── Where: the nearest place this can happen, and which way round ──
  function findSpot(map, position, near) {
    const m = G.maps[map], [nx, ny] = near, out = [];
    const ok = (x, y) => walk(m, x, y);
    for (const it of m.items) {
      if (!it.kind || it.hidden) continue;
      const r = rect(it), lt = Math.floor(r.l / T), rt = Math.floor((r.l + r.w - 1) / T), ty = Math.floor(it.y / T);
      if (position === 'lap' && (LAP_SEATS.includes(it.kind) || LAP_BIG.includes(it.kind))) {
        const big = LAP_BIG.includes(it.kind), cx = big ? r.l + Math.min(r.w / 2, 12) : r.l + r.w / 2, ct = Math.floor(cx / T);
        for (const flip of [false, true]) {
          const side = flip ? ct - 1 : ct + 1, who = ok(side, ty) ? [side, ty] : ok(side, ty + 1) ? [side, ty + 1] : null;
          const giver = ok(ct, ty + 1) ? [ct, ty + 1] : who;
          if (who) out.push({ it, flip, wx: cx, wy: it.y + 1, ref: 'seat', big, prop: big ? null : it.kind === 'chair' ? 'chair' : 'stool', who, giver });
        }
      } else if (position === 'case' && TABLES.includes(it.kind)) {
        for (const flip of [false, true]) {
          const w1 = flip ? [rt + 1, ty] : [lt - 1, ty], g1 = flip ? [rt + 2, ty] : [lt - 2, ty];
          if (ok(...w1) && (ok(...g1) || ok(g1[0], ty + 1))) out.push({ it, flip, wx: flip ? r.l + r.w : r.l, wy: it.y + 1, ref: 'table', prop: 'table', who: w1, giver: ok(...g1) ? g1 : [g1[0], ty + 1] });
        }
      } else if (position === 'chair' && CHAIRS.includes(it.kind)) {
        const cx = r.l + Math.min(r.w, 16) / 2, ct = Math.floor(cx / T);
        for (const flip of [false, true]) {
          const w1 = flip ? [ct + 1, ty] : [ct - 1, ty], g1 = flip ? [ct + 2, ty] : [ct - 2, ty];
          if (ok(...w1) && (ok(...g1) || ok(g1[0], ty + 1))) out.push({ it, flip, wx: cx, wy: it.y + 1, ref: 'chair', prop: 'chair2', who: w1, giver: ok(...g1) ? g1 : [g1[0], ty + 1] });
        }
      }
    }
    if (!out.length) {
      // room to stand: here, with space beside
      for (let d = 0; d < 6 && !out.length; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
        const x = nx + dx, y = ny + dy; if (!ok(x, y)) continue;
        for (const flip of [false, true]) { const g1 = flip ? [x + 1, y] : [x - 1, y]; if (ok(...g1)) { out.push({ it: null, flip, wx: x * T + 8, wy: y * T + 14, ref: 'who', prop: null, who: [x, y], giver: g1, stand: true }); break; } }
        if (out.length) break;
      }
    }
    out.sort((a, b) => Math.hypot(a.who[0] - nx, a.who[1] - ny) - Math.hypot(b.who[0] - nx, b.who[1] - ny));
    return out[0] || null;
  }
  // which position a fixture-less room falls back to
  function settle(map, position, near) {
    let s = findSpot(map, position, near); if (s && !s.stand) return { position, spot: s };
    for (const p of ['lap', 'chair', 'case']) { if (p === position) continue; const t = findSpot(map, p, near); if (t && !t.stand) return { position: p, spot: t, moved: true }; }
    return { position: 'head', spot: s || findSpot(map, 'head', near), moved: position !== 'head' };
  }

  // ── Moving them, partway through: somewhere else near, for another position (the close view's Where buttons) ──
  const KIND_OF = { otk: 'lap', table: 'case', arm: 'chair', worktop: 'head' };
  function spotsNear(sc) {
    const out = { head: true }, near = sc.spot.who;
    for (const k of ['lap', 'case', 'chair']) {
      if (k === sc.kind) { out[k] = true; continue; }
      const s = findSpot(sc.map, k, near); out[k] = !!(s && !s.stand && Math.hypot(s.who[0] - near[0], s.who[1] - near[1]) <= 8);
    }
    return out;
  }
  function relocate(sc, kind) {
    if (kind === sc.kind) return;
    const s = kind === 'head' ? null : findSpot(sc.map, kind, sc.spot.who);
    if (sc.item) sc.item.hidden = false;
    if (s && !s.stand) {
      Object.assign(sc, { kind, wx: s.wx, wy: s.wy, flip: s.flip, ref: s.ref, spot: s, item: s.it, big: s.big });
      if (sc.item && !sc.big) sc.item.hidden = true;
    } else {
      const w = sc.spot.who;
      Object.assign(sc, { kind: 'head', wx: w[0] * T + 8, wy: w[1] * T + 14, ref: 'who', item: null, big: false, spot: { who: w, giver: sc.spot.giver, prop: null } });
    }
    sc.frame = null;
  }

  // ── Walking there ──
  function walkTo(who, map, tile) {
    return new Promise(res => {
      if (who === 'you') {
        const P = G.player, [tx, ty] = tileOf(P), p = root.HeedMaps.path(G.maps[map], tx, ty, tile[0], tile[1]) || [];
        P.script = { path: p.slice(), done: res, t: 0 };
        if (!p.length) { P.script = null; res(); }
      } else {
        const a = G.world.ensure(who);
        if (a.map !== map) { const f = root.HeedMaps.nearestFree(G.maps[map], tile[0], tile[1], 4) || tile; a.map = map; a.x = f[0] * T + 8; a.y = f[1] * T + 11; }
        a.pinned = true; a.want = { map, tx: tile[0], ty: tile[1], doing: 'scene' }; a.path = []; a.replanAt = 0; a.arrive = res; a.arriveBy = G.clock + 9;
      }
    });
  }
  function stepPlayer(dt) {
    const P = G.player, S = P.script; if (!S) return;
    S.t += dt;
    if (!S.path.length || S.t > 10) { P.moving = false; const d = S.done; P.script = null; if (S.path.length) { const [x, y] = S.path.at(-1); P.x = x * T + 8; P.y = y * T + 11; } d(); return; }
    const [x, y] = S.path[0], cx = x * T + 8, cy = y * T + 11, dx = cx - P.x, dy = cy - P.y, d = Math.hypot(dx, dy), v = 4.2 * T * dt;
    P.moving = true; P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); P.step += dt * 8;
    if (d <= v) { P.x = cx; P.y = cy; S.path.shift(); } else { P.x += dx / d * v; P.y += dy / d * v; }
  }

  // ── The pose state from the engine, each frame ──
  function sync(sc, dt) {
    const c = sc.c, st = sc.st, sw = c.swing, TM = root.Correction.TIMES;
    let arm = 0.3;
    if (sw) arm = sw.phase === 'lift' || sw.phase === 'rise' ? Math.min(1, sw.t / TM.lift) : sw.phase === 'hold' ? 1 : sw.phase === 'strike' ? 1 - sw.t / TM.strike : sw.phase === 'contact' ? 0 : Math.min(0.3, sw.t / TM.back * 0.3);
    else if (c.st.soothe || c.st.cream || c.st.ending) arm = 0.02 + 0.03 * Math.sin(G.clock * 4);
    st.arm = arm;
    const sq = Math.min(1, c.squirm() * 1.4 + (sc.flick > 0 ? 0.5 : 0));
    sc.flick = Math.max(0, (sc.flick || 0) - dt);
    st.squirm = sq; st.kick = (st.kick || 0) + dt * (5 + 9 * sq);
    st.lift = Math.max(0, (st.lift || 0) - dt * 2.6);
    st.face = FACE[c.face()] || 'calm';
    const mk = c.marks; st.red = Math.min(1, Math.max(mk.cheekL || 0, mk.cheekR || 0) * 1.6);
    const cl = c.clothes, kind = sc.wl.kind || (sc.wl.sex === 'm' ? 'trousers' : 'dress');
    st.clothes = { up: cl.bottoms === 'down' && kind !== 'trousers', down: cl.bottoms === 'down' && kind === 'trousers', bare: cl.under === 'down' };
    st.hold = c.st.implement; st.cover = c.covering; st.t = G.clock;
    if (sc.by !== 'you') st.giverFace = 'calm';
  }

  // ── A spanking ──
  async function perform(o) {
    const S = G.s, who = o.who, by = o.by || 'you', a = actorOf(who), g = actorOf(by);
    const map = by === 'you' ? G.player.map : g.map;
    const near = tileOf(by === 'you' ? G.player : a);
    const pick = settle(map, o.position || 'lap', near);
    const position = pick.position, spot = pick.spot;
    if (pick.moved && by === 'you') G.ui.toast(position === 'head' ? 'Nowhere to sit or lean here: hands on head, then.' : 'The nearest place for it here: ' + ({ lap: 'across your lap', case: 'over the table', chair: 'hands on the chair' })[position] + '.', 'info');
    const sc = { kind: position, map, wx: spot.wx, wy: spot.wy, flip: spot.flip, ref: spot.ref, spot, by, who, gl: lookOf(by), wl: lookOf(who), gkey: keyOf(by), wkey: keyOf(who), st: {}, walking: true, item: spot.it, big: spot.big };
    live.push(sc);
    // both go there
    await Promise.all([walkTo(by, map, spot.giver), walkTo(who, map, spot.who)]);
    // in place: the furniture it uses is drawn with them; the two of them become the scene
    if (sc.item && !sc.big) sc.item.hidden = true;
    sc.walking = false; a.hidden = true; g.hidden = true; g.moving = false; a.moving = false;
    const C = CAST(), r = S.residents[who];
    const profile = root.Terms.profile(S, who, C), rel = root.Terms.rel(S, who, by);
    const clothes = o.clothes === 'bare' && r.charter.bare ? { top: 'down', bottoms: 'down', under: 'down' } : o.clothes === 'lowered' || o.clothes === 'bare' ? { top: 'down', bottoms: 'down', under: 'up' } : { top: 'down', bottoms: 'up', under: 'up' };
    const c = root.Correction.create({ profile, rel, position: root.Terms.POS[position], clothes, rng: root.Rng.create((Math.random() * 1e9) | 0), voice: root.HeedVoice.make(who, C[who], r.charter, { by: by !== 'you' ? by : null }), coverWaits: by === 'you' });
    sc.c = c;
    const want = H.deserved(S, o.inc || { who, type: 'curfew-inn' });
    sc.want = want;
    sc.target = want.answer === 'spanking' ? (H.BAND_CUTS[Math.max(0, want.band - 1)] + H.BAND_CUTS[want.band]) / 2 : 0.4;
    sc.maxHits = 60;
    if (o.implement && o.implement !== 'hand') sc.pendingImpl = ENGINE_IMPL[o.implement];
    sc.out = { peak: 0, tooHarsh: false, word: false, heldBack: false, smacks: 0 };
    c.on((type, d) => {
      if (type === 'say' && d.text) say(sc, d.who, d.text);
      if (type === 'hit') { sc.flick = 0.4; sc.st.lift = 1; sc.out.smacks = d.hits; if (root.Sound && G.settings.sound && G.player.map === sc.map) root.Sound.impact(d.implement, { strength: d.strength, cushion: d.cushion }); }
      if (type === 'end') sc.result = d;
      if (type === 'moved' && KIND_OF[d.position]) relocate(sc, KIND_OF[d.position]);
    });
    sync(sc, 0);
    // yours: the close view, with your hands on it. Theirs: it runs, and you may look closer.
    const done = new Promise(res => { sc.finish = res; });
    if (by === 'you') G.close.open(sc, { controls: true });
    const res = await done;
    // up they get
    end(sc);
    return res;
  }
  function say(sc, who, text) {
    const x = sc.wx + (who === 'you' ? -10 : 10) * (sc.flip ? -1 : 1), y = sc.wy - 40;
    speech.push({ map: sc.map, x, y, text, until: G.clock + 2.6, sc, who });
    if (sc.onSay) sc.onSay(who, text);
  }
  function end(sc) {
    const i = live.indexOf(sc); if (i >= 0) live.splice(i, 1);
    if (sc.item) sc.item.hidden = false;
    const a = actorOf(sc.who), g = actorOf(sc.by);
    for (const [p, t] of [[a, sc.spot.who], [g, sc.spot.giver]]) { p.hidden = false; p.x = t[0] * T + 8; p.y = t[1] * T + 11; }
    a.dir = sc.flip ? 'right' : 'left'; g.dir = sc.flip ? 'left' : 'right';
    if (sc.who !== 'you') { a.pinned = false; a.want = null; }
    if (sc.by !== 'you') { g.pinned = false; g.want = null; }
    for (let k = speech.length - 1; k >= 0; k--) if (speech[k].sc === sc) speech.splice(k, 1);
  }
  // the engine's frame, the strain they're under, and (for someone else's) the hand that runs it
  function run(sc, dt) {
    const c = sc.c; if (!c) return;
    if (sc.pendingImpl && c.warmFor(sc.pendingImpl) && !c.swing) { if (c.implement(sc.pendingImpl)) sc.pendingImpl = null; }
    c.update(dt);
    sync(sc, dt);
    const o = sc.out, d = c.distress();
    o.peak = Math.max(o.peak, d);
    if (!sc.strained && c.st.phase === 'turn') {
      const u = H.underStrain(G.s, sc.who, d, d >= c.harshAt);
      if (u === 'call') { sc.strained = true; o.word = true; c.callWord(); }
      else if (u === 'hold') { sc.strained = true; o.heldBack = true; if (sc.onHold) sc.onHold(); }
    }
    if (sc.by !== 'you' && c.st.phase === 'turn') ai(sc, dt);
    if (sc.result && !sc.resolved) {
      sc.resolved = true; const r = sc.result;
      o.peak = Math.max(o.peak, r.peak); o.tooHarsh = r.peak >= c.harshAt || r.outcome === 'word' && r.peak >= c.harshAt * 0.98; o.word = o.word || r.outcome === 'word'; o.smacks = r.hits; o.result = r;
      setTimeout(() => sc.finish(o), 700);
    }
  }
  function ai(sc, dt) {
    const c = sc.c;
    if (c.covering) { sc.coverT = (sc.coverT || 0) + dt; if (sc.coverT > 0.9) { sc.coverT = 0; c.takeHand(); } return; }
    if (sc.aiEnding) return;
    if (!sc.aiSet) { sc.aiSet = true; c.set({ pace: 1.2, strength: 1.15 }); }
    if (!c.st.running && !c.st.act) c.run(true);
    if (c.distress() >= sc.target || c.hits >= sc.maxHits) { sc.aiEnding = true; c.end(); }
  }

  // ── After: corner time, lines, held ──
  function cornerTile(m, from) {
    const [fx, fy] = from; let best = null, bd = 1e9;
    const wallAt = (x, y) => m.raw ? (y < 0 || x < 0 || !m.raw[y] || '#W'.includes(m.raw[y][x])) : !walk(m, x, y);
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) {
      if (!walk(m, x, y) || !wallAt(x, y - 1)) continue;
      if (m.exit && Math.abs(x - m.exit[0]) <= 1 && Math.abs(y - m.exit[1]) <= 2) continue;
      if (live.some(s => s.map === m.id && Math.abs(s.who[0] - x) < 2)) continue;
      const corner = !walk(m, x - 1, y) || !walk(m, x + 1, y);
      const d = Math.hypot(x - fx, y - fy) - (corner ? 3 : 0);
      if (d < bd && d < 18) { bd = d; best = [x, y]; }
    }
    return best;
  }
  async function corner(id, minutes, hands) {
    const a = G.world.ensure(id), m = G.maps[a.map], t = cornerTile(m, tileOf(a)); if (!t) return;
    await walkTo(id, a.map, t);
    a.pose = { kind: 'corner', st: { hands: hands || 'side' }, until: H.now(G.s) + (minutes || 20), red: a.lastRed || 0 };
    a.dir = 'up';
  }
  async function lines(id, minutes) {
    const a = G.world.ensure(id), m = G.maps[a.map], [ax, ay] = tileOf(a);
    let best = null, bd = 1e9;
    for (const it of m.items) { if (!TABLES.includes(it.kind) || it.hidden) continue; const r = rect(it), tx = Math.floor((r.l + 4) / T), ty = Math.floor(it.y / T) + 1; if (!walk(m, tx, ty)) continue; const d = Math.hypot(tx - ax, ty - ay); if (d < bd) { bd = d; best = [tx, ty]; } }
    if (!best) return;
    await walkTo(id, a.map, best);
    a.pose = { kind: 'lines', st: {}, until: H.now(G.s) + (minutes || 40) };
  }
  // held, after: the two of them, for a few breaths
  async function held(by, id) {
    const a = G.world.ensure(id), g = actorOf(by), map = a.map;
    const [gx, gy] = tileOf(g), m = G.maps[map];
    let wt = walk(m, gx + 1, gy) ? [gx + 1, gy] : walk(m, gx - 1, gy) ? [gx - 1, gy] : [gx, gy + 1];
    await walkTo(id, map, wt);
    const flip = wt[0] < gx;
    const sc = { kind: 'held', map, wx: (gx + wt[0]) * T / 2 + 8, wy: gy * T + 14, flip, ref: 'ax', by, who: id, gl: lookOf(by), wl: lookOf(id), gkey: keyOf(by), wkey: keyOf(id), st: { face: 'sleep', t: 0 }, spot: { who: wt, giver: [gx, gy] } };
    live.push(sc); a.hidden = true; g.hidden = true; a.pose = null;
    await new Promise(r => setTimeout(r, 2600));
    end(sc);
  }

  // ── Each frame ──
  function tick(dt) {
    stepPlayer(dt);
    for (const a of Object.values(G.world.actors)) {
      if (a.pinned && a.want && !a.pose) {
        G.world.stepActor(a, dt);
        if (a.arrive && (a.map === a.want.map && Math.floor(a.x / T) === a.want.tx && Math.floor(a.y / T) === a.want.ty || G.clock > a.arriveBy)) {
          if (G.clock > a.arriveBy) { a.map = a.want.map; a.x = a.want.tx * T + 8; a.y = a.want.ty * T + 11; }
          const f = a.arrive; a.arrive = null; a.moving = false; f();
        }
      }
      if (a.pose) {
        a.pose.st.t = G.clock;
        if (a.pose.kind === 'corner') a.pose.st.fidget = Math.sin(G.clock * 0.7 + a.x) > 0.93;
        if (a.pose.kind === 'lines') a.pose.st.write = G.clock * 7;
        if (a.pose.until && H.now(G.s) >= a.pose.until) { a.pose = a.pose.kind === 'corner' ? { kind: 'rub', st: { face: 'sulk' }, end: G.clock + 3 } : null; if (!a.pose) { a.pinned = false; a.want = null; } }
        else if (a.pose && a.pose.end && G.clock >= a.pose.end) { a.pose = null; a.pinned = false; a.want = null; }
      }
    }
    for (const sc of live) { if (sc.c && !sc.walking) run(sc, dt); else if (sc.kind === 'held') sc.st.t = G.clock; }
    // anyone else in the room turns to look
    for (const sc of live) if (!sc.walking && sc.c) for (const a of Object.values(G.world.actors)) {
      if (a.map !== sc.map || a.hidden || a.moving || a.pose || a.id === sc.who || a.id === sc.by) continue;
      const dx = sc.wx - a.x, dy = sc.wy - a.y; if (Math.hypot(dx, dy) > 9 * T) continue;
      a.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); a.watching = G.clock + 1;
    }
    for (let k = speech.length - 1; k >= 0; k--) if (speech[k].until < G.clock) speech.splice(k, 1);
  }
  // ── Drawing them, in among everything else ──
  function canvasOf(sc) {
    return root.Poses.scene(sc.kind, { giver: sc.gl, who: sc.wl, st: sc.st, s: 1, build: 'scene', prop: sc.spot && sc.spot.prop || null, gkey: sc.gkey, wkey: sc.wkey });
  }
  function drawScene(ctx, sc) {
    const r = canvasOf(sc), refX = sc.ref === 'table' ? r.props.x0 : sc.ref === 'chair' ? (r.props.x0 + r.props.x1) / 2 - 1 : r.ax;
    const lift = sc.big ? 6 : 0;
    ctx.save(); ctx.translate(Math.round(sc.wx), 0);
    if (sc.flip) ctx.scale(-1, 1);
    ctx.fillStyle = 'rgba(20,28,20,0.25)'; ctx.beginPath(); ctx.ellipse(0, Math.round(sc.wy - 1), 12, 2.5, 0, 0, 7); ctx.fill();
    ctx.drawImage(r.canvas, Math.round(-refX), Math.round(sc.wy - r.ay - lift));
    ctx.restore();
  }
  function drawPose(ctx, a) {
    const p = a.pose, r = root.Poses.scene(p.kind, { who: lookOf(a.id), st: p.st, s: 1, build: 'scene', gkey: '-', wkey: a.id });
    ctx.fillStyle = 'rgba(20,28,20,0.25)'; ctx.beginPath(); ctx.ellipse(Math.round(a.x), Math.round(a.y + 1), 5, 2, 0, 0, 7); ctx.fill();
    ctx.drawImage(r.canvas, Math.round(a.x - r.ax), Math.round(a.y + 2 - r.ay));
  }
  function drawables(mapId) {
    const out = [];
    for (const sc of live) if (sc.map === mapId && !sc.walking) out.push({ y: sc.wy + 2, draw: ctx => drawScene(ctx, sc) });
    return out;
  }
  function speechHere(mapId) { return speech.filter(s => s.map === mapId); }
  // a scene near here, to look closer at
  function near(x, y, map) { return live.find(sc => sc.map === map && !sc.walking && sc.c && sc.by !== 'you' && Math.hypot(sc.wx - x, sc.wy - y) < 3 * T) || null; }
  // someone else's, begun in the world: the Watcher on the night round, a delegate at work
  async function enact(by, who, inc, position) {
    const a = G.world.ensure(who), g = G.world.ensure(by);
    if (g.map !== a.map) { const t = tileOf(a), f = root.HeedMaps.nearestFree(G.maps[a.map], t[0] + 1, t[1], 4) || t; g.map = a.map; g.x = f[0] * T + 8; g.y = f[1] * T + 11; }
    if (G.player.map === a.map) G.ui.toast(name(by) + ' is taking ' + name(who) + ' in hand.', 'incident');
    return perform({ by, who, position: position || 'lap', implement: 'hand', clothes: 'over', inc });
  }
  return { spotsNear, perform, corner, lines, held, tick, drawables, drawPose, speechHere, near, enact, findSpot, live, busy: () => live.length > 0 };
}
root.HeedDiscipline = { createDiscipline };
})(window);
