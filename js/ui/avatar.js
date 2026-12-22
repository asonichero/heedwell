// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/ui/avatar.js).
// Subbi: the sub in the room, drawn the way Habbo's avatars are: hand-drawn parts (head, torso, arms, legs, shoes, hair, a skirt) laid over one
// another and coloured from their look, each part outlined dark against what's behind it, with one shade on the side away from the light.
// Three-quarter views: facing you (and to the right) or facing away (and to the right), mirrored for the left; and, sat sideways on a chair
// or the sofa, the body side on, in profile (the face still three-quarters, turned the way they face). Habbo's big head and short
// legs, for a face you can read and a figure that's compact, but an adult's all the same: about 3½ heads, eyes at the middle of the head, a
// jaw (squarer for a man's), shoulders, a waist, and hips.
//
//   Avatar.draw(look, { body: 'f'|'m', facing: 'front'|'back'|'side' (side: sitting only), pose: 'stand'|'walk'|'sit'|'floor', frame, eyes:
//   'open'|'closed', blush, flip, arms?, bare?, peek? })
//   (in the corner, from behind, standing: arms 'head', their hands on their head, the elbows out; 'nape', slipped down to the back of their
//   neck; 'rub', one hand down rubbing their seat (frame: where it is). bare: their bottoms and underwear lowered, bunched above the knees (a
//   skirt tucked up), the seat bare, as red as bare (0–1) says, a touch of pink at 0. peek: a look back over their shoulder, the face turned)
//   → { w, h, data, ax, ay } (ax, ay: where their feet are, to stand them on a spot) · Avatar.W · Avatar.H · Avatar.HEAD (where the head is)
//   · Avatar.tall(body, pose): how many rows taller than Avatar.H the figure is (a man's: drawn as a woman's is, then lengthened)
//
// To scale with the room (3 cm a pixel, the door 1.9 m): a woman stands 53 pixels, about 1.6 m; a man 59, about 1.77 m. His figure's drawn
// on the same frame as hers, then rows are repeated, between the shoulders and the waist and down the legs, where nothing crosses them;
// sat down, only his body's longer, so a chair's seat meets him where it meets her.
(function (root) {
'use strict';
const Pix = root.Pix || require('./pix.js');
const W = 28, H = 58, AX = 14, AY = 55;
// (where things go, standing: the head's top-left, the neck, the torso's top, the legs' top, the feet)
const HX = 6, HY = 5, NECK = 19, TORSO = 21, LEGS = 37, FEET = 52;
const HEAD = { x: HX - 1, y: HY - 2, w: 17, h: 17 };
// (a man's extra rows, by pose: which rows of the frame are drawn twice. Standing or walking, two in the body, below the sleeve's seam and
// above the hem, four in the legs, clear of a skirt's hem and shorts' cuffs; sat on a chair, two in the body, the legs as they are; on the
// floor, two in the body)
const LONGER = { stand: [25, 30, 39, 44, 47, 49], walk: [25, 30, 39, 44, 47, 49], sit: [31, 35], floor: [38, 42] };
const LONGER_SIDE = [30, 33];
const tall = (body, pose) => (body === 'm' ? (LONGER[pose] || LONGER.stand).length : 0);

// ── The parts: '.' nothing, 'x' the part's colour, 'X' its shade, 'l' its light, 'o' its outline ──
const T = {
  // (the head from the front, turned to the right: the face on the right, the ear on the left; a softer jaw and a squarer one)
  headF: [
    '.....xxxxx.....',
    '...xxxxxxxxx...',
    '..xxxxxxxxxxx..',
    '.xxxxxxxxxxxxx.',
    '.xxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'xXXxxxxxxxxxxxx',
    'xXXxxxxxxxxxxxx',
    'xxXxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxx.',
    '..xxxxxxxxxxxx.',
    '...XXxxxxxxxx..',
    '.....XXXXXXX...',
  ],
  headM: [
    '.....xxxxx.....',
    '...xxxxxxxxx...',
    '..xxxxxxxxxxx..',
    '.xxxxxxxxxxxxx.',
    '.xxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'xXXxxxxxxxxxxxx',
    'xXXxxxxxxxxxxxx',
    'xxXxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxx',
    '.xxxxxxxxxxxxxx',
    '..XXxxxxxxxxxx.',
    '....XXXXXXXXXX.',
  ],
  headB: [
    '.....xxxxx.....',
    '...xxxxxxxxx...',
    '..xxxxxxxxxxx..',
    '.xxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxXXx',
    'xxxxxxxxxxxxXXx',
    'xxxxxxxxxxxxxXx',
    '.xxxxxxxxxxxxx.',
    '.xxxxxxxxxxxxx.',
    '..xxxxxxxxxxx..',
    '...xxxxxxxxx...',
    '.....xxxxx.....',
  ],
  neck: ['xxxx', 'XXXX', 'XXXX'],
  // (the torso: the top to row 10, then the hips in the bottoms)
  torsoF: [
    '...xxxxxxxx...',
    '.xxxxxxxxxxxx.',
    'xxxxxxxxxxxxxX',
    'xxxxxxxxxxxxxX',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
    '.xxxxxxxxxxxX.',
    '.xxxxxxxxxxxX.',
    '..xxxxxxxxxX..',
    '..xxxxxxxxxX..',
    '.xxxxxxxxxxXX.',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
  ],
  torsoM: [
    '..xxxxxxxxxx..',
    '.xxxxxxxxxxxx.',
    'xxxxxxxxxxxxxX',
    'xxxxxxxxxxxxxX',
    'xxxxxxxxxxxxxX',
    'xxxxxxxxxxxxxX',
    '.xxxxxxxxxxxX.',
    '.xxxxxxxxxxxX.',
    '..xxxxxxxxxX..',
    '..xxxxxxxxxX..',
    '.xxxxxxxxxxXX.',
    '.xxxxxxxxxxXX.',
    '.xxxxxxxxxxXX.',
    '.xxxxxxxxxxXX.',
    '.xxxxxxxxxxXX.',
    '.xxxxxxxxxxXX.',
  ],
  // (an arm hanging: shoulder, upper arm to the elbow at row 6, forearm, hand from row 13)
  arm: [
    '.xx.',
    'xxxx',
    'xxxX',
    'xxxX',
    'xxxX',
    'xxxX',
    'xxXX',
    'xxX.',
    'xxX.',
    'xxX.',
    'xxX.',
    'xxX.',
    'xxX.',
    'xxxx',
    'xxxX',
    '.xX.',
  ],
  // (a leg: thigh to row 7, knee, calf; the foot's drawn with the shoes)
  leg: [
    'xxxxxX',
    'xxxxxX',
    'xxxxxX',
    'xxxxX.',
    'xxxxX.',
    'xxxxX.',
    'xxxxX.',
    '.xxxX.',
    '.xxxX.',
    '.xxxX.',
    '.xxxX.',
    '.xxX..',
    '.xxX..',
    '.xxX..',
    '.xxX..',
    '.xxX..',
  ],
  footF: ['xxxx..', 'xxxxx.', 'xxxxxx', 'XXXXXX'],
  footB: ['xxxx', 'xxxx', 'XXXX'],
  skirt: [
    '..xxxxxxxxxx..',
    '.xxxxxxxxxxxX.',
    '.xxxxxxxxxxxX.',
    '.xxxxxxxxxxxX.',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
    'xxxxxxxxxxxxXX',
    'xxxXxxxxXxxxXX',
    'xxXxxxxXxxxXXX',
    'XXXXXXXXXXXXXX',
  ],
  // (sitting, from the front: the thighs come toward you, the shins drop)
  thighNear: [
    'xxxxxxxxxx...',
    'xxxxxxxxxxxx.',
    'xxxxxxxxxxxxx',
    'xxxxxxxxxxxxX',
    'XXXXXXXXXXXXX',
  ],
  shin: ['xxxX', 'xxxX', 'xxxX', 'xxxX', '.xxX', '.xxX', '.xxX', '.xxX'],
  // (sat side on, in profile, facing right: the back to the left, the chest to the right; then the hips, in the bottoms)
  torsoSF: [
    '..xxxxxx..',
    '.xxxxxxxx.',
    '.xxxxxxxxx',
    '.xxxxxxxxx',
    '.xxxxxxxxX',
    '.xxxxxxxX.',
    '..xxxxxxX.',
    '..xxxxxxX.',
    '..xxxxxxX.',
    '..xxxxxxX.',
    '.xxxxxxxX.',
    '.xxxxxxxxX',
    'xxxxxxxxxX',
    'xxxxxxxxxX',
    'xxxxxxxxxX',
    'xxxxxxxxxX',
  ],
  torsoSM: [
    '.xxxxxxx..',
    'xxxxxxxxx.',
    'xxxxxxxxxX',
    'xxxxxxxxxX',
    'xxxxxxxxxX',
    '.xxxxxxxxX',
    '.xxxxxxxX.',
    '.xxxxxxxX.',
    '.xxxxxxxX.',
    '.xxxxxxxX.',
    '.xxxxxxxX.',
    '.xxxxxxxXX',
    '.xxxxxxxxX',
    '.xxxxxxxxX',
    '.xxxxxxxxX',
    '.xxxxxxxxX',
  ],
  // (the thigh, side on, from the hip to the knee; a skirt over it, from the waist; the foot, toes to the right)
  thighS: [
    'xxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxx',
    'xxxxxxxxxxxxxxx',
    'XXXXXXXXXXXXXXX',
  ],
  skirtS: [
    'xxxxxxxxxxx...',
    'xxxxxxxxxxxxx.',
    'xxxxxxxxxxxxx.',
    'xxxxxxxxxxxxx.',
    'xxxxxxxxxxxxX.',
    'XXXXXXXXXXXXX.',
  ],
  footS: ['xxx...', 'xxxxx.', 'xxxxxx', 'XXXXXX'],
  // (sitting on the floor, legs crossed)
  crossed: [
    '..xxxxxxxxxxxxx...',
    '.xxxxxxxxxxxxxxxx.',
    'xxxxxxxxxxxxxxxxxx',
    'xxxxxxxXXxxxxxxxxX',
    'xxxxxxXXXXxxxxxxXX',
    '.XXXXXXX..XXXXXXX.',
  ],
};
// Hair, by style, in front of the head and behind it; from the front (f) and the back (b), 17 wide. Placed with the head: its left edge a
// pixel left of the head's, its top two above the head's. `back`: behind the body, and `side`: over the far shoulder, at [x, y, row] from the
// figure's top-left, standing.
const HAIR = {
  short: {
    f: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxXxxxxXxxxX',
      'xxxxx....X....X.x',
      'xxxX.............',
      'xxX..............',
      '.xX..............',
      '.X...............',
    ],
    b: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxXXXx',
      '.xxxxxxxxxxxXXXx.',
      '.xxXxxxxxxxXXXX..',
      '..XXXXXXXXXXXX...',
    ],
  },
  bob: {
    f: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxXxxXxxxXx',
      'xxxxx.........xxx',
      'xxxx..........xxX',
      'xxxx..........xX.',
      'xxxx..........X..',
      'xxxX.............',
      'xxXX.............',
      'xXX..............',
      '.X...............',
    ],
    back: [[5, 17, '.xxx'], [5, 18, '.xXX']],
    b: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxXXXx',
      'xxxxxxxxxxxxxXXXx',
      'xxxxxxxxxxxxXXXXx',
      'xXxxXxxxXxxXXXXX.',
      '.XXXXXXXXXXXXXX..',
    ],
  },
  long: {
    f: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxXxxxxXxxx',
      'xxxxx.....X...Xxx',
      'xxxx...........xx',
      'xxxx...........xX',
      'xxxx...........xX',
      'xxxX...........X.',
      'xxxX.............',
      'xxXX.............',
      'xxX..............',
      'xX...............',
    ],
    // (falling behind the shoulders, either side of the neck)
    back: [[5, 18, 'xxxxx'], [5, 19, 'xxxxx'], [5, 20, 'xxxxx'], [5, 21, 'xxxx'], [6, 22, 'xxX'], [16, 18, 'xxxxx'], [16, 19, 'xxxxX'], [17, 20, 'xxX'], [17, 21, 'xX']],
    // (a lock over the far shoulder, falling to the chest)
    side: [[5, 20, 'xxxx'], [5, 21, 'xxxX'], [5, 22, 'xxxX'], [5, 23, 'xxxX'], [5, 24, 'xxX'], [5, 25, 'xxX'], [6, 26, 'xX'], [6, 27, 'xX'], [6, 28, 'X']],
    b: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxXx',
      'xxxxxxxxxxxxxxxXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxxXXx',
      '.xxxxxxxxxxxxxXX.',
      '.xxxxxxxxxxxxXXX.',
      '..xxxxxxxxxxxXX..',
      '..xxXxxxXxxXXXX..',
      '...XXX.XXX.XXX...',
    ],
  },
  ponytail: {
    f: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxxxxxxxxxxx',
      'xxxxx.....XxxxXxx',
      'xxX..........X..x',
      '.X...............',
    ],
    // (the tail, behind the head on the far side)
    back: [[4, 5, 'xxx'], [3, 6, 'xxxx'], [2, 7, 'xxxx'], [2, 8, 'xxxX'], [2, 9, 'xxxX'], [2, 10, 'xxX'], [2, 11, 'xxX'], [2, 12, 'xX'], [2, 13, 'xX'], [2, 14, 'xX'], [3, 15, 'X']],
    b: [
      '.....xxxxxxx.....',
      '...xxxxxxxxxxx...',
      '..xxxllxxxxxxxx..',
      '.xxxlxxxxxxxxxxx.',
      '.xxxxxxxxxxxxxxx.',
      'xxxxxxxxxxxxxxxxx',
      'xxxxxxxooxxxxxxxx',
      'xxxxxxxxxxxxxxxXx',
      'xxxxxxxxxxxxxxXXx',
      'xxxxxxxxxxxxxXXXx',
      '.xxxxxxxxxxxXXXx.',
      '.xxXxxxxxxxXXXX..',
      '..XXxxxxxXXXXX...',
      '......xxX........',
      '......xxX........',
      '......xxX........',
      '......xxX........',
      '......xX.........',
      '.......X.........',
    ],
  },
};

