// Heedwell: the game. The village and the rooms behind its doors (js/ui/maps.js, in LPC tiles), you walking it, the residents going about their day on their routines (js/schedule.js)
// with the clock at two game minutes a real second while you're out and about, and still while you talk or decide; what happens (js/world.js)
// found out in the act, from what's left behind, by being told, or owned up to; talking to a resident (subbi's conversation box,
// js/ui/dialogue.js): asking about it, judging it, a consequence there and then or held for the evening; a spanking on subbi's screen
// (js/ui/spank.js, with js/correction.js), and aftercare. Saved on the device as you go (js/save.js).
//
// Controls: arrows or WASD to walk, or tap where to go; tap a resident near you (or E / Space) to talk. Matters: what you know of and haven't
// dealt with, and letters. Sleep: to bed, and up at six (the evening ends at your bedtime).
(function (root) {
'use strict';
const { Cast, Calendar: Cal, World, Save, Charter, Discipline: D, Incidents: Inc, Schedule: Sched, Village, Profile, Voice, Rng, Sub,
  Pix, Avatar, Dialogue, Spank, Tiles, Maps, LPC } = root;
const $ = q => document.querySelector(q);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(text, cls, fn) { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = e => { e.stopPropagation(); fn(); }; return b; }
const uiRng = Rng.create((Date.now() ^ 0x5eed) >>> 0);
const YOU_LOOKS = {
  a: { skin: '#e8b48a', hair: '#3a2a20', hairStyle: 'short', eyes: '#4a5a6a', top: '#4a3a5a', bottoms: '#2a2a34', shoes: '#3a2a22', topStyle: 'long', bottomsStyle: 'trousers' },
  b: { skin: '#c89070', hair: '#6a3020', hairStyle: 'bob', eyes: '#3a5a3a', top: '#5a2a3a', bottoms: '#2a2a34', shoes: '#3a2a22', topStyle: 'long', bottomsStyle: 'trousers' },
  c: { skin: '#8a5a3a', hair: '#1a1210', hairStyle: 'long', eyes: '#2a1a10', top: '#2a4a5a', bottoms: '#3a3028', shoes: '#3a2a22', topStyle: 'long', bottomsStyle: 'skirt' },
};
const G = { S: null, k: 2, cam: { x: 0, y: 0 }, you: null, walkers: {}, acc: 0, busy: false, keys: {}, sheets: {}, B: null, mapId: 'village', fade: 0, last: 0, toastT: 0 };

// ── Scale: --u as subbi sets it (whole device pixels), the village at a whole-number scale ──
function fit() {
  const dpr = devicePixelRatio || 1, u = Math.max(1, Math.floor(Math.min(innerWidth / 200, innerHeight / 300) * dpr)) / dpr;
  document.documentElement.style.setProperty('--u', u + 'px');
  const k = Math.round(u * dpr); document.documentElement.style.setProperty('--f', 10 * k / dpr + 'px'); document.documentElement.style.setProperty('--lh', 13 * k / dpr + 'px');
  const cv = $('#village canvas'); if (!cv) return;
  // (about eleven tiles across and ten down at least, at a whole scale)
  G.k = Math.max(1, Math.floor(Math.min(innerWidth * dpr / 352, innerHeight * dpr / 320)));
  cv.width = Math.ceil(innerWidth * dpr); cv.height = Math.ceil(innerHeight * dpr);
  G.dpr = dpr;
}

// ── Saving ──
const save = () => { try { Save.store(G.S); } catch (e) { /* (storage full or off: carry on) */ } };
function toast(text, ms) { const t = $('#toast'); t.textContent = text; t.classList.remove('gone'); G.toastT = performance.now() + (ms || 2600); }

// ── Start ──
function start() {
  const wrap = el('div'); wrap.id = 'start';
  const p = el('div', 'panel'); wrap.appendChild(p);
  p.append(el('h1', null, 'Heedwell'), el('p', null, 'You own a remote village. Its residents are fairytale and nursery-rhyme protagonists, every one an adult between 18 and 25, who chose to come here to be held to account. Each signs a charter, keeps a stop word, and can leave whenever they like.'),
    el('p', 'small', 'For adults only. It has spanking and other discipline between adults, and nothing sexual.'));
  let saved = null; try { saved = Save.load(); } catch (e) { saved = null; }
  const go = (S) => { wrap.remove(); begin(S); };
  if (saved) p.appendChild(btn('Continue: day ' + (Math.floor(saved.t / Cal.DAY) + 1), 'go big wide', () => go(saved)));
  const mixRow = el('div', 'seg'); let mix = 'mixed';
  const mixes = { mixed: 'Everyone', women: 'Women only', men: 'Men only' };
  for (const k in mixes) { const b = btn(mixes[k], k === mix ? 'on' : '', () => { mix = k; [...mixRow.children].forEach(c => c.classList.toggle('on', c === b)); }); mixRow.appendChild(b); }
  const youRow = el('div', 'seg'); let you = 'a', body = 'f';
  for (const k in YOU_LOOKS) { const b = btn('Look ' + k.toUpperCase(), k === you ? 'on' : '', () => { you = k; [...youRow.querySelectorAll('.look')].forEach(c => c.classList.toggle('on', c === b)); }); b.classList.add('look'); youRow.appendChild(b); }
  const bodyB = btn('Figure: her', '', () => { body = body === 'f' ? 'm' : 'f'; bodyB.textContent = 'Figure: ' + (body === 'f' ? 'her' : 'him'); }); youRow.appendChild(bodyB);
  p.append(el('h2', null, 'Who comes to Heedwell'), mixRow, el('h2', null, 'You'), youRow);
  const age = el('label', 'field'), chk = el('input'); chk.type = 'checkbox'; age.append(chk, el('span', null, ' I’m 18 or over.'));
  p.appendChild(age);
  const newB = btn(saved ? 'Start a new village (the old one is lost)' : 'Start the village', saved ? '' : 'go big wide', () => {
    if (!chk.checked) { toast('Heedwell is for adults only.'); return; }
    const S = World.create({ mix, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 }); S.player.look = YOU_LOOKS[you]; S.player.body = body; go(S);
  });
  p.appendChild(newB);
  document.body.appendChild(wrap);
}

// ── The village: tile maps (js/ui/maps.js), the room you're in, the people in it ──
const TS = 32, place2map = { bakery: 'bakery', inn: 'inn', forge: 'forge', mill: 'mill', chandlery: 'chandlery', workshop: 'workshop', washhouse: 'washhouse', manor: 'manor', study: 'manor', farmhouse: 'farmhouse' };
const map = id => G.B.maps[id || G.mapId];
const cell = v => Math.floor(v / TS);
function solidAt(m, x, y) {
  // (your feet: a box 16 wide and 8 deep)
  for (const [dx, dy] of [[-7, -3], [7, -3], [-7, 3], [7, 3]]) { const cx = cell(x + dx), cy = cell(y + dy); if (cx < 0 || cy < 0 || cx >= m.w || cy >= m.h || m.solid.get(cx, cy)) return true; }
  return false;
}
// The place (js/village.js PLACES) you're at: the room's own, else the nearest spot in the village within a few steps.
function placeOf(mapId, x, y) {
  const m = map(mapId);
  if (!m.outside) {
    if (mapId.startsWith('cottage')) return 'cottages';
    if (mapId === 'farmhouse') return 'farm';
    if (mapId === 'manor') { const s = m.spots.study; return Math.hypot(cell(x) - s[0], cell(y) - s[1]) < 4 ? 'study' : 'manor'; }
    return mapId;
  }
  let best = null, bd = 6;
  for (const [p, s] of Object.entries(m.spots)) { if (!Village.PLACES[p]) continue; const d = Math.hypot(cell(x) - s[0], cell(y) - s[1]); if (d < bd) { bd = d; best = p; } }
  return best;
}
// A walk between two cells on one map: breadth first over open cells (doors count as open), as a list of cells.
function path(m, from, to) {
  const W = m.w, H = m.h, key = (x, y) => y * W + x, prev = new Int32Array(W * H).fill(-1), q = [key(from[0], from[1])];
  const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (!m.solid.get(x, y) || (x === to[0] && y === to[1]));
  prev[q[0]] = q[0];
  for (let i = 0; i < q.length; i++) {
    const k = q[i], x = k % W, y = (k - x) / W;
    if (x === to[0] && y === to[1]) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (open(nx, ny) && prev[key(nx, ny)] < 0) { prev[key(nx, ny)] = k; q.push(key(nx, ny)); } }
  }
  if (prev[key(to[0], to[1])] < 0) return [to];
  const out = []; for (let k = key(to[0], to[1]); k !== key(from[0], from[1]); k = prev[k]) out.push([k % W, Math.floor(k / W)]);
  return out.reverse();
}
// Legs of a walk from one map to another, by way of the village: out of the room by its door, across, in at the other door.
function legs(fromMap, fromCell, toMap, toCell) {
  const out = []; let m = fromMap, c = fromCell;
  if (m !== toMap && m !== 'village') { const R = map(m); out.push({ map: m, cells: path(R, c, [R.exit.x, R.exit.y]) }); m = 'village'; c = [R.outsideDoor.x, R.outsideDoor.y + 1]; }
  if (m !== toMap) { const R = map(toMap); out.push({ map: 'village', cells: path(map('village'), c, [R.outsideDoor.x, R.outsideDoor.y]) }); m = toMap; c = [R.exit.x, R.exit.y]; }
  out.push({ map: m, cells: path(map(m), c, toCell), from: c });
  return out;
}

// ── Sprites: each resident built from LPC parts (js/ui/lpc.js), once ──
async function sheetsFor(id) {
  if (G.sheets[id]) return G.sheets[id];
  const c = id === 'you' ? { id: 'you', look: G.S.player.look, gender: G.S.player.body === 'm' ? 'm' : 'f' } : Cast.get(id);
  const R = G.S.residents[id];
  G.sheets[id] = await LPC.build(LPC.specOf(Object.assign({}, c, { role: R ? R.role : null })));
  return G.sheets[id];
}

function begin(S) {
  G.S = S; S.player.look = S.player.look || YOU_LOOKS.a; S.player.body = S.player.body || 'f'; S.player.awake = true;
  const v = el('div'); v.id = 'village'; const cv = el('canvas'); v.appendChild(cv); document.body.appendChild(v);
  const wait = el('div', 'panel loading', 'Heedwell…'); v.appendChild(wait);
  (async () => {
    await Promise.all([Tiles.load(), LPC.load()]); G.B = Maps.build();
    await sheetsFor('you'); for (const R of World.here(S)) await sheetsFor(R.id);
    wait.remove();
    const d = map('village').buildingDoors.manor;
    if (S.player.map && G.B.maps[S.player.map] && S.player.x != null && !solidAt(map(S.player.map), S.player.x, S.player.y)) { G.mapId = S.player.map; G.you = { x: S.player.x, y: S.player.y }; }
    else { G.mapId = 'village'; G.you = { x: d.x * TS + 16, y: (d.y + 1) * TS + 20 }; }
    Object.assign(G.you, { dir: 'down', frame: 0, moving: false, target: null, step: 0 });
    hud(); fit(); addEventListener('resize', fit);
    addEventListener('keydown', e => { G.keys[e.key.toLowerCase()] = true; if ((e.key === 'e' || e.key === ' ') && !G.busy) { e.preventDefault(); const r = nearest(56); if (r) talk(r.id); } });
    addEventListener('keyup', e => { G.keys[e.key.toLowerCase()] = false; });
    cv.addEventListener('pointerdown', e => {
      if (G.busy) return;
      const w = toWorld(e.clientX, e.clientY), hit = residentAt(w.x, w.y);
      if (hit) { const dd = Math.hypot(hit.x - G.you.x, hit.y - G.you.y); if (dd < 80) { talk(hit.id); return; } }
      const m = map(), to = [Math.max(0, Math.min(m.w - 1, cell(w.x))), Math.max(0, Math.min(m.h - 1, cell(w.y)))];
      G.you.target = path(m, [cell(G.you.x), cell(G.you.y)], to).map(([x, y]) => ({ x: x * TS + 16, y: y * TS + 20 }));
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); save(); } });
    syncWalkers(true);
    G.last = performance.now(); requestAnimationFrame(frame);
    toast('Day ' + (Math.floor(S.t / Cal.DAY) + 1) + '. Walk with the arrows or tap; go in at a door; tap someone to talk.', 4000);
  })().catch(e => { wait.textContent = 'Heedwell couldn’t load: ' + e.message; });
}
function stash() { if (!G.you) return; G.S.player.x = Math.round(G.you.x); G.S.player.y = Math.round(G.you.y); G.S.player.map = G.mapId; }
function hud() {
  const h = el('div'); h.id = 'hud';
  const when = el('div', 'when panel'); G.whenEl = when;
  const matters = btn('Matters', '', () => sheet()); G.mattersBtn = matters;
  const sleep = btn('Sleep', '', () => toBed());
  const menu = btn('☰', '', () => menuSheet());
  h.append(when, matters, sleep, menu); document.body.appendChild(h);
  const t = el('div', 'panel gone'); t.id = 'toast'; document.body.appendChild(t);
}
function updateHud() {
  const S = G.S, a = Cal.at(S.t);
  G.whenEl.innerHTML = ''; G.whenEl.append(document.createTextNode(`${a.dayName}, ${Cal.time(S.t)}`), el('small', null, `${map().label} · ${S.ledger.coins} coins`));
  const n = World.known(S).length + S.letters.length;
  G.mattersBtn.innerHTML = 'Matters'; if (n) G.mattersBtn.appendChild(el('span', 'n', String(n)));
}

