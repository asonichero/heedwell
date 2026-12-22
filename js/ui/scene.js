// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/ui/scene.js).
// Subbi: a spanking, close up, from above. You're on the sofa; your lap is what we look down on, your thighs side by side and your knees
// toward the top, and they're across it: their head down on the cushion to your left, their legs along the cushion to your right, their seat
// over your lap. Your left hand rests on the small of their back. Your right hand (or the hairbrush in it) hovers over them, its shadow on
// them: it rises, waits, comes down and lands, as js/correction.js's swing goes. Their clothes as they are (up, or lowered and bunched at the
// knees; a skirt lifted and rolled at the waist), the marks where they've landed, the kicking as they fight it and the stillness when the fight's
// gone, a hand back over their seat and the wrist held at the small of their back. Their face, which we can't see from here (their head stays
// down, turned away), is the portrait beside it (js/ui/spank.js). No sexual content: a seat, marks, and a person's reactions.
// Or over the arm of the sofa (position 'arm': the paddle, if you like, and the belt): the sofa runs across the picture, its back along the
// top, and they're bent over its rolled arm, which runs front to back under their seat. Their head and their chest are down on the seat
// cushions to the left, as across your knee, and their legs go down the far side of the arm to the floor, shorter from up here as they
// drop away and in the arm's shade, their heels on the boards. You're standing at the front, your left hand on the small of their back. The
// belt lands across both cheeks at once.
// Or on the bed (position 'bed': the cream, poorly): on their front along it, their head on the pillow to the left, the duvet turned back to
// their knees, so their legs lie still under it to the right; nothing on below but their underwear. You're beside the bed.
//
//   SceneView.frame(look, body, s) → { w, h, data, contact } (pure) · SceneView.create(canvas, { look, body }) → { draw(s) }
//   SceneView.steady(box) → stop(): a centred screen's growing box, held at its tallest
//   s: { t, position ('otk' | 'arm' | 'bed'), swing: { phase, t, side } | null, area, implement, soothe, salve (the cream, 0–1: its sheen), clothes, marks, squirm, fight, covering, pinned, hits }
(function (root) {
'use strict';
const Pix = root.Pix || require('./pix.js');
const W = 192, H = 120, A = 80;
// (over the arm of the sofa: along the middle of the arm, between the sofa's back and its front edge, so they're in the middle of the picture)
const A_ARM = 60, A_BED = 60;
// (the middle of their seat, over the middle of your lap: everything along them is placed from it)
const X0 = 114;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
const TIMES = { lift: 0.42, hold: 0.14, strike: 0.1, contact: 0.24, back: 0.4 };

// ── Materials (z: what's over what) ──
const ID = { shadeLine: 42, floor: 1, plank: 2, sofa: 3, seam: 4, sofaFront: 5, yourLeg: 8, yourLegD: 9, yourShoe: 10,
  hairSpread: 14, armFar: 15, sleeveFar: 16, skinFeet: 17, skin: 18, lowerLeg: 19, legCover: 20, hi: 21, cleft: 22, under: 23, underHi: 24, bottoms: 25, bottomsHi: 26,
  fold: 27, bunch: 28, bunchU: 29, top: 30, topFold: 31, skirtUp: 32, arm: 33, sleeve: 34, head: 35, hair: 36, hairHi: 37, yourHandL: 40, yourSleeveL: 41,
  legR: 43, legL: 44, shinL: 45, bottomsR: 46, bottomsL: 47, legCoverL: 48, skirtHi: 49, sofaBack: 50, sofaArm: 51, armHi: 52, armShade: 53,
  sheet: 54, crease: 55, pillow: 56, headboard: 57, duvet: 58, duvetHi: 59, duvetFold: 60, bedSide: 61 };
const mcache = new Map();
let yourSkin = '#d9a982';
function mats(L) {
  const key = [L.skin, L.hair, L.top, L.bottoms, L.under, L.eyes, yourSkin].join();
  if (mcache.has(key)) return mcache.get(key);
  const M = [], sk = Pix.mulRamp(L.skin, { o: [0.46, 0.33, 0.37] }), skD = Pix.mulRamp(Pix.hex(sk.d)), mark = '#e0485a';
  const hr = Pix.ramp(L.hair, { light: 0.3 }), top = Pix.ramp(L.top), bot = Pix.ramp(L.bottoms), und = Pix.ramp(L.under || '#ece6ee', { light: 0.5 });
  const lightOf = R => ({ o: R.o, d: R.b, b: R.l, l: R.l });
  M[ID.floor] = Pix.mat('#b07a50', { z: 0.1, outline: false, shade: 0 }); M[ID.plank] = Pix.mat('#8a5a3a', { flat: true });
  M[ID.sofa] = Pix.mat('#6a8a5e', { z: 0.4, outline: false, shade: 0 }); M[ID.seam] = Pix.mat('#4e6a46', { flat: true }); M[ID.sofaFront] = Pix.mat('#58764e', { z: 0.45 });
  // (the sofa seen whole, for over its arm: the back, a shade darker; the rolled arm, higher than the cushions, lit along its left and in
  // shade down its right)
  M[ID.sofaBack] = Pix.mat('#58764e', { z: 0.5, shade: 1 }); M[ID.sofaArm] = Pix.mat('#6e8e62', { z: 0.7, shade: 1 });
  M[ID.armHi] = Pix.mat({ o: Pix.rgb('#4e6a46'), d: Pix.rgb('#86a678'), b: Pix.rgb('#86a678'), l: Pix.rgb('#86a678') }, { z: 0.72, outline: false, shade: 0 });
  M[ID.armShade] = Pix.mat({ o: Pix.rgb('#3e5638'), d: Pix.rgb('#526e4a'), b: Pix.rgb('#526e4a'), l: Pix.rgb('#526e4a') }, { z: 0.72, outline: false, shade: 0 });
  // (the bed: the sheet, its creases, the pillow, the headboard; the duvet turned back over their legs, the fold of it lighter)
  M[ID.sheet] = Pix.mat('#efe8de', { z: 0.4, outline: false, shade: 0 }); M[ID.crease] = Pix.mat('#d6ccbe', { flat: true }); M[ID.bedSide] = Pix.mat('#d6ccbe', { z: 0.38, outline: false, shade: 0 });
  M[ID.pillow] = Pix.mat('#fbf8f2', { z: 0.8, shade: 1 }); M[ID.headboard] = Pix.mat('#8a5a3a', { z: 0.5, shade: 1 });
  M[ID.duvet] = Pix.mat('#5a7ab0', { z: 6.6, shade: 2 }); M[ID.duvetHi] = Pix.mat({ o: Pix.rgb('#3a5a90'), d: Pix.rgb('#6a8ac0'), b: Pix.rgb('#6a8ac0'), l: Pix.rgb('#6a8ac0') }, { z: 6.62, outline: false, shade: 0 });
  M[ID.duvetFold] = Pix.mat('#7a9ad0', { z: 6.7, shade: 1 });
  M[ID.yourLeg] = Pix.mat('#5a5664', { z: 1, shade: 2 }); M[ID.yourLegD] = Pix.mat('#4a4654', { z: 0.9, shade: 2 }); M[ID.yourShoe] = Pix.mat('#2e2830', { z: 0.8 });
  M[ID.hairSpread] = Pix.mat(Pix.ramp(Pix.hex(hr.d)), { z: 2 });
  M[ID.armFar] = Pix.mat(skD, { z: 2.5 }); M[ID.sleeveFar] = Pix.mat(Pix.ramp(Pix.hex(top.d)), { z: 2.6 });
  // (each leg is its own material, so the renderer draws the line between them: the near (lower) leg over the far one; the thighs under the
  // seat, which is outlined where it meets them; the lower legs over the thighs, as they bend up toward you; the soles over the lower legs)
  M[ID.legR] = Pix.mat(sk, { z: 3.9, shade: 2, tint: mark }); M[ID.legL] = Pix.mat(sk, { z: 3.92, shade: 2, tint: mark });
  M[ID.lowerLeg] = Pix.mat(sk, { z: 4.02, shade: 2 }); M[ID.shinL] = Pix.mat(sk, { z: 4.03, shade: 2 });
  M[ID.skinFeet] = Pix.mat(lightOf(sk), { z: 4.1, shade: 1 });
  M[ID.legCover] = Pix.mat(bot, { z: 6.1, shade: 2 }); M[ID.legCoverL] = Pix.mat(bot, { z: 6.12, shade: 2 });
  M[ID.bottomsR] = Pix.mat(bot, { z: 5.9, shade: 2 }); M[ID.bottomsL] = Pix.mat(bot, { z: 5.92, shade: 2 });
  M[ID.skin] = Pix.mat(sk, { z: 4, shade: 2, tint: mark });
  M[ID.hi] = Pix.mat(lightOf(sk), { z: 4.05, outline: false, shade: 0, tint: mark });
  M[ID.shadeLine] = Pix.mat({ o: sk.o, d: sk.d, b: sk.d, l: sk.d }, { z: 4.06, outline: false, shade: 0, tint: mark });
  M[ID.cleft] = Pix.mat({ o: sk.o, d: sk.o, b: Pix.mix(sk.d, sk.o, 0.45), l: sk.d }, { flat: true });
  M[ID.under] = Pix.mat(und, { z: 5, shade: 2 }); M[ID.underHi] = Pix.mat(lightOf(und), { z: 5.05, outline: false, shade: 0 });
  M[ID.bottoms] = Pix.mat(bot, { z: 6, shade: 2 }); M[ID.bottomsHi] = Pix.mat(lightOf(bot), { z: 6.05, outline: false, shade: 0 });
  M[ID.fold] = Pix.mat({ o: bot.o, d: bot.d, b: bot.d, l: bot.d }, { flat: true });
  M[ID.bunch] = Pix.mat(bot, { z: 7, shade: 1 }); M[ID.bunchU] = Pix.mat(und, { z: 6.8, shade: 1 });
  M[ID.top] = Pix.mat(top, { z: 8, shade: 2 }); M[ID.topFold] = Pix.mat({ o: top.o, d: top.d, b: top.d, l: top.d }, { flat: true });
  M[ID.skirtUp] = Pix.mat(bot, { z: 8.5, shade: 1 }); M[ID.skirtHi] = Pix.mat(lightOf(bot), { z: 8.55, outline: false, shade: 0 });
  M[ID.arm] = Pix.mat(sk, { z: 9, shade: 1 }); M[ID.sleeve] = Pix.mat(top, { z: 9.5, shade: 1 });
  M[ID.head] = Pix.mat(sk, { z: 10 }); M[ID.hair] = Pix.mat(hr, { z: 11, shade: 2 }); M[ID.hairHi] = Pix.mat(lightOf(hr), { z: 11.05, outline: false, shade: 0 });
  M[ID.yourHandL] = Pix.mat(yourSkin, { z: 12, shade: 1 }); M[ID.yourSleeveL] = Pix.mat('#6a7a9a', { z: 11.8, shade: 1 });
  mcache.set(key, M); if (mcache.size > 8) mcache.delete(mcache.keys().next().value);
  return M;
}
// (your right hand, drawn on its own over the rest)
const HID = { sleeve: 1, cuff: 2, skin: 3, f1: 4, f2: 5, f3: 6, f4: 7, thumb: 8, wood: 9, woodHi: 10, bristle: 11, fist: 12, paddle: 13, paddleHi: 14, leather: 15, leatherHi: 16, buckle: 17, spoon: 18, spoonIn: 19 };
const HM = [];
HM[HID.sleeve] = Pix.mat('#6a7a9a', { z: 1, shade: 2 }); HM[HID.cuff] = Pix.mat('#5a6a8a', { z: 1.5 });
// (your hand, in your skin tone: set from your page)
function handSkin(c) {
  HM[HID.skin] = Pix.mat(c, { z: 2, shade: 1 });
  HM[HID.f1] = Pix.mat(c, { z: 2.6 }); HM[HID.f2] = Pix.mat(c, { z: 2.4 }); HM[HID.f3] = Pix.mat(c, { z: 2.7 }); HM[HID.f4] = Pix.mat(c, { z: 2.5 });
  HM[HID.thumb] = Pix.mat(c, { z: 2.8 }); HM[HID.fist] = Pix.mat(c, { z: 3.2, shade: 1 });
}
handSkin(yourSkin);
function youSkin(c) { if (!c || c === yourSkin || !/^#[0-9a-f]{6}$/i.test(c)) return; yourSkin = c; handSkin(c); }
HM[HID.wood] = Pix.mat('#a8744a', { z: 3, shade: 1 });
HM[HID.woodHi] = Pix.mat({ o: Pix.rgb('#5a3a22'), d: Pix.rgb('#a8744a'), b: Pix.rgb('#c89060'), l: Pix.rgb('#c89060') }, { z: 3.05, outline: false, shade: 0 });
HM[HID.bristle] = Pix.mat({ o: [58, 42, 40], d: [58, 42, 40], b: [58, 42, 40], l: [58, 42, 40] }, { flat: true });
// (the paddle: darker wood, its edge catching the light; the belt: brown leather, doubled, its buckle)
HM[HID.paddle] = Pix.mat('#8a5634', { z: 3, shade: 1 });
HM[HID.paddleHi] = Pix.mat({ o: Pix.rgb('#4a2a16'), d: Pix.rgb('#8a5634'), b: Pix.rgb('#b07a4c'), l: Pix.rgb('#b07a4c') }, { z: 3.05, outline: false, shade: 0 });
HM[HID.leather] = Pix.mat('#5e3624', { z: 2.9, shade: 1 });
HM[HID.leatherHi] = Pix.mat({ o: Pix.rgb('#2e1a10'), d: Pix.rgb('#5e3624'), b: Pix.rgb('#84503a'), l: Pix.rgb('#84503a') }, { z: 2.95, outline: false, shade: 0 });
HM[HID.buckle] = Pix.mat('#c8b070', { z: 3.3, shade: 1 });
// (the wooden spoon: pale beech, the hollow of its bowl a shade darker)
HM[HID.spoon] = Pix.mat('#d2a66c', { z: 3, shade: 1 });
HM[HID.spoonIn] = Pix.mat({ o: Pix.rgb('#8a6438'), d: Pix.rgb('#b88a52'), b: Pix.rgb('#c49860'), l: Pix.rgb('#c49860') }, { z: 3.05, outline: false, shade: 0 });

// ── Shapes the buffer doesn't have: a rectangle with rounded corners, and an ellipse, turned to point along (ux, uy) ──
function rrect(P, cx, cy, hu, hv, r, ux, uy, id) {
  const R = Math.hypot(hu, hv) + 1;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = Math.abs(dx * ux + dy * uy), v = Math.abs(-dx * uy + dy * ux);
    if (u > hu || v > hv) continue;
    const qu = u - (hu - r), qv = v - (hv - r);
    if (qu <= 0 || qv <= 0 || qu * qu + qv * qv <= r * r) P.px(x, y, id);
  }
}
function rot(P, cx, cy, a, b, ux, uy, id, o) {
  const r = Math.max(a, b) + 1;
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, u = dx * ux + dy * uy, v = -dx * uy + dy * ux;
    if ((u * u) / (a * a) + (v * v) / (b * b) <= 1) P.px(x, y, id, o);
  }
}

// ── A frame ──
function frame(look, body, s) {
  const L = Object.assign({ skin: '#eec1a0', hair: '#6e4a30', hairStyle: 'long', eyes: '#4a3020', top: '#5a8ac8', bottoms: '#3d4a73', topStyle: 'tee', bottomsStyle: 'trousers', under: '#ece6ee' }, look || {});
  const P = Pix.buffer(W, H), m = body === 'm', t = s.t || 0;
  const sq = clamp(s.squirm || 0, 0, 1), fight = clamp(s.fight == null ? 1 : s.fight, 0, 1), C = s.clothes || { top: 'down', bottoms: 'up', under: 'up' };
  // (the wriggle: side to side, which from up here is up and down the screen; a jolt as a smack lands)
  const wig = Math.round(Math.sin(t * 9.7) * 1.6 * sq * (0.4 + 0.6 * fight)), jolt = s.swing && !s.swing.still && s.swing.phase === 'contact' && s.swing.t < 0.08 ? 1 : 0;
  const G = GEO[s.position] || GEO.otk, over = G === GEO.arm, inBed = G === GEO.bed, a = (over ? A_ARM : inBed ? A_BED : A) + wig;
  if (over) sofaArm(P); else if (inBed) bed(P, a); else { room(P); lap(P); }
  // ── them: from the head on the left to their feet on the right ──
  // (each cheek about as long as it is wide, and rounder than the hips and the thighs, so the seat ends in a curve where the thighs begin;
  // a man's flatter and a little shorter, standing out less past his hips and thighs; hi: the light on each)
  const B = m ? { sh: 22, waist: 18, hip: 19.5, crx: 15, cry: 11.2, thigh: 11, hi: [6.5, 3] } : { sh: 20, waist: 15.5, hip: 21, crx: 17.5, cry: 14, thigh: 11, hi: [9, 5] };
  const kick = ph => sq * (0.5 + 0.5 * Math.sin(t * 6.1 + ph)) * (0.25 + 0.75 * fight);
  const kR = inBed ? 0 : kick(0), kL = inBed ? 0 : kick(2.4);
  const nearArm = s.covering ? 'cover' : s.pinned ? 'pinned' : 'head';
  // the far (lower) arm, folded up under their head
  arm(P, [X0 - 68, a + B.sh - 4], [X0 - 88, a + 32], [X0 - 99, a + 16], ID.armFar, ID.sleeveFar, L);
  // body: neck, torso (long), hips; the thighs, each its own, tapering to the knees (the far leg first, the near one over it)
  P.capsule(X0 - 72, a, X0 - 34, a, B.sh, B.waist, ID.skin);
  P.capsule(X0 - 34, a, X0 - 18, a, B.waist, B.hip, ID.skin);
  for (const side of [-1, 1]) P.capsule(X0 + 12, a + side * 9, G.knee, a + side * 7.8, B.thigh, over ? 7.4 : 8, side < 0 ? ID.legR : ID.legL);
  for (const side of [-1, 1]) P.ellipse(X0 + (over ? 26 : 32), a + side * 8.4 - 4, over ? 9 : 13, 1.6, ID.hi, { over: [side < 0 ? ID.legR : ID.legL] });
  // the lower legs: lying along the cushion past the edge of the picture; kicking, they bend up at the knee toward you, shorter as they
  // come up, a little wider as they come nearer, the soles turning up to face you
  const trousers = L.bottomsStyle === 'trousers';
  for (const [side, k] of [[-1, kR], [1, kL]]) {
    // (the calves touching below the knees, a little gap down to the ankles, closer together than the knees)
    // (over the arm: standing, the lower legs go straight down to the floor, so from up here there's little of them but the heels; kicking,
    // a foot comes up behind as across your knee)
    const th = k * 1.25, up = Math.sin(th), kx = G.knee - 1, ky = a + side * 7.8, len = over ? lerp(12, 24, up) : 31;
    const ank = [kx + len * Math.cos(th), a + side * (5.8 + 3 * k)], calf = [lerp(kx, ank[0], 0.28), lerp(ky, ank[1], 0.28)];
    const id = trousers ? (side < 0 ? ID.legCover : ID.legCoverL) : (side < 0 ? ID.lowerLeg : ID.shinL);
    P.capsule(kx, ky, calf[0], calf[1], 7.6 * (1 + 0.12 * up), 7.9 * (1 + 0.15 * up), id);
    P.capsule(calf[0], calf[1], ank[0], ank[1], 7.9 * (1 + 0.15 * up), 4.4 * (1 + 0.35 * up), id);
    if (up > 0.25) P.ellipse(ank[0] + 1.5, ank[1], 3.6 + 3.4 * up, 3.6 + 2.2 * up, ID.skinFeet);
    else if (over) P.ellipse(ank[0] + 1, ank[1], 3.4, 3.2, ID.skinFeet);
  }
  // the seat, over the tops of the thighs: over the middle of your lap
  for (const side of [-1, 1]) P.ellipse(SX - jolt, a + side * 10, B.crx - jolt, B.cry + jolt * 0.5, ID.skin);
  P.capsule(X0 - 84, a, X0 - 70, a, 7, 8.2, ID.skin);
  seat(P, a, B);
  // marks, on what's bare (each cheek, the sit spots, the thighs; their right is the upper side, toward the top)
  marks(P, a, s.marks || {}, G);
  // ── what they're wearing ──
  const bare = [ID.skin, ID.hi, ID.cleft, ID.shadeLine, ID.legR, ID.legL];
  if (C.under === 'up') {
    // (briefs: the hips and the seat, cut along the curves under the cheeks, a little higher at the sides)
    for (let y = a - 26; y <= a + 26; y++) for (let x = BELT; x < X0 + 28; x++) {
      const dy = Math.abs(y + 0.5 - a) - 10, edge = SX + 1 + B.crx * Math.sqrt(Math.max(0, 1 - (Math.max(dy, -9) / B.cry) ** 2)) - (dy > 4 ? (dy - 4) * 0.6 : 0);
      if (x < BELT + 2 || x >= edge) continue;
      if (bare.includes(P.get(x, y)) || P.get(x, y) === ID.cleft) P.px(x, y, ID.under);
    }
    for (const side of [-1, 1]) P.ellipse(SX - 5, a + side * 10 - 4, B.hi[0] - 1, B.hi[1] - 0.6, ID.underHi, { over: [ID.under] });
    P.line(SX - 2, a, SX + 13, a, ID.fold, { over: [ID.under] });
  }
  const bs = L.bottomsStyle;
  if (C.bottoms === 'up') {
    if (bs === 'skirt') {
      // (a skirt: over the seat, flaring a little, to mid-thigh, as it is standing up)
      P.poly([[BELT, a - 18], [X0 - 2, a - 25], [X0 + 27, a - 26], [X0 + 32, a], [X0 + 27, a + 26], [X0 - 2, a + 25], [BELT, a + 18]], ID.bottoms);
      for (const yy of [-16, -6, 6, 16]) P.line(X0 + 14, a + yy * 0.85, X0 + 30, a + yy * 1.15, ID.fold, { over: [ID.bottoms] });
    } else {
      const end = bs === 'shorts' ? G.shorts + 1 : W;
      // (each trouser leg follows its leg, so they stay two: the light along a thigh is that thigh's)
      const leg = (x, y, id) => id === ID.legR || (id === ID.hi && x > SX + 15 && y < a) ? ID.bottomsR : id === ID.legL || (id === ID.hi && x > SX + 15) ? ID.bottomsL : 0;
      for (let y = a - 28; y <= a + 28; y++) for (let x = BELT; x < end; x++) { const id = P.get(x, y); if (bare.includes(id) || id === ID.under || id === ID.underHi) P.px(x, y, leg(x, y, id) || ID.bottoms); }
      if (bs === 'shorts') for (const side of [-1, 1]) P.line(G.shorts, a + side * 3, G.shorts, a + side * 17, ID.fold, { over: [ID.bottoms, ID.bottomsR, ID.bottomsL] });
      P.line(SX - 2, a, SX + 16, a, ID.fold, { over: [ID.bottoms] });
    }
    for (const side of [-1, 1]) P.ellipse(SX - 5, a + side * 10 - 4, B.hi[0] - 1, B.hi[1] - 1, ID.bottomsHi, { over: [ID.bottoms] });
  } else if (bs !== 'skirt' && C.bottoms !== 'none') {
    // (lowered: bunched round the knees, both legs together; a skirt isn't lowered, it's rolled up at the waist, below)
    const bx = G.bunch, bw = over ? 0.7 : 1;
    P.poly([[bx, a - 19], [bx + 10 * bw, a - 18], [bx + 17 * bw, a - 17], [bx + 18 * bw, a + 17], [bx + 10 * bw, a + 18], [bx, a + 19], [bx - 2, a]], ID.bunch);
    for (const d of [3, 8, 13]) P.line(bx + d * bw, a - 15, bx + d * bw + 1, a + 15, ID.fold, { over: [ID.bunch] });
  }
  if (C.under === 'down') {
    // (lowered underwear: a band stretched across the thighs, well below the curve of the seat)
    const x0 = G.under + (bs === 'skirt' && C.bottoms !== 'none' ? 4 : 0);
    P.poly([[x0, a - 20], [x0 + 6, a - 19], [x0 + 7, a], [x0 + 6, a + 19], [x0, a + 20], [x0 + 1, a]], ID.bunchU);
    P.line(x0 + 3, a - 16, x0 + 3, a + 16, ID.fold, { over: [ID.bunchU] });
  }
  // the top: down to just above their seat, untucked, over the waistband of whatever they've on below (a rolled skirt sits over it)
  const topTo = BELT + 4, under = [ID.skin, ID.hi, ID.bottoms, ID.bottomsHi, ID.under, ID.underHi, ID.fold, ID.shadeLine];
  for (let y = a - 24; y <= a + 24; y++) for (let x = X0 - 84; x <= topTo; x++) if (under.includes(P.get(x, y)) && !(x < X0 - 75 && Math.abs(y - a) < 9)) P.px(x, y, ID.top);
  for (const [x0, y0, x1, y1] of [[X0 - 68, a - 8, X0 - 46, a - 5], [X0 - 68, a + 8, X0 - 46, a + 5], [X0 - 48, a - 1, X0 - 36, a]]) if (x1 <= topTo - 2) P.line(x0, y0, x1, y1, ID.topFold, { over: [ID.top] });
  if (bs === 'skirt' && C.bottoms === 'down') {
    // (a skirt isn't lowered: it's lifted and rolled into a thick band round the waist, just above their seat, over the hem of the top: lit
    // along its upper edge, with a few creases where it's gathered)
    P.capsule(BELT + 1.5, a - 18, BELT + 1.5, a + 18, 4.6, 4.6, ID.skirtUp);
    for (const [y0, y1] of [[-17, -9], [-5, 4], [8, 16]]) P.line(BELT - 1.5, a + y0, BELT - 1.5, a + y1, ID.skirtHi, { over: [ID.skirtUp] });
    for (const [k, sl, len] of [[-14, 2, 6], [-7, -2, 5], [-1, 3, 7], [6, -1, 5], [12, 2, 6]]) P.line(BELT - 2, a + k, BELT - 2 + len, a + k + sl, ID.fold, { over: [ID.skirtUp, ID.skirtHi] });
  }
  // (in bed: the duvet over their legs, turned back to the knees)
  if (inBed) duvet(P, a);
  // the near (upper) arm: under their head, back over their seat, or held at the small of their back
  if (nearArm === 'head') arm(P, [X0 - 68, a - B.sh + 4], [X0 - 88, a - 32], [X0 - 99, a - 16], ID.arm, ID.sleeve, L);
  else if (nearArm === 'cover') arm(P, [X0 - 64, a - B.sh + 2], [X0 - 34, a - B.sh - 7], [X0 - 3, a - 12], ID.arm, ID.sleeve, L, true);
  else arm(P, [X0 - 64, a - B.sh + 2], [X0 - 42, a - B.sh - 5], [X0 - 28, a - 4], ID.arm, ID.sleeve, L, true);
  // head: on the cushion, face down and turned away
  head(P, L, a);
  const img = Pix.render(P, mats(L));
  if (over) dropAway(P, img, a);
  if (s.salve > 0.02) creamOn(P, img, a, s.salve);
  // ── your right hand, its shadow first ──
  const hand = handAt(a, s, G);
  shadow(img, hand);
  const HP = Pix.buffer(W, H);
  // your left hand: on the small of their back, or round their wrist there (fingers toward the top right, from the bottom left)
  yourHand(HP, { at: s.pinned ? [X0 - 28, a - 3] : [X0 - 38, a + 4], h: 0, flat: true }, 'hand', true);
  // (soothing, or the cream: the implement's put down, and it's your bare hand)
  yourHand(HP, hand, s.soothe && !s.swing ? 'hand' : s.implement || 'hand');
  const himg = Pix.render(HP, HM);
  for (let i = 0; i < W * H; i++) if (himg[i * 4 + 3]) { const k = i * 4; img[k] = himg[k]; img[k + 1] = himg[k + 1]; img[k + 2] = himg[k + 2]; img[k + 3] = 255; }
  return { w: W, h: H, data: img, contact: hand.contact ? hand.target : null };
}
function room(P) {
  P.rect(0, 0, W, 48, ID.floor); for (const y of [9, 19, 29, 39]) P.rect(0, y, W, 1, ID.plank);
  for (const [x, y] of [[30, 0], [92, 0], [150, 0], [60, 10], [124, 10], [12, 20], [84, 20], [170, 20], [44, 30], [110, 30], [160, 30], [20, 40], [98, 40]]) P.rect(x, y, 1, 9, ID.plank);
  P.rect(0, 44, W, 6, ID.sofaFront); P.rect(0, 48, W, 72, ID.sofa); for (const x of [64, 128]) P.rect(x, 50, 1, 70, ID.seam);
}
// Over the arm: the boards all round; the sofa across the picture, its back along the top, the seat cushions, their front edge; and the
// rolled arm, front to back under their seat, higher than the cushions, with the boards beyond it where their legs go down.
const ARM_W = 13;
function sofaArm(P) {
  P.rect(0, 0, W, H, ID.floor); for (let y = 7; y < H; y += 10) P.rect(0, y, W, 1, ID.plank);
  for (let r = 0; r * 10 < H; r++) for (const x of [24, 88, 152]) P.rect((x + r * 37) % W, r * 10 - 2, 1, 9, ID.plank);
  const x1 = SX + ARM_W;
  P.rect(0, 2, x1, 106, ID.sofa); P.rect(0, 2, x1, 19, ID.sofaBack); P.rect(0, 100, SX - ARM_W, 8, ID.sofaFront);
  for (const x of [38, 76]) P.rect(x, 21, 1, 79, ID.seam);
  P.capsule(SX, 4, SX, 106, ARM_W, ARM_W, ID.sofaArm);
  P.rect(SX - ARM_W + 3, 8, 3, 94, ID.armHi, { over: [ID.sofaArm] }); P.rect(SX + ARM_W - 4, 8, 3, 94, ID.armShade, { over: [ID.sofaArm] });
  P.line(SX - ARM_W + 1, 100, SX + ARM_W - 1, 100, ID.seam, { over: [ID.sofaArm, ID.armHi, ID.armShade] });
}
// The bed, from above: the boards beyond its sides, the sheet, a crease or two, the headboard at the left and the pillow under their head.
const DUVET_X = X0 + 42;
function bed(P, a) {
  P.rect(0, 0, W, H, ID.floor); for (const y of [2, 116]) P.rect(0, y, W, 1, ID.plank);
  P.rect(0, 5, W, 110, ID.sheet); P.rect(0, 5, W, 2, ID.bedSide); P.rect(0, 113, W, 2, ID.bedSide);
  for (const [x0, y0, x1, y1] of [[52, 14, 78, 18], [60, 104, 92, 100], [100, 10, 120, 12], [128, 108, 146, 105]]) P.line(x0, y0, x1, y1, ID.crease, { over: [ID.sheet] });
  P.rect(0, 5, 4, 110, ID.headboard);
  rrect(P, 24, a, 20, 34, 7, 1, 0, ID.pillow);
  P.line(8, a - 22, 10, a + 20, ID.crease, { over: [ID.pillow] });
}
// (the duvet, turned back to their knees: their legs a long lump under it, its turned-back edge lighter, folded over)
function duvet(P, a) {
  P.rect(DUVET_X, 5, W - DUVET_X, 110, ID.duvet);
  P.capsule(DUVET_X + 4, a, W + 10, a, 19, 16, ID.duvetHi, { over: [ID.duvet] });
  P.rect(DUVET_X, 5, 7, 110, ID.duvetFold);
  for (const y of [18, 40, 80, 102]) P.line(DUVET_X + 9, y, W, y + 2, ID.duvet, { over: [ID.duvetHi] });
  for (const y of [22, 60, 98]) P.line(DUVET_X + 2, y - 3, DUVET_X + 5, y + 3, ID.crease, { over: [ID.duvetFold] });
}
// (their legs, as they drop away past the arm toward the floor: darker the further down, in the arm's shade; and on the boards, the shadow
// they and the arm cast, down and to the right of them, as the light falls)
const DROP = [ID.legR, ID.legL, ID.lowerLeg, ID.shinL, ID.skinFeet, ID.legCover, ID.legCoverL, ID.bottomsR, ID.bottomsL, ID.bunch, ID.bunchU, ID.fold, ID.under, ID.bottoms];
function dropAway(P, img, a) {
  const x0 = SX + ARM_W + 2, dark = (i, k) => { img[i] *= k; img[i + 1] *= k; img[i + 2] *= k * 1.04; };
  const floor = (x, y) => x >= 0 && y >= 0 && x < W && y < H && (P.get(x, y) === ID.floor || P.get(x, y) === ID.plank);
  for (let y = 0; y < H; y++) for (let x = SX + ARM_W - 1; x < SX + ARM_W + 4; x++) if (floor(x, y)) dark((y * W + x) * 4, 0.8);
  const shade = new Set();
  for (let y = Math.max(0, a - 30); y < Math.min(H, a + 30); y++) for (let x = x0 - 6; x < W; x++) {
    if (!DROP.includes(P.get(x, y)) && !(x < x0 && MARKABLE.includes(P.get(x, y)))) continue;
    for (let d = 2; d <= 5; d++) if (floor(x + d - 1, y + d)) shade.add((y + d) * W + x + d - 1);
  }
  for (const j of shade) dark(j * 4, 0.7);
  for (let y = Math.max(0, a - 30); y < Math.min(H, a + 30); y++) for (let x = x0; x < W; x++) {
    if (!DROP.includes(P.get(x, y))) continue;
    dark((y * W + x) * 4, 1 - 0.42 * clamp((x - x0) / 24, 0, 1));
  }
}
// Your lap: thighs from your hips (below the bottom edge: the view ends with the cushions) to your knees (toward the top), past the edge of
// the seat; the shins going down to the floor beyond, your shoes on it.
function lap(P) {
  for (const [x, dx] of [[X0 - 13, -2], [X0 + 11, 2]]) {
    P.ellipse(x + dx * 1.5, 15, 7, 10, ID.yourShoe);
    P.capsule(x + dx, 28, x, 42, 7, 8.6, ID.yourLegD);
    P.capsule(x, 130, x, 46, 11.5, 10.5, ID.yourLeg);
  }
}
// (an arm: shoulder, elbow, hand; sleeved to the elbow or the wrist)
function arm(P, sh, el, hd, skin, sleeve, L, near) {
  P.capsule(sh[0], sh[1], el[0], el[1], 5.2, 4.6, skin); P.capsule(el[0], el[1], hd[0], hd[1], 4.6, 3.8, skin); P.ellipse(hd[0], hd[1], 4.4, 3.8, skin);
  P.capsule(sh[0], sh[1], lerp(sh[0], el[0], 0.55), lerp(sh[1], el[1], 0.55), 6.2, 5.6, sleeve);
  if (L.topStyle === 'long') { P.capsule(sh[0], sh[1], el[0], el[1], 6, 5.4, sleeve); P.capsule(el[0], el[1], lerp(el[0], hd[0], 0.8), lerp(el[1], hd[1], 0.8), 5.4, 4.8, sleeve); }
  if (near) for (let k = -1; k <= 1; k++) P.capsule(hd[0], hd[1] + k * 2, hd[0] + 6, hd[1] + k * 2.6, 1.4, 1.2, skin);
}
// The head, face down on the cushion, turned away: hair, and its spread on the cushion.
function head(P, L, a) {
  const hx = X0 - 97, hy = a, st = L.hairStyle;
  if (st === 'long') { P.ellipse(hx - 9, hy, 17, 27, ID.hairSpread); P.capsule(hx - 1, hy - 10, hx - 15, hy - 25, 8.5, 6, ID.hairSpread); P.capsule(hx - 1, hy + 10, hx - 15, hy + 25, 8.5, 6, ID.hairSpread); }
  if (st === 'bob') P.ellipse(hx - 4, hy, 19, 22, ID.hairSpread);
  P.ellipse(hx, hy, 18, 18.5, ID.head);
  P.ellipse(hx - 1, hy, 18.6, 19, ID.hair);
  P.ellipse(hx - 6, hy - 6, 7.5, 4.5, ID.hairHi, { over: [ID.hair] });
  if (st === 'short') P.ellipse(hx + 15, hy + 1, 5, 8.5, ID.head);
  if (st === 'ponytail') { P.capsule(hx + 16, hy - 1, hx + 41, hy - 4, 3.8, 3, ID.hair); P.ellipse(hx + 16, hy, 3, 3, ID.hairSpread); }
}
// The rounding of the seat: a light high on each cheek; the upper cheek in shade where it turns down into the line between, the lower one
// catching the light there; the line itself; and under each cheek the curve where it meets the thigh, with the thigh in its shadow.
const SX = X0 - 3;                              // (the middle of the cheeks along the body; each ends in its curve at about SX + 17)
// (where things are along their legs, as they lie: across your knee, the backs of the knees just past your lap; over the arm, nearer, as
// their legs drop away from the arm to the floor: where trousers lowered bunch, where underwear lowered sits, where shorts end, and where
// the backs of the thighs are struck, from SX)
const GEO = { otk: { knee: X0 + 50, bunch: X0 + 43, under: X0 + 34, shorts: X0 + 41, thighs: 31 },
  arm: { knee: X0 + 36, bunch: X0 + 33, under: X0 + 26, shorts: X0 + 31, thighs: 23 },
  // (on the bed, poorly: lying straight, the underwear lowered just past the seat, clear of the duvet)
  bed: { knee: X0 + 50, bunch: X0 + 43, under: X0 + 30, shorts: X0 + 41, thighs: 31 } };
const BELT = X0 - 26;                           // (where a waistband sits: just above the seat)
function seat(P, a, B) {
  const skin = [ID.skin, ID.hi, ID.shadeLine, ID.legR, ID.legL];
  for (const side of [-1, 1]) P.ellipse(SX - 5, a + side * 10 - 4, B.hi[0], B.hi[1], ID.hi, { over: [ID.skin] });
  const end = SX + B.crx * Math.sqrt(1 - (10 / B.cry) ** 2);          // (where the cheeks part at the line between)
  for (let x = SX - 12; x < end; x++) { P.px(x, a - 1, ID.shadeLine, { over: skin }); if (x > SX - 5) P.px(x, a - 2, ID.shadeLine, { over: skin }); if (x > SX - 8) P.px(x, a + 1, ID.hi, { over: [ID.skin] }); }
  P.line(SX - 15, a, Math.round(end) + 2, a, ID.cleft, { over: skin });
  for (const side of [-1, 1]) {
    // (the curve: along the bottom of the cheek from the line between, fading out before the outer edge, where the outline takes over)
    let last = null;
    for (let dy = -9; dy <= B.cry * 0.82; dy += 0.5) {
      const y = Math.round(a + side * 10 + side * dy), x = Math.round(SX + B.crx * Math.sqrt(Math.max(0, 1 - (dy / B.cry) ** 2)) - 0.5);
      if (last && last[0] === x && last[1] === y) continue; last = [x, y];
      P.px(x, y, ID.cleft, { over: skin });
      for (const dx of [1, 2]) P.px(x + dx, y, ID.shadeLine, { over: [ID.skin, ID.hi, ID.legR, ID.legL] });
    }
  }
}
// Marks: the upper cheek is their right, the lower their left. Each area (each cheek, the sit spots where they meet the thighs, the backs of
// the thighs) is a soft patch, centred where the smacks land there and as red as that area's been made; a cheek's is broad and flat-topped,
// filling the cheek from the line between to its outer edge and from the waist to the curve. The patches overlap and fade into one another,
// so there's no edge between areas. The red comes up slowly toward its deepest (never all the way), mottled, so even a
// well-marked seat is never one flat block.
// (each: along from SX, out from the middle, its size along and across, and how flat-topped: 1 a soft bell, 2 flat, falling off at its edge)
const ZONES = { cheek: [-3, 12, 17, 14, 2], sitspot: [13, 10, 9, 8.5, 1], thighs: [31, 10, 13, 8, 1] };
const ZONES_ARM = Object.assign({}, ZONES, { thighs: [GEO.arm.thighs, 10, 9, 7.5, 1] });
const MARKABLE = [ID.skin, ID.hi, ID.shadeLine, ID.legR, ID.legL];
// (smooth value noise, 0–1: random values on a grid, eased between)
const hash = (i, j) => { const h = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return h - Math.floor(h); };
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return lerp(lerp(hash(i, j), hash(i + 1, j), su), lerp(hash(i, j + 1), hash(i + 1, j + 1), su), sv);
}
function marks(P, a, mk, G) {
  const patches = [], Z = G === GEO.arm ? ZONES_ARM : ZONES;
  for (const area in Z) for (const side of ['R', 'L']) {
    const v = mk[area + side] || 0; if (!(v > 0)) continue;
    const [dx, dy, rx, ry, p] = Z[area]; patches.push([SX + dx, a + (side === 'R' ? -dy : dy), rx, ry, p, v]);
  }
  if (!patches.length) return;
  for (let y = a - 26; y <= a + 26; y++) for (let x = X0 - 26; x < X0 + 56; x++) {
    if (!MARKABLE.includes(P.get(x, y))) continue;
    let sum = 0;
    for (const [cx, cy, rx, ry, p, v] of patches) sum += v * Math.exp(-1.2 * (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2) ** p);
    if (sum < 0.01) continue;
    // (blotches a few pixels across, and a fine grain, both fixed to the body as it moves; stronger where it's redder)
    const ry = y - a, blot = 0.72 + 0.4 * noise(x / 4.5, ry / 4.5), grain = (((x * 7 + ry * 13) % 5) + 5) % 5 / 5 - 0.4;
    // (slow at first, deepening steadily, and closing on its deepest only when they've been well marked)
    const amt = 0.88 * (1 - Math.exp(-1.6 * Math.pow(sum * blot, 1.25))) + grain * 0.06 * Math.min(1, sum * 1.5);
    if (amt > 0.015) P.tint(x, y, amt);
  }
}
// The cream: a sheen over the seat and the sit spots where it's been rubbed in, a little lighter and cooler, with glints that catch the light
// (fixed to the body, as the marks are). It doesn't touch the marks themselves: they're as red under it.
function creamOn(P, img, a, amt) {
  const k = Math.min(1, amt);
  for (let y = a - 24; y <= a + 24; y++) for (let x = SX - 18; x < SX + 26; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H || !MARKABLE.includes(P.get(x, y))) continue;
    const ry = y - a, side = ry < 0 ? -1 : 1, dx = (x - (SX + 2)) / 22, dy = (ry - side * 10) / 15, d = dx * dx + dy * dy;
    if (d > 1) continue;
    const i = (y * W + x) * 4, edge = Math.min(1, (1 - d) * 3), w = 0.09 * k * edge;
    img[i] += (246 - img[i]) * w; img[i + 1] += (240 - img[i + 1]) * w; img[i + 2] += (238 - img[i + 2]) * w * 1.1;
    // (the gloss: where the light already falls, high on each cheek, a soft wet shine broken into short streaks; elsewhere, the odd glint)
    const hx = (x - (SX - 5)) / 11, hy = (ry - (side * 10 - 4)) / 5.5, hd = hx * hx + hy * hy, g = hash(Math.floor(x / 2) * 0.71, ry * 1.37 + 5);
    const shine = hd < 1 ? (g > 0.55 ? 0.45 * (1 - hd) : 0) : g > 0.985 ? 0.4 : 0;
    if (shine > 0 && edge > 0.4) { const v = shine * k; img[i] += (255 - img[i]) * v; img[i + 1] += (252 - img[i + 1]) * v; img[i + 2] += (250 - img[i + 2]) * v; }
  }
}
// Where your hand is, and how high: hovering over their seat; lifted (higher is bigger, and further from its shadow); waiting raised; coming
// down; landing; going back. The shadow stays on the spot it's over.
// The belt lands across both cheeks at once: its strap's middle on the line between.
function handAt(a, s, G) {
  const area = s.area || 'cheek', side = (s.swing && s.swing.side) || 'R';
  const tx = SX + (area === 'cheek' ? -4 : area === 'sitspot' ? 13 : (G || GEO.otk).thighs), ty = s.implement === 'belt' ? a : a + (side === 'R' ? -10 : 10);
  const target = [tx, ty], rest = [SX + 4, a - 4], sw = s.swing, T = TIMES;
  let at = rest, h = 0.35 + Math.sin((s.t || 0) * 2.2) * 0.04, contact = false;
  if (s.soothe && !sw) { at = [SX + Math.sin((s.t || 0) * 3) * 6, a + Math.cos((s.t || 0) * 3) * 7]; h = 0; }
  if (sw) {
    const k = p => clamp(sw.t / T[p], 0, 1);
    switch (sw.phase) {
      case 'lift': at = [lerp(rest[0], target[0], ease(k('lift'))), lerp(rest[1], target[1], ease(k('lift')))]; h = lerp(0.35, 1, ease(k('lift'))); break;
      case 'rise': at = target; h = ease(k('lift')); break;
      case 'hold': at = target; h = 1; break;
      case 'strike': at = target; h = 1 - k('strike') * k('strike'); break;
      case 'contact': at = target; h = 0; contact = true; break;
      case 'back': at = [lerp(target[0], rest[0], ease(k('back'))), lerp(target[1], rest[1], ease(k('back')))]; h = lerp(0, 0.35, ease(k('back'))); break;
    }
  }
  return { at, h, target, contact, flat: h < 0.05 || !!s.soothe };
}
function shadow(img, hand) {
  const [cx, cy] = hand.at, h = hand.h, rx = 10 - 2 * h, ry = 8 - 1.5 * h, dark = 0.42 - 0.22 * h;
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue;
    const d = ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2; if (d > 1) continue;
    if (d > 0.7 && (x + y) % 2) continue;
    const k = (y * W + x) * 4; img[k] *= 1 - dark; img[k + 1] *= 1 - dark; img[k + 2] *= 1 - dark * 0.8;
  }
}
// Your right hand from above, the back of it: fingers together toward the top left, the thumb on the left; your arm from the bottom right. With
// the hairbrush: a fist round the handle, the brush's bristles toward us (it's the flat back that lands). The wooden spoon: a fist round its
// long handle, the bowl beyond, its hollow toward us (it's the back that lands). The paddle: a fist round its short handle, the broad blade
// beyond, two holes through it. The belt: doubled over, both ends in your fist, the buckle by it, the loop beyond.
function yourHand(P, hand, imp, left) {
  const h = hand.h, sc = 1 + 0.55 * h, brush = imp === 'hairbrush', spoon = imp === 'spoon', paddle = imp === 'paddle', belt = imp === 'belt', held = brush || spoon || paddle || belt;
  // (the right hand's fingers toward the top left, its arm from the bottom right, the thumb on its left; the left hand the mirror of it)
  const ux = left ? 0.36 : -0.42, uy = left ? -0.93 : -0.91, vx = -uy, vy = ux, th = left ? 1 : -1;
  // (raised: up and to the left of its shadow, as the light falls)
  const off = 13 * h, reach = brush ? 21 : spoon ? 22 : paddle ? 23 : belt ? 19 : 3;
  const ax = hand.at[0] - off * 0.75 - ux * reach * sc, ay = hand.at[1] - off - uy * reach * sc;
  const p = (u, v) => [ax + ux * u * sc + vx * v * sc, ay + uy * u * sc + vy * v * sc];
  const [w0x, w0y] = p(-8, 0), [s0x, s0y] = p(-70, th * -8), [c0x, c0y] = p(-12, 0);
  P.capsule(s0x, s0y, c0x, c0y, 7 * sc, 6.2 * sc, HID.sleeve); P.capsule(...p(-13, 0), c0x, c0y, 6.6 * sc, 6.4 * sc, HID.cuff);
  P.capsule(w0x, w0y, ...p(-2, 0), 4.6 * sc, 5.4 * sc, HID.skin);
  if (held) {
    rot(P, ...p(0, 0), 6.4 * sc, 5.8 * sc, ux, uy, HID.fist);
    for (let k = 0; k < 4; k++) { const [x0, y0] = p(3.2, th * -(k - 1.5) * 2.6); P.ellipse(x0, y0, 1.7 * sc, 1.5 * sc, HID.fist); }
  }
  if (paddle) {
    P.capsule(...p(4, 0), ...p(12, 0), 2.6 * sc, 2.6 * sc, HID.paddle);
    rrect(P, ...p(23.5, 0), 11.5 * sc, 7 * sc, 2.6 * sc, ux, uy, HID.paddle);
    rrect(P, ...p(23.5, th * -3.6), 10 * sc, 1.6 * sc, 1, ux, uy, HID.paddleHi);
    for (const u of [20, 27]) { const [hx, hy] = p(u, th * 1.2); P.ellipse(hx, hy, 0.9 * sc, 0.9 * sc, HID.bristle); }
    return;
  }
  if (belt) {
    for (const side of [-1, 1]) P.capsule(...p(4, side * 2.4), ...p(31, side * 2.4), 1.7 * sc, 1.7 * sc, HID.leather);
    rot(P, ...p(31.5, 0), 2.4 * sc, 4.1 * sc, ux, uy, HID.leather);
    P.capsule(...p(7, th * -3.2), ...p(30, th * -3.2), 0.5 * sc, 0.5 * sc, HID.leatherHi);
    rrect(P, ...p(8, th * 2.4), 1.6 * sc, 2.6 * sc, 0.6, ux, uy, HID.buckle);
    return;
  }
  if (spoon) {
    P.capsule(...p(3, 0), ...p(19, 0), 1.5 * sc, 1.3 * sc, HID.spoon);
    rot(P, ...p(24, 0), 5.6 * sc, 4.2 * sc, ux, uy, HID.spoon);
    rot(P, ...p(24.4, th * -0.4), 3.8 * sc, 2.7 * sc, ux, uy, HID.spoonIn);
    return;
  }
  if (brush) {
    P.capsule(...p(4, 0), ...p(14, 0), 2.3 * sc, 2.3 * sc, HID.wood);
    rot(P, ...p(21, 0), 9 * sc, 7.2 * sc, ux, uy, HID.wood);
    rot(P, ...p(20, th * -1), 7 * sc, 5.4 * sc, ux, uy, HID.woodHi);
    for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) if (Math.abs(i) + Math.abs(j) < 3) { const [bx, by] = p(21 + i * 2.8, j * 2.8); P.px(bx, by, HID.bristle); }
    return;
  }
  // (the back of the hand, the fingers together, each outlined against the one beside it, the thumb along the side)
  rot(P, ...p(0, 0), 6.6 * sc, 6.2 * sc, ux, uy, HID.skin);
  const len = hand.flat ? 11.5 : 10, F = [HID.f1, HID.f2, HID.f3, HID.f4];
  for (let k = 0; k < 4; k++) {
    const v = th * -(k - 1.5) * 3, L = len - [1.6, 0, 0.4, 2.8][k];
    P.capsule(...p(3.5, v), ...p(3.5 + L, v * 1.06), 1.75 * sc, 1.5 * sc, F[k]);
  }
  P.capsule(...p(-3, th * 5.6), ...p(4, th * 8.6), 2 * sc, 1.7 * sc, HID.thumb);
}

