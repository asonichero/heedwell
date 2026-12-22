// Heedwell: saving. After subbi's js/save.js: the whole world as versioned JSON on the device (localStorage where there is one), with export
// and import as text, and migrations one version at a time. A save that holds a resident outside 18–25, or one not in the cast, is refused.
//
//   Save.serialize(S) → text · Save.parse(text) → S (or throws) · Save.store(S, key?) · Save.load(key?) → S | null · Save.clear(key?)
//   · Save.VERSION · Save.MIGRATIONS
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);
const VERSION = 1, KEY = 'heedwell.save';
// MIGRATIONS[n] turns a version-n save into version n+1.
const MIGRATIONS = {};

function check(S) {
  const Cast = use('Cast', './cast.js');
  if (!S || typeof S !== 'object' || !S.residents) throw new Error('Not a Heedwell save');
  for (const id in S.residents) {
    const c = Cast.get(id);
    if (!c) throw new Error(`Unknown resident: ${id}`);
    if (!Cast.adult(c.age)) throw new Error('Heedwell residents are adults, 18 to 25');
  }
  for (const id of (S.pool || []).concat(S.letters || [])) if (!Cast.get(id)) throw new Error(`Unknown resident: ${id}`);
  return S;
}
const serialize = S => JSON.stringify(Object.assign({}, S, { _events: undefined }));
function parse(text) {
  let S = JSON.parse(text);
  if (!S || typeof S.v !== 'number') throw new Error('Not a Heedwell save');
  if (S.v > VERSION) throw new Error('This save is from a newer Heedwell');
  while (S.v < VERSION) { const m = MIGRATIONS[S.v]; if (!m) throw new Error(`No way to bring a version ${S.v} save forward`); S = m(S); S.v++; }
  return check(S);
}
const ls = () => (typeof localStorage !== 'undefined' ? localStorage : null);
function store(S, key) { const L = ls(); if (!L) return false; L.setItem(key || KEY, serialize(S)); return true; }
function load(key) { const L = ls(); const t = L && L.getItem(key || KEY); return t ? parse(t) : null; }
function clear(key) { const L = ls(); if (L) L.removeItem(key || KEY); }

const api = { VERSION, KEY, MIGRATIONS, serialize, parse, store, load, clear, check };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Save = api;
})(typeof window !== 'undefined' ? window : globalThis);
