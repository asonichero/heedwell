// Heedwell — the close view: a spanking seen nearer, in the same pixels as the village but finer (adult proportions, the room behind,
// the furniture they're over). Side-on by default; from above if you'd rather (C).
// Yours comes with your hands on it: the whole of Subbi's correction (js/engine/correction.js), laid out down a panel beside the picture
// rather than under it, in the order you'd reach for things:
//   how they are       the bar (what this needs, and too much), the band they're in, and their colour when it's play (Colour? to ask)
//   your hand          Spank (a steady run) or Pause · One (a single smack) · Soothe · Cream
//   how                pace, and how hard, a step at a time
//   where on them      cheeks, sit spots or thighs; both sides, or the left or the right
//   with               your hand, or what's to hand and in their charter (once they're warm enough for it)
//   placed             across your lap, over the table, over the chair, or hands on their head (where there's one of those near)
//   clothes            the skirt or trousers, then what's under (bare, if their charter has it)
//   a count            as many as you say, a stroke a tap, and them counting; a missed count called out is one more
//   that's enough
// When their hand comes back, the panel asks what you'll do about it; yellow, in play, says why and what'd put it right.
// Keys: Space spank/pause · Enter one (or the next stroke) · S soothe · ←/→ pace · ↑/↓ how hard · 1–3 where · Q/E side · Tab with what ·
// C camera · Esc that's enough. Someone else's you can only watch, and walk away from.
//   G.close.open(sc, { controls }) · G.close.shut() · G.close.isOpen
(function (root) {
'use strict';
const IMPL = { hand: 'Hand', hairbrush: 'Hairbrush', spoon: 'Wooden spoon', paddle: 'Paddle', belt: 'Belt' };
const PROP = { lap: 'chair', case: 'table', chair: 'chair2', head: null }, SCALE = 4;
const AREAS = [['cheek', 'Cheeks'], ['sitspot', 'Sit spots'], ['thighs', 'Thighs']];
const SIDES = [['alt', 'Both'], ['L', 'Left'], ['R', 'Right']];
const PLACES = [['lap', 'otk', 'Across your lap'], ['case', 'table', 'Over the table'], ['chair', 'arm', 'Over the chair'], ['head', 'worktop', 'Hands on head']];
const PACE = x => x <= 0.75 ? 'Slow' : x <= 1.25 ? 'Steady' : x <= 1.75 ? 'Brisk' : 'Fast';
const HARD = x => x <= 0.75 ? 'Light' : x <= 1.0 ? 'Firm' : x <= 1.25 ? 'Hard' : 'Very hard';
const BAND = { composed: 'Composed', flinching: 'Flinching', struggling: 'Struggling', 'close to the edge of resistance': 'Close to the edge', 'past the edge of resistance': 'Past the edge', 'too harsh': 'Too harsh' };
const WHY = { fast: 'too fast', hard: 'too hard', implement: 'not that', much: 'it’s a lot' };
const COUNT_WARM = 0.5;

function createClose(G) {
  const h = G.ui.h;
  let sc = null, wrap = null, cv = null, ctx = null, dock = null, cap = null, controls = false, cam = 'side', raf = 0, lastDraw = 0, keyFn = null, last = 0;
  let F = null, nCount = 12;          // a count under way: { total, counted, pending, since, extra, missed, lost, sourLeft, q }
  const C = () => root.HeedCast.CAST;

  function open(scene, o) {
    shut();
    sc = scene; controls = !!(o && o.controls); cam = 'side'; F = null;
    G.ui.hold();
    cv = document.createElement('canvas'); ctx = cv.getContext('2d');
    cap = h('div', { class: 'cv-cap' });
    dock = h('div', { class: 'cv-dock' });
    wrap = h('div', { class: 'closeview' + (controls ? '' : ' watch') },
      h('div', { class: 'cv-head' }, h('span', { class: 'cv-title' }, title()), h('button', { class: 'chip', onclick: toggleCam, title: 'C' }, 'Camera'), controls ? null : h('button', { class: 'chip', onclick: shut, title: 'Esc' }, 'Walk away')),
      h('div', { class: 'cv-body' }, h('div', { class: 'cv-left' }, h('div', { class: 'cv-stage' }, cv), cap), dock));
    document.getElementById('ui').append(wrap);
    sc.onSay = (who, text) => said(who, text);
    sc.onHold = () => { cap.textContent = C()[sc.who].short + ' is past what they can bear, and isn’t saying the word.'; cap.className = 'cv-cap warn'; };
    keyFn = onKey;
    document.addEventListener('keydown', keyFn, true);
    draw(); loop();
  }
  function said(who, text) { if (!cap || !text) return; cap.textContent = (who === 'you' ? 'You' : C()[sc.who].short) + ': “' + text + '”'; cap.className = 'cv-cap ' + (who === 'you' ? 'you' : 'them'); }
  function title() { const n = C()[sc.who].short; return sc.by === 'you' ? n : (C()[sc.by] ? C()[sc.by].short : 'Someone') + ' and ' + n; }
  function toggleCam() { cam = cam === 'side' ? 'top' : 'side'; }
  function shut() {
    if (!wrap) return;
    cancelAnimationFrame(raf); wrap.remove(); document.removeEventListener('keydown', keyFn, true);
    if (sc) { sc.onSay = null; sc.onHold = null; }
    wrap = null; sc = null; F = null; G.ui.release();
  }
  function onKey(e) {
    if (!wrap) return;
    const stop = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.code === 'KeyC') { toggleCam(); stop(); return; }
    if (!controls) { if (['Escape', 'KeyE', 'Space'].includes(e.code)) { shut(); stop(); } return; }
    const c = sc.c; if (!c) return;
    const A = act();
    const k = {
      Space: () => F ? A.stroke() : A.run(), Enter: () => F ? A.stroke() : A.one(), KeyS: A.soothe,
      ArrowUp: () => A.step('strength', 0.25), ArrowDown: () => A.step('strength', -0.25), ArrowRight: () => A.step('pace', 0.25), ArrowLeft: () => A.step('pace', -0.25),
      Digit1: () => c.set({ area: 'cheek' }), Digit2: () => c.set({ area: 'sitspot' }), Digit3: () => c.set({ area: 'thighs' }),
      KeyQ: () => A.side(-1), KeyE: () => A.side(1), Tab: () => A.nextTool(), Escape: () => c.end(),
    }[e.code];
    if (k) { k(); stop(); draw(); }
  }

  // ── What the buttons do ──
  function act() {
    const c = sc.c, ch = G.s.residents[sc.who].charter;
    return {
      run: () => { if (c.st.soothe) c.set({ soothe: false }); if (c.st.cream) c.cream(false); c.run(); },
      one: () => { if (c.st.soothe) c.set({ soothe: false }); if (c.st.cream) c.cream(false); c.run(false); c.strike(); },
      soothe: () => c.set({ soothe: !c.st.soothe }),
      cream: () => { if (ch.bare) c.cream(!(c.st.cream || c.st.creamNext)); },
      step: (key, d) => { const lo = 0.5, hi = key === 'pace' ? 2 : 1.5; c.set({ [key]: Math.round(Math.min(hi, Math.max(lo, c.st[key] + d)) * 100) / 100 }); },
      side: d => { const i = SIDES.findIndex(s => s[0] === c.st.side); c.set({ side: SIDES[(i + d + 3) % 3][0] }); },
      nextTool: () => { const t = tools().filter(k => c.warmFor(k)); if (t.length < 2) return; const i = t.indexOf(c.st.implement); tool(t[(i + 1) % t.length]); },
      stroke: () => stroke(),
    };
  }
  const tools = () => { const ch = G.s.residents[sc.who].charter; return [...new Set(['hand'].concat(G.s.implements.filter(k => ch.implements.includes(k))))]; };
  const toolOk = k => (root.Correction.WHERE[k] || []).includes(sc.c.st.position);
  function tool(k) {
    const c = sc.c; if (c.st.act || !c.warmFor(k) || k === c.st.implement) return;
    if (toolOk(k)) c.implement(k);
    else { const near = G.discipline.spotsNear(sc), to = PLACES.find(p => (root.Correction.WHERE[k] || []).includes(p[1]) && near[p[0]]); if (to) { c.run(false); sc.wantMove = [to[1], k]; goMove(); } }
  }
  // (a move asked for mid-swing goes once that one's landed)
  function place(p) {
    const c = sc.c; if (c.st.act || p[1] === c.st.position) return;
    const k = (root.Correction.WHERE[c.st.implement] || []).includes(p[1]) ? c.st.implement : 'hand';
    c.run(false); sc.wantMove = [p[1], k]; goMove();
  }
  function goMove() { const c = sc.c; if (sc.wantMove && !c.swing) { c.move(sc.wantMove[0], sc.wantMove[1], { counted: false }); sc.wantMove = null; } }

  // ── A count: as many as you say, where they are, with what's in your hand; a stroke a tap, and them counting each one ──
  const R = () => Math.random();
  const V = () => sc.voice || (sc.voice = root.HeedVoice.make(sc.who, C()[sc.who], G.s.residents[sc.who].charter, {}));
  const free = () => { const c = sc.c, L = c.lights; return !F && c.st.phase === 'turn' && !c.st.ending && !c.st.word && !c.st.red && !c.covering && !c.st.act && (!L || L.color === 'green'); };
  function startCount() {
    const c = sc.c; if (!free() || c.warm < COUNT_WARM - 1e-9 || !c.count(true)) return;
    if (c.st.cream || c.st.creamNext) c.cream(false);
    c.set({ soothe: false });
    // (sour, some of them: a count gone missing on purpose, or said through their teeth; not once they've stopped fighting it)
    const sour = c.receptive ? 0 : C()[sc.who].resist === 'argues' ? 2 : C()[sc.who].resist === 'bargains' ? 1 : 0;
    F = { total: nCount, counted: 0, pending: null, since: 9, extra: 0, missed: 0, lost: 0, sourLeft: sour, q: [], next: false, hitsAt: c.hits, awaiting: false };
    speak('you', V().count('start', 0), 0);
  }
  function speak(who, text, after) { if (text && F) F.q.push({ who, text, t: after == null ? 0.35 : after }); }
  function stroke() {
    const c = sc.c; if (!F || F.counted >= F.total || F.awaiting) return;
    if (c.swing) { F.next = true; return; }
    if (c.strike()) F.awaiting = true;
  }
  // (each one as it lands: their count; or the one before caught up; or nothing, too much to keep track of; or, sour, no count at all)
  function counted() {
    const c = sc.c, v = V(), left = F.total - F.counted, d = c.distress();
    F.since = 0;
    if (F.pending) { F.pending = null; F.missed++; F.counted = Math.min(F.total, F.counted + 2); speak('them', v.count('late', F.counted, F.counted - 1)); }
    else if (F.sourLeft > 0 && R() < F.sourLeft / left) {
      F.sourLeft--;
      if (left > 1 && R() < 0.5) { F.pending = { sour: true }; speak('them', v.count('skip')); } else { F.counted++; speak('them', v.count('sour', F.counted)); }
    } else if (left > 1 && R() < Math.min(0.25, Math.max(0, (d - 0.9) * 0.4))) { F.lost++; F.pending = { lost: true }; speak('them', v.count('lost')); }
    else { F.counted++; speak('them', v.count(F.counted >= F.total ? 'last' : 'count', F.counted)); }
  }
  // (you call out the missed count: that one doesn't count, so it's one more)
  function callOut() {
    if (!F || !F.pending || F.since < 0.6) return;
    const m = F.pending; F.pending = null; F.total++; F.extra++;
    speak('you', V().count('remind'), 0); speak('them', V().count(m.sour ? 'remindedSour' : 'reminded'), 1.1);
  }
  function countStep(dt) {
    const c = sc.c; if (!F) return;
    F.since += dt;
    if (F.awaiting && c.hits > F.hitsAt) { F.awaiting = false; F.hitsAt = c.hits; counted(); }
    if (F.next && !c.swing) { F.next = false; stroke(); }
    if (F.q.length && (F.q[0].t -= dt) <= 0) { const x = F.q.shift(); said(x.who, x.text); }
    // (a missed count you let go by: they catch up on their own, after a moment)
    if (F.pending && F.since > 4 && !c.swing) { F.pending = null; F.missed++; F.counted++; speak('them', V().count('self', F.counted), 0); }
    if ((F.counted >= F.total && !c.swing && !F.q.length && F.since > 1.2) || c.st.word || c.st.red || c.st.ending || c.st.phase !== 'turn') { F = null; c.count(false); }
  }

  // ── The picture, and the panel as it stands ──
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!sc) return;
    const dt = Math.min(0.1, Math.max(0, ((t || 0) - last) / 1000)); last = t || 0;
    if (sc.resolved && !sc.closing) { sc.closing = true; setTimeout(() => { if (sc && sc.closing) shut(); }, 650); }
    if (!sc.c) return;
    countStep(dt); goMove();
    paint();
    if (!t || t - lastDraw > 180) { lastDraw = t || 0; draw(); }
  }
  function paint() {
    const room = G.maps[sc.map], o = { giver: sc.gl, who: sc.wl, st: sc.st, s: 3, build: 'close', gkey: sc.gkey, wkey: sc.wkey, room: { id: room.id, outdoor: room.outdoor, wall: room.wall } };
    const r = cam === 'side' ? root.Poses.scene(sc.kind, Object.assign(o, { s: SCALE, prop: PROP[sc.kind], backdrop: true })) : root.Poses.top(sc.kind === 'lap' ? 'lap' : 'case', Object.assign(o, { s: SCALE }));
    // the camera: framed on the two of them (held steady once found, so it doesn't jump as they kick), at 16:10
    const fw = r.canvas.width, fh = r.canvas.height;
    let view = [0, 0, fw, fh];
    if (r.bbox) {
      if (!sc.frame || sc.frameCam !== cam || sc.frameKind !== sc.kind) { const [x0, y0, x1, y1] = r.bbox, m = (cam === 'top' ? 4 : 10) * SCALE; sc.frame = cam === 'top' ? [x0 - m, y0 - m, x1 + m, y1 + m] : [x0 - m, y0 - m * 1.6, x1 + m, Math.min(fh, y1 + m * 0.6)]; sc.frameCam = cam; sc.frameKind = sc.kind; }
      let [x0, y0, x1, y1] = sc.frame, w = x1 - x0, h = y1 - y0;
      if (w / h < 1.6) { const nw = h * 1.6; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / 1.6; y0 -= (nh - h); h = nh; }
      x0 = Math.max(0, Math.min(fw - w, x0)); y0 = Math.max(0, Math.min(fh - h, y0));
      view = [Math.round(x0), Math.round(y0), Math.round(Math.min(w, fw)), Math.round(Math.min(h, fh))];
    }
    if (cv.width !== view[2] || cv.height !== view[3]) { cv.width = view[2]; cv.height = view[3]; }
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height);
    if (sc.flip && cam === 'side') { ctx.save(); ctx.translate(cv.width, 0); ctx.scale(-1, 1); ctx.drawImage(r.canvas, fw - view[0] - view[2], view[1], view[2], view[3], 0, 0, view[2], view[3]); ctx.restore(); }
    else ctx.drawImage(r.canvas, view[0], view[1], view[2], view[3], 0, 0, view[2], view[3]);
  }
  function meter() {
    const c = sc.c, H = root.HeedSim, w = sc.want, MAX = c.harshAt * 1.05;
    const lo = w && w.answer === 'spanking' ? H.BAND_CUTS[Math.max(0, w.band - 1)] : 0, hi = w && w.answer === 'spanking' ? H.BAND_CUTS[w.band] : 0.2;
    const pct = v => Math.min(100, v / MAX * 100) + '%';
    return h('div', { class: 'cv-meter', title: 'How much they’re feeling it. The light band is what this needs; the red line is too much.' },
      h('i', { class: 'band', style: `left:${pct(lo)};width:calc(${pct(hi)} - ${pct(lo)})` }), h('i', { class: 'harsh', style: `left:${pct(c.harshAt)}` }), h('b', { style: `width:${pct(c.distress())}` }));
  }
  // (a press acts on the way down: a mouse or a finger; Enter or Space on a focused button comes as a click with no detail)
  function press(fn) { fn(); draw(); }
  function draw() {
    if (!wrap || !sc || !sc.c) return;
    const c = sc.c, ch = G.s.residents[sc.who].charter, cl = c.clothes, kind = sc.wl.kind || (sc.wl.sex === 'm' ? 'trousers' : 'dress'), A = act();
    const b = (label, fn, o) => h('button', { class: 'chip' + (o && o.on ? ' on' : '') + (o && o.cls ? ' ' + o.cls : ''), onpointerdown: e => { if (e.button) return; e.preventDefault(); press(fn); }, onclick: e => { if (e.detail === 0) press(fn); }, disabled: !!(o && o.off), title: (o && o.key) || '' }, label);
    const sec = (label, ...kids) => h('div', { class: 'cv-sec' + (label ? '' : ' bare') }, label ? h('div', { class: 'cv-lab' }, label) : null, h('div', { class: 'cv-in' }, ...kids));
    const row = (...kids) => h('div', { class: 'cv-row' }, ...kids);
    const ph = c.phase(), band = BAND[c.band()] || c.band();
    // (built afresh only when something on it changes, so a press isn't lost to a redraw; the bar moves in place)
    const L0 = c.lights, sig = JSON.stringify([controls, !!sc.resolved, L0 && [L0.color, L0.why], c.st.running, c.st.soothe, c.st.cream, c.st.creamNext, c.st.pace, c.st.strength, c.st.area, c.st.side, c.st.implement, c.st.position,
      !!c.st.act, c.st.phase, !!c.st.ending, c.covering, cl.bottoms, cl.under, tools().map(k => c.warmFor(k)), c.warm >= COUNT_WARM, nCount, sc.wantMove, sc.kind, F && [F.counted, F.total, F.extra, !!F.pending, F.since >= 0.6, F.awaiting]]);
    const phase = ph.label.replace(/\{(\w+)\}/g, (m, w) => w.toLowerCase());
    if (sig === dock.sig) {
      const m = dock.querySelector('.cv-meter b'), bl = dock.querySelector('.cv-band'), pl = dock.querySelector('.cv-phase');
      if (m) m.style.width = Math.min(100, c.distress() / (c.harshAt * 1.05) * 100) + '%';
      if (bl && bl.textContent !== band) bl.textContent = band; if (pl && pl.textContent !== phase) pl.textContent = phase;
      return;
    }
    dock.sig = sig;
    const head = sec(null, meter(), row(h('span', { class: 'cv-band' }, band), h('span', { class: 'cv-phase' }, phase)));
    if (!controls) { dock.replaceChildren(head, h('p', { class: 'muted small' }, 'You’re watching. Walk away when you like.')); return; }
    if (sc.resolved) { dock.replaceChildren(head, h('p', { class: 'muted small' }, 'Over.')); return; }
    const L = c.lights, out = [head];
    if (L) out.push(sec(null, row(h('span', { class: 'cv-light ' + L.color }, L.color[0].toUpperCase() + L.color.slice(1)), b('Colour?', () => c.checkIn(), { key: 'Ask their colour' }))));
    const busy = !!c.st.act || c.st.phase !== 'turn' || !!c.st.ending;
    const enough = h('div', { class: 'cv-end' }, h('button', { class: 'primary', onclick: () => { if (F) { F = null; c.count(false); } c.end(); draw(); }, title: 'Esc' }, 'That’s enough'));
    // their hand back, or yellow: answered first, and the rest waits
    if (c.covering) {
      out.push(sec('Their hand’s come back over their seat', row(b('Tell them to move it', () => c.handDown(), { cls: 'big' }), b('Hold their wrist', () => c.takeHand(), { cls: 'big' }))));
      dock.replaceChildren(...out, enough); return;
    }
    if (L && L.color === 'yellow') {
      const fx = [];
      if (L.why === 'fast') fx.push(b('Slower', () => A.step('pace', -0.5), { cls: 'big' }));
      if (L.why === 'hard') fx.push(b('Lighter', () => A.step('strength', -0.25), { cls: 'big' }));
      if (L.why === 'implement') fx.push(b('Back to the hand', () => c.implement('hand'), { cls: 'big' }));
      if (L.why === 'much') fx.push(b('Soothe', () => c.set({ soothe: true }), { cls: 'big' }));
      out.push(sec('Yellow: ' + (WHY[L.why] || 'yellow'), h('p', { class: 'small' }, 'Put it right, and they’ll say green. Carry on as you were, and it’s red.'), row(...fx)));
    }
    if (F) {
      // a count under way: the stroke, calling out a missed one, and nothing else till it's done
      out.push(sec(IMPL[c.st.implement] + ', counted', h('div', { class: 'cv-count' }, F.counted + ' of ' + F.total + (F.extra ? ' (' + F.extra + ' added)' : '')),
        row(b('Stroke', stroke, { cls: 'go big', key: 'Space', off: F.counted >= F.total || F.awaiting }), b('Call out the count', callOut, { off: !F.pending || F.since < 0.6, key: 'No count: it doesn’t count, and it’s one more' }))));
      dock.replaceChildren(...out, enough); return;
    }
    out.push(sec('Your hand',
      row(b(c.st.running ? 'Pause' : 'Spank', A.run, { on: c.st.running, cls: 'go big', key: 'Space', off: busy }), b('One', A.one, { key: 'Enter', off: busy }),
        b('Soothe', A.soothe, { on: c.st.soothe, key: 'S', off: busy }), ch.bare ? b('Cream', A.cream, { on: c.st.cream || c.st.creamNext, key: 'Some cream on their marks', off: busy }) : null)));
    const stepper = (label, key, fmt, k1, k2) => h('div', { class: 'cv-step' }, h('span', { class: 'cv-lab' }, label),
      b('−', () => A.step(key, -0.25), { key: k1 }), h('span', { class: 'v' }, fmt(c.st[key])), b('+', () => A.step(key, 0.25), { key: k2 }));
    out.push(sec(null, row(stepper('Pace', 'pace', PACE, '←', '→'), stepper('How hard', 'strength', HARD, '↓', '↑'))));
    out.push(sec('Where', row(...AREAS.map(([v, l], i) => b(l, () => c.set({ area: v }), { on: c.st.area === v, key: String(i + 1) }))),
      row(...SIDES.map(([v, l]) => b(l, () => c.set({ side: v }), { on: c.st.side === v, key: 'Q / E' })))));
    out.push(sec('With', row(...tools().map(k => b(IMPL[k], () => tool(k), { on: c.st.implement === k, off: busy || !c.warmFor(k), key: c.warmFor(k) ? (toolOk(k) ? 'Into your hand (Tab)' : 'They’ll need moving for it') : 'Once they’re warm enough for it' })))));
    const near = G.discipline.spotsNear(sc);
    out.push(sec('Placed', row(...PLACES.filter(p => near[p[0]]).map(p => b(p[2], () => place(p), { on: c.st.position === p[1] || (sc.wantMove && sc.wantMove[0] === p[1]), off: busy })))));
    const bot = kind === 'trousers' ? ['Trousers down', 'Trousers up'] : ['Skirt up', 'Skirt down'];
    out.push(sec('Clothes', row(
      b(cl.bottoms === 'up' ? bot[0] : bot[1], () => c.dress({ bottoms: cl.bottoms === 'up' ? 'down' : 'up' }), { off: busy }),
      ch.bare ? b(cl.under === 'up' ? 'Underthings down' : 'Underthings up', () => c.dress({ under: cl.under === 'up' ? 'down' : 'up' }), { off: busy || (cl.under === 'up' && cl.bottoms === 'up') }) : null)));
    const ready = free() && c.warm >= COUNT_WARM - 1e-9;
    out.push(sec('A count', row(b('−', () => { nCount = Math.max(4, nCount - 2); }), h('span', { class: 'v' }, String(nCount)), b('+', () => { nCount = Math.min(30, nCount + 2); }),
      b('Count them', startCount, { off: !ready, key: ready ? 'A stroke at a time, and they count each one' : 'Once they’re warmed up' }))));
    dock.replaceChildren(...out, enough);
  }
  return { open, shut, get isOpen() { return !!wrap; }, get scene() { return sc; } };
}
root.HeedClose = { createClose };
})(window);
