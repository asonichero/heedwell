// Heedwell: a resident as subbi's screens and correction see them. subbi's correction (js/correction.js) and screens read a sub made by
// js/sub.js (Sub.create): how they resist, their meters, pain, terms and word. This makes one from a resident: their style and pain from the
// cast, their meters from birchwood's six stats, their terms from their charter, and their own stop word; and subbi's relationship
// (comfort, desire, defiance, resentment, compliance, submission) from Heedwell's.
//
//   Profile.of(R) → a subbi sub · Profile.rel(R) → subbi's rel · Profile.pronouns(R) → 'she' | 'he' · Profile.look(R) → subbi look
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);
const c01 = x => Math.max(0, Math.min(1, x)), u = s => (s - 1) / 6;
function of(R) {
  const Sub = use('Sub', './sub.js'), Cast = use('Cast', './cast.js'), c = Cast.get(R.id), ch = R.charter;
  const spank = ch.terms.includes('spanking');
  const p = Sub.create({ name: c.called, age: c.age, pronouns: c.gender === 'm' ? 'he' : 'she', body: c.gender === 'm' ? 'm' : 'f', style: c.style, look: c.look,
    pain: c.pain, limits: { consequences: ch.terms.concat(['warning']), implements: spank ? ch.implements : [], later: spank ? ch.later.filter(k => !ch.implements.includes(k)) : [],
      off: ch.offLimits || [], bare: ch.bare, kisses: false, intimacy: false } });
  // (their meters from how they are now: wilfulness from Wilfulness, compliance and mindfulness from Composure and Attention)
  p.meters = { wilfulness: c01(u(R.stats.wil)), compliance: c01(0.5 * u(R.stats.com) + 0.5 * (R.rel.compliance || 0)), mindfulness: c01(u(R.stats.att)) };
  p.word = ch.word;
  return p;
}
const rel = R => ({ comfort: c01(R.rel.trust), desire: c01(R.rel.feelings), defiance: c01(u(R.stats.wil)), resentment: c01(u(R.stats.res)),
  compliance: c01(R.rel.compliance || 0), submission: c01(R.rel.submission || 0) });
const pronouns = R => (use('Cast', './cast.js').get(R.id).gender === 'm' ? 'he' : 'she');
const look = R => use('Sub', './sub.js').look(use('Cast', './cast.js').get(R.id).look);

const api = { of, rel, pronouns, look };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Profile = api;
})(typeof window !== 'undefined' ? window : globalThis);