// ── Colours ──
const cache = new Map();
function colours(L) {
  const key = [L.skin, L.hair, L.eyes, L.top, L.bottoms, L.shoes].join();
  if (cache.has(key)) return cache.get(key);
  const far = R => ({ o: Pix.mix(R.o, [20, 10, 20], 0.15), d: Pix.mix(R.b, R.o, 0.5), b: Pix.mix(R.b, R.d, 0.6), l: R.b });
  const sk = Pix.mulRamp(L.skin, { o: [0.42, 0.3, 0.34] }), hr = Pix.ramp(L.hair, { light: 0.3 }), top = Pix.ramp(L.top), bot = Pix.ramp(L.bottoms), sh = Pix.ramp(L.shoes);
  const C = { skin: sk, skinFar: far(sk), hair: hr, hairBack: far(hr), top, topFar: far(top), bottoms: bot, bottomsFar: far(bot), shoes: sh, shoesFar: far(sh),
    eye: Pix.mix(Pix.rgb(L.eyes), [16, 10, 14], 0.55), white: [250, 246, 240], brow: Pix.mix(hr.o, hr.d, 0.4), mouth: Pix.mix(sk.o, [160, 60, 70], 0.4),
    blush: Pix.mix(sk.b, [240, 110, 120], 0.45), nose: sk.d, lid: Pix.mix(sk.d, sk.o, 0.3) };
  cache.set(key, C); if (cache.size > 30) cache.delete(cache.keys().next().value);
  return C;
}

