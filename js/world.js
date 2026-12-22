// Heedwell: the world. subbi's js/world.js runs one sub in one room; this runs a village of residents, each on their own routine, with
// their flaws producing incidents that you find out about, hear, and judge. The village waits while you aren't playing: time moves only
// when it's advanced, in ten-minute steps, the same way every time for the same save (the RNG's state is in the save).
//
// What it holds: the residents (birchwood's six stats, subbi's relationship, a charter, a role and a home, memory, growth), the pool still
// to come and the letters they've written, the homes, the roles, the incidents, the ledger, and a log.
//
//   World.create({ mix, seed, called }) → S · World.advance(S, minutes) → events · World.here(S) → residents present
//   · World.move(S, place) (where you are: what you see in the act, and what evidence you find)
//   · World.known(S) → incidents you know of and haven't dealt with · World.investigate(S, incId) → { named, by, confessed, lied }
//   · World.judge(S, incId, decision) → result · World.visit(S, id) → what came of it · World.talk(S, id, 'listen' | 'dismiss' | 'persuade')
//   · World.accept(S, id) · World.decline(S, id) · World.repair(S, homeId) · World.grant(S, byId, scope, yes) · World.overturn(S, incId)
//   · World.idealMet(R) · World.summary(S)
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);
const Rng = use('Rng', './rng.js'), Memory = use('Memory', './memory.js'), Cast = use('Cast', './cast.js'), Cal = use('Calendar', './calendar.js');
const Village = use('Village', './village.js'), Charter = use('Charter', './charter.js'), D = use('Discipline', './discipline.js');
const Inc = use('Incidents', './incidents.js'), Sched = use('Schedule', './schedule.js');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), r3 = x => Math.round(x * 1000) / 1000;
const STEP = 10, DAY = Cal.DAY;
const V = 1;
// Tuning, kept together.
const T = {
  settleDays: 14,         // days with their ideal met, running, to settle
  slipDays: 10,           // days settled with it unmet, running, to fall back to turning
  decline: { wil: 0.03, com: -0.02, val: -0.02 },   // a settled resident's drift a day, before care holds it back
  trustDaily: 0.004,      // a day looked in on, toward 1
  visitMend: { feelings: 0.02, val: 0.05, sat: 0.05 }, rest: 4.5, ease: 0.04, neglect: { feelings: -0.025, val: -0.05, sat: -0.08 },
  complianceFade: 0.9,    // a day (subbi: a tenth a day)
  resFade: 0.06,          // a day, while their feelings are warm
  earnDays: 21,           // good days to earn authority (ordinary days hold, bad ones cost two)
  earn: { com: 3.5, rise: 1.5, res: 3.5 },
  letterEvery: [3, 6],    // days between letters while there's a bed free
  getAwayHours: 72,       // after the evidence fades: past this, it's got away with
  wageKey: 12, wage: 6,
};

// ── Creating ──────────────────────────────────────────────────────────────────────
function create(o) {
  o = o || {};
  const mix = Cast.MIXES.includes(o.mix) ? o.mix : 'mixed';
  const seed = o.seed == null ? Rng.seedOf(mix + ':' + Date.now()) : o.seed >>> 0;
  const S = { v: V, seed, rng: seed, t: Cal.START, mix, player: { place: 'manor', called: o.called || 'Sir', awake: true },
    residents: {}, pool: Cast.pool(mix).filter(id => !Cast.TRIOS[mix].includes(id)), letters: [], nextLetter: Cal.START + 4 * DAY,
    homes: Village.HOMES.map(h => ({ id: h.id, sound: h.sound, cost: h.cost, beds: h.beds, who: [] })), roles: {},
    incidents: [], planned: [], nextId: 1, ledger: { coins: 60, history: [] }, log: [], memo: {} };
  // (the pool's order: a seeded shuffle, so who writes next isn't always the same)
  const r = Rng.create(seed ^ 0x51ed); S.pool = r.shuffle(S.pool);
  for (const id of Cast.TRIOS[mix]) arrive(S, id);
  return S;
}
function arrive(S, id) {
  const c = Cast.get(id);
  if (!c || !Cast.adult(c.age)) throw new Error('Heedwell residents are adults, 18 to 25');
  const home = S.homes.find(h => h.sound && h.who.length < h.beds);
  if (!home) return null;
  const role = Village.roleFor(id, S.mix, S.roles);
  const R = { id, arrived: S.t, status: 'here', role, home: home.id, stats: Object.assign({}, c.base),
    rel: { trust: 0.3, feelings: 0.8, compliance: 0.25, submission: 0.1 }, charter: Charter.create(c), growth: 'tested',
    streak: 0, off: 0, lastVisit: S.t, lastFair: -1e9, memory: Memory.create(), authority: { work: false, night: false }, earn: 0,
    lowFeel: 0, unhappy: 0, talk: null, talkSince: 0, carry: {} };
  home.who.push(id); if (role) S.roles[role] = id;
  S.residents[id] = R;
  // (the Watcher's authority, once granted, is part of every charter signed after it)
  // (authority already given to someone over them is put to them, and they can say not yet)
  for (const W of here(S)) if (W.id !== id) for (const scope of ['work', 'night']) if (W.authority[scope] && over(S, W, scope).some(x => x.id === id)) putTo(S, R, W.id, scope);
  note(S, 'arrive', id, `${Cast.full(id)} arrives, signs the charter, and takes up ${role ? Village.ROLES[role].label.toLowerCase() : 'no role yet'}.`);
  return R;
}
const here = S => Object.values(S.residents).filter(R => R.status === 'here');
const note = (S, type, id, text, extra) => { const e = Object.assign({ t: S.t, type, id, text }, extra || {}); S.log.push(e); (S._events || (S._events = [])).push(e); if (S.log.length > 2000) S.log.splice(0, S.log.length - 2000); return e; };

