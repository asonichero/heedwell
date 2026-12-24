// Heedwell — people, drawn from a pose. A figure is a handful of shaded shapes (a head with its face and hair, a torso in its clothes,
// arms and legs as rounded limbs, hands, feet), placed by a skeleton (where the head, shoulders, elbows, hands, hips, knees and feet
// are) and painted into a material buffer: each pixel keeps what it is (skin, hair, a top), how lit it is (a tone on that material's
// ramp), how near it is, and which part it belongs to. Then every part is rimmed: along the figure's edge and wherever a nearer part
// overlaps a farther one, in a dark, hue-shifted tone of its own colour, the way hand-made pixel art does. The same pose can be drawn
// at any scale: 1 for the village (16 by 32 a person), 3 or 4 for the close view, where the shapes resolve into more detail (brows,
// a mouth, fingers, folds).
//
//   Figure.paint(look, pose, { s, w, h, ox, oy }) → painter      (s: scale; w, h: the cell in base pixels; ox, oy: where the pose's origin sits)
//   Figure.layer(buf, look, pose, { s, ox, oy, zb }) → draws into a shared buffer (for two people in one picture: Figure.buffer, then .resolve())
//   Figure.buffer(w, h) → { put, resolve() → painter }
//   Figure.POSES: stand(view, frame), sit(view), lap(…), bent(…), corner(…), … (js/art/poses.js builds the rest)
//
// A pose: { view: 'front' | 'back' | 'side', flip (side, facing left), head: [x, y], rot (the head's tilt, radians), face, neck, sh: [[x, y], [x, y]]
//   (shoulders: near-left as the viewer sees them first), el, ha (elbows, hands), hip, kn, ft (likewise), pelvis, chest, red (0–1 on a bared
//   seat), clothes: { up (skirt or top turned up), down (trousers or underthings lowered), bare } , hairFall: [dx, dy] (which way loose hair hangs) }
(function (root) {
'use strict';
const P = root.Pix, { hex, mix, shade } = P;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const LIGHT = [-0.55, -0.83];    // (light from the upper left, a little in front)

// ── Materials: five tones each, 0 the rim (dark, hue-shifted), 1 shadow, 2 the colour, 3 lit, 4 the highlight ──
function ramp(c, o) {
  c = hex(c); o = o || {};
  const rim = o.rim ? hex(o.rim) : mix(shade(c, -0.72), [60, 20, 40, 255], 0.25);
  return [rim, o.d ? hex(o.d) : shade(c, -0.26), c, shade(c, o.l || 0.2), shade(c, o.h || 0.42)];
}
function skinRamp(c) {
  c = hex(c);
  return [mix(c, [92, 34, 38, 255], 0.74), mix(shade(c, -0.14), [196, 92, 84, 255], 0.26), c, shade(c, 0.16), shade(c, 0.34)];
}
const darkHair = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 < 52;
const MCACHE = new Map();
function materials(look) {
  const key = JSON.stringify(look); if (MCACHE.has(key)) return MCACHE.get(key);
  const skin = hex(look.skin || '#f0d0b4'), hair = hex(look.hair || '#6a4a2a');
  const M = {
    skin: skinRamp(skin),
    hair: darkHair(hair) ? [mix(hair, [0, 0, 0, 255], 0.5), mix(hair, [40, 36, 60, 255], 0.3), mix(hair, [70, 62, 84, 255], 0.22), mix(hair, [96, 92, 118, 255], 0.55), mix(hair, [150, 150, 176, 255], 0.6)]
      : ramp(hair, { rim: mix(shade(hair, -0.7), [50, 18, 30, 255], 0.35), l: 0.24, h: 0.5 }),
    eye: ramp(look.eyes || '#4a3a2a', { l: 0.35, h: 0.6 }),
    white: ramp('#f6f2ea'),
    lips: ramp(mix(hex(look.lips || '#c07070'), skin, 0.2)),
    top: ramp(look.top || '#e6dcc8'),
    bottom: ramp(look.bottom || '#5a4a3a'),
    skirt: ramp(look.bottom || '#5a4a3a'),
    shoes: ramp(look.shoes || '#3a2a1e', { l: 0.25 }),
    apron: ramp(look.apron || '#f0ece0'),
    cloak: ramp(look.cloak || '#a01828'),
    hat: ramp(look.hatColour || '#f4f0e6'),
    band: ramp(look.hatBand || shade(hex(look.hatColour || '#f4f0e6'), -0.4)),
    ribbon: ramp(look.ribbon || '#a8282a'),
    under: ramp(look.under || '#f2ede4'),
    stocking: ramp(look.stockings || mix(skin, [236, 230, 220, 255], 0.0)),
    belt: ramp(look.belt || shade(hex(look.bottom || '#5a4a3a'), -0.45)),
    wood: ramp('#8a5a36'), leather: ramp('#5a3420'), brush: ramp('#7a4a2a'),
    tear: ramp('#bfe4f4'),
  };
  M.list = Object.keys(M); M.id = {}; M.list.forEach((k, i) => { M.id[k] = i; });
  MCACHE.set(key, M); return M;
}

// ── The buffer ──
function buffer(w, h) {
  const n = w * h, mat = new Int16Array(n).fill(-1), tone = new Int8Array(n), z = new Float32Array(n).fill(-1e9), grp = new Int16Array(n).fill(-1), own = new Array(n);
  const red = new Float32Array(n), mats = [];
  const B = {
    w, h,
    put(x, y, M, m, t, zz, g, rd) {
      if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; if (zz < z[i]) return;
      let mi = mats.indexOf(M); if (mi < 0) { mats.push(M); mi = mats.length - 1; }
      mat[i] = M.id[m]; own[i] = mi; tone[i] = t; z[i] = zz; grp[i] = g; red[i] = rd || 0;
    },
    clearAt(x, y) { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; mat[i] = -1; z[i] = -1e9; grp[i] = -1; },
    has: (x, y) => x >= 0 && y >= 0 && x < w && y < h && mat[y * w + x] >= 0,
    // Rim and colour: an edge pixel (next to nothing, or to a different part that's farther) takes its material's rim tone.
    resolve(o) {
      o = o || {}; const p = P.make(w, h), soft = o.soft || new Set(), rw = o.rim || 1, NB = [];
      for (let dy = -rw; dy <= rw; dy++) for (let dx = -rw; dx <= rw; dx++) if ((dx || dy) && Math.abs(dx) + Math.abs(dy) <= rw) NB.push([dx, dy, Math.abs(dx) + Math.abs(dy) <= 1]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; if (mat[i] < 0) continue;
        const M = mats[own[i]], m = M.list[mat[i]];
        let t = tone[i], edge = false, inner = false;
        for (const [dx, dy, near] of NB) {
          const X = x + dx, Y = y + dy;
          if (X < 0 || Y < 0 || X >= w || Y >= h || mat[Y * w + X] < 0) { edge = true; break; }
          const j = Y * w + X;
          if (near && grp[j] !== grp[i] && z[j] < z[i] - 0.01 && !(soft.has(grp[i]) && soft.has(grp[j]))) inner = true;
        }
        let c;
        if (t < 0) c = M[m][0];
        else if (edge) c = M[m][0];
        else if (inner) c = m === 'skin' ? M[m][0] : mix(M[m][0], M[m][1], 0.25);
        else c = M[m][clamp(t, 0, 4)];
        if (red[i] > 0 && m === 'skin') { const mot = 0.82 + 0.36 * (((x * 7 + y * 13) ^ (x * y)) % 5) / 4; c = mix(c, t <= 1 || edge ? [150, 40, 50, 255] : t >= 4 ? [246, 128, 126, 255] : [228, 84, 92, 255], clamp(red[i] * mot, 0, 1) * (edge ? 0.5 : 0.7)); }
        p.set(x, y, c);
      }
      return p;
    },
  };
  return B;
}

// ── Shapes, sampled at pixel centres (coordinates in base pixels × s, plus the offset) ──
function Ctx(B, M, o) {
  const s = o.s || 1, ox = o.ox || 0, oy = o.oy || 0, zb = o.zb || 0, flip = !!o.flip, W = o.W || 16;
  let g = 0;
  const X = x => (flip ? (W - x) : x) * s + ox, Y = y => y * s + oy;
  const L = flip ? [-LIGHT[0], LIGHT[1]] : LIGHT;
  const C = {
    s, flip, M,
    group() { return ++g + (o.gb || 0); },
    // a pixel in figure space → the buffer
    raw(px, py, m, t, z, grp, rd) { B.put(px, py, M, m, t, z + zb, grp, rd); },
    // bounding box in buffer space of a figure-space box
    box(x0, y0, x1, y1) { const a = X(x0), b = X(x1); return [Math.floor(Math.min(a, b)) - 1, Math.floor(Y(y0)) - 1, Math.ceil(Math.max(a, b)) + 1, Math.ceil(Y(y1)) + 1]; },
    // back to figure space from a buffer pixel's centre
    inv(px, py) { const fx = (px + 0.5 - ox) / s; return [flip ? W - fx : fx, (py + 0.5 - oy) / s]; },
    lit(nx, ny) { return nx * L[0] + ny * L[1]; },
    fine: s >= 2.5,
    // a tone from how lit a point is: at fine scales a highlight, a band of reflected light at the far edge, and dithered steps between tones
    tone(k, px, py, hiAt) {
      const ck = ((px + py) & 1) === 0;
      if (!C.fine) return k > 0.42 ? 3 : k < -0.4 ? 1 : 2;
      if (k > (hiAt || 0.74)) return 4;
      if (k > 0.3) return k < 0.38 && ck ? 2 : 3;
      if (k < -0.86) return 2;
      if (k < -0.45) return k > -0.53 && ck ? 2 : 1;
      return 2;
    },
    // A limb: a capsule from a to b, radius ra to rb. Shaded across its width.
    limb(a, b, ra, rb, m, z, grp, tf) {
      const prof = typeof ra === 'function' ? ra : null, rm = prof ? rb : Math.max(ra, rb);
      const [x0, y0, x1, y1] = C.box(Math.min(a[0], b[0]) - rm - 1, Math.min(a[1], b[1]) - rm - 1, Math.max(a[0], b[0]) + rm + 1, Math.max(a[1], b[1]) + rm + 1);
      const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy || 1e-6;
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const [fx, fy] = C.inv(px, py);
        const t = clamp(((fx - a[0]) * dx + (fy - a[1]) * dy) / len2, 0, 1), cx = a[0] + dx * t, cy = a[1] + dy * t, r = prof ? prof(t) : lerp(ra, rb, t);
        const ex = fx - cx, ey = fy - cy, d = Math.hypot(ex, ey); if (d > r) continue;
        const k = C.lit(ex / r, ey / r);
        let tone = C.tone(k, px, py);
        if (tf) { const v = tf(fx, fy, t, ex / r, ey / r, tone); if (v === null) continue; if (typeof v === 'object') { C.raw(px, py, v.m, v.t, z, grp, v.r); continue; } tone = v; }
        C.raw(px, py, m, tone, z, grp);
      }
    },
    // An ellipse (rotated by rot), shaded as a dome.
    blob(c, rx, ry, m, z, grp, tf, rot) {
      const R = Math.max(rx, ry) + 1, [x0, y0, x1, y1] = C.box(c[0] - R, c[1] - R, c[0] + R, c[1] + R), cs = Math.cos(rot || 0), sn = Math.sin(rot || 0);
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const [fx, fy] = C.inv(px, py), ux = fx - c[0], uy = fy - c[1], u = (ux * cs + uy * sn) / rx, v = (-ux * sn + uy * cs) / ry;
        if (u * u + v * v > 1) continue;
        const k = C.lit(u, v); let tone = C.tone(k * 1.05, px, py, 0.7);
        if (tf) { const r = tf(u, v, tone, fx, fy); if (r === null) continue; if (typeof r === 'object') { C.raw(px, py, r.m, r.t, z, grp, r.r); continue; } tone = r; }
        C.raw(px, py, m, tone, z, grp);
      }
    },
    // A polygon (figure space), shaded by tf(fx, fy) or flat.
    poly(pts, m, z, grp, tf) {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
      const [x0, y0, x1, y1] = C.box(a, b, c, d);
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
        const [fx, fy] = C.inv(px, py); if (!inPoly(pts, fx, fy)) continue;
        let tone = 2; if (tf) { const r = tf(fx, fy); if (r === null) continue; if (typeof r === 'object') { C.raw(px, py, r.m, r.t, z, grp, r.r); continue; } tone = r; }
        C.raw(px, py, m, tone, z, grp);
      }
    },
    // A field: any shape given by f(fx, fy) → null | { m, t } over a box.
    field(box, z, grp, f) {
      const [x0, y0, x1, y1] = C.box(box[0], box[1], box[2], box[3]);
      for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) { const [fx, fy] = C.inv(px, py), r = f(fx, fy, px, py); if (r) C.raw(px, py, r.m, r.t, z, grp, r.r); }
    },
  };
  return C;
}
function inPoly(pts, x, y) {
  let ins = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins; }
  return ins;
}

