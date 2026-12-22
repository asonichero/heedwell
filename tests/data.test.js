'use strict';
globalThis.window = globalThis;
const test = require('node:test'), assert = require('node:assert/strict');
const Cast = require('../js/cast.js'), Village = require('../js/village.js'), Charter = require('../js/charter.js'), Cal = require('../js/calendar.js');
const Sched = require('../js/schedule.js'), Inc = require('../js/incidents.js');

test('the cast: 24 adults, 18 to 25, twelve women and twelve men, each with a surname, a word and a role', () => {
  assert.equal(Cast.ORDER.length, 24);
  assert.equal(Cast.pool('women').length, 12);
  assert.equal(Cast.pool('men').length, 12);
  for (const id of Cast.ORDER) {
    const c = Cast.get(id);
    assert.ok(Cast.adult(c.age), `${id} is ${c.age}`);
    assert.ok(c.surname && c.given && c.called && c.word, id);
    assert.ok(Village.ROLES[c.role], `${id}'s role ${c.role}`);
    assert.equal(Village.ROLES[c.role].default, id, `${c.role} defaults to ${id}`);
    for (const s of Cast.STATS) assert.ok(c.base[s] >= 1 && c.base[s] <= 7, `${id}.${s}`);
    for (const k of Object.keys(c.tempt)) assert.ok(Inc.KINDS[k], `${id} tempt ${k}`);
    assert.ok(['repetition', 'overt', 'charm', 'control'].includes(c.style));
  }
  assert.ok(!Cast.adult(17) && !Cast.adult(26));
});
test('birchwood’s numbers carry over to their fenwick versions', () => {
  assert.deepEqual(Cast.get('rose').base, { wil: 4, att: 2, res: 1, sat: 4, val: 3, com: 2 });
  assert.deepEqual(Cast.get('hans').ideal, [['com', '>=', 6]]);
  assert.equal(Cast.get('hans').pain.tolerance, 0.97);
});
test('no one is removed who shouldn’t be, and no one’s left in who was', () => {
  const names = Cast.ORDER.map(Cast.full);
  assert.ok(!names.some(n => /Fowler|Thatcher|Barrow/.test(n)));
  assert.notEqual(Cast.get('william').surname, Cast.get('georgie').surname);
  assert.equal(Cast.full('peep'), 'Philippa Beaumont');
  assert.equal(Cast.full('snow'), 'Eira Gwynne');
  assert.equal(Cast.full('belle'), 'Belle Villeneuve');
});
test('the trios', () => {
  assert.deepEqual(Cast.TRIOS.mixed, ['goldie', 'gretel', 'hans']);
  assert.deepEqual(Cast.TRIOS.women, ['gretel', 'kitty', 'peep']);
  assert.deepEqual(Cast.TRIOS.men, ['hans', 'jack', 'florian']);
});
test('ten key roles, each with a stand-in of the other gender', () => {
  assert.equal(Village.KEY.length, 10);
  for (const k of Village.KEY) {
    const def = Cast.get(Village.ROLES[k].default);
    const stand = Cast.ORDER.filter(id => Cast.get(id).standIn === k);
    assert.equal(stand.length, 1, `${k} stand-ins`);
    assert.notEqual(Cast.get(stand[0]).gender, def.gender, k);
  }
  assert.equal(Village.ROLES.watcher.label, 'Watcher');
});
test('a stand-in takes the key role only in a single-gender game', () => {
  assert.equal(Village.roleFor('hansel', 'men', {}), 'baker');
  assert.equal(Village.roleFor('hansel', 'mixed', {}), 'farmhand');
  assert.equal(Village.roleFor('lucy', 'women', {}), 'watcher');
  assert.equal(Village.roleFor('eleanor', 'women', {}), 'smith');
  assert.equal(Village.roleFor('simon', 'mixed', { counter: 'x' }), 'baker');
});
test('employers and their employees', () => {
  assert.deepEqual(Village.EMPLOYER, { counter: 'baker', server: 'innkeeper', striker: 'smith', apprentice: 'miller', farmhand: 'farmer' });
});
test('private places near public ones', () => {
  assert.equal(Village.privateNear('inn'), 'inn');
  assert.equal(Village.privateNear('green'), 'inn');
  assert.equal(Village.privateNear('wood'), null);
});
test('the week and the clock', () => {
  assert.equal(Cal.at(0).dayName, 'First day');
  assert.equal(Cal.at(3 * Cal.DAY).dayName, 'Carrier’s day');
  assert.ok(Cal.isLayDay(6 * Cal.DAY + 600));
  assert.equal(Cal.time(Cal.CURFEW), '10 o’clock at night');
  assert.equal(Cal.time(Cal.BELL), '9.30 at night');
  assert.equal(Cal.at(28 * Cal.DAY).season, 'Summer');
});
test('the charter: the stop word costs, and the second or third call is the last', () => {
  const ch = Charter.create(Cast.get('goldie'));
  assert.equal(ch.word, 'Porridge');
  assert.deepEqual(Charter.WORD_COST, { val: -2, sat: -1, com: -1, res: 1 });
  assert.equal(Charter.callsToLeave({ res: 6 }), 2);
  assert.equal(Charter.callsToLeave({ res: 5 }), 3);
  assert.ok(Charter.allows(ch, 'spanking', { implement: 'hand' }));
  assert.ok(!Charter.allows(ch, 'spanking', { implement: 'belt' }));
  assert.ok(!Charter.allows(Charter.create(Cast.get('belle')), 'lines', { witnessed: true }));
});
test('a delegate’s powers: the light ones by default, more only if added', () => {
  const ch = Charter.create(Cast.get('simon'));
  Charter.grant(ch, 'gretel', 'work');
  assert.ok(Charter.delegateAllows(ch, 'gretel', 'work', 'restitution'));
  assert.ok(!Charter.delegateAllows(ch, 'gretel', 'work', 'spanking'));
  assert.ok(!Charter.delegateAllows(ch, 'gretel', 'night', 'warning'));
  Charter.grant(ch, 'gretel', 'work', Charter.DELEGATE_DEFAULT.concat('spanking'));
  assert.ok(Charter.delegateAllows(ch, 'gretel', 'work', 'spanking'));
  Charter.revoke(ch, 'gretel', 'work');
  assert.equal(ch.delegates.length, 0);
});
test('schedules: at work in hours, asleep at night, and the Watcher sleeps until after lunch', () => {
  const R = { id: 'gretel', role: 'baker' }, W = { id: 'william', role: 'watcher' };
  assert.deepEqual(Sched.where(R, 5 * 60), { place: 'bakery', doing: 'work' });
  assert.equal(Sched.where(R, 23 * 60).doing, 'asleep');
  assert.equal(Sched.where(R, 6 * Cal.DAY + 8 * 60).doing, 'free', 'lay day');
  assert.equal(Sched.where(W, 23 * 60).doing, 'work');
  assert.equal(Sched.where(W, 11 * 60).doing, 'asleep');
  assert.equal(Sched.wakes(W, 6 * 60), 13 * 60);
  assert.deepEqual(Sched.where(R, 1000), Sched.where(R, 1000), 'the same every time');
});
