// Heedwell — starting up, the title, walking about (keys, or the pad on a touch screen), doors in and out, what's in front of you, and
// the loop that runs the clock and draws the frame.
(function (root) {
'use strict';
const H = root.HeedSim, W = root.HeedWorld, CAST = root.HeedCast, T = 16;
const $ = s => document.querySelector(s);
const PLAYER_LOOKS = {
  a: { sex: 'f', skin: '#e6c6a8', hair: '#6a5a52', hairStyle: 'chignon', eyes: '#5a4a3a', lips: '#a86a6a', top: '#5c3a56', bottom: '#4a3442', kind: 'dress', shoes: '#1c1618' },
  b: { sex: 'm', skin: '#dcb48e', hair: '#4e4640', hairStyle: 'short', eyes: '#4a4a3a', lips: '#a87a6a', top: '#f0ece2', bottom: '#5a4128', kind: 'trousers', shoes: '#2a1d14', beard: 'stubble' },
};
const SETTINGS_KEY = 'heedwell:settings';

const G = root.G = { paused: true, clock: 0, settings: Object.assign({ sound: true }, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')) };

function boot() {
  G.maps = root.HeedMaps.build();
  G.ui = root.HeedUI.createUI(G);
  G.title = true;
  // a world for the title's backdrop (a game not yet begun)
  G.s = H.newGame({ mix: 'everyone', seed: 7 }); G.s.min = 11 * 60;
  setupGame();
  G.player.map = 'village'; G.player.x = 52 * T; G.player.y = 44 * T;
  G.render = root.HeedRender.createRenderer($('#view'), G);
  G.flows = root.HeedFlows.createFlows(G);
  G.discipline = root.HeedDiscipline.createDiscipline(G);
  G.close = root.HeedClose.createClose(G);
  input();
  requestAnimationFrame(loop);
  title();
  root.done = true;
}

function setupGame() {
  const look = PLAYER_LOOKS[G.s.you.looks] || PLAYER_LOOKS.a;
  G.player = { map: 'manor', x: 0, y: 0, dir: 'down', step: 0, moving: false, look, sheet: root.Figure.sheet(look) };
  const p = G.s.you.pos;
  if (p && G.maps[p.map]) Object.assign(G.player, { map: p.map, x: p.x, y: p.y });
  else putAt('manor', G.maps.manor.spots.study);
  G.world = root.HeedWorld2.createWorld(G);
  G.world.placeAll();
  G.seen = new Set();
  refreshBuildings();
}
function putAt(map, t) { G.player.map = map; G.player.x = t[0] * T + 8; G.player.y = t[1] * T + 11; }
// A mended cottage: its door opens, the painted house loses its holes.
function refreshBuildings() {
  const V = G.maps.village;
  for (const b of V.buildings) {
    const derelict = G.s.houses[b.id] ? G.s.houses[b.id].derelict : !!b.spec.derelict;
    if (!!b.spec.derelict === derelict && b._painted) continue;
    b.spec.derelict = derelict; b._painted = true;
    const s = root.Buildings.make(b.spec), it = V.items.find(i => i.building === b.id);
    if (it) { it.img = s.img; it.lit = derelict ? null : s.lit; }
    V.doors = V.doors.filter(d => d.to !== b.id);
    if (!derelict && b.door) V.doors.push({ tx: b.door[0], ty: b.door[1], to: b.id });
  }
}
G.refreshBuildings = refreshBuildings;

// ── The title, and a new game ──
function title() {
  const UI = G.ui, h = UI.h, saved = H.load();
  document.body.classList.add('titled');
  const st = { mix: 'everyone', looks: 'a', title: 'Madam', adult: false };
  const p = UI.panel('Heedwell', api => {
    const draw = () => api.set(
      h('p', { class: 'lede' }, 'A manor village, and its residents: fairytale and nursery-rhyme folk, all grown (eighteen to twenty-five), each come of their own free will, each with a signed charter and a word that stops anything at once.'),
      h('p', { class: 'muted' }, 'You keep order here. When someone breaks the village’s rules you find out, you hear them out, and you decide: let it go, a warning, or a spanking and what follows. Then you see to them after. Fairly, and they settle. Unfairly, and they leave.'),
      saved ? h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { p.close(); start(saved); } }, 'Carry on (' + H.dayName(saved.day) + ', day ' + saved.day + ')')) : null,
      h('h3', {}, 'A new game'),
      h('div', { class: 'field' }, h('span', {}, 'Who lives here'), h('div', { class: 'chips' }, [['everyone', 'Everyone'], ['women', 'Women only'], ['men', 'Men only']].map(([k, l]) => h('button', { class: 'chip' + (st.mix === k ? ' on' : ''), onclick: () => { st.mix = k; draw(); } }, l)))),
      h('p', { class: 'muted small' }, 'You begin with ' + CAST.TRIOS[st.mix].map(id => CAST.CAST[id].name).join(', ') + '.'),
      h('div', { class: 'field' }, h('span', {}, 'You'), h('div', { class: 'chips' }, [['a', 'A woman in her forties'], ['b', 'A man in his forties']].map(([k, l]) => h('button', { class: 'chip' + (st.looks === k ? ' on' : ''), onclick: () => { st.looks = k; st.title = k === 'a' ? 'Madam' : 'Sir'; draw(); } }, l)))),
      h('div', { class: 'field' }, h('span', {}, 'They call you'), h('input', { value: st.title, maxlength: 20, oninput: e => { st.title = e.target.value || (st.looks === 'a' ? 'Madam' : 'Sir'); } })),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: st.adult, onchange: e => { st.adult = e.target.checked; draw(); } }), ' I am an adult, and I understand this game is about consensual spanking between adults.'),
      h('div', { class: 'row' }, h('button', { class: 'primary', disabled: !st.adult, onclick: () => { p.close(); start(null, st); } }, 'Begin')));
    draw();
  }, { noClose: true, wide: true });
}
async function start(saved, opts) {
  document.body.classList.remove('titled');
  G.title = false;
  G.s = saved || H.newGame({ mix: opts.mix, looks: opts.looks, title: opts.title, seed: (Math.random() * 1e9) | 0 });
  setupGame();
  G.lastHour = Math.floor(G.s.min / 60);
  if (!saved) {
    const UI = G.ui, names = Object.keys(G.s.residents).map(id => CAST.CAST[id].short);
    await UI.say(null, 'Heedwell is yours: the manor, the green, the trades, the cottages, and the people in them.');
    await UI.say(null, names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + ' are already here. Their charters are on the desk in your study: what they’ve agreed to, and the word each of them can say to stop anything.');
    await UI.say(null, 'Walk with the arrow keys or WASD (or the pad on a touch screen). E or Space to talk, look or use. The day runs while you walk and stands still while you talk. Curfew is at ten; the bell goes at half past nine.');
    await UI.say(null, 'Something will go wrong soon enough. Keep your eyes open.');
  }
  save();
}
function save() { G.s.you.pos = { map: G.player.map, x: G.player.x, y: G.player.y }; H.save(G.s); }
G.save = save;
G.afterSleep = () => { G.world.placeAll(); putAt('manor', G.maps.manor.spots.bed); G.player.dir = 'down'; G.carry = 0; G.seen = new Set(); save(); };
// Send for someone: they come to the study, and the hearing is held there.
G.sendFor = async inc => { if (G.player.map !== 'manor') putAt('manor', G.maps.manor.spots.hearing); await G.ui.say(null, 'You send for ' + CAST.CAST[inc.who].short + ', and they come to the hearing room.'); await G.flows.hearing(inc, inc.who); };