// ── Hair. Each style: where the hair meets the face in front (fringe, as v by u), how full it is, and what hangs (loose, a braid, a tail, a bun).
// u, v: head space, base pixels from the head's centre; the face is about 10 across and 11 high.
const STYLES = {
  curls:     { fem: 1, fringe: u => -1.5 + 0.5 * Math.abs(Math.sin(u * 1.4)), full: 1.6, loose: 13, wave: 1, side: 1.4 },
  long:      { fem: 1, fringe: u => (u < 0.5 ? -1.2 - 0.25 * u : -2.6 + 0.2 * u), full: 0.9, loose: 15, side: 1.0 },
  braid:     { fem: 1, fringe: u => (u < -0.5 ? -1.4 : -2.4 - 0.15 * u), full: 0.7, braid: 9, tie: 'ribbon' },
  longbraid: { fem: 1, fringe: u => -2.2 + 0.25 * Math.abs(u), full: 0.7, braid: 20, tie: 'ribbon' },
  chignon:   { fem: 1, fringe: u => -3.7 + 0.18 * u * u * 0.4 + (u > 0.8 ? 0.5 : 0), full: 0.45, bun: [0, -5.2, 2.6] },
  workbun:   { fem: 1, fringe: u => -2.4 + 0.5 * Math.sin(u * 2.1), full: 0.6, bun: [0, -6.6, 2.4], strands: true },
  cropped:   { fem: 1, fringe: u => -2.0 + 0.35 * Math.sin(u * 1.9), full: 0.4, nape: 2.5 },
  ponytail:  { fem: 1, fringe: u => -2.3 + 0.2 * u, full: 0.6, tail: 9, tie: 'ribbon' },
  bob:       { fem: 1, fringe: u => -1.0 - 0.15 * Math.abs(u) * 0, full: 1.2, loose: 3.5, blunt: true, side: 1.3 },
  short:     { fringe: u => -2.6 + 0.25 * Math.sin(u * 1.3 + 0.6), full: 0.35, nape: 1.5 },
  tousled:   { fringe: u => -1.8 + 0.9 * Math.abs(Math.sin(u * 1.7 + 0.4)), full: 0.9, spiky: 1, nape: 2.2 },
  curly:     { fringe: u => -2.0 + 0.6 * Math.abs(Math.sin(u * 2.2)), full: 1.1, wave: 1, nape: 1.8 },
};
// ── Faces: what the eyes, brows and mouth do ──
const FACES = {
  calm: { eye: 'open', mouth: 'none' },
  smile: { eye: 'open', mouth: 'smile' },
  happy: { eye: 'shut-up', mouth: 'smile' },
  sulk: { eye: 'half', mouth: 'flat', brow: 'down' },
  upset: { eye: 'open', mouth: 'frown', brow: 'worry' },
  wince: { eye: 'shut', mouth: 'grit', brow: 'worry' },
  cry: { eye: 'shut', mouth: 'open', brow: 'worry', tears: 1 },
  gasp: { eye: 'wide', mouth: 'o', brow: 'up' },
  grit: { eye: 'shut', mouth: 'grit', brow: 'worry' },
  teary: { eye: 'open', mouth: 'frown', brow: 'worry', tears: 1 },
  defiant: { eye: 'half', mouth: 'flat', brow: 'down' },
  blush: { eye: 'open', mouth: 'smile', brow: 'worry', blush: 1 },
  hurt: { eye: 'open', mouth: 'frown', brow: 'worry', blush: 1 },
  surprised: { eye: 'wide', mouth: 'o', brow: 'up' },
  sad: { eye: 'half', mouth: 'frown', brow: 'worry' },
  blink: { eye: 'shut', mouth: 'none' },
  sleep: { eye: 'shut', mouth: 'none' },
};