// ── Stats ─────────────────────────────────────────────────────────────────────────
// A change to one of the six, bent by their traits (birchwood's changeStat, with fractions kept rather than carried).
function bump(R, stat, d, src) {
  if (!d) return 0;
  for (const t of Cast.get(R.id).traits || []) {
    if (t.stat !== stat) continue;
    if (t.sources && !t.sources.includes(src)) continue;
    if (t.when && !Object.entries(t.when).every(([k, [op, v]]) => (op === '>=' ? R.stats[k] >= v : R.stats[k] <= v))) continue;
    d *= t.factor;
  }
  // (the ends of the scale are hard to reach: a change slows within two and a half points of 1 or 7)
  const from = R.stats[stat];
  d *= d > 0 ? Math.min(1, (7 - from) / 2.5) : Math.min(1, (from - 1) / 2.5);
  R.stats[stat] = r3(clamp(from + d, 1, 7)); return R.stats[stat] - from;
}
function apply(R, fx, src) {
  if (!fx) return;
  for (const k in fx.stats || {}) bump(R, k, fx.stats[k], src);
  for (const k in fx.rel || {}) R.rel[k] = r3(clamp((R.rel[k] || 0) + fx.rel[k], 0, 1));
}
const cmp = (v, op, x) => (op === '>=' ? v >= x : v <= x);
const idealMet = R => Cast.get(R.id).ideal.every(([k, op, x]) => cmp(R.stats[k], op, x));
const idealShare = R => { const I = Cast.get(R.id).ideal; return I.filter(([k, op, x]) => cmp(R.stats[k], op, x)).length / I.length; };

