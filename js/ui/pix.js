// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/ui/pix.js).
// Subbi: pixel drawing. Everything on screen is drawn in code, the way a pixel artist would: shapes filled with materials (skin, hair, a
// top), then outlined and shaded in one pass. A material's colours are a ramp made from one base colour (outline, shade, base, light), with
// the hue shifted cooler into the shadows and warmer into the light. Light comes from the top left, so the bottom-right edge of each shape is
// shaded; what's drawn over something else casts a shadow on it; and where one material sits over another (hair over the face, clothes over
// skin) it's outlined against it. Marks are a tint on skin, per pixel.
//
//   Pix.ramp(hex) → { o, d, b, l } (RGB arrays) · Pix.mulRamp(hex) (for skin) · Pix.mat(hex, opts) → a material · const P = Pix.buffer(w, h)
//   P.rect · P.ellipse · P.capsule · P.poly · P.line · P.px (each: …, id, { over, empty }) · Pix.shift(P, dx, dy) (the same, moved)
//   Pix.render(P, mats, out?, opts?) → RGBA (Uint8ClampedArray) · Pix.canvas(w, h) · Pix.toCanvas(rgba, w, h, canvas?)
//   Pix.art(rows, palette) → RGBA, for small hand-drawn things (icons) · Pix.hex(rgb) · Pix.rgb(hex) · Pix.mix(a, b, t)
(function (root) {
'use strict';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function rgb(hex) {
  const h = String(hex).replace('#', ''), v = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
  return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
}
const hex = c => '#' + c.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function toHsl([r, g, b]) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
  if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl([h, s, l]) {
  h = ((h % 360) + 360) % 360 / 360; s = clamp(s, 0, 1); l = clamp(l, 0, 1);
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = t => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}
// A ramp from a base colour: shade and outline shifted toward red for warm colours and toward blue for cool ones; light toward yellow.
function ramp(base, o) {
  const opts = o || {}, c = rgb(base), [h, s, l] = toHsl(c), warm = h < 60 || h >= 300, dir = warm ? -1 : 1;
  const sh = opts.shift == null ? 10 : opts.shift;
  return {
    o: fromHsl([h + dir * sh * 2, Math.min(1, s + 0.08), l * (opts.outline || 0.42)]),
    d: fromHsl([h + dir * sh, Math.min(1, s + 0.05), l * (opts.shade || 0.78)]),
    b: c,
    l: fromHsl([h - dir * sh * 0.6, Math.max(0, s - 0.05), l + (1 - l) * (opts.light || 0.3)]),
  };
}
// A ramp by multiplying the base (for skin, where hue shifting turns light tones red): shade and outline darken each channel by its own
// factor, green most, so they stay warm without saturating.
function mulRamp(base, o) {
  const c = rgb(base), O = o || {}, d = O.d || [0.86, 0.76, 0.8], ol = O.o || [0.44, 0.32, 0.36];
  return { o: c.map((v, i) => v * ol[i]), d: c.map((v, i) => v * d[i]), b: c, l: mix(c, [255, 246, 228], O.l == null ? 0.28 : O.l) };
}
// A material: its ramp, where it's drawn in the stack (z: higher is over), and how it's finished. outline: against nothing and against
// what's under it; shade: how far in from the bottom-right edge (0, 1 or 2); light: a highlight along the top-left edge; cast: it shades
// what's under it, below its edge; inner: whether it's outlined against what's under it (false: only against nothing); tone: which of the ramp is its body ('b', or 'l' for a top surface, 'd' for a face in shadow); flat: no
// finishing at all (eyes, a mouth); tint: the colour marks tint it toward.
function mat(base, o) {
  const m = Object.assign({ z: 1, outline: true, inner: true, shade: 1, light: false, cast: false, tone: 'b', flat: false, tint: null }, o || {});
  // (only the ramp's own numbers go to ramp(): the material's shade, outline and light options are something else)
  const num = v => (typeof v === 'number' ? v : undefined);
  m.ramp = typeof base === 'string' ? ramp(base, { shift: num(m.shift), outline: num(m.outlineK), shade: num(m.shadeK), light: num(m.lightK) }) : base;
  if (typeof m.tint === 'string') m.tint = rgb(m.tint);
  if (typeof m.edge === 'string') m.edge = rgb(m.edge);
  return m;
}

// ── The buffer: a material id per pixel (0 is nothing), and a tint per pixel ──
function buffer(w, h) {
  const m = new Uint8Array(w * h), t = new Uint8Array(w * h);
  // (P.tap, if set, hears each pixel as it's drawn: the sprite sheet's parts (tools/sprites.js))
  const ok = (i, id, o) => {
    if (o) {
      if (o.clip) { const x = i % w, y = (i - x) / w, c = o.clip; if (x < c[0] || y < c[1] || x >= c[2] || y >= c[3]) return false; }
      if (o.empty && m[i] !== 0) return false;
      if (o.over) { const c = m[i]; if (Array.isArray(o.over) ? !o.over.includes(c) : !o.over.has(c)) return false; }
      if (o.not && (Array.isArray(o.not) ? o.not.includes(m[i]) : o.not.has(m[i]))) return false;
    }
    if (P.tap) P.tap(i, id);
    return true;
  };
  const P = {
    w, h, m, t,
    clear() { m.fill(0); t.fill(0); return P; },
    get: (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]),
    px(x, y, id, o) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return P; const i = y * w + x; if (ok(i, id, o)) m[i] = id; return P; },
    rect(x, y, rw, rh, id, o) {
      const x0 = Math.max(0, Math.round(x)), y0 = Math.max(0, Math.round(y)), x1 = Math.min(w, Math.round(x + rw)), y1 = Math.min(h, Math.round(y + rh));
      for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = yy * w + xx; if (ok(i, id, o)) m[i] = id; }
      return P;
    },
    // (centre and radii in pixels; a pixel is in if its centre is)
    ellipse(cx, cy, rx, ry, id, o) {
      const x0 = Math.max(0, Math.floor(cx - rx)), x1 = Math.min(w - 1, Math.ceil(cx + rx)), y0 = Math.max(0, Math.floor(cy - ry)), y1 = Math.min(h - 1, Math.ceil(cy + ry));
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const dx = (xx + 0.5 - cx) / rx, dy = (yy + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) { const i = yy * w + xx; if (ok(i, id, o)) m[i] = id; }
      }
      return P;
    },
    // (a limb: from a to b, its radius going from ra to rb)
    capsule(ax, ay, bx, by, ra, rb, id, o) {
      const r = Math.max(ra, rb), x0 = Math.max(0, Math.floor(Math.min(ax, bx) - r)), x1 = Math.min(w - 1, Math.ceil(Math.max(ax, bx) + r));
      const y0 = Math.max(0, Math.floor(Math.min(ay, by) - r)), y1 = Math.min(h - 1, Math.ceil(Math.max(ay, by) + r));
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
        const px = xx + 0.5, py = yy + 0.5, u = clamp(((px - ax) * dx + (py - ay) * dy) / L2, 0, 1);
        const qx = ax + dx * u - px, qy = ay + dy * u - py, rr = ra + (rb - ra) * u;
        if (qx * qx + qy * qy <= rr * rr) { const i = yy * w + xx; if (ok(i, id, o)) m[i] = id; }
      }
      return P;
    },
    // (a polygon: [[x, y], …], even-odd)
    poly(pts, id, o) {
      const ys = pts.map(p => p[1]), y0 = Math.max(0, Math.floor(Math.min(...ys))), y1 = Math.min(h - 1, Math.ceil(Math.max(...ys)));
      for (let yy = y0; yy <= y1; yy++) {
        const py = yy + 0.5, xs = [];
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if ((yi > py) !== (yj > py)) xs.push(xi + (py - yi) * (xj - xi) / (yj - yi));
        }
        xs.sort((a, b) => a - b);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let xx = Math.max(0, Math.ceil(xs[k] - 0.5)); xx <= Math.min(w - 1, Math.floor(xs[k + 1] - 0.5)); xx++) { const i = yy * w + xx; if (ok(i, id, o)) m[i] = id; }
      }
      return P;
    },
    line(x0, y0, x1, y1, id, o) {
      x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
      const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
      for (;;) { P.px(x0, y0, id, o); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
      return P;
    },
    // (tint: how marked a pixel is, 0–1; where it's already marked, the more of the two)
    tint(x, y, amt) { if (x < 0 || y < 0 || x >= w || y >= h) return; const i = y * w + x; t[i] = Math.max(t[i], clamp(Math.round(amt * 255), 0, 255)); },
    // (replace one material with another, everywhere)
    swap(from, to) { for (let i = 0; i < m.length; i++) if (m[i] === from) m[i] = to; return P; },
  };
  return P;
}

