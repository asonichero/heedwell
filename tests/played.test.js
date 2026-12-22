'use strict';
globalThis.window = globalThis;
const test = require('node:test'), assert = require('node:assert/strict');
const W = require('../js/world.js'), Charter = require('../js/charter.js'), Cal = require('../js/calendar.js'), D = require('../js/discipline.js');
const Correction = require('../js/correction.js'), Profile = require('../js/profile.js'), Voice = require('../js/voice.js'), Rng = require('../js/rng.js');
require('../js/ui/tiles.js'); require('../js/ui/maps.js'); require('../js/village.js'); require('../js/schedule.js'); require('../js/cast.js');
const { Maps, Village, Schedule: Sched } = globalThis;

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
// (the cells you can get to on foot from one cell of a map; a door counts as reached, but isn't walked through)
function reach(m, from) {
  const seen = new Set([from.join()]), q = [from];
  while (q.length) {
    const [x, y] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || seen.has(k)) continue;
      if (m.solid.get(nx, ny) && !m.doors[k]) continue;
      seen.add(k); if (!m.doors[k]) q.push([nx, ny]);
    }
  }
  return seen;
}
test('the maps: every door, every room and every place a resident stands can be walked to', () => {
  const { maps } = Maps.build(), V = maps.village, d = V.buildingDoors.manor, out = reach(V, [d.x, d.y + 1]);
  for (const [id, door] of Object.entries(V.buildingDoors)) {
    assert.ok(out.has(door.x + ',' + door.y), `the ${id} door can be walked to`);
    assert.ok(V.doors[door.x + ',' + door.y], `the ${id} door leads in`);
    const R = maps[V.doors[door.x + ',' + door.y].to], inside = reach(R, [R.exit.x, R.exit.y - 1]);
    assert.ok(!R.solid.get(R.exit.x, R.exit.y - 1), `inside the ${id} door is clear`);
    assert.ok(inside.has(R.exit.x + ',' + R.exit.y), `the way out of the ${id} can be walked to`);
    for (const [k, s] of Object.entries(R.spots)) if (!k.startsWith('bed')) assert.ok(inside.has(s[0] + ',' + s[1]) && !R.solid.get(s[0], s[1]), `${R.id}: ${k} can be stood at`);
  }
  for (const [k, s] of Object.entries(V.spots)) assert.ok(out.has(s[0] + ',' + s[1]) && !V.solid.get(s[0], s[1]), `the ${k} can be stood at`);
  // every place of the village has somewhere to stand, for every role, working or not
  const R = { id: 'x', home: 'cottage3', role: 'baker' };
  for (const p of Object.keys(Village.PLACES)) for (const role of Object.keys(Village.ROLES)) for (const doing of ['work', 'free', 'asleep']) {
    const at = Maps.place(Object.assign({}, R, { role }), p, 0, doing), m = maps[at.map];
    assert.ok(m && at.x >= 0 && at.y >= 0 && at.x < m.w && at.y < m.h, `${role} at ${p} (${doing}) stands on the map`);
  }
});
