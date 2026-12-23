// Heedwell: copied from Subbi (github.com/asonichero/subbi, js/rng.js), which ported it from Thorn. Unchanged but for this line and the adapter in js/engine/terms.js.
// Subbi: a seeded random-number generator (mulberry32). The world keeps its state in the save, so catching up on time away gives the same
// events however often the save is loaded, and the tests are repeatable.
//
//   const r = Rng.create(seed) · r.next() → [0, 1) · r.chance(p) · r.range(a, b) · r.int(a, b) (inclusive) · r.pick(list) · r.weighted([[item, w], …])
//   · r.shuffle(list) · r.state (a number; set it to resume)
(function (root) {
'use strict';
function create(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const r = {
    get state() { return s; },
    set state(v) { s = v >>> 0; },
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    chance: p => r.next() < p,
    range: (a, b) => a + (b - a) * r.next(),
    int: (a, b) => a + Math.floor(r.next() * (b - a + 1)),
    pick: list => list[Math.floor(r.next() * list.length)],
    // ([[item, weight], …]: an item, in proportion to its weight; null if they're all nothing)
    weighted(entries) {
      const total = entries.reduce((n, [, w]) => n + Math.max(0, w), 0);
      if (!(total > 0)) return null;
      let x = r.next() * total;
      for (const [item, w] of entries) { x -= Math.max(0, w); if (x < 0) return item; }
      return entries[entries.length - 1][0];
    },
    shuffle(list) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    },
  };
  return r;
}
// (a seed from a string, for a new world: the sub's name and the moment they were made)
function seedOf(str) {
  let h = 2166136261;
  for (const ch of String(str)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

const api = { create, seedOf };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Rng = api;
})(typeof window !== 'undefined' ? window : globalThis);
