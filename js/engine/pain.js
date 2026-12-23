// Heedwell: copied from Subbi (github.com/asonichero/subbi, js/pain.js), which ported it from Thorn. Unchanged but for this line and the adapter in js/engine/terms.js.
// Subbi: copied from Thorn (github.com/asonichero/Thorn, js/pain.js). Its workings are unchanged but for Subbi's tuning, each marked
// “(Subbi; Thorn: …)”: a session on a phone runs minutes, not a quarter of an hour, and the hairbrush and clothes have to be felt.
// Thorn (ported from Fenwick Hall) — the pain model, ported unchanged in its workings from Little Red’s Lessons (and Climbing Toward Consequence before it): each
// smack adds a sharp sting (which fades in seconds) and a deep ache (which fades over minutes); distress is their total against how much the subject
// can take, and the band it falls in drives their reactions (expression, kicking, voice). Clothing takes the edge off the sting only. (Thorn: the
// hand, the hairbrush, the paddle and the belt.)
// Standalone: it needs nothing from the old engine. Exposes root.Pain = { PAIN, createPain }.
(function (root) {
'use strict';
const PAIN = {
  // base: pain of a full-strength smack at standard speed; sting: the share that is sharp (fades fast).
  // (Thorn: three implements besides. The hairbrush a hard, flat wooden back on a small face: more than the hand, and sharper; the paddle,
  // long and thick, the heaviest, its weight more in the deep ache than the sting; the folded belt the stingiest, a broad band of it at once.)
  implement: {
    hand: { base: 0.8, sting: 0.55 },
    hairbrush: { base: 1.4, sting: 0.6 },     // (Subbi; Thorn: base 1.15, sting 0.68, which left its lasting ache no more than the hand's)
    spoon: { base: 1.15, sting: 0.72 },       // (Subbi: the wooden spoon, a small, light bowl on a long handle: more than the hand, and stingy, less than the hairbrush)
    paddle: { base: 1.5, sting: 0.42 },
    belt: { base: 1.2, sting: 0.78 },
  },
  TAU_STING: 3.0, TAU_ACHE: 120,         // seconds for the sting and the ache to fall by 1/e, at resilience 0.5
  RESIST: 0.5,                          // resilience takes up to this share off every smack
  SPEED_EXP: 1.0,                        // pain ∝ speed ^ this
  ANTIC_MAX: 0.6, ANTIC_TAU: 1.0,        // dread adds up to this share, building over this many seconds of waiting
  DWELL_RATE: 0.9, DWELL_MAX: 2.0,      // staying on the skin adds this share of the smack per second, up to this many seconds
  TENDER: 0.6,                           // fully marked skin hurts this much more
  // What clothing takes off the sting (the sharp part; the deep ache goes through cloth untouched): by garment, stacking.
  CUSHION: {}, CUSHION_MAX: 0.7,
  CUSHION_ACHE: 0.5,                     // (Subbi; Thorn: 0) clothing takes this share of what it takes off the sting off the deep ache too   // PENDING: what's worn in a session isn't in the GDD; garments and how much each cushions are added once decided
  CAP: 30,                               // the capacity at tolerance 0.5 is CAP × (0.7 + 0.6 × tolerance) (Subbi; Thorn: 70)
  // Distress at the edge of resistance, and where it's too harsh. Meridian raises redlessons' bar (1.5) to 2: past the edge they cry, steadily
  // from CRYING on, and still at STILL (the player's tell to wind down); too harsh from TOO_HARSH, and the safe word called if it's held there
  // a moment (HARSH_HOLD seconds) or goes on past it to TOO_HARSH × HARSH_SPIKE (2.05). Since the player is the one who disciplines, this is
  // what the crew member's safe word is called on (js/session.js).
  EDGE: 1, CRYING: 1.7, STILL: 1.8, TOO_HARSH: 2.0, HARSH_HOLD: 1.2, HARSH_SPIKE: 1.025,
  // Up to the edge, distress is the pain they hold against what they can take. Past it, it follows the pain's logarithm (L = ln(pain / the
  // edge's)): slowly at first, then faster (EDGE + LOG_B·L + a·L², a set so too harsh comes at HARSH_RAW times the edge's pain), so the
  // stretch from the edge to too harsh takes far more than the way to it. Firm and steady (strength 1.5, pace 1.5, bare) reaches the edge in
  // about a minute and 1.4 two minutes after, levelling off short of steady crying; only a faster pace takes them on to stillness and too harsh.
  HARSH_RAW: 3.44, LOG_B: 0.15,
  BANDS: [[0.3, 'composed'], [0.6, 'flinching'], [0.9, 'struggling'], [1, 'close to the edge of resistance'], [2.0, 'past the edge of resistance: most receptive'], [Infinity, 'too harsh']],
};

// Distress from the pain held (as a share of capacity), and back.
const LOGA = () => { const L = Math.log(PAIN.HARSH_RAW / PAIN.EDGE); return (PAIN.TOO_HARSH - PAIN.EDGE - PAIN.LOG_B * L) / (L * L); };
const perceive = x => { if (x <= PAIN.EDGE) return x; const L = Math.log(x / PAIN.EDGE); return PAIN.EDGE + PAIN.LOG_B * L + LOGA() * L * L; };
const rawAt = d => { if (d <= PAIN.EDGE) return d; const a = LOGA(), b = PAIN.LOG_B; return PAIN.EDGE * Math.exp((-b + Math.sqrt(b * b + 4 * a * (d - PAIN.EDGE))) / (2 * a)); };

function createPain(stats = {}) {
  const st = { tolerance: 0.5, resilience: 0.5, ...stats };
  const P = { stats: st, sting: 0, ache: 0, hits: 0, last: null, dwell: 0, atEdge: false, atLimit: false, tooHarsh: false, peak: 0, over: 0 };
  P.capacity = () => PAIN.CAP * (0.7 + 0.6 * st.tolerance);
  P.level = () => P.sting + P.ache;
  P.raw = () => P.level() / P.capacity();
  P.distress = () => perceive(P.raw());
  // How receptive they are to the lesson: little while composed, building as they struggle, fullest from the edge of resistance to half again past it, and gone once it's too harsh.
  P.receptivity = () => { const d = P.distress(), t = Math.max(0, Math.min(1, (d - 0.5) / 0.5)), r = 0.15 + 0.85 * t * t * (3 - 2 * t); return d < PAIN.TOO_HARSH ? r : 0; };
  P.inEdge = () => { const d = P.distress(); return d >= PAIN.EDGE && d < PAIN.TOO_HARSH; };
  const mark = (dt) => { const d = P.distress(); if (d >= PAIN.EDGE) P.atEdge = P.atLimit = true; P.over = d >= PAIN.TOO_HARSH ? P.over + (dt || 0) : 0; if (P.over >= PAIN.HARSH_HOLD || d >= PAIN.TOO_HARSH * PAIN.HARSH_SPIKE) P.tooHarsh = true; };
  P.band = () => PAIN.BANDS.find(([max]) => P.distress() < max)[1];
  // A smack lands. info: { implement, strength (0–1), speed (1 = standard), raised (seconds the arm waited raised), tender (0–1), cushion (0–1) }.
  // Returns { pain, reaction }: this smack's pain, and how hard they react (0–1) given it and how they already are.
  P.hit = info => {
    const cushion = Math.max(0, Math.min(PAIN.CUSHION_MAX, info.cushion || 0));
    const I = PAIN.implement[info.implement] || PAIN.implement.hand;
    const speed = Math.max(0.2, info.speed == null ? 1 : info.speed);
    const antic = PAIN.ANTIC_MAX * (1 - Math.exp(-(info.raised || 0) / PAIN.ANTIC_TAU)) * (1 - 0.5 * st.tolerance);
    const p = I.base * (info.strength == null ? 1 : info.strength) * Math.pow(speed, PAIN.SPEED_EXP) * (1 + antic)
      * (1 + PAIN.TENDER * (info.tender || 0)) * (1 - PAIN.RESIST * st.resilience);
    // Clothing blunts the sting: the sharp share is cut, and (Subbi) some of the ache with it.
    const sting = p * I.sting * (1 - cushion), ache = p * (1 - I.sting) * (1 - PAIN.CUSHION_ACHE * cushion), eff = sting + ache;
    P.sting += sting; P.ache += ache;
    P.hits++; P.dwell = 0; P.last = { sting, ache, p: eff, cushion };
    P.peak = Math.max(P.peak, P.distress());
    mark();
    // The reaction: how big this smack is against what they can take, how worked up they already are, and how long they waited for it.
    const reaction = Math.max(0, Math.min(1, 0.2 + 0.8 * (0.5 * eff / (0.3 * P.capacity()) + 0.35 * Math.min(1, P.distress()) + 0.15 * (antic / PAIN.ANTIC_MAX))));
    return { pain: eff, reaction, cushion };
  };
  // Every frame. `onSkin`: the hand or the implement is still on the skin from the last smack.
  P.update = (dt, onSkin = false) => {
    if (onSkin && P.last && P.dwell < PAIN.DWELL_MAX) {
      const d = Math.min(dt, PAIN.DWELL_MAX - P.dwell);
      P.sting += P.last.sting * PAIN.DWELL_RATE * d; P.ache += P.last.ache * PAIN.DWELL_RATE * d; P.dwell += d;
    }
    const k = 0.5 + st.resilience;   // the fade rate: resilient people recover faster
    P.sting *= Math.exp(-dt * k / PAIN.TAU_STING); P.ache *= Math.exp(-dt * k / PAIN.TAU_ACHE);
    mark(dt);
  };
  P.reset = () => { P.sting = P.ache = 0; P.hits = 0; P.last = null; P.dwell = 0; P.atEdge = P.atLimit = P.tooHarsh = false; P.peak = 0; P.over = 0; };
  // Soothing: a palm in slow circles takes the edge off the sting (faster than it fades by itself), and a little of the ache.
  P.soothe = dt => { P.sting *= Math.exp(-dt * 0.6); P.ache *= Math.exp(-dt * 0.004); };
  return P;
}

const api = { PAIN, createPain, perceive, rawAt };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Pain = api;
})(typeof window !== 'undefined' ? window : globalThis);