// ── Each frame ──
function frame(now) {
  const dt = Math.min(0.1, (now - G.last) / 1000); G.last = now;
  if (!G.busy) {
    G.acc += dt * Cal.SPEED;
    while (G.acc >= World.STEP) { G.acc -= World.STEP; events(World.advance(G.S, World.STEP)); }
    walk(dt); syncWalkers(false); moveWalkers(dt);
  }
  draw(now);
  if (G.toastT && now > G.toastT) { $('#toast').classList.add('gone'); G.toastT = 0; }
  if (Math.floor(now / 1000) !== Math.floor((now - dt * 1000) / 1000)) updateHud();
  requestAnimationFrame(frame);
}
// (what you hear about as it happens; what's hidden stays hidden)
function events(evs) {
  let saveNow = false;
  for (const e of evs) {
    if (e.hidden) continue;
    if (['known', 'letter', 'word', 'left', 'talk', 'authority', 'settled', 'slipped', 'delegate', 'ledger', 'arrive'].includes(e.type)) { toast(e.text, 3600); saveNow = true; }
    if (e.type === 'arrive' && e.who) sheetsFor(e.who);
  }
  if (saveNow) { stash(); save(); updateHud(); }
}
// Through a door: into the room behind it, or back out into the village in front of it.
function through(m, x, y) {
  const d = m.doors[cell(x) + ',' + cell(y)]; if (!d) return false;
  if (m.outside) { const h = G.S.homes.find(h => h.id === d.to); if (h && !h.sound) { toast('Boarded up until it’s repaired.'); return false; } }
  G.mapId = d.to; G.you.x = d.x * TS + 16; G.you.y = d.y * TS + 22; G.you.dir = d.face; G.you.target = null;
  G.fade = 1; updateHud(); stash();
  return true;
}
function walk(dt) {
  const Y = G.you, K = G.keys, sp = 110 * dt, m = map();
  let dx = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0), dy = (K.arrowdown || K.s ? 1 : 0) - (K.arrowup || K.w ? 1 : 0);
  if (dx || dy) Y.target = null;
  else if (Y.target && Y.target.length) { const p = Y.target[0], tx = p.x - Y.x, ty = p.y - Y.y, d = Math.hypot(tx, ty); if (d < 3) { Y.target.shift(); if (!Y.target.length) Y.target = null; } else { dx = tx / d; dy = ty / d; } }
  const len = Math.hypot(dx, dy);
  Y.moving = len > 0;
  if (!Y.moving) { Y.frame = 0; return; }
  dx /= len; dy /= len;
  const nx = Y.x + dx * sp, ny = Y.y + dy * sp;
  // (a door is walked into from in front of it, whatever's either side)
  if (m.doors[cell(nx) + ',' + cell(ny)] && through(m, nx, ny)) return;
  const tgt = !!Y.target;
  if (!solidAt(m, nx, Y.y) || (tgt && !m.solid.get(cell(nx), cell(Y.y)))) Y.x = nx;
  if (!solidAt(m, Y.x, ny) || (tgt && !m.solid.get(cell(Y.x), cell(ny)))) Y.y = ny;
  Y.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  Y.step += dt * 10; Y.frame = 1 + Math.floor(Y.step) % 8;
  const place = placeOf(G.mapId, Y.x, Y.y);
  G.S.player.place = place || 'away';
  World.move(G.S, G.S.player.place);
}
// Where each resident is meant to be now (js/schedule.js), and their walk there: out of doors, along the paths, in at the right door.
function syncWalkers(snap) {
  const S = G.S, here = World.here(S);
  for (const id in G.walkers) if (!here.find(r => r.id === id)) delete G.walkers[id];
  const count = {};
  for (const R of here) {
    if (!G.sheets[R.id]) { sheetsFor(R.id); continue; }
    const w = Sched.where(R, S.t), key = w.place + ':' + w.doing;
    const n = count[w.place] = (count[w.place] || 0) + 1;
    let W = G.walkers[R.id];
    if (W && W.key === key && !snap) continue;
    const goal = Maps.place(R, w.place, n - 1, w.doing);
    if (!W || snap) { W = G.walkers[R.id] = { id: R.id, map: goal.map, x: goal.x * TS + 16, y: goal.y * TS + 20, legs: [], dir: goal.face, face: goal.face, frame: 0, step: 0, key, asleep: !!goal.lying }; continue; }
    W.key = key; W.face = goal.face; W.asleep = false; W.lying = !!goal.lying;
    W.legs = legs(W.map, [cell(W.x), cell(W.y)], goal.map, [goal.x, goal.y]);
  }
}
function moveWalkers(dt) {
  const sp = 64 * dt;
  for (const id in G.walkers) {
    const W = G.walkers[id];
    if (!W.legs.length) { W.frame = 0; W.dir = W.face; if (W.lying) W.asleep = true; continue; }
    const L = W.legs[0];
    if (!L.cells.length) {
      W.legs.shift();
      const next = W.legs[0];
      if (next && next.map !== W.map) { W.map = next.map; const c = next.from || (next.map === 'village' ? [map(L.map).outsideDoor.x, map(L.map).outsideDoor.y + 1] : null); if (c) { W.x = c[0] * TS + 16; W.y = c[1] * TS + 20; } }
      continue;
    }
    const [cx, cy] = L.cells[0], px = cx * TS + 16, py = cy * TS + 20, dx = px - W.x, dy = py - W.y, d = Math.hypot(dx, dy);
    if (d <= sp) { W.x = px; W.y = py; L.cells.shift(); }
    else { W.x += dx / d * sp; W.y += dy / d * sp; W.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    W.step += dt * 9; W.frame = 1 + Math.floor(W.step) % 8;
  }
}

// ── Drawing ──
function toWorld(cx, cy) { return { x: G.cam.x + cx * G.dpr / G.k, y: G.cam.y + cy * G.dpr / G.k }; }
function darkness(minute) { const h = minute / 60; return h < 5 ? 0.6 : h < 7 ? 0.6 * (7 - h) / 2 : h < 18 ? 0 : h < 21 ? 0.6 * (h - 18) / 3 : 0.6; }
function draw(now) {
  const cv = $('#village canvas'); if (!cv || !G.B) return;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const m = map(), vw = cv.width / G.k, vh = cv.height / G.k, MW = m.w * TS, MH = m.h * TS;
  // (the camera on you; a room smaller than the screen sits in the middle of it)
  G.cam.x = MW <= vw ? -Math.round((vw - MW) / 2) : Math.round(Math.max(0, Math.min(MW - vw, G.you.x - vw / 2)));
  G.cam.y = MH <= vh ? -Math.round((vh - MH) / 2) : Math.round(Math.max(0, Math.min(MH - vh, G.you.y - 16 - vh / 2)));
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#120c10'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(G.k, 0, 0, G.k, -G.cam.x * G.k, -G.cam.y * G.k);
  g.drawImage(m.ground, 0, 0);
  for (const o of m.objects) if (o.ground) o.draw(g);
  // everything that stands, back to front by where its foot is: buildings, trees, furniture, people
  const S = G.S, list = [];
  for (const o of m.objects) if (!o.ground) list.push({ foot: o.foot, o });
  for (const id in G.walkers) { const W = G.walkers[id]; if (W.map !== G.mapId || W.asleep) continue; list.push({ foot: W.y, p: W }); }
  list.push({ foot: G.you.y, p: Object.assign({ id: 'you' }, G.you) });
  list.sort((a, b) => a.foot - b.foot);
  const open = new Set(World.known(S).filter(I => I.culpritKnown).map(I => I.blamed || I.who));
  const idle = Math.floor(now / 600) % 2;
  for (const it of list) {
    if (it.o) { it.o.draw(g); if (it.o.building && m.outside) boarded(g, it.o); continue; }
    const p = it.p, sh = G.sheets[p.id]; if (!sh) continue;
    g.fillStyle = 'rgba(20,24,16,0.28)'; g.beginPath(); g.ellipse(Math.round(p.x), Math.round(p.y), 10, 4, 0, 0, 7); g.fill();
    const moving = p.id === 'you' ? p.moving : p.legs && p.legs.length;
    LPC.draw(g, sh, moving ? 'walk' : 'idle', p.dir, moving ? p.frame : idle, p.x, p.y);
    if (p.id !== 'you' && open.has(p.id)) { g.fillStyle = '#c8443a'; g.fillRect(Math.round(p.x - 2), Math.round(p.y - 70), 4, 8); g.fillRect(Math.round(p.x - 2), Math.round(p.y - 60), 4, 3); }
  }
  // the light: night outside, lamplight indoors
  const dark = darkness(Cal.at(S.t).minute);
  if (dark > 0.01) {
    g.fillStyle = m.outside ? `rgba(14,18,48,${dark.toFixed(3)})` : `rgba(30,16,8,${(dark * 0.45).toFixed(3)})`; g.fillRect(G.cam.x, G.cam.y, vw, vh);
    if (m.outside) { g.save(); g.globalCompositeOperation = 'lighter'; for (const o of m.objects) if (o.name === 'lamp') { const gr = g.createRadialGradient(o.x * TS + 16, o.y * TS + 16, 2, o.x * TS + 16, o.y * TS + 16, 70); gr.addColorStop(0, `rgba(255,180,90,${(0.5 * dark).toFixed(3)})`); gr.addColorStop(1, 'rgba(255,180,90,0)'); g.fillStyle = gr; g.fillRect(o.x * TS - 60, o.y * TS - 60, 152, 152); } g.restore(); }
  }
  // names of those near you
  g.font = '8px "Subbi Pixel", monospace'; g.textAlign = 'center';
  for (const it of list) { const p = it.p; if (!p || p.id === 'you' || Math.hypot(p.x - G.you.x, p.y - G.you.y) > 80) continue; const t = Cast.get(p.id).called; g.fillStyle = 'rgba(36,24,32,0.8)'; const w = g.measureText(t).width + 6; g.fillRect(Math.round(p.x - w / 2), Math.round(p.y - 74), Math.round(w), 10); g.fillStyle = '#fbf3e4'; g.fillText(t, Math.round(p.x), Math.round(p.y - 66)); }
  if (G.fade > 0) { g.fillStyle = `rgba(0,0,0,${G.fade.toFixed(3)})`; g.fillRect(G.cam.x, G.cam.y, vw, vh); G.fade = Math.max(0, G.fade - 0.08); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
// (a cottage not yet repaired: boards across its door and windows)
function boarded(g, o) {
  const h = G.S.homes.find(h => h.id === o.building); if (!h || h.sound) return;
  const d = map('village').buildingDoors[o.building];
  g.fillStyle = '#6a4a30'; g.strokeStyle = '#3a2618'; g.lineWidth = 1;
  for (const yy of [8, 26, 44]) { g.fillRect(d.x * TS - 3, (d.y - 1) * TS + yy, TS + 6, 5); g.strokeRect(d.x * TS - 3 + 0.5, (d.y - 1) * TS + yy + 0.5, TS + 5, 4); }
}
function residentAt(x, y) {
  let best = null, bd = 1e9;
  for (const id in G.walkers) { const W = G.walkers[id]; if (W.map !== G.mapId || W.asleep) continue; if (x > W.x - 16 && x < W.x + 16 && y > W.y - 56 && y < W.y + 6) { const d = Math.abs(W.y - y); if (d < bd) { bd = d; best = W; } } }
  return best;
}
function nearest(r) {
  let best = null, bd = r;
  for (const id in G.walkers) { const W = G.walkers[id]; if (W.map !== G.mapId || W.asleep) continue; const d = Math.hypot(W.x - G.you.x, W.y - G.you.y); if (d < bd) { bd = d; best = W; } }
  return best;
}

// ── Talking ──
const kindLabel = I => (Inc.KINDS[I.kind] ? Inc.KINDS[I.kind].label : I.kind);
const lowerFirst = t => t[0].toLowerCase() + t.slice(1);
async function talk(id, opts) {
  if (G.busy) return; G.busy = true; G.you.target = null;
  const S = G.S, R = S.residents[id], c = Cast.get(id);
  Sub.speakOf({ pronouns: Profile.pronouns(R) });
  let Dl = Dialogue.create({ name: c.called, look: c.look, body: c.gender === 'm' ? 'm' : 'f' });
  try {
    const w = Sched.where(R, S.t);
    await Dl.line({ who: 'sub', text: greet(R, w), expr: R.stats.res >= 4 ? 'sulk' : 'neutral' });
    for (;;) {
      const mine = World.known(S).filter(I => (I.culpritKnown && (I.blamed || I.who) === id) || (I.status === 'held' && I.who === id && I.culpritKnown));
      const unknown = World.known(S).filter(I => !I.culpritKnown);
      const opts2 = [];
      for (const I of mine) opts2.push({ label: `${I.status === 'held' ? 'The held matter: ' : 'Deal with it: '}${lowerFirst(kindLabel(I))}`, act: 'deal', I });
      for (const I of unknown.slice(0, 3)) opts2.push({ label: `Ask about: ${lowerFirst(kindLabel(I))}`, act: 'ask', I });
      opts2.push({ label: 'How are you getting on?', act: 'visit' });
      opts2.push({ label: 'That’s all', act: 'bye' });
      const pick = await Dl.choose(opts2);
      if (!pick || pick.act === 'bye') break;
      if (pick.act === 'visit') {
        const v = World.visit(S, id);
        if (v.owned.length) { const I = S.incidents.find(x => x.id === v.owned[0]); await Dl.line({ who: 'sub', text: Voice.line('owned', R, uiRng) + ` (${lowerFirst(kindLabel(I))})`, expr: 'sad' }); }
        else await Dl.line({ who: 'sub', text: mood(R), expr: R.rel.feelings > 0.6 ? 'happy' : 'neutral' });
        if (v.talk) await Dl.line({ who: 'sub', text: v.talk === 'serious' ? 'Can we talk? Properly. I don’t think you even like me any more.' : 'I want to leave Heedwell.', expr: 'sad' });
        if (v.talk) { const a = await Dl.choose([{ label: 'Listen', v: 'listen' }, { label: 'Not now', v: 'dismiss' }]); const out = World.talk(S, id, a.v); await Dl.line({ who: 'sub', text: out === 'stays' ? 'Thank you. That helps.' : 'Then I’m going.', expr: out === 'stays' ? 'soft' : 'sad' }); if (out === 'left') break; }
        if (v.asking) { const a = await Dl.choose([{ label: 'Grant it', v: true }, { label: 'Not yet', v: false }], `${c.called} asks for the authority to hold others to account (${v.asking}).`); World.grant(S, id, v.asking, a.v); }
        continue;
      }
      if (pick.act === 'ask') {
        await Dl.line({ who: 'you', text: Voice.fill(Voice.YOU.ask[0], R, { what: lowerFirst(kindLabel(pick.I)) }) });
        const before = pick.I.who === id;
        const out = World.investigate(S, pick.I.id);
        if (out.confessed) await Dl.line({ who: 'sub', text: Voice.line('owned', R, uiRng), expr: 'sad' });
        else if (before && out.lied && out.named && out.named !== id) await Dl.line({ who: 'sub', text: Voice.line('named', R, uiRng, { other: Cast.get(out.named).called }), expr: 'defiant' });
        else if (before) await Dl.line({ who: 'sub', text: Voice.line('denied', R, uiRng), expr: 'defiant' });
        else if (out.by.includes(id) || (out.named && out.named !== id)) await Dl.line({ who: 'sub', text: Voice.line('told', R, uiRng, { other: Cast.get(out.named).called }), expr: 'concerned' });
        else await Dl.line({ who: 'sub', text: Voice.line('nothing', R, uiRng), expr: 'neutral' });
        if (out.named && out.named !== id && !pick.I.culpritKnown) { pick.I.blamed = out.named; pick.I.culpritKnown = true; toast(`You have a name: ${Cast.get(out.named).called}. They may not be telling the truth.`, 3600); }
        else if (out.named === id) { pick.I.blamed = id; }
        save(); continue;
      }
      if (pick.act === 'deal') { const r = await deal(Dl, R, pick.I); if (r && r.closed) { Dl = null; break; } }
    }
  } finally {
    if (Dl) Dl.close();
    G.busy = false; G.keys = {}; stash(); save(); updateHud();
  }
}
function greet(R, w) {
  if (w.doing === 'work') return ['Busy, but go on.', 'Yes?', 'Morning. What is it?'][uiRng.int(0, 2)];
  if (R.stats.res >= 4) return 'What now?';
  return ['Hello.', 'Oh— hello.', 'Evening.'][Cal.at(G.S.t).hour >= 17 ? 2 : uiRng.int(0, 1)];
}
function mood(R) {
  if (R.stats.res >= 4) return 'Honestly? Not brilliant. I feel picked on.';
  if (R.stats.sat <= 2) return 'It’s all right. I’m a bit low.';
  if (R.growth === 'settled') return 'Good. Better than I’ve been in years.';
  return ['Getting there.', 'All right, I think. Better than when I came.', 'Fine. Busy.'][uiRng.int(0, 2)];
}
// The consequence: what, and where (here, in front of whoever's about, or somewhere private; or held for this evening); then it's given.
async function deal(Dl, R, I) {
  const S = G.S, c = Cast.get(R.id), ch = R.charter;
  const label = { warning: 'A warning', restitution: 'Restitution: put it right', extraWork: 'Extra work: two hours', lines: 'Lines: twenty', corner: 'Corner time: ten minutes', curfew: 'Curfew: two days', privileges: 'Privileges: two days', spanking: 'A spanking' };
  const optsC = Charter.CONSEQUENCES.filter(k => Charter.allows(ch, k)).map(k => ({ label: label[k], kind: k }));
  optsC.push({ label: 'Let it go', kind: 'let' }, { label: 'Not now', kind: null });
  const pick = await Dl.choose(optsC, `${kindLabel(I)}. What’s fair?`);
  if (!pick || !pick.kind) return null;
  if (pick.kind === 'let') { World.judge(S, I.id, { culprit: R.id, verdict: 'let' }); await Dl.line({ who: 'sub', text: 'Thank you.', expr: 'soft' }); return null; }
  // where
  let witnessed = false;
  if (I.status === 'known') {
    const at = World.setting(S, R.id), evening = Cal.at(S.t).hour >= 17;
    const whereOpts = [];
    if (at.hold) whereOpts.push({ label: 'Hold it for this evening', v: 'hold', note: `${c.called}’s charter refuses witnesses, and there’s nowhere private near.` });
    else whereOpts.push({ label: at.witnessed ? `Here and now (${at.others.length} watching)` : at.private ? `Here and now, inside (${Village.PLACES[at.private].label})` : 'Here and now', v: 'now' });
    if (!evening && !at.hold) whereOpts.push({ label: 'Hold it for this evening', v: 'hold' });
    const wh = whereOpts.length > 1 || whereOpts[0].v === 'hold' ? await Dl.choose(whereOpts, at.hold ? whereOpts[0].note : null) : whereOpts[0];
    if (!wh) return null;
    if (wh.v === 'hold') { World.judge(S, I.id, { culprit: R.id, hold: true }); await Dl.line({ who: 'sub', text: '…This evening, then.', expr: 'sad' }); toast(`Held for this evening. Talk to ${c.called} to deal with it.`, 3200); return null; }
    witnessed = !!at.witnessed;
  }
  if (pick.kind === 'spanking') return spanking(Dl, R, I, witnessed);
  const details = { extraWork: { hours: 2 }, lines: { count: 20 }, corner: { minutes: 10 }, curfew: { days: 2 }, privileges: { days: 2 } }[pick.kind] || {};
  const out = World.judge(S, I.id, { culprit: R.id, consequence: { kind: pick.kind, opts: Object.assign({ witnessed }, details) } });
  if (out.error) { await Dl.line({ who: 'sub', text: 'That isn’t in my charter.', expr: 'defiant' }); return null; }
  const st = (Voice.REACT[c.style] || Voice.REACT.repetition);
  await Dl.line({ who: 'sub', text: out.refused ? 'No. I won’t.' : (out.verdict === 'harsh' ? 'That’s too much for what I did.' : out.verdict === 'unwarranted' ? 'I didn’t do it!' : Voice.fill(st.end[uiRng.int(0, st.end.length - 1)], R)), expr: out.verdict === 'fair' ? 'sad' : 'sulk' });
  verdictToast(out);
  if (pick.kind !== 'warning') await aftercare(Dl, R, false);
  return null;
}
async function spanking(Dl, R, I, witnessed) {
  const S = G.S, c = Cast.get(R.id);
  const impls = R.charter.implements.filter(k => k === 'hand' || Charter.allows(R.charter, 'spanking', { implement: k }));
  await Dl.line({ who: 'you', text: witnessed ? 'Here, then. Over my knee.' : 'Come with me. Over my knee.' });
  Dl.close();
  const holdsBack = World.wouldHoldBack(S, R.id);
  const res = await Spank.open({ look: c.look, body: c.gender === 'm' ? 'm' : 'f', profile: Profile.of(R), rel: Profile.rel(R), marks: {}, implement: 'hand', position: 'otk',
    rng: Rng.create(uiRng.int(1, 1e9)), voice: Voice.of(R, uiRng), name: c.called, word: R.charter.word, scale: 2, hideMarks: false, still: false,
    say: () => null, strokes: D.DETAILS.spanking.strokes, holdBack: () => holdsBack, warm: 0 });
  void impls;
  const out = World.judge(S, I.id, { culprit: R.id, consequence: { kind: 'spanking', opts: { witnessed } }, played: res });
  Sub.speakOf({ pronouns: Profile.pronouns(R) });
  const D2 = Dialogue.create({ name: c.called, look: c.look, body: c.gender === 'm' ? 'm' : 'f' });
  try {
    if (out.word) {
      toast(`${c.called} used their word. It stopped, as it always will.` + (out.left ? ` ${c.called} is leaving Heedwell.` : ''), 4200);
      await D2.line({ who: 'sub', text: Voice.line('after_word', R, uiRng), expr: 'crying' });
      if (!out.left) await aftercare(D2, R, true);
    } else {
      verdictToast(out);
      await aftercare(D2, R, true);
    }
  } finally { D2.close(); }
  return { closed: true };
}
function verdictToast(out) {
  if (out.heldBack && out.stopped) toast('They held back their word, and you stopped. It meant something to them.', 3600);
  else if (out.heldBack) toast('They held back their word, and it went on past it. That was too harsh.', 3600);
  else if (out.verdict === 'harsh') toast('That was harsh for what they did.', 3000);
  else if (out.verdict === 'lenient') toast('That was light for what they did.', 3000);
  else if (out.verdict === 'unwarranted') toast('For nothing they did. It’s resented.', 3000);
  else if (out.verdict === 'fair') toast('Fair. It lands.', 2400);
}
async function aftercare(Dl, R, spanked) {
  const o = [{ label: 'Hold them', v: 'hold' }, { label: 'Talk it through', v: 'talk' }];
  if (spanked) o.push({ label: 'The cream', v: 'cream' });
  o.push({ label: 'Leave them be', v: null });
  const a = await Dl.choose(o, 'Aftercare');
  if (!a || !a.v) return;
  if (a.v === 'hold') await Dl.line({ who: 'you', text: Voice.YOU.hold[uiRng.int(0, 1)] });
  if (a.v === 'talk') await Dl.line({ who: 'you', text: Voice.YOU.talk[uiRng.int(0, 1)] });
  World.aftercare(G.S, R.id, a.v);
  await Dl.line({ who: 'sub', text: Voice.line('after_' + a.v, R, uiRng), expr: a.v === 'hold' ? 'soft' : 'shy' });
}

// ── Matters, letters, sleep, the menu ──
function sheet() {
  if (G.busy) return; G.busy = true;
  const S = G.S, wrap = el('div'); wrap.id = 'sheet';
  const p = el('div', 'panel'); wrap.appendChild(p);
  const close = () => { wrap.remove(); G.busy = false; updateHud(); };
  wrap.onclick = e => { if (e.target === wrap) close(); };
  p.appendChild(el('h2', null, 'What you know of'));
  const K = World.known(S);
  if (!K.length) p.appendChild(el('p', 'small', 'Nothing waiting to be dealt with.'));
  for (const I of K) {
    const it = el('div', 'item'), who = I.culpritKnown ? Cast.get(I.blamed || I.who).called : 'Someone';
    const how = { act: 'you saw it', evidence: 'you found signs: ' + (I.evidence ? I.evidence.text : ''), told: 'you were told', confessed: 'they owned up' }[I.how] || '';
    it.append(el('div', null, `${who}: ${lowerFirst(kindLabel(I))}. ${I.status === 'held' ? 'Held for this evening.' : ''}`), el('small', null, how));
    const R = S.residents[I.blamed || I.who];
    if (I.status === 'held' && I.culpritKnown && R && R.status === 'here' && Cal.at(S.t).hour >= 17) it.appendChild(btn('Send for them', 'go', () => { close(); sendFor(R.id); }));
    else it.appendChild(el('small', null, I.culpritKnown ? 'Find them to deal with it.' : 'Ask about it.'));
    p.appendChild(it);
  }
  if (S.letters.length) {
    p.appendChild(el('h2', null, 'Letters'));
    for (const id of S.letters.slice()) {
      const c = Cast.get(id), it = el('div', 'item');
      it.append(el('div', null, `${Cast.full(id)}, ${c.age}: ${c.tale}. “${c.flaw}.”`));
      const r = el('div', 'row'); r.append(btn('Invite', 'go', () => { const R = World.accept(S, id); toast(R ? `${c.called} arrives and signs the charter.` : 'No bed free: repair a cottage first.', 3000); save(); close(); sheet(); }), btn('Decline', '', () => { World.decline(S, id); save(); close(); sheet(); }));
      it.appendChild(r); p.appendChild(it);
    }
  }
  const h = S.homes.find(x => !x.sound);
  if (h) { const it = el('div', 'item'); it.append(el('div', null, `Repair ${h.id.replace('cottage', 'cottage ')}: ${h.cost} coins (you have ${S.ledger.coins}).`), btn('Repair', S.ledger.coins >= h.cost ? 'go' : '', () => { if (World.repair(S, h.id)) toast('Repaired: two more beds.'); else toast('Not enough coins.'); save(); close(); sheet(); })); p.appendChild(it); }
  p.appendChild(el('h2', null, 'Lately'));
  for (const e of S.log.filter(x => !x.hidden).slice(-6).reverse()) p.appendChild(el('div', 'small', `${Cal.stamp(e.t)}: ${e.text}`));
  p.appendChild(btn('Close', 'wide', close));
  document.body.appendChild(wrap);
}
function sendFor(id) {
  // (the evening reckoning: they come up to the manor, to the study)
  const st = map('manor').spots.study, R = G.S.residents[id];
  G.mapId = 'manor'; G.you.x = st[0] * TS + 16; G.you.y = (st[1] + 1) * TS + 20; G.you.dir = 'up'; G.you.target = null; G.S.player.place = 'study'; G.fade = 1;
  const W = G.walkers[id]; if (W) { Object.assign(W, { map: 'manor', x: st[0] * TS + 16, y: st[1] * TS + 20, legs: [], asleep: false, lying: false, dir: 'down', face: 'down', key: 'study' }); }
  void R; updateHud(); talk(id);
}
function toBed() {
  if (G.busy) return;
  const S = G.S, a = Cal.at(S.t);
  const wake = Cal.dayStart(S.t) + (a.hour >= 6 ? Cal.DAY : 0) + Cal.WAKE;
  S.player.awake = false;
  events(World.advance(S, wake - S.t));
  S.player.awake = true;
  const st = map('manor').spots.you; G.mapId = 'manor'; G.you.x = st[0] * TS + 16; G.you.y = st[1] * TS + 20; G.you.dir = 'down'; G.you.target = null; G.fade = 1;
  syncWalkers(true); stash(); save(); updateHud();
  toast(`${Cal.at(S.t).dayName}. Up at six.`, 2600);
}
function menuSheet() {
  if (G.busy) return; G.busy = true;
  const wrap = el('div'); wrap.id = 'sheet'; const p = el('div', 'panel'); wrap.appendChild(p);
  const close = () => { wrap.remove(); G.busy = false; };
  wrap.onclick = e => { if (e.target === wrap) close(); };
  p.appendChild(el('h2', null, 'Heedwell'));
  p.appendChild(btn('Save a copy (export)', 'wide', () => { stash(); const blob = new Blob([Save.serialize(G.S)], { type: 'application/json' }); const a = el('a'); a.href = URL.createObjectURL(blob); a.download = 'heedwell-save.json'; a.click(); }));
  const inp = el('input'); inp.type = 'file'; inp.accept = 'application/json,.json'; inp.className = 'hide';
  inp.onchange = async () => { try { const S = Save.parse(await inp.files[0].text()); Save.store(S); location.reload(); } catch (e) { toast('That isn’t a Heedwell save: ' + e.message, 4000); } };
  p.append(inp, btn('Load a copy (import)', 'wide', () => inp.click()));
  p.appendChild(btn('Residents', 'wide', () => { close(); residents(); }));
  p.appendChild(btn('Close', 'wide', close));
  document.body.appendChild(wrap);
}
function residents() {
  G.busy = true;
  const S = G.S, wrap = el('div'); wrap.id = 'sheet'; const p = el('div', 'panel'); wrap.appendChild(p);
  const close = () => { wrap.remove(); G.busy = false; };
  wrap.onclick = e => { if (e.target === wrap) close(); };
  p.appendChild(el('h2', null, 'Residents'));
  for (const R of World.here(S)) {
    const c = Cast.get(R.id), it = el('div', 'item');
    it.append(el('div', null, `${Cast.full(R.id)}, ${c.age}. ${Village.ROLES[R.role] ? Village.ROLES[R.role].label : 'No role'}. ${c.tale}.`), el('small', null, `Word: ${R.charter.word}${R.charter.calls ? ` (called ${R.charter.calls})` : ''} · ${R.growth}`));
    p.appendChild(it);
  }
  p.appendChild(btn('Close', 'wide', close));
  document.body.appendChild(wrap);
}

// ── Off we go: the service worker for offline play, then the start ──
function boot() {
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
  fit(); addEventListener('resize', fit);
  start();
}
root.Game = { G, boot, talk, toBed, sheet };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
