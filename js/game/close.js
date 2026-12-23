// Heedwell — the close view: a spanking seen nearer, in the same pixels as the village but finer (adult proportions, the room behind,
// the furniture they're over). Side-on by default; from above if you'd rather (C). Yours comes with your hands on it: one smack or a
// steady run, softer or harder, slower or faster, what with (once they're warm enough for it), what's lowered, their hand when it comes
// back, and "that's enough". Someone else's you can only watch, and walk away from.
//   G.close.open(sc, { controls }) · G.close.shut() · G.close.isOpen
(function (root) {
'use strict';
const IMPL = { hand: 'Hand', hairbrush: 'Hairbrush', spoon: 'Spoon', paddle: 'Paddle', belt: 'Belt' };
const PROP = { lap: 'chair', case: 'table', chair: 'chair2', head: null };

function createClose(G) {
  const h = G.ui.h;
  let sc = null, wrap = null, cv = null, ctx = null, bar = null, cap = null, controls = false, cam = 'side', raf = 0, lastDraw = 0, keyFn = null;
  const C = () => root.HeedCast.CAST;

  function open(scene, o) {
    shut();
    sc = scene; controls = !!(o && o.controls); cam = 'side';
    G.ui.hold();
    cv = document.createElement('canvas'); ctx = cv.getContext('2d');
    cap = h('div', { class: 'cv-cap' });
    bar = h('div', { class: 'cv-bar' });
    wrap = h('div', { class: 'closeview' + (controls ? '' : ' watch') },
      h('div', { class: 'cv-head' }, h('span', { class: 'cv-title' }, title()), h('button', { class: 'chip', onclick: toggleCam, title: 'C' }, 'Camera'), controls ? null : h('button', { class: 'chip', onclick: shut, title: 'Esc' }, 'Walk away')),
      h('div', { class: 'cv-stage' }, cv), cap, h('div', { class: 'cv-meter' }, h('i', { class: 'band' }), h('i', { class: 'harsh' }), h('b')), bar);
    document.getElementById('ui').append(wrap);
    sc.onSay = (who, text) => { cap.textContent = (who === 'you' ? 'You' : C()[sc.who].short) + ': “' + text + '”'; cap.className = 'cv-cap ' + (who === 'you' ? 'you' : 'them'); };
    sc.onHold = () => { cap.textContent = C()[sc.who].short + ' is past what they can bear, and isn’t saying the word.'; cap.className = 'cv-cap warn'; };
    keyFn = e => {
      if (!wrap) return;
      if (e.code === 'KeyC') { toggleCam(); e.preventDefault(); e.stopPropagation(); return; }
      if (!controls) { if (['Escape', 'KeyE', 'Space'].includes(e.code)) { shut(); e.preventDefault(); e.stopPropagation(); } return; }
      const c = sc.c; if (!c) return;
      const k = { Space: () => c.strike(), KeyR: () => c.run(), ArrowUp: () => c.set({ strength: c.st.strength + 0.1 }), ArrowDown: () => c.set({ strength: c.st.strength - 0.1 }), ArrowRight: () => c.set({ pace: c.st.pace + 0.15 }), ArrowLeft: () => c.set({ pace: c.st.pace - 0.15 }), Escape: () => c.end() }[e.code];
      if (k) { k(); e.preventDefault(); e.stopPropagation(); }
    };
    document.addEventListener('keydown', keyFn, true);
    loop();
  }
  function title() { const n = C()[sc.who].short; return sc.by === 'you' ? n : (C()[sc.by] ? C()[sc.by].short : 'Someone') + ' and ' + n; }
  function toggleCam() { cam = cam === 'side' ? 'top' : 'side'; }
  function shut() {
    if (!wrap) return;
    cancelAnimationFrame(raf); wrap.remove(); document.removeEventListener('keydown', keyFn, true);
    if (sc) { sc.onSay = null; sc.onHold = null; }
    wrap = null; sc = null; G.ui.release();
  }
  // the picture, and the buttons as they stand
  function loop(t) {
    raf = requestAnimationFrame(loop);
    if (!sc) return;
    if (sc.resolved && !sc.closing) { sc.closing = true; setTimeout(() => { if (sc && sc.closing) shut(); }, 650); }
    if (!sc.c) return;
    paint();
    if (!t || t - lastDraw > 180) { lastDraw = t || 0; buttons(); meter(); }
  }
  function paint() {
    const room = G.maps[sc.map], o = { giver: sc.gl, who: sc.wl, st: sc.st, s: 3, build: 'close', gkey: sc.gkey, wkey: sc.wkey, room: { id: room.id, outdoor: room.outdoor, wall: room.wall } };
    const r = cam === 'side' ? root.Poses.scene(sc.kind, Object.assign(o, { prop: PROP[sc.kind], backdrop: true })) : root.Poses.top(sc.kind === 'lap' ? 'lap' : 'case', o);
    if (cv.width !== r.canvas.width || cv.height !== r.canvas.height) { cv.width = r.canvas.width; cv.height = r.canvas.height; }
    ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, cv.width, cv.height);
    if (sc.flip && cam === 'side') { ctx.save(); ctx.translate(cv.width, 0); ctx.scale(-1, 1); ctx.drawImage(r.canvas, 0, 0); ctx.restore(); } else ctx.drawImage(r.canvas, 0, 0);
  }
  function meter() {
    const m = wrap.querySelector('.cv-meter'), c = sc.c, H = root.HeedSim, w = sc.want;
    const lo = w && w.answer === 'spanking' ? H.BAND_CUTS[Math.max(0, w.band - 1)] : 0, hi = w && w.answer === 'spanking' ? H.BAND_CUTS[w.band] : 0.2;
    const pct = v => Math.min(100, v / 1.0 * 100) + '%';
    m.querySelector('.band').style.cssText = `left:${pct(lo)};width:calc(${pct(hi)} - ${pct(lo)})`;
    m.querySelector('.harsh').style.left = pct(c.harshAt);
    m.querySelector('b').style.width = pct(c.distress());
    m.title = 'How much they’re feeling it. The light band is what this needs; the red line is too much.';
  }
  function buttons() {
    const c = sc.c, b = (label, fn, o) => h('button', Object.assign({ class: 'chip' + (o && o.on ? ' on' : ''), onclick: () => { fn(); buttons(); }, disabled: o && o.off, title: o && o.key }), label);
    if (!controls) { bar.replaceChildren(h('span', { class: 'muted small' }, 'You’re watching. ' + (c.phase ? c.phase() : ''))); return; }
    if (sc.resolved) { bar.replaceChildren(h('span', { class: 'muted small' }, 'Over.')); return; }
    const ch = G.s.residents[sc.who].charter, cl = c.clothes, kind = sc.wl.kind || (sc.wl.sex === 'm' ? 'trousers' : 'dress');
    const rows = [];
    if (c.covering) rows.push(h('div', { class: 'row' }, h('span', { class: 'small' }, 'Their hand’s come back over their seat.'), b('Move your hand', () => c.handDown()), b('Hold it out of the way', () => c.takeHand())));
    rows.push(h('div', { class: 'row' },
      b('Smack', () => c.strike(), { key: 'Space' }), b(c.st.running ? 'Pause' : 'Keep going', () => c.run(), { on: c.st.running, key: 'R' }),
      b('Softer', () => c.set({ strength: c.st.strength - 0.1 }), { key: '↓' }), b('Harder', () => c.set({ strength: c.st.strength + 0.1 }), { key: '↑' }),
      b('Slower', () => c.set({ pace: c.st.pace - 0.15 }), { key: '←' }), b('Faster', () => c.set({ pace: c.st.pace + 0.15 }), { key: '→' }),
      b('Rub', () => c.set({ soothe: !c.st.soothe }), { on: c.st.soothe })));
    const owned = [...new Set(['hand'].concat(G.s.implements.filter(k => ch.implements.includes(k))))];
    rows.push(h('div', { class: 'row' }, owned.map(k => b(IMPL[k], () => c.implement(k), { on: c.st.implement === k, off: !c.implements().includes(k) || !c.warmFor(k), key: c.warmFor(k) ? null : 'Not warm enough for that yet' })),
      h('span', { class: 'sep' }),
      b(kind === 'trousers' ? (cl.bottoms === 'down' ? 'Trousers up' : 'Trousers down') : (cl.bottoms === 'down' ? 'Skirt down' : 'Skirt up'), () => c.dress({ bottoms: cl.bottoms === 'down' ? 'up' : 'down' })),
      ch.bare ? b(cl.under === 'down' ? 'Underthings up' : 'Bare', () => c.dress({ under: cl.under === 'down' ? 'up' : 'down' })) : null,
      h('span', { class: 'sep' }), h('button', { class: 'primary', onclick: () => c.end(), title: 'Esc' }, 'That’s enough')));
    bar.replaceChildren(...rows);
  }
  return { open, shut, get isOpen() { return !!wrap; }, get scene() { return sc; } };
}
root.HeedClose = { createClose };
})(window);
