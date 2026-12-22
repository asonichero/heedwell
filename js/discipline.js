// Heedwell: consequences, and whether they fit. Ported from subbi (js/discipline.js there): every consequence has a weight, every breach a
// severity, and fit decides the outcome. Within 0.7 either way is fair: it builds compliance and restores structure. Too harsh, and it's
// resented. Too light, and the lesson doesn't land. Given for nothing, it's unfair: resented more, and trust and feelings drop. Several
// breaches together, the same one again, and again within a day of being dealt with, weigh as subbi weighs them.
//
// Heedwell's changes: restitution, extra work and curfew are new consequences on subbi's scale (subbi's early night becomes curfew); a
// witnessed consequence weighs a little more, as bare corner time does; and the effects are written in birchwood's six stats (1–7: wil,
// att, res, sat, val, com) alongside subbi's relationship (trust, feelings, compliance, submission, 0–1).
//
//   Discipline.WEIGHT · Discipline.DETAILS · Discipline.weight(kind, opts) · Discipline.spanking(result) · Discipline.severity(breach, history)
//   · Discipline.together(severities) · Discipline.fit(weight, severity) · Discipline.effects(verdict, severity, diff) · Discipline.excuse(breach)
//   · Discipline.gotAway() · Discipline.aftercare(weight, rel) · Discipline.defyChance(stats, rel, kind) · Discipline.choose(severity, allowed)
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r3 = x => Math.round(x * 1000) / 1000;
const DETAILS = {
  extraWork: { hours: [1, 6, 2] }, lines: { count: [10, 50, 20] }, corner: { minutes: [5, 20, 10] },
  curfew: { days: [1, 7, 2] }, privileges: { days: [1, 7, 2] }, spanking: { strokes: [4, 30, 12] },
};
const WEIGHT = { warning: 0.5, restitution: 1.0, extraWork: 1.2, lines: 1.0, corner: 1.3, curfew: 1.7, privileges: 2.0, spanking: 2.6 };
const WITNESSED = 0.2;
const span = (v, [a, b]) => clamp((v - a) / (b - a), 0, 1);
function weight(kind, o) {
  o = o || {};
  const w = (() => {
    switch (kind) {
      // (restitution: putting right what they did; an apology in person to the one they wronged makes it a little more)
      case 'restitution': return 0.9 + (o.apology ? 0.3 : 0);
      case 'extraWork': return 0.9 + 0.7 * span(o.hours == null ? 2 : o.hours, DETAILS.extraWork.hours) + (o.paired ? 0.1 : 0);
      case 'lines': return 0.8 + 0.4 * span(o.count == null ? 20 : o.count, DETAILS.lines.count);
      case 'corner': return 1.0 + 0.6 * span(o.minutes == null ? 10 : o.minutes, DETAILS.corner.minutes) + (o.bare ? 0.2 : 0);
      case 'curfew': return 1.4 + 0.7 * span(o.days == null ? 2 : o.days, DETAILS.curfew.days);
      case 'privileges': return 1.6 + 0.8 * span(o.days == null ? 2 : o.days, DETAILS.privileges.days);
      case 'spanking': return o.result ? spanking(o.result) : o.implement ? spanking({ implements: [o.implement], peak: o.peak == null ? 1 : o.peak, hits: 1 }) : WEIGHT.spanking;
      default: return WEIGHT[kind] || 0;
    }
  })();
  return r3(w + (o.witnessed && kind !== 'warning' ? WITNESSED : 0));
}
// (a spanking's weight, from how it went: what it was given with, and how far it took them: subbi's, unchanged)
const IMPL = { hand: 0, spoon: 0.25, hairbrush: 0.3, paddle: 0.5, belt: 0.5 };
function spanking(res) {
  const imp = Math.max(0, ...(res.implements || ['hand']).map(k => IMPL[k] || 0)), pk = res.peak || 0;
  return r3(1.6 + imp + 0.9 * Math.min(1, pk) + 0.4 * Math.max(0, pk - 1) + (res.hits > 0 ? 0 : -1));
}
// How serious a breach is. breach: { severity (the incident's), deliberate, playful, how ('confessed' | …), ownedAsked }.
// history: { repeats (the same kind in the last week), again ({ weight } of what it was dealt with, within a day before) }.
const AGAIN = { hours: 24, more: 0.6, step: 0.5 };
function severity(b, history) {
  if (!b) return 0;
  let s = b.severity || 1;
  if (b.playful) return Math.max(0.5, s - 0.3);
  if (b.deliberate) s += 0.6;
  s += Math.min(0.6, 0.2 * ((history && history.repeats) || 0));
  const A = history && history.again;
  if (A) s = Math.max(s + AGAIN.more, (A.weight || 0) + AGAIN.step);
  if (b.how === 'confessed') s -= 0.5; else if (b.ownedAsked) s -= 0.3;
  return r3(Math.max(0.5, s));
}
// Several at once: the most serious, and a third of each of the others on top, up to one and a half more, capped at 3.3 (subbi's).
function together(sevs) {
  if (!sevs.length) return 0;
  const s = sevs.slice().sort((a, b) => b - a);
  return r3(Math.min(3.3, s[0] + Math.min(1.5, s.slice(1).reduce((n, x) => n + x / 3, 0))));
}
function fit(w, sev) {
  if (!(sev > 0)) return { verdict: 'unwarranted', diff: w };
  const diff = r3(w - sev);
  return { verdict: diff > 0.7 ? 'harsh' : diff < -0.7 ? 'lenient' : 'fair', diff };
}
// What it does. stats: changes to the six (1–7); rel: changes to trust, feelings, compliance, submission (0–1).
function effects(verdict, sev, diff) {
  switch (verdict) {
    case 'fair': return { stats: { wil: -0.35, com: 0.35, att: 0.15 }, rel: { trust: 0.006, compliance: 0.05, submission: 0.01 } };
    case 'lenient': return { stats: { wil: 0.1, com: -0.05 }, rel: { compliance: 0.01 } };
    case 'harsh': { const x = Math.max(0, diff - 0.7); return { stats: { res: r3(0.2 + 0.6 * x), val: r3(-0.15 - 0.4 * x), wil: -0.1 }, rel: { trust: r3(-0.02 * x), feelings: r3(-0.02 - 0.02 * x), compliance: 0.02 }, harsh: true }; }
    case 'unwarranted': return { stats: { res: 1.0, val: -0.8, sat: -0.3 }, rel: { trust: -0.06, feelings: -0.06 }, unfair: true };
  }
  return { stats: {}, rel: {} };
}
// Letting a breach you know about slide: less harm if they owned up.
const excuse = b => (b.how === 'confessed' || b.ownedAsked ? { stats: { com: -0.05 }, rel: { trust: 0.01 } } : { stats: { wil: 0.2, com: -0.1 }, rel: { compliance: -0.02 } });
// Never found out: they got away with it.
const gotAway = () => ({ stats: { wil: 0.08, com: -0.04 }, rel: { compliance: -0.01 } });
// Aftercare, scaled by how much there was to come back from (subbi's k: the weight against a spanking's, squared).
function aftercare(w, rel) {
  const k = clamp(Math.pow(w / WEIGHT.spanking, 2), 0.15, 1);
  return { stats: { val: r3(0.45 * k), res: r3(-0.35 * k), sat: r3(0.1 * k) }, rel: { trust: r3(0.03 * k * (1 - 0.5 * (rel.trust || 0))), feelings: r3(0.01 * k), submission: r3(0.04 * k * (rel.compliance || 0)) } };
}
// The chance they don't take it (walking out of the corner, skipping the extra work, breaking curfew); a warning or a spanking can't be refused.
const defyChance = (st, rel, kind) => (kind === 'warning' || kind === 'spanking' ? 0
  : clamp(0.06 * (st.wil - 1) + 0.06 * (st.res - 1) - 0.4 * (rel.submission || 0) - 0.2 * (rel.trust || 0), 0, 0.5));
