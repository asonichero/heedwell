// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/memory.js).
// Subbi: what the sub remembers. A log of what's happened between you (rules broken, consequences, praise, gifts, neglect, firsts, their
// word used), each event with a salience that fades over time (the stronger the memory, the slower). Counts and firsts are kept even when
// old events are pruned. `known` is what you've found out about them (their favourite food, what helps most in aftercare). Lines draw on
// all of it (js/lines.js), so what they say refers back to what actually happened.
//
//   Memory.create() · Memory.add(M, t, type, data?, salience?) · Memory.last(M, type, pred?) · Memory.since(M, type, now)
//   · Memory.count(M, type, from?, to?) · Memory.recent(M, now, within, types?) · Memory.strength(ev, now) · Memory.prune(M, now, max?)
//   · Memory.learn(M, key, value, t) · Memory.ago(ms)
(function (root) {
'use strict';
const DAY = 86400e3;
const create = () => ({ log: [], counts: {}, firsts: {}, known: {} });
function add(M, t, type, data, salience) {
  const ev = { t, type, d: data || {}, s: salience == null ? 0.5 : Math.max(0, Math.min(1, salience)) };
  M.log.push(ev);
  M.counts[type] = (M.counts[type] || 0) + 1;
  if (M.firsts[type] == null) M.firsts[type] = t;
  return ev;
}
function last(M, type, pred) {
  for (let i = M.log.length - 1; i >= 0; i--) { const e = M.log[i]; if ((!type || e.type === type) && (!pred || pred(e))) return e; }
  return null;
}
const since = (M, type, now) => { const e = last(M, type); return e ? now - e.t : Infinity; };
const count = (M, type, from, to) => M.log.reduce((n, e) => n + (e.type === type && e.t >= (from || -Infinity) && e.t <= (to == null ? Infinity : to) ? 1 : 0), 0);
const recent = (M, now, within, types) => M.log.filter(e => now - e.t <= within && (!types || types.includes(e.type)));
// (how strongly it's held now: a salience-1 memory halves in a fortnight, a salience-0.5 one in about four days, a passing one in a day or so)
const halfLife = s => DAY * (1 + 13 * s * s);
const strength = (e, now) => e.s * Math.pow(0.5, Math.max(0, now - e.t) / halfLife(e.s));
// Keeps the log to `max` events, dropping the most faded first. Counts and firsts stay.
function prune(M, now, max) {
  max = max || 400; if (M.log.length <= max) return 0;
  const drop = M.log.map((e, i) => [strength(e, now), i]).sort((a, b) => a[0] - b[0]).slice(0, M.log.length - max).map(x => x[1]);
  const gone = new Set(drop); M.log = M.log.filter((_, i) => !gone.has(i));
  return drop.length;
}
// Something you've found out about them. True the first time.
function learn(M, key, value, t) { if (M.known[key] === value) return false; M.known[key] = value; M.known[key + 'At'] = t; return true; }
// (how long ago, in words, for lines)
function ago(ms) {
  if (!isFinite(ms)) return 'never';
  const h = ms / 3600e3, d = ms / DAY;
  if (h < 1) return 'just now'; if (h < 12) return 'earlier'; if (d < 1.5) return 'yesterday';
  if (d < 7) return `${['', '', 'two', 'three', 'four', 'five', 'six'][Math.round(d)]} days ago`;
  if (d < 14) return 'last week'; if (d < 45) return 'weeks ago'; return 'ages ago';
}

const api = { DAY, create, add, last, since, count, recent, strength, prune, learn, ago };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Memory = api;
})(typeof window !== 'undefined' ? window : globalThis);
