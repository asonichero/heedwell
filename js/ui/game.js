// Heedwell: the game. The village drawn (js/ui/map.js), you walking it, the residents going about their day on their routines (js/schedule.js)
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
  Pix, Avatar, Dialogue, Spank, VillageMap: M } = root;
const $ = q => document.querySelector(q);
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function btn(text, cls, fn) { const b = el('button', 'btn ' + (cls || ''), text); b.onclick = e => { e.stopPropagation(); fn(); }; return b; }
const uiRng = Rng.create((Date.now() ^ 0x5eed) >>> 0);
const YOU_LOOKS = {
  a: { skin: '#e8b48a', hair: '#3a2a20', hairStyle: 'short', eyes: '#4a5a6a', top: '#4a3a5a', bottoms: '#2a2a34', shoes: '#3a2a22', topStyle: 'long', bottomsStyle: 'trousers' },
  b: { skin: '#c89070', hair: '#6a3020', hairStyle: 'bob', eyes: '#3a5a3a', top: '#5a2a3a', bottoms: '#2a2a34', shoes: '#3a2a22', topStyle: 'long', bottomsStyle: 'trousers' },
  c: { skin: '#8a5a3a', hair: '#1a1210', hairStyle: 'long', eyes: '#2a1a10', top: '#2a4a5a', bottoms: '#3a3028', shoes: '#3a2a22', topStyle: 'long', bottomsStyle: 'skirt' },
};
const G = { S: null, k: 2, cam: { x: 0, y: 0 }, you: null, walkers: {}, acc: 0, busy: false, keys: {}, sprites: new Map(), map: null, last: 0, toastT: 0 };

// ── Scale: --u as subbi sets it (whole device pixels), the village at a whole-number scale ──
function fit() {
  const dpr = devicePixelRatio || 1, u = Math.max(1, Math.floor(Math.min(innerWidth / 200, innerHeight / 300) * dpr)) / dpr;
  document.documentElement.style.setProperty('--u', u + 'px');
  const k = Math.round(u * dpr); document.documentElement.style.setProperty('--f', 10 * k / dpr + 'px'); document.documentElement.style.setProperty('--lh', 13 * k / dpr + 'px');
  const cv = $('#village canvas'); if (!cv) return;
  // (at least 360 of the village's pixels across, and 260 down, at a whole scale)
  G.k = Math.max(1, Math.floor(Math.min(innerWidth * dpr / 360, innerHeight * dpr / 260)));
  cv.width = Math.ceil(innerWidth * dpr); cv.height = Math.ceil(innerHeight * dpr);
  G.dpr = dpr;
}

// ── Sprites ──
function sprite(look, body, facing, flip, pose, frame) {
  const key = JSON.stringify([look, body, facing, flip, pose, frame]);
  let s = G.sprites.get(key);
  if (!s) { const a = Avatar.draw(look, { body, facing, pose, frame, flip }); s = { cv: Pix.toCanvas(a.data, a.w, a.h), ax: a.ax, ay: a.ay }; G.sprites.set(key, s); }
  return s;
}
const faceOf = dir => (dir === 'up' ? ['back', false] : dir === 'left' ? ['front', true] : ['front', false]);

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

