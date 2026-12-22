// Heedwell: residents as Liberated Pixel Cup characters. Each is put together from LPC's parts (body, head, eyes, hair, clothes, shoes; the
// sheets in assets/lpc/chars, from the Universal LPC Spritesheet Character Generator, credited in CREDITS.md), recoloured the way the
// generator does it: every part is drawn in one base colour ramp, and each pixel of that ramp is swapped for the same step of the ramp wanted
// (assets/lpc/palettes). Then the parts are laid in their order (zPos), into one sheet per animation.
//
// Sheets are 64 × 64 a frame, four rows (facing up, left, down, right): walk has nine frames (the first standing), idle two, sit three.
//
//   LPC.load() → Promise · LPC.build(spec) → Promise<{ walk, idle, sit } canvases> · LPC.draw(ctx, sheets, anim, dir, frame, x, y)
//   LPC.specOf(resident look) → spec · spec: { body: 'male'|'female', skin, hair: [style, colour], eyes, parts: [[part, colour], …] }
(function (root) {
'use strict';
const FRAME = 64, ROWS = { up: 0, left: 1, down: 2, right: 3 }, FRAMES = { walk: 9, idle: 2, sit: 3 };
const BASE = 'assets/lpc/';
let P = null, PAL = null;
const imgs = new Map(), bases = new Map();

const hex = h => { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
function load() {
  if (P) return Promise.resolve();
  const get = f => fetch(BASE + f).then(r => r.json());
  return Promise.all([get('parts.json'), get('palettes/body.json'), get('palettes/hair.json'), get('palettes/cloth.json'), get('palettes/eye.json')])
    .then(([parts, body, hair, cloth, eye]) => { P = parts; PAL = { body, hair, cloth, eye }; });
}
function image(f) {
  if (!imgs.has(f)) imgs.set(f, new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('no ' + f)); i.src = BASE + 'chars/' + f; }));
  return imgs.get(f);
}
function pixels(img) { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); return { c, g, d: g.getImageData(0, 0, c.width, c.height) }; }
// The ramp a sheet was drawn in: the palette of its material with the most of its colours in the picture.
function baseOf(f, data, material) {
  if (bases.has(f)) return bases.get(f);
  const seen = new Set(), d = data.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3]) seen.add((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
  const near = (c) => { for (const s of [c, c + 1, c - 1, c + 256, c - 256, c + 65536, c - 65536]) if (seen.has(s)) return true; return false; };
  let best = null, n = 0;
  for (const [name, ramp] of Object.entries(PAL[material])) { const k = ramp.filter(h => { const [r, g, b] = hex(h); return near((r << 16) | (g << 8) | b); }).length; if (k > n) { n = k; best = name; } }
  bases.set(f, best); return best;
}
function recolour(data, material, from, to) {
  if (!from || !to || from === to) return;
  const A = PAL[material][from].map(hex), B = PAL[material][to].map(hex), d = data.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    for (let j = 0; j < A.length; j++) { const a = A[j]; if (Math.abs(d[i] - a[0]) <= 1 && Math.abs(d[i + 1] - a[1]) <= 1 && Math.abs(d[i + 2] - a[2]) <= 1) { const b = B[Math.min(j, B.length - 1)]; d[i] = b[0]; d[i + 1] = b[1]; d[i + 2] = b[2]; break; } }
  }
}
// The palette nearest a colour (by its middle steps), for turning a resident's look into LPC's named colours.
function nearest(material, want, only) {
  const [r, g, b] = hex(want); let best = null, bd = 1e9;
  for (const [name, ramp] of Object.entries(PAL[material])) {
    if (only && !only.includes(name)) continue;
    // (against its main shades, the middle of the ramp, which a look's colour stands for)
    const mid = Math.floor(ramp.length / 2);
    for (const h of ramp.slice(Math.max(1, mid - 1), mid + 1)) { const m = hex(h), d = 0.3 * (m[0] - r) ** 2 + 0.59 * (m[1] - g) ** 2 + 0.11 * (m[2] - b) ** 2; if (d < bd) { bd = d; best = name; } }
  }
  return best;
}
const SKINS = ['light', 'amber', 'olive', 'taupe', 'bronze', 'brown', 'black'];
const HAIRS = ['blonde', 'sandy', 'platinum', 'strawberry', 'gold', 'ginger', 'carrot', 'redhead', 'light_brown', 'chestnut', 'dark_brown', 'black'];
// A part's sheets for a body: each layer's file for each animation. A part with no sheet for an animation (LPC has no standing or sitting
// sheets for blouses and aprons, say) lends its first walking frame to every frame of it, so nobody stands about half dressed.
async function layers(part, body, anim) {
  const e = P[part]; if (!e) return [];
  const out = [];
  for (const L of e.layers) {
    const b = L.bodies[body] || L.bodies.female || L.bodies.male || {}, f = b[anim] || b.walk;
    if (f) out.push({ f, z: L.zPos || 0, material: e.recolors && e.recolors.material, part, lend: !b[anim] });
  }
  return out;
}
async function build(spec) {
  await load();
  const want = [['body', spec.skin], [spec.body === 'male' ? 'head_m' : 'head_f', spec.skin], ['brows', spec.hair[1]], ['hair_' + spec.hair[0], spec.hair[1]]].concat(spec.parts || []);
  const sheets = {};
  for (const anim of Object.keys(FRAMES)) {
    const all = [];
    for (const [part, colour] of want) for (const l of await layers(part, spec.body, anim)) all.push(Object.assign(l, { colour }));
    all.sort((a, b) => a.z - b.z);
    const cv = document.createElement('canvas'); cv.width = FRAMES[anim] * FRAME; cv.height = 4 * FRAME; const g = cv.getContext('2d');
    for (const l of all) {
      let img; try { img = await image(l.f); } catch (e) { continue; }
      const px = pixels(img), mat = l.material === 'body' ? 'body' : l.material === 'eye' ? 'eye' : l.material === 'hair' ? 'hair' : 'cloth';
      if (l.colour && PAL[mat]) recolour(px.d, mat, baseOf(l.f, px.d, mat), l.colour);
      // (the head's own eyes, in their colour)
      if (l.part.startsWith('head_') && spec.eyes) recolour(px.d, 'eye', baseOf(l.f + '#eye', px.d, 'eye'), spec.eyes);
      px.g.putImageData(px.d, 0, 0);
      if (l.lend) for (let k = 0; k < FRAMES[anim]; k++) g.drawImage(px.c, 0, 0, FRAME, 4 * FRAME, k * FRAME, 0, FRAME, 4 * FRAME);
      else g.drawImage(px.c, 0, 0);
    }
    sheets[anim] = cv;
  }
  return sheets;
}
// (64 × 64 frames, the feet at about y 60, the middle at x 32)
function draw(g, sheets, anim, dir, frame, x, y) {
  const cv = sheets[anim] || sheets.walk, n = FRAMES[anim] || 9;
  g.drawImage(cv, (frame % n) * FRAME, ROWS[dir] * FRAME, FRAME, FRAME, Math.round(x - 32), Math.round(y - 60), FRAME, FRAME);
}
// A resident's subbi look, as LPC parts: skin, hair and eyes to the nearest named colours, and their clothes by gender and style.
const HAIR = {
  f: { long: ['long', 'loose', 'wavy', 'princess', 'bangslong', 'curly_long', 'long_tied'], ponytail: ['ponytail', 'high_ponytail', 'braid', 'bangs_bun', 'half_up'], bob: ['bob', 'bob_side_part', 'lob', 'pixie', 'shoulderl'], short: ['pixie', 'curly_short'] },
  m: { short: ['plain', 'parted', 'messy1', 'bedhead', 'page', 'unkempt', 'buzzcut', 'swoop', 'curtains', 'cowlick', 'curly_short', 'natural'], long: ['long_tied', 'shoulderl'], bob: ['page'], ponytail: ['long_tied'] },
};
const WORK = { baker: 'apron_full', cook: 'apron_full', smith: 'apron', striker: 'apron', apprentice: 'apron_half', innkeeper: 'apron_half', server: 'apron_half', washhouse: 'apron_half',
  farmer: 'suspenders', farmhand: 'overalls', cowherd: 'suspenders', miller: 'apron', carpenter: 'apron', poultry: 'apron_half', gardener: 'apron_half' };