// ── The head: face, features, hair, hat; in head space, rotated by rot about its centre ──
function head(C, look, pose, z, gFace, gHair) {
  const M = C.M, st = STYLES[look.hairStyle] || (look.sex === 'm' ? STYLES.short : STYLES.long), view = pose.view, rot = pose.rot || 0;
  const cs = Math.cos(rot), sn = Math.sin(rot), [hx, hy] = pose.head, s = C.s, hs = pose.hs || 1;
  const FACE = FACES[pose.face] || FACES.calm, male = look.sex === 'm';
  const side = view === 'side', back = view === 'back';
  const fine0 = s * hs >= 1.8, rx = side ? 5.1 : fine0 ? 5.2 : 5.5, ry = 5.6, taper = fine0 ? (male ? 0.78 : 0.68) : (male ? 0.86 : 0.8);                 // (the face: rounder at village scale)
  const hrx = 6.0 + st.full * 0.35, hry = 6.2 + st.full * 0.3, hcy = -0.9;   // (the hair's mass)
  // (to head space from figure space)
  const toHead = (fx, fy) => { const dx = fx - hx, dy = fy - hy; return [(dx * cs + dy * sn) / hs, (-dx * sn + dy * cs) / hs]; };
  const R = 11 * hs, box = [hx - R, hy - R, hx + R, hy + R];
  const fineEyes = s * hs >= 1.8;
  // Face: an egg, narrower to the chin; in profile, the brow, the nose and the chin.
  C.field(box, z, gFace, (fx, fy) => {
    const [u, v] = toHead(fx, fy);
    let w = rx * (v > 1 ? lerp(1, taper, clamp((v - 1) / (ry - 1), 0, 1)) : 1);
    if (side) {
      // profile: the back of the head is hair; the face's front edge has a nose and a chin
      const front = 4.6 + (v > 0.6 && v < 2.2 ? 1.1 : 0) + (v > 3.6 && v < 4.8 ? -0.3 : 0) - (v > 4.8 ? (v - 4.8) * 1.6 : 0);
      if (u > front || u < -rx || Math.hypot(u / rx, v / ry) > 1.06 && u < 0) return null;
      if (v > ry || v < -ry) return null;
    } else if (Math.abs(u) > w || (u / rx) ** 2 + (v / ry) ** 2 > 1.04) return null;
    const k = (u / rx) * LIGHT[0] * (C.flip ? -1 : 1) + (v / ry) * LIGHT[1];
    let t = k > 0.5 ? 3 : (k < (fineEyes ? -0.62 : -0.38) || (!fineEyes && v > ry - 1.2)) ? 1 : 2;
    if (!side && u > rx - 1.4) t = 1;
    return { m: 'skin', t };
  });
  // Ears (they show beside short hair)
  if (!back) {
    const ear = side ? [[-0.8, 1.2]] : [[-rx + 0.1, 1.2], [rx - 0.1, 1.2]];
    for (const [eu, ev] of ear) C.field(box, z - 0.02, gFace, (fx, fy) => { const [u, v] = toHead(fx, fy); return ((u - eu) / 1.0) ** 2 + ((v - ev) / 1.4) ** 2 <= 1 ? { m: 'skin', t: fineEyes ? 1 : 2 } : null; });
  }
  // Features (front and side)
  if (!back) features(C, look, FACE, toHead, box, z + 0.05, gFace, side, fineEyes, male);
  // Hair: the mass over the head, cut away where the face shows (below the fringe, in front of the hairline)
  const hairAt = (u, v) => {
    const du = u, dv = v - hcy;
    let inMass = (du / hrx) ** 2 + (dv / hry) ** 2 <= 1;
    if (st.spiky && !inMass) { const a = Math.atan2(dv, du); if (dv < -2 && (du / (hrx + 0.9 * Math.abs(Math.sin(a * 5)))) ** 2 + (dv / (hry + 1)) ** 2 <= 1) inMass = true; }
    if (st.wave && !inMass) { const a = Math.atan2(dv, du); if ((du / (hrx + 0.7 * Math.abs(Math.sin(a * 6)))) ** 2 + (dv / (hry + 0.7 * Math.abs(Math.sin(a * 6)))) ** 2 <= 1 && dv < 3) inMass = true; }
    if (!inMass) return false;
    if (back) return v < (st.nape != null ? 4.2 + st.nape * 0.3 : 6.5);
    if (side) {
      const line = v < -1.6 ? 3.8 + st.full * 0.6 : 0.6 + (st.loose ? -0.4 : 0.4);    // (the hairline: forward over the brow, back behind the ear)
      if (u > line && v > st.fringe(1.2) + (st.fem ? 1.0 : 0.5)) return false;
      if (v > 3.2 + (st.loose || st.nape ? 2 : 0) && u > -2.5) return false;
      return true;
    }
    if (v > st.fringe(u) + (st.fem ? 1.25 : 0.7)) {
      // below the fringe: only beside the face (the sides of the hair, framing it), down to the jaw for long styles
      const sideW = st.side || 0.5, edge = rx * (v > 1 ? lerp(1, taper, clamp((v - 1) / (ry - 1), 0, 1)) : 1);
      const reach = st.loose ? (st.blunt ? 4.6 : 7) : st.nape ? 1.6 : -0.6;
      if (Math.abs(u) > edge - 0.4 + (v < 1 ? 0 : 0.2) && Math.abs(u) < edge + sideW + 0.9 && v < reach) return true;
      return false;
    }
    return true;
  };
  C.field(box, z + 0.2, gHair, (fx, fy) => {
    const [u, v] = toHead(fx, fy); if (!hairAt(u, v)) return null;
    return { m: 'hair', t: hairTone(u, v - hcy, hrx, hry, st, back, side, C.flip) };
  });
  // A bun, a tie
  if (st.bun && !(side && false)) {
    const [bu, bv, br] = st.bun, bu2 = side ? -3.5 : bu, bv2 = side ? bv + 2.2 : back ? bv + 2.5 : bv;
    C.field(box, back || side ? z + 0.25 : z + 0.1, gHair + 0.5, (fx, fy) => {
      const [u, v] = toHead(fx, fy), du = (u - bu2) / br, dv = (v - bv2) / (br * 0.85); if (du * du + dv * dv > 1) return null;
      const k = du * LIGHT[0] + dv * LIGHT[1]; return { m: 'hair', t: k > 0.45 ? 3 : k < -0.3 ? 1 : (Math.abs(Math.sin((du + dv) * 3.2)) < 0.22 ? 1 : 2) };
    });
  }
  // A hat
  if (look.hat) hat(C, look, toHead, box, z + 0.4, gHair + 1, view);
}
function hairTone(u, v, rx, ry, st, back, side, flip) {
  const nu = u / rx * (flip ? -1 : 1), nv = v / ry, r = Math.hypot(nu, nv);
  // a band of shine across the crown, from upper left, and the hair darker toward its lower and far edges
  const band = Math.abs(r - 0.62 + 0.18 * nu) < 0.12 && nv < 0.2 && nu < 0.55;
  if (band) return (Math.abs(Math.sin(nu * 9 + nv * 3)) < 0.35 && r > 0.4) ? 4 : 3;
  if (nv > 0.55 || nu > 0.62) return 1;
  // strands: dark lines running down from the crown
  const a = Math.atan2(nv + 0.9, nu);
  if (Math.abs(Math.sin(a * (st.wave ? 9 : 7))) < 0.13 && r > 0.35) return 1;
  return 2;
}
function features(C, look, F, toHead, box, z, g, side, fine, male) {
  // In base pixels at scale 1 the eyes are 2 across and 2–3 high, sitting low in the face (the way the village draws faces); finer above that.
  const eyesAt = side ? [3.0] : fine ? [-2.0, 2.0] : [-2.1, 2.1];
  const ev = fine ? 2.0 : 1.5, mouthV = fine ? 4.5 : 3.9;
  C.field(box, z, g, (fx, fy) => {
    const [u, v] = toHead(fx, fy);
    for (const cu of eyesAt) {
      const du = u - cu, dv = v - ev, inner = side ? du < 0 : cu < 0 ? du > 0 : du < 0;
      if (Math.abs(du) > (fine ? 1.3 : 1.0) || dv < -1.6 || dv > 1.5) continue;
      const kind = F.eye;
      if (fine && kind !== 'shut' && kind !== 'shut-up') {
        // finer: an almond, its upper lid a dark line (lashes, longer at the outer corner for women), white either side of the iris
        const top = -0.75 + 0.35 * du * du, bot = 0.75 - 0.25 * du * du, outer = side ? du > 0 : cu < 0 ? du < 0 : du > 0;
        const lid = kind === 'half' ? 0.05 : kind === 'wide' ? top - 0.2 : top;
        if (dv < lid - 0.45 || dv > bot) { if (!male && outer && Math.abs(du) > 0.9 && dv < lid && dv > lid - 0.9) return { m: 'hair', t: -1 }; continue; }
        if (dv < lid) return { m: 'hair', t: -1 };
        const iu = side ? 0.35 : 0, ir = Math.hypot(du - iu, (dv - 0.12) * 1.1);
        if (ir < 0.7) { if (Math.abs(du - iu + 0.3) < 0.24 && dv < lid + 0.6) return { m: 'white', t: 4 }; return { m: 'eye', t: ir < 0.26 && dv > lid + 0.35 ? 0 : dv > 0.35 ? 3 : 1 }; }
        return { m: 'white', t: dv > 0.45 ? 2 : 3 };
      }
      if (kind === 'shut' || kind === 'shut-up') {
        const curve = kind === 'shut-up' ? -0.25 * (1 - du * du) : 0.25 * (du * du);
        if (Math.abs(dv - 0.2 - curve) < 0.5) return { m: 'skin', t: -1 };
        continue;
      }
      if (dv < -0.5) return male && !fine ? null : { m: 'hair', t: -1 };         // (lashes)
      if (kind === 'half' && dv < 0.2) return { m: 'skin', t: -1 };
      if (fine) {
        if (dv > 1.0) return null;
        if (Math.abs(du + 0.35) < 0.3 && dv < 0) return { m: 'white', t: 4 };    // (the catch-light)
        return { m: 'eye', t: dv > 0.45 ? 3 : 1 };
      }
      // scale 1 (the village's faces): two pixels across, the top row dark, below it the iris colour with a pale glint on the outer side
      if (dv < 0.5) return { m: 'eye', t: 0 };
      return { m: 'eye', t: inner ? 2 : 4 };
    }
    // brows (fine only, or a hint at scale 1 for worry)
    if (fine && !side) for (const cu of eyesAt) {
      const du = u - cu, out = cu < 0 ? -du : du;
      let bv = ev - 2.6 + (F.brow === 'worry' ? -out * 0.45 : F.brow === 'down' ? out * 0.4 : F.brow === 'up' ? -0.5 : 0);
      bv -= 0.4; if (Math.abs(du) < 1.3 && Math.abs(v - bv + 0.12 * du * du * (cu < 0 ? 1 : 1)) < (male ? 0.26 : 0.2)) return { m: 'hair', t: 1 };
    }
    // the nose: a shade below and beside it, front-on (fine)
    if (fine && !side && Math.abs(u - 0.55) < 0.35 && Math.abs(v - 3.3) < 0.3) return { m: 'skin', t: 1 };
    if (fine && !side) for (const cu of [99]) {
    }
    // cheeks
    if (!side && F.blush && Math.abs(Math.abs(u) - 3.1) < 1.1 && Math.abs(v - 3.3) < 0.55 && ((u * 3 + v * 5) | 0) % 2 === 0) return { m: 'lips', t: 2 };
    if (!side && !male && Math.abs(Math.abs(u) - 3.2) < 0.6 && Math.abs(v - 3.4) < 0.4) return { m: 'lips', t: 3 };
    if (F.tears && !side) for (const cu of eyesAt) if (Math.abs(u - cu - (cu < 0 ? -0.6 : 0.6)) < 0.45 && v > ev + 1 && v < ev + 3.2) return { m: 'tear', t: 3 };
    // the mouth
    const mu = side ? 4.0 : 0;
    const du = u - mu, dv = v - mouthV;
    switch (F.mouth) {
      case 'smile': if (Math.abs(du) < (fine ? 1.25 : 1) && Math.abs(dv + 0.25 * du * du - (fine ? 0.3 : 0)) < (fine ? 0.24 : 0.45)) return { m: fine ? 'lips' : 'skin', t: fine ? 0 : -1 }; break;
      case 'frown': if (Math.abs(du) < (fine ? 1.1 : 0.9) && Math.abs(dv - 0.3 * du * du + 0.2) < (fine ? 0.24 : 0.4)) return { m: fine ? 'lips' : 'skin', t: fine ? 0 : -1 }; break;
      case 'flat': if (Math.abs(du) < (fine ? 0.9 : 0.6) && Math.abs(dv) < (fine ? 0.22 : 0.4)) return { m: fine ? 'lips' : 'skin', t: fine ? 0 : -1 }; break;
      case 'grit': if (Math.abs(du) < (fine ? 1.4 : 1) && Math.abs(dv) < (fine ? 0.6 : 0.4)) return { m: fine ? 'white' : 'skin', t: fine ? (Math.abs(dv) > 0.3 || Math.abs(du) > 1.1 ? 0 : 2) : -1 }; break;
      case 'open': if (Math.abs(du) < (fine ? 1.1 : 0.7) && dv > -0.5 && dv < (fine ? 1.1 : 0.6)) return { m: 'lips', t: fine && dv > 0.4 ? 0 : 0 }; break;
      case 'o': if ((du / 0.7) ** 2 + ((dv - 0.2) / 0.8) ** 2 < 1) return { m: 'lips', t: 0 }; break;
      default: if (!fine && !side && Math.abs(du) < 0.55 && Math.abs(dv) < 0.4) return { m: 'lips', t: male ? 0 : 1 }; if (!fine && side && Math.abs(du + 0.3) < 0.4 && Math.abs(dv) < 0.4) return { m: 'lips', t: 1 };
        if (fine && Math.abs(du) < (male ? 0.75 : 0.85) - Math.abs(dv) * 0.3 && dv > -0.22 && dv < (male ? 0.12 : 0.36)) return { m: 'lips', t: dv < 0.08 ? 0 : 2 };
    }
    return null;
  });
}
function hat(C, look, toHead, box, z, g, view) {
  const kind = look.hat;
  C.field(box, z, g, (fx, fy) => {
    const [u, v] = toHead(fx, fy);
    if (kind === 'mob') {      // a soft cap, gathered, with a band
      const d = (u / 6.6) ** 2 + ((v + 3.4) / 4.2) ** 2; if (d > 1 || v > -1.1) return null;
      if (v > -2.1) return { m: 'band', t: 2 };
      return { m: 'hat', t: d > 0.75 ? 1 : (u < -1 && v < -4) ? 3 : Math.abs(Math.sin(u * 2.2)) < 0.15 ? 1 : 2 };
    }
    if (kind === 'flatcap') {
      if (view === 'side') { if (v > -2.8 && v < -1.6 && u > -4.5 && u < 7.2) return { m: 'hat', t: 1 }; }
      else if (v > -2.6 && v < -1.6 && Math.abs(u) < 6.6) return { m: 'hat', t: 1 };
      const d = (u / 6.2) ** 2 + ((v + 3.4) / 3.2) ** 2; if (d > 1 || v > -2.4) return null;
      return { m: 'hat', t: v < -5 && u < 0 ? 3 : 2 };
    }
    if (kind === 'tricorn') {
      if (v < -3.6 && v > -5.6 && Math.abs(u) < 8 - (v + 5.6) * 0.8) return { m: 'hat', t: v > -4.2 ? 1 : 2 };
      if (v <= -3.6 && v > -4.2 && Math.abs(u) < 8) return { m: 'band', t: 2 };
      const d = (u / 4.6) ** 2 + ((v + 6) / 2.6) ** 2; if (d > 1) return null;
      return { m: 'hat', t: u < -1 ? 3 : 2 };
    }
    return null;
  });
}

