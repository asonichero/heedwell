// Heedwell — what the correction engine (js/engine/correction.js, from Subbi and Thorn) asks of a person, from a resident: their pain, how wilful
// they are, their word, and what their charter allows; and where they stand with you. The engine knows Subbi's `Sub` helpers by name: these
// are Heedwell's answers to the two it uses.
//   Terms.profile(sim, id) → the engine's profile · Terms.rel(sim, id) → the engine's rel · Terms.position(heedwell's) → the engine's
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// (allows: within their charter; wriggle: how much of what they feel goes into kicking, from their tolerance)
root.Sub = root.Sub || {
  allows(p, consequence, implement) {
    if (consequence !== 'spanking') return false;
    return !implement || implement === 'hand' || p.limits.implements.includes(implement);
  },
  wriggle(p) { return clamp(0.65 - 0.5 * ((p.pain && p.pain.tolerance != null ? p.pain.tolerance : 0.5) - 0.5) + (p.wriggleK || 0), 0.15, 1); },
};
// across the lap is the engine's 'otk'; over the table its 'table'; hands on a chair, bent, its 'arm'; standing, hands on head, its 'worktop'
const POS = { lap: 'otk', case: 'table', chair: 'arm', head: 'worktop' };
function profile(S, id, C) {
  const r = S.residents[id], c = C[id];
  return { pain: Object.assign({ tolerance: 0.5, resilience: 0.5 }, c.pain), meters: { wilfulness: clamp(r.stats.wil / 10, 0, 1) }, word: r.charter.word,
    limits: { consequences: ['spanking'], implements: ['hand'].concat(r.charter.implements || []), bare: !!r.charter.bare },
    wriggleK: c.resist === 'argues' ? 0.08 : c.resist === 'manages' ? -0.08 : 0 };
}
function rel(S, id, by) {
  const r = S.residents[id], i = r.inner, st = r.stats;
  // (with someone else holding authority, less trust in it: a delegate is not you)
  const k = by && by !== 'you' ? 0.7 : 1;
  return { submission: clamp(i.submission / 10, 0, 1) * k, desire: clamp(i.feelings / 20, 0, 1), comfort: clamp(i.trust / 10, 0, 1) * k,
    defiance: clamp(st.wil / 10 * (1 - i.compliance / 16), 0, 1), resentment: clamp(st.res / 10, 0, 1) };
}
root.Terms = { profile, rel, POS };
})(typeof window !== 'undefined' ? window : globalThis);