// ── Time ──────────────────────────────────────────────────────────────────────────
function advance(S, minutes) {
  S._events = [];
  const rng = Rng.create(1); rng.state = S.rng;
  const end = S.t + Math.max(0, minutes);
  while (S.t + STEP <= end) {
    const before = S.t; S.t += STEP;
    if (Math.floor(before / DAY) !== Math.floor(S.t / DAY)) daily(S, rng);
    step(S, rng);
  }
  S.rng = rng.state;
  const ev = S._events; S._events = []; return ev;
}
function step(S, rng) {
  const people = here(S);
  // (planned incidents whose time has come: night and dusk ones are planned for when they can happen)
  for (const p of S.planned.filter(p => p.t <= S.t)) { S.planned.splice(S.planned.indexOf(p), 1); const R = S.residents[p.who]; if (R && R.status === 'here') happen(S, rng, R, p.kind, p.place); }
  for (const R of people) {
    if (!Sched.awake(R, S.t)) continue;
    const perStep = Inc.rate(R.stats, R.rel, R.growth) / (16 * 60 / STEP);
    if (!rng.chance(perStep)) continue;
    const kind = Inc.pick(rng, Cast.get(R.id).tempt), K = Inc.KINDS[kind];
    if (K.when === 'night') { const at = Cal.dayStart(S.t) + 22 * 60 + rng.int(30, 120); if (at > S.t && !S.planned.some(p => p.who === R.id)) S.planned.push({ t: at, who: R.id, kind, place: 'street' }); continue; }
    if (K.when === 'dusk') { const at = Cal.dayStart(S.t) + 20 * 60 + rng.int(0, 80); if (at > S.t && !S.planned.some(p => p.who === R.id)) S.planned.push({ t: at, who: R.id, kind, place: 'wood' }); continue; }
    const w = Sched.where(R, S.t);
    if (K.where === 'work' && w.doing !== 'work') continue;
    happen(S, rng, R, kind, K.where === 'home' ? 'cottages' : K.where === 'wood' ? 'wood' : w.place);
  }
  findEvidence(S);
}
// An incident happens: who saw it, who it harmed, what it left.
function happen(S, rng, R, kind, place) {
  const K = Inc.KINDS[kind], people = here(S).filter(x => x.id !== R.id);
  const night = Cal.afterCurfew(S.t);
  let witnesses = people.filter(x => Sched.where(x, S.t).place === place && Sched.awake(x, S.t)).map(x => x.id);
  const watcher = people.find(x => x.role === 'watcher');
  if (night && watcher && Sched.where(watcher, S.t).doing === 'work' && !witnesses.includes(watcher.id) && rng.chance(0.45)) witnesses.push(watcher.id);
  let harmed = null;
  if (K.harms === 'neighbour' || kind === 'deceit') harmed = (people.find(x => x.home === R.home) && rng.chance(0.4) ? people.find(x => x.home === R.home) : rng.pick(people) || {}).id || null;
  if (K.harms === 'employer' && Village.EMPLOYER[R.role]) harmed = S.roles[Village.EMPLOYER[R.role]] || null;
  const ev = rng.chance(K.evidence[0]) ? { until: S.t + K.evidence[1] * 60, text: K.evidence[2], place } : null;
  const I = { id: S.nextId++, t: S.t, kind, who: R.id, place, harmed, severity: K.severity, deliberate: rng.chance(K.deliberate), evidence: ev,
    witnesses, status: 'hidden', how: null, culpritKnown: false, framed: kind === 'deceit' ? harmed : null, night };
  S.incidents.push(I);
  Memory.add(R.memory, S.t * 60e3, 'breach', { kind, id: I.id }, 0.5);
  note(S, 'incident', R.id, Inc.text(kind, Cast.get(R.id).called, harmed && Cast.get(harmed).called), { inc: I.id, hidden: true });
  // In the act: you were there.
  if (S.player.awake && S.player.place === place) know(S, I, 'act', true);
  else delegates(S, rng, I);
  return I;
}
function know(S, I, how, culprit) {
  if (I.status !== 'hidden') { if (culprit) I.culpritKnown = true; return; }
  I.status = 'known'; I.how = how; I.knownAt = S.t; if (culprit) I.culpritKnown = true;
  note(S, 'known', I.who, `You learn of it (${how}): ${Inc.KINDS[I.kind].label.toLowerCase()}${I.culpritKnown ? ', and who it was' : ''}.`, { inc: I.id });
}
function findEvidence(S) {
  if (!S.player.awake) return;
  for (const I of S.incidents) if (I.status === 'hidden' && I.evidence && I.evidence.until > S.t && I.evidence.place === S.player.place) know(S, I, 'evidence', false);
}
// A witness with authority over the culprit deals with it there and then; one without may take it on anyway (overstepping), or report it.
function delegates(S, rng, I) {
  const R = S.residents[I.who];
  for (const wid of I.witnesses) {
    const W = S.residents[wid]; if (!W || W.status !== 'here') continue;
    const scope = W.role === 'watcher' && I.night ? 'night' : Village.EMPLOYER[R.role] === W.role && Sched.where(R, I.t).doing === 'work' ? 'work' : null;
    if (!scope) continue;
    const authorised = R.charter.delegates.some(d => d.by === wid && d.scope === scope);
    if (authorised) return delegateDeals(S, rng, I, W, scope, true);
    if (rng.chance(Cast.get(wid).assumes)) return delegateDeals(S, rng, I, W, scope, false);
    if (scope === 'night') { I.report = { by: wid, at: Sched.wakes(W, S.t + 60) }; return; }
    if (rng.chance(Cast.get(wid).tells)) { I.report = { by: wid, at: S.t + 60 }; return; }
  }
}
function delegateDeals(S, rng, I, W, scope, authorised) {
  const R = S.residents[I.who], sev = D.severity({ severity: I.severity, deliberate: I.deliberate }, history(S, R, I));
  const allowed = authorised ? (R.charter.delegates.find(d => d.by === W.id && d.scope === scope).kinds) : Charter.DELEGATE_DEFAULT;
  const c = D.choose(clamp(sev + 0.8 * Cast.get(W.id).firm, 0.5, 3.3), allowed, { witnessed: true });
  I.status = 'dealt'; I.by = W.id; I.authorised = authorised; I.consequence = { kind: c.kind, weight: c.weight };
  if (authorised) {
    const f = D.fit(c.weight, sev); I.verdict = f.verdict; apply(R, D.effects(f.verdict, sev, f.diff), 'consequence');
    note(S, 'delegate', W.id, `${Cast.get(W.id).called} deals with ${Cast.get(R.id).called} in situ: ${Charter.LABELS[c.kind].toLowerCase()} (${f.verdict}).`, { inc: I.id });
  } else {
    // (taken on without authority: for the one it's given to, a consequence for nothing; and overstepping is a breach of its own)
    I.verdict = 'unwarranted'; apply(R, D.effects('unwarranted', 0, c.weight), 'consequence');
    const O = { id: S.nextId++, t: S.t, kind: 'overstep', who: W.id, place: I.place, harmed: R.id, severity: 1.3, deliberate: true, evidence: null,
      witnesses: I.witnesses.filter(x => x !== W.id), status: 'hidden', how: null, culpritKnown: false, night: I.night, about: I.id };
    if (rng.chance(clamp(0.2 + 0.1 * (R.stats.res - 1) + 0.4 * Cast.get(R.id).tells, 0, 0.95))) O.report = { by: R.id, at: S.t + 120 };
    S.incidents.push(O);
    note(S, 'overstep', W.id, `${Cast.get(W.id).called} takes it on themselves to deal with ${Cast.get(R.id).called}, without authority.`, { inc: O.id, hidden: true });
    if (S.player.awake && S.player.place === I.place) know(S, O, 'act', true);
  }
}
const history = (S, R, I) => {
  const week = S.incidents.filter(x => x.who === R.id && x.kind === I.kind && x.id !== I.id && x.t > I.t - 7 * DAY && x.t < I.t).length;
  const last = S.incidents.filter(x => x.who === R.id && x.kind === I.kind && x.status === 'dealt' && x.dealtAt && I.t - x.dealtAt < D.AGAIN.hours * 60 && x.id !== I.id).pop();
  return { repeats: week, again: last ? { weight: last.consequence.weight } : null };
};

