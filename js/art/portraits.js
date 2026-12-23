// Heedwell — portraits for the dialogue box: a head and shoulders, 48×48, painted from the same look as the village sprite (skin, hair
// and its style, eyes, lips, clothes, hat), with a mood: 'calm', 'smile', 'sulk', 'upset'.
//
//   Portraits.make(look, mood) → canvas (48×48)
(function (root) {
'use strict';
const P = root.Pix, { hex, shade, mix } = P;
const cache = new Map();

function make(look, mood = 'calm') {
  const key = JSON.stringify(look) + mood; if (cache.has(key)) return cache.get(key);
  const p = P.make(48, 48), m = look.sex === 'm';
  const skin = hex(look.skin), hair = hex(look.hair), top = hex(look.top), eyes = hex(look.eyes || '#4a3a2a'), lips = hex(look.lips || '#b86a6a');
  const sk = (nx, ny) => shade(skin, ny < -0.5 ? 0.06 : nx > 0.45 ? -0.16 : nx < -0.55 ? -0.06 : 0);
  const hr = (nx, ny) => shade(hair, ny < -0.55 ? 0.22 : nx > 0.4 ? -0.25 : (Math.abs((nx * 9 + ny * 3) % 2) < 0.4 ? 0.08 : 0));
  const cx = 24, hy = 21;
  // hair behind the head (long styles fall to the shoulders)
  const style = look.hairStyle || (m ? 'short' : 'long');
  if (['long', 'curls', 'bob'].includes(style)) p.ellipse(cx, hy + 6, 15, style === 'bob' ? 11 : 17, hr);
  if (style === 'longbraid' || style === 'braid') { p.ellipse(cx, hy + 2, 13, 12, hr); for (let y = 30; y < 46; y += 4) p.ellipse(cx + 12, y, 3, 2.5, hr); p.rect(cx + 10, 33, 4, 2, hex(look.ribbon || '#a8282a')); }
  if (style === 'chignon' || style === 'workbun') p.ellipse(cx, hy - 11, 6, 5, hr);
  // shoulders and the top
  p.ellipse(cx, 50, m ? 21 : 18, 13, (nx, ny) => shade(top, nx > 0.5 ? -0.2 : ny < -0.6 ? 0.12 : 0));
  if (look.apron) p.ellipse(cx, 52, 11, 10, hex(look.apron));
  if (look.cloak) { p.ellipse(cx - 13, 47, 8, 10, hex(look.cloak)); p.ellipse(cx + 13, 47, 8, 10, shade(hex(look.cloak), -0.15)); }
  p.rect(cx - 4, 33, 8, 6, shade(skin, -0.12)); // neck
  p.ellipse(cx, 38, 6, 2, shade(top, -0.25));
  // the head
  p.ellipse(cx, hy, m ? 11 : 10, 12.5, sk);
  p.ellipse(cx - (m ? 11 : 10), hy + 1, 2, 3, shade(skin, -0.08)); p.ellipse(cx + (m ? 11 : 10), hy + 1, 2, 3, shade(skin, -0.18));
  if (m) p.ellipse(cx, hy + 9, 8, 4, (nx, ny) => sk(nx, ny)); // a squarer jaw
  // the face
  const ey = hy + 1, sad = mood === 'upset' || mood === 'sulk';
  for (const s of [-1, 1]) {
    const ex = cx + s * 4.5;
    p.rect(Math.round(ex - 1.5), ey, 3, 2, [250, 246, 240, 255]);
    p.rect(Math.round(ex - (s < 0 ? 0.5 : 0.5)), ey, 2, 2, eyes); p.set(Math.round(ex), ey, shade(eyes, -0.5));
    p.hline(Math.round(ex - 2), Math.round(ex + 1), ey - 1, shade(skin, -0.35));
    // brows
    const by = ey - 4 + (sad ? (s < 0 ? 1 : 1) : 0);
    p.hline(Math.round(ex - 2), Math.round(ex + 1), by, shade(hair, -0.2));
    if (sad) p.set(Math.round(ex + (s < 0 ? 1 : -2)), by - 1, shade(hair, -0.2));
  }
  p.set(cx, ey + 4, shade(skin, -0.2)); p.set(cx + 1, ey + 5, shade(skin, -0.25)); // nose
  const my = ey + 8;
  if (mood === 'smile') { p.hline(cx - 3, cx + 2, my, lips); p.set(cx - 4, my - 1, lips); p.set(cx + 3, my - 1, lips); }
  else if (sad) { p.hline(cx - 2, cx + 1, my, lips); p.set(cx - 3, my + 1, lips); p.set(cx + 2, my + 1, lips); }
  else p.hline(cx - 2, cx + 1, my, lips);
  if (!m) { const bl = mix(skin, [230, 120, 110, 255], 0.5); bl[3] = 120; for (const x of [cx - 8, cx - 7, cx + 6, cx + 7]) p.blend(x, ey + 4, bl); }
  if (mood === 'upset') { p.set(cx - 5, ey + 3, [170, 210, 240, 255]); p.set(cx - 5, ey + 4, [170, 210, 240, 255]); }
  if (look.beard) p.ellipse(cx, hy + 9, 8, 4, look.beard === 'stubble' ? (x, y) => ((x + y) % 2 ? mix(skin, hair, 0.4) : skin) : hr);
  // hair on top: by style
  const fringe = (h) => p.ellipse(cx, hy - 8, 11.5, h, hr);
  if (style === 'short' || style === 'cropped') { fringe(6); p.ellipse(cx - 9, hy - 4, 3, 5, hr); p.ellipse(cx + 9, hy - 4, 3, 5, hr); }
  else if (style === 'tousled' || style === 'curly') { fringe(7); for (const [x, y] of [[-8, -9], [-3, -12], [3, -12], [8, -9], [-10, -4], [10, -4]]) p.ellipse(cx + x, hy + y, 3.5, 3.5, hr); }
  else if (style === 'curls') { fringe(7); for (const [x, y] of [[-11, 0], [11, 0], [-12, 6], [12, 6], [-10, -6], [10, -6]]) p.ellipse(cx + x, hy + y, 3.5, 4, hr); }
  else if (style === 'bob') { fringe(8); p.rect(cx - 12, hy - 6, 4, 14, hair); p.rect(cx + 8, hy - 6, 4, 14, shade(hair, -0.2)); }
  else { fringe(7); p.ellipse(cx - 10, hy - 2, 3, 7, hr); p.ellipse(cx + 10, hy - 2, 3, 7, hr); }
  if (look.ribbon && (style === 'bob' || style === 'curls' || style === 'long')) p.rect(cx + 5, hy - 13, 5, 3, hex(look.ribbon));
  // hats
  if (look.hat === 'mob') { p.ellipse(cx, hy - 10, 14, 7, hex(look.hatColour || '#f4f0e6')); p.hline(cx - 12, cx + 12, hy - 6, hex(look.hatBand || '#c0a0a0')); }
  if (look.hat === 'flatcap') { p.ellipse(cx, hy - 10, 12, 6, hex(look.hatColour || '#5a5048')); p.ellipse(cx - 3, hy - 6, 11, 3, shade(hex(look.hatColour || '#5a5048'), -0.2)); }
  if (look.hat === 'tricorn') { const c = hex(look.hatColour || '#29272c'); p.ellipse(cx, hy - 12, 16, 5, c); p.ellipse(cx, hy - 15, 9, 5, shade(c, 0.1)); p.hline(cx - 9, cx + 9, hy - 11, hex(look.hatBand || '#56657c')); }
  p.outline(0.5);
  const c = p.canvas(); cache.set(key, c); return c;
}
root.Portraits = { make };
})(typeof window !== 'undefined' ? window : globalThis);
