// Heedwell: the charter. subbi's terms (js/sub.js there: termsOf, limitsOf, TERM_NEEDS), made into a signed document per resident: the
// consequences they accept (in order, each needing the one above it), the implements, what's off limits, whether they accept witnessed
// discipline, who else may hold them to account and for what, and their own stop word.
//
// The night clause is in every charter. Curfew doesn't bind you, so you may come across a curfew-breaker and deal with them there and then;
// every resident accepts that, and accepts the same from a Watcher who's been given night authority, without being asked about it. Taking
// an employee's post is itself a step toward answering to the employer: asked, they say yes on less trust, and despite more of a grudge.
//
// The stop word is birchwood's rule (js/rules.js there: useWord): it stops anything at once and nothing overrides it, and it costs them
// Valued −2, Satisfaction −1, Composure −1, Resentment +1; on the second call (Resentment 6 or more) or the third, they leave for good.
//
//   Charter.CONSEQUENCES · Charter.create(castEntry) · Charter.allows(ch, kind, opts) · Charter.delegateAllows(ch, byId, scope, kind)
//   · Charter.grant(ch, byId, scope, kinds?) · Charter.revoke(ch, byId, scope) · Charter.ask(ch, term, rel) → 'yes' | 'not yet'
//   · Charter.callsToLeave(stats) · Charter.WORD_COST · Charter.DELEGATE_DEFAULT
(function (root) {
'use strict';
// Lightest first. Each needs the one above it.
const CONSEQUENCES = ['warning', 'restitution', 'extraWork', 'lines', 'corner', 'curfew', 'privileges', 'spanking'];
const LABELS = { warning: 'A warning', restitution: 'Restitution', extraWork: 'Extra work', lines: 'Lines', corner: 'Corner time', curfew: 'Curfew', privileges: 'Privileges lost', spanking: 'A spanking' };
const IMPLEMENTS = ['hand', 'hairbrush', 'spoon', 'paddle', 'belt'], LATER = ['paddle', 'belt'];
// What a delegate may give unless both charters say more (the brief: Delegates).
const DELEGATE_DEFAULT = ['warning', 'restitution', 'extraWork', 'lines'];
// How much trust (subbi's comfort) it takes to say yes to adding a term.
const TERM_TRUST = { restitution: 0.1, extraWork: 0.1, lines: 0.2, corner: 0.3, curfew: 0.3, privileges: 0.35, spanking: 0.45, implements: 0.55, witnessed: 0.35, delegate: 0.4, employer: 0.22 };
// How much grudge (Resentment, as 0–1) still lets them say yes.
const TERM_GRUDGE = { employer: 0.45 };
const WORD_COST = { val: -2, sat: -1, com: -1, res: 1 };

function create(c) {
  return {
    terms: CONSEQUENCES.slice(), bare: true, implements: ['hand', 'hairbrush', 'spoon'], later: LATER.slice(), offLimits: [],
    witnessed: c.witnessed !== false, night: true, word: c.word, delegates: [], calls: 0, askedAt: {},
  };
}
// Whether a consequence is allowed. opts: { bare, implement, witnessed }.
function allows(ch, kind, opts) {
  opts = opts || {};
  if (kind === 'warning') return true;
  if (!ch.terms.includes(kind)) return false;
  if (kind === 'corner' && opts.bare && !ch.bare) return false;
  if (kind === 'spanking' && opts.implement && opts.implement !== 'hand' && !ch.implements.includes(opts.implement)) return false;
  if (opts.witnessed && !ch.witnessed) return false;
  return true;
}
// Whether `byId` may give `kind` under this charter, for this scope ('work' or 'night').
function delegateAllows(ch, byId, scope, kind) {
  const d = ch.delegates.find(x => x.by === byId && x.scope === scope);
  return !!d && d.kinds.includes(kind) && allows(ch, kind);
}
function grant(ch, byId, scope, kinds) {
  revoke(ch, byId, scope);
  ch.delegates.push({ by: byId, scope, kinds: (kinds || DELEGATE_DEFAULT).filter(k => k === 'warning' || ch.terms.includes(k)) });
}
function revoke(ch, byId, scope) { ch.delegates = ch.delegates.filter(x => !(x.by === byId && x.scope === scope)); }
// Asking to add something: yes with enough trust and no grudge (subbi: World.askTerm).
function ask(ch, term, rel) {
  const need = TERM_TRUST[term] == null ? 0.3 : TERM_TRUST[term];
  const grudge = TERM_GRUDGE[term] == null ? 0.3 : TERM_GRUDGE[term];
  return (rel.trust >= need && rel.resentment < grudge) ? 'yes' : 'not yet';
}
// On this call they leave: the second if Resentment's 6 or more, otherwise the third.
const callsToLeave = s => (s.res >= 6 ? 2 : 3);

const api = { CONSEQUENCES, LABELS, IMPLEMENTS, LATER, DELEGATE_DEFAULT, TERM_TRUST, TERM_GRUDGE, WORD_COST, create, allows, delegateAllows, grant, revoke, ask, callsToLeave };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Charter = api;
})(typeof window !== 'undefined' ? window : globalThis);