function specOf(c, hashOf) {
  const L = c.look, f = c.gender !== 'm', h = hashOf || ((s) => { let x = 7; for (const ch of s) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x; });
  const pick = (arr, salt) => arr[h(c.id + salt) % arr.length];
  const hair = pick((HAIR[f ? 'f' : 'm'][L.hairStyle] || HAIR[f ? 'f' : 'm'].short), 'hair');
  const cloth = x => nearest('cloth', x), parts = [];
  if (f) {
    if (L.bottomsStyle === 'skirt' && L.topStyle === 'long' && h(c.id + 'dress') % 3 === 0) parts.push([pick(['dress_bodice', 'dress_sash'], 'd'), cloth(L.top)]);
    else { parts.push([L.topStyle === 'tee' ? 'blouse' : pick(['blouse_long', 'longsleeve', 'longsleeve_laced'], 't'), cloth(L.top)]); parts.push([L.bottomsStyle === 'trousers' ? 'pants' : L.bottomsStyle === 'shorts' ? 'shorts' : pick(['skirt', 'skirt_straight', 'overskirt'], 's'), cloth(L.bottoms)]); }
  } else {
    parts.push([L.topStyle === 'tee' ? pick(['tshirt', 'shortsleeve'], 't') : pick(['longsleeve', 'tunic', 'longsleeve_laced'], 't'), cloth(L.top)]);
    parts.push([L.bottomsStyle === 'shorts' ? 'shorts' : pick(['pants', 'pants2'], 'p'), cloth(L.bottoms)]);
    if (h(c.id + 'vest') % 3 === 0) parts.push(['vest', cloth(L.bottoms)]);
  }
  parts.push([f && L.bottomsStyle === 'skirt' ? 'shoes' : pick(['shoes', 'boots'], 'f'), pick(['brown', 'leather', 'walnut', 'black'], 'sh')]);
  const job = WORK[c.role]; if (job) parts.push([job, job.startsWith('apron') ? pick(['white', 'tan', 'gray'], 'ap') : pick(['brown', 'leather', 'blue', 'navy'], 'ov')]);
  return { body: f ? 'female' : 'male', skin: nearest('body', L.skin, SKINS), hair: [hair, nearest('hair', L.hair, HAIRS)], eyes: nearest('eye', L.eyes), parts };
}
// (nearest needs the palettes: specOf works once LPC.load() has finished)
root.LPC = { FRAME, FRAMES, ROWS, load, build, draw, specOf, nearest, get parts() { return P; } };
})(typeof window !== 'undefined' ? window : globalThis);