// ── The body ──
// Torso from neck n to pelvis p; widths at the shoulders, waist and hips. Clothed by look and pose.clothes.
function body(C, look, pose, z, gBody) {
  const male = look.sex === 'm', M = C.M, view = pose.view, side = view === 'side', back = view === 'back';
  const n = pose.neck, p = pose.pelvis, dx = p[0] - n[0], dy = p[1] - n[1], len = Math.hypot(dx, dy) || 1, ax = dx / len, ay = dy / len, nx = -ay, ny = ax;
  const kind = look.kind || (male ? 'trousers' : 'dress');
  const clothes = pose.clothes || {};
  const BW = pose.w || 1, wS = BW * (male ? 4.4 : 3.8) * (side ? 0.74 : 1), wW = BW * (male ? 3.6 : 2.9) * (side ? 0.8 : 1), wH = BW * (male ? 3.5 : 3.7) * (side ? 0.86 : 1);
  const WAIST = 0.6;
  const widthAt = t => t < 0.12 ? lerp(wS * 0.7, wS, t / 0.12) : t < WAIST ? lerp(wS, wW, (t - 0.12) / (WAIST - 0.12)) : lerp(wW, wH, (t - WAIST) / (1 - WAIST));
  // (profile: the chest forward, the seat back)
  const SK = pose.seatK || 1;
  const offAt = t => side ? (t < 0.45 ? (male ? 0.2 : 0.7) * Math.sin(t / 0.45 * Math.PI) : t > 0.66 ? -(male ? 0.7 : 1.05) * SK * BW * Math.sin(clamp((t - 0.66) / 0.36, 0, 1) * Math.PI * 0.82) : 0) : 0;
  const seat = t => t > 0.72;
  const R = len + 6, box = [Math.min(n[0], p[0]) - R, Math.min(n[1], p[1]) - R, Math.max(n[0], p[0]) + R, Math.max(n[1], p[1]) + R];
  const facing = pose.facing || 1;   // (in profile, which way the front of them is along the body's normal: +1 or -1)
  C.field(box, z, gBody, (fx, fy) => {
    const rx = fx - n[0], ry = fy - n[1], t = (rx * ax + ry * ay) / len, o = rx * nx + ry * ny;
    if (t < -0.02 || t > 1.04) return null;
    const off = offAt(clamp(t, 0, 1)) * facing, w = widthAt(clamp(t, 0, 1));
    const oo = o - off; if (Math.abs(oo) > w) return null;
    // tone: lit on the light side, shade on the far side and under the chest / at the waist
    const side01 = oo / w, k = side01 * (LIGHT[0] * nx + LIGHT[1] * ny) * (C.flip ? -1 : 1);
    // (lit as a rounded body: across its width, and, on the seat, toward the curve's top)
    const seatT = clamp((t - 0.72) / 0.3, 0, 1), sk = seatT > 0 ? k * 0.7 + 0.55 * Math.sin(seatT * Math.PI) * (side ? -oo * facing / w : 0.4) : k;
    let tone = C.tone(sk * 1.1, Math.round(fx * C.s), Math.round(fy * C.s), 0.62);
    if (!C.fine) { tone = k > 0.3 ? 3 : k < -0.3 ? 1 : 2; if (k > 0.5 && t > 0.1 && t < 0.5 && !side) tone = 4; }
    if (t > WAIST - 0.08 && t < WAIST && kind !== 'trousers') tone = 1;                      // (the waist, drawn in)
    if (!side && !back && !male && t > 0.2 && t < 0.3 && Math.abs(side01) < 0.75) tone = 1;    // (under the bust: a soft fold)
    let m = 'top';
    const exposed = clothes.down && t > 0.74, upTop = clothes.up && t > (kind === 'trousers' ? 0.9 : 0.7);
    if (t >= WAIST && t < WAIST + 0.06 && kind === 'trousers') m = 'belt';
    else if (t >= WAIST) m = kind === 'trousers' ? 'bottom' : kind === 'dress' ? 'skirt' : 'skirt';
    if (kind === 'dress' && t >= WAIST) m = 'skirt';
    if (t < 0.03 && Math.abs(oo) < 1.2 && !back) return { m: 'skin', t: 1 };     // (the neckline)
    if (!back && !side && t < 0.16 && Math.abs(oo) < (male ? 1.0 : 1.6) && kind !== 'trousers') return { m: 'skin', t: 2 };
    if (exposed || upTop && t > 0.74) {
      if (!clothes.bare && t > 0.76) {
        // underthings: a band at the waist and a line where they end on the leg
        if (C.fine && (t < 0.8 || t > 1.0)) return { m: 'under', t: t < 0.8 ? 1 : 2 };
        return { m: 'under', t: tone };
      }
      if (t > 0.74) return { m: 'skin', t: tone, r: pose.red || 0 };
    }
    if (look.apron && !back && t > 0.2 && Math.abs(oo) < w - (side ? 0 : 1.1) && (side ? oo * facing > -0.3 : true) && m !== 'skin') m = 'apron';
    return { m, t: tone };
  });
  return { n, p, ax, ay, nx, ny, len, WAIST, kind };
}
// The skirt: a bell from the waist, following the legs (to the knees, or longer for a dress).
function skirt(C, look, pose, T, z, g) {
  const kind = T.kind; if (kind === 'trousers') return;
  const clothes = pose.clothes || {}, side = pose.view === 'side';
  if (clothes.up) {
    // turned up: a bunch of it gathered over the small of the back
    const c = [lerp(T.n[0], T.p[0], 0.62), lerp(T.n[1], T.p[1], 0.62)];
    C.blob(c, 2.6 * (pose.w || 1), 1.8 * (pose.w || 1), 'skirt', z, g, null, Math.atan2(T.ay, T.ax));
    return;
  }
  const BW = pose.w || 1, w0 = (side ? 2.4 : 3.2) * BW, knee = pose.kn, ft = pose.ft;
  const waist = [T.n[0] + (T.p[0] - T.n[0]) * T.WAIST, T.n[1] + (T.p[1] - T.n[1]) * T.WAIST];
  const lenK = kind === 'dress' ? 0.68 : 0.55;
  const kL = [lerp(knee[0][0], ft[0][0], lenK - 0.3), lerp(knee[0][1], ft[0][1], lenK - 0.3)], kR = [lerp(knee[1][0], ft[1][0], lenK - 0.3), lerp(knee[1][1], ft[1][1], lenK - 0.3)];
  // the hem spans both legs, a little wider than they are
  const hemC = [(kL[0] + kR[0]) / 2, (kL[1] + kR[1]) / 2], hx = kR[0] - kL[0], hy = kR[1] - kL[1], hl = Math.hypot(hx, hy) || 1;
  const sx = T.nx, sy = T.ny;
  const flare = (side ? 3.2 : 4.6) * BW + hl * 0.25;
  const hem1 = [hemC[0] - sx * flare, hemC[1] - sy * flare], hem2 = [hemC[0] + sx * flare, hemC[1] + sy * flare];
  const w1 = [waist[0] - sx * w0, waist[1] - sy * w0], w2 = [waist[0] + sx * w0, waist[1] + sy * w0];
  let pts = [w1, w2, hem2, hem1];
  if (pose.drape) {
    // lying across something: the cloth falls from the seat and the thighs toward the floor, not along the legs
    const hang = (pose.drape.k || 4.5) * BW, top = (w1[1] < w2[1] ? w1 : w2), hc = [lerp(waist[0], hemC[0], 0.86), lerp(waist[1], hemC[1], 0.86)];
    pts = [top, [hc[0], hc[1] - 1.4 * BW], [hc[0] + (hemC[0] - waist[0]) * 0.08, hc[1] + hang * 0.75], [lerp(waist[0], hc[0], 0.45), lerp(waist[1], hc[1], 0.45) + hang * 1.05], [waist[0], waist[1] + hang * 0.6]];
  }
  if (pose.drape) {
    // hanging cloth: folds falling straight down, lit on their left faces, a darker hollow between, the hem catching light
    let ymax = -1e9; for (const q of pts) ymax = Math.max(ymax, q[1]);
    C.poly(pts, 'skirt', z, g, (fx, fy) => {
      const ph = fx * 1.25 + Math.sin(fy * 0.35) * 0.6, f = Math.sin(ph);
      const px = Math.round(fx * C.s), py = Math.round(fy * C.s);
      if (look.apron && fx > waist[0] - 1.2 * BW && fx < waist[0] + 2.4 * BW) return { m: 'apron', t: f > 0.5 ? 3 : f < -0.6 ? 1 : 2 };
      let t = f > 0.55 ? 3 : f < -0.55 ? 1 : 2;
      if (C.fine) { if (f > 0.88) t = 4; else if (Math.abs(f - 0.55) < 0.12 && ((px + py) & 1)) t = 2; else if (Math.abs(f + 0.55) < 0.12 && ((px + py) & 1)) t = 2; }
      if (fy > waist[1] + 0.2 && fy < waist[1] + 1.2) t = Math.min(t, 1);     // (under the seat, in its shadow)
      return t;
    });
    return;
  }
  C.poly(pts, 'skirt', z, g, (fx, fy) => {
    // folds: vertical shade lines, darker on the far side, lit hem at the near side
    const along = ((fx - waist[0]) * (hemC[0] - waist[0]) + (fy - waist[1]) * (hemC[1] - waist[1])) / (((hemC[0] - waist[0]) ** 2 + (hemC[1] - waist[1]) ** 2) || 1);
    const across = ((fx - hemC[0]) * sx + (fy - hemC[1]) * sy) / flare;
    const k = across * (C.flip ? 1 : -1) * 0.8 * (sx * LIGHT[0] + sy * LIGHT[1] < 0 ? -1 : 1);
    if (look.apron && pose.view !== 'back' && Math.abs(across) < 0.55 && along < 0.92) return { m: 'apron', t: along > 0.85 ? 1 : k > 0.3 ? 3 : 2 };
    if (along > 0.9) return 1;
    if (Math.abs(Math.sin(across * (side ? 4 : 5.5) + 0.6)) < 0.18 && along > 0.35) return 1;
    return k > 0.45 ? 3 : k < -0.4 ? 1 : 2;
  });
}

