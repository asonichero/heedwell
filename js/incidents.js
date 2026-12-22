// Heedwell: flaws, as incidents in the world. Each kind of incident is what some resident's flaw produces (js/cast.js: tempt): where and when
// it happens, how serious it is (subbi's severity scale), whether it's usually on purpose, what it leaves behind as evidence, and who it
// harms. How often a resident's flaw catches them follows subbi's chance of a breach, in birchwood's stats: higher with Wilfulness, low
// Satisfaction, low Composure and low Attention, lower with compliance; much lower once they've settled.
//
//   Incidents.KINDS · Incidents.rate(stats, rel, growth) → expected incidents a day · Incidents.pick(rng, tempt) → kind
//   · Incidents.text(kind, who, harmed) → a sentence for the log
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// where: 'work' (their role's place), 'home', 'wood', 'night' (out after curfew), 'any' (wherever they are)
// harms: 'neighbour' (another resident's things or person), 'employer', 'village' (a trade, the stock), null (themselves)
// evidence: [chance it leaves a sign, hours it lasts, what you find]
const KINDS = {
  trespass: { label: 'Into someone else’s home', where: 'home', severity: 1.4, deliberate: 0.3, harms: 'neighbour', evidence: [0.8, 24, 'a chair broken and the bread eaten'] },
  wood: { label: 'In the wood after dusk', where: 'wood', when: 'dusk', severity: 1.2, deliberate: 0.2, harms: null, evidence: [0.5, 12, 'mud and burrs on a cloak'] },
  snooping: { label: 'Reading what isn’t hers', where: 'any', severity: 1.4, deliberate: 0.8, harms: 'neighbour', evidence: [0.5, 24, 'letters put back in the wrong order'] },
  curfew: { label: 'Out after curfew', where: 'night', when: 'night', severity: 1.2, deliberate: 0.7, harms: null, evidence: [0.4, 10, 'the gate left on the latch'] },
  hoarding: { label: 'Food squirrelled away', where: 'work', severity: 1.5, deliberate: 0.8, harms: 'village', evidence: [0.7, 48, 'crumbs and a loaf under a bed'] },
  wandering: { label: 'Wandered into danger', where: 'any', severity: 1.2, deliberate: 0.1, harms: null, evidence: [0.4, 12, 'a torn sleeve and scraped hands'] },
  stranger: { label: 'Let a stranger in', where: 'work', severity: 1.3, deliberate: 0.1, harms: 'village', evidence: [0.6, 24, 'something missing after a peddler called'] },
  deceit: { label: 'Lied and laid the blame elsewhere', where: 'any', severity: 1.8, deliberate: 1, harms: 'neighbour', evidence: [0.5, 36, 'a borrowed dress, stained and put back'] },
  putUpon: { label: 'Did others’ work and let her own go', where: 'work', severity: 0.8, deliberate: 0, harms: null, evidence: [0.6, 24, 'her own work left undone'] },
  strays: { label: 'Let the beasts stray', where: 'work', severity: 1.0, deliberate: 0.1, harms: 'village', evidence: [0.9, 12, 'sheep in the cabbages'] },
  quarrel: { label: 'Lost it, then quarrelled over it', where: 'any', severity: 0.9, deliberate: 0.3, harms: 'neighbour', evidence: [0.3, 8, 'raised voices by the well'] },
  keeping: { label: 'Kept something that wasn’t hers', where: 'work', severity: 1.3, deliberate: 0.9, harms: 'neighbour', evidence: [0.5, 48, 'a lost purse in a drawer'] },
  theft: { label: 'Took what wasn’t his', where: 'work', severity: 1.6, deliberate: 0.9, harms: 'village', evidence: [0.6, 48, 'iron gone from the store'] },
  reckless: { label: 'Showed off and put someone at risk', where: 'work', severity: 1.3, deliberate: 0.5, harms: 'neighbour', evidence: [0.4, 12, 'a scorch mark and a broken tool'] },
  greed: { label: 'Ate the stock', where: 'work', severity: 1.1, deliberate: 0.6, harms: 'village', evidence: [0.6, 24, 'a pie short and a sticky thumb'] },
  liberties: { label: 'Kissed someone without asking, and ran', where: 'any', severity: 1.6, deliberate: 0.8, harms: 'neighbour', evidence: [0.2, 6, 'someone upset by the green'] },
  shirking: { label: 'Left the work to someone else', where: 'work', severity: 1.1, deliberate: 0.8, harms: 'neighbour', evidence: [0.5, 12, 'someone else hauling his water'] },
  credit: { label: 'Took credit he hadn’t earned', where: 'work', severity: 1.2, deliberate: 0.7, harms: 'neighbour', evidence: [0.3, 24, 'the apprentice’s work, claimed'] },
  blunder: { label: 'Got the instructions wrong', where: 'work', severity: 0.7, deliberate: 0, harms: 'village', evidence: [0.8, 12, 'orders muddled'] },
  truancy: { label: 'Truant from work, and lied about it', where: 'any', severity: 1.1, deliberate: 0.9, harms: 'employer', evidence: [0.5, 12, 'the work not started'] },
  prying: { label: 'Pried into someone’s business', where: 'any', severity: 1.1, deliberate: 0.8, harms: 'neighbour', evidence: [0.3, 12, 'a door tried at night'] },
  selfNeglect: { label: 'Worked herself to exhaustion', where: 'work', severity: 0.8, deliberate: 0.2, harms: null, evidence: [0.5, 12, 'a skipped meal and a burned hand'] },
  // (the engine's own: not from a flaw's tempt, but from what happens)
  overstep: { label: 'Took on discipline without authority', where: 'any', severity: 1.3, deliberate: 1, harms: 'neighbour', evidence: [0, 0, ''] },
  refused: { label: 'Refused a consequence', where: 'any', severity: 1.5, deliberate: 1, harms: null, evidence: [0, 0, ''] },
  asleep: { label: 'Asleep on duty', where: 'work', severity: 1.0, deliberate: 0, harms: 'village', evidence: [0.6, 8, 'straw on him, and the cows in the corn'] },
};
// Expected incidents a day, from how they are. A resident who's just arrived sees about one every two or three days; one who's settled, about
// one a fortnight, rising as they drift.
function rate(st, rel, growth) {
  const pos = x => Math.max(0, x);
  let r = 0.12 + 0.07 * (st.wil - 1) + 0.05 * pos(4 - st.sat) + 0.05 * pos(4 - st.com) + 0.03 * pos(4 - st.att) + 0.03 * pos(st.res - 3);
  r *= 1 - 0.6 * clamp(rel.compliance || 0, 0, 1);
  if (growth === 'settled') r *= 0.35;
  return clamp(r, 0.02, 1.2);
}
function pick(rng, tempt) { return rng.weighted(Object.entries(tempt || {})); }
const text = (kind, who, harmed) => `${who}: ${KINDS[kind] ? KINDS[kind].label.toLowerCase() : kind}${harmed ? ' (' + harmed + ')' : ''}.`;

const api = { KINDS, rate, pick, text };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Incidents = api;
})(typeof window !== 'undefined' ? window : globalThis);