// The consequence that fits best among those allowed: the closest weight to the severity, lighter on a tie. → { kind, opts, weight }
function choose(sev, allowed, extra) {
  const opts = extra || {};
  const cands = [];
  for (const kind of allowed) {
    if (kind === 'spanking') for (const impl of ['hand', 'spoon', 'hairbrush']) { if (!opts.implements || opts.implements.includes(impl)) cands.push({ kind, opts: { implement: impl, peak: 1 } }); }
    else if (DETAILS[kind]) { const k = Object.keys(DETAILS[kind])[0], [a, b, d] = DETAILS[kind][k]; for (const v of [a, d, b]) cands.push({ kind, opts: { [k]: v } }); }
    else cands.push({ kind, opts: {} });
  }
  for (const c of cands) { c.opts.witnessed = !!opts.witnessed; c.weight = weight(c.kind, c.opts); }
  cands.sort((x, y) => Math.abs(x.weight - sev) - Math.abs(y.weight - sev) || x.weight - y.weight);
  return cands[0] || { kind: 'warning', opts: {}, weight: WEIGHT.warning };
}

const api = { DETAILS, WEIGHT, WITNESSED, IMPL, AGAIN, weight, spanking, severity, together, fit, effects, excuse, gotAway, aftercare, defyChance, choose };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Discipline = api;
})(typeof window !== 'undefined' ? window : globalThis);