// (a buffer's drawing moved by dx, dy: for drawing one picture into a bigger one, or part of it a little to the side)
function shift(P, dx, dy) {
  const c = o => (o && o.clip ? Object.assign({}, o, { clip: [o.clip[0] + dx, o.clip[1] + dy, o.clip[2] + dx, o.clip[3] + dy] }) : o);
  return { w: P.w, h: P.h, get: (x, y) => P.get(x + dx, y + dy), tint: (x, y, a) => P.tint(x + dx, y + dy, a),
    px: (x, y, id, o) => P.px(x + dx, y + dy, id, c(o)), rect: (x, y, w, h, id, o) => P.rect(x + dx, y + dy, w, h, id, c(o)),
    ellipse: (x, y, rx, ry, id, o) => P.ellipse(x + dx, y + dy, rx, ry, id, c(o)),
    capsule: (ax, ay, bx, by, ra, rb, id, o) => P.capsule(ax + dx, ay + dy, bx + dx, by + dy, ra, rb, id, c(o)),
    poly: (pts, id, o) => P.poly(pts.map(([x, y]) => [x + dx, y + dy]), id, c(o)), line: (x0, y0, x1, y1, id, o) => P.line(x0 + dx, y0 + dy, x1 + dx, y1 + dy, id, c(o)) };
}