// ── In the browser ──
function create(cv, o) {
  const g = cv.getContext('2d'); cv.width = W; cv.height = H; g.imageSmoothingEnabled = false;
  const off = Pix.canvas(W, H), opts = Object.assign({}, o);
  let flash = 0, lastHits = 0;
  // (o.hideMarks: the skin as it is, without them; o.still: no wriggle or jolt, and no burst where a smack lands)
  function draw(s) {
    const F = frame(opts.look, opts.body, opts.hideMarks || opts.still ? Object.assign({}, s, opts.hideMarks ? { marks: {} } : null, opts.still ? { squirm: 0, swing: s.swing && Object.assign({}, s.swing, { still: true }) } : null) : s);
    Pix.toCanvas(F.data, F.w, F.h, off); g.clearRect(0, 0, W, H); g.drawImage(off, 0, 0);
    if (s.hits !== lastHits) { flash = 0.1; lastHits = s.hits; }
    if (flash > 0 && F.contact && !opts.still) {
      const [x, y] = F.contact; g.fillStyle = '#fffbe8';
      for (const [dx, dy, w, h] of [[-12, -1, 5, 2], [8, -1, 5, 2], [-1, -12, 2, 5], [-1, 8, 2, 5], [-9, -9, 2, 2], [8, -9, 2, 2], [-9, 8, 2, 2], [8, 8, 2, 2]]) g.fillRect(x + dx, y + dy, w, h);
      flash -= 1 / 60;
    }
  }
  return { draw, set: x => Object.assign(opts, x), W, H };
}

// ── Held steady ──
// (a screen centred on the phone, the scene or a game: the box that grows and shrinks as a line or a row of buttons comes and goes holds the
// tallest it's been, so what's above it doesn't shift up and down. When there isn't room for it all, it scrolls (or shrinks) as it is; a
// change of screen size lets go and starts again. → stop())
function steady(box) {
  let tall = 0;
  const fit = () => { const h = box.scrollHeight; if (h > box.clientHeight + 1 || h <= tall) return; tall = h; box.style.minHeight = h + 'px'; };
  const again = () => { tall = 0; box.style.minHeight = ''; fit(); };
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
  if (ro) ro.observe(box);
  if (typeof addEventListener !== 'undefined') addEventListener('resize', again);
  return () => { if (ro) ro.disconnect(); if (typeof removeEventListener !== 'undefined') removeEventListener('resize', again); };
}

const api = { frame, create, steady, youSkin, W, H, A, A_ARM, A_BED, TIMES };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.SceneView = api;
})(typeof window !== 'undefined' ? window : globalThis);
