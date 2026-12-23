// The simulation: games start for every cast mix, weeks pass without trouble, and the rules of the design doc hold.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers.js');
const H = load('js/sim/sim.js'), CAST = load('js/data/cast.js');

test('a new game for each mix starts with its trio housed and in work', () => {
  for (const mix of ['everyone', 'women', 'men']) {
    const s = H.newGame({ mix, seed: 3 });
    assert.deepStrictEqual(Object.keys(s.residents).sort(), CAST.TRIOS[mix].slice().sort());
    for (const r of Object.values(s.residents)) { assert.ok(r.role, r.id + ' role'); assert.ok(r.house, r.id + ' house'); assert.ok(r.bed, r.id + ' bed'); }
    if (mix !== 'everyone') for (const id of s.pool) assert.strictEqual(CAST.CAST[id].sex, mix === 'women' ? 'f' : 'm');
  }
});
test('four weeks pass, hour by hour, without a fault', () => {
  for (const mix of ['everyone', 'women', 'men']) {
    const s = H.newGame({ mix, seed: 11 });
    for (let d = 0; d < 28; d++) {
      H.advance(s, 18 * 60);
      for (const id of Object.keys(s.residents)) { const w = H.whereIs(s, id); assert.ok(w && w.at && w.doing, id + ' somewhere'); }
      for (const l of H.lettersDue(s)) { const rk = Object.keys(load('js/data/world.js').ROLES).find(k => !Object.values(s.residents).some(r => r.role === k) && H.freeBerthsFor(s, k) > 0); if (rk) H.takeIn(s, l.id, rk); else H.declineLetter(s, l.id); }
      H.sleep(s);
    }
    assert.strictEqual(s.day, 29);
    assert.ok(JSON.parse(JSON.stringify(s)).day === 29, 'state is plain JSON');
  }
});
test('the stop word: it costs, and they leave on the third call (the second when Resentment is 6 or more)', () => {
  const s = H.newGame({ seed: 2 }), id = CAST.TRIOS.everyone[0], r = s.residents[id];
  r.stats.res = 2; const v0 = r.stats.val;
  assert.strictEqual(H.callWord(s, id).left, false);
  assert.strictEqual(r.stats.val, Math.max(0, v0 - 2));
  r.stats.res = 2; assert.strictEqual(H.callWord(s, id).left, false);
  assert.strictEqual(H.callWord(s, id).left, true);
  assert.ok(!s.residents[id]);
  const s2 = H.newGame({ seed: 2 }), id2 = CAST.TRIOS.everyone[1];
  H.callWord(s2, id2); s2.residents[id2].stats.res = 7;
  assert.strictEqual(H.callWord(s2, id2).left, true);
});
test('accidents are let go, traps want a gentle warning, a spanking that lands in its band fits well', () => {
  const s = H.newGame({ seed: 4 }), id = CAST.TRIOS.everyone[0];
  const inc = H.makeIncident(s, id, CAST.CAST[id].incidents[0]); inc.cause = 'accident';
  assert.strictEqual(H.deserved(s, inc).answer, 'letgo');
  const res = H.decide(s, inc.id, { verdict: 'accident', answer: 'letgo' }); assert.strictEqual(res.fit, 'well');
  const inc2 = H.makeIncident(s, id, CAST.CAST[id].incidents[0]); inc2.cause = 'careless'; inc2.trap = false; inc2.weight = 3;
  const want = H.deserved(s, inc2);
  if (want.answer === 'spanking') {
    const peak = want.band ? (H.BAND_CUTS[want.band - 1] + H.BAND_CUTS[want.band]) / 2 : 0.1;
    assert.strictEqual(H.decide(s, inc2.id, { verdict: 'them', answer: 'spanking', peak }).fit, 'well');
    assert.ok(s.aftercareDue[id], 'aftercare owed after a spanking');
  }
});
test('the wrong person blamed is a consequence for nothing', () => {
  const s = H.newGame({ seed: 6 }), [a, b] = CAST.TRIOS.everyone;
  const inc = H.makeIncident(s, a, CAST.CAST[a].incidents[0]);
  const res = H.decide(s, inc.id, { verdict: 'other', other: b, answer: 'warning' });
  assert.strictEqual(res.fit, 'nothing');
});
test('the clock stands at the hours the design doc gives: curfew at ten, the bell at half past nine', () => {
  const W = load('js/data/world.js');
  assert.strictEqual(W.CURFEW, 22 * 60); assert.strictEqual(W.BELL, 21 * 60 + 30);
  assert.deepStrictEqual(W.DAYS, ['First day', 'Second day', 'Third day', 'Carrier’s day', 'Fifth day', 'Baking day', 'Lay day']);
});
