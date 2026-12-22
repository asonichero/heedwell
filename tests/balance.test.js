'use strict';
globalThis.window = globalThis;
const test = require('node:test'), assert = require('node:assert/strict');
const { play } = require('../tools/simulate.js');
const W = require('../js/world.js');

// Over twelve weeks: an attentive, fair player keeps their residents; harshness costs residents to the stop word; unfairness drives them to
// ask to go; leniency keeps them but they don't settle; and an absent player loses everyone.
const run = (policy, seeds) => {
  let here = 0, left = 0, settled = 0, word = 0; const why = {};
  for (const s of seeds) {
    const { S } = play(policy, 84, s, 'mixed'), sum = W.summary(S);
    here += sum.here; left += sum.left.length; settled += sum.settled;
    for (const l of sum.left) { why[l.why] = (why[l.why] || 0) + 1; if (l.why === 'word') word++; }
  }
  return { here, left, settled, word, why };
};
test('balance: policies end differently', () => {
  const seeds = [7919, 15838, 23757];
  const att = run('attentive', seeds), len = run('lenient', seeds), harsh = run('harsh', seeds), unfair = run('unfair', seeds), absent = run('absent', seeds);
  assert.equal(att.left, 0, 'attentive keeps everyone');
  assert.ok(att.settled > len.settled, 'attentive settles more than lenient');
  assert.ok(harsh.word > 0, 'harsh drives residents to their word');
  assert.ok(unfair.left > harsh.left / 2 && unfair.left > att.left, 'unfair loses residents');
  assert.equal(absent.here, 0, 'absent loses everyone');
});
