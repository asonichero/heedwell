// Heedwell — the spanking itself, on birchwood's Starlight stage (3D, the engine's pain and distress model): a meter shows how far
// they've been brought against the band the breach needs; you smack, run, soften or harden, and end it. Past what they can bear they
// call their word (it stops at once) or, if one more call would send them away and they want to stay, hold on, and it shows.
//   G.scene.run(id, set, inc) → Promise<{ peak, tooHarsh, word, heldBack, smacks }>
//   G.scene.tableau(kind, id, caption) → a moment after (held, warm words, corner time), on the same stage
(function (root) {
'use strict';
const H = root.HeedSim;
const SCALE = 1.7;

function createScene(G) {
  const UI = G.ui, h = UI.h, C = root.HeedCast.CAST;
  const view = document.getElementById('stage'), dock = document.getElementById('stagedock');
  let stage = null, failed = false;
  function ensure() {
    if (stage || failed) return stage;
    try { stage = root.FairyShoeScene.createStage(view, { onGLProblem: msg => UI.toast(msg, 'warn') }); }
    catch (e) { failed = true; console.warn('3D stage unavailable', e); }
    return stage;
  }
  const keeper = () => root.HeedBodies.keeper(G.s.you.looks === 'b' ? 'b' : 'a');
  function show(on) { document.body.classList.toggle('staged', on); if (stage) stage.resize(); }

  function run(id, set, inc) {
    return new Promise(resolve => {
      UI.hold();
      const r = G.s.residents[id], c = C[id], want = H.deserved(G.s, inc);
      show(true);
      const st = ensure();
      const out = { peak: 0, tooHarsh: false, word: false, heldBack: false, smacks: 0 };
      if (!st) { // no 3D: a plain count instead, the same model in numbers
        return fallback(id, set, want, out, v => { show(false); UI.release(); resolve(v); });
      }
      const ses = st.begin({ giver: keeper(), subject: root.HeedBodies.spec(id), subjectId: id, position: set.position, implement: set.engineImplement, layers: set.layers, pain: { ...c.pain }, composure: r.stats.com, stats: { ...r.stats } });
      st.setCamera('overview');
      if (root.FairyShoeScene.Sound) root.FairyShoeScene.Sound.set(G.settings.sound);
      // the meter: the shaded band is what it needs; the tick is the edge of what they can bear
      const lo = want.answer === 'spanking' ? (want.band ? H.BAND_CUTS[want.band - 1] : 0) : 0, hi = want.answer === 'spanking' ? H.BAND_CUTS[want.band] : H.BAND_CUTS[0];
      const fill = h('i', {}), meter = h('div', { class: 'meter' }, h('span', { class: 'want', style: `left:${lo / SCALE * 100}%;width:${(hi - lo) / SCALE * 100}%` }), fill, h('span', { class: 'edge', style: `left:${1 / SCALE * 100}%` }));
      const reading = h('div', { class: 'rd' }), info = h('div', { class: 'hint' }, 'Space smacks. The shaded band is what you judged it needs.');
      const smack = h('button', { class: 'big', onclick: () => ses.smack() }, 'Smack');
      const runB = h('button', { onclick: () => { if (ses.running) ses.stop(); else ses.run(); } }, 'Run');
      const softer = h('button', { onclick: () => { ses.stepStrength(-1); sync(); } }, 'Softer'), harder = h('button', { onclick: () => { ses.stepStrength(1); sync(); } }, 'Harder');
      const slower = h('button', { onclick: () => { ses.stepPace(-1); sync(); } }, 'Slower'), faster = h('button', { onclick: () => { ses.stepPace(1); sync(); } }, 'Faster');
      const cam = h('button', { title: 'Camera', onclick: () => { const cams = root.FairyShoeScene.CAMERAS.map(c => c[0]); const i = cams.indexOf(st.cameraMode); st.setCamera(cams[(i + 1) % cams.length]); } }, '◎');
      const end = h('button', { class: 'primary', onclick: () => finish() }, 'That’s enough');
      const say = h('div', { class: 'saying' });
      dock.replaceChildren(h('div', { class: 'scard' }, h('div', { class: 'sname' }, c.name, h('small', {}, ' · word: “' + r.charter.word + '”')), reading, meter, info, say,
        h('div', { class: 'srow' }, slower, faster, softer, harder, cam), h('div', { class: 'srow' }, runB, smack), end));
      const sync = () => { softer.disabled = ses.strengthMult <= root.FairyShoeScene.STRENGTH[0]; harder.disabled = ses.strengthMult >= root.FairyShoeScene.STRENGTH.at(-1); slower.disabled = ses.pace <= root.FairyShoeScene.PACE[0]; faster.disabled = ses.pace >= root.FairyShoeScene.PACE.at(-1); };
      sync();
      let strained = false, last = 0;
      ses.onChange = () => {
        const now = performance.now(); if (now - last < 60) return; last = now;
        const d = ses.distress();
        out.peak = Math.max(out.peak, ses.st.peak || d); out.smacks = ses.st.smacks; out.tooHarsh = !!ses.st.tooHarsh;
        fill.style.width = Math.min(100, d / SCALE * 100) + '%';
        fill.style.background = d < 0.3 ? '#6b9e5a' : d < 0.6 ? '#b4a24a' : d < 0.9 ? '#c8803c' : d < 1.2 ? '#c24a3a' : '#7a1f1f';
        reading.textContent = (ses.band ? String(ses.band()) : '') + ' · ' + ses.st.smacks + (ses.st.smacks === 1 ? ' smack' : ' smacks');
        const can = ses.canStrike(); smack.disabled = !can || ses.running; runB.textContent = ses.running ? 'Stop' : 'Run'; runB.disabled = !can && !ses.running;
        if (!strained) {
          const u = H.underStrain(G.s, id, d, out.tooHarsh);
          if (u === 'call') { strained = true; out.word = true; ses.stop(); say.textContent = '“' + r.charter.word + '.”'; info.textContent = c.short + ' has said the word. It stops, now.'; smack.disabled = true; runB.disabled = true; end.textContent = 'Stop'; }
          else if (u === 'hold') { strained = true; out.heldBack = true; say.textContent = c.short + ' is shaking, jaw set: holding on rather than say the word.'; }
        }
        if (out.tooHarsh && !out.word && !strained) { strained = true; info.textContent = 'That’s past what this needed. Nothing more should land.'; }
      };
      ses.onChange(ses);
      const key = e => { if (e.code === 'Space') { e.preventDefault(); if (!out.word && ses.canStrike() && !ses.running) ses.smack(); } if (e.code === 'Escape') finish(); };
      document.addEventListener('keydown', key, true);
      function finish() {
        document.removeEventListener('keydown', key, true);
        ses.stop && ses.stop();
        out.peak = Math.max(out.peak, ses.st.peak || 0); out.tooHarsh = !!ses.st.tooHarsh; out.smacks = ses.st.smacks;
        st.end(); dock.replaceChildren(); show(false); UI.release();
        resolve(out);
      }
    });
  }
  // Without WebGL: the same choice in words. Each stroke adds distress by the engine's own feel for it (implement, strength, their tolerance).
  function fallback(id, set, want, out, done) {
    const c = C[id], r = G.s.residents[id];
    let d = 0; const k = { hand: 0.07, hairbrush: 0.11, rod: 0.13, paddle: 0.14 }[set.engineImplement] || 0.08, tol = c.pain.tolerance;
    const fill = h('i', {}), meter = h('div', { class: 'meter' }, h('span', { class: 'want', style: `left:${(want.band ? H.BAND_CUTS[want.band - 1] : 0) / SCALE * 100}%;width:${(H.BAND_CUTS[want.band] - (want.band ? H.BAND_CUTS[want.band - 1] : 0)) / SCALE * 100}%` }), fill);
    const info = h('div', { class: 'hint' }, '(The 3D scene could not start here; this is the same thing in numbers.)');
    const upd = () => { fill.style.width = Math.min(100, d / SCALE * 100) + '%'; };
    const smack = h('button', { class: 'big', onclick: () => { d += k * (1.2 - tol) * (1 - d / 3); out.smacks++; out.peak = Math.max(out.peak, d); upd(); const u = H.underStrain(G.s, id, d, d > 1.5); if (u === 'call') { out.word = true; info.textContent = '“' + r.charter.word + '.”'; smack.disabled = true; } else if (u === 'hold') out.heldBack = true; } }, 'Smack');
    dock.replaceChildren(h('div', { class: 'scard' }, h('div', { class: 'sname' }, c.name), meter, info, smack, h('button', { class: 'primary', onclick: () => { dock.replaceChildren(); done(out); } }, 'That’s enough')));
  }
  // A moment after, on the stage: held, warm words, corner time. A caption and a button to go on.
  function tableau(kind, id, caption) {
    return new Promise(resolve => {
      const st = ensure(); if (!st) { UI.say(null, caption).then(resolve); return; }
      UI.hold(); show(true);
      try { st.tableau(kind, { giver: keeper(), subject: root.HeedBodies.spec(id), subjectId: id, layers: {} }); } catch (e) { console.warn(e); }
      dock.replaceChildren(h('div', { class: 'scard cap' }, h('p', {}, caption), h('button', { class: 'primary', onclick: () => go() }, 'Go on')));
      const key = e => { if (['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) { e.preventDefault(); go(); } };
      setTimeout(() => document.addEventListener('keydown', key, true), 200);
      function go() { document.removeEventListener('keydown', key, true); st.end(); dock.replaceChildren(); show(false); UI.release(); resolve(); }
    });
  }
  return { run, tableau };
}
root.HeedScene = { createScene };
})(window);
