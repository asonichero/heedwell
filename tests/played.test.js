'use strict';
globalThis.window = globalThis;
const test = require('node:test'), assert = require('node:assert/strict');
const W = require('../js/world.js'), Charter = require('../js/charter.js'), Cal = require('../js/calendar.js'), D = require('../js/discipline.js');
const Correction = require('../js/correction.js'), Profile = require('../js/profile.js'), Voice = require('../js/voice.js'), Rng = require('../js/rng.js');
const VillageMap = require('../js/ui/map.js');

function incident(S, who, extra) {
  const I = Object.assign({ id: S.nextId++, t: S.t, kind: 'hoarding', who, place: S.player.place, harmed: null, severity: 3.2, deliberate: true,
    evidence: null, witnesses: [], status: 'known', how: 'act', culpritKnown: true, night: false }, extra || {});
  S.incidents.push(I); return I;
}
const played = o => Object.assign({ outcome: 'done', hits: 40, peak: 1.0, implements: ['hand'], resentment: 0.05, compliance: 0.1 }, o);

test('a spanking played on the screen is weighed by how it went: a light one is lenient, a full one fair', () => {
  const S = W.create({ seed: 5 }), sev = 3.2;
  const light = D.weight('spanking', { result: played({ hits: 6, peak: 0.2 }) }), full = D.weight('spanking', { result: played({ hits: 60, peak: 1.0, implements: ['hairbrush'] }) });
  assert.equal(D.fit(light, sev).verdict, 'lenient'); assert.equal(D.fit(full, sev).verdict, 'fair');
  const I = incident(S, 'gretel');
  const out = W.judge(S, I.id, { culprit: 'gretel', consequence: { kind: 'spanking', opts: {} }, played: played({ hits: 6, peak: 0.2 }) });
  assert.equal(out.verdict, 'lenient'); assert.equal(I.status, 'dealt'); assert.equal(I.consequence.weight, out.weight);
});
test('their word called on the screen: it stops, it costs them, it’s counted, and the matter stays open', () => {
  const S = W.create({ seed: 6 }), R = S.residents.gretel, res = R.stats.res;
  const I = incident(S, 'gretel');
  const out = W.judge(S, I.id, { culprit: 'gretel', consequence: { kind: 'spanking', opts: {} }, played: played({ outcome: 'word' }) });
  assert.ok(out.word); assert.equal(R.charter.calls, 1); assert.ok(R.stats.res > res); assert.equal(I.status, 'known'); assert.equal(I.stopped, 1);
});
test('holding back their word: stopping at once costs them nothing and builds trust; carrying on past it is too harsh', () => {
  const a = W.create({ seed: 7 }), b = W.create({ seed: 7 });
  const t0 = a.residents.gretel.rel.trust;
  const oa = W.judge(a, incident(a, 'gretel').id, { culprit: 'gretel', consequence: { kind: 'spanking', opts: {} }, played: played({ heldBack: { hits: 2 } }) });
  assert.ok(oa.heldBack && oa.stopped); assert.ok(a.residents.gretel.rel.trust > t0);
  const ob = W.judge(b, incident(b, 'gretel').id, { culprit: 'gretel', consequence: { kind: 'spanking', opts: {} }, played: played({ heldBack: { hits: 40 } }) });
  assert.ok(ob.heldBack && !ob.stopped); assert.equal(ob.verdict, 'harsh');
});
test('only with one call left do they hold back', () => {
  const S = W.create({ seed: 8 }), R = S.residents.gretel;
  R.charter.calls = 0; assert.equal(W.wouldHoldBack(S, 'gretel'), false);
  R.charter.calls = Charter.callsToLeave(R.stats) - 1; R.rel.feelings = 1; R.stats.wil = 7;
  let any = false; for (let i = 0; i < 20; i++) any = any || W.wouldHoldBack(S, 'gretel');
  assert.ok(any);
});
test('where it happens: alone with you, in front of others, somewhere private near, or held', () => {
  const S = W.create({ seed: 9 }); S.t = Cal.DAY + 10 * 60; S.player.place = 'meadow';
  assert.equal(W.setting(S, 'gretel').witnessed, false);
  S.player.place = 'bakery';
  // (someone else at the bakery with her: Hans, sent there by hand)
  const Sched = require('../js/schedule.js'), where = Sched.where;
  Sched.where = (R, t) => (R.id === 'gretel' || R.id === 'hans' ? { place: 'bakery', doing: 'work' } : where(R, t));
  try {
    S.residents.gretel.charter.witnessed = true; const w = W.setting(S, 'gretel'); assert.ok(w.witnessed); assert.deepEqual(w.others, ['hans']);
    S.residents.gretel.charter.witnessed = false; const p = W.setting(S, 'gretel'); assert.ok(p.private || p.hold);
  } finally { Sched.where = where; }
});
test('aftercare after a consequence: closer, and seen to', () => {
  const S = W.create({ seed: 10 }), R = S.residents.gretel;
  W.judge(S, incident(S, 'gretel').id, { culprit: 'gretel', consequence: { kind: 'spanking', opts: {} }, played: played({ hits: 50, peak: 1 }) });
  const t = R.rel.trust, f = R.rel.feelings; S.t += 30;
  assert.ok(W.aftercare(S, 'gretel', 'hold'));
  assert.ok(R.rel.trust + R.rel.feelings > t + f); assert.equal(R.lastVisit, S.t);
});
test('the screen’s simulation, run headless with a resident’s profile, ends in their own word when pushed far too hard', () => {
  const S = W.create({ seed: 11 }), R = S.residents.goldie, rng = Rng.create(3);
  const C = Correction.create({ profile: Profile.of(R), rel: Profile.rel(R), position: 'otk', implement: 'hairbrush', clothes: 'down', rng, voice: Voice.of(R, rng), coverWaits: false });
  let said = null; C.on((type, d) => { if (type === 'say' && d.key === 'word') said = d.text; });
  C.set({ pace: 1.5, strength: 1.5 }); C.run(true);
  for (let i = 0; i < 20000 && !C.result; i++) { C.update(0.05); if (C.state && C.state.stopped) C.run(true); }
  const r = C.result || C.end();
  assert.equal(r.outcome, 'word'); assert.ok(said && said.includes(R.charter.word));
});
test('the map: every place is reachable on foot from the manor door, and none of them stands inside a wall', () => {
  for (const k in VillageMap.PLACES) { const p = VillageMap.PLACES[k]; assert.ok(!VillageMap.solid(p.x, p.y), `${k} stands clear`); assert.ok(!VillageMap.solid(p.road.x, p.road.y), `${k}’s road is clear`); }
  // (a flood fill at 4-pixel steps from the manor's door)
  const step = 4, seen = new Set(), d = VillageMap.doorOf(VillageMap.BUILDINGS[0]), q = [[Math.round(d.x / step), Math.round((d.y + 10) / step)]];
  while (q.length) { const [x, y] = q.pop(), k = x + ',' + y; if (seen.has(k) || VillageMap.solid(x * step, y * step)) continue; seen.add(k); q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]); }
  for (const k in VillageMap.PLACES) { const p = VillageMap.PLACES[k]; assert.ok(seen.has(Math.round(p.x / step) + ',' + Math.round(p.y / step)), `${k} can be walked to`); }
});
