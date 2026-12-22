// Heedwell: ported from subbi (github.com/asonichero/subbi, js/correction.js). One change: opts.holdBack (see Heedwell, below).
// Subbi: a spanking, played. This is the logic of Thorn's js/session.js (after Fenwick Hall's, Project Meridian's and Little Red's Lessons'
// before it) with the three.js posing taken out, so the 2D scene can draw it however it likes. It keeps, unchanged in its workings:
//
// - runs of smacks on a toggle, at the pace and strength set, alternating sides or on one, on the area chosen (cheek, sit spot, thighs),
//   with the swing's own timing, so the hand waits raised (and dread builds) and dwells on contact;
// - the pain model (js/pain.js), marks by implement, clothing that takes the edge off the sting;
// - how they fight it: agitation rising through the bands, and the fight going out of them past the edge until they still;
// - defiance, and what it does: pride holding back what they show, and (across the knee) a hand back over
//   their seat. The first time you tell them to move it; the second time you hold the wrist at the small of their back. Each smack drains
//   defiance into compliance, or into resentment where it's harsh. At the break it goes out of them all at once;
// - their lines, as the bands are crossed (js/lines.js), and their word: past the too-harsh bar it's called and everything stops at once,
//   and nothing can override it;
// - the end: you soothe them, then dress them, then aftercare (the world's: js/world.js); and the result Thorn's summary reads.
//
// Subbi's changes: it's deterministic (an Rng in place of Math.random; delays counted in update() rather than setTimeout); the hand
// back over the seat waits for you by default (opts.coverWaits); implements are limited by their terms (profile.limits); and they blush
// rather than respond (no sexual content).
//
//   const c = Correction.create({ profile, rel, position: 'otk' | 'arm' | 'table' | 'worktop', implement, clothes: { top, bottoms, under }, marks, rng, keep? (play: an implement they won't have gone off today: a role play's own),
//     voice: { react(key) → line | null, you(key) → line | null }, coverWaits, covers (false: no hand back over their seat), lights (play: their colours),
//     warm? (how warmed up they start: the correction test's) })
//
// Heedwell: holding back. opts.holdBack(): asked once, when it's past what they can bear and they'd call their word; true, and they push
// through instead (a resident with one call left, js/world.js decides). It always shows: 'heldBack' is emitted and they say a line that gives
// it away, and from then they don't call it of themselves. result.heldBack = { hits } (how many landed after it), for the world to judge
// whether you stopped.
//   c.run(on?) · c.strike() (one smack) · c.stop() (up they get, as it is) · c.checkIn() (play: "Colour?") · c.set({ pace, strength, side, area, soothe }) · c.cream(on) (lowering what's in the way first) · c.implement(k) · c.implements() · c.dress({ top, bottoms, under })
//   · c.move(position, implement, { counted }) (up, and over the arm of the sofa, or back across your knee) · c.count(on) (counted where they are, or not) · c.counts()
//   · c.part(position, implement, n) (a role play's own part, behind a fade: in place at once, counted, slow, the bar settled to leave room for n)
//   · c.handDown() · c.takeHand() · c.end() · c.callWord() · c.update(dt) · c.on(fn)
//   · c.unlight() (play no more: their attitude, called, and it's a correction now; their word alone stops it) · c.voice({ react, you }) (as themselves, from then on)
//   events: 'say' { who: 'you' | 'sub', key, text } · 'hit' {…} · 'cover' · 'pin' · 'break' · 'word' · 'light' { color, why } · 'red' · 'end' (the result)
//   read: c.distress() · c.band() · c.phase() → { key, label } · c.face() · c.fight() · c.agitation() · c.squirm() · c.defiance() · c.receptive
//   · c.covering · c.pinned · c.swing · c.clothes · c.marks · c.blush · c.st · c.result · c.lights (play: { color, why, warm }) · c.warm · c.warmFor(k)
//
// Warmed up first, in every spanking: they warm up over the first couple of dozen smacks (WARM_HITS), and nothing but your hand is to hand
// till they are: the hairbrush and the wooden spoon from halfway warm, the paddle and the belt from three-quarters (WARM_FOR).
//
// Their colours (opts.lights: a scene, or a forfeit, as play). It's meant to feel real, so going past the edge is fine; what isn't is how
// you get there. As they warm up, more pace, more strength and an implement other than the hand sit comfortably. Ahead of that, each smack over what's comfortable builds a strain; enough of it, and they call yellow, with why:
// too fast, too hard, the implement (not yet, or just not today: one they've gone off, now and then), or, near their limit, too much. It
// pauses there. Put it right (the pace, the strength, the hand, or a moment's rest) and they say green; carry on as you were, and a few
// smacks on they call red: it stops at once, as their word does, and nothing overrides it. Ask them their colour any time ("Colour?"), and
// they'll tell you: green, or yellow early, before it's built. At the too-harsh bar, in play, it's red, as they're reminded before it starts;
// their word is still theirs, as ever, and stops it just the same.
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const r2 = x => Math.round(x * 100) / 100;
const TIMES = { lift: 0.42, hold: 0.14, strike: 0.1, contact: 0.24, back: 0.4 };
const BANDS = ['composed', 'flinching', 'struggling', 'close to the edge of resistance', 'past the edge of resistance', 'too harsh'];
const FACE = ['wince', 'gritted', 'gritted', 'crying'];
const AREAS = ['cheek', 'sitspot', 'thighs'];
const SPOTS = ['cheekL', 'cheekR', 'sitspotL', 'sitspotR', 'thighsL', 'thighsR'];
// (Subbi's: across your knee, or over the arm of the sofa, each with a view of its own (js/ui/scene.js); Thorn's over the table and at the
// worktop are kept, unseen)
const POSITIONS = ['otk', 'arm', 'table', 'worktop'];
// (which implements each position allows. Thorn has the paddle and the belt standing only, over the table or at the worktop. Here: anything
// across your knee or over the arm of the sofa, but the belt, over the arm only, doubled over in your hand)
const WHERE = { hand: POSITIONS, hairbrush: POSITIONS, spoon: POSITIONS, paddle: POSITIONS, belt: ['arm', 'table', 'worktop'] };
// (after a hand back over the seat is dealt with, it can't come back until this many more smacks)
const COVER_GAP = 12;
// (Thorn: what each implement leaves where it lands, per smack at full strength: on the spot struck, on the same area's other side, on the
// other areas of the side struck, and of the other side)
// The belt lands across both cheeks at once, so it lays as much on each (and which side doesn't come into it).
const MARKS = { hand: [0.032, 0, 0.005, 0], hairbrush: [0.05, 0, 0.006, 0], spoon: [0.044, 0, 0.005, 0], paddle: [0.04, 0.03, 0.012, 0.01], belt: [0.036, 0.036, 0.006, 0.006] };
const BOTH = ['belt'];
// (counted: one stroke a tap, each one counted aloud (js/ui/spank.js), so each a full, deliberate one: this much a quick smack's weight, in
// what it hurts and what it leaves. Set so a dozen at Firm, bare, brings a sub of middling tolerance to the edge. Nothing's counted of
// itself: c.count(true), where they are, with whatever's in your hand (the hand's a smack, as ever); COUNTS, what a correction's moves offer)
const COUNTED = { hairbrush: 2.4, spoon: 2.4, paddle: 2.4, belt: 3.8 }, COUNTS = ['paddle', 'belt'];
// (what clothes take off the sting, as Thorn's session has it: trousers or a skirt over it, and underwear, which doesn't reach the thighs)
const CUSHION = { bottoms: 0.4, under: 0.12 };
const DRESS_TIME = 0.9;
// (up off your knee and over the arm of the sofa, or back: this long, in seconds)
const MOVE_TIME = 2.4;
// (a role play's part: its pace, the wait between its strokes as tried out, and where its count is meant to end, about the edge)
const PART_PACE = 0.75, PART_GAP = 3, PART_END = 1.15;
// (warmed up: a smack's worth each, a couple of dozen to be warm; half as much where it's too much at once. And what's to hand from when)
const WARM_HITS = 24, WARM_FOR = { hand: 0, hairbrush: 0.5, spoon: 0.5, paddle: 0.75, belt: 0.75 };