// ── A whole figure ──
// Z order (near to far depends on view): far arm, far leg, torso, skirt, near leg, near arm, head, hair.
function layer(B, look, pose, o) {
  o = o || {};
  const M = materials(look), C = Ctx(B, M, Object.assign({ W: pose.W || 16 }, o, { flip: !!pose.flip !== !!o.flip }));
  const male = look.sex === 'm', view = pose.view, side = view === 'side', back = view === 'back';
  const kind = look.kind || (male ? 'trousers' : 'dress');
  const clothes = pose.clothes || {};
  const gb = (o.gb || 0);
  const g = { armF: gb + 1, legF: gb + 2, body: gb + 3, skirt: gb + 4, legN: gb + 5, armN: gb + 6, face: gb + 7, hair: gb + 8, back: gb + 9, cloak: gb + 10, hand: gb + 11 };
  const st = STYLES[look.hairStyle] || (male ? STYLES.short : STYLES.long);
  const zFar = side ? 1 : back ? 7 : 3, zNear = side ? 8 : back ? 3 : 7;
  // which arm and leg is near: in profile, the second one (pose order: [far, near]); front/back: both at the same depth, in front of the torso (arms) and under it (legs)
  const legMat = (t) => kind === 'trousers' && !(clothes.down && t < 0.35) ? 'bottom' : 'skin';
  const RK = pose.r || 1, legR = (male ? 1.55 : 1.4) * RK;
  const rdLeg = pose.red ? pose.red * 0.6 : 0;
  // loose hair hanging behind (in the world's down, not the head's)
  hangingHair(C, look, pose, st, back ? 9.5 : 0.5, g.back);
  // legs
  for (let i = 0; i < 2; i++) {
    const near = side ? i === 1 : true, z = side ? (near ? 4.6 : 1.5) : 2.5;
    const hip = pose.hip[i], kn = pose.kn[i], ft = pose.ft[i];
    const gr = near ? g.legN : g.legF;
    const bareThigh = clothes.down;
    // (shaped: the thigh full at the hip and narrowing to the knee; the calf swelling below the knee and thin at the ankle)
    const thighR = t => legR * (1.22 - 0.36 * t + 0.08 * Math.sin(t * Math.PI)), shinR = t => (legR - 0.1) * (0.84 + 0.16 * Math.sin(Math.min(1, t * 2.2) * Math.PI) - 0.3 * t);
    C.limb(hip, kn, thighR, legR * 1.3, kind === 'trousers' ? (bareThigh ? 'skin' : 'bottom') : 'stocking', z, gr, (fx, fy, t, ex, ey, tone) => {
      if (kind === 'trousers' && bareThigh) return t < 0.85 ? { m: 'skin', t: tone, r: rdLeg * (1 - t) } : { m: 'bottom', t: tone };
      if (kind !== 'trousers') return { m: 'skin', t: tone, r: bareThigh || clothes.up ? rdLeg * (1 - t) : 0 };
      return tone;
    });
    C.limb(kn, ft, shinR, legR, kind === 'trousers' ? 'bottom' : 'skin', z, gr, (fx, fy, t, ex, ey, tone) => {
      if (kind === 'trousers' && bareThigh && t < 0.35) return { m: 'bottom', t: Math.abs(Math.sin(t * 20)) < 0.4 ? 1 : 2 };  // (bunched)
      return tone;
    });
    // the shoe
    const toe = pose.toe ? pose.toe[i] : (side ? [ft[0] + 1.6, ft[1]] : [ft[0], ft[1] + 0.3]);
    if (C.fine) {
      // a shoe with a shape: the heel narrow, the toe rounder, a sole along its underside
      const sd = [toe[0] - ft[0], toe[1] - ft[1]], sl = Math.hypot(sd[0], sd[1]) || 1, ux = sd[0] / sl, uy = sd[1] / sl;
      const tip = [ft[0] + ux * sl * 1.25, ft[1] + uy * sl * 1.25];
      C.limb(ft, tip, t => RK * (1.05 + 0.25 * Math.sin(t * Math.PI * 0.9)), RK * 1.35, 'shoes', z + 0.1, gr + 0.5, (fx, fy, t, ex, ey, tone) => {
        const dn = ex * -uy * -1 + ey * ux; return dn > 0.62 && Math.abs(ey) > 0.1 ? 1 : tone;
      });
    } else C.limb(ft, toe, 1.35 * RK, 1.2 * RK, 'shoes', z + 0.1, gr + 0.5);
  }
  // the far arm (profile)
  const arm = (i, z, gr) => {
    const sh = pose.sh[i], el = pose.el[i], ha = pose.ha[i];
    const sleeve = look.sleeves || (kind === 'trousers' ? 'long' : 'short');
    const aR = (male ? 1.65 : 1.5) * RK;
    C.limb(sh, el, t => (aR + 0.25) * (1.05 - 0.18 * t), aR + 0.3, 'top', z, gr, (fx, fy, t, ex, ey, tone) => (C.fine && t > 0.86 && sleeve === 'short' ? { m: 'top', t: 1 } : tone));
    if (sleeve === 'short') C.limb(lerp2(sh, el, 0.72), el, aR * 0.86, aR * 0.82, 'skin', z - 0.01, gr);
    C.limb(el, ha, t => aR * (0.92 - 0.3 * t + 0.08 * Math.sin(t * Math.PI)), aR, sleeve === 'long' ? 'top' : 'skin', z, gr, (fx, fy, t, ex, ey, tone) => (sleeve === 'long' && t > 0.86) ? { m: 'skin', t: tone } : (sleeve === 'long' && t > 0.78 && C.fine) ? { m: 'top', t: 1 } : (sleeve === 'elbow' && t < 0.3) ? { m: 'top', t: tone } : tone);
    hand(C, pose, i, el, ha, aR, z + 0.05, gr);
    if (pose.hold && pose.hold[i]) implement(C, pose.hold[i], ha, pose.holdAng ? pose.holdAng[i] : -1.2, z + 0.2, g.hand + i, pose.ik || RK);
  };
  const AZ = pose.armZ || [];
  if (side) arm(0, AZ[0] != null ? AZ[0] : 1.2, g.armF);
  else if (back) { arm(0, AZ[0] != null ? AZ[0] : 6.5, g.armF); arm(1, AZ[1] != null ? AZ[1] : 6.5, g.armN); }
  // torso, skirt
  const T = body(C, look, pose, 5, g.body);
  if (pose.seatK && side) seat(C, look, pose, T, 5.2, g.body);
  else if (pose.seatK && back) seatAbove(C, look, pose, T, 5.2, g.body);
  skirt(C, look, pose, T, 5.5, g.skirt);
  // the cloak, over the shoulders
  if (look.cloak) cloak(C, look, pose, T, back ? 9 : 5.8, g.cloak);
  // arms in front (front view) and the near arm (profile)
  if (!side && !back) { arm(0, AZ[0] != null ? AZ[0] : 6.5, g.armF); arm(1, AZ[1] != null ? AZ[1] : 6.5, g.armN); }
  if (side) arm(1, AZ[1] != null ? AZ[1] : 8, g.armN);
  // neck and head
  const hz = pose.headZ != null ? pose.headZ : 10;
  C.limb(pose.neck, [lerp(pose.neck[0], pose.head[0], 0.55), lerp(pose.neck[1], pose.head[1], 0.55)], 1.25 * (pose.hs || 1), 1.25 * (pose.hs || 1), 'skin', hz - 0.5, g.face, (fx, fy, t, ex, ey, tone) => (t > 0.62 ? 1 : Math.min(tone, 2)));
  head(C, look, pose, hz, g.face, g.hair);
  if (look.beard) beardOn(C, look, pose, hz + 0.1, g.face);
  return C;
}
function hangingHair(C, look, pose, st, z, gr) {
  const HS = pose.hs || 1, HK = pose.hairK || 1, len = (st.loose || st.braid || st.tail || 0) * HS * HK; if (!len) return;
  const [hx, hy] = pose.head, fall = pose.hairFall || [0, 1], fl = Math.hypot(fall[0], fall[1]) || 1, fx0 = fall[0] / fl, fy0 = fall[1] / fl;
  const rot = pose.rot || 0;
  if (st.loose) {
    // a curtain from behind the head, as wide as the head, hanging down (gravity), tapering a little, waves at the edge
    const w = (6.2 + st.full * 0.4) * HS, nx = -fy0, ny = fx0;
    const top = [hx - fx0 * 1.5 * HS, hy - fy0 * 1.5 * HS];
    C.field([hx - 24, hy - 24, hx + 24, hy + 24], z, gr, (x, y) => {
      const rx = x - top[0], ry = y - top[1], a = rx * fx0 + ry * fy0, b = rx * nx + ry * ny;
      if (a < 0 || a > len) return null;
      const ww = w * (st.blunt ? 1 : lerp(1, 0.82, a / len)) + (st.wave ? 0.6 * Math.sin(a * 1.3) : 0);
      if (Math.abs(b) > ww) return null;
      if (!st.blunt && a > len - 1.5 && Math.abs(Math.sin(b * 1.6)) > 0.6) return null;       // (a ragged end)
      const k = (b / ww) * (C.flip ? 1 : -1);
      const shine = Math.abs(a - 3.2 - 0.12 * b * b) < 0.7 && Math.abs(b) < ww * 0.8;
      return { m: 'hair', t: a > len - 1.2 ? 1 : shine ? (Math.abs(Math.sin(b * 2.1)) < 0.4 ? 4 : 3) : Math.abs(Math.sin(b * 1.3 + a * 0.15)) < 0.2 ? 1 : k > 0.5 ? 3 : 2 };
    });
  }
  const tail = (st.braid || st.tail || 0) * HS * HK;
  if (tail) {
    // a braid or a tail: from the back of the head, hanging
    const view = pose.view, sideOff = view === 'side' ? -4.5 * HS : 0;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const base = [hx + sideOff * cs, hy + 2 * HS + sideOff * sn];
    const end = [base[0] + fx0 * tail, base[1] + fy0 * tail];
    if (view === 'front' && pose.braidFront !== false && st.braid) {
      // in front, a braid comes over one shoulder
      const b0 = [hx + 4.2 * HS, hy + 3 * HS], b1 = [b0[0] + fx0 * tail * 0.75 + 0.6, b0[1] + fy0 * tail * 0.75];
      C.limb(b0, b1, 1.4 * HS, 1.0 * HS, 'hair', 9.2, gr + 0.3, (x, y, t, ex, ey, tone) => Math.abs(Math.sin(t * tail * 1.6 + ex * 1.2)) < 0.35 ? 1 : tone);
      tie(C, look, st, b1, 9.3, gr + 0.4, HS);
      return;
    }
    C.limb(base, end, (st.braid ? 1.45 : 1.8) * HS, (st.braid ? 0.95 : 1.1) * HS, 'hair', view === 'back' ? 9.6 : 0.4, gr + 0.3, (x, y, t, ex, ey, tone) => st.braid && Math.abs(Math.sin(t * tail * 1.6 + ex * 1.2)) < 0.35 ? 1 : tone);
    tie(C, look, st, view === 'back' || view === 'side' ? [lerp(base[0], end[0], st.braid ? 0.92 : 0.12), lerp(base[1], end[1], st.braid ? 0.92 : 0.12)] : end, view === 'back' ? 9.7 : 0.5, gr + 0.4, HS);
  }
}
function tie(C, look, st, at, z, gr, hs) { if (st.tie) C.blob(at, 1.3 * (hs || 1), 1.0 * (hs || 1), 'ribbon', z, gr, null); }
function cloak(C, look, pose, T, z, gr) {
  // a short cape from the shoulders to the hips, open at the front
  const back = pose.view === 'back', side = pose.view === 'side';
  const n = T.n, w = (side ? 3.2 : 5.2) * (pose.w || 1);
  const bottom = [lerp(T.n[0], T.p[0], 1.05), lerp(T.n[1], T.p[1], 1.05)];
  const pts = [[n[0] - T.nx * w * 0.8, n[1] - T.ny * w * 0.8], [n[0] + T.nx * w * 0.8, n[1] + T.ny * w * 0.8],
    [bottom[0] + T.nx * (w + 1.4), bottom[1] + T.ny * (w + 1.4)], [bottom[0] - T.nx * (w + 1.4), bottom[1] - T.ny * (w + 1.4)]];
  C.poly(pts, 'cloak', z, gr, (x, y) => {
    const across = ((x - n[0]) * T.nx + (y - n[1]) * T.ny) / (w + 1.4);
    if (!back && !side && Math.abs(across) < 0.42) return null;     // (open at the front)
    if (side && across * (pose.facing || 1) > 0.25) return null;
    return Math.abs(Math.sin(across * 6)) < 0.2 ? 1 : across < -0.3 ? 3 : 2;
  });
}
function beardOn(C, look, pose, z, gr) {
  const [hx, hy] = pose.head, rot = pose.rot || 0, cs = Math.cos(rot), sn = Math.sin(rot), side = pose.view === 'side', hs = pose.hs || 1;
  if (pose.view === 'back') return;
  C.field([hx - 8, hy - 8, hx + 8, hy + 8], z, gr, (x, y) => {
    const dx = x - hx, dy = y - hy, u = (dx * cs + dy * sn) / hs, v = (-dx * sn + dy * cs) / hs;
    const inFace = side ? (u > -0.5 && u < 5.2 && v > 2.5 && v < 5.8) : (Math.abs(u) < 4.6 - Math.max(0, v - 3) * 0.9 && v > 2.4 && v < 5.9);
    if (!inFace) return null;
    if (look.beard === 'stubble') return (Math.floor(x * 7 + y * 3) % 3 === 0) ? null : { m: 'hair', t: 1 };
    return { m: 'hair', t: v > 4.8 ? 1 : 2 };
  });
}
// What's in a hand: a hairbrush, a spoon, a paddle, a belt (doubled), drawn along an angle from the grip.
function implement(C, k, at, ang, z, gr, K) {
  K = K || 1; const dx = Math.cos(ang), dy = Math.sin(ang), pt = d => [at[0] + dx * d * K, at[1] + dy * d * K];
  const lim = C.limb, blob = C.blob; C = Object.assign({}, C, { limb: (a, b, r0, r1, ...x) => lim(a, b, r0 * K, r1 * K, ...x), blob: (c, rx, ry, ...x) => blob(c, rx * K, ry * K, ...x) });
  if (k === 'hairbrush') { C.limb(pt(-0.5), pt(3.5), 0.7, 0.7, 'brush', z, gr); C.blob(pt(5.6), 2.1, 1.5, 'brush', z, gr, null, ang); }
  else if (k === 'spoon') { C.limb(pt(-0.5), pt(5), 0.55, 0.55, 'wood', z, gr); C.blob(pt(6.6), 1.6, 1.2, 'wood', z, gr, null, ang); }
  else if (k === 'paddle') { C.limb(pt(-0.5), pt(3), 0.75, 0.75, 'wood', z, gr); C.limb(pt(3.2), pt(8.5), 2.1, 2.1, 'wood', z, gr); }
  else if (k === 'belt') { C.limb(pt(-0.5), pt(8), 0.8, 0.8, 'leather', z, gr); C.limb([at[0] + 0.9 * K, at[1]], [at[0] + dx * 7.6 * K + 0.9 * K, at[1] + dy * 7.6 * K], 0.6, 0.6, 'leather', z - 0.01, gr); }
}

