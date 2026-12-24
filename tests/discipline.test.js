// The discipline engine as the village uses it: the terms between a resident's charter and Subbi's correction engine, the voice, and
// the figures and tableaux it's drawn with.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers');
for (const f of ['js/art/pixel.js', 'js/art/figure.js', 'js/art/poses.js', 'js/engine/rng.js', 'js/engine/pain.js', 'js/engine/correction.js', 'js/data/cast.js', 'js/data/world.js', 'js/sim/sim.js', 'js/engine/terms.js', 'js/data/voice.js']) load(f);
const H = HeedSim, C = HeedCast.CAST;
const game = () => H.newGame({ mix: 'everyone', looks: 'a', title: 'Madam', seed: 7 });

test('a resident’s charter becomes the engine’s terms: their word, their implements, nothing bare unless agreed', () => {
  const S = game(), id = Object.keys(S.residents)[0], ch = S.residents[id].charter, p = Terms.profile(S, id, C);
  assert.equal(p.word, ch.word);
  assert.ok(p.limits.implements.includes('hand'));
  for (const k of ch.implements) assert.ok(p.limits.implements.includes(k));
  assert.equal(p.limits.bare, !!ch.bare);
  const r = Terms.rel(S, id, 'you');
  for (const k of ['submission', 'desire', 'comfort', 'defiance', 'resentment']) assert.ok(r[k] >= 0 && r[k] <= 1, k);
});

test('a steady run, with the hand taken when it comes back, builds to the band and ends with them spoken to', () => {
  const S = game(), id = Object.keys(S.residents)[0];
  const c = Correction.create({ profile: Terms.profile(S, id, C), rel: Terms.rel(S, id, 'you'), position: 'otk', clothes: { top: 'down', bottoms: 'up', under: 'up' }, rng: Rng.create(3), voice: HeedVoice.make(id, C[id], S.residents[id].charter, {}), coverWaits: false });
  let end = null, said = 0; c.on((t, d) => { if (t === 'end') end = d; if (t === 'say') said++; });
  let ending = false, ct = 0;
  for (let t = 0; t < 150 && !end; t += 1 / 30) {
    c.update(1 / 30);
    if (c.st.phase !== 'turn') continue;
    if (c.covering) { if ((ct += 1 / 30) > 0.9) { ct = 0; c.takeHand(); } continue; }
    if (ending) continue;
    if (!c.st.running && !c.st.act) c.run(true);
    if (c.distress() >= 0.6) { ending = true; c.end(); }
  }
  assert.ok(end, 'it ended');
  assert.equal(end.outcome, 'done');
  assert.ok(end.peak >= 0.55 && end.peak < Pain.PAIN.TOO_HARSH, 'peak ' + end.peak);
  assert.ok(said > 2);
});

test('the word stops it at once', () => {
  const S = game(), id = Object.keys(S.residents)[1];
  const c = Correction.create({ profile: Terms.profile(S, id, C), rel: Terms.rel(S, id, 'you'), position: 'otk', clothes: { top: 'down', bottoms: 'up', under: 'up' }, rng: Rng.create(4), voice: HeedVoice.make(id, C[id], S.residents[id].charter, {}), coverWaits: false });
  let end = null; c.on((t, d) => { if (t === 'end') end = d; });
  for (let t = 0; t < 5; t += 1 / 30) c.update(1 / 30);
  c.callWord();
  for (let t = 0; t < 5 && !end; t += 1 / 30) c.update(1 / 30);
  assert.ok(end); assert.equal(end.outcome, 'word');
});

test('every figure in the cast paints a walking sheet, and every tableau paints', () => {
  for (const id of Object.keys(C)) {
    const sh = Figure.sheet(Object.assign({ sex: C[id].sex }, C[id].look));
    assert.equal(sh.img.width, 64); assert.deepEqual(sh.frame('left', 2), [32, 96]);
  }
  const g = { sex: 'f', skin: '#e6c6a8', hair: '#6a5a52', hairStyle: 'chignon', top: '#5c3a56', bottom: '#4a3442', kind: 'dress' };
  const w = Object.assign({ sex: C.marigold.sex }, C.marigold.look);
  for (const k of Object.keys(Poses.KINDS)) { const r = Poses.scene(k, { giver: g, who: w, st: { arm: 0.5, face: 'wince' }, s: 1, build: 'scene' }); assert.ok(r.W > 0 && r.H > 0, k); }
  for (const k of ['lap', 'case']) assert.ok(Poses.top(k, { giver: g, who: w, st: { arm: 0.5 }, s: 2 }).W > 0);
});

test('they count a stroke at a time, in words', () => {
  const S = game(), id = Object.keys(S.residents)[0], v = HeedVoice.make(id, C[id], S.residents[id].charter, {});
  assert.match(v.count('count', 3), /three/i);
  assert.match(v.count('late', 5, 4), /four/i);
  assert.ok(v.count('remind'));
});