// ── Drawing: each pixel has a layer (z), a colour ramp and a tone; then outlines where a layer meets nothing or one behind it ──
function canvas() {
  const z = new Float32Array(W * H).fill(-1), ramp = new Array(W * H), tone = new Array(W * H), flat = new Uint8Array(W * H);
  return {
    z, ramp, tone, flat,
    put(x, y, Z, R, t, isFlat) {
      if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x;
      if (Z < z[i]) return; z[i] = Z; ramp[i] = R; tone[i] = t; flat[i] = isFlat ? 1 : 0;
    },
  };
}
const TONE = { x: 'b', X: 'd', l: 'l', o: 'o' };
// (a part: its rows at x, y on layer Z; which colour each row takes can change partway down: rows from `split` on take R2)
function stamp(C, rows, x, y, Z, R, opt) {
  const o = opt || {};
  rows.forEach((row, r) => {
    const Rr = o.split != null && r >= o.split ? o.R2 : R, Zr = o.split != null && r >= o.split && o.Z2 != null ? o.Z2 : Z;
    for (let c = 0; c < row.length; c++) {
      const ch = row[c]; if (ch === '.' || ch === ' ') continue;
      const cx = o.mirror ? x + row.length - 1 - c : x + c;
      C.put(cx, y + r, Zr, Rr, TONE[ch] || 'b');
    }
  });
}
function finish(C) {
  const out = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (C.z[i] < 0) continue;
    const R = C.ramp[i]; let c;
    if (C.flat[i]) c = R;
    else {
      const me = C.z[i], n = [[x, y - 1], [x + 1, y], [x, y + 1], [x - 1, y]];
      // (outlined where it meets nothing, or a part behind it by a whole layer; parts within a layer (a sleeve and the arm) meet with a line too)
      const edge = n.some(([a, b]) => { if (a < 0 || b < 0 || a >= W || b >= H) return true; const j = b * W + a, zz = C.z[j]; return zz < 0 || (me - zz >= 0.5 && !C.flat[j]); });
      c = edge ? R.o : R[C.tone[i]] || R.b;
    }
    const k = i * 4; out[k] = c[0]; out[k + 1] = c[1]; out[k + 2] = c[2]; out[k + 3] = 255;
  }
  return out;
}

