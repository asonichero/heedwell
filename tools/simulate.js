#!/usr/bin/env node
// Heedwell: the balance harness. Plays the village for a number of days under a policy, over several seeds, and reports who's still here,
// who's settled, who left and why, and the ledger. Policies:
//   attentive  walks the village, visits everyone each evening, looks into what's known, and gives what fits, with aftercare
//   lenient    as attentive, but lets most things slide or gives a warning
//   harsh      as attentive, but always reaches for the heaviest thing allowed
//   unfair     visits, but punishes whoever's to hand, guilty or not, and dismisses talks
//   absent     never visits, never judges; lets the village run
//
//   node tools/simulate.js [days=84] [seeds=8] [mix=mixed]
'use strict';
globalThis.window = globalThis;
const W = require('../js/world.js'), D = require('../js/discipline.js'), Charter = require('../js/charter.js'), Cast = require('../js/cast.js');
const Rng = require('../js/rng.js');

const ROUND = ['bakery', 'forge', 'mill', 'farm', 'inn', 'green', 'pinfold', 'orchard', 'cottages', 'wood', 'street', 'washhouse'];

function play(policy, days, seed, mix) {
  const S = W.create({ mix, seed });
  const r = Rng.create(seed ^ 0xabc);
  const stats = { judged: 0, fair: 0, harsh: 0, lenient: 0, unwarranted: 0, words: 0, heldBack: 0, incidents: 0, delegate: 0, overstep: 0 };
  for (let d = 0; d < days; d++) {
    // Morning to evening: walk a round, an hour a stop.
    for (let h = 0; h < 14; h++) {
      if (policy !== 'absent') W.move(S, ROUND[(h + d) % ROUND.length]);
      for (const e of W.advance(S, 60)) {
        if (e.type === 'incident') stats.incidents++;
        if (e.type === 'delegate') stats.delegate++;
        if (e.type === 'overstep') stats.overstep++;
      }
    }
    if (policy !== 'absent') {
      // Evening: letters, repairs, visits, reckoning.
      for (const id of S.letters.slice()) W.accept(S, id);
      const h = S.homes.find(x => !x.sound); if (h && S.ledger.coins >= h.cost + 20) W.repair(S, h.id);
      for (const R of W.here(S)) {
        const v = W.visit(S, R.id);
        if (v && v.talk) W.talk(S, R.id, policy === 'unfair' ? 'dismiss' : 'listen');
        if (v && v.asking) W.grant(S, R.id, v.asking, policy === 'attentive' || policy === 'harsh');
      }
      for (const I of W.known(S)) {
        if (!S.residents[I.who] || S.residents[I.who].status !== 'here') continue;
        const inv = W.investigate(S, I.id);
        const R = S.residents[I.who], allowed = R.charter.terms.filter(k => Charter.allows(R.charter, k));
        let dec;
        if (policy === 'lenient') dec = r.chance(0.6) ? { verdict: 'let' } : { consequence: { kind: 'warning' } };
        else if (policy === 'harsh') dec = { consequence: { kind: 'spanking', opts: { implement: 'hairbrush', peak: 1.2 } } };
        else if (policy === 'unfair') { const pool = W.here(S); dec = { culprit: r.pick(pool).id, consequence: D.choose(2, allowed) }; }
        else {
          if (!inv.named && !I.culpritKnown) { dec = { verdict: 'let' }; }
          else {
            const sev = D.severity({ severity: I.severity, deliberate: I.deliberate, how: I.how === 'confessed' ? 'confessed' : null, ownedAsked: I.ownedAsked }, { repeats: 0 });
            dec = { culprit: inv.named || I.who, consequence: D.choose(sev, allowed), aftercare: true, noticeHoldingBack: true };
          }
        }
        const out = W.judge(S, I.id, dec);
        if (out && out.verdict && out.verdict !== 'let') { stats.judged++; stats[out.verdict] = (stats[out.verdict] || 0) + 1; }
        if (out && out.word) stats.words++;
        if (out && out.heldBack) stats.heldBack++;
      }
    }
    W.advance(S, 24 * 60 - 14 * 60);   // to the next morning
  }
  return { S, stats };
}

function main() {
  const days = +(process.argv[2] || 84), seeds = +(process.argv[3] || 8), mix = process.argv[4] || 'mixed';
  const out = {};
  for (const policy of ['attentive', 'lenient', 'harsh', 'unfair', 'absent']) {
    const acc = { here: 0, settled: 0, left: 0, why: {}, coins: 0, arrived: 0, judged: 0, fair: 0, harsh: 0, lenient: 0, unwarranted: 0, words: 0, heldBack: 0, incidents: 0, delegate: 0, overstep: 0, wil: 0, res: 0, val: 0 };
    for (let s = 1; s <= seeds; s++) {
      const { S, stats } = play(policy, days, s * 7919, mix), sum = W.summary(S);
      acc.here += sum.here; acc.settled += sum.settled; acc.left += sum.left.length; acc.coins += sum.coins; acc.arrived += Object.keys(S.residents).length;
      for (const l of sum.left) acc.why[l.why] = (acc.why[l.why] || 0) + 1;
      for (const k in stats) acc[k] += stats[k];
      const H = W.here(S); if (H.length) { acc.wil += H.reduce((n, R) => n + R.stats.wil, 0) / H.length; acc.res += H.reduce((n, R) => n + R.stats.res, 0) / H.length; acc.val += H.reduce((n, R) => n + R.stats.val, 0) / H.length; }
    }
    const f = x => Math.round(10 * x / seeds) / 10;
    out[policy] = { arrived: f(acc.arrived), here: f(acc.here), settled: f(acc.settled), left: f(acc.left), why: acc.why, coins: f(acc.coins), incidents: f(acc.incidents),
      judged: f(acc.judged), fair: f(acc.fair), harsh: f(acc.harsh), lenient: f(acc.lenient), unwarranted: f(acc.unwarranted), words: f(acc.words), heldBack: f(acc.heldBack),
      delegate: f(acc.delegate), overstep: f(acc.overstep), wil: f(acc.wil), res: f(acc.res), val: f(acc.val) };
  }
  console.log(`Heedwell balance: ${days} days, ${seeds} seeds, ${mix} cast (averages per run)`);
  console.table(Object.fromEntries(Object.entries(out).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).filter(([kk]) => kk !== 'why'))])));
  for (const [k, v] of Object.entries(out)) console.log(`${k}: left because`, JSON.stringify(v.why));
  return out;
}
if (require.main === module) main();
module.exports = { play, main };