// ── Finishing: outline, shade, light, cast shadows, tint ──
function render(P, mats, out, opts) {
  const { w, h, m, t } = P, o = opts || {}, img = out || new Uint8ClampedArray(w * h * 4);
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, id = m[i], k = i * 4;
    if (!id) { if (!o.keep) img[k + 3] = 0; continue; }
    const M = mats[id]; if (!M) { img[k + 3] = 0; continue; }
    const R = M.ramp; let c;
    if (M.flat) c = R[M.tone];
    else {
      const n = [get(x, y - 1), get(x + 1, y), get(x, y + 1), get(x - 1, y)];
      const under = id2 => id2 === 0 || (M.inner && id2 !== id && mats[id2] && mats[id2].z < M.z && !mats[id2].flat);
      if (M.outline && n.some(under)) c = M.edge && n.some(q => q !== 0 && q !== id) && !n.includes(0) ? M.edge : R.o;
      else {
        let tone = M.tone, shaded = false;
        for (let s = 1; s <= M.shade && !shaded; s++) if (get(x + s, y + s) !== id) shaded = true;
        const above = n[0]; if (above && above !== id && mats[above] && mats[above].cast && mats[above].z > M.z) shaded = true;
        if (shaded) tone = tone === 'l' ? 'b' : 'd';
        else if (M.light && get(x - 1, y - 1) !== id && get(x - 1, y) === id && get(x, y - 1) !== id) tone = 'l';
        c = R[tone];
        if (M.tint && t[i]) c = mix(c, tone === 'd' ? mix(M.tint, [40, 0, 20], 0.25) : M.tint, t[i] / 255);
      }
    }
    img[k] = c[0]; img[k + 1] = c[1]; img[k + 2] = c[2]; img[k + 3] = 255;
  }
  return img;
}

// ── Small hand-drawn things: rows of letters, each letter a colour in the palette ('.' or ' ' is nothing) ──
function art(rows, pal) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length)), img = new Uint8ClampedArray(w * h * 4);
  const P = {}; for (const k in pal) P[k] = typeof pal[k] === 'string' ? rgb(pal[k]) : pal[k];
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) { const c = P[row[x]]; if (!c) continue; const k = (y * w + x) * 4; img[k] = c[0]; img[k + 1] = c[1]; img[k + 2] = c[2]; img[k + 3] = 255; } });
  return { w, h, data: img };
}

// ── In the browser: onto a canvas ──
function canvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined' && !root.document) return new OffscreenCanvas(w, h);
  const c = root.document.createElement('canvas'); c.width = w; c.height = h; return c;
}
function toCanvas(rgba, w, h, cv) {
  const c = cv || canvas(w, h); if (c.width !== w) c.width = w; if (c.height !== h) c.height = h;
  const g = c.getContext('2d'), id = g.createImageData(w, h); id.data.set(rgba); g.putImageData(id, 0, 0); return c;
}

const api = { rgb, hex, mix, ramp, mulRamp, mat, buffer, shift, render, art, canvas, toCanvas, toHsl, fromHsl };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Pix = api;
})(typeof window !== 'undefined' ? window : globalThis);