// ── A figure ──
function draw(look, opts) {
  const o = opts || {}, L = lookOf(look), K = colours(L), m = o.body === 'm', back = o.facing === 'back', pose = o.pose || 'stand';
  const side = o.facing === 'side' && pose === 'sit';
  const C = canvas(), f = (o.frame || 0) % 4;
  // (how far the top half's lowered: sitting on a chair, on the floor; and a bob as they walk)
  const sit = pose === 'sit', floor = pose === 'floor', walk = pose === 'walk' ? f : 0;
  const bob = pose === 'walk' && (f === 1 || f === 3) ? 1 : 0, dy = sit ? 7 : floor ? 14 : bob;
  // (what covers what: the top to the hem; sleeves to above the elbow, or the wrist; trousers to the ankle, shorts above the knee)
  const longSleeve = L.topStyle === 'long', bs = L.bottomsStyle;
  const torso = side ? (m ? T.torsoSM : T.torsoSF) : m ? T.torsoM : T.torsoF, tx = side ? 9 : 7, hem = 12;
  const Z = { armFar: 1, legFar: 2, hairBack: 0.5, legNear: 3, neck: 3.6, torso: 4, skirt: 5, armNear: 6, head: 7, face: 7.2, hair: 8 };
  // legs
  if (side) sideLegs(C, K, bs, TORSO + hem + dy, Z);
  else if (!sit && !floor) {
    const step = walk === 1 ? 1 : walk === 3 ? -1 : 0;
    const top = near => near ? K.bottoms : K.bottomsFar, split = bs === 'trousers' ? null : bs === 'shorts' ? 4 : 0;
    for (const [near, lx, s] of [[false, 8, -step], [true, 14, step]]) {
      const x = lx + s, lift = s < 0 ? -1 : 0, Zl = near ? Z.legNear : Z.legFar;
      if (bs === 'trousers') stamp(C, T.leg, x, LEGS + lift, Zl, top(near));
      else stamp(C, T.leg, x, LEGS + lift, Zl, top(near), { split, R2: near ? K.skin : K.skinFar, Z2: Zl - 0.1 });
      const ft = back ? T.footB : T.footF, fx = back ? x + 1 : x + (near ? 0 : -1);
      stamp(C, ft, fx, FEET + lift, Zl + 0.2, near ? K.shoes : K.shoesFar);
      if (bs === 'trousers') for (let c = 1; c < 5; c++) C.put(x + c, FEET - 1 + lift, Zl + 0.1, near ? K.bottoms : K.bottomsFar, 'd');
    }
  } else if (sit) {
    // far leg (its thigh hidden behind the near one; its shin and foot), then the near thigh toward you, its shin and foot
    const shinR = near => bs === 'trousers' ? (near ? K.bottoms : K.bottomsFar) : (near ? K.skin : K.skinFar);
    const ty = TORSO + 13 + dy, sy = ty + 4;
    stamp(C, T.shin, 15, sy, Z.legFar, shinR(false)); stamp(C, T.footF, 15, FEET, Z.legFar + 0.2, K.shoesFar);
    stamp(C, T.thighNear, 8, ty, Z.legNear, bs === 'skirt' ? K.skin : K.bottoms);
    if (bs === 'shorts') for (let yy = ty; yy < ty + 5; yy++) for (let xx = 16; xx < 21; xx++) if (C.z[yy * W + xx] === Z.legNear) C.put(xx, yy, Z.legNear, K.skin, xx === 16 ? 'd' : C.tone[yy * W + xx]);
    stamp(C, T.shin, 18, sy, Z.legNear + 0.3, shinR(true)); stamp(C, T.footF, 18, FEET, Z.legNear + 0.5, K.shoes);
    for (let yy = sy + T.shin.length; yy < FEET; yy++) { C.put(16, yy, Z.legFar, shinR(false), 'b'); C.put(17, yy, Z.legFar, shinR(false), 'd'); C.put(19, yy, Z.legNear + 0.3, shinR(true), 'b'); C.put(20, yy, Z.legNear + 0.3, shinR(true), 'd'); }
  } else {
    const cy = TORSO + 13 + dy;
    stamp(C, T.crossed, 5, cy, Z.legNear, bs === 'skirt' ? K.skin : K.bottoms);
    if (bs === 'skirt') stamp(C, T.skirt.slice(6), 7, cy - 1, Z.skirt, K.bottoms);
    C.put(5, cy + 4, Z.legNear + 0.5, K.shoes, 'd'); C.put(6, cy + 4, Z.legNear + 0.5, K.shoes, 'b'); C.put(22, cy + 4, Z.legNear + 0.5, K.shoes, 'd'); C.put(21, cy + 4, Z.legNear + 0.5, K.shoes, 'b');
  }
  // arms: the far one behind the body, the near one over it; swinging as they walk
  const swing = pose === 'walk' ? (f === 1 ? 1 : f === 3 ? -1 : 0) : 0;
  const armOpt = near => ({ split: longSleeve ? 13 : 5, R2: near ? K.skin : K.skinFar });
  const armTop = near => near ? K.top : K.topFar;
  const corner = back && o.arms && (pose === 'stand' || pose === 'walk');
  if (side) sideArm(C, K, longSleeve, TORSO + dy, Z.armNear);
  else if (corner) cornerArms(C, K, longSleeve, o.arms, dy, f);
  else {
    stamp(C, T.arm, 4 - swing, TORSO + 1 + dy + (swing < 0 ? -1 : 0), Z.armFar, armTop(false), Object.assign(armOpt(false), { Z2: Z.armFar - 0.1 }));
    stamp(C, T.arm, 19, TORSO + 1 + dy + (swing > 0 ? -1 : 0), Z.armNear, armTop(true), Object.assign(armOpt(true), { Z2: Z.armNear - 0.1 }));
  }
  // torso, hips, skirt: the top to the hem, over the tops of the hips; below it the trousers' waist, on the legs' layer, so it joins them with
  // no line and meets the top with one (the hem)
  stamp(C, torso, tx, TORSO + dy, Z.torso, K.top, { split: hem, R2: K.bottoms, Z2: Z.legNear + 0.4 });
  const bared = back && o.bare != null && o.bare !== false && !sit && !floor && !side;
  if (bs === 'skirt' && side) stamp(C, T.skirtS, 8, TORSO + hem - 1 + dy, Z.skirt, K.bottoms);
  else if (bs === 'skirt' && !floor && !bared) stamp(C, T.skirt, 7, TORSO + hem + dy, Z.skirt, K.bottoms);
  if (bared) bare(C, K, bs, +o.bare || 0, dy, Z);
  // neck, head, face
  stamp(C, T.neck, 12, NECK + dy, Z.neck, K.skin);
  const hx = HX, hy = HY + dy;
  // (a look back over their shoulder, from the corner: the face, turned, on a body that's still facing the wall)
  const peek = back && o.peek && !side;
  stamp(C, back && !peek ? T.headB : m ? T.headM : T.headF, hx, hy, Z.head, K.skin);
  if (!back || peek) face(C, K, hx, hy, o, m);
  // hair
  const Hs = HAIR[L.hairStyle] || HAIR.short;
  // (side on, only what falls down their back, behind them; nothing over a shoulder you can't see)
  if (!back && Hs.back) for (const [x, y, row] of Hs.back) if (!side || x < 12) stamp(C, [row], x, y + dy, Z.hairBack, K.hairBack);
  if (!back && !side && Hs.side) for (const [x, y, row] of Hs.side) stamp(C, [row], x, y + dy, Z.skirt + 0.5, K.hair);
  stamp(C, back && !peek ? Hs.b : Hs.f, hx - 1, hy - 2, Z.hair, K.hair);
  let data = finish(C);
  if (o.flip) data = mirror(data);
  if (!m) return { w: W, h: H, data, ax: o.flip ? W - AX : AX, ay: AY };
  const rows = side ? LONGER_SIDE : LONGER[pose] || LONGER.stand;
  return { w: W, h: H + rows.length, data: longer(data, rows), ax: o.flip ? W - AX : AX, ay: AY + rows.length };
}
// In the corner, from behind. (a limb: a segment so many pixels wide, lit, with its shade along the side away from the light)
function limb(C, x0, y0, x1, y1, w, Zl, R) {
  const dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1, r = w / 2;
  for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.ceil(Math.max(y0, y1) + r); y++) for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.ceil(Math.max(x0, x1) + r); x++) {
    const t = Math.max(0, Math.min(1, ((x + 0.5 - x0) * dx + (y + 0.5 - y0) * dy) / L2)), px = x0 + t * dx - x - 0.5, py = y0 + t * dy - y - 0.5;
    const d = Math.hypot(px, py); if (d > r) continue;
    // (the side away from the light: right and below)
    C.put(x, y, Zl, R, px < -r * 0.3 || py < -r * 0.5 ? 'd' : 'b');
  }
}
// (hands on their head: from each shoulder out to an elbow, then in to the hand on the back of the head; slipped, to the nape; or one down,
// rubbing their seat, the hand slipped down to their shoulders. The sleeve as far as it goes: a tee's past the shoulder, a long one to the wrist)
const CORNER_ARMS = {
  head: [[[8, 23], [2, 14], [9, 8]], [[19, 23], [25, 14], [18, 8]]],
  nape: [[[8, 23], [3, 26], [8, 20]], [[19, 23], [24, 26], [19, 20]]],
};
function cornerArms(C, K, longSleeve, how, dy, f) {
  const sets = how === 'rub' ? [CORNER_ARMS.head[0], [[19, 23], [22, 30], [17 + (f % 2), 35]]] : CORNER_ARMS[how] || CORNER_ARMS.head;
  sets.forEach(([sh, el, hd], i) => {
    const near = i === 1, top = near ? K.top : K.topFar, skin = near ? K.skin : K.skinFar, down = how === 'rub' && near;
    const zu = 4.5, zf = down ? 6.5 : 8.5, sx = sh[0], sy = sh[1] + dy, ex = el[0], ey = el[1] + dy, hx = hd[0], hy = hd[1] + dy;
    // (the upper arm, then the forearm, then the hand)
    const mx = sx + (ex - sx) * 0.55, my = sy + (ey - sy) * 0.55;
    limb(C, sx, sy, mx, my, 4.4, zu, top); limb(C, mx, my, ex, ey, 4, zu, longSleeve ? top : skin);
    const wx = ex + (hx - ex) * 0.75, wy = ey + (hy - ey) * 0.75;
    limb(C, ex, ey, wx, wy, 3.8, zf, longSleeve ? top : skin); limb(C, wx, wy, hx, hy, 4, zf + 0.1, skin);
  });
}
// (bare, from behind: the bottoms and underwear lowered and bunched just above the knees, or a skirt tucked up at the waist; the seat bare,
// the line between and the curve underneath in shade; as red as it's been made, a little pink even unmarked)
const SEAT = { y0: 33, y1: 43 };
function bare(C, K, bs, red, dy, Z) {
  const tint = (R, k) => ({ o: R.o, d: Pix.mix(R.d, [196, 60, 74], k), b: Pix.mix(R.b, [226, 96, 104], k), l: Pix.mix(R.l, [236, 130, 130], k * 0.7) });
  const k = 0.08 + 0.5 * Math.min(1, red), near = tint(K.skin, k), far = tint(K.skinFar, k);
  for (let y = SEAT.y0 + dy; y < SEAT.y1 + dy; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, R = C.ramp[i];
    if (C.z[i] < 0 || (R !== K.bottoms && R !== K.bottomsFar && R !== K.skin && R !== K.skinFar)) continue;
    if (C.z[i] >= 4.4) continue;
    C.ramp[i] = R === K.bottomsFar || R === K.skinFar ? far : near;
    // (the line between, and the curve where the seat meets the legs)
    if (x === 13 && y >= SEAT.y0 + 1 + dy && y < SEAT.y0 + 7 + dy) C.tone[i] = 'd';
    else if (y === SEAT.y0 + 7 + dy && x > 8 && x < 19) C.tone[i] = 'd';
  }
  if (bs === 'skirt') { for (let x = 7; x < 21; x++) { C.put(x, SEAT.y0 - 1 + dy, Z.skirt, K.bottoms, x > 18 ? 'd' : 'b'); C.put(x, SEAT.y0 + dy, Z.skirt, K.bottoms, 'd'); } return; }
  // (bunched above the knees: a band a pixel wider than the legs each side, creased)
  for (let y = SEAT.y1 + dy; y < SEAT.y1 + 3 + dy; y++) for (let x = 7; x < 21; x++) C.put(x, y, Z.legNear + 0.3, K.bottoms, (x + y) % 4 === 0 || x > 18 ? 'd' : 'b');
  if (bs === 'shorts') for (let y = SEAT.y1 + 3 + dy; y < FEET; y++) for (let x = 0; x < W; x++) { const i = y * W + x; if (C.ramp[i] === K.bottoms) C.ramp[i] = K.skin; if (C.ramp[i] === K.bottomsFar) C.ramp[i] = K.skinFar; }
}
// (the frame with some of its rows drawn twice)
function longer(d, rows) {
  const out = new Uint8ClampedArray(d.length + rows.length * W * 4), row = W * 4;
  let k = 0;
  for (let y = 0; y < H; y++) for (let n = 0, times = 1 + rows.filter(r => r === y).length; n < times; n++, k++) out.set(d.subarray(y * row, (y + 1) * row), k * row);
  return out;
}
// Sat side on: the far leg just showing behind the near one (its thigh a row higher, its shin and foot two pixels further back), the near thigh out
// to the knee, the shin down to the foot. Trousers to the ankle; shorts on the top of the thigh; a skirt's drawn over it, after the body.
function sideLegs(C, K, bs, hy, Z) {
  const leg = near => (near ? K.bottoms : K.bottomsFar), skin = near => (near ? K.skin : K.skinFar);
  const thigh = near => (bs === 'trousers' ? leg(near) : skin(near)), shinR = near => (bs === 'trousers' ? leg(near) : skin(near));
  const sy = hy + T.thighS.length;
  for (const near of [false, true]) {
    const Zl = near ? Z.legNear : Z.legFar, x = near ? 0 : -2, ty = near ? hy : hy - 1;
    stamp(C, T.thighS.map(r => (near ? r : r.slice(0, r.length + x))), 9, ty, Zl, thigh(near));
    if (bs === 'shorts') stamp(C, T.thighS.map(r => r.slice(0, 8)), 9, ty, Zl + 0.05, leg(near));
    stamp(C, T.shin, 20 + x, sy, Zl + 0.1, shinR(near));
    for (let y = sy + T.shin.length; y < FEET; y++) { C.put(21 + x, y, Zl + 0.1, shinR(near), 'b'); C.put(22 + x, y, Zl + 0.1, shinR(near), 'd'); }
    stamp(C, T.footS, 20 + x, FEET, Zl + 0.2, near ? K.shoes : K.shoesFar);
  }
}
// (the near arm, side on: from the shoulder down to the elbow, then the forearm forward, the hand resting in front of them; a sleeve to above
// the elbow, or to the wrist)
function sideArm(C, K, longSleeve, ty, Za) {
  const R = (cover) => (cover ? K.top : K.skin);
  for (let y = ty; y <= ty + 8; y++) for (let x = 12; x <= 14; x++) {
    if (y === ty && x === 14) continue;
    const sleeve = longSleeve || y <= ty + 3;
    C.put(x, y, Za - (sleeve ? 0 : 0.1), R(sleeve), x === 14 ? 'd' : 'b');
  }
  for (let y = ty + 8; y <= ty + 10; y++) for (let x = 12; x <= 21; x++) {
    if (y === ty + 10 && x < 14) continue;
    const hand = x >= 19, sleeve = longSleeve && !hand;
    C.put(x, y, Za - (sleeve ? 0 : 0.1), R(sleeve), y === ty + 10 ? 'd' : 'b');
  }
}
// The face, turned to the right: eyes at the middle of the head (whites, and the iris looking right), brows, a nose, a mouth; lashes for a
// woman's; blush; eyes shut asleep.
function face(C, K, hx, hy, o, m) {
  const F = (x, y, c) => C.put(hx + x, hy + y, 7.2, c, 'b', true), ey = 7;
  for (const ex of [6, 11]) {
    if (o.eyes === 'closed') { F(ex - 1, ey + 1, K.lid); F(ex, ey + 1, K.lid); continue; }
    F(ex - 1, ey, K.white); F(ex - 1, ey + 1, K.white); F(ex, ey, K.eye); F(ex, ey + 1, K.eye);
    if (!m) F(ex, ey - 1, K.brow);
    F(ex - 1, ey - 2, K.brow); F(ex, ey - 2, K.brow); if (m) F(ex + 1, ey - 2, K.brow);
  }
  F(13, 9, K.nose); F(13, 10, K.nose);
  if (m) { F(9, 12, K.mouth); F(10, 12, K.mouth); F(11, 12, K.mouth); }
  else { F(10, 12, K.mouth); F(11, 12, K.mouth); }
  if (o.blush) { F(4, 10, K.blush); F(5, 10, K.blush); F(12, 10, K.blush); }
}
function mirror(d) {
  const out = new Uint8ClampedArray(d.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = (y * W + x) * 4, b = (y * W + (W - 1 - x)) * 4; for (let k = 0; k < 4; k++) out[b + k] = d[a + k]; }
  return out;
}
const LOOK = { skin: '#eec1a0', hair: '#6e4a30', hairStyle: 'long', eyes: '#4a3020', top: '#5a8ac8', bottoms: '#3d4a73', shoes: '#5a4a42', topStyle: 'tee', bottomsStyle: 'trousers' };
const lookOf = l => Object.assign({}, LOOK, l || {});

const api = { draw, tall, W, H, AX, AY, HEAD, T, HAIR };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Avatar = api;
})(typeof window !== 'undefined' ? window : globalThis);