// ── Each morning ──────────────────────────────────────────────────────────────────
function daily(S, rng) {
  const day = Math.floor(S.t / DAY);
  for (const R of here(S)) {
    const sinceVisit = S.t - R.lastVisit, cared = sinceVisit <= DAY;
    // (attention holds Valued and Satisfaction up to a resting level, 4.5; neglect wears them down)
    const toward = (k, rate) => (R.stats[k] < T.rest ? rate : 0);
    apply(R, cared ? { stats: { val: toward('val', T.visitMend.val), sat: toward('sat', T.visitMend.sat) }, rel: { feelings: R.stats.res < 3 ? T.visitMend.feelings : 0 } } : { stats: { val: T.neglect.val, sat: T.neglect.sat }, rel: { feelings: T.neglect.feelings } }, 'daily');
    // (and with nothing new, stats ease back toward where they rest)
    for (const k of ['sat', 'val']) if (R.stats[k] > T.rest) bump(R, k, -T.ease, 'daily');
    R.rel.compliance = r3(R.rel.compliance * T.complianceFade);
    if (R.rel.feelings >= 0.6) bump(R, 'res', -T.resFade, 'daily');
    // Growth: tested → turning (half their ideal met) → settled (all of it, a fortnight running). Settled, they drift, unless held.
    if (idealMet(R)) { R.streak++; R.off = 0; } else { R.streak = 0; if (R.growth === 'settled') R.off++; }
    if (R.growth !== 'settled' && R.streak >= T.settleDays) { R.growth = 'settled'; R.settledAt = S.t; note(S, 'settled', R.id, `${Cast.get(R.id).called} has settled. Their flaw will still slip through now and then.`); }
    else if (R.growth === 'settled' && R.off >= T.slipDays) { R.growth = 'turning'; note(S, 'slipped', R.id, `${Cast.get(R.id).called} has slipped back from settled.`); }
    else if (R.growth === 'tested' && idealShare(R) >= 0.5) R.growth = 'turning';
    if (R.growth === 'settled') { const hold = (cared ? 0.4 : 0) + (S.t - R.lastFair < 4 * DAY ? 0.4 : 0); for (const k in T.decline) bump(R, k, T.decline[k] * (1 - hold), 'decline'); }
    // Leaving: feelings run out (a serious talk), or they ask to go.
    R.lowFeel = R.rel.feelings < 0.15 ? R.lowFeel + 1 : 0;
    R.unhappy = R.stats.res >= 6 && R.stats.sat <= 2 ? R.unhappy + 1 : 0;
    if (!R.talk && R.lowFeel >= 2) { R.talk = 'serious'; R.talkSince = S.t; note(S, 'talk', R.id, `${Cast.get(R.id).called} asks for a serious talk: “I don’t think you even like me any more.”`); }
    else if (!R.talk && R.unhappy >= 3) { R.talk = 'leave'; R.talkSince = S.t; note(S, 'talk', R.id, `${Cast.get(R.id).called} asks to leave Heedwell.`); }
    else if (R.talk && S.t - R.talkSince >= 2 * DAY) leave(S, R, R.talk === 'serious' ? 'unheard' : 'asked');
    // Authority, earned: employers and the Watcher, by weeks of running their trade well, fairly, and keeping their own breaches down.
    // A good day: at most two breaches of their own in the last fortnight, steadier than they came (Composure up by T.earn.rise, or at
    // T.earn.com), no grudge (Resentment), and no overstepping.
    // An ordinary day holds; a bad stretch loses ground twice as fast. They ask only once there's someone to hold to account.
    if (R.role && (Object.values(Village.EMPLOYER).includes(R.role) || R.role === 'watcher')) {
      const scope = R.role === 'watcher' ? 'night' : 'work';
      const fortnight = S.incidents.filter(x => x.who === R.id && x.t > S.t - 14 * DAY);
      const overstepped = fortnight.some(x => x.kind === 'overstep'), slips = fortnight.length;
      const steady = R.stats.com >= Math.min(T.earn.com, Cast.get(R.id).base.com + T.earn.rise) && R.stats.res <= T.earn.res;
      R.earn = !overstepped && slips <= 2 && steady ? R.earn + 1 : !overstepped && slips <= 4 ? R.earn : Math.max(0, R.earn - 2);
      const under = over(S, R, scope);
      if (R.earn >= T.earnDays && under.length && !R.authority[scope] && !R.asking) { R.asking = scope; note(S, 'authority', R.id, `${Cast.get(R.id).called} asks for the authority to hold ${scope === 'night' ? 'residents on the night round' : Cast.get(under[0].id).called} to account.`); }
    }
    // (trust: built slowly by being looked in on, with nothing unfair done to them in the last week)
    if (cared && !S.incidents.some(x => x.blamed === R.id && x.verdict === 'unwarranted' && x.dealtAt > S.t - 7 * DAY)) R.rel.trust = r3(clamp(R.rel.trust + T.trustDaily * (1 - R.rel.trust), 0, 1));
    // (a not yet is asked again after a week)
    for (const W of here(S)) if (W.id !== R.id) for (const scope of ['work', 'night']) {
      if (!W.authority[scope] || R.charter.delegates.some(d => d.by === W.id && d.scope === scope) || !over(S, W, scope).some(x => x.id === R.id)) continue;
      const k = W.id + '/' + scope; if (S.t - (R.charter.askedAt[k] || 0) >= 7 * DAY) putTo(S, R, W.id, scope);
    }
    Memory.prune(R.memory, S.t * 60e3);
  }
  for (const I of S.incidents) {
    // (held too long: let slide)
    if (I.status === 'held' && S.t > I.heldUntil) { I.status = 'let'; const R = S.residents[I.who]; if (R) apply(R, D.excuse(I), 'excuse'); note(S, 'slid', I.who, 'A held matter was never dealt with, and slid.', { inc: I.id }); }
    // (never found out: got away with it)
    const gone = I.evidence ? I.evidence.until : I.t;
    if (I.status === 'hidden' && !I.report && S.t - gone > T.getAwayHours * 60) { I.status = 'gotAway'; const R = S.residents[I.who]; if (R) apply(R, D.gotAway(), 'gotAway'); }
  }
  // (reports come in: witnesses who tell, the Watcher when they wake, those wronged)
  for (const I of S.incidents) if (I.status === 'hidden' && I.report && I.report.at <= S.t) know(S, I, 'told', true);
  for (const I of S.incidents) if (I.status === 'hidden' && I.harmed && !I.reportRolled) { I.reportRolled = true; if (rng.chance(0.45)) know(S, I, 'told', I.witnesses.includes(I.harmed)); }
  S.incidents = S.incidents.filter(I => S.t - I.t < 21 * DAY || I.status === 'known' || I.status === 'held');
  // Letters, while there's a bed free.
  const beds = S.homes.reduce((n, h) => n + (h.sound ? h.beds - h.who.length : 0), 0);
  if (S.pool.length && beds > S.letters.length && S.t >= S.nextLetter) { const id = S.pool.shift(); S.letters.push(id); S.nextLetter = S.t + rng.int(T.letterEvery[0], T.letterEvery[1]) * DAY; note(S, 'letter', id, `A letter from ${Cast.full(id)}, asking to come to Heedwell.`); }
  // Lay day: the week's takings.
  if (day % 7 === 6) {
    let coins = 0;
    for (const role in S.roles) { const R = S.residents[S.roles[role]]; if (!R || R.status !== 'here') continue; const slips = S.incidents.filter(x => x.who === R.id && x.t > S.t - 7 * DAY).length; coins += (Village.ROLES[role].key ? T.wageKey : T.wage) * clamp(1 - 0.15 * slips, 0.3, 1) * (0.7 + 0.06 * R.stats.att); }
    coins = Math.round(coins); S.ledger.coins += coins; S.ledger.history.push({ day, coins });
    note(S, 'ledger', null, `The week’s takings: ${coins} coins.`);
  }
}
function leave(S, R, why) {
  R.status = 'left'; R.leftWhy = why; R.leftAt = S.t; R.talk = null;
  const h = S.homes.find(x => x.id === R.home); if (h) h.who = h.who.filter(x => x !== R.id);
  if (R.role && S.roles[R.role] === R.id) delete S.roles[R.role];
  note(S, 'left', R.id, `${Cast.full(R.id)} packs up and leaves Heedwell (${why}).`);
}

