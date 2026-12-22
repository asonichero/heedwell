'use strict';
globalThis.window = globalThis;
const test = require('node:test'), assert = require('node:assert/strict');
const W = require('../js/world.js'), Save = require('../js/save.js'), Charter = require('../js/charter.js'), Cal = require('../js/calendar.js');
const Village = require('../js/village.js');

// (an open incident to judge, placed by hand)
function incident(S, who, extra) {
  const I = Object.assign({ id: S.nextId++, t: S.t, kind: 'trespass', who, place: S.player.place, harmed: null, severity: 1.4, deliberate: false,
    evidence: null, witnesses: [], status: 'known', how: 'act', culpritKnown: true, night: false }, extra || {});
  S.incidents.push(I); return I;
}

test('a new village: the trio for the mix, in their roles and homes, at six on the first day', () => {
  const S = W.create({ mix: 'men', seed: 1 });
  assert.deepEqual(Object.keys(S.residents), ['hans', 'jack', 'florian']);
  assert.equal(S.residents.florian.role, 'innkeeper', 'Florian stands in as innkeeper');
  assert.equal(S.t, Cal.START);
  assert.ok(S.pool.every(id => require('../js/cast.js').get(id).gender === 'm'));
});
test('the village waits, and the same save plays out the same way', () => {
  const a = W.create({ seed: 42 }), b = W.create({ seed: 42 });
  W.advance(a, 3 * Cal.DAY); W.advance(b, 3 * Cal.DAY);
  assert.equal(JSON.stringify(a.incidents), JSON.stringify(b.incidents));
  const t = a.t; W.advance(a, 0); assert.equal(a.t, t);
});
test('a save round-trips, and refuses what isn’t a Heedwell save', () => {
  const S = W.create({ seed: 3 }); W.advance(S, 2 * Cal.DAY);
  const back = Save.parse(Save.serialize(S));
  W.advance(S, Cal.DAY); W.advance(back, Cal.DAY);
  assert.equal(JSON.stringify(back.incidents), JSON.stringify(S.incidents));
  assert.throws(() => Save.parse('{"v":1,"residents":{"nobody":{}}}'));
  assert.throws(() => Save.parse('{"v":99,"residents":{}}'));
});
test('a fair consequence builds; the wrong resident held to account is resented', () => {
  const S = W.create({ seed: 5 });
  const I = incident(S, 'goldie'), wil = S.residents.goldie.stats.wil;
  const out = W.judge(S, I.id, { consequence: { kind: 'lines' } });
  assert.equal(out.verdict, 'fair');
  assert.ok(S.residents.goldie.stats.wil < wil);
  const J = incident(S, 'goldie'), res = S.residents.hans.stats.res;
  assert.equal(W.judge(S, J.id, { culprit: 'hans', consequence: { kind: 'lines' } }).verdict, 'unwarranted');
  assert.ok(S.residents.hans.stats.res > res);
});
test('what isn’t in their charter can’t be given', () => {
  const S = W.create({ seed: 5 }), I = incident(S, 'gretel');
  assert.equal(W.judge(S, I.id, { consequence: { kind: 'spanking', opts: { implement: 'belt' } } }).error, 'not in their charter');
});
test('in situ: witnessed where they stand, or held if they won’t have witnesses and nowhere private is near', () => {
  const S = W.create({ seed: 9 });
  // (eleven in the morning on a Second day; Gretel and Goldie both on the green, by hand)
  S.t = Cal.DAY + 11 * 60; W.move(S, 'green');
  S.residents.goldie.role = null; S.residents.gretel.role = null;
  const Sched = require('../js/schedule.js'), where = Sched.where;
  Sched.where = (R, t) => (R.id === 'goldie' || R.id === 'gretel' ? { place: 'green', doing: 'free' } : where(R, t));
  try {
    const I = incident(S, 'goldie');
    const out = W.judge(S, I.id, { consequence: { kind: 'lines' }, inSitu: true });
    assert.equal(out.weight, 0.9 + 0.2, 'witnessed weighs more');
    S.residents.goldie.charter.witnessed = false; W.move(S, 'wood');
    Sched.where = (R, t) => (R.id === 'goldie' || R.id === 'gretel' ? { place: 'wood', doing: 'free' } : where(R, t));
    const J = incident(S, 'goldie', { place: 'wood' });
    assert.equal(W.judge(S, J.id, { consequence: { kind: 'lines' }, inSitu: true }).held, true);
  } finally { Sched.where = where; }
});
test('the Watcher’s held matters wait until they wake after lunch', () => {
  const S = W.create({ mix: 'men', seed: 2 });
  S.residents.hans.role = 'watcher'; S.t = Cal.DAY + 3 * 60;
  const I = incident(S, 'hans', { night: true });
  const out = W.judge(S, I.id, { hold: true });
  assert.equal(out.until, 3 * Cal.DAY);
});
test('the stop word: costs what birchwood says, and on the last call they leave', () => {
  const S = W.create({ seed: 11 }), R = S.residents.goldie;
  R.stats.res = 6; R.stats.val = 2; R.rel.feelings = 0;
  let left = false;
  for (let i = 0; i < 20 && !left; i++) {
    S.t += 2 * Cal.DAY;   // (days apart, so subbi's again-within-a-day doesn't apply)
    const I = incident(S, 'goldie', { severity: 0.5 });
    const before = Object.assign({}, R.stats);
    const out = W.judge(S, I.id, { consequence: { kind: 'spanking', opts: { implement: 'hairbrush', peak: 1.5 } } });
    if (out.word) {
      assert.ok(R.stats.val < before.val && R.stats.res >= before.res);
      left = R.status === 'left';
    }
  }
  assert.ok(left, 'left after their calls ran out');
  assert.equal(R.leftWhy, 'word');
  assert.ok(R.charter.calls <= 3);
});
test('holding back: with one call left they may push through, and stopping costs them nothing', () => {
  let seen = 0;
  for (let seed = 1; seed < 60 && !seen; seed++) {
    const S = W.create({ seed }), R = S.residents.gretel;
    R.stats.res = 6; R.stats.val = 2; R.charter.calls = 1; R.rel.feelings = 1; R.stats.wil = 7;
    const I = incident(S, 'gretel', { severity: 0.5 }), trust = R.rel.trust;
    const out = W.judge(S, I.id, { consequence: { kind: 'spanking', opts: { implement: 'hairbrush', peak: 1.5 } }, noticeHoldingBack: true });
    if (out.heldBack) { seen++; assert.ok(out.stopped); assert.ok(R.rel.trust > trust); assert.equal(R.status, 'here'); }
  }
  assert.ok(seen, 'held back at least once');
});
test('authority taken without being given: a consequence for nothing for them, and a breach of overstepping', () => {
  let found = 0;
  for (let seed = 1; seed < 80; seed++) {
    const S = W.create({ seed }); W.arrive(S, 'simon');
    S.t = Cal.DAY + 9 * 60; S.player.place = 'manor';   // (a Second day morning: both at the bakery, you elsewhere)
    const res = S.residents.simon.stats.res;
    W.happen(S, S.residents.simon, 'blunder', 'bakery');
    const O = S.incidents.find(x => x.kind === 'overstep');
    if (!O) continue;
    found++;
    assert.equal(O.who, 'gretel'); assert.equal(O.harmed, 'simon');
    assert.ok(S.residents.simon.stats.res > res, 'resented as for nothing');
  }
  assert.ok(found > 10 && found < 70, `Gretel oversteps often, not always (${found}/79)`);
});
test('with authority, the employer deals with it in situ, within the delegate’s powers', () => {
  const S = W.create({ seed: 4 }); W.arrive(S, 'simon');
  Charter.grant(S.residents.simon.charter, 'gretel', 'work');
  S.t = Cal.DAY + 9 * 60; S.player.place = 'manor';
  const I = W.happen(S, S.residents.simon, 'blunder', 'bakery');
  assert.equal(I.status, 'dealt'); assert.equal(I.by, 'gretel'); assert.ok(I.authorised);
  assert.ok(Charter.DELEGATE_DEFAULT.includes(I.consequence.kind));
  assert.ok(W.overturn(S, I.id));
});
test('you are never a witness: in the act, you see it; residents with you are the witnesses', () => {
  const S = W.create({ seed: 4 }); W.arrive(S, 'simon');
  S.t = Cal.DAY + 9 * 60; W.move(S, 'bakery');
  const I = W.happen(S, S.residents.simon, 'blunder', 'bakery');
  assert.equal(I.how, 'act');
  assert.ok(!I.witnesses.includes('player'));
  assert.ok(I.witnesses.includes('gretel'));
});
test('authority granted goes into both charters, unless the employee says not yet', () => {
  const S = W.create({ seed: 4 }); W.arrive(S, 'simon');
  S.residents.simon.rel.trust = 0.9; S.residents.simon.stats.res = 1;
  S.residents.gretel.asking = 'work';
  const out = W.grant(S, 'gretel', 'work', true);
  assert.equal(out.said.simon, 'yes');
  assert.ok(Charter.delegateAllows(S.residents.simon.charter, 'gretel', 'work', 'lines'));
  assert.ok(S.residents.gretel.authority.work);
});
test('residents never move on: settled, they drift, and fall back if left to it', () => {
  const S = W.create({ seed: 8 }), R = S.residents.hans;
  Object.assign(R.stats, { com: 6.3 });
  for (let d = 0; d < 15; d++) { R.lastVisit = S.t; W.advance(S, Cal.DAY); R.stats.com = Math.max(R.stats.com, 6.3); }
  assert.equal(R.growth, 'settled');
  assert.equal(R.status, 'here');
  // (neglected: no visits, nothing fair; they drift until they slip back)
  for (let d = 0; d < 120 && R.growth === 'settled'; d++) W.advance(S, Cal.DAY);
  assert.notEqual(R.growth, 'settled');
});
test('a serious talk dismissed: they leave; listened to: they stay', () => {
  const S = W.create({ seed: 12 });
  S.residents.goldie.talk = 'serious'; S.residents.gretel.talk = 'serious';
  assert.equal(W.talk(S, 'goldie', 'listen'), 'stays');
  assert.equal(W.talk(S, 'gretel', 'dismiss'), 'left');
  assert.equal(S.residents.gretel.leftWhy, 'dismissed');
  assert.ok(!S.roles.baker);
});
test('letters arrive while there’s a bed, and the village grows by repair', () => {
  const S = W.create({ seed: 13 });
  W.advance(S, 6 * Cal.DAY);
  assert.ok(S.letters.length >= 1);
  const id = S.letters[0]; W.accept(S, id);
  assert.equal(S.residents[id].status, 'here');
  S.ledger.coins = 1000; assert.ok(W.repair(S, 'cottage3'));
  assert.ok(!W.repair(S, 'cottage3'));
});
test('every role in the table is filled by the end in each mix', () => {
  const { play } = require('../tools/simulate.js');
  for (const mix of ['women', 'men']) {
    const { S } = play('attentive', 120, 7919, mix);
    for (const k of Village.KEY) assert.ok(S.roles[k], `${mix}: ${k}`);
  }
});
test('a not yet is asked again a week later', () => {
  const S = W.create({ seed: 4 }); W.arrive(S, 'simon');
  const simon = S.residents.simon; simon.rel.trust = 0.1;
  S.residents.gretel.asking = 'work';
  assert.equal(W.grant(S, 'gretel', 'work', true).said.simon, 'not yet');
  simon.rel.trust = 0.9; simon.stats.res = 1;
  W.advance(S, 3 * Cal.DAY);
  assert.ok(!Charter.delegateAllows(simon.charter, 'gretel', 'work', 'lines'), 'not asked again yet');
  W.advance(S, 5 * Cal.DAY);
  assert.ok(Charter.delegateAllows(simon.charter, 'gretel', 'work', 'lines'), 'asked again, and agreed');
  // (the Watcher's authority, put to someone who arrives after it)
  const T = W.create({ seed: 4 }); T.ledger.coins = 1000; W.repair(T, 'cottage3'); W.arrive(T, 'william'); T.residents.william.authority.night = true;
  const R = W.arrive(T, 'rose');
  assert.ok(Charter.delegateAllows(R.charter, 'william', 'night', 'lines'), 'the night clause: the Watcher’s authority holds for newcomers too');
});
test('earning authority: steadier than they came is enough, whatever they started at', () => {
  const S = W.create({ mix: 'men', seed: 6 }); W.arrive(S, 'tom');
  const hans = S.residents.hans; hans.lastVisit = S.t;
  S.incidents = []; hans.stats.com = 2.6; hans.stats.res = 1;
  for (let d = 0; d < W.T.earnDays + 1; d++) { S.incidents = S.incidents.filter(x => x.who !== 'hans'); hans.stats.com = Math.max(hans.stats.com, 2.6); W.advance(S, Cal.DAY); }
  assert.equal(hans.asking, 'work', 'Hans (Composure 1 on arrival) asks once he holds 2.5');
});
test('the night clause: everyone answers to a Watcher with night authority, whatever their trust', () => {
  const S = W.create({ seed: 4 }); W.arrive(S, 'william');
  for (const R of W.here(S)) { R.rel.trust = 0; R.stats.res = 6; }
  S.residents.william.asking = 'night';
  const out = W.grant(S, 'william', 'night', true);
  for (const id of ['goldie', 'gretel', 'hans']) { assert.equal(out.said[id], 'yes'); assert.ok(Charter.delegateAllows(S.residents[id].charter, 'william', 'night', 'warning')); }
  assert.ok(S.residents.goldie.charter.night);
});
test('an employee says yes to their employer on less trust than to anyone else', () => {
  const ch = Charter.create(require('../js/cast.js').get('simon')), rel = { trust: 0.25, resentment: 0.35 };
  assert.equal(Charter.ask(ch, 'employer', rel), 'yes');
  assert.equal(Charter.ask(ch, 'delegate', rel), 'not yet');
  const S = W.create({ seed: 4 }); W.arrive(S, 'simon'); S.residents.simon.rel.trust = 0.25;
  S.residents.gretel.asking = 'work';
  assert.equal(W.grant(S, 'gretel', 'work', true).said.simon, 'yes');
});
test('curfew doesn’t bind you: out at night, you catch a curfew-breaker in the act and can deal with it there', () => {
  const S = W.create({ seed: 4 });
  S.t = Cal.DAY + 22 * 60 + 40; W.move(S, 'street');
  const I = W.happen(S, S.residents.goldie, 'curfew', 'street');
  assert.equal(I.how, 'act'); assert.ok(I.night);
  const D = require('../js/discipline.js'), sev = D.severity({ severity: I.severity, deliberate: I.deliberate });
  const out = W.judge(S, I.id, { consequence: D.choose(sev, ['warning', 'restitution', 'extraWork', 'lines', 'corner', 'curfew']), inSitu: true });
  assert.equal(out.verdict, 'fair');
});
