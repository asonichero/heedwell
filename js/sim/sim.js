// Heedwell — the rules. Pure functions over a plain-JSON state, so the game saves cleanly and the rules test in Node.
//
// The core loop (design doc, "Incidents"): a flaw produces an incident; you find out (in the act, by evidence, by confession, or by word of
// others); you hear the people involved; you decide what's fair (a verdict, then let it go, a warning, or a spanking with follow-ons the
// charter allows). Fit decides the outcome. Around it: the clock, where everyone is (their routine, bent by their flaw), charters and the
// stop word, aftercare, the Watcher's night round, delegates, growth and drift, leaving, letters and interviews, homes, jobs and the ledger.
//
// Time: s.day (1…), s.min (minutes from midnight; the day runs from 6.00 to your bedtime, past midnight as 24.00+).
(function (root) {
'use strict';
const isNode = typeof module !== 'undefined' && module.exports;
const CAST = isNode ? require('../data/cast.js') : root.HeedCast;
const WORLD = isNode ? require('../data/world.js') : root.HeedWorld;
const { ROLES, HOUSES, COTTAGES, INCIDENTS, DAYS, SEASONS, CURFEW, BELL, WAKE } = WORLD;
const C = CAST.CAST;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// The state carries its own random stream (so a saved game goes on the same way).
const rand = s => { s.rng = (s.rng + 0x6D2B79F5) | 0; let t = s.rng; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const pick = (s, a) => a[Math.floor(rand(s) * a.length)];
// A stable hash of a few numbers to 0..1 (routines must be the same every time they're asked).
const hash = (...n) => { let h = 2166136261; for (const x of n) { const v = typeof x === 'string' ? [...x].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) : x | 0; h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; } return (h >>> 0) / 4294967296; };

const STATS = ['wil', 'att', 'res', 'sat', 'val', 'com'];
const STAT_NAMES = { wil: 'Wilfulness', att: 'Attention', res: 'Resentment', sat: 'Satisfaction', val: 'Valued', com: 'Composure' };
const INNER = ['compliance', 'submission', 'trust', 'feelings', 'brat', 'forgive'];
const DEFAULT_TERMS = () => ({ spanking: true, implements: ['hand', 'hairbrush', 'spoon'], followons: ['restitution', 'extra', 'lines', 'corner', 'curfew', 'privileges'], bare: false, witnessed: true, offLimits: [], delegates: [], night: true, house: [] });

// ── A new game ──────────────────────────────────────────────────
function newGame(opts = {}) {
  const s = {
    v: 1, seed: opts.seed || 1, rng: opts.seed || 1, mix: opts.mix || 'everyone', title: opts.title || 'Sir', you: { looks: opts.looks || 'a' },
    day: 1, min: WAKE, residents: {}, pool: [], gone: [], letters: [], incidents: [], nextInc: 1, notices: [],
    ledger: { coin: 300, entries: [] }, houses: {}, implements: ['hand', 'hairbrush', 'spoon'], orders: [], record: {}, reports: [], authority: {}, overturned: 0,
    aftercareDue: {}, heldTonight: [], village: { morale: 5 }, flags: {},
  };
  for (const [id, h] of Object.entries(HOUSES)) s.houses[id] = { occupants: [], derelict: !!h.derelict };
  s.pool = CAST.pool(s.mix);
  for (const id of CAST.TRIOS[s.mix]) admit(s, id, { role: null, starting: true });
  s.pool = s.pool.filter(id => !s.residents[id]);
  s.letters.push({ id: firstLetter(s), day: 2 });
  note(s, 'Welcome to Heedwell. ' + Object.keys(s.residents).map(id => C[id].short).join(', ') + ' are here, and their charters are in your study.');
  return s;
}
function firstLetter(s) { const keyless = keyRolesOpen(s).map(r => defaultFor(s, r)).filter(id => id && s.pool.includes(id)); return keyless[0] || s.pool[0]; }

// Taking someone in: their stats, a charter (their own terms), a role and a bed.
function admit(s, id, o = {}) {
  const c = C[id];
  const r = s.residents[id] = {
    id, stats: { ...c.stats }, inner: { ...c.inner }, structure: 5, calls: 0, stage: 'tested', stageDays: 0, joined: s.day, repeats: {},
    charter: { ...DEFAULT_TERMS(), word: c.word, calls: s.title, signed: s.day, notYet: {} }, role: null, house: null, bed: null,
    memory: [], curfewUntil: 0, privilegesUntil: 0, owed: [], lines: null, lastFair: -99, aftercareMissed: 0, moodText: null, carry: {},
  };
  // what they rule out entirely, and whether they'll be seen: a little variety, from who they are
  if (c.quirk && c.quirk.proud) r.charter.witnessed = false;
  if (id === 'eira' || id === 'adela') r.charter.offLimits.push('Being disciplined in the street');
  assignRole(s, id, o.role || roleFor(s, id));
  return r;
}
// The role they'd take: their default, or the key role they stand in for (single-gender games), or any open one.
function roleFor(s, id) {
  const c = C[id];
  for (const [rk, R] of Object.entries(ROLES)) if (R.stand && R.stand[s.mix] === id && !holder(s, rk)) return rk;
  if (!holder(s, c.role) && !(ROLES[c.role].stand && ROLES[c.role].stand[s.mix] && s.mix !== 'everyone' && !CAST.pool(s.mix).includes(ROLES[c.role].default))) return c.role;
  if (!holder(s, c.role)) return c.role;
  const open = Object.keys(ROLES).filter(rk => !holder(s, rk)); return open.find(rk => ROLES[rk].key) || open[0];
}
const holder = (s, rk) => Object.values(s.residents).find(r => r.role === rk);
const defaultFor = (s, rk) => { const R = ROLES[rk]; return (R.stand && R.stand[s.mix]) || (CAST.pool(s.mix).includes(R.default) ? R.default : null); };
const keyRolesOpen = s => Object.keys(ROLES).filter(rk => ROLES[rk].key && !holder(s, rk));

// Roles and housing (design doc, "Where residents live"): a job's house if it has one, else the next free cottage berth, in order.
function assignRole(s, id, rk) {
  const r = s.residents[id]; if (!r) return;
  if (r.house) { const h = s.houses[r.house]; h.occupants = h.occupants.filter(x => x !== id); }
  r.role = rk; r.house = null; r.bed = null;
  const R = ROLES[rk];
  if (R && R.house && s.houses[R.house] && s.houses[R.house].occupants.length < HOUSES[R.house].berths) { r.house = R.house; }
  else { for (const ck of COTTAGES) { const h = s.houses[ck]; if (!h.derelict && h.occupants.length < (s.mix === 'everyone' ? 2 : 1)) { r.house = ck; break; } } }
  if (!r.house) for (const ck of COTTAGES) { const h = s.houses[ck]; if (!h.derelict && h.occupants.length < 2) { r.house = ck; break; } }
  if (r.house) {
    const h = s.houses[r.house]; h.occupants.push(id);
    const beds = HOUSES[r.house].beds, taken = h.occupants.map(o => s.residents[o] && s.residents[o].bed);
    r.bed = (R && R.house === r.house && beds.find(b => b.endsWith(rk))) || beds.find(b => !taken.includes(b)) || beds[0];
  }
  return r.house;
}
const freeBerths = s => { let n = 0; for (const [k, h] of Object.entries(s.houses)) if (!h.derelict) n += HOUSES[k].berths - h.occupants.length; return n; };

// ── Notices (what the game tells you) ───────────────────────────
function note(s, text, kind = 'info') { s.notices.push({ day: s.day, min: s.min, text, kind }); if (s.notices.length > 200) s.notices.shift(); }

// ── The clock ───────────────────────────────────────────────────
const dayName = d => DAYS[(d - 1) % 7];
const isLay = d => (d - 1) % 7 === 6;
const season = d => SEASONS[Math.floor((d - 1) / 28) % 4];
function clock(min) { const m = ((min % 1440) + 1440) % 1440, h = Math.floor(m / 60), mm = m % 60, h12 = h % 12 || 12; return h12 + (mm ? '.' + String(mm).padStart(2, '0') : '') + (h < 12 ? ' in the morning' : h < 17 ? ' in the afternoon' : h < 21 ? ' in the evening' : ' at night'); }
function clockShort(min) { const m = ((min % 1440) + 1440) % 1440, h = Math.floor(m / 60), mm = m % 60; return (h % 12 || 12) + ':' + String(mm).padStart(2, '0') + (h < 12 ? 'am' : 'pm'); }
const curfewFor = (s, r) => (r.curfewUntil >= s.day ? CURFEW - 120 : CURFEW);

// ── Where everyone is (design doc, "Routines"): from the day and the time, the same every time it's asked. A flaw bends it. ──
// → { at: 'village' | interior id, spot: a place name or a station, doing: 'work'|'home'|'sleep'|'leisure'|'walk'|'inn'|'away' }
function whereIs(s, id, day = s.day, min = s.min) {
  const r = s.residents[id]; if (!r) return null;
  const R = ROLES[r.role] || {}, lay = isLay(day), h = min / 60, home = r.house ? HOUSES[r.house].interior : null;
  // an incident in progress puts them where it happens
  const live = s.incidents.find(i => i.who === id && i.day === day && min >= i.min && min < i.min + 60);
  if (live) return { at: live.at, spot: live.spot, doing: 'incident', inc: live.id };
  // the Watcher's night: out from the bell at a quarter past nine till dawn, then sleeps till after lunch
  if (R.night) {
    if (h >= 21.25 || h < 6) return { at: 'village', spot: h < 22 ? 'bell' : roundSpot(day, min), doing: 'work' };
    if (h < 13.5) return { at: home, spot: r.bed, doing: 'sleep' };
  }
  const [w0, w1] = R.hours || [8, 17], late = hash(day, id, 'late') < lateChance(r) ? 1 : 0;
  // sleep
  const bed = curfewFor(s, r) / 60 + 0.5 + (r.stats.wil >= 7 ? 0.5 : 0);
  if (h >= bed || h < (lay ? 7.5 : Math.min(6.5, w0 + 0.1))) return { at: home, spot: r.bed, doing: 'sleep' };
  // work
  if (!lay && h >= w0 + late * 0.75 && h < w1) {
    // a work day has a break at midday (an hour), spent at home or the inn or on the green
    if (!R.night && h >= 12 && h < 13 && R.place !== 'inn') return { at: 'village', spot: hash(day, id, 'noon') < 0.5 ? 'green' : 'bench', doing: 'leisure' };
    return workSpot(r, R);
  }
  // evenings: the inn (privileges allowing), the green, a friend's, home
  if (h >= 17 && h < bed) {
    const roll = hash(day, id, Math.floor(h));
    if (r.privilegesUntil >= day || r.curfewUntil >= day) return { at: home, spot: 'table', doing: 'home' };
    if (roll < 0.35 && h >= 18) return { at: 'inn', spot: hash(day, id) < 0.5 ? 'drinker' : 'drinker2', doing: 'inn' };
    if (roll < 0.6 && h < 21) return { at: 'village', spot: ['green', 'bench', 'pond', 'well'][Math.floor(hash(day, id, 'g') * 4)], doing: 'leisure' };
    return { at: home, spot: 'table', doing: 'home' };
  }
  // early morning before work, and Lay day
  if (lay && h >= 10 && h < 17) return { at: 'village', spot: ['green', 'bench', 'pond', 'meadow', 'orchard', 'well'][Math.floor(hash(day, id, 'lay', Math.floor(h / 2)) * 6)], doing: 'leisure' };
  return { at: home, spot: 'table', doing: 'home' };
}
function workSpot(r, R) {
  if (!R.place) return { at: 'village', spot: 'green', doing: 'work' };
  const INTERIOR = ['bakery', 'inn', 'forge', 'mill', 'barn', 'washhouse', 'chandlery', 'workshop', 'manor'];
  if (INTERIOR.includes(R.place)) return { at: R.place, spot: R.station, doing: 'work' };
  return { at: 'village', spot: R.place, doing: 'work' };
}
const ROUND = ['bell', 'street', 'innYard', 'green', 'millLane', 'pinfold', 'well', 'manor'];
const roundSpot = (day, min) => ROUND[Math.floor(((min - 21 * 60) / 25 + day) % ROUND.length + ROUND.length) % ROUND.length];
const lateChance = r => clamp(0.05 + (r.stats.wil - 4) * 0.03 + (5 - r.stats.att) * 0.03, 0, 0.35);

// ── Incidents ───────────────────────────────────────────────────
// Likelier with low needs, brat pressure, high Wilfulness and low compliance; less likely after consistency and recent fair correction.
function incidentChance(s, r) {
  const st = r.stats, inn = r.inner;
  let p = 0.018;
  p *= 0.55 + st.wil / 9; p *= 0.7 + inn.brat / 15; p *= 1.3 - inn.compliance / 14; p *= 1.45 - r.structure / 11;
  p *= 0.8 + Math.max(0, 5 - st.sat) / 10 + Math.max(0, 5 - st.val) / 12;
  if (s.day - r.lastFair <= 2) p *= 0.6;
  if (r.stage === 'turning') p *= 0.6; if (r.stage === 'settled') p *= 0.25;
  return p;
}
// Each hour, for each resident: perhaps an incident. → the incident, or null
function rollIncident(s, id) {
  const r = s.residents[id], c = C[id];
  if (rand(s) >= incidentChance(s, r)) return null;
  const h = Math.floor(s.min / 60) % 24 + (s.min >= 1440 ? 24 : 0);
  const types = c.incidents.filter(t => { const T = INCIDENTS[t]; if (!T) return false; const [a, b] = T.hours; const hh = s.min / 60; return hh >= a && hh < b; });
  if (!types.length) return null;
  const type = pick(s, types);
  return makeIncident(s, id, type);
}
function makeIncident(s, id, type, o = {}) {
  const T = INCIDENTS[type], r = s.residents[id];
  const others = Object.keys(s.residents).filter(x => x !== id);
  const owner = o.owner || (others.length ? pick(s, others) : null);
  // where it happens
  let at = 'village', spot = T.where;
  const ownerHome = owner && s.residents[owner].house ? HOUSES[s.residents[owner].house].interior : null, ownHome = r.house ? HOUSES[r.house].interior : null;
  const R = ROLES[r.role] || {};
  if (T.where === 'owner') { at = ownerHome || 'village'; spot = 'table'; }
  else if (T.where === 'home') { at = ownHome || 'village'; spot = r.bed || 'table'; }
  else if (T.where === 'work') { const w = workSpot(r, R); at = w.at; spot = w.spot; }
  else if (['manor', 'inn', 'bakery', 'mill', 'forge', 'chandlery', 'washhouse', 'barn', 'workshop'].includes(T.where)) { at = T.where; spot = null; }
  if ((T.where === 'owner' || T.text.includes('{owner}')) && !owner) return null;
  const cause = rand(s) < 0.12 && T.weight <= 2 && !T.trap ? 'accident' : (r.inner.brat >= 7 && rand(s) < 0.3 ? 'brat' : T.cause);
  const inc = {
    id: s.nextInc++, type, who: id, owner, at, spot, day: s.day, min: s.min, weight: T.weight, cause, trap: !!T.trap,
    text: fill(T.text, id, owner), evidence: fill(T.evidence, id, owner), fix: T.fix ? fill(T.fix, id, owner) : null,
    until: s.day * 1440 + s.min + T.lasts * 60, found: null, witnesses: [], status: 'open', denied: false, confessed: false, told: [],
  };
  // who saw it: anyone in the same place at the time
  for (const o2 of others) { const w = whereIs(s, o2); if (w && w.at === at && (at !== 'village' || w.spot === spot)) inc.witnesses.push(o2); }
  if (owner && T.harmed === 'owner' && !inc.witnesses.includes(owner) && rand(s) < 0.3) inc.witnesses.push(owner);
  r.repeats[type] = (r.repeats[type] || 0) + 1; inc.repeat = r.repeats[type];
  s.incidents.push(inc);
  return inc;
}
function fill(t, id, owner) {
  if (!t) return t;
  const c = C[id], o = owner ? C[owner] : null, f = c.sex === 'f';
  return t.replace(/\{who\}/g, c.short).replace(/\{owner\}/g, o ? o.short : 'someone').replace(/\{them\}/g, f ? 'her' : 'him').replace(/\{their\}/g, f ? 'her' : 'his').replace(/\{theirs\}/g, f ? 'hers' : 'his').replace(/\{they\}/g, f ? 'she' : 'he');
}
const now = s => s.day * 1440 + s.min;
const openIncidents = s => s.incidents.filter(i => i.status === 'open' || i.status === 'known' || i.status === 'held');
const knownIncidents = s => s.incidents.filter(i => i.status === 'known' || i.status === 'held');
// Evidence lying about to be found, at a place: incidents still open (not yet known) with time left.
const evidenceAt = (s, at, spot) => s.incidents.filter(i => i.status === 'open' && now(s) < i.until && i.at === at && (at !== 'village' || !spot || i.spot === spot));

// You find out. how: 'act' (you saw it), 'evidence', 'confession', 'word' (someone told you: by), 'report' (the Watcher)
function discover(s, incId, how, by) {
  const i = s.incidents.find(x => x.id === incId); if (!i || (i.status !== 'open')) return null;
  i.status = 'known'; i.found = { how, by: by || null, day: s.day, min: s.min };
  if (how === 'confession') i.confessed = true;
  note(s, how === 'act' ? 'You saw it: ' + i.text + '.' : how === 'evidence' ? 'You found: ' + i.evidence + '.' : how === 'confession' ? C[i.who].short + ' owned up: ' + i.text + '.' : how === 'report' ? 'The Watcher reports: ' + i.text + '.' : C[by].short + ' told you: ' + i.text + '.', 'incident');
  return i;
}
// Missed: the evidence faded and nobody told. They got away with it: structure drops, Wilfulness rises.
function expire(s) {
  for (const i of s.incidents) if (i.status === 'open' && now(s) >= i.until) {
    i.status = 'missed'; const r = s.residents[i.who]; if (!r) continue;
    r.structure = clamp(r.structure - 0.6, 0, 10); bump(s, i.who, 'wil', 0.5, 'missed');
  }
  // held too long (two days) is letting it slide
  for (const i of s.incidents) if (i.status === 'held' && s.day - i.heldDay >= 2) { i.status = 'slid'; const r = s.residents[i.who]; if (r) { r.structure = clamp(r.structure - 0.8, 0, 10); bump(s, i.who, 'wil', 1, 'slid'); bump(s, i.who, 'res', 0.5, 'slid'); } note(s, 'You never dealt with ' + C[i.who].short + '’s ' + INC_SHORT(i) + '. It has slid.', 'warn'); }
}
const INC_SHORT = i => i.type.replace(/-/g, ' ');

// Would they own up if asked? (trust and guilt; a liar by reflex lies first)
function wouldConfess(s, id, inc) {
  const r = s.residents[id], q = C[id].quirk || {};
  let p = 0.25 + r.inner.trust / 20 + r.inner.compliance / 25 - r.stats.wil / 25 + (inc.cause === 'careless' ? 0.1 : 0) - (q.liesByReflex ? 0.3 : 0);
  if (C[id].resist === 'manages' && inc.trap) p -= 0.2;
  return rand(s) < clamp(p, 0.05, 0.95);
}
// Asking "anything you need to tell me?": they own up to one, or don't.
function askConfess(s, id) {
  const pend = s.incidents.filter(i => i.who === id && i.status === 'open');
  if (!pend.length) return { none: true };
  const inc = pend[0];
  if (wouldConfess(s, id, inc)) { discover(s, inc.id, 'confession'); return { inc, owned: true }; }
  return { inc: null, owned: false };
}
// Would a witness tell you? (depending on temperament and how they get on)
function wouldTell(s, witness, inc) {
  const w = s.residents[witness]; if (!w) return 'quiet';
  if (inc.owner === witness) return rand(s) < 0.6 ? 'tell' : 'quiet';
  const p = 0.2 + w.inner.compliance / 25 + (C[witness].quirk && C[witness].quirk.takesCharge ? 0.25 : 0) - w.inner.brat / 30;
  const r = rand(s);
  return r < p ? 'tell' : r < p + 0.12 + w.inner.feelings / 60 ? 'cover' : 'quiet';
}

// ── Hearing and deciding ────────────────────────────────────────
// Their account when asked: owning up, or a denial (a lie if it was them, and it's on purpose or they're a liar by reflex).
function account(s, inc, asked) {
  const isThem = inc.who === asked;
  if (!isThem) return { kind: 'witness', line: inc.witnesses.includes(asked) ? (wouldTell(s, asked, inc) === 'tell' ? 'I saw it. It was ' + C[inc.who].short + '.' : wouldTell(s, asked, inc) === 'cover' ? 'I didn’t see anything. Truly.' : 'I’d rather not say.') : 'I wasn’t there.' };
  if (inc.confessed) return { kind: 'owned', line: pick(s, C[asked].lines.own) };
  if (wouldConfess(s, asked, inc)) { inc.confessed = true; return { kind: 'owned', line: pick(s, C[asked].lines.own) }; }
  inc.denied = true; return { kind: 'denied', line: pick(s, C[asked].lines.deny) };
}
// What would be fair: the answer and, for a spanking, the band of distress it needs (0 Minimal … 4 Severe). Their Wilfulness sets the base,
// the weight of the breach, a repeat, a lie and a breach within a day of the last all add.
const BANDS = ['Minimal', 'Light', 'Moderate', 'Firm', 'Severe'];
const BAND_CUTS = [0.2, 0.55, 0.9, 1.2, 1.5];
function deserved(s, inc) {
  const r = s.residents[inc.who];
  if (!r) return { answer: 'letgo', band: 0, why: 'They have gone.' };
  if (inc.cause === 'accident') return { answer: 'letgo', band: 0, why: 'It was an accident.' };
  if (inc.trap) return { answer: 'warning', band: 0, gentle: true, why: 'What they needed was to be noticed, and told to stop.' };
  let weight = inc.weight + (inc.repeat >= 3 ? 1 : 0) + (inc.denied && !inc.confessed ? 1 : 0) + (s.day - r.lastFair <= 1 ? 1 : 0) - (inc.confessed && inc.found && inc.found.how === 'confession' ? 1 : 0);
  if (weight <= 1 && inc.repeat <= 1) return { answer: 'warning', band: 0, why: 'A first, light slip: a warning fits.' };
  const wb = r.stats.wil <= 2 ? 0 : r.stats.wil <= 4 ? 1 : r.stats.wil <= 6 ? 2 : 3;
  const band = clamp(wb + Math.max(0, weight - 2), 0, 4);
  return { answer: 'spanking', band, why: 'A real breach' + (inc.repeat >= 3 ? ', and not the first time' : '') + (inc.denied ? ', and lied about' : '') + '.' };
}
const reachedBand = peak => { const i = BAND_CUTS.findIndex(c => peak < c); return i < 0 ? 5 : i; };

// Decide. d: { verdict ('them'|'accident'|'other'), other (who you blame instead), answer ('letgo'|'warning'|'spanking'), peak (highest
// distress the scene reached), tooHarsh, word (the stop word was called), followons: [...], witnessed: bool }
// → { fit ('well'|'lenient'|'harsh'|'nothing'|'gentle'), text, changes: [{ id, stat, d }] }
function decide(s, incId, d) {
  const inc = s.incidents.find(i => i.id === incId); if (!inc) return null;
  const changes = [], target = d.verdict === 'other' ? d.other : inc.who, r = s.residents[target];
  inc.status = 'dealt'; inc.dealt = { ...d, day: s.day };
  const want = deserved(s, inc);
  let fit;
  // wrong verdicts
  if (d.verdict === 'other' && d.other !== inc.who) {
    fit = 'nothing';
    if (d.answer !== 'letgo' && r) { bumpRec(s, target, 'res', 2, changes); bumpRec(s, target, 'val', -1, changes); r.inner.trust = clamp(r.inner.trust - 1, 0, 10); r.inner.feelings = clamp(r.inner.feelings - 1, 0, 10); }
    const cul = s.residents[inc.who]; if (cul) { cul.structure = clamp(cul.structure - 1, 0, 10); bumpRec(s, inc.who, 'wil', 1, changes); }
    return finish(s, inc, target, fit, changes, d);
  }
  if (d.verdict === 'accident') {
    fit = inc.cause === 'accident' ? 'well' : 'lenient';
    if (fit === 'lenient' && r) { r.structure = clamp(r.structure - 0.5, 0, 10); bumpRec(s, target, 'wil', 0.5, changes); }
    if (fit === 'well' && r) bumpRec(s, target, 'val', 0.5, changes);
    return finish(s, inc, target, fit, changes, d);
  }
  // the right person: how the answer fits
  const order = { letgo: 0, warning: 1, spanking: 2 };
  if (inc.cause === 'accident' && d.answer !== 'letgo') fit = d.answer === 'warning' ? 'harsh1' : 'nothing';
  else if (want.gentle) fit = d.answer === 'spanking' ? 'harsh' : d.answer === 'warning' ? 'gentle' : 'lenient';
  else if (order[d.answer] < order[want.answer]) fit = 'lenient';
  else if (order[d.answer] > order[want.answer]) fit = want.answer === 'letgo' ? 'nothing' : 'harsh';
  else if (d.answer === 'spanking') {
    const reached = d.tooHarsh ? 5 : reachedBand(d.peak || 0), diff = reached - want.band;
    fit = diff === 0 ? 'well' : diff === -1 ? 'short1' : diff < -1 ? 'lenient' : diff === 1 ? 'harsh1' : 'harsh';
    inc.reached = reached; inc.wanted = want.band;
  } else fit = 'well';
  // a stop word called makes it too harsh whatever the breach, when they were holding back
  if (d.heldBack) fit = 'harsh';
  applyFit(s, target, fit, changes, d, inc);
  return finish(s, inc, target, fit, changes, d);
}
function applyFit(s, id, fit, changes, d, inc) {
  const r = s.residents[id]; if (!r) return;
  const q = C[id].quirk || {}, sev = q.unmovedBySeverity ? 0.4 : 1;
  if (fit === 'well' || fit === 'gentle') {
    r.inner.compliance = clamp(r.inner.compliance + 0.6, 0, 10); r.inner.submission = clamp(r.inner.submission + 0.4, 0, 10); r.structure = clamp(r.structure + 1.2, 0, 10);
    bumpRec(s, id, 'wil', -(q.halfWilfulness ? 0.5 : 1), changes); bumpRec(s, id, 'res', r.stats.val <= 3 ? 0.3 : -0.5, changes); bumpRec(s, id, 'val', 1, changes);
    if (fit === 'gentle') bumpRec(s, id, 'sat', 1, changes);
    r.lastFair = s.day; r.inner.trust = clamp(r.inner.trust + 0.4, 0, 10);
  } else if (fit === 'short1') { r.structure = clamp(r.structure + 0.5, 0, 10); bumpRec(s, id, 'wil', -0.5, changes); r.lastFair = s.day; }
  else if (fit === 'lenient') { if (q.readsLetGoAsNothing) bumpRec(s, id, 'wil', 1, changes); bumpRec(s, id, 'com', -0.5, changes); r.structure = clamp(r.structure - 0.3, 0, 10); }
  else if (fit === 'harsh1') { if (!(q.shrugsSmallOvershoot && r.stats.val >= 5)) { bumpRec(s, id, 'res', 1 * sev, changes); } bumpRec(s, id, 'wil', -0.5, changes); if (q.overReadsAsAbandon) bumpRec(s, id, 'val', -1, changes); r.structure = clamp(r.structure + 0.6, 0, 10); }
  else if (fit === 'harsh' || fit === 'nothing') { bumpRec(s, id, 'res', 2 * sev, changes); bumpRec(s, id, 'val', -1, changes); r.inner.feelings = clamp(r.inner.feelings - 1, 0, 10); r.inner.trust = clamp(r.inner.trust - 0.8, 0, 10); }
  // a witnessed consequence weighs a little more and costs a proud resident Composure
  if (d.witnessed && d.answer === 'spanking') { if (q.proud) bumpRec(s, id, 'com', -1, changes); r.structure = clamp(r.structure + 0.3, 0, 10); }
}
function finish(s, inc, target, fit, changes, d) {
  const r = s.residents[target];
  if (r) {
    r.memory.push({ day: s.day, type: inc.type, fit, answer: d.answer }); if (r.memory.length > 30) r.memory.shift();
    if (d.answer === 'spanking') s.aftercareDue[target] = { day: s.day, min: s.min, fit };
    for (const f of d.followons || []) owe(s, target, f, inc);
    // the village sees it: fair steadies it; unfair spreads Resentment
    if (fit === 'harsh' || fit === 'nothing') for (const o of Object.values(s.residents)) if (o.id !== target && rand(s) < 0.4) bump(s, o.id, 'res', 0.5, 'village');
    if (fit === 'well') s.village.morale = clamp(s.village.morale + 0.2, 0, 10);
  }
  const FIT_TEXT = { well: 'That fitted.', gentle: 'That was what they needed.', short1: 'A little short of what was needed, but it landed.', lenient: 'Too lenient: it didn’t restore anything.', harsh1: 'A little more than was needed.', harsh: 'Too harsh for what it was.', nothing: 'A consequence given for nothing.' };
  return { fit, text: FIT_TEXT[fit], changes, target, inc };
}
// Follow-ons owed: restitution, extra work, lines, corner time (served at once in the scene), an earlier curfew, lost privileges.
function owe(s, id, f, inc) {
  const r = s.residents[id]; if (!r) return;
  if (f === 'curfew') r.curfewUntil = s.day + 3;
  else if (f === 'privileges') r.privilegesUntil = s.day + 4;
  else if (f === 'lines') r.lines = { due: s.day + 1, count: 50, text: 'I will ' + (C[id].sex === 'f' ? 'mind' : 'mind') + ' what is not mine.' };
  else if (f === 'restitution') r.owed.push({ kind: 'restitution', what: inc.fix || 'Put right what was done', to: inc.owner, due: s.day + 2 });
  else if (f === 'extra') r.owed.push({ kind: 'extra', what: 'An extra shift', due: s.day + 2 });
}

// ── Stats ───────────────────────────────────────────────────────
// Every change goes through here, so quirks bend it: Valued counts double for Snow; Wilfulness moves half for Hans; Satisfaction is
// sluggish for Snow. Fractions carry over and pay out whole.
function bump(s, id, stat, d, src) {
  const r = s.residents[id]; if (!r || !d) return 0;
  const q = C[id].quirk || {};
  if (stat === 'val' && q.valuedDouble) d *= 2;
  if (stat === 'wil' && q.halfWilfulness) d *= 0.5;
  if (stat === 'sat' && q.slowSatisfaction) d *= 0.5;
  const v = (r.carry[stat] || 0) + d, whole = v > 0 ? Math.floor(v + 1e-9) : Math.ceil(v - 1e-9);
  r.carry[stat] = v - whole;
  const from = r.stats[stat]; r.stats[stat] = clamp(from + whole, 0, 10);
  return r.stats[stat] - from;
}
function bumpRec(s, id, stat, d, changes) { const got = bump(s, id, stat, d, 'decide'); if (got) changes.push({ id, stat, d: got }); return got; }

// ── The stop word (design doc, "Charters and the stop word") ──
// Saying it stops any consequence at once and costs them: Valued −2, Satisfaction −1, Composure −1, Resentment +1. They leave for good on
// the second call if their Resentment is 6 or more, otherwise on the third. Calls count over their whole stay.
function callWord(s, id) {
  const r = s.residents[id]; if (!r) return { left: false };
  r.calls++;
  bump(s, id, 'val', -2, 'word'); bump(s, id, 'sat', -1, 'word'); bump(s, id, 'com', -1, 'word'); bump(s, id, 'res', 1, 'word');
  s.record[id] = s.record[id] || {}; s.record[id].calls = r.calls;
  const leaves = r.calls >= 3 || (r.calls >= 2 && r.stats.res >= 6);
  if (leaves) { leave(s, id, 'the stop word'); return { left: true }; }
  return { left: false, calls: r.calls };
}
// How close they are to the last call: true when one more would send them away.
const lastCall = (s, id) => { const r = s.residents[id]; return r && (r.calls >= 2 || (r.calls >= 1 && r.stats.res >= 6)); };
// During a spanking, distress past what they can bear: do they call it, or hold back? (distress 1 is the edge of resistance)
// → 'call' | 'hold' (pushing through: it shows) | null
function underStrain(s, id, distress, tooHarsh) {
  const r = s.residents[id]; if (!r) return null;
  const limit = 1.15 + r.inner.trust / 40 + r.inner.submission / 50 - r.stats.res / 30;
  if (distress < limit && !tooHarsh) return null;
  if (lastCall(s, id)) {
    // the more they want to stay, the more they trust you, the prouder they are, the likelier they push through
    const stay = (r.stats.sat + r.stats.val) / 20 + r.inner.trust / 20 + ((C[id].quirk || {}).proud ? 0.2 : 0);
    if (stay > 0.75) return 'hold';
  }
  if (tooHarsh || (r.stats.val <= 3 || r.stats.res >= 5)) return 'call';
  return distress > limit + 0.25 ? 'call' : null;
}

// ── Aftercare (design doc, "Aftercare"): it follows every spanking. ──
const AFTERCARE = {
  held: { name: 'Hold them', fx: [['val', 1], ['res', -1]] },
  warm: { name: 'Warm words', fx: [['val', 1], ['sat', 1]] },
  talk: { name: 'Talk it through', fx: [['res', -1], ['com', 1]], when: fit => fit !== 'well' },
  wrong: { name: '“I got that wrong.”', fx: [['res', -2], ['val', 1]], when: fit => fit === 'harsh' || fit === 'nothing' || fit === 'harsh1' },
  choose: { name: '“What would you like to do?”', fx: [['sat', 1], ['val', 1]] },
};
function aftercare(s, id, kind) {
  const r = s.residents[id], due = s.aftercareDue[id]; if (!r) return null;
  const A = AFTERCARE[kind], changes = [];
  const late = due && (s.day * 1440 + s.min) - (due.day * 1440 + due.min) > 60;
  for (const [st, d] of A.fx) bumpRec(s, id, st, kind === 'wrong' && late ? d / 2 : d, changes);
  r.inner.trust = clamp(r.inner.trust + 0.3, 0, 10); r.inner.feelings = clamp(r.inner.feelings + 0.2, 0, 10);
  delete s.aftercareDue[id];
  return { changes };
}

// ── Charters ────────────────────────────────────────────────────
// You can remove a term at once. Anything new, you ask, and they may say not yet: a week before you can ask again.
function proposeTerm(s, id, term) {
  const r = s.residents[id]; if (!r) return null;
  const ch = r.charter, k = JSON.stringify(term);
  if (ch.notYet[k] && s.day < ch.notYet[k]) return { answer: 'wait', until: ch.notYet[k] };
  let p = 0.3 + r.inner.trust / 20 + r.inner.submission / 25 - r.stats.res / 20;
  if (term.implement && ['paddle', 'belt'].includes(term.implement)) { if (!(r.inner.trust >= 6 && calmFortnight(s, id))) p -= 0.35; }
  if (term.bare) p -= 0.15;
  if (term.delegate && term.delegateRole === 'employer') p += 0.15 - (C[id].resist === 'argues' ? 0.1 : 0);
  if (rand(s) < clamp(p, 0.05, 0.95)) { applyTerm(s, id, term); return { answer: 'yes' }; }
  ch.notYet[k] = s.day + 7; return { answer: 'notyet', until: s.day + 7 };
}
function applyTerm(s, id, t) {
  const ch = s.residents[id].charter;
  if (t.implement && !ch.implements.includes(t.implement)) ch.implements.push(t.implement);
  if (t.followon && !ch.followons.includes(t.followon)) ch.followons.push(t.followon);
  if (t.bare) ch.bare = true;
  if (t.witnessed) ch.witnessed = true;
  if (t.delegate) { if (!ch.delegates.some(dl => dl.who === t.delegate && dl.scope === t.scope)) ch.delegates.push({ who: t.delegate, scope: t.scope, since: s.day }); }
}
function removeTerm(s, id, t) {
  const ch = s.residents[id].charter;
  if (t.implement) ch.implements = ch.implements.filter(x => x !== t.implement || x === 'hand');
  if (t.followon) ch.followons = ch.followons.filter(x => x !== t.followon);
  if (t.bare) ch.bare = false;
  if (t.witnessed) ch.witnessed = false;
  if (t.delegate) ch.delegates = ch.delegates.filter(dl => !(dl.who === t.delegate && dl.scope === t.scope));
  if (t.spanking === false) ch.spanking = false;
}
const calmFortnight = (s, id) => !s.incidents.some(i => i.who === id && s.day - i.day < 14 && i.weight >= 2);

// ── Delegates and earned authority (design doc, "Delegates, authority and the night round") ──
// Employers (and the Watcher) earn authority by running the trade well, being fair and keeping their own breaches down for a stretch of
// weeks, then ask you. Some take it before they're given it: that's a breach of its own.
function authorityOver(s, delegate, id, scope) { const r = s.residents[id]; return !!(r && r.charter.delegates.some(dl => dl.who === delegate && (!scope || dl.scope === scope))); }
function employeesOf(s, id) { const r = s.residents[id]; if (!r) return []; return Object.values(s.residents).filter(o => o.role && ROLES[o.role].employer === r.role).map(o => o.id); }

// ── Leaving (design doc, "Leaving") ──
function leave(s, id, why) {
  const r = s.residents[id]; if (!r) return;
  if (r.house) { const h = s.houses[r.house]; h.occupants = h.occupants.filter(x => x !== id); }
  s.gone.push({ id, why, day: s.day, calls: r.calls, stage: r.stage });
  s.record[id] = Object.assign(s.record[id] || {}, { left: s.day, why });
  delete s.residents[id];
  for (const i of s.incidents) if (i.who === id && (i.status === 'open' || i.status === 'known' || i.status === 'held')) i.status = 'gone';
  for (const o of Object.values(s.residents)) { o.charter.delegates = o.charter.delegates.filter(d => d.who !== id); bump(s, o.id, 'sat', -0.5, 'leaving'); }
  note(s, C[id].short + ' has packed up and gone, for good (' + why + '). Their house stands empty.', 'warn');
  // a letter from whoever is left in the pool
  if (s.pool.length) s.letters.push({ id: s.pool[0], day: s.day + 2 });
}

// ── Arrivals: letters, interviews ───────────────────────────────
function lettersDue(s) { return s.letters.filter(l => l.day <= s.day && s.pool.includes(l.id)); }
// Take them in, after an interview: a role, a charter drawn up together.
function takeIn(s, id, rk, terms = {}) {
  if (!s.pool.includes(id) || freeBerthsFor(s, rk) <= 0) return null;
  s.pool = s.pool.filter(x => x !== id); s.letters = s.letters.filter(l => l.id !== id);
  const r = admit(s, id, { role: rk });
  Object.assign(r.charter, terms);
  s.record[id] = { came: s.day };
  note(s, C[id].short + ' has come to Heedwell, as ' + ROLES[r.role].name.toLowerCase() + '.', 'good');
  // the next letter: while there's room, someone else writes
  if (s.pool.length && freeBerths(s) > 0) s.letters.push({ id: pick(s, s.pool), day: s.day + 2 + Math.floor(rand(s) * 3) });
  return r;
}
function freeBerthsFor(s, rk) { const R = ROLES[rk]; if (R && R.house && s.houses[R.house].occupants.length < HOUSES[R.house].berths) return 1; let n = 0; for (const ck of COTTAGES) { const h = s.houses[ck]; if (!h.derelict) n += 2 - h.occupants.length; } return n; }
function declineLetter(s, id) { s.letters = s.letters.filter(l => l.id !== id); s.pool = s.pool.filter(x => x !== id).concat([id]); if (s.pool.length > 1) s.letters.push({ id: s.pool[0], day: s.day + 3 }); }

// ── Upkeep: repairs, implements, the ledger ─────────────────────
function spend(s, amount, what) { if (s.ledger.coin < amount) return false; s.ledger.coin -= amount; s.ledger.entries.push({ day: s.day, d: -amount, what }); return true; }
function repair(s, house) { const H = HOUSES[house]; if (!s.houses[house].derelict || !spend(s, H.repair, 'Repairs to ' + house)) return false; s.houses[house].derelict = false; note(s, 'The cottage is mended and ready for whoever comes next.', 'good'); if (s.pool.length && !s.letters.some(l => l.day >= s.day)) s.letters.push({ id: s.pool[0], day: s.day + 1 }); return true; }
function orderImplement(s, k) { if (s.implements.includes(k) || s.orders.some(o => o.item === k) || !spend(s, WORLD.PRICES[k], 'The ' + k)) return false; s.orders.push({ item: k, day: s.day + 1 }); return true; }

// ── Time passing ────────────────────────────────────────────────
// Move the clock on by `mins` (walking, working); each whole hour crossed rolls incidents, ages evidence, runs the night round.
function advance(s, mins) {
  const out = [];
  let left = mins;
  while (left > 0) {
    const step = Math.min(left, 60 - (s.min % 60)); s.min += step; left -= step;
    if (s.min % 60 === 0) out.push(...hourTick(s));
  }
  return out;
}
function hourTick(s) {
  const events = [];
  for (const id of Object.keys(s.residents)) {
    const w = whereIs(s, id); if (!w || w.doing === 'sleep') { if (!(w && w.doing === 'sleep' && s.min >= CURFEW && hash(s.day, id, 'out') < curfewBreachChance(s, s.residents[id]))) continue; }
    const inc = rollIncident(s, id); if (inc) events.push({ kind: 'incident', inc });
  }
  // after curfew: anyone out? (some charters set it earlier)
  if (s.min >= CURFEW && s.min < CURFEW + 60) for (const id of Object.keys(s.residents)) {
    const r = s.residents[id]; if ((ROLES[r.role] || {}).night) continue;
    if (hash(s.day, id, 'out') < curfewBreachChance(s, r)) { const inc = makeIncident(s, id, 'curfew-inn', { owner: null }); if (inc) { inc.at = 'inn'; inc.spot = 'drinker'; events.push({ kind: 'incident', inc }); } }
  }
  // the Watcher's round: curfew breakers seen at night are dealt with (with authority) or reported next day
  const watcher = Object.values(s.residents).find(r => r.role === 'watcher');
  if (watcher && s.min >= CURFEW && s.min <= CURFEW + 180) for (const i of s.incidents) if (i.status === 'open' && i.type === 'curfew-inn' && i.who !== watcher.id && !i.watcherSaw && rand(s) < 0.5) {
    i.watcherSaw = true;
    if (authorityOver(s, watcher.id, i.who, 'night')) { i.status = 'dealt'; i.dealt = { by: watcher.id, answer: 'spanking', day: s.day }; events.push({ kind: 'dealt', inc: i, by: watcher.id }); s.reports.push({ day: s.day + 1, text: C[watcher.id].short + ' caught ' + C[i.who].short + ' out after curfew and dealt with it on the spot, as the night clause allows.', id: i.id }); }
    else if (C[watcher.id].quirk && C[watcher.id].quirk.takesCharge && rand(s) < 0.25) { i.status = 'dealt'; i.dealt = { by: watcher.id, answer: 'spanking', day: s.day, unauthorised: true }; events.push({ kind: 'dealt', inc: i, by: watcher.id }); const v = s.residents[i.who]; bump(s, i.who, 'res', 1, 'overstep'); if (v) v.inner.trust = clamp(v.inner.trust - 0.5, 0, 10); makeIncident(s, watcher.id, 'overstep', { owner: i.who }); }
    else s.reports.push({ day: s.day + 1, text: C[watcher.id].short + ' saw ' + C[i.who].short + ' out after curfew last night.', id: i.id });
  }
  expire(s);
  return events;
}
const curfewBreachChance = (s, r) => { const c = C[r.id]; return (c.incidents.includes('curfew-inn') ? 0.18 : 0.02) * (0.5 + r.stats.wil / 10) * (1.3 - r.structure / 10); };

// Sleeping: the night passes and it's morning. Wages go out every day; the trades' income comes in on Lay day.
function sleep(s) {
  const events = [];
  // anything unaided past bedtime counts: aftercare missed
  for (const [id, due] of Object.entries(s.aftercareDue)) { const r = s.residents[id]; if (r) { r.aftercareMissed++; bump(s, id, 'val', -1, 'missed aftercare'); bump(s, id, 'res', 0.5, 'missed aftercare'); } note(s, C[id] ? C[id].short + ' went to bed without anyone seeing to them after their spanking. They noticed.' : '', 'warn'); }
  s.aftercareDue = {};
  // play out the rest of the night hour by hour (so the night round happens)
  while (s.min < 24 * 60 + 5 * 60) { s.min += 60; hourTick(s); }
  s.day++; s.min = WAKE;
  // orders arrive
  for (const o of s.orders.filter(o => o.day <= s.day)) { s.implements.push(o.item); note(s, 'The ' + o.item + ' has come with the carrier.', 'good'); }
  s.orders = s.orders.filter(o => o.day > s.day);
  // owed things not done by their day are breaches of their own (lines, restitution); one each
  for (const r of Object.values(s.residents)) {
    if (r.lines && r.lines.due < s.day) { r.lines = null; makeIncident(s, r.id, 'lie', { owner: null }); }
    r.owed = r.owed.filter(o => { if (o.due < s.day) { bump(s, r.id, 'wil', 0.5, 'owed'); if (o.to && s.residents[o.to]) bump(s, o.to, 'res', 0.5, 'owed'); return false; } return true; });
  }
  dailyDrift(s);
  if (isLay(s.day - 1)) payday(s);
  for (const rep of s.reports.filter(r => r.day <= s.day && !r.shown)) { rep.shown = true; const i = s.incidents.find(x => x.id === rep.id); if (i && i.status === 'open') discover(s, i.id, 'report'); note(s, rep.text, 'incident'); }
  // letters waiting
  for (const l of lettersDue(s)) if (!l.told) { l.told = true; note(s, 'A letter has come for you, from ' + C[l.id].name + '. It’s in your study.', 'letter'); }
  events.push({ kind: 'morning', day: s.day });
  return events;
}
// The slow pull of the days: needs, growth and, for the settled, the slow decline.
function dailyDrift(s) {
  for (const r of Object.values(s.residents)) {
    const id = r.id, R = ROLES[r.role];
    if (R && C[id].role === r.role) bump(s, id, 'sat', 0.15, 'role');
    if (r.house && s.houses[r.house].occupants.length > 1) { /* housemates wear on each other: the careless on the tidy */ const other = s.houses[r.house].occupants.find(o => o !== id); if (other && s.residents[other] && C[other].flaw.match(/Careless/i) && !C[id].flaw.match(/Careless/i)) bump(s, id, 'sat', -0.15, 'housemate'); }
    r.structure = clamp(r.structure - 0.08, 0, 10);
    // growth: held near their ideal for a stretch
    const st = r.stats, near = st.wil <= 4 && st.com >= 6 && st.val >= 6 && st.res <= 3 && st.sat >= 4;
    const hidden = (C[id].quirk || {}).hiddenResentment && r.inner.forgive < 5;
    if (near && !hidden) r.stageDays++; else r.stageDays = Math.max(0, r.stageDays - 2);
    if (r.stage === 'tested' && r.stageDays >= 10) { r.stage = 'turning'; r.stageDays = 0; note(s, C[id].short + ' is turning: they have started doing the right thing unprompted.', 'good'); }
    else if (r.stage === 'turning' && r.stageDays >= 14) { r.stage = 'settled'; r.stageDays = 0; s.record[id] = Object.assign(s.record[id] || {}, { settled: s.day }); r.settledScene = true; note(s, C[id].short + ' has settled.', 'good'); }
    if (r.stage === 'settled') {
      if ((s.day - r.lastFair) > 7) { bump(s, id, 'wil', 0.15, 'drift'); bump(s, id, 'com', -0.1, 'drift'); bump(s, id, 'val', -0.1, 'drift'); }
      if (st.wil >= 6 || st.val <= 4) { r.stage = 'turning'; r.stageDays = 0; note(s, C[id].short + ' has slipped back: their flaw is showing again.', 'warn'); }
    }
    // a resident deeply unhappy asks to go
    if (st.res >= 9 && st.val <= 1 && rand(s) < 0.3) leave(s, id, 'asked to go');
  }
}
function payday(s) {
  let income = 0, wages = 0;
  for (const r of Object.values(s.residents)) {
    const R = ROLES[r.role]; if (!R) continue;
    const trouble = s.incidents.filter(i => i.who === r.id && s.day - i.day <= 7).length;
    income += Math.round(R.earns * clamp(1 - trouble * 0.15, 0.3, 1.1)); wages += R.wage;
  }
  // empty key roles cost you
  for (const rk of keyRolesOpen(s)) income -= 20;
  s.ledger.coin += income - wages; s.ledger.entries.push({ day: s.day, d: income - wages, what: 'The week: trades ' + income + ', wages ' + wages });
  note(s, 'Lay day: the trades brought in ' + income + ' and wages came to ' + wages + '. The ledger stands at ' + s.ledger.coin + '.', 'good');
}

// ── Growth summary, the record ──────────────────────────────────
const settledCount = s => Object.values(s.residents).filter(r => r.stage === 'settled').length;

// ── Saving ──────────────────────────────────────────────────────
const SAVE_KEY = 'heedwell:save:v1';
function save(s, store) { try { (store || root.localStorage).setItem(SAVE_KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
function load(store) { try { const v = (store || root.localStorage).getItem(SAVE_KEY); return v ? JSON.parse(v) : null; } catch (e) { return null; } }

const api = { newGame, admit, assignRole, roleFor, holder, keyRolesOpen, freeBerths, freeBerthsFor, whereIs, workSpot, incidentChance, rollIncident, makeIncident, discover, askConfess, wouldConfess, wouldTell, account, deserved, decide, reachedBand,
  BANDS, BAND_CUTS, bump, callWord, lastCall, underStrain, AFTERCARE, aftercare, proposeTerm, applyTerm, removeTerm, authorityOver, employeesOf, leave, lettersDue, takeIn, declineLetter,
  spend, repair, orderImplement, advance, hourTick, sleep, payday, dailyDrift, evidenceAt, openIncidents, knownIncidents, note, clock, clockShort, dayName, isLay, season, settledCount,
  STATS, STAT_NAMES, INNER, save, load, SAVE_KEY, now, hash, rand, fill, curfewFor };
if (isNode) module.exports = api;
root.HeedSim = api;
})(typeof window !== 'undefined' ? window : globalThis);
