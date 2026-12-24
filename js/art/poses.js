// Heedwell — what people do besides walk: the discipline scenes (across a lap, over a table, hands on a chair, hands on head), corner time,
// writing lines, being held, rubbing the sting out. Each is a little tableau of one or two rigged figures (js/art/figure.js: a pelvis, a
// lean, and where the hands and feet go), posed from a state (how far the arm is raised, how hard they're kicking, their face, how red),
// so the village can play it as an animation at its own scale and the close view can draw the same moment in grown-up proportions.
//
//   Poses.scene(kind, { giver, who, st, s, build ('world' | 'close'), prop, backdrop, room, gkey, wkey }) → { canvas, W, H, ax, ay }
//     (W, H: the cell, base pixels; ax, ay: its anchor, on the floor under the giver's seat or the receiver's feet)
//   kinds: lap, case (over the table), chair (hands on the chair), head (hands on head), corner, lines, held, rub
//   st: { arm (0 at the seat – 1 raised), kick (a phase), squirm (0–1), face, giverFace, red (0–1), clothes { up, down, bare }, hold (an
//     implement), lift (their head coming up, 0–1), t (seconds, for fidgets and breathing), hands ('head' | 'side' | 'seat'), write (the pen), fidget }
//   Poses.top(kind, …): the same moment from above (the close view's other camera)
(function (root) {
'use strict';
const F = root.Figure, P = root.Pix;
const lerp = (a, b, t) => a + (b - a) * t, L2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dir = a => [Math.cos(a), Math.sin(a)], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
const SIZE = { scene: { lap: [46, 39], case: [54, 39], chair: [50, 39], head: [44, 39], corner: [16, 35], lines: [16, 34], held: [30, 36], rub: [16, 34] },
  world: { lap: [46, 37], case: [52, 37], chair: [48, 37], head: [40, 37], corner: [16, 34], lines: [16, 33], held: [30, 34], rub: [16, 33] },
  close: { lap: [84, 58], case: [100, 60], chair: [92, 60], head: [70, 62], corner: [34, 60], lines: [34, 56], held: [56, 60], rub: [34, 58] } };
const held_ = (st) => st.hold && st.hold !== 'hand' ? st.hold : null;

// ── Across the lap: the giver sits facing out; they lie across, head to the giver's left (the viewer's right), seat over the giver's right knee ──
function lap(st, gl, wl, b, W, H) {
  const G = F.measures(gl, b), R = F.measures(wl, b), a = clamp(st.arm == null ? 0.3 : st.arm, 0, 1), sq = st.squirm || 0, lift = st.lift || 0;
  const floor = H - 1.6, cx = W * 0.5, seatY = floor - G.shin - 1.1 * G.r;
  const gP = [cx, seatY - 0.4], lapTop = seatY - 1.5 * G.r;
  const rP = [cx - G.hip * 1.9, lapTop - 1.15 * R.w], tA = 0.16, rNeck = add(rP, dir(tA), R.torso);
  const K = G.r, imp = held_(st);
  const sh0 = [cx + G.sh, gP[1] - G.torso * 0.88];     // (the giver's right shoulder: the viewer's left, in the mirror of rig's perp)
  // rig's perp for an upright torso points left, so shoulder 0 is the viewer's left
  const shL = [cx - G.sh, gP[1] - G.torso * 0.88];
  const seatTop = [rP[0] - 0.6 * R.w, rP[1] - 3.9 * R.w - (imp ? 4.2 * K : 0.3)];
  const raised = [shL[0] - 1.6 * K, shL[1] - (G.upper + G.fore) * 0.86];
  const giver = F.rig(gl, b, {
    view: 'front', pelvis: gP, face: st.giverFace || 'calm', W,
    knees: [[cx - G.hip * 1.15, seatY + G.thigh * 0.22], [cx + G.hip * 1.15, seatY + G.thigh * 0.22]], feet: [[cx - G.hip * 1.25, floor], [cx + G.hip * 1.25, floor]],
    hands: [L2(seatTop, raised, a), add(add(rP, dir(tA), R.torso * 0.5), [0, -1.5 * R.w])], handHint: [[-1, 0.2 - a], [1, 0.9]],
    armZ: [40, 40], hold: [imp, null], holdAng: [lerp(0.95, -2.35, a), 0],
  });
  void sh0;
  // them: the feet on the floor, or kicking up; the hands hanging to the floor
  const reach = R.thigh + R.shin;
  const feet = [0, 1].map(i => {
    const k = Math.max(0, Math.sin((st.kick || 0) + i * Math.PI)) * sq;
    return [rP[0] - reach * 0.78 + k * reach * 0.25 - i * 0.6, floor - k * reach * 0.55 - (i ? 0 : 0.3)];
  });
  const who = F.rig(wl, b, {
    view: 'side', facing: -1, pelvis: rP, torso: tA, tilt: 0.78 - 0.55 * lift, face: st.face || 'calm', W,
    hands: [[rNeck[0] + 1.4 + Math.sin((st.t || 0) * 6) * sq * 0.8, floor - 0.2], st.cover ? [rP[0] + 0.6 * R.w, rP[1] - 1.6 * R.w] : [rNeck[0] + 0.4, floor]], handHint: [[1, 0.2], st.cover ? [0, -1] : [1, 0.2]],
    feet, kneeHint: [[-0.3, 1], [-0.3, 1]], clothes: st.clothes, red: st.red, hairFall: [0.2, 1], braidFront: false, drape: { k: 4.5 }, seatK: 1.45,
  });
  who.toe = who.ft.map(f => [f[0] - 1.3 * R.r, f[1] + 0.2]);
  const props = { kind: 'chair', x0: cx - G.sh - 1.2, x1: cx + G.sh + 1.2, seatY, floor, backTop: gP[1] - G.torso * 0.7, front: lapTop };
  return { ax: cx, ay: floor, parts: [{ look: gl, pose: giver, zb: 0 }, { look: wl, pose: who, zb: 20 }], props };
}

// ── Standing, bent over the table (case) or with hands on a chair (chair); the giver stands behind them, to the left ──
function bent(st, gl, wl, b, W, H, kind) {
  const G = F.measures(gl, b), R = F.measures(wl, b), a = clamp(st.arm == null ? 0.3 : st.arm, 0, 1), sq = st.squirm || 0, lift = st.lift || 0;
  const table = kind === 'case', floor = H - 1.6, x0 = W * (table ? 0.36 : 0.4), imp = held_(st), K = G.r;
  const shift = Math.sin(st.kick || 0) * sq;
  const rP = [x0 + 0.4, floor - (R.thigh + R.shin) * 0.95], tA = table ? 0.05 : -0.6, rNeck = add(rP, dir(tA), R.torso);
  const tableY = rP[1] + 1.45 * R.w, chairY = floor - R.shin * 1.05 - 0.6;
  const who = F.rig(wl, b, {
    view: 'side', facing: -1, pelvis: rP, torso: tA, tilt: (table ? 0.35 : 0.55) - 0.6 * lift, face: st.face || 'calm', W,
    hands: table ? [[rNeck[0] + R.upper + R.fore * 0.55, tableY + 0.2], [rNeck[0] + R.upper + R.fore * 0.45, tableY + 0.5]] : [[rNeck[0] + R.upper * 0.55, chairY], [rNeck[0] + R.upper * 0.45, chairY + 0.3]],
    handHint: [[0, 1], [0, 1]],
    feet: [[x0 + 1.0 + shift * 1.2, floor - Math.max(0, shift) * 1.6], [x0 - 0.6 - shift * 1.2, floor + Math.min(0, shift) * 1.6]], kneeHint: [[1, 0], [1, 0]],
    clothes: st.clothes, red: st.red, hairFall: [0.15, 1], braidFront: false, seatK: 1.4,
  });
  const gx = rP[0] - (G.upper + G.fore) * 0.92 - 2.2 * G.w, gP = [gx, floor - (G.thigh + G.shin) * 0.98];
  const gNeck = [gx, gP[1] - G.torso];
  const contact = [rP[0] - 1.2 * R.w, rP[1] - 1.9 * R.w - (imp ? 4.2 * K : 0.5)], raised = [gx - 0.8 * K, gNeck[1] - (G.upper + G.fore) * 0.75];
  const giver = F.rig(gl, b, {
    view: 'side', facing: -1, pelvis: gP, face: st.giverFace || 'calm', W,
    feet: [[gx + 1.0 * K, floor], [gx - 1.0 * K, floor]], kneeHint: [[1, 0], [1, 0]],
    hands: [add(add(rP, dir(tA), R.torso * 0.3), [0, -1.6 * R.w]), L2(contact, raised, a)], handHint: [[0, 1], [-1, 0.6 - a]],
    armZ: [40, 40], hold: [null, imp], holdAng: [0, lerp(0.6, -2.4, a)],
  });
  const props = table ? { kind: 'table', x0: rP[0] + 1.2 * R.w, x1: W - 1, top: tableY + 0.5 * R.r, floor } : { kind: 'chair2', x0: rNeck[0] - 0.5, x1: rNeck[0] + R.upper + 3 * R.r, seatY: chairY + 1.4 * R.r, floor };
  return { ax: x0, ay: floor, parts: [{ look: gl, pose: giver, zb: 0 }, { look: wl, pose: who, zb: 20 }], props };
}

// ── Standing, hands on head; the giver to the left ──
function handsOnHead(st, gl, wl, b, W, H) {
  const G = F.measures(gl, b), R = F.measures(wl, b), a = clamp(st.arm == null ? 0.3 : st.arm, 0, 1), sq = st.squirm || 0, imp = held_(st), K = G.r;
  const floor = H - 1.6, x0 = W * 0.6, bounce = Math.sin(st.kick || 0) * sq;
  const rP = [x0, floor - (R.thigh + R.shin) * 0.98 + Math.abs(bounce) * 0.3];
  const rNeck = [x0, rP[1] - R.torso], rHead = [x0, rNeck[1] - R.headOff];
  const who = F.rig(wl, b, {
    view: 'side', facing: -1, pelvis: rP, face: st.face || 'calm', W, tilt: -0.05 * (st.lift || 0),
    hands: [[rHead[0] + 0.6, rHead[1] - 5.6 * R.hs], [rHead[0] - 0.4, rHead[1] - 5.8 * R.hs]], handHint: [[1, -0.2], [-1, -0.2]],
    feet: [[x0 + 0.9 + bounce, floor - Math.max(0, bounce) * 1.6], [x0 - 0.9 - bounce, floor + Math.min(0, bounce) * 1.6]], kneeHint: [[1, 0], [1, 0]],
    clothes: st.clothes, red: st.red,
  });
  const gx = x0 - (G.upper + G.fore) * 0.95 - 2.2 * G.w, gP = [gx, floor - (G.thigh + G.shin) * 0.98], gNeck = [gx, gP[1] - G.torso];
  const contact = [x0 - 2.4 * R.w, rP[1] + 0.4 - (imp ? 3.6 * K : 0)], raised = [gx - 1.0 * K, gNeck[1] - (G.upper + G.fore) * 0.7];
  const giver = F.rig(gl, b, {
    view: 'side', facing: -1, pelvis: gP, face: st.giverFace || 'calm', W,
    feet: [[gx + 1.0 * K, floor], [gx - 1.0 * K, floor]], kneeHint: [[1, 0], [1, 0]],
    hands: [[gx + 1.2, gP[1] + 1.0], L2(contact, raised, a)], handHint: [[1, 1], [-1, 0.6 - a]], armZ: [1.2, 40], hold: [null, imp], holdAng: [0, lerp(0.4, -2.4, a)],
  });
  return { ax: x0, ay: floor, parts: [{ look: gl, pose: giver, zb: 0 }, { look: wl, pose: who, zb: 20 }] };
}

// ── Corner time: nose to the wall (their back to us), hands on head, by their sides, or on their seat; a fidget now and then ──
function corner(st, gl, wl, b, W, H) {
  const R = F.measures(wl, b), floor = H - 1.6, t = st.t || 0, cx = W / 2 + (st.fidget ? Math.sin(t * 9) * 0.5 * R.r : 0);
  const rP = [cx, floor - (R.thigh + R.shin) * 0.98], rNeck = [cx, rP[1] - R.torso], rHead = [cx, rNeck[1] - R.headOff];
  const hands = st.hands === 'head' ? [[rHead[0] - 2.2 * R.hs, rHead[1] - 4.6 * R.hs], [rHead[0] + 2.2 * R.hs, rHead[1] - 4.6 * R.hs]]
    : st.hands === 'seat' ? [[cx - 1.4 * R.w, rP[1] + 0.8], [cx + 1.4 * R.w, rP[1] + 0.8]] : null;
  const shuffle = st.fidget ? Math.sin(t * 9) : 0;
  const p = F.rig(wl, b, {
    view: 'back', pelvis: rP, W, hands, handHint: [[-1, st.hands === 'head' ? -0.3 : 0.4], [1, st.hands === 'head' ? -0.3 : 0.4]],
    feet: [[cx - R.hip * 1.1, floor - (shuffle > 0.5 ? 0.9 : 0)], [cx + R.hip * 1.1, floor - (shuffle < -0.5 ? 0.9 : 0)]], kneeHint: [[0, -1], [0, -1]],
    clothes: st.clothes, red: st.red,
  });
  return { ax: W / 2, ay: floor, parts: [{ look: wl, pose: p, zb: 0 }] };
}
// ── Lines: sat at a table, their back to us, the pen moving ──
function lines(st, gl, wl, b, W, H) {
  const R = F.measures(wl, b), floor = H - 1.6, cx = W / 2, w = Math.sin(st.write || 0);
  const seatY = floor - R.shin - 0.8 * R.r, rP = [cx, seatY - 0.4], rNeck = [cx, rP[1] - R.torso];
  const p = F.rig(wl, b, {
    view: 'back', pelvis: rP, torso: -Math.PI / 2 - 0.08, tilt: 0.12, W,
    hands: [[cx - 2.2 * R.w, rNeck[1] + R.torso * 0.36], [cx + 2.0 * R.w + w * 0.8 * R.r, rNeck[1] + R.torso * 0.32 - Math.abs(w) * 0.4]], handHint: [[-1, 0.3], [1, 0.3]],
    knees: [[cx - R.hip, seatY + R.thigh * 0.12], [cx + R.hip, seatY + R.thigh * 0.12]], feet: [[cx - R.hip * 1.1, floor], [cx + R.hip * 1.1, floor]],
  });
  return { ax: cx, ay: floor, parts: [{ look: wl, pose: p, zb: 0 }] };
}
// ── Held: the two of them, side on and close, the giver's arms round them, their head on the giver's shoulder ──
function held(st, gl, wl, b, W, H) {
  const G = F.measures(gl, b), R = F.measures(wl, b), floor = H - 1.6, br = Math.sin((st.t || 0) * 2) * 0.25;
  const gx = W * 0.4, rx = gx + 3.2 * G.w + 2.6 * R.w;
  const gP = [gx, floor - (G.thigh + G.shin) * 0.98], gNeck = [gx, gP[1] - G.torso];
  // (the receiver faces left: posed facing right at the mirrored place, then flipped)
  const mx = W - rx, rP = [mx, floor - (R.thigh + R.shin) * 0.98 + br];
  const who = F.rig(wl, b, {
    view: 'side', facing: -1, flip: true, pelvis: rP, torso: -Math.PI / 2 + 0.12, tilt: 0.3, face: st.face || 'sleep', W,
    hands: [[mx + 3.2 * R.w, rP[1] - R.torso * 0.62], [mx + 3.0 * R.w, rP[1] - R.torso * 0.5]], handHint: [[0, 1], [0, 1]],
    feet: [[mx + 0.8, floor], [mx - 0.8, floor]], kneeHint: [[1, 0], [1, 0]], clothes: st.clothes,
  });
  const giver = F.rig(gl, b, {
    view: 'side', facing: -1, pelvis: gP, face: 'calm', W, tilt: 0.12,
    hands: [[rx + 1.2 * R.w, gNeck[1] + G.torso * 0.25], [rx + 1.6 * R.w, gNeck[1] + G.torso * 0.45]], handHint: [[0, 1], [0, 1]],
    feet: [[gx + 0.9, floor], [gx - 0.9, floor]], kneeHint: [[1, 0], [1, 0]], armZ: [1.2, 40],
  });
  return { ax: (gx + rx) / 2, ay: floor, parts: [{ look: wl, pose: who, zb: 0 }, { look: gl, pose: giver, zb: 20 }] };
}
// ── Rubbing the sting out, after; facing out ──
function rub(st, gl, wl, b, W, H) {
  const R = F.measures(wl, b), floor = H - 1.6, cx = W / 2, k = Math.sin((st.t || 0) * 6) * 0.5 * R.r;
  const rP = [cx, floor - (R.thigh + R.shin) * 0.98];
  const p = F.rig(wl, b, {
    view: 'front', pelvis: rP, W, face: st.face || 'sulk', clothes: st.clothes, red: st.red,
    hands: [[cx - 1.6 * R.w + k, rP[1] + 1.2], [cx + 1.6 * R.w - k, rP[1] + 1.2]], handHint: [[-1, 0.2], [1, 0.2]], armZ: [2.0, 2.0],
    feet: [[cx - R.hip * 1.1, floor], [cx + R.hip * 1.1, floor]], kneeHint: [[0, -1], [0, -1]],
  });
  return { ax: cx, ay: floor, parts: [{ look: wl, pose: p, zb: 0 }] };
}

const KINDS = { lap, case: (s, g, w, b, W, H) => bent(s, g, w, b, W, H, 'case'), chair: (s, g, w, b, W, H) => bent(s, g, w, b, W, H, 'chair'), head: handsOnHead, corner, lines, held, rub };

// ── The furniture under them, for the close view, drawn at the figures' scale ──
function drawProps(B, pr, s, variant) {
  if (!pr) return;
  const M = F.materials({ top: '#8a5a36', bottom: '#5e3a22', skin: '#a87a50', hair: '#3a2418' });
  const put = (x0, y0, x1, y1, m, t, z) => { for (let y = Math.floor(y0 * s); y < Math.ceil(y1 * s); y++) for (let x = Math.floor(x0 * s); x < Math.ceil(x1 * s); x++) B.put(x, y, M, m, typeof t === 'function' ? t(x / s, y / s) : t, z, 900 + Math.round(z)); };
  const grain = base => (x, y) => (Math.floor(y * 1.6 + Math.sin(x * 0.7) * 0.8) % 5 === 0 ? base - 1 : base);
  if (pr.kind === 'chair') {        // a sturdy chair: back behind the giver, the seat's front edge, legs
    if (variant !== 'stool') { put(pr.x0 + 1, pr.backTop, pr.x1 - 1, pr.seatY, 'top', grain(2), -5); put(pr.x0 + 0.5, pr.backTop - 1.2, pr.x1 - 0.5, pr.backTop + 0.4, 'top', 3, -4.9); }
    put(pr.x0, pr.seatY - 0.2, pr.x1, pr.seatY + 2.0, 'top', (x, y) => y < pr.seatY + 0.6 ? 3 : 2, 15);
    for (const x of [pr.x0 + 0.4, pr.x1 - 2.0]) put(x, pr.seatY + 2.0, x + 1.6, pr.floor + 0.6, 'bottom', 1, 15);
  } else if (pr.kind === 'table') {   // a table, its top under their middle
    put(pr.x0, pr.top - 0.6, pr.x1, pr.top + 1.6, 'top', (x, y) => y < pr.top ? 3 : 2, 18);
    put(pr.x0, pr.top + 1.6, pr.x1, pr.top + 3.2, 'bottom', 1, 18);
    for (const x of [pr.x0 + 1, pr.x1 - 3]) put(x, pr.top + 3.2, x + 2, pr.floor + 0.6, 'bottom', 1, 18);
  } else if (pr.kind === 'chair2') {  // a chair, its seat under their hands, its back beyond
    put(pr.x1 - 2.2, pr.seatY - 13, pr.x1, pr.seatY, 'top', grain(2), 18);
    put(pr.x0, pr.seatY - 0.4, pr.x1, pr.seatY + 1.8, 'top', (x, y) => y < pr.seatY + 0.4 ? 3 : 2, 19.9);
    for (const x of [pr.x0 + 0.4, pr.x1 - 2]) put(x, pr.seatY + 1.8, x + 1.6, pr.floor + 0.6, 'bottom', 1, 18);
  }
}
// The room behind, for the close view: a wall with a wainscot and the floor, in the room's own colours; or the village outside.
function backdrop(p, W, H, s, room) {
  const wall = P.hex(room && room.wall === 'stone' ? '#8e8c92' : room && room.wall === 'paper' ? '#a47468' : '#dcd2b8');
  const wood = P.hex('#8c5c3c'), floor = P.hex(room && room.outdoor ? '#6a9a48' : '#a8764c');
  const fy = Math.round((H - 6) * s), wy = Math.round(H * 0.52 * s);
  for (let y = 0; y < Math.ceil(H * s); y++) for (let x = 0; x < Math.ceil(W * s); x++) {
    let c;
    if (room && room.outdoor) c = y < fy - 6 * s ? P.mix(P.hex('#9cc8e8'), P.hex('#e4f0e8'), y / fy) : P.shade(floor, (P.hash2(x >> 1, y >> 1, 3) - 0.5) * 0.25);
    else if (y < wy) c = P.shade(wall, (P.noise2(x / 9, y / 9, 2) - 0.5) * 0.12 - 0.1 + (y < 3 * s ? -0.35 : 0));
    else if (y < fy) c = (y - wy < s) ? P.shade(wood, 0.25) : P.shade(wood, (x % Math.round(12 * s) < s ? -0.35 : -0.05) + (y > fy - 2 * s ? -0.3 : 0));
    else { const row = Math.floor((y - fy) / (3 * s)); c = P.shade(floor, ((x + row * 7 * s) % Math.round(20 * s) < s || (y - fy) % Math.round(3 * s) === 0 ? -0.3 : 0) + (P.hash2(row, Math.floor((x + row * 7 * s) / (20 * s)), 1) - 0.5) * 0.12); }
    p.set(x, y, c);
  }
}

// ── Draw a scene ──
const CACHE = new Map(), CMAX = 320;
function scene(kind, o) {
  const s = o.s || 1, b = o.build || 'world', st = quant(o.st || {});
  const [W, H] = SIZE[b][kind];
  const key = o.gkey && [kind, s, b, o.gkey, o.wkey, JSON.stringify(st), o.prop ? 1 : 0, o.backdrop ? (o.room ? o.room.id : 1) : 0].join('|');
  if (key && CACHE.has(key)) { const v = CACHE.get(key); CACHE.delete(key); CACHE.set(key, v); return v; }
  const T = KINDS[kind](st, o.giver || o.who, o.who, b, W, H);
  const B = F.buffer(Math.ceil(W * s), Math.ceil(H * s));
  let gb = 0;
  for (const part of T.parts) { F.layer(B, part.look, part.pose, { s, zb: part.zb, gb, W }); gb += 40; }
  if (o.prop) drawProps(B, T.props, s, o.prop);
  const fig = B.resolve({ rim: s >= 2.5 ? 2 : 1 });
  // (where the people are, for a camera that frames them)
  let bx0 = fig.w, by0 = fig.h, bx1 = 0, by1 = 0;
  for (let y = 0; y < fig.h; y += 2) for (let x = 0; x < fig.w; x += 2) if (fig.alpha(x, y)) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  let canvas;
  if (o.backdrop) { const p = P.make(fig.w, fig.h); backdrop(p, W, H, s, o.room); p.draw(fig); canvas = p.canvas(); }
  else canvas = fig.canvas();
  const out = { canvas, W, H, ax: T.ax, ay: T.ay, props: T.props, bbox: [bx0, by0, bx1 + 2, by1 + 2] };
  if (key) { CACHE.set(key, out); if (CACHE.size > CMAX) CACHE.delete(CACHE.keys().next().value); }
  return out;
}
// (states rounded, so the cache can hold the moments an animation passes through)
function quant(st) {
  const q = {}, TAU = 2 * Math.PI, ph = v => Math.round((((v % TAU) + TAU) % TAU) / (Math.PI / 4)) * (Math.PI / 4);
  for (const [k, v] of Object.entries(st)) {
    if (typeof v !== 'number') { q[k] = v; continue; }
    q[k] = k === 'arm' ? Math.round(v * 8) / 8 : k === 'red' ? Math.round(v * 8) / 8 : k === 'kick' || k === 'write' ? ph(v) : k === 'squirm' || k === 'lift' ? Math.round(v * 4) / 4 : k === 't' ? Math.round(v * 6) / 6 : v;
  }
  return q;
}


// ── From above: the close view's other camera. They lie across the giver's thighs (or along the table), seen from over the giver's shoulder:
// the back of their head, their back, their seat, their legs; the giver's crown, shoulders and lap; the hand coming down, its shadow on them ──
function topScene(kind, st, gl, wl, b, W, H) {
  // From just over your shoulders, looking down: you're not in the picture but for your lap (your thighs side by side, running up the
  // picture to your knees, your shoes beyond) and your arms, coming in from the bottom edge. They lie across your lap, head to the right
  // (down beside your left knee), legs to the left, their seat over your thighs: your left hand rests on the small of their back; your
  // right comes up toward you (larger, nearer) and down onto them, its shadow on them.
  const G = F.measures(gl, b), R = F.measures(wl, b), a = clamp(st.arm == null ? 0.3 : st.arm, 0, 1), sq = st.squirm || 0, lapK = kind === 'lap';
  const cy = H * 0.5, lapX = W * 0.5;
  const rP = [lapX - 0.4 * R.w, cy], tA = 0, rNeck = add(rP, dir(tA), R.torso * 0.96);
  const kickL = i => Math.max(0, Math.sin((st.kick || 0) + i * Math.PI)) * sq;
  const shL = add(rNeck, [-0.6, -R.sh * 1.05]), shR = add(rNeck, [-0.6, R.sh * 1.05]);
  const who = F.rig(wl, b, {
    view: 'back', pelvis: rP, torso: tA, tilt: 0, W, rot: Math.PI / 2 - (st.lift || 0) * 0.12,
    // (their arms hang down to the floor either side of your knee: from up here, short, beside their head)
    elbows: [add(shL, [R.upper * 0.35, -0.5]), add(shR, [R.upper * 0.35, 0.5])], hands: [add(shL, [R.upper * 0.75, -0.9]), add(shR, [R.upper * 0.75, 0.9])],
    // (a kick, from up here, is the lower leg rising toward us: shorter, the knee where it was)
    knees: [0, 1].map(i => [rP[0] - R.thigh * 0.98, rP[1] + (i ? 1 : -1) * R.hip * 0.95]), feet: [0, 1].map(i => [rP[0] - R.thigh * 0.98 - R.shin * (1 - 0.7 * kickL(i)), rP[1] + (i ? 1 : -1) * R.hip * 0.95]),
    clothes: st.clothes, red: st.red, hairFall: [1, 0], headZ: 10, seatK: 1.3,
  });
  const seat = [rP[0] - 0.3 * R.w, rP[1]], up = [seat[0] - 2.5 * G.r, H + 2];
  const hz = [L2(seat, [seat[0] - 1, seat[1] + 6], a), a];
  return { ax: lapX, ay: H - 2, parts: [{ look: wl, pose: who, zb: 20 }], shadow: { at: seat, r: (2.0 + 4 * a) * G.r, k: 1 - a * 0.6 },
    you: (B, s) => F.parts(B, gl, (C, X) => {
      const K = G.r, kind_ = gl.kind || (gl.sex === 'm' ? 'trousers' : 'dress'), mat = kind_ === 'trousers' ? 'bottom' : 'skirt';
      if (lapK) {
        // your thighs, side by side under them, from the bottom edge up to your knees; your shins dropping away beyond, your shoes
        for (const dx of [-1, 1]) {
          const x = lapX + dx * G.w * 3.3, knee = [x, cy - G.thigh * 0.62];
          C.limb([x, H + 4], knee, t => G.w * (3.5 - 0.7 * t), G.w * 3.6, mat, 1, 2 + (dx > 0 ? 1 : 0), (fx, fy, t, ex, ey, tone) => (Math.abs(Math.sin(ex * 2.2 + t * 3)) < 0.12 && C.fine ? 1 : tone));
          C.limb(knee, [x, knee[1] - G.shin * 0.3], G.w * 1.95, G.w * 1.5, kind_ === 'trousers' ? 'bottom' : 'stocking', 0.9, 4 + (dx > 0 ? 1 : 0));
          C.blob([x, knee[1] - G.shin * 0.38], G.w * 1.4, G.w * 1.7, 'shoes', 0.8, 6 + (dx > 0 ? 1 : 0));
        }
      } else {
        // standing beside them: the edge of the table under them, and you at the bottom of the picture
        C.poly([[rP[0] + 2 * R.w, 2], [W - 1, 2], [W - 1, H - 2], [rP[0] + 2 * R.w, H - 2]], 'wood', 0.5, 9, (fx, fy) => (Math.round(fy * 1.4) % 5 === 0 ? 1 : 2));
      }
      // your left arm in from the bottom, the hand on the small of their back
      const restH = [rP[0] + R.torso * 0.42, rP[1] + 1.2], restE = [restH[0] + 3 * K, H - H * 0.18];
      C.limb([restE[0] + 3 * K, H + 6], restE, t => K * (2.5 - 0.4 * t), K * 2.5, 'top', 30, 12);
      C.limb(restE, restH, t => K * (1.95 - 0.5 * t), K * 2, 'skin', 30, 12);
      X.hand({ hold: [] }, 1, restE, restH, K * 1.6, 30.2, 12);
      // your right: up toward you and down onto them; nearer is bigger
      const big = 1 + a * 0.45, imp = held_(st), handAt = L2(imp ? add(seat, [0, 3.5 * K]) : seat, [seat[0] - 2 * K, H - 6 * K], a);
      const elb = [handAt[0] - 4 * K, Math.max(handAt[1] + 6 * K, H - H * 0.12)];
      C.limb([elb[0] - 3 * K, H + 8], elb, t => K * (2.6 - 0.4 * t) * big, K * 2.6 * big, 'top', 40, 14);
      C.limb(elb, handAt, t => K * (2.0 - 0.55 * t) * big, K * 2.1 * big, 'skin', 40, 14);
      X.hand({ hold: [imp] }, 0, elb, handAt, K * 1.55 * big, 40.2, 14);
      if (imp) X.implement(imp, handAt, -Math.PI / 2 + 0.25 - a * 0.3, 40.4, 15, K * big);
      void up; void hz;
    }, { s, W }),
  };
}
function top(kind, o) {
  const s = o.s || 1, b = o.build || 'close', st = quant(o.st || {});
  const [W, H] = SIZE[b][kind === 'lap' ? 'lap' : 'case'];
  const key = o.gkey && ['top', kind, s, b, o.gkey, o.wkey, JSON.stringify(st), o.room ? o.room.id : ''].join('|');
  if (key && CACHE.has(key)) { const v = CACHE.get(key); CACHE.delete(key); CACHE.set(key, v); return v; }
  const T = topScene(kind, st, o.giver, o.who, b, W, H);
  const B = F.buffer(Math.ceil(W * s), Math.ceil(H * s));
  let gb = 0;
  for (const part of T.parts) { F.layer(B, part.look, part.pose, { s, zb: part.zb, gb, W }); gb += 40; }
  if (T.you) T.you(B, s);
  const fig = B.resolve({ rim: s >= 2.5 ? 2 : 1 });
  const p = P.make(fig.w, fig.h);
  // the floor from above: boards (or grass outside), a rug's edge under the chair
  const out_ = o.room && o.room.outdoor, base = P.hex(out_ ? '#6a9a48' : '#a8764c');
  for (let y = 0; y < fig.h; y++) for (let x = 0; x < fig.w; x++) {
    const row = Math.floor(y / (4 * s));
    p.set(x, y, out_ ? P.shade(base, (P.hash2(x >> 1, y >> 1, 5) - 0.5) * 0.25) : P.shade(base, ((x + row * 9 * s) % Math.round(22 * s) < s || y % Math.round(4 * s) === 0 ? -0.32 : 0) + (P.hash2(row, Math.floor((x + row * 9 * s) / (22 * s)), 2) - 0.5) * 0.12));
  }
  if (T.props && T.props.kind === 'tabletop') for (let y = Math.floor(T.props.y0 * s); y < T.props.y1 * s; y++) for (let x = Math.floor(T.props.x0 * s); x < T.props.x1 * s; x++) p.set(x, y, P.shade(P.hex('#8a5a36'), (y % Math.round(3 * s) === 0 ? -0.2 : 0.05) + (y < T.props.y0 * s + s ? 0.25 : 0)));
  // the hand's shadow, on them
  p.draw(fig);
  if (T.shadow) { const [sx, sy] = T.shadow.at; const r = T.shadow.r * s; for (let y = -r; y <= r; y++) for (let x = -r * 1.3; x <= r * 1.3; x++) if ((x / 1.3) ** 2 + y * y <= r * r) { const X = Math.round(sx * s + x), Y = Math.round(sy * s + y); if (p.alpha(X, Y)) p.blend(X, Y, [20, 10, 30, Math.round(70 * T.shadow.k)]); } }
  let bx0 = fig.w, by0 = fig.h, bx1 = 0, by1 = 0;
  for (let y = 0; y < fig.h; y += 2) for (let x = 0; x < fig.w; x += 2) if (fig.alpha(x, y)) { if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; }
  const out = { canvas: p.canvas(), W, H, ax: T.ax, ay: T.ay, bbox: [bx0, by0, bx1 + 2, by1 + 2] };
  if (key) { CACHE.set(key, out); if (CACHE.size > CMAX) CACHE.delete(CACHE.keys().next().value); }
  return out;
}

// ── The dialogue portrait: head and shoulders, front-on, at the finest build. Its face moves: the mood, a blink, the mouth as they talk ──
const BUSTS = new Map();
function bust(look, mood, o) {
  o = o || {};
  const base = F.FACES[mood] || F.FACES.calm, talk = !!o.talk, blink = !!o.blink;
  const name = mood + (talk ? '+t' : '') + (blink ? '+b' : '');
  if (!F.FACES[name]) F.FACES[name] = Object.assign({}, base, talk ? { mouth: base.mouth === 'grit' || base.mouth === 'o' ? base.mouth : 'open' } : {}, blink && base.eye !== 'shut' && base.eye !== 'shut-up' ? { eye: 'shut' } : {});
  const key = JSON.stringify(look) + '|' + name + '|' + (o.size || 64);
  if (BUSTS.has(key)) return BUSTS.get(key);
  const size = o.size || 64, s = 5, W = size / s, G = F.measures(look, 'close');
  const headY = W * 0.4, neck = [W / 2, headY + G.headOff * 0.82];
  const pelvis = [W / 2, neck[1] + G.torso];
  const pose = F.rig(look, 'close', { view: 'front', pelvis, torso: -Math.PI / 2, tilt: (o.tilt || 0), face: name, W,
    hands: [[W / 2 - G.sh * 1.4, pelvis[1] + 1], [W / 2 + G.sh * 1.4, pelvis[1] + 1]], handHint: [[-1, 0], [1, 0]], feet: [[W / 2 - 1, pelvis[1] + 12], [W / 2 + 1, pelvis[1] + 12]] });
  // (the head a touch larger than the body's own, as portraits are drawn, and centred)
  const k = 1.08; pose.hs *= k; pose.head = [W / 2, headY];
  const B = F.buffer(size, size);
  F.layer(B, look, pose, { s, W });
  const fig = B.resolve({ rim: 2 });
  BUSTS.set(key, fig.canvas ? fig.canvas() : fig);
  if (BUSTS.size > 400) BUSTS.delete(BUSTS.keys().next().value);
  return BUSTS.get(key);
}

root.Poses = { scene, top, bust, KINDS, SIZE, drawProps, backdrop };
})(typeof window !== 'undefined' ? window : globalThis);