// ── You ───────────────────────────────────────────────────────────────────────────
function move(S, place) { if (Village.PLACES[place]) S.player.place = place; findEvidence(S); }
const known = S => S.incidents.filter(I => I.status === 'known' || I.status === 'held');
// Asking about it: the culprit may own up; those who saw may say; a liar names someone else.
function investigate(S, incId) {
  const I = S.incidents.find(x => x.id === incId); if (!I) return null;
  const rng = Rng.create(1); rng.state = S.rng;
  const R = S.residents[I.who], out = { named: null, by: [], confessed: false, lied: false };
  if (R && R.status === 'here') {
    const own = clamp(0.2 + 0.4 * R.rel.trust + 0.05 * (R.stats.com - 2) - (R.rel.feelings < 0.6 ? 0.3 * (0.6 - R.rel.feelings) : 0) - (I.kind === 'deceit' ? 0.3 : 0), 0.03, 0.9);
    if (rng.chance(own)) { out.confessed = true; out.named = R.id; I.ownedAsked = true; }
    else if (I.deliberate) { out.lied = true; I.lied = true; }
  }
  if (!out.named) for (const wid of I.witnesses) { const W = S.residents[wid]; if (W && W.status === 'here' && rng.chance(clamp(0.3 + 0.6 * Cast.get(wid).tells, 0, 0.95))) { out.named = I.who; out.by.push(wid); break; } }
  if (!out.named && I.framed && out.lied) out.named = I.framed;
  if (out.named === I.who) I.culpritKnown = true;
  S.rng = rng.state; return out;
}
// Your decision. decision: { culprit (who you hold to account; defaults to the culprit, if known), verdict: 'breach' | 'accident' | 'let',
// consequence: { kind, opts }, inSitu, hold (keep it for later), aftercare, noticeHoldingBack (whether you stop if they hold back their word) }.
function judge(S, incId, dec) {
  const I = S.incidents.find(x => x.id === incId); if (!I || (I.status !== 'known' && I.status !== 'held')) return { error: 'not open' };
  const rng = Rng.create(1); rng.state = S.rng;
  const out = finish(S, rng, I, dec || {}); S.rng = rng.state; return out;
}
function finish(S, rng, I, dec) {
  const culpritId = dec.culprit || I.who, C = S.residents[culpritId], truth = S.residents[I.who];
  if (!C || C.status !== 'here') return { error: 'not here' };
  if (dec.verdict === 'let' || dec.verdict === 'accident') { I.status = 'let'; if (truth && truth.status === 'here') apply(truth, D.excuse(I), 'excuse'); return { verdict: 'let' }; }
  const kind = (dec.consequence && dec.consequence.kind) || 'warning', opts = Object.assign({}, dec.consequence && dec.consequence.opts);
  // In situ: witnessed where they stand if their charter allows, else somewhere private nearby, else it's held. (You are never a witness.)
  if (dec.hold) return hold(S, I);
  if (dec.inSitu && I.status === 'known') {
    const at = setting(S, C.id);
    if (at.hold) return hold(S, I);
    if (at.witnessed) opts.witnessed = true;
  }
  if (!Charter.allows(C.charter, kind, opts)) return { error: 'not in their charter', kind };
  const sev = culpritId === I.who ? D.severity({ severity: I.severity, deliberate: I.deliberate, how: I.how === 'confessed' ? 'confessed' : null, ownedAsked: I.ownedAsked }, history(S, C, I)) : 0;
  const w = D.weight(kind, opts), f = D.fit(w, sev), result = { kind, weight: w, severity: sev, verdict: f.verdict, word: false, heldBack: false };
  // Played on the spanking screen (js/correction.js's result): its weight is how it went; their word, if they called it there; and, if they
  // held it back, whether you stopped (within three more) or carried on past it, which is too harsh.
  if (dec.played) {
    const P = dec.played;
    if (P.outcome === 'word') return Object.assign(result, wordCalled(S, C, I), { word: true });
    result.weight = D.weight('spanking', { result: P, witnessed: opts.witnessed });
    const g = D.fit(result.weight, sev); f.verdict = result.verdict = g.verdict; f.diff = g.diff;
    apply(C, { stats: { res: r3(2 * (P.resentment || 0)) }, rel: { compliance: r3(0.5 * (P.compliance || 0)) } }, 'correction');
    if (P.heldBack) {
      result.heldBack = true;
      if (P.heldBack.hits <= 3) { result.stopped = true; apply(C, { rel: { trust: 0.04 } }); note(S, 'heldBack', C.id, `${Cast.get(C.id).called} held back their word, and you stopped.`); }
      else { apply(C, D.effects('harsh', sev, Math.max(f.diff, 1.5)), 'harsh'); f.verdict = result.verdict = 'harsh'; result.applied = true; note(S, 'heldBack', C.id, `${Cast.get(C.id).called} held back their word, and it went on past it.`); }
    }
  }
  // Their stop word: called when it's too much, and costly (birchwood). With one call left, they may hold back instead, and it shows.
  else if (kind === 'spanking' || kind === 'corner') {
    const tooMuch = f.diff > 1.0 || (C.stats.res >= 6 && C.stats.val <= 2);
    if (tooMuch) {
      const holdBack = holdsBack(S, C, rng);
      if (holdBack) {
        result.heldBack = true;
        if (dec.noticeHoldingBack) { result.stopped = true; apply(C, { rel: { trust: 0.04 } }); }
        else { apply(C, D.effects('harsh', sev, Math.max(f.diff, 1.5)), 'harsh'); f.verdict = result.verdict = 'harsh'; result.applied = true; }
      } else if (rng.chance(clamp(0.25 + 0.4 * (f.diff - 1), 0.2, 0.9))) return Object.assign(result, wordCalled(S, C, I), { word: true });
    }
  }
  if (!result.stopped && !result.applied) apply(C, D.effects(f.verdict, sev, f.diff), f.verdict === 'harsh' ? 'harsh' : 'consequence');
  if (opts.witnessed && kind !== 'warning' && Cast.get(C.id).style === 'overt') bump(C, 'com', -0.15, 'witnessed');
  if (f.verdict === 'fair') C.lastFair = S.t;
  // (refusing it: on the list, as a breach of its own)
  if (rng.chance(D.defyChance(C.stats, C.rel, kind))) {
    result.refused = true;
    const X = { id: S.nextId++, t: S.t, kind: 'refused', who: C.id, place: S.player.place, harmed: null, severity: 1.5, deliberate: true, evidence: null, witnesses: [], status: 'known', how: 'act', culpritKnown: true, night: false };
    S.incidents.push(X); note(S, 'refused', C.id, `${Cast.get(C.id).called} won’t take it.`, { inc: X.id });
  }
  if (dec.aftercare && kind !== 'warning') apply(C, D.aftercare(result.weight, C.rel), 'aftercare');
  // (the wrong one held to account: the one who did it got away with it, and knows)
  if (culpritId !== I.who && truth && truth.status === 'here') apply(truth, { stats: { wil: 0.15, com: -0.05 } }, 'gotAway');
  Memory.add(C.memory, S.t * 60e3, 'consequence', { kind, verdict: f.verdict, inc: I.id }, 0.6);
  I.status = 'dealt'; I.dealtAt = S.t; I.consequence = { kind, weight: result.weight }; I.verdict = f.verdict; I.blamed = culpritId;
  note(S, 'judged', C.id, `${Cast.get(C.id).called}: ${Charter.LABELS[kind].toLowerCase()}${opts.witnessed ? ', witnessed' : ''} (${f.verdict}).`, { inc: I.id });
  return result;
}
// Where it'd be dealt with in situ, where you are: { hold } if they won't have witnesses and there's nowhere private near; { witnessed } if
// others are there and their charter accepts it; else private (you are never a witness).
function setting(S, id) {
  const C = S.residents[id];
  const others = here(S).filter(x => x.id !== id && Sched.where(x, S.t).place === S.player.place && Sched.awake(x, S.t)).map(x => x.id);
  if (!others.length) return { witnessed: false, others };
  if (C.charter.witnessed) return { witnessed: true, others };
  const p = Village.privateNear(S.player.place);
  return p ? { witnessed: false, private: p, others } : { hold: true, others };
}
// With one call left, they may hold back their word instead of calling it.
const holdsBack = (S, C, rng) => C.charter.calls === Charter.callsToLeave(C.stats) - 1 && rng.chance(clamp(0.35 + 0.08 * (C.stats.wil - 1) + 0.3 * C.rel.feelings, 0, 0.9));
function wouldHoldBack(S, id) { const rng = Rng.create(1); rng.state = S.rng; const C = S.residents[id]; const y = !!C && holdsBack(S, C, rng); S.rng = rng.state; return y; }
// Their word, called: birchwood's costs, the call counted, and on the last call they leave. The matter stays open: it never happened.
function wordCalled(S, C, I) {
  C.charter.calls++;
  apply(C, { stats: Charter.WORD_COST }, 'word');
  Memory.add(C.memory, S.t * 60e3, 'word', { inc: I.id }, 0.9);
  note(S, 'word', C.id, `${Cast.get(C.id).called} says their word (“${C.charter.word}”). Everything stops.`);
  I.status = 'known'; I.stopped = (I.stopped || 0) + 1;
  const left = C.charter.calls >= Charter.callsToLeave(C.stats);
  if (left) leave(S, C, 'word');
  return { left, calls: C.charter.calls };
}
// Aftercare, once, after a consequence: holding them, talking it through, or the cream.
function aftercare(S, id, how) {
  const R = S.residents[id]; if (!R || R.status !== 'here') return null;
  const last = S.incidents.filter(x => x.blamed === id && x.status === 'dealt').pop();
  const w = last && last.consequence ? last.consequence.weight : 1;
  apply(R, D.aftercare(w, R.rel), 'aftercare');
  if (how === 'talk') bump(R, 'att', 0.1, 'aftercare');
  if (how === 'cream') bump(R, 'val', 0.05, 'aftercare');
  R.lastVisit = S.t;
  return true;
}
function hold(S, I) {
  I.status = 'held';
  const R = S.residents[I.who];
  // (held for the evening reckoning; the Watcher's, for when they wake after lunch)
  I.heldUntil = R && R.role === 'watcher' && Cal.at(S.t).hour < 13 ? Cal.dayStart(S.t) + 2 * DAY : Cal.dayStart(S.t) + DAY + 6 * 60;
  return { held: true, until: I.heldUntil };
}
// Overturning a delegate's decision: helps the one it was given to, costs the delegate some Valued.
function overturn(S, incId) {
  const I = S.incidents.find(x => x.id === incId); if (!I || !I.by) return false;
  const R = S.residents[I.who], W = S.residents[I.by];
  if (R) apply(R, { stats: { res: -0.4, val: 0.3 }, rel: { trust: 0.02 } });
  if (W) bump(W, 'val', -0.4, 'overturned');
  I.overturned = true; return true;
}
// An evening visit: attention, and a chance to own up to what you don't know yet.
function visit(S, id) {
  const R = S.residents[id]; if (!R || R.status !== 'here') return null;
  const rng = Rng.create(1); rng.state = S.rng;
  R.lastVisit = S.t; R.rel.feelings = r3(clamp(R.rel.feelings + 0.005, 0, 1));
  const owned = [];
  for (const I of S.incidents.filter(x => x.who === id && x.status === 'hidden')) {
    const p = clamp(0.1 + 0.35 * R.rel.trust + 0.04 * (R.stats.com - 2) - (R.rel.feelings < 0.6 ? 0.2 : 0), 0.02, 0.8);
    if (rng.chance(p)) { know(S, I, 'confessed', true); owned.push(I.id); }
  }
  S.rng = rng.state; return { owned, talk: R.talk, asking: R.asking || null };
}
// Their talk: listening to a serious talk mends a little; dismissing it, they go. Asked to leave, you can try to change their mind.
function talk(S, id, answer) {
  const R = S.residents[id]; if (!R || !R.talk) return null;
  const rng = Rng.create(1); rng.state = S.rng; let out;
  if (answer === 'dismiss') { leave(S, R, R.talk === 'serious' ? 'dismissed' : 'asked'); out = 'left'; }
  else if (R.talk === 'serious' || rng.chance(clamp(0.2 + 0.6 * R.rel.trust, 0, 0.85))) {
    apply(R, { stats: { res: -1, sat: 0.5 }, rel: { feelings: 0.1, trust: 0.02 } }); R.talk = null; R.lowFeel = 0; R.unhappy = 0; out = 'stays';
  } else { leave(S, R, 'asked'); out = 'left'; }
  S.rng = rng.state; return out;
}
// Who an authority covers: everyone else, on the night round; their own employees, at work.
const over = (S, W, scope) => (scope === 'night' ? here(S).filter(x => x.id !== W.id) : here(S).filter(x => Village.EMPLOYER[x.role] === W.role));
function putTo(S, R, byId, scope) {
  R.charter.askedAt[byId + '/' + scope] = S.t;
  // (night: already accepted, by the night clause; work: an employee, asked about their own employer)
  const a = scope === 'night' && R.charter.night ? 'yes' : Charter.ask(R.charter, scope === 'work' ? 'employer' : 'delegate', { trust: R.rel.trust, resentment: (R.stats.res - 1) / 6 });
  if (a === 'yes' && scope === 'night' && R.charter.night) Charter.grant(R.charter, byId, scope);
  else if (a === 'yes') { Charter.grant(R.charter, byId, scope); note(S, 'agreed', R.id, `${Cast.get(R.id).called} agrees to answer to ${Cast.get(byId).called} (${scope}).`); }
  return a;
}
// Authority: granted, it goes into the delegate's charter and each affected resident's, unless they say not yet.
function grant(S, byId, scope, yes) {
  const W = S.residents[byId]; if (!W) return null;
  W.asking = null; if (!yes) { W.earn = Math.floor(T.earnDays / 2); return { granted: false }; }
  W.authority[scope] = true;
  const said = {};
  for (const R of over(S, W, scope)) said[R.id] = putTo(S, R, byId, scope);
  note(S, 'granted', byId, `${Cast.get(byId).called} is given authority (${scope}).`);
  return { granted: true, said };
}
function accept(S, id) { const i = S.letters.indexOf(id); if (i < 0) return null; S.letters.splice(i, 1); return arrive(S, id); }
function decline(S, id) { const i = S.letters.indexOf(id); if (i < 0) return false; S.letters.splice(i, 1); S.pool.push(id); return true; }
function repair(S, homeId) {
  const h = S.homes.find(x => x.id === homeId); if (!h || h.sound || S.ledger.coins < h.cost) return false;
  S.ledger.coins -= h.cost; h.sound = true; note(S, 'repair', null, `${homeId} is repaired.`); return true;
}
function summary(S) {
  const all = Object.values(S.residents);
  return { day: Math.floor(S.t / DAY) + 1, here: all.filter(R => R.status === 'here').length, settled: all.filter(R => R.status === 'here' && R.growth === 'settled').length,
    left: all.filter(R => R.status === 'left').map(R => ({ id: R.id, why: R.leftWhy })), coins: S.ledger.coins, letters: S.letters.length, pool: S.pool.length };
}

const api = { V, T, STEP, setting, wouldHoldBack, aftercare, happen: (S, R, kind, place) => { const rng = Rng.create(1); rng.state = S.rng; const I = happen(S, rng, R, kind, place); S.rng = rng.state; return I; }, create, arrive, advance, here, move, known, investigate, judge, overturn, visit, talk, grant, accept, decline, repair, summary, idealMet, bump, apply };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.World = api;
})(typeof window !== 'undefined' ? window : globalThis);