// ── The village ──
function begin(S) {
  G.S = S; S.player.look = S.player.look || YOU_LOOKS.a; S.player.body = S.player.body || 'f'; S.player.awake = true;
  const d = M.doorOf(M.BUILDINGS[0]);
  G.you = { x: S.player.x || d.x, y: S.player.y || d.y + 20, dir: 'down', frame: 0, moving: false, target: null, step: 0 };
  const v = el('div'); v.id = 'village'; const cv = el('canvas'); v.appendChild(cv); document.body.appendChild(v);
  G.map = M.paint();
  hud();
  fit(); addEventListener('resize', fit);
  addEventListener('keydown', e => { G.keys[e.key.toLowerCase()] = true; if ((e.key === 'e' || e.key === ' ') && !G.busy) { e.preventDefault(); const r = nearest(48); if (r) talk(r.id); } });
  addEventListener('keyup', e => { G.keys[e.key.toLowerCase()] = false; });
  cv.addEventListener('pointerdown', e => {
    if (G.busy) return;
    const w = toWorld(e.clientX, e.clientY), hit = residentAt(w.x, w.y);
    if (hit) { const dd = Math.hypot(hit.x - G.you.x, hit.y - G.you.y); if (dd < 70) { talk(hit.id); return; } }
    G.you.target = { x: w.x, y: w.y };
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { stash(); save(); } });
  syncWalkers(true);
  G.last = performance.now(); requestAnimationFrame(frame);
  toast('Day ' + (Math.floor(S.t / Cal.DAY) + 1) + '. Walk with the arrows or tap; tap someone to talk.', 4000);
}
function stash() { G.S.player.x = Math.round(G.you.x); G.S.player.y = Math.round(G.you.y); }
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
  G.whenEl.innerHTML = ''; G.whenEl.append(document.createTextNode(`${a.dayName}, ${Cal.time(S.t)}`), el('small', null, `${S.ledger.coins} coins`));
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
  }
  if (saveNow) { stash(); save(); updateHud(); }
}
function walk(dt) {
  const Y = G.you, K = G.keys, sp = 90 * dt;
  let dx = (K.arrowright || K.d ? 1 : 0) - (K.arrowleft || K.a ? 1 : 0), dy = (K.arrowdown || K.s ? 1 : 0) - (K.arrowup || K.w ? 1 : 0);
  if (dx || dy) Y.target = null;
  else if (Y.target) { const tx = Y.target.x - Y.x, ty = Y.target.y - Y.y, d = Math.hypot(tx, ty); if (d < 3) Y.target = null; else { dx = tx / d; dy = ty / d; } }
  const len = Math.hypot(dx, dy);
  Y.moving = len > 0;
  if (!Y.moving) { Y.frame = 0; return; }
  dx /= len; dy /= len;
  const nx = Y.x + dx * sp, ny = Y.y + dy * sp;
  if (!M.solid(nx, Y.y)) Y.x = nx; else if (Y.target && Math.abs(dy) < 0.2) Y.target = null;
  if (!M.solid(Y.x, ny)) Y.y = ny; else if (Y.target && Math.abs(dx) < 0.2) Y.target = null;
  Y.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  Y.step += dt * 8; Y.frame = Math.floor(Y.step) % 4;
  const place = M.near(Y.x, Y.y);
  G.S.player.place = place || 'away';
  World.move(G.S, G.S.player.place);
}
// (where each resident is meant to be now, and their walk there: along the street, at a steady pace)
function syncWalkers(snap) {
  const S = G.S, here = World.here(S);
  for (const id in G.walkers) if (!here.find(r => r.id === id)) delete G.walkers[id];
  const count = {};
  for (const R of here) {
    const w = Sched.where(R, S.t), inc = S.planned.find(p => p.who === R.id && p.t <= S.t + 60);
    const place = w.doing === 'asleep' ? null : w.place;
    const key = place || 'home';
    count[key] = (count[key] || 0) + 1;
    const goal = place ? M.spot(place, count[key] - 1, place === 'cottages' ? R.home : null) : M.spot('cottages', 0, R.home);
    let W = G.walkers[R.id];
    if (!W) { W = G.walkers[R.id] = { id: R.id, x: goal.x, y: goal.y, place: key, path: [], dir: 'down', frame: 0, step: 0, asleep: !place }; continue; }
    W.asleep = !place && !W.path.length;
    if (snap) { W.x = goal.x; W.y = goal.y; W.path = []; W.place = key; continue; }
    if (W.place !== key) { const from = W.place === 'home' ? 'cottages' : W.place, to = place || 'cottages'; W.path = M.route(from, to).concat([goal]); W.place = key; }
    else if (!W.path.length && Math.hypot(W.x - goal.x, W.y - goal.y) > 2) W.path = [goal];
    void inc;
  }
}
function moveWalkers(dt) {
  const sp = 30 * Cal.SPEED * dt;
  for (const id in G.walkers) {
    const W = G.walkers[id];
    if (!W.path.length) { W.frame = 0; continue; }
    const p = W.path[0], dx = p.x - W.x, dy = p.y - W.y, d = Math.hypot(dx, dy);
    if (d <= sp) { W.x = p.x; W.y = p.y; W.path.shift(); }
    else { W.x += dx / d * sp; W.y += dy / d * sp; W.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'); }
    W.step += dt * 7; W.frame = Math.floor(W.step) % 4;
  }
}

// ── Drawing ──
function toWorld(cx, cy) { return { x: G.cam.x + cx * G.dpr / G.k, y: G.cam.y + cy * G.dpr / G.k }; }
function draw(now) {
  const cv = $('#village canvas'); if (!cv) return;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  const vw = cv.width / G.k, vh = cv.height / G.k;
  G.cam.x = Math.round(Math.max(0, Math.min(M.W - vw, G.you.x - vw / 2))); G.cam.y = Math.round(Math.max(0, Math.min(M.H - vh, G.you.y - vh / 2)));
  g.setTransform(G.k, 0, 0, G.k, -G.cam.x * G.k, -G.cam.y * G.k);
  g.fillStyle = '#2a3a24'; g.fillRect(G.cam.x, G.cam.y, vw, vh);
  g.drawImage(G.map, 0, 0);
  // (the cottages not yet repaired: boarded)
  for (const h of G.S.homes) if (!h.sound) { const b = M.BUILDINGS.find(x => x.id === h.id); if (b) { g.fillStyle = 'rgba(40,30,24,0.45)'; g.fillRect(b.x, b.y + b.h * 0.56, b.w, b.h * 0.44); g.fillStyle = '#6a4a30'; g.fillRect(b.door.x - 14, b.y + b.h - 30, 28, 4); g.fillRect(b.door.x - 14, b.y + b.h - 18, 28, 4); } }
  // people, back to front
  const S = G.S, list = [];
  for (const id in G.walkers) { const W = G.walkers[id]; if (W.asleep) continue; const c = Cast.get(id); list.push({ x: W.x, y: W.y, look: c.look, body: c.gender, dir: W.dir, frame: W.path.length ? W.frame : 0, pose: W.path.length ? 'walk' : 'stand', id }); }
  list.push({ x: G.you.x, y: G.you.y, look: S.player.look, body: S.player.body, dir: G.you.dir, frame: G.you.frame, pose: G.you.moving ? 'walk' : 'stand', you: true });
  list.sort((a, b) => a.y - b.y);
  const open = new Set(World.known(S).filter(I => I.culpritKnown).map(I => I.blamed || I.who));
  for (const p of list) {
    const [facing, flip] = faceOf(p.dir), s = sprite(p.look, p.body === 'm' ? 'm' : 'f', facing, flip, p.pose, p.frame);
    g.fillStyle = 'rgba(20,30,20,0.3)'; g.fillRect(Math.round(p.x - 9), Math.round(p.y - 2), 18, 4);
    g.drawImage(s.cv, Math.round(p.x - s.ax), Math.round(p.y - s.ay));
    if (p.id && open.has(p.id)) { g.fillStyle = '#c8443a'; g.fillRect(Math.round(p.x - 2), Math.round(p.y - 66), 4, 8); g.fillRect(Math.round(p.x - 2), Math.round(p.y - 56), 4, 3); }
  }
  M.night(g, Cal.at(S.t).minute, { x: G.cam.x, y: G.cam.y, w: vw, h: vh });
  // names of those near you
  g.font = '8px "Subbi Pixel", monospace'; g.textAlign = 'center';
  for (const p of list) if (p.id && Math.hypot(p.x - G.you.x, p.y - G.you.y) < 70) { const t = Cast.get(p.id).called; g.fillStyle = 'rgba(36,24,32,0.8)'; const w = g.measureText(t).width + 6; g.fillRect(Math.round(p.x - w / 2), Math.round(p.y - 76), Math.round(w), 10); g.fillStyle = '#fbf3e4'; g.fillText(t, Math.round(p.x), Math.round(p.y - 68)); }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
function residentAt(x, y) {
  let best = null, bd = 1e9;
  for (const id in G.walkers) { const W = G.walkers[id]; if (W.asleep) continue; if (x > W.x - 14 && x < W.x + 14 && y > W.y - 58 && y < W.y + 4) { const d = Math.abs(W.y - y); if (d < bd) { bd = d; best = W; } } }
  return best;
}
function nearest(r) {
  let best = null, bd = r;
  for (const id in G.walkers) { const W = G.walkers[id]; if (W.asleep) continue; const d = Math.hypot(W.x - G.you.x, W.y - G.you.y); if (d < bd) { bd = d; best = W; } }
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
  // (the evening reckoning: they come up to the manor)
  const d = M.PLACES.study; G.you.x = d.x + 30; G.you.y = d.y + 10; G.S.player.place = 'study';
  const W = G.walkers[id]; if (W) { W.x = d.x; W.y = d.y; W.path = []; W.asleep = false; }
  talk(id);
}
function toBed() {
  if (G.busy) return;
  const S = G.S, a = Cal.at(S.t);
  const wake = Cal.dayStart(S.t) + (a.hour >= 6 ? Cal.DAY : 0) + Cal.WAKE;
  S.player.awake = false;
  events(World.advance(S, wake - S.t));
  S.player.awake = true;
  const d = M.doorOf(M.BUILDINGS[0]); G.you.x = d.x; G.you.y = d.y + 20; G.you.dir = 'down';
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
