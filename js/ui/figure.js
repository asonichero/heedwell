// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/ui/figure.js).
// Subbi: the sub's portrait, for conversations and the spanking scene: 48×48, head and shoulders, with a face for every expression the talks
// and the correction name. Built from shapes and finished by js/ui/pix.js. Also the swatches the creator offers. (In the room they're drawn
// by js/ui/avatar.js.)
//
//   Figure.portrait(look, { body, expr, blush, eyes }) → { w, h, data } · Figure.paint(P, look, opts) (into a buffer) · Figure.EXPR · Figure.HAIR · Figure.SKIN, HAIRS, EYES, CLOTH (swatches)
(function (root) {
'use strict';
const Pix = root.Pix || require('./pix.js');
// ── Swatches for the creator ──
const SKIN = ['#f6d7c3', '#eec1a0', '#e0a989', '#c98d68', '#a86f4c', '#8a5638', '#6b3f28', '#4e2c1d'];
const HAIRS = ['#2a201c', '#4a3022', '#6e4a30', '#9a6a3e', '#c89a5a', '#e3c58a', '#a83a2a', '#d8d2c8', '#8a8a92', '#3a3a6a', '#7a3a7a', '#3a7a6a'];
const EYES = ['#4a3020', '#6a4a2a', '#3a5a8a', '#4a7a5a', '#6a6a7a', '#2a2a2a'];
const CLOTH = ['#e8e2d6', '#d8b8a0', '#c85a5a', '#e0904a', '#e8c85a', '#7aa85a', '#4a8a7a', '#5a8ac8', '#3d4a73', '#7a5aa8', '#c87aa8', '#5a4a42', '#3a3a3e', '#8a8a8a'];
const HAIR = ['short', 'bob', 'long', 'ponytail'];
const TOPS = ['tee', 'long'], BOTTOMS = ['trousers', 'shorts', 'skirt'];

// ── Materials ──
const ID = { hairBack: 1, skinFar: 2, sleeveFar: 3, bottomsFar: 4, shoesFar: 5, neck: 6, skin: 7, under: 8, bottoms2: 9, bottoms: 10, shoes2: 11, shoes: 12,
  top: 13, skinNear: 14, sleeve: 15, hair: 16, eye: 17, lid: 18, mouth: 19, blush: 20, white: 21, iris: 22, pupil: 23, brow: 24, teeth: 25, tear: 26, nose: 27, lip: 28, shine: 29, face: 30 };
const cache = new Map();
function mats(L) {
  const key = [L.skin, L.hair, L.eyes, L.top, L.bottoms, L.shoes].join();
  if (cache.has(key)) return cache.get(key);
  const sk = Pix.mulRamp(L.skin), hr = Pix.ramp(L.hair, { light: 0.25 }), ey = Pix.ramp(L.eyes);
  const flat = (c, o) => Pix.mat({ o: c, d: c, b: c, l: c }, Object.assign({ flat: true, z: 30 }, o || {}));
  const M = [];
  M[ID.hairBack] = Pix.mat(hr, { z: 0.5, shade: 2 });
  M[ID.skinFar] = Pix.mat(Pix.mulRamp(Pix.hex(sk.d)), { z: 2, inner: false });
  M[ID.sleeveFar] = Pix.mat(Pix.ramp(Pix.hex(Pix.ramp(L.top).d)), { z: 3 });
  M[ID.bottomsFar] = Pix.mat(Pix.ramp(Pix.hex(Pix.ramp(L.bottoms).d)), { z: 4 });
  M[ID.shoesFar] = Pix.mat(Pix.ramp(Pix.hex(Pix.ramp(L.shoes).d)), { z: 5 });
  M[ID.neck] = Pix.mat(sk, { z: 6 });
  M[ID.face] = Pix.mat({ o: Pix.mix(sk.o, sk.d, 0.45), d: sk.d, b: sk.b, l: sk.l }, { z: 7, shade: 0, cast: true });
  M[ID.skin] = Pix.mat(sk, { z: 7, cast: true });
  M[ID.under] = Pix.mat('#e8e2e8', { z: 8 });
  M[ID.bottoms2] = Pix.mat(L.bottoms, { z: 9 });
  M[ID.bottoms] = Pix.mat(L.bottoms, { z: 10 });
  M[ID.shoes2] = Pix.mat(L.shoes, { z: 11 });
  M[ID.shoes] = Pix.mat(L.shoes, { z: 12 });
  M[ID.top] = Pix.mat(L.top, { z: 13, cast: true });
  M[ID.skinNear] = Pix.mat(sk, { z: 14, inner: false });
  M[ID.sleeve] = Pix.mat(L.top, { z: 15 });
  M[ID.hair] = Pix.mat(hr, { z: 16, light: true, cast: true });
  M[ID.eye] = flat(Pix.mix(Pix.rgb(L.eyes), [20, 12, 16], 0.6));
  M[ID.lid] = flat(sk.d); M[ID.nose] = flat(Pix.mix(sk.b, sk.d, 0.7));
  M[ID.mouth] = flat(Pix.mix(sk.o, [150, 50, 60], 0.35)); M[ID.lip] = flat(Pix.mix(sk.d, [200, 90, 100], 0.3));
  M[ID.blush] = flat(Pix.mix(sk.b, [235, 110, 120], 0.45));
  M[ID.white] = flat([246, 242, 238]); M[ID.iris] = flat(ey.b); M[ID.pupil] = flat(Pix.mix(ey.o, [10, 8, 12], 0.5)); M[ID.shine] = flat([255, 255, 255]);
  M[ID.brow] = flat(Pix.mix(hr.o, hr.d, 0.3)); M[ID.teeth] = flat([248, 244, 236]); M[ID.tear] = flat([170, 214, 240]);
  cache.set(key, M); if (cache.size > 40) cache.delete(cache.keys().next().value);
  return M;
}
const LOOK = { skin: SKIN[1], hair: HAIRS[2], hairStyle: 'long', eyes: EYES[0], top: '#5a8ac8', bottoms: '#3d4a73', shoes: '#5a4a42', topStyle: 'tee', bottomsStyle: 'trousers' };
const lookOf = l => Object.assign({}, LOOK, l || {});
// ═══ Their portrait ═══
// Each expression: eyes, brows, mouth, and blush and tears on top. Thorn's correction faces (calm, wince, gritted, teary, crying, shy, pout,
// defiant), the talks' (sad, concerned, wistful, soft, tender), the room's (happy, neutral, sleepy, sulk, smug, surprised), and a cuddle's
// (content: eyes closed, smiling; kiss: eyes closed, pink).
const EXPR = {
  neutral: { eyes: 'open', brows: 'flat', mouth: 'flat' }, calm: { eyes: 'open', brows: 'flat', mouth: 'flat' },
  happy: { eyes: 'happy', brows: 'raised', mouth: 'grin' }, soft: { eyes: 'half', brows: 'flat', mouth: 'smile' },
  tender: { eyes: 'half', brows: 'worried', mouth: 'smile', blush: 1 }, shy: { eyes: 'down', brows: 'worried', mouth: 'small', blush: 2 },
  sad: { eyes: 'down', brows: 'worried', mouth: 'frown' }, concerned: { eyes: 'open', brows: 'worried', mouth: 'flat' },
  wistful: { eyes: 'half', brows: 'worried', mouth: 'small' }, teary: { eyes: 'teary', brows: 'worried', mouth: 'frown', tears: 1 },
  crying: { eyes: 'squeezed', brows: 'worried', mouth: 'cry', tears: 2, blush: 1 }, wince: { eyes: 'squint', brows: 'knit', mouth: 'o' },
  gritted: { eyes: 'squint', brows: 'knit', mouth: 'gritted' }, pout: { eyes: 'side', brows: 'cross', mouth: 'pout', blush: 1 },
  defiant: { eyes: 'narrow', brows: 'cross', mouth: 'smirk' }, smug: { eyes: 'narrow', brows: 'raised', mouth: 'smirk' },
  surprised: { eyes: 'wide', brows: 'raised', mouth: 'o' }, sleepy: { eyes: 'closed', brows: 'flat', mouth: 'small' },
  sulk: { eyes: 'side', brows: 'cross', mouth: 'pout' }, hurt: { eyes: 'teary', brows: 'worried', mouth: 'flat' },
  content: { eyes: 'closed', brows: 'flat', mouth: 'smile' }, kiss: { eyes: 'closed', brows: 'worried', mouth: 'small', blush: 2 },
};
function portrait(look, o) {
  const L = lookOf(look), P = Pix.buffer(48, 48);
  paint(P, L, o);
  return { w: 48, h: 48, data: Pix.render(P, mats(L)) };
}
// (the portrait, drawn into a buffer: its own, or a bigger picture's, moved into place (js/ui/cuddle.js). eyes: just the eyes, as a blink;
// bust: false, no neck and shoulders (the picture draws its own); head: [dx, dy], the head moved off its shoulders a little, leaning)
function paint(P, L, o) {
  const opt = o || {}, m = opt.body === 'm', E = Object.assign({}, EXPR[opt.expr] || EXPR.neutral);
  if (opt.blush != null) E.blush = Math.max(E.blush || 0, opt.blush);
  if (opt.eyes) E.eyes = opt.eyes;
  const B = P; if (opt.head) P = Pix.shift(P, opt.head[0], opt.head[1]);
  portraitHairBack(P, L, m);
  // shoulders and neck
  if (opt.bust !== false) {
    const sh = m ? [[3, 48], [5, 41.5], [13, 38.2], [19.5, 37.6], [28.5, 37.6], [35, 38.2], [43, 41.5], [45, 48]] : [[7, 48], [9, 41.5], [15.5, 38.6], [20, 38], [28, 38], [32.5, 38.6], [39, 41.5], [41, 48]];
    B.rect(m ? 18.5 : 19.5, 29, m ? 11 : 9, 11, ID.neck);
    B.poly(sh, ID.top);
    if (L.topStyle !== 'long') B.ellipse(24, 37.6, m ? 4.6 : 4.4, 2.8, ID.neck, { clip: [0, 37.2, 48, 48] });
    else B.ellipse(24, 37.4, 3.6, 1.6, ID.neck, { clip: [0, 37.2, 48, 48] });
  }
  // head
  P.ellipse(13.7, 24, 1.9, 2.8, ID.skin); P.ellipse(34.3, 24, 1.9, 2.8, ID.skin);
  P.ellipse(24, 21.5, m ? 10.6 : 10.1, 12, ID.skin, { clip: [0, 0, 48, 23] });
  P.poly(m ? [[13.4, 22], [14.4, 29.5], [18, 33.8], [24, 35.2], [30, 33.8], [33.6, 29.5], [34.6, 22]] : [[13.9, 22], [15.3, 29], [19.6, 33.6], [24, 34.8], [28.4, 33.6], [32.7, 29], [34.1, 22]], ID.skin);
  face(P, E, m);
  portraitHair(P, L, m);
}
function face(P, E, m) {
  const lx = 19.5, rx = 28.5, ey = 23.5;
  // brows
  const bw = m ? 2 : 1, brow = (x0, y0, x1, y1) => { P.line(x0, y0, x1, y1, ID.brow); if (bw > 1) P.line(x0, y0 - 1, x1, y1 - 1, ID.brow); };
  const B = { flat: [19.6, 19.2], raised: [18.4, 18], worried: [19.8, 18.2], knit: [18.4, 20.6], cross: [18.6, 20.2] }[E.brows] || [19.6, 19.2];
  brow(16.5, B[0], 21.5, B[1]); brow(31.5, B[0], 26.5, B[1]);
  // eyes
  for (const [cx, s] of [[lx, -1], [rx, 1]]) eye(P, E.eyes, cx, ey, s);
  // nose
  P.px(24, 26.6, ID.nose); P.px(25, 27.6, ID.nose); P.px(23, 28, ID.nose);
  // mouth
  const my = 30.5;
  switch (E.mouth) {
    case 'smile': P.line(22, my, 26, my, ID.mouth); P.px(21, my - 1, ID.mouth); P.px(27, my - 1, ID.mouth); break;
    case 'grin': P.rect(21, my - 1, 7, 2, ID.mouth); P.rect(22, my - 1, 5, 1, ID.teeth); P.px(20, my - 2, ID.mouth); P.px(28, my - 2, ID.mouth); P.rect(22, my + 1, 5, 1, ID.lip); break;
    case 'small': P.line(23, my, 25, my, ID.mouth); break;
    case 'frown': P.line(22, my, 26, my, ID.mouth); P.px(21, my + 1, ID.mouth); P.px(27, my + 1, ID.mouth); break;
    case 'o': P.ellipse(24.5, my + 0.5, 1.6, 1.7, ID.mouth); break;
    case 'gritted': P.rect(20, my - 1, 9, 3, ID.mouth); P.rect(21, my - 1, 7, 2, ID.teeth); P.line(21, my, 27, my, ID.lid); break;
    case 'pout': P.line(23, my, 25, my, ID.mouth); P.line(23, my + 1, 25, my + 1, ID.lip); break;
    case 'smirk': P.line(22, my, 25, my, ID.mouth); P.px(26, my - 1, ID.mouth); P.px(27, my - 2, ID.mouth); break;
    case 'cry': P.ellipse(24.5, my + 0.6, 3, 1.9, ID.mouth); P.rect(22, my + 1.6, 5, 1, ID.lip); break;
    default: P.line(22, my, 26, my, ID.mouth);
  }
  // blush and tears
  if (E.blush) for (const cx of [17.5, 30.5]) for (let y = 26; y <= 27; y++) for (let x = Math.floor(cx - 2); x <= cx + 2; x++) if (E.blush > 1 || (x + y) % 2 === 0) P.px(x, y, ID.blush);
  if (E.tears) for (const x of [18, 30]) { const n = E.tears > 1 ? 7 : 2; for (let k = 0; k < n; k++) P.px(x + (k > 3 ? (x < 24 ? -1 : 1) : 0), 25.6 + k, ID.tear); }
}
function eye(P, kind, cx, cy, s) {
  const x0 = Math.round(cx - 2), lid = (y, a, b) => P.line(x0 + a, y, x0 + b, y, ID.pupil);
  switch (kind) {
    case 'closed': P.line(x0, cy, x0 + 3, cy, ID.pupil); P.px(x0 - 1, cy - 1, ID.pupil); return;
    case 'happy': P.line(x0, cy - 1, x0 + 3, cy - 1, ID.pupil); P.px(x0 - 1, cy, ID.pupil); P.px(x0 + 4, cy, ID.pupil); return;
    case 'squeezed': if (s < 0) { P.line(x0, cy - 1, x0 + 3, cy, ID.pupil); P.line(x0, cy + 1, x0 + 3, cy, ID.pupil); } else { P.line(x0 + 3, cy - 1, x0, cy, ID.pupil); P.line(x0 + 3, cy + 1, x0, cy, ID.pupil); } return;
    case 'squint': P.line(x0, cy, x0 + 3, cy, ID.pupil); P.rect(x0 + 1, cy + 0.5, 2, 1, ID.iris); P.line(x0, cy + 1.5, x0 + 3, cy + 1.5, ID.lid); return;
  }
  const wide = kind === 'wide', h = wide ? 4 : 3;
  P.rect(x0, cy - 1, 4, h, ID.white);
  const ix = kind === 'side' ? x0 + (s > 0 ? 2 : 1) + (s > 0 ? 0 : 0) : x0 + 1, iy = kind === 'down' ? cy : cy - 1;
  P.rect(ix, iy, 2, Math.min(h, kind === 'down' ? 2 : 3), ID.iris); P.px(ix + (s > 0 ? 0 : 1), iy + 1, ID.pupil);
  if (kind !== 'down' && kind !== 'narrow' && kind !== 'half') P.px(ix, iy, ID.shine);
  lid(cy - 2, -1, 4);
  if (kind === 'half' || kind === 'narrow' || kind === 'down') P.rect(x0, cy - 1, 4, kind === 'narrow' ? 1.5 : 1, ID.lid);
  if (kind === 'teary') { P.px(x0 + (s < 0 ? 0 : 3), cy + 1, ID.tear); P.px(ix + 1, iy + 1, ID.shine); }
}
function portraitHairBack(P, L, m) {
  const s = L.hairStyle, H = ID.hairBack;
  if (s === 'bob') P.ellipse(24, 22.5, 13.8, 13.6, H, { clip: [0, 0, 48, 34] });
  if (s === 'long') { P.ellipse(24, 23, 14.4, 15, H); P.rect(9.6, 23, 28.8, 25, H); }
  if (s === 'ponytail') P.capsule(36, 15, 38.4, 33, 3.6, 2.4, H);
}
function portraitHair(P, L, m) {
  const s = L.hairStyle, H = ID.hair;
  // (shaved: close to the head, the crown only; yours, in a cuddle (js/ui/cuddle.js))
  if (s === 'shaved') { P.ellipse(24, 20.2, m ? 11 : 10.6, 11.6, H, { clip: [0, 0, 48, 13.6] }); P.rect(13.2, 13, 1.6, 4, H); P.rect(33.2, 13, 1.6, 4, H); return; }
  // the crown
  if (s !== 'ponytail') P.ellipse(24, 19.6, m ? 11.6 : 11.1, 11.4, H, { clip: [0, 0, 48, 15.6] });
  if (s === 'short') {
    P.rect(12.8, 13, 2.6, 8, H); P.rect(32.6, 13, 2.6, 8, H);
    P.poly([[13, 13], [31, 10], [35, 15.5], [29, 15.6], [26, 17.6], [22, 16.6], [17.5, 18], [14, 17]], H);
  } else if (s === 'bob' || s === 'long') {
    P.poly([[12.4, 14], [17, 14], [17.4, 26], [16, 32.5], [12.2, 33.5], [11.4, 24]], H);
    P.poly([[35.6, 14], [31, 14], [30.6, 26], [32, 32.5], [35.8, 33.5], [36.6, 24]], H);
    P.poly([[13, 12], [35, 12], [34, 16.6], [30.5, 18], [28, 16.4], [24.5, 18.4], [21, 16.4], [17, 18.6], [14, 17]], H);
    if (s === 'long') { P.poly([[11.4, 30], [16.4, 30], [17.6, 41], [15.6, 47.5], [10.2, 47], [10.4, 38]], H); P.poly([[36.6, 30], [31.6, 30], [30.4, 41], [32.4, 47.5], [37.8, 47], [37.6, 38]], H); }
  } else {
    P.ellipse(24, 19.6, m ? 11.6 : 11.1, 11.4, H, { clip: [0, 0, 48, 13.4] });
    P.rect(12.8, 13, 2.2, 6, H); P.rect(33, 13, 2.2, 6, H); P.px(15, 13, H); P.px(32, 13, H);
    P.rect(35, 13.4, 2, 2, ID.brow);
  }
}

const api = { portrait, paint, EXPR, HAIR, TOPS, BOTTOMS, SKIN, HAIRS, EYES, CLOTH, LOOK, ID, mats, lookOf };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Figure = api;
})(typeof window !== 'undefined' ? window : globalThis);