function create(opts) {
  const Pain = use('Pain', './pain.js'), Sub = use('Sub', './sub.js'), Rng = use('Rng', './rng.js');
  const o = opts || {}, profile = o.profile, rng = o.rng || Rng.create(1);
  const V = Object.assign({ react: () => null, you: () => null }, o.voice || {});
  const listeners = [], emit = (type, data) => listeners.forEach(f => f(type, data));
  const position = POSITIONS.includes(o.position) ? o.position : 'otk';
  const st = { phase: 'turn', running: false, pace: 1, strength: 1, side: 'alt', nextSide: 'R', area: 'cheek', soothe: false, cream: false, creamNext: false, position,
    implement: 'hand', word: false, swing: null, ending: null, act: null, t: 0, counted: !!o.counted };
  const moves = [];
  const coverWaits = o.coverWaits !== false, covers = o.covers !== false;
  st.red = false;

  // ── Who: their pain, where they are with you, and what they bring to it (Thorn's setRel) ──
  const c01 = x => clamp(+x || 0, 0, 1), rel0 = o.rel || {};
  const rel = { submission: c01(rel0.submission), desire: c01(rel0.desire), comfort: c01(rel0.comfort),
    defiance: rel0.defiance == null ? profile.meters.wilfulness : c01(rel0.defiance), resentment: c01(rel0.resentment) };
  const wrig0 = Sub.wriggle(profile);
  const P = { pain: Pain.createPain(profile.pain), rel, hits: 0, peak: 0, said: {}, bandSeen: 0, blush: 0,
    wrig: wrig0 + (1 - wrig0) * 0.5 * rel.comfort, def0: clamp(rel.defiance + 0.5 * rel.resentment, 0, 1), def: 0, gain: { compliance: 0, resentment: 0 },
    rx: { fight: 1, ff: 1, A: 0, pride: 0, cover: null, coverEnd: null, pinOn: false, cool: 0, broke: 0, afterStill: 0, flick: 0, n: { covers: 0 } } };
  P.def = P.def0; P.cream = 0; P.creamT = 0;      // (the cream: how much is on, for the sheen; and how long it's been worked in since the last smack)
  const clothes = Object.assign({ top: 'down', bottoms: 'up', under: 'up' }, o.clothes || {});
  const marks = {}; for (const k of SPOTS) marks[k] = c01(o.marks && o.marks[k]);
  const used = new Set();
  // (their colours, in play: how warmed up they are, the strain building on each count, and an implement they've gone off today, maybe)
  let LT = o.lights ? { color: 'green', why: null, strain: { fast: 0, hard: 0, implement: 0, much: 0 }, over: 0, yellows: 0, heeded: 0, checks: 0, whys: [], off: null } : null;
  let LTwas = null;
  P.warm = c01(o.warm);
  const warmFor = k => P.warm >= (WARM_FOR[k] || 0) - 1e-9;
  if (LT) { const others = ['hairbrush', 'spoon', 'paddle', 'belt'].filter(k => Sub.allows(profile, 'spanking', k) && k !== o.keep); if (others.length && rng.chance(0.25)) LT.off = rng.pick(others); }

  // ── Delays, counted in update() ──
  const timers = [];
  const later = (sec, fn) => timers.push({ at: st.t + sec, fn });
  let sayCool = 0;
  function say(who, key, text) { if (!text) return; emit('say', { who, key, text }); sayCool = 2.2; }
  const sayYou = key => say('you', key, V.you(key));
  const saySub = key => say('sub', key, V.react(key));

  // ── What it's given with, within their terms and the position ──
  const allowed = k => !!(WHERE[k] && WHERE[k].includes(st.position) && Sub.allows(profile, 'spanking', k));
  function implement(k, quiet) {
    if (!allowed(k) || !warmFor(k) || st.implement === k || st.phase !== 'turn' || st.ending || st.word) return false;
    st.implement = k;
    if (!quiet) { sayYou(k); if (k !== 'hand') later(1.5, () => { if (st.phase === 'turn' && !st.word) saySub(k); }); }
    emit('state'); return true;
  }
  if (o.implement) implement(o.implement, true);

  // ── Moved: up, and over the arm of the sofa for the paddle or the belt, counted (or the paddle, counted, where they are); or, the count done,
  // back across your knee to finish with the hand. What's built stays built: the heat, the marks, how far it's taken them, how much fight's
  // left. Up they get, and down again, in a moment; nothing lands meanwhile ──
  const counts = () => COUNTS.filter(k => Sub.allows(profile, 'spanking', k));
  function move(position, k, opts) {
    const counted = !!(opts && opts.counted) && k in COUNTED;
    if (st.phase !== 'turn' || st.ending || st.word || st.red || st.act || st.swing || P.rx.cover) return false;
    if (!POSITIONS.includes(position) || !(WHERE[k] || []).includes(position) || !Sub.allows(profile, 'spanking', k) || !warmFor(k)) return false;
    if (position === st.position && k === st.implement && counted === st.counted) return false;
    const moving = position !== st.position;
    st.running = false; st.soothe = false; st.cream = false; st.creamNext = false; P.rx.pinOn = false;
    st.act = { t: 0, dur: moving ? MOVE_TIME : 0.8, to: Object.assign({}, clothes), move: { position, implement: k, counted, from: st.position } };
    sayYou(moving ? 'move:' + position : k);
    emit('state'); return true;
  }
  // (counted where they are, with what's in your hand: each stroke a full one; or, the count done, back to as it comes)
  function count(on) {
    if (st.phase !== 'turn' || st.ending || st.word || st.red || st.act) return false;
    st.running = false; st.counted = !!on && st.implement in COUNTED; emit('state'); return true;
  }
  // (a role play's own part, behind a fade to black (js/ui/spank.js): in place at once, its implement in hand, counted, at a slow pace. In
  // the dark, time's gone by: the sting's gone, and of the ache no more is left than leaves room for the count, a stroke at a time with a
  // wait between, to come to about the edge and not past it (roomFor). Theirs to say once they're there, and yours.)
  function part(position, k, n, o) {
    if (st.phase !== 'turn' || st.ending || st.word || st.red || st.act || P.rx.cover) return false;
    if (!POSITIONS.includes(position) || !(WHERE[k] || []).includes(position) || (k !== 'hand' && !Sub.allows(profile, 'spanking', k))) return false;
    st.running = false; st.swing = null; st.soothe = false; st.cream = false; st.creamNext = false; P.rx.pinOn = false;
    const from = st.position; st.pace = PART_PACE;
    st.position = position; st.implement = k; st.counted = k in COUNTED;
    moves.push({ t: r2(st.t), at: P.hits, position, implement: k, counted: st.counted, part: true });
    const lv = Math.min(P.pain.level(), roomFor(k, n || 10)); P.pain.sting = 0; P.pain.ache = lv; P.pain.dwell = 0;
    if (k !== 'hand' && !(o && o.quiet)) { later(0.3, () => sayYou(k)); later(1.9, () => { if (st.phase === 'turn' && !st.word) saySub(k); }); }
    emit('moved', { position, implement: k, counted: st.counted, from, part: true }); emit('state');
    return true;
  }
  // (how much ache leaves room for n strokes of k, as it's set now, a wait between, to come to about the edge: tried out on a copy of their pain)
  function roomFor(k, n) {
    // (as each lands: a moment on the skin, then the wait; and the skin tenderer as the marks build, a side at a time unless it's across both)
    const T = Pain.createPain(P.pain.stats), w = st.counted ? COUNTED[k] || 1 : 1, cu = cushion(), t0 = Math.max(0, ...Object.values(marks));
    const grow = (MARKS[k] || MARKS.hand)[0] * st.strength * w * (1 - 0.6 * cu) * (BOTH.includes(k) || st.side !== 'alt' ? 1 : 0.5);
    const end = lv => {
      T.reset(); T.ache = lv;
      for (let i = 0; i < n; i++) { T.hit({ implement: k, strength: st.strength * w, speed: st.pace, raised: TIMES.hold, tender: Math.min(1, t0 + i * grow), cushion: cu }); T.update(TIMES.contact / st.pace, true); T.update(PART_GAP); }
      return T.distress();
    };
    let lo = 0, hi = P.pain.level();
    if (end(hi) <= PART_END) return hi;
    for (let i = 0; i < 20; i++) { const mid = (lo + hi) / 2; if (end(mid) > PART_END) hi = mid; else lo = mid; }
    return lo;
  }
  function moved(M) {
    st.position = M.position; st.implement = M.implement; st.counted = M.counted;
    moves.push({ t: r2(st.t), at: P.hits, position: M.position, implement: M.implement, counted: M.counted });
    // (there: what it'll be with, and how they take it; back across your knee, how they settle)
    if (M.from !== M.position && M.implement !== 'hand') { later(0.3, () => sayYou(M.implement)); later(1.8, () => { if (st.phase === 'turn' && !st.word) saySub(M.implement); }); }
    else if (M.from !== M.position) later(0.4, () => { if (st.phase === 'turn' && !st.word) saySub('moved_' + M.position); });
    else if (M.implement !== 'hand') later(1.4, () => { if (st.phase === 'turn' && !st.word) saySub(M.implement); });
    emit('moved', { position: M.position, implement: M.implement, counted: M.counted });
  }

  // ── How they fight it (Thorn's react, without the springs: agitation and the fight in them, for the sprite to draw) ──
  function react(dt) {
    const R = P.rx, D = P.pain.distress();
    const sub = P.rel.submission, com = P.rel.comfort, still = Pain.PAIN.STILL - 0.12 * sub;
    const tgt = 1 - sm(still - 0.4, still, D);
    R.fight += (tgt - R.fight) * (tgt < R.fight ? 1 - Math.exp(-dt * 2) : dt * (1 + 2 * com) / 45);
    R.fight = clamp(R.fight, 0, 1); R.ff = R.fight;
    R.A = sm(0.15, 0.95, D) * lerp(0.05, 1, R.ff);
    defy(dt, D);
  }
  // ── Defiance: what they do on purpose, until it breaks (Thorn's defy) ──
  const coverReady = () => (P.rx.coverEnd == null || P.hits - P.rx.coverEnd >= COVER_GAP) && sayCool <= 0;
  function startCover() {
    const R = P.rx; R.cover = { t: 0, dur: 1.3 + 0.6 * rng.next(), said: false, held: coverWaits, done: false, take: false }; R.n.covers++;
    if (coverWaits) st.running = false;
    emit('cover', { n: R.n.covers, held: coverWaits });
  }
  function defy(dt, D) {
    // (a hand back over their seat: across your knee, or bent over the arm of the sofa, where it can reach)
    const R = P.rx, dfy = P.def, otk = st.position === 'otk' || st.position === 'arm', sub = P.rel.submission;
    R.pride = dfy * (1 - sm(0.7, 1.05, D));
    R.cool -= dt; R.broke -= dt;
    const free = !st.ending && !st.act && st.phase === 'turn' && !st.word && R.ff > 0.4 && R.cool <= 0 && !R.cover;
    const w = dfy * (1 - 0.6 * sub);
    // (Subbi; Thorn: 0.1 a second. The scene's quicker here, so the window for it is shorter, and they reach back sooner in it.)
    if (covers && free && dfy > 0.25 && D > 0.3 && otk && !R.pinOn && coverReady() && rng.chance(dt * 0.25 * w)) startCover();
    if (R.cover) {
      const c = R.cover; c.t += dt;
      if (!c.said && !c.held && c.t > 0.5) { c.said = true; sayYou(R.n.covers >= 2 ? 'pin' : 'hands'); }
      if (!c.held && c.t >= c.dur) {
        R.cover = null; R.cool = 2.5; R.coverEnd = P.hits;
        if (c.take || (!coverWaits && R.n.covers >= 2)) { R.pinOn = true; emit('pin'); }
      }
    }
    if (st.ending || st.phase !== 'turn') R.pinOn = false;
  }
  // (your two ways with a hand over the seat: tell them to move it, or take the wrist and hold it from then on)
  function handDown() {
    const c = P.rx.cover; if (!c || c.done) return false;
    c.done = true; c.held = false; if (!c.said) { c.said = true; sayYou('hands'); } c.dur = c.t + 0.6; emit('state'); return true;
  }
  function takeHand() {
    const c = P.rx.cover; if (!c || c.done) return false;
    c.done = true; c.held = false; c.said = true; sayYou('take'); c.dur = c.t + 0.6; c.take = true; emit('state'); return true;
  }
  // What a smack takes out of their defiance, and what that becomes (Thorn's drain, unchanged). It can't fall further than how much it hurts
  // allows; each smack takes a share of what's left. Drained inside the edge it becomes compliance; drained by going well past it, or by
  // main force (full strength), resentment. Smacks run on long after they've stilled are resented too.
  function drain(r) {
    const R = P.rx, D = P.pain.distress(), was = P.def;
    const brk = 0.85 + 0.35 * P.def0 - 0.3 * P.rel.submission, tgt = P.def0 * (1 - sm(0.3, brk, D));
    if (tgt < P.def) P.def += (tgt - P.def) * 0.4;
    const x = was - P.def, h = Math.max(sm(1.1, 1.6, D), 0.5 * sm(1.25, 1.5, st.strength));
    P.gain.compliance += x * (1 - h); P.gain.resentment += x * h;
    if (P.def < 0.05 && R.ff < 0.35) { if (++R.afterStill > 5) P.gain.resentment += 0.012 * r; } else R.afterStill = 0;
    if (P.def0 >= 0.35 && was >= 0.2 && P.def < 0.2 && !P.said.yield) { P.said.yield = 1; R.broke = 2.4; emit('break'); return true; }
    return false;
  }

  // ── Smacks ──
  const canRun = () => st.phase === 'turn' && !st.word && !st.red && !(P.pain.tooHarsh && !P.held) && !st.act && !st.ending && !(P.rx.cover && P.rx.cover.held);
  const canStrike = () => canRun() && !P.rx.cover;
  function pickSide() { const s = st.side === 'alt' ? st.nextSide : st.side; if (st.side === 'alt') st.nextSide = st.nextSide === 'R' ? 'L' : 'R'; return s; }
  function startSwing() { if (!canStrike() || st.swing) return false; st.swing = { phase: 'lift', t: 0, side: pickSide(), waited: 0 }; return true; }
  const cushion = () => { let left = 1; if (clothes.bottoms === 'up') left *= 1 - CUSHION.bottoms; if (clothes.under === 'up' && st.area !== 'thighs') left *= 1 - CUSHION.under; return 1 - left; };
  const mark = (k, amt) => { marks[k] = clamp(marks[k] + amt, 0, 1); };
  function impact(sw) {
    const key = st.area + sw.side, imp = st.implement, cu = cushion();
    // (across both at once: as tender as the sorer of the two)
    const tender = BOTH.includes(imp) ? Math.max(marks[st.area + 'L'], marks[st.area + 'R']) : marks[key];
    const w = st.counted ? COUNTED[imp] || 1 : 1;
    const hit = P.pain.hit({ implement: imp, strength: st.strength * w, speed: st.pace, raised: sw.waited * (1 - 0.6 * P.rel.comfort), tender, cushion: cu });
    used.add(imp);
    const mk = MARKS[imp] || MARKS.hand, other = sw.side === 'L' ? 'R' : 'L', km = st.strength * w * (1 - 0.6 * cu);
    mark(key, mk[0] * km); if (mk[1]) mark(st.area + other, mk[1] * km);
    for (const a of AREAS) if (a !== st.area) { mark(a + sw.side, imp === 'hand' ? mk[2] * st.strength : mk[2] * km); if (mk[3]) mark(a + other, mk[3] * km); }
    P.hits++; P.peak = Math.max(P.peak, P.pain.distress()); P.rx.flick = 0.45; P.cream *= 0.4; P.creamT = 0;
    P.blush = Math.min(1, P.blush + 0.01 * st.strength * (0.5 + P.rel.desire) * (1 - 0.5 * cu));
    P.warm = Math.min(1, P.warm + (P.pain.distress() < 1.2 ? 1 : 0.5) / WARM_HITS);
    const broke = drain(hit.reaction);
    emit('hit', { side: sw.side, area: st.area, implement: imp, strength: st.strength, pain: hit.pain, reaction: hit.reaction, cushion: cu, distress: P.pain.distress(), band: BANDS[bandIndex()], hits: P.hits, broke });
    if (LT && lightHit()) return;
    scripted();
  }
  function advance(dt) {
    const sw = st.swing; if (!sw) { if (st.running && canStrike()) startSwing(); return; }
    sw.t += dt * st.pace;
    const go = ph => { sw.phase = ph; sw.t = 0; };
    switch (sw.phase) {
      case 'lift': if (sw.t >= TIMES.lift) go('hold'); break;
      case 'hold': sw.waited = sw.t; if (sw.t >= TIMES.hold) go(canStrike() ? 'strike' : 'back'); break;
      case 'strike': if (sw.t >= TIMES.strike) { go('contact'); impact(sw); } break;
      case 'contact': if (sw.t >= TIMES.contact) { if (st.running && canStrike()) { sw.side = pickSide(); sw.waited = 0; go('rise'); } else go('back'); } break;
      case 'rise': if (sw.t >= TIMES.lift) go('hold'); break;
      case 'back': if (sw.t >= TIMES.back) st.swing = null; break;
    }
  }
  const bandIndex = () => { const d = P.pain.distress(); return d < 0.3 ? 0 : d < 0.6 ? 1 : d < 0.9 ? 2 : d < 1 ? 3 : d < Pain.PAIN.TOO_HARSH ? 4 : 5; };

  // ── Their colours (play) ──
  // (comfortable, as warmed up as they are: Steady, a touch brisker, and Firm from the start, up to Fast and Very hard once warm; tougher, a little more. The
  // hairbrush and the wooden spoon from halfway warm, the paddle and the belt from three-quarters; one they've gone off today, never)
  const tolr = () => (profile.pain && profile.pain.tolerance != null ? profile.pain.tolerance : 0.5);
  const okPace = () => 1.25 + 0.75 * P.warm + 0.25 * (tolr() - 0.5), okStrength = () => 1 + 0.5 * P.warm + 0.2 * (tolr() - 0.5);
  const implOk = () => st.implement === 'hand' || (st.implement !== LT.off && warmFor(st.implement));
  const MUCH = 1.75, MUCH_OK = 1.5, OVER_RED = 3;
  // (too fast is the pace: how soon strokes come, a stroke at a time, isn't a colour, only what it does to them)
  const excess = k => (k === 'fast' ? Math.max(0, st.pace - okPace()) : k === 'hard' ? Math.max(0, st.strength - okStrength()) : k === 'implement' ? (implOk() ? 0 : st.implement === LT.off ? 0.35 : 0.3)
    : P.pain.distress() >= MUCH_OK ? 1 : 0);
  // (each smack: warmer, if it wasn't too much at once; strain where it's over, eased where it isn't; yellow when it's built, or near their
  // limit; after yellow, put right and it's green, carried on and it's red)
  function lightHit() {
    if (LT.color === 'yellow') {
      if (excess(LT.why) > 0) { if (++LT.over >= OVER_RED) { red(); return true; } }
      else green();
      return false;
    }
    // (over clothes, pace and strength are felt less)
    const soft = 1 - 0.6 * cushion();
    for (const k of ['fast', 'hard', 'implement']) { const x = excess(k) * (k === 'implement' ? 1 : soft); LT.strain[k] = x > 0 ? LT.strain[k] + 0.45 * x + 0.05 : LT.strain[k] * 0.8; }
    if (P.pain.distress() >= MUCH) { yellow('much'); return true; }
    const top = ['implement', 'hard', 'fast'].find(k => LT.strain[k] >= 1);
    if (top) { yellow(top); return true; }
    return false;
  }
  // (the third time, for the same thing, unasked, it's red: twice they told you)
  function yellow(why, asked) {
    if (!asked && LT.whys.filter(w => w === why).length >= 2) { LT.why = why; red(); return; }
    LT.color = 'yellow'; LT.why = why; LT.over = 0; LT.yellows++; if (!asked) LT.whys.push(why);
    st.running = false; saySub('light_yellow_' + why); emit('light', { color: 'yellow', why, asked: !!asked });
  }
  function green(quiet) {
    const why = LT.why; LT.color = 'green'; LT.why = null; LT.over = 0; LT.heeded++; LT.strain[why] = 0;
    if (!quiet) saySub('light_green'); emit('light', { color: 'green', was: why });
  }
  // (red: it stops at once, as their word does, and nothing overrides it)
  function red() {
    if (st.red || st.word || st.phase !== 'turn') return false;
    LT.color = 'red'; st.red = true; st.running = false; st.soothe = false; st.cream = false; st.creamNext = false; st.ending = null; st.act = null;
    P.gain.resentment += 0.06;
    emit('red'); saySub('light_red'); emit('light', { color: 'red', why: LT.why });
    later(0.9, () => finish('red'));
    return true;
  }
  // (asked, with a pause to ask it: green, or yellow now, before it's built, on whatever's closest; asking counts, now and then)
  // (play no more: their attitude, called. Their colours go, and it's a correction: their word stops it, as ever, and the too-harsh bar)
  function unlight() {
    if (!LT || st.red || st.word || st.phase !== 'turn') return false;
    if (LT.color === 'yellow') { LT.heeded++; LT.color = 'green'; LT.why = null; }
    LTwas = LT; LT = null; emit('light', { color: null }); emit('state'); return true;
  }
  function checkIn() {
    if (!LT || st.phase !== 'turn' || st.word || st.red || st.ending) return false;
    st.running = false; sayYou('light_ask'); LT.checks++;
    later(1.1, () => {
      if (st.phase !== 'turn' || st.word || st.red) return;
      if (LT.color === 'yellow') { saySub('light_yellow_' + LT.why); return; }
      const top = P.pain.distress() >= MUCH_OK ? 'much' : ['implement', 'hard', 'fast'].filter(k => LT.strain[k] >= 0.45).sort((a, b) => LT.strain[b] - LT.strain[a])[0];
      if (top) yellow(top, true); else saySub('light_greenAsked');
    });
    emit('state'); return true;
  }
  // (put right between smacks: the pace or the strength down, the hand back, or a moment's rest: green, there and then)
  function lightFrame() { if (LT.color === 'yellow' && excess(LT.why) <= 0 && !st.swing) green(); }

  // ── Their words, as it goes (Thorn's scripted) ──
  function scripted() {
    const b = bandIndex(), dfy = P.def > 0.4;
    if (P.said.yield === 1) { P.said.yield = 2; saySub('yield'); return; }
    if (P.hits === 1 && !P.said.first) { P.said.first = 1; saySub(dfy ? 'defy' : 'first'); return; }
    const keys = [null, 'flinching', 'struggling', 'edge', 'past'];
    if (b > P.bandSeen && b <= 4) { P.bandSeen = b; if (keys[b] && !P.said[keys[b]]) { P.said[keys[b]] = 1; saySub(dfy && b <= 2 ? 'defy' : keys[b]); return; } }
    if (dfy) { if (b >= 1 && sayCool <= 0 && rng.chance(0.16 * P.def)) saySub('defy'); return; }
    if (P.rx.ff < 0.5) { if (sayCool <= 0 && rng.chance(0.05)) saySub('spent'); return; }
    const often = 0.12 * (0.4 + 0.6 * P.rx.ff) * (1 + P.rel.comfort);
    if (!P.said.flushed && P.rel.desire > 0.3 && P.blush > 0.25 && sayCool <= 0) { P.said.flushed = 1; if (V.react('flushed')) { saySub('flushed'); return; } }
    if (b >= 2 && sayCool <= 0 && rng.chance(often)) saySub(rng.chance(0.7 * P.rel.submission) ? 'accept' : 'plead');
  }

  // ── Clothes: each layer changed takes a moment, and stops a run. Under can't come down with the bottoms still up, nor the bottoms go up
  // over it lowered. ──
  function dress(want) {
    if (st.phase !== 'turn' || st.word || (st.ending && st.ending.stage !== 'dress') || (st.act && st.act.move)) return false;
    const w = want || {}, next = Object.assign({}, clothes, w);
    if (next.under === 'down' && next.bottoms === 'up') { if (w.bottoms === 'up') next.under = 'up'; else next.bottoms = 'down'; }
    const layers = ['top', 'bottoms', 'under'].filter(k => next[k] !== clothes[k]);
    if (!layers.length) return false;
    st.running = false; st.act = { t: 0, dur: DRESS_TIME * layers.length, to: next };
    emit('state'); return true;
  }
  function acting(dt) { const A = st.act; if (!A) return; A.t += dt; if (A.t >= A.dur) { Object.assign(clothes, A.to); st.act = null; if (A.move) moved(A.move); if (st.creamNext) { st.creamNext = false; if (bare()) creamOn(); } emit('state'); } }
  // ── The cream: on bare skin (lowering what's in the way first), rubbed in as soothing is; it takes the sting down faster. Worked in after the
  // last smack, they're seen to (result.salve: World.salve's four hours' ease). ──
  const bare = () => clothes.bottoms === 'down' && clothes.under === 'down';
  function creamOn() { st.cream = true; st.soothe = false; st.running = false; if (!P.said.cream) { P.said.cream = 1; sayYou('salve_on'); later(1.2, () => { if (st.cream) saySub('salve_cool'); }); } }
  function cream(on) {
    if (st.phase !== 'turn' || st.word || (st.ending && st.ending.stage !== 'soothe')) return false;
    if (!on) { st.cream = false; st.creamNext = false; emit('state'); return true; }
    if (!P.hits) return false;
    if (st.ending && !bare()) return false;
    st.running = false; st.soothe = false;
    if (bare()) creamOn(); else { st.creamNext = true; dress({ bottoms: 'down', under: 'down' }); }
    emit('state'); return true;
  }

  // ── The end: yours (you put down whatever's in your hand, soothe them with it, then dress them), or their word (it stops at once) ──
  function end() {
    if (st.phase !== 'turn' || st.ending || st.word) return false;
    const put = st.implement !== 'hand';
    st.running = false; st.ending = { t: 0, stage: put ? 'put' : 'soothe' }; st.soothe = !put && !st.cream; emit('state'); return true;
  }
  function ending(dt) {
    const E = st.ending; E.t += dt;
    if (E.stage === 'put' && E.t > 0.6 && !st.swing) {
      st.implement = 'hand'; E.stage = 'soothe'; E.t = 0; st.soothe = !st.cream; emit('state');
    } else if (E.stage === 'soothe' && E.t > 2.8 && !st.swing && !st.creamNext && !st.act) {
      st.soothe = false; st.cream = false; E.stage = 'dress';
      if (!dress({ top: 'down', bottoms: 'up', under: 'up' })) { st.ending = null; finish('done'); }
    } else if (E.stage === 'dress' && !st.act) { st.ending = null; finish('done'); }
  }
  function callWord() {
    if (st.word || st.red || st.phase !== 'turn') return false;
    st.word = true; st.running = false; st.soothe = false; st.cream = false; st.creamNext = false; st.ending = null; st.act = null;
    P.gain.resentment += 0.12;      // (taken past what they could bear: over-correction is resented)
    emit('word', { word: profile.word }); saySub('word');
    later(0.9, () => finish('word'));
    return true;
  }
  let result = null;
  function finish(outcome) {
    if (result) return;
    st.running = false; st.soothe = false; st.cream = false; st.phase = 'done';
    if (outcome === 'done') saySub('end');
    const pk = P.peak;
    result = { outcome, hits: P.hits, peak: r2(pk), band: BANDS[pk < 0.3 ? 0 : pk < 0.6 ? 1 : pk < 0.9 ? 2 : pk < 1 ? 3 : pk < Pain.PAIN.TOO_HARSH ? 4 : 5], position: st.position,
      defiance: { from: r2(P.def0), to: r2(P.def) }, compliance: r2(P.gain.compliance), resentment: r2(Math.min(1, P.gain.resentment)),
      implements: [...used], marks: Object.assign({}, marks), duration: r2(st.t), covers: P.rx.n.covers, broke: !!P.said.yield, salve: outcome === 'done' && P.creamT >= 1.5,
      // (what was in your hand when it stopped (their word, with the paddle: it's the paddle that goes back to later), and where it moved to)
      implement: st.ending && st.ending.stage !== 'put' ? 'hand' : st.implement, moves: moves.slice() };
    // (play: their colours, as it went. Ended while they were at yellow is heeding it too)
    result.warm = r2(P.warm);
    if (P.held) result.heldBack = { hits: P.hits - P.held.at };
    const L0 = LT || LTwas;
    if (L0) result.lights = { yellows: L0.yellows, heeded: L0.heeded + (L0.color === 'yellow' && outcome !== 'red' ? 1 : 0), checks: L0.checks, red: outcome === 'red', whys: L0.whys.slice(), warm: r2(P.warm), off: !LT || undefined };
    emit('end', result);
  }

  // ── Each frame ──
  function update(dt) {
    st.t += dt; sayCool -= dt;
    for (let i = 0; i < timers.length; i++) if (timers[i].at <= st.t) { const T = timers.splice(i--, 1)[0]; T.fn(); }
    if (st.phase !== 'turn') return;
    acting(dt); if (st.ending) ending(dt);
    advance(dt);
    const onSkin = !!(st.swing && st.swing.phase === 'contact');
    P.pain.update(dt, onSkin);
    if (st.soothe && !st.swing) P.pain.soothe(dt * (1 + P.rel.comfort) * (1 - 0.5 * P.def));
    if (st.cream && !st.swing) { P.pain.soothe(1.5 * dt * (1 + P.rel.comfort) * (1 - 0.5 * P.def)); P.cream = Math.min(1, P.cream + dt / 2); P.creamT += dt; }
    P.blush *= Math.exp(-dt / 150);
    P.rx.flick -= dt;
    react(dt);
    // (in play, at the too-harsh bar it's red, their colours, as they were reminded before it started: it stops at once, as their word would)
    if (LT && !st.word && !st.red && P.pain.distress() >= Pain.PAIN.TOO_HARSH) red();
    if (P.pain.tooHarsh && !st.word && !st.red && !P.held) {
      if (o.holdBack && o.holdBack()) { P.held = { at: P.hits }; emit('heldBack', {}); saySub('heldBack'); }
      else callWord();
    }
    if (LT && !st.word && !st.red && !st.ending) lightFrame();
    if (st.soothe && !st.swing && !P.said.soothe && sayCool <= 0 && !st.word) { P.said.soothe = 1; saySub('soothe'); }
  }
  // (placed: what you say, and their way in, unless they're far more defiant than usual)
  later(0.3, () => { sayYou('place:' + st.position); later(1.6, () => saySub(P.def0 > 0.5 ? 'defy' : 'start')); });

  // ── Where it's got to (Thorn's HUD), and the face to draw ──
  function phase() {
    const R = P.rx;
    if (st.phase === 'done' && result && result.outcome === 'red') return { key: 'red', label: 'Red: stopped' };
    if (st.phase === 'done') return result && result.outcome === 'word' ? { key: 'word', label: `Stopped: ${profile.word}` } : { key: 'over', label: 'Over' };
    if (st.word) return { key: 'word', label: `Stopped: ${profile.word}` };
    if (st.red || (result && result.outcome === 'red')) return { key: 'red', label: 'Red: stopped' };
    if (st.ending) return { key: 'ending', label: st.ending.stage === 'put' ? `Ending: the ${st.implement} down` : st.ending.stage === 'soothe' ? (st.cream ? 'Ending: the cream' : 'Ending: soothing') : 'Ending: dressing' };
    if (st.cream) return { key: 'cream', label: 'The cream' };
    if (st.act && st.act.move) return { key: 'moving', label: st.act.move.from === st.act.move.position ? `The ${st.act.move.implement}` : st.act.move.position === 'arm' ? 'Over the arm of the sofa' : 'Back across your knee' };
    if (st.act) return { key: 'dressing', label: 'Clothes' };
    if (!P.hits) return { key: 'placed', label: 'Placed' };
    if (R.cover && !R.cover.done) return { key: 'covering', label: 'Covering: a hand back over {their} seat' };
    if (R.broke > 0) return { key: 'breaking', label: 'Breaking' };
    if (P.def0 > 0.05 && P.def >= 0.2) return R.pride > 0.35 ? { key: 'pride', label: 'Pride: holding it in' } : { key: 'defiance', label: 'Defiance' };
    if (R.fight < 0.3) return { key: 'spent', label: 'Spent: time to wind down' };
    if (P.pain.distress() >= 0.6) return { key: 'receptive', label: 'Receptive' };
    return { key: 'settling', label: 'Settling' };
  }
  function face() {
    const b = bandIndex(), D = P.pain.distress(), R = P.rx;
    if (st.word || st.red) return 'crying';
    let e = b === 0 ? 'calm' : FACE[Math.min(3, b - 1)];
    if (R.flick > 0) e = FACE[Math.min(3, b)];
    if (D >= Pain.PAIN.EDGE) e = R.flick > 0 || D >= Pain.PAIN.CRYING ? 'crying' : 'teary';
    if ((st.soothe || st.cream) && !st.swing && b <= 2) e = b === 0 || P.rel.desire > 0.35 ? 'shy' : 'teary';
    if (P.def > 0.35 && b <= 3) e = (st.soothe || st.cream) && !st.swing ? 'pout' : R.flick > 0 ? (b >= 2 ? 'gritted' : 'wince') : b >= 2 ? 'gritted' : 'defiant';
    if (R.broke > 0) e = 'crying';
    return e;
  }

  return {
    st, on: f => listeners.push(f), update, end, callWord, checkIn, implement: k => implement(k), dress, handDown, takeHand, move, part, counts, count, unlight,
    voice(v) { Object.assign(V, v || {}); },
    get lights() { return LT ? { color: LT.color, why: LT.why, warm: P.warm, off: LT.off } : null; },
    get warm() { return P.warm; }, warmFor,
    implements: () => Object.keys(WHERE).filter(allowed),
    run(on) { if (on == null) on = !st.running; if (on && (!canRun() || st.soothe || st.cream || st.creamNext)) return false; st.running = !!on; emit('state'); return true; },
    // (one smack, on its own: lifted, held, and brought down, then the hand back)
    strike() { if (st.running || st.swing || st.soothe || st.cream || st.creamNext || !canStrike()) return false; return startSwing(); },
    // (stopped where it is, and up they get: no soothing, no dressing; the outcome is 'stopped')
    stop() { if (st.phase !== 'turn' || st.word || result) return false; st.ending = null; st.act = null; st.swing = null; finish('stopped'); return true; },
    cream,
    set(v) {
      if (st.phase !== 'turn') return;
      if ('pace' in v) st.pace = clamp(+v.pace, 0.5, 2);
      if ('strength' in v) st.strength = clamp(+v.strength, 0.5, 1.5);
      if (['alt', 'L', 'R'].includes(v.side)) st.side = v.side;
      if (AREAS.includes(v.area)) st.area = v.area;
      if ('soothe' in v && !st.ending && !st.word) { st.soothe = !!v.soothe; if (st.soothe) { st.running = false; st.cream = false; st.creamNext = false; } }
      emit('state');
    },
    distress: () => P.pain.distress(), band: () => BANDS[bandIndex()], harshAt: Pain.PAIN.TOO_HARSH, phase, face,
    fight: () => P.rx.fight, agitation: () => P.rx.A, squirm: () => P.rx.A * P.wrig, defiance: () => P.def,
    get receptive() { return P.def < 0.2; }, get covering() { return !!(P.rx.cover && !P.rx.cover.done); }, get pinned() { return P.rx.pinOn; },
    get swing() { return st.swing ? { phase: st.swing.phase, t: st.swing.t, side: st.swing.side } : null; },
    get clothes() { return Object.assign({}, clothes); }, get marks() { return Object.assign({}, marks); }, get blush() { return P.blush; },
    get hits() { return P.hits; }, get creamed() { return P.cream; }, get result() { return result; }, gains: () => Object.assign({}, P.gain),
  };
}

const api = { create, TIMES, BANDS, AREAS, SPOTS, POSITIONS, WHERE, MARKS, BOTH, CUSHION, COVER_GAP, COUNTED, COUNTS, MOVE_TIME, WARM_HITS, WARM_FOR };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Correction = api;
})(typeof window !== 'undefined' ? window : globalThis);