// ── The poses ──
// The standing skeleton, front view, in a 16 by 32 cell; the walk moves legs and arms; profile and back from the same numbers.
function stand(view, frame, look) {
  const male = look && look.sex === 'm', step = frame === 1 ? 1 : frame === 3 ? -1 : 0, bob = step ? -0.5 : 0;
  if (view === 'side') {
    const sw = step * 2.2;
    return {
      view, head: [8.4, 10.6 + bob], neck: [8, 16 + bob], pelvis: [8, 25.2 + bob], facing: -1,
      sh: [[8.2, 17.6 + bob], [7.6, 17.6 + bob]], el: [[8.2 - sw * 0.6, 21.5 + bob], [7.6 + sw * 0.6, 21.5 + bob]], ha: [[8.4 - sw, 25 + bob], [7.8 + sw, 25 + bob]],
      hip: [[8.2, 25 + bob], [7.8, 25 + bob]], kn: [[8 + sw * 0.7, 28 + bob * 0.5], [8 - sw * 0.7, 28 + bob * 0.5]], ft: [[8 + sw, 30.6], [8 - sw, 30.6]],
    };
  }
  const sw = step;
  return {
    view, head: [8, 10.6 + bob], neck: [8, 16 + bob], pelvis: [8, 25 + bob],
    sh: [[male ? 3.9 : 4.4, 17.8 + bob], [male ? 12.1 : 11.6, 17.8 + bob]], el: [[male ? 3.2 : 3.7, 21.4 + bob + sw * 0.5], [male ? 12.8 : 12.3, 21.4 + bob - sw * 0.5]],
    ha: [[male ? 3.3 : 3.8, 24.6 + bob + sw], [male ? 12.7 : 12.2, 24.6 + bob - sw]],
    hip: [[6.4, 25 + bob], [9.6, 25 + bob]], kn: [[6.3, 28 + bob * 0.5 - (sw > 0 ? 0.6 : 0)], [9.7, 28 + bob * 0.5 - (sw < 0 ? 0.6 : 0)]],
    ft: [[6.2, 30.6 - (sw > 0 ? 0.8 : 0)], [9.8, 30.6 - (sw < 0 ? 0.8 : 0)]],
  };
}


