// The cast, the roles, the houses and the incidents agree with each other and with the rooms.
const test = require('node:test'), assert = require('node:assert');
const { load } = require('./helpers.js');
const CAST = load('js/data/cast.js'), W = load('js/data/world.js');
load('js/art/pixel.js'); load('js/art/props.js'); load('js/art/furniture.js'); load('js/map/interiors.js');
const I = window.Interiors.build();

test('24 residents, all adults, each with a word, a role and a look', () => {
  const ids = Object.keys(CAST.CAST);
  assert.strictEqual(ids.length, 24);
  for (const id of ids) {
    const c = CAST.CAST[id];
    assert.ok(c.age >= 18 && c.age <= 25, id + ' age');
    assert.ok(c.word && c.word.length > 1, id + ' word');
    assert.ok(W.ROLES[c.role], id + ' role ' + c.role);
    assert.ok(c.look && c.look.skin && c.look.hair, id + ' look');
    for (const t of c.incidents) assert.ok(W.INCIDENTS[t], id + ' incident ' + t);
    for (const k of ['greet', 'deny', 'own', 'after']) assert.ok(c.lines[k] && c.lines[k].length, id + ' lines.' + k);
  }
  assert.strictEqual(CAST.WOMEN.length + CAST.MEN.length, 24);
});
test('starting trios and role defaults name real residents', () => {
  for (const [mix, trio] of Object.entries(CAST.TRIOS)) { assert.strictEqual(trio.length, 3); for (const id of trio) { assert.ok(CAST.CAST[id]); assert.ok(CAST.pool(mix).includes(id), mix + ' has ' + id); } }
  for (const [rk, R] of Object.entries(W.ROLES)) { assert.ok(CAST.CAST[R.default], rk + ' default'); for (const id of Object.values(R.stand || {})) assert.ok(CAST.CAST[id], rk + ' stand-in'); }
  assert.strictEqual(Object.keys(W.ROLES).length, 24);
});
test('every bed a house names is a station in its room, and every work station exists', () => {
  for (const [k, H] of Object.entries(W.HOUSES)) { const room = I[H.interior]; assert.ok(room, k + ' room'); for (const b of H.beds) assert.ok(room.stations[b], k + ' bed ' + b); }
  for (const [rk, R] of Object.entries(W.ROLES)) if (I[R.place] && R.station) assert.ok(I[R.place].stations[R.station], rk + ' station ' + R.station);
});
test('every room is one floor, and every station in it can be walked to from the door', () => {
  const bad = [];
  for (const room of Object.values(I)) {
    for (const row of room.raw) assert.strictEqual(row.length, room.W, room.id + ' row width');
    assert.ok(room.exit, room.id + ' exit');
    const [ex, ey] = room.exit, seen = new Set([ex + ',' + ey]), q = [[ex, ey]];
    while (q.length) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = nx + ',' + ny; if (nx < 0 || ny < 0 || nx >= room.W || ny >= room.H || seen.has(k) || room.blocked[ny * room.W + nx]) continue; seen.add(k); q.push([nx, ny]); } }
    for (const [name, [x, y]] of Object.entries(room.stations)) if (!seen.has(x + ',' + y)) bad.push(room.id + ': ' + name);
  }
  assert.deepStrictEqual(bad, [], 'unreachable stations');
});
