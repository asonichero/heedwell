// Heedwell: copied from Subbi (github.com/asonichero/subbi, js/ui/sound.js): the smacks, made in the browser. Heedwell keeps its own key.
// Subbi: sound. Little bleeps, the way a pocket pet makes them: square and triangle notes played as they're needed (WebAudio, no sound
// files). A tap on a button; the pager; a rule caught; bratting; care and a meal; something found; waking; goodnight; poorly, and better;
// a chore done; a die rolled. And in a correction, the smack itself: a burst of shaped noise and a low thump, its own for each implement, duller
// through clothes, louder the harder it lands (no voices, ever). Off with the switch by the menu (or by their state, in a correction),
// kept on the device. Browsers only start sound after a tap, so the first one unlocks it.
//
//   Sound.play(name) · Sound.impact(implement, { strength, cushion }) · Sound.on() → whether it's on · Sound.set(on) · Sound.unlock()
//   · Sound.changed(fn) (told when it's switched) · Sound.SONGS (by name: [note, at s, for s, wave, vol]) · Sound.IMPACT (by implement)
(function (root) {
'use strict';
const KEY = 'heedwell.sound', VOLUME = 0.07;
let ctx = null, master = null, enabled = true;
try { enabled = root.localStorage ? root.localStorage.getItem(KEY) !== 'off' : true; } catch (e) { enabled = true; }
// (a MIDI note, as a frequency)
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
const SONGS = {
  tap: [[96, 0, 0.025, 'square', 0.25]],
  dice: [[52, 0, 0.03, 'square', 0.35], [57, 0.06, 0.03, 'square', 0.3], [50, 0.13, 0.03, 'square', 0.35], [55, 0.21, 0.03, 'square', 0.3], [48, 0.32, 0.05, 'square', 0.4]],
  pager: [[88, 0, 0.07, 'square'], [88, 0.11, 0.07, 'square'], [88, 0.34, 0.07, 'square'], [88, 0.45, 0.07, 'square']],
  caught: [[76, 0, 0.11, 'square', 0.8], [69, 0.13, 0.24, 'square', 0.8]],
  brat: [[72, 0, 0.07, 'triangle'], [79, 0.08, 0.07, 'triangle'], [74, 0.16, 0.14, 'triangle']],
  care: [[72, 0, 0.08, 'triangle'], [76, 0.08, 0.08, 'triangle'], [79, 0.16, 0.16, 'triangle']],
  meal: [[67, 0, 0.06, 'square', 0.6], [71, 0.09, 0.06, 'square', 0.6], [67, 0.18, 0.06, 'square', 0.6], [74, 0.3, 0.14, 'triangle']],
  found: [[84, 0, 0.06, 'triangle'], [91, 0.07, 0.18, 'triangle']],
  wake: [[67, 0, 0.1, 'triangle'], [72, 0.11, 0.1, 'triangle'], [76, 0.22, 0.1, 'triangle'], [79, 0.33, 0.22, 'triangle']],
  goodnight: [[76, 0, 0.26, 'triangle', 0.7], [72, 0.3, 0.26, 'triangle', 0.6], [67, 0.6, 0.55, 'triangle', 0.5]],
  ill: [[64, 0, 0.22, 'triangle'], [60, 0.24, 0.4, 'triangle']],
  better: [[72, 0, 0.08, 'square', 0.6], [76, 0.09, 0.08, 'square', 0.6], [79, 0.18, 0.08, 'square', 0.6], [84, 0.27, 0.24, 'square', 0.6]],
  done: [[79, 0, 0.06, 'triangle'], [84, 0.07, 0.12, 'triangle']],
};
function unlock() {
  if (!enabled) return;
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
  try { ctx = new AC(); master = ctx.createGain(); master.gain.value = VOLUME; master.connect(ctx.destination); } catch (e) { ctx = null; }
}
function play(name) {
  const S = SONGS[name]; if (!enabled || !S) return;
  unlock(); if (!ctx || ctx.state === 'closed') return;
  const t0 = ctx.currentTime + 0.01;
  for (const [n, at, dur, wave, vol] of S) {
    const o = ctx.createOscillator(), g = ctx.createGain(), v = vol == null ? 1 : vol, s = t0 + at;
    o.type = wave || 'square'; o.frequency.value = hz(n);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + 0.006); g.gain.setValueAtTime(v, s + dur * 0.7); g.gain.linearRampToValueAtTime(0, s + dur);
    o.connect(g); g.connect(master); o.start(s); o.stop(s + dur + 0.02);
  }
}
// ── The smack ──
// (per implement: the noise's band (centre Hz, Q), how fast it dies (s), how loud; the thump's start and end pitch (Hz), length and
// loudness; and a click on top: the hairbrush's wood, the belt's crack. The hand's a broad, fleshy slap; the hairbrush sharper, with a
// knock; the wooden spoon a lighter, higher tap; the paddle flat and deep, the loudest; the belt a thin, high crack with little body)
const IMPACT = {
  hand: { band: [1300, 0.7], decay: 0.085, noise: 3.2, thump: [150, 55, 0.09, 2.2] },
  hairbrush: { band: [2300, 1.1], decay: 0.06, noise: 3.0, thump: [190, 80, 0.06, 1.4], click: [1150, 0.025, 1.2] },
  spoon: { band: [2800, 1.2], decay: 0.05, noise: 2.6, thump: [230, 110, 0.05, 1.0], click: [1550, 0.02, 1.1] },
  paddle: { band: [950, 0.6], decay: 0.11, noise: 4.0, thump: [120, 42, 0.12, 2.8] },
  belt: { band: [3400, 0.9], decay: 0.045, noise: 3.6, thump: [240, 110, 0.04, 0.8], click: [2600, 0.012, 1.0] },
};
let noiseBuf = null;
function noise() {
  if (noiseBuf) return noiseBuf;
  const n = Math.floor(ctx.sampleRate * 0.3), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let x = 0x2545f491; for (let i = 0; i < n; i++) { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; d[i] = ((x >>> 0) / 4294967296) * 2 - 1; }
  return (noiseBuf = b);
}
function impact(implement, o) {
  const P = IMPACT[implement] || IMPACT.hand; if (!enabled) return;
  unlock(); if (!ctx || ctx.state === 'closed') return;
  o = o || {};
  const k = Math.max(0.3, Math.min(1.6, o.strength == null ? 1 : o.strength)), cu = Math.max(0, Math.min(1, o.cushion || 0));
  // (louder the harder; clothes take the top off it and some of its loudness; a touch of variety so a run doesn't sound like a loop)
  const vary = 0.9 + 0.2 * Math.random(), loud = (0.35 + 0.55 * k) * (1 - 0.45 * cu) * vary, t0 = ctx.currentTime + 0.005;
  const out = ctx.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = 9000 - 7000 * cu; out.Q.value = 0.5; out.connect(master);
  const src = ctx.createBufferSource(); src.buffer = noise(); src.playbackRate.value = 0.92 + 0.16 * Math.random();
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = P.band[0] * (0.95 + 0.1 * Math.random()) * (1 - 0.25 * cu); bp.Q.value = P.band[1];
  const g = ctx.createGain(), dec = P.decay * (1 + 0.5 * cu);
  g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(P.noise * loud, t0 + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t0 + dec);
  src.connect(bp); bp.connect(g); g.connect(out); src.start(t0, Math.random() * 0.1); src.stop(t0 + dec + 0.02);
  const [f0, f1, len, tv] = P.thump, th = ctx.createOscillator(), tg = ctx.createGain();
  th.type = 'sine'; th.frequency.setValueAtTime(f0, t0); th.frequency.exponentialRampToValueAtTime(f1, t0 + len);
  tg.gain.setValueAtTime(0, t0); tg.gain.linearRampToValueAtTime(tv * loud * (1 + 0.3 * cu), t0 + 0.003); tg.gain.exponentialRampToValueAtTime(0.001, t0 + len);
  th.connect(tg); tg.connect(out); th.start(t0); th.stop(t0 + len + 0.02);
  if (P.click) {
    const [cf, cl, cv] = P.click, c = ctx.createOscillator(), cg = ctx.createGain();
    c.type = 'triangle'; c.frequency.setValueAtTime(cf, t0); c.frequency.exponentialRampToValueAtTime(cf * 0.6, t0 + cl);
    cg.gain.setValueAtTime(cv * loud * (1 - 0.6 * cu), t0); cg.gain.exponentialRampToValueAtTime(0.001, t0 + cl);
    c.connect(cg); cg.connect(out); c.start(t0); c.stop(t0 + cl + 0.02);
  }
}
const heard = [];
function set(on) {
  enabled = !!on;
  try { if (root.localStorage) root.localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) { /* (private browsing: on for now, not kept) */ }
  if (enabled) unlock(); else if (ctx && ctx.state === 'running') ctx.suspend();
  for (const fn of heard) { try { fn(enabled); } catch (e) { /* (one listener's trouble isn't the switch's) */ } }
}
const api = { play, impact, set, on: () => enabled, unlock, changed: fn => { heard.push(fn); }, SONGS, IMPACT };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Sound = api;
})(typeof window !== 'undefined' ? window : globalThis);