// ── Rigging: a pose from where the pelvis is, which way the torso leans, and where the hands and feet should be (two-bone reach) ──
// Two builds: the village's (a big head, a short body, Stardew's way) and the close view's (grown-up proportions, a smaller head).
const BUILDS = {
  world: { f: { torso: 9.2, headOff: 5.4, hs: 1, w: 1, r: 1, sh: 3.6, hip: 1.6, thigh: 3.1, shin: 2.8, upper: 3.6, fore: 3.3, hairK: 1 },
           m: { torso: 9.2, headOff: 5.4, hs: 1, w: 1, r: 1, sh: 4.1, hip: 1.65, thigh: 3.1, shin: 2.8, upper: 3.7, fore: 3.4, hairK: 1 } },
  scene: { f: { torso: 9.6, headOff: 4.7, hs: 0.8, w: 1, r: 1, sh: 3.6, hip: 1.6, thigh: 3.4, shin: 3.1, upper: 3.8, fore: 3.5, hairK: 1.1 },
           m: { torso: 9.8, headOff: 4.8, hs: 0.82, w: 1.05, r: 1.05, sh: 4.1, hip: 1.65, thigh: 3.5, shin: 3.2, upper: 3.9, fore: 3.6, hairK: 1.1 } },
  close: { f: { torso: 15, headOff: 4.1, hs: 0.66, w: 1.3, r: 1.28, sh: 4.9, hip: 2.3, thigh: 8.8, shin: 8.4, upper: 7.0, fore: 6.4, hairK: 1.6 },
           m: { torso: 16, headOff: 4.2, hs: 0.68, w: 1.36, r: 1.36, sh: 5.9, hip: 2.4, thigh: 9.4, shin: 9.0, upper: 7.6, fore: 6.9, hairK: 1.6 } },
};
const dir = a => [Math.cos(a), Math.sin(a)], add2 = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k];
// (the elbow or knee between a and the target t, on the side nearest a + hint)
function ik(a, t, l1, l2, hint) {
  let dx = t[0] - a[0], dy = t[1] - a[1], d = Math.hypot(dx, dy) || 1e-6;
  const reach = Math.min(d, l1 + l2 - 1e-3), ux = dx / d, uy = dy / d;
  const end = [a[0] + ux * reach, a[1] + uy * reach];
  const x = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const m = [a[0] + ux * x, a[1] + uy * x], e1 = [m[0] - uy * h, m[1] + ux * h], e2 = [m[0] + uy * h, m[1] - ux * h];
  const hp = add2(a, hint || [0, 0]);
  const pick = Math.hypot(e1[0] - hp[0], e1[1] - hp[1]) <= Math.hypot(e2[0] - hp[0], e2[1] - hp[1]) ? e1 : e2;
  return [pick, end];
}
function measures(look, build) { return BUILDS[build || 'world'][look && look.sex === 'm' ? 'm' : 'f']; }
// o: { view, flip, pelvis, torso (angle of pelvis → neck; upright is -π/2), tilt (the head's, from the torso), hands: [t, t], handHint: [h, h],
//   feet: [t, t], kneeHint: [h, h], knees: [k, k] (given, for foreshortened thighs), elbows: [e, e] (given) } + anything else for the pose
function rig(look, build, o) {
  const R = measures(look, build), side = o.view === 'side';
  const pelvis = o.pelvis, ta = o.torso == null ? -Math.PI / 2 : o.torso;
  const neck = add2(pelvis, dir(ta), R.torso), tilt = o.tilt || 0;
  const head = add2(neck, dir(ta + tilt), R.headOff), rot = ta + tilt + Math.PI / 2;
  const perp = dir(ta - Math.PI / 2), shBase = add2(neck, dir(ta + Math.PI), R.torso * 0.12);
  const sw = side ? 0.3 : R.sh, hw = side ? 0.25 : R.hip;
  const sh = [add2(shBase, perp, sw), add2(shBase, perp, -sw)], hip = [add2(pelvis, perp, hw), add2(pelvis, perp, -hw)];
  const arms = [0, 1].map(i => {
    const t = o.hands && o.hands[i];
    if (o.elbows && o.elbows[i] && t) return [o.elbows[i], t];
    if (!t) return [add2(sh[i], dir(ta + Math.PI + (i ? -0.12 : 0.12) * (side ? 0 : 1)), R.upper), add2(sh[i], dir(ta + Math.PI), R.upper + R.fore)];
    return ik(sh[i], t, R.upper, R.fore, (o.handHint && o.handHint[i]) || [side ? -1 : (i ? -1 : 1), 0.5]);
  });
  const legs = [0, 1].map(i => {
    const t = o.feet && o.feet[i];
    if (o.knees && o.knees[i] && t) return [o.knees[i], t];
    if (!t) return [add2(hip[i], dir(ta + Math.PI), R.thigh), add2(hip[i], dir(ta + Math.PI), R.thigh + R.shin)];
    return ik(hip[i], t, R.thigh, R.shin, (o.kneeHint && o.kneeHint[i]) || [1, 0]);
  });
  return Object.assign({}, o, {
    head, rot: o.rot != null ? o.rot : rot, neck, pelvis, sh, el: arms.map(a => a[0]), ha: arms.map(a => a[1]), hip, kn: legs.map(l => l[0]), ft: legs.map(l => l[1]),
    hs: R.hs, w: R.w, r: R.r, hairK: R.hairK, ik: R.r, R,
  });
}