// ── Input ──
const keys = new Set();
function input() {
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT') return;
    keys.add(e.code);
    if (!G.paused && !G.title && ['KeyE', 'Space', 'Enter'].includes(e.code)) { e.preventDefault(); act(); }
    if (!G.paused && !G.title && e.code === 'KeyM') { G.flows.study(); }
    if (e.code.startsWith('Arrow')) e.preventDefault();
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  // the touch pad
  for (const b of document.querySelectorAll('[data-pad]')) {
    const k = b.dataset.pad, on = e => { e.preventDefault(); keys.add(k); }, off = e => { e.preventDefault(); keys.delete(k); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointerleave', off); b.addEventListener('pointercancel', off);
  }
  $('#btn-act').addEventListener('click', () => { if (!G.paused && !G.title) act(); });
  $('#btn-study').addEventListener('click', () => { if (!G.paused && !G.title) G.flows.study(); });
  $('#btn-sound').addEventListener('click', () => { G.settings.sound = !G.settings.sound; localStorage.setItem(SETTINGS_KEY, JSON.stringify(G.settings)); $('#btn-sound').textContent = G.settings.sound ? '♪' : '♪̸'; });
}
const dirKeys = () => {
  let dx = 0, dy = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx--; if (keys.has('ArrowRight') || keys.has('KeyD')) dx++;
  if (keys.has('ArrowUp') || keys.has('KeyW')) dy--; if (keys.has('ArrowDown') || keys.has('KeyS')) dy++;
  return [dx, dy];
};

// ── Moving ──
const SPEED = 4.6 * T;
function blockedAt(m, x, y) { const tx = Math.floor(x / T), ty = Math.floor(y / T); return !root.HeedMaps.walkable(m, tx, ty); }
function footBlocked(m, x, y) { return blockedAt(m, x - 5, y - 3) || blockedAt(m, x + 5, y - 3) || blockedAt(m, x - 5, y + 2) || blockedAt(m, x + 5, y + 2); }
function move(dt) {
  const P = G.player, m = G.maps[P.map];
  let [dx, dy] = dirKeys();
  P.moving = !!(dx || dy);
  if (!P.moving) { P.step = 0; return; }
  if (dx && dy) { dx *= 0.7071; dy *= 0.7071; }
  P.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
  const v = SPEED * dt;
  // doors: walking up into one goes in; walking down onto a room's way out goes out
  const tx = Math.floor(P.x / T), ty = Math.floor(P.y / T);
  if (m.id === 'village' && dy < 0) { const d = m.doors.find(d => d.tx === tx && d.ty === ty); if (d && blockedAt(m, P.x, P.y - T)) return enter(d.to); }
  if (m.exit && dy > 0 && ty >= m.exit[1] - 1 && (tx === m.exit[0] || tx === m.exit[0] + 1) && P.y + v + 3 >= m.exit[1] * T) return leave();
  const nx = P.x + dx * v, ny = P.y + dy * v;
  if (!footBlocked(m, nx, P.y)) P.x = nx; else if (dx && !dy) nudge(m, dx, 0, v);
  if (!footBlocked(m, P.x, ny)) P.y = ny; else if (dy && !dx) nudge(m, 0, dy, v);
  P.step += dt * 8;
}
// Sliding round a corner: if the way ahead is blocked but a little to one side isn't, slip that way.
function nudge(m, dx, dy, v) {
  const P = G.player;
  for (const s of [1, -1]) { const ox = dy ? s * 6 : 0, oy = dx ? s * 6 : 0; if (!footBlocked(m, P.x + ox + dx * v, P.y + oy + dy * v)) { P.x += Math.sign(ox) * v * 0.8; P.y += Math.sign(oy) * v * 0.8; return; } }
}
function enter(id) {
  const m = G.maps[id]; if (!m || !m.exit) return;
  fade(() => { putAt(id, [m.exit[0], m.exit[1] - 1]); G.player.x += 8; G.player.dir = 'up'; });
}
function leave() {
  const m = G.maps[G.player.map], out = m.outside || G.maps.village.spots.green;
  fade(() => { putAt('village', [out[0], out[1]]); G.player.dir = 'down'; G.player.y += 4; });
}
function fade(fn) { const f = $('#fade'); f.classList.add('on'); G.paused = true; setTimeout(() => { fn(); keys.clear(); setTimeout(() => { f.classList.remove('on'); G.paused = G.ui.busy(); }, 60); }, 160); }

// ── What's in front of you ──
const FIXTURES = [
  { map: 'manor', spot: 'desk', label: 'Sit at the desk (your study)', go: () => G.flows.study() },
  { map: 'manor', spot: 'bed', label: 'Go to bed', go: () => G.flows.sleep() },
];
function facing() {
  const P = G.player, m = G.maps[P.map], fx = P.x + ({ left: -12, right: 12 }[P.dir] || 0), fy = P.y + ({ up: -12, down: 12 }[P.dir] || 0);
  // someone there
  let best = null, bd = 18;
  for (const a of Object.values(G.world.actors)) { if (a.map !== P.map) continue; const d = Math.hypot(a.x - fx, a.y - fy); if (d < bd) { bd = d; best = a; } }
  const sc = G.discipline.near(fx, fy, P.map); if (sc) return { kind: 'scene', sc, label: 'Look closer' };
  if (best && (best.pinned || best.pose)) return { kind: 'note', label: CAST.CAST[best.id].short + (best.pose && best.pose.kind === 'corner' ? ' is in the corner.' : best.pose && best.pose.kind === 'lines' ? ' is doing lines.' : ' is busy.') };
  if (best) return { kind: 'person', id: best.id, label: 'Talk to ' + CAST.CAST[best.id].short };
  // evidence
  for (const ev of evidenceHere()) if (Math.hypot(ev.x - P.x, ev.y - P.y) < 22) return { kind: 'evidence', ev, label: 'Look closer' };
  // a fixture
  const tx = Math.floor(P.x / T), ty = Math.floor(P.y / T);
  for (const f of FIXTURES) { if (f.map !== P.map) continue; const s = m.spots[f.spot]; if (s && Math.abs(s[0] - tx) <= 1 && Math.abs(s[1] - ty) <= 1) return { kind: 'fixture', f, label: f.label }; }
  // a door
  if (m.id === 'village') {
    const d = m.doors.find(d => d.tx === tx && d.ty === ty); if (d) return { kind: 'door', d, label: 'Go into ' + G.maps[d.to].name.replace(/^The /, 'the ') };
    const b = m.buildings.find(b => b.door && b.door[0] === tx && b.door[1] === ty && b.spec.derelict); if (b) return { kind: 'note', label: b.name + ': falling down. (Mend it from your study.)' };
  }
  return null;
}
function act() {
  const f = facing(); if (!f) return;
  if (f.kind === 'person') G.flows.talk(f.id);
  else if (f.kind === 'evidence') { const inc = H.discover(G.s, f.ev.id, 'evidence'); if (inc) G.ui.say(null, 'You find ' + inc.evidence + '. ' + (inc.who ? 'It has ' + CAST.CAST[inc.who].short + ' all over it.' : '')); }
  else if (f.kind === 'scene') G.close.open(f.sc, { controls: false });
  else if (f.kind === 'fixture') f.f.go();
  else if (f.kind === 'door') enter(f.d.to);
}
// Evidence of a breach, lying where it happened, for a while after (design doc, "Finding out").
function evidenceHere() {
  const s = G.s, m = G.maps[G.player.map], now = H.now(s), out = [];
  for (const i of s.incidents) {
    if (i.status !== 'open' || now >= i.until || now < i.day * 1440 + i.min + 45) continue;
    const at = G.maps[i.at] ? i.at : 'village'; if (at !== m.id) continue;
    let t = m.spots[i.spot]; if (!t) { const st = Object.values(m.spots); t = st[i.id % st.length]; }
    if (!t) continue;
    out.push({ id: i.id, x: t[0] * T + 8 + ((i.id * 7) % 9) - 4, y: t[1] * T + 6 });
  }
  return out;
}
G.evidenceHere = evidenceHere;
// Seen in the act: someone mid-breach, near you, in sight.
G.saw = a => a.map === G.player.map && Math.hypot(a.x - G.player.x, a.y - G.player.y) < 7 * T;

// ── The loop ──
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - last) / 1000); last = now; G.clock += dt;
  if (!G.paused && !G.title) {
    move(dt);
    const events = G.world.tick(dt);
    for (const e of events) if (e.kind === 'dealt' && G.world.actors[e.inc.who] && G.world.actors[e.inc.who].map === G.player.map && !G.discipline.busy()) G.discipline.enact(e.by, e.inc.who, e.inc).then(o => { e.inc.dealt.peak = o.peak; });
    G.world.update(dt);
    watch();
    const f = facing(); G.ui.prompt(f ? (f.kind === 'note' ? f.label : 'E · ' + f.label) : null);
  } else if (G.title) { G.world.update(dt); G.player.x = 52 * T + Math.sin(G.clock * 0.05) * 120; G.ui.prompt(null); }
  else G.ui.prompt(null);
  if (!G.title) G.discipline.tick(dt);
  G.render.draw(G.clock);
  if (!G.title) G.ui.hud();
}
// Things that happen as the day goes: what you see, the bell, curfew, the night.
function watch() {
  const s = G.s;
  for (const a of Object.values(G.world.actors)) if (a.doing === 'incident' && a.inc && !G.seen.has(a.inc) && G.saw(a)) {
    G.seen.add(a.inc); const inc = H.discover(s, a.inc, 'act'); if (inc) G.ui.toast('You see it: ' + inc.text + '.', 'incident');
  }
  const hour = Math.floor(s.min / 60);
  if (hour !== G.lastHour) {
    G.lastHour = hour;
    if (hour === 22) G.ui.toast('Curfew. Everyone should be home.', 'warn');
    save();
  }
  if (s.min >= W.BELL && !G.rangDay) { G.rangDay = s.day; G.ui.toast('The curfew bell rings across the village: half an hour.', 'warn'); }
  if (G.rangDay && G.rangDay !== s.day && s.min < W.BELL) G.rangDay = 0;
  if (s.min >= 26 * 60) G.flows.sleep(true);
}

addEventListener('load', boot);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})(window);
