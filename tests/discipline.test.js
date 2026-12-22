'use strict';
globalThis.window = globalThis;
const test = require('node:test'), assert = require('node:assert/strict');
const D = require('../js/discipline.js');

test('subbi’s weights, and the new consequences on its scale', () => {
  assert.equal(D.weight('warning'), 0.5);
  assert.equal(D.weight('lines'), 0.9);
  assert.equal(D.weight('spanking'), 2.6);
  assert.ok(D.weight('restitution') < D.weight('extraWork', { hours: 6 }));
  assert.ok(D.weight('curfew') > D.weight('corner') && D.weight('curfew') < D.weight('privileges'));
  assert.equal(D.spanking({ implements: ['hand'], peak: 1, hits: 5 }), 2.5);
});
test('witnessed weighs a little more; a warning doesn’t', () => {
  assert.equal(D.weight('lines', { witnessed: true }), D.weight('lines') + D.WITNESSED);
  assert.equal(D.weight('warning', { witnessed: true }), 0.5);
});
test('fit: within 0.7 is fair; for nothing is unwarranted', () => {
  assert.equal(D.fit(1.0, 1.2).verdict, 'fair');
  assert.equal(D.fit(2.6, 1.0).verdict, 'harsh');
  assert.equal(D.fit(0.5, 1.6).verdict, 'lenient');
  assert.equal(D.fit(1.0, 0).verdict, 'unwarranted');
});
test('severity: on purpose, repeats, again within a day, confessed', () => {
  assert.equal(D.severity({ severity: 1 }), 1);
  assert.equal(D.severity({ severity: 1, deliberate: true }), 1.6);
  assert.equal(D.severity({ severity: 1 }, { repeats: 5 }), 1.6);
  assert.equal(D.severity({ severity: 1, how: 'confessed' }), 0.5);
  assert.equal(D.severity({ severity: 1 }, { again: { weight: 2.6 } }), 3.1);
});
test('effects: fair builds, harsh and unwarranted are resented', () => {
  assert.ok(D.effects('fair', 1, 0).stats.wil < 0);
  assert.ok(D.effects('harsh', 1, 1.5).stats.res > 0);
  assert.ok(D.effects('unwarranted', 0, 1).unfair);
});
test('choose picks the closest weight among what’s allowed', () => {
  assert.equal(D.choose(0.5, ['warning', 'lines']).kind, 'warning');
  assert.equal(D.choose(2.6, ['warning', 'lines', 'spanking']).kind, 'spanking');
  assert.equal(D.choose(2.6, ['warning', 'restitution']).kind, 'restitution');
});