// The seat, for someone lying across a lap or bent over: its roundness, lit toward its top, a fold where it meets the thighs; in whatever
// covers it (trousers, the skirt, their underthings: a waistband and leg lines), or bare, coloured where it's been spanked.
function seat(C, look, pose, T, z, g) {
  const male = look.sex === 'm', kind = T.kind, cl = pose.clothes || {}, BW = pose.w || 1, SK = pose.seatK || 1, facing = pose.facing || 1;
  const rear = [-T.nx * facing, -T.ny * facing];
  const c = [T.p[0] - T.ax * T.len * 0.06 + rear[0] * BW * (male ? 0.5 : 0.75) * SK, T.p[1] - T.ay * T.len * 0.06 + rear[1] * BW * (male ? 0.5 : 0.75) * SK];
  const rx = BW * (male ? 2.7 : 3.1) * Math.min(SK, 1.25), ry = BW * (male ? 2.3 : 2.75) * Math.min(SK, 1.25), rot = Math.atan2(T.ay, T.ax);
  const bare = (cl.down || cl.up) && cl.bare, under = (cl.down || cl.up) && !cl.bare;
  const m = bare ? 'skin' : under ? 'under' : kind === 'trousers' ? 'bottom' : 'skirt';
  if (m === 'skirt') return;   // (a skirt over it falls as the skirt does)
  const red = bare ? (pose.red || 0) : 0;
  C.blob(c, rx, ry, m, z, g, (u, v, tone, fx, fy) => {
    // u along the body (toward the legs is +), v across it (toward its back is − for the rear side as drawn)
    const along = u, up = -(v * (rear[0] * -Math.sin(rot) + rear[1] * Math.cos(rot)) >= 0 ? 1 : -1);
    const out = (fx - c[0]) * rear[0] + (fy - c[1]) * rear[1];
    if (out < -ry * 0.35) return null;                          // (only the part that stands proud of the body)
    if (under && C.fine) {
      if (along < -0.72) return { m: 'under', t: 1 };            // (the waistband)
      if (along > 0.78) return { m: 'under', t: 1 };             // (where they end on the leg)
    }
    if (C.fine && along > 0.84 && out > -0.2) return { m, t: 1, r: red * 0.6 };   // (the fold under it)
    const k = C.lit(u * Math.cos(rot) - v * Math.sin(rot), u * Math.sin(rot) + v * Math.cos(rot)) * 0.6 + (out / ry) * 0.55;
    void up;
    const cen = 1 - Math.min(1, Math.hypot(u * 0.9, (out / ry - 0.55) * 1.2));
    return { m, t: C.tone(k, Math.round(fx * C.s), Math.round(fy * C.s), 0.6), r: red * (0.55 + 0.55 * cen) };
  }, rot);
}
// The seat seen from above (they're face down): two rounded cheeks either side of the cleft, lit toward the light, coloured where spanked.
function seatAbove(C, look, pose, T, z, g) {
  const male = look.sex === 'm', cl = pose.clothes || {}, BW = pose.w || 1, SK = Math.min(pose.seatK || 1, 1.3);
  const bare = (cl.down || cl.up) && cl.bare, under = (cl.down || cl.up) && !cl.bare, kind = T.kind;
  const m = bare ? 'skin' : under ? 'under' : kind === 'trousers' ? 'bottom' : null;
  if (!m) return;
  const red = bare ? (pose.red || 0) : 0, rot = Math.atan2(T.ay, T.ax);
  const c0 = [T.p[0] - T.ax * T.len * 0.1, T.p[1] - T.ay * T.len * 0.1];
  for (const side of [-1, 1]) {
    const c = [c0[0] + T.nx * side * BW * 1.45 * SK, c0[1] + T.ny * side * BW * 1.45 * SK];
    C.blob(c, BW * (male ? 2.2 : 2.5) * SK, BW * (male ? 1.75 : 2.0) * SK, m, z + (side > 0 ? 0.01 : 0), g, (u, v, tone, fx, fy) => {
      const px = Math.round(fx * C.s), py = Math.round(fy * C.s);
      if (under && C.fine && u < -0.75) return { m, t: 1 };
      const k = C.lit(u * Math.cos(rot) - v * Math.sin(rot), u * Math.sin(rot) + v * Math.cos(rot));
      const inner = v * side < -0.82;                        // (toward the cleft)
      return { m, t: inner && C.fine ? 1 : C.tone(k * 0.9 + 0.15, px, py, 0.6), r: red * (0.6 + 0.5 * (1 - Math.min(1, Math.hypot(u, v)))) };
    }, rot);
  }
}
const lerp2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
// A hand. At village scale a dab of skin; finer, a palm and fingers (open and flat, or curled round what it holds, or hanging loose),
// with the lines between the fingers drawn in.
function hand(C, pose, i, el, ha, aR, z, gr) {
  if (!C.fine) { C.blob(ha, aR + 0.15, aR + 0.15, 'skin', z, gr, null); return; }
  const d = [ha[0] - el[0], ha[1] - el[1]], dl = Math.hypot(d[0], d[1]) || 1, ux = d[0] / dl, uy = d[1] / dl, vx = -uy, vy = ux;
  const holds = pose.hold && pose.hold[i], open = pose.handOpen ? pose.handOpen[i] : !holds;
  const L = aR * 1.9, palm = [ha[0] + ux * L * 0.22, ha[1] + uy * L * 0.22];
  // the palm, a little wider than the wrist
  C.blob(palm, L * 0.36, aR * 0.98, 'skin', z, gr, null, Math.atan2(uy, ux));
  if (!open) { C.blob([palm[0] + ux * L * 0.28, palm[1] + uy * L * 0.28], L * 0.26, aR * 0.86, 'skin', z + 0.01, gr, (u, v, tone) => (Math.abs(Math.sin(v * 4.6)) < 0.25 && u > -0.2 ? 1 : tone), Math.atan2(uy, ux)); return; }
  // four fingers, fanned a little, and the thumb off the side
  for (let f = 0; f < 4; f++) {
    const off = (f - 1.5) * aR * 0.46, spread = (f - 1.5) * 0.07, fx = ux + vx * spread, fy = uy + vy * spread;
    const base = [palm[0] + ux * L * 0.3 + vx * off, palm[1] + uy * L * 0.3 + vy * off], len = L * (f === 0 || f === 3 ? 0.42 : 0.5);
    C.limb(base, [base[0] + fx * len, base[1] + fy * len], aR * 0.24, aR * 0.2, 'skin', z + 0.02 + f * 0.001, gr, (px, py, t, ex, ey, tone) => (Math.abs(ex * vx + ey * vy) > 0.72 ? 1 : tone));
  }
  const ts = [palm[0] - ux * L * 0.05 + vx * aR * 0.95, palm[1] - uy * L * 0.05 + vy * aR * 0.95];
  C.limb(ts, [ts[0] + (ux * 0.7 + vx * 0.7) * L * 0.36, ts[1] + (uy * 0.7 + vy * 0.7) * L * 0.36], aR * 0.27, aR * 0.22, 'skin', z + 0.03, gr);
}

// ── Paint one figure into its own cell ──
function paint(look, pose, o) {
  o = o || {}; const s = o.s || 1, w = (o.w || 16) * s, h = (o.h || 32) * s;
  const B = buffer(w, h);
  layer(B, look, pose, { s, ox: (o.ox || 0) * s, oy: (o.oy || 0) * s, W: pose.W || 16 });
  return B.resolve();
}

// The village sheet: 64 by 128, frames across, rows down, up, right, left (as the renderer expects).
const SHEETS = new Map();
function sheet(look) {
  const key = JSON.stringify(look); if (SHEETS.has(key)) return SHEETS.get(key);
  const p = P.make(64, 128), ROWS = { down: 0, up: 1, right: 2, left: 3 };
  for (let i = 0; i < 4; i++) {
    p.draw(paint(look, stand('front', i, look)), i * 16, 0);
    p.draw(paint(look, stand('back', i, look)), i * 16, 32);
    const sd = stand('side', i, look);
    p.draw(paint(look, Object.assign({}, sd, { flip: false })), i * 16, 64);
    p.draw(paint(look, Object.assign({}, sd, { flip: true })), i * 16, 96);
  }
  const s = { img: p.canvas(), frame: (dir, i) => [(i % 4) * 16, ROWS[dir] * 32] };
  SHEETS.set(key, s); return s;
}

// Loose parts in someone's colours, for pictures that aren't a whole figure (the close view from above: your thighs and your arms)
function parts(B, look, fn, o) {
  const M = materials(look), C = Ctx(B, M, Object.assign({ W: (o && o.W) || 16 }, o || {}));
  fn(C, { hand: (pose, i, el, ha, aR, z, gr) => hand(C, pose, i, el, ha, aR, z, gr), implement: (k, at, ang, z, gr, K) => implement(C, k, at, ang, z, gr, K) });
}
root.Figure = { paint, layer, parts, buffer, materials, sheet, stand, rig, ik, measures, BUILDS, STYLES, FACES, implement };
})(typeof window !== 'undefined' ? window : globalThis);
