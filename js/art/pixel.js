// Heedwell — the pixel painter. Everything the village shows is painted here, in code, pixel by pixel, at 16 pixels a tile (the
// characters 16 by 32), then drawn scaled up with no smoothing. Nothing is loaded: the art is original and made at start-up.
//
// A painter (Pix) wraps an ImageData with a few tools: set and blend pixels, fill shapes with a shading function, dither, scatter,
// and an outline pass that rims a shape with a darker shade of its own colour (the way hand-made pixel art does, never flat black).
//
//   const p = Pix.make(w, h); p.set(x, y, '#aabbcc'); p.outline(); const canvas = p.canvas();
//   Pix.ramp('grass', i) → a colour from a material's ramp (0 darkest)
(function (root) {
'use strict';

// ── Colour ──────────────────────────────────────────────────────
const hex = c => {
  if (Array.isArray(c)) return c;
  if (c && typeof c === 'object' && c.length >= 3) return [c[0], c[1], c[2], c.length > 3 ? c[3] : 255];
  if (typeof c === 'number') return [(c >> 16) & 255, (c >> 8) & 255, c & 255, 255];
  let s = c.replace('#', ''); if (s.length === 3) s = s.split('').map(ch => ch + ch).join('');
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), s.length >= 8 ? parseInt(s.slice(6, 8), 16) : 255];
};
const css = c => { const [r, g, b, a] = hex(c); return a === 255 ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${(a / 255).toFixed(3)})`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => { a = hex(a); b = hex(b); return [0, 1, 2, 3].map(i => Math.round(a[i] + (b[i] - a[i]) * t)); };
// Shade a colour toward warm light (t > 0) or cool shadow (t < 0), the way pixel artists hue-shift: shadows go toward blue-purple,
// highlights toward yellow.
function shade(c, t) {
  c = hex(c);
  if (t > 0) return mix(c, [255, 246, 200, c[3]], clamp(t, 0, 1));
  return mix(c, [34, 26, 58, c[3]], clamp(-t, 0, 1));
}
// A ramp of n shades from one colour: dark to light.
function rampOf(c, n = 5, spread = 0.55) { const out = []; for (let i = 0; i < n; i++) { const t = (i / (n - 1) - 0.5) * 2 * spread; out.push(shade(c, t)); } return out; }

// The materials. Each is darkest first. Picked to sit together: warm, saturated, a little soft, never pure black.
const RAMPS = {
  grass:   ['#2c4f2c', '#3b6b31', '#4f8a37', '#69a73f', '#8cc152', '#b4d86c'],
  turf:    ['#335a2e', '#447a34', '#5b993d', '#78b548', '#9ccd5c', '#c4e27a'],
  meadow:  ['#3a5a2a', '#4d7633', '#65933c', '#84ad48', '#a8c75c', '#cfe07a'],
  dirt:    ['#5a3b26', '#7a5234', '#946a44', '#ad8556', '#c7a26e', '#dcc08c'],
  earth:   ['#4a3020', '#62402a', '#7a5636', '#946c46', '#ad8658'],
  sand:    ['#8a7048', '#a88a5a', '#c2a46e', '#d8bc84', '#ead29e'],
  stone:   ['#3c3a44', '#55545e', '#706f78', '#8e8c92', '#aeaaac', '#cfcac4'],
  cobble:  ['#46404a', '#5e5862', '#7a7278', '#968e90', '#b4aaa6', '#d0c6bc'],
  water:   ['#1d3e64', '#24557e', '#2f6e96', '#3f8aac', '#5aa6c0', '#8ccad6', '#d0eef0'],
  wood:    ['#3a2418', '#553422', '#704630', '#8c5c3c', '#a8764c', '#c49464'],
  plank:   ['#4a2e1c', '#66402a', '#845436', '#a06a44', '#ba8456', '#d2a06e'],
  oak:     ['#2e1c12', '#46291a', '#5e3a24', '#784c30', '#90603e'],
  thatch:  ['#5a4020', '#7a5a2e', '#9a763c', '#b8924c', '#d2ae62', '#e8cc84'],
  lime:    ['#8e8472', '#aca08a', '#c8bca2', '#ddd2b8', '#ece4cc', '#f8f2de'],
  slate:   ['#2a2c3c', '#3a3e52', '#4c5268', '#60687e', '#7a8296'],
  tile:    ['#5a2a24', '#7a3a2e', '#984a38', '#b25e44', '#c87a56', '#dc9a6e'],
  leaf:    ['#1e3a26', '#2a5030', '#386a36', '#4c863c', '#66a246', '#8cbe58', '#b2d670'],
  pine:    ['#14302a', '#1c4232', '#26563a', '#326c42', '#43844c', '#5c9c58'],
  bark:    ['#2a1a14', '#3e281c', '#563826', '#6e4a32', '#88603e'],
  hedge:   ['#1e3a22', '#2a4e2a', '#386632', '#4a7e3a', '#609844', '#7eb252'],
  iron:    ['#1c1a20', '#2c2a30', '#3e3c44', '#55545c', '#727078', '#9a98a0'],
  brass:   ['#5a3a14', '#7a5420', '#a07430', '#c49a44', '#e2c26a'],
  straw:   ['#7a5a26', '#9a7632', '#b8943e', '#d4b052', '#ead07a'],
  cloth:   ['#3a2a3a', '#5a4458', '#7a6278', '#9a8496', '#bca8b4'],
  wool:    ['#8a847c', '#aaa49a', '#c8c2b6', '#e2ddd0', '#f6f2e8'],
  night:   ['#0c1020', '#141a30', '#1c2440'],
};
const ramp = (name, i) => { const r = RAMPS[name]; return hex(r[clamp(Math.round(i), 0, r.length - 1)]); };

// ── Random ──────────────────────────────────────────────────────
function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// A hash of integer coordinates to 0..1 (stable: the same place always gets the same value).
function hash2(x, y, s = 0) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// Smooth value noise, for organic edges and patches.
function noise2(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, s = 0, oct = 3) { let t = 0, amp = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { t += noise2(x * f, y * f, s + i * 17) * amp; n += amp; amp *= 0.5; f *= 2; } return t / n; }
// Ordered dither threshold (4x4 Bayer), 0..1.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

// ── The painter ─────────────────────────────────────────────────
const mkCanvas = (w, h) => {
  if (typeof OffscreenCanvas !== 'undefined' && !root.document) return new OffscreenCanvas(w, h);
  const c = root.document.createElement('canvas'); c.width = w; c.height = h; return c;
};
function make(w, h) {
  const data = new Uint8ClampedArray(w * h * 4);
  const p = {
    w, h, data,
    inside: (x, y) => x >= 0 && y >= 0 && x < w && y < h,
    get(x, y) { x |= 0; y |= 0; if (!p.inside(x, y)) return [0, 0, 0, 0]; const i = (y * w + x) * 4; return [data[i], data[i + 1], data[i + 2], data[i + 3]]; },
    alpha(x, y) { x |= 0; y |= 0; return p.inside(x, y) ? data[(y * w + x) * 4 + 3] : 0; },
    set(x, y, c) { x |= 0; y |= 0; if (!p.inside(x, y) || c == null) return; c = hex(c); const i = (y * w + x) * 4; if (c[3] >= 255) { data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255; } else if (c[3] > 0) p.blend(x, y, c); },
    blend(x, y, c) { x |= 0; y |= 0; if (!p.inside(x, y)) return; c = hex(c); const i = (y * w + x) * 4, a = c[3] / 255, ba = data[i + 3] / 255, oa = a + ba * (1 - a); if (oa <= 0) return;
      for (let k = 0; k < 3; k++) data[i + k] = (c[k] * a + data[i + k] * ba * (1 - a)) / oa; data[i + 3] = oa * 255; },
    // Set only where something is already painted (to shade a shape without spilling).
    over(x, y, c) { if (p.alpha(x, y) > 0) p.set(x, y, c); },
    rect(x, y, rw, rh, c) { for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) p.set(x + i, y + j, typeof c === 'function' ? c(x + i, y + j, i, j) : c); },
    hline(x0, x1, y, c) { for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) p.set(x, y, c); },
    vline(x, y0, y1, c) { for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) p.set(x, y, c); },
    line(x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
      for (;;) { p.set(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } } },
    // A filled ellipse; c may be a function (x, y, nx, ny) with nx, ny in -1..1 across it, for shading.
    ellipse(cx, cy, rx, ry, c) {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry; if (nx * nx + ny * ny > 1) continue;
        p.set(x, y, typeof c === 'function' ? c(x, y, nx, ny) : c);
      }
    },
    // A filled polygon (even-odd), c as for ellipse with (x, y).
    poly(pts, c) {
      let y0 = Infinity, y1 = -Infinity; for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y + 0.5) !== (by <= y + 0.5)) xs.push(ax + (y + 0.5 - ay) / (by - ay) * (bx - ax)); }
        xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) p.set(x, y, typeof c === 'function' ? c(x, y) : c);
      }
    },
    // Rim every painted pixel that touches an unpainted one (4-neighbours) with a darker shade of itself. Only outside edges; `amt` how dark.
    outline(amt = 0.62, opts = {}) {
      const src = new Uint8ClampedArray(data), A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : src[(y * w + x) * 4 + 3];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (src[i + 3] < 128) continue;
        const edge = A(x - 1, y) < 128 || A(x + 1, y) < 128 || A(x, y - 1) < 128 || A(x, y + 1) < 128;
        if (!edge) continue;
        if (opts.skipTop && A(x, y - 1) < 128 && A(x - 1, y) >= 128 && A(x + 1, y) >= 128) { /* keep a soft top */ }
        const c = shade([src[i], src[i + 1], src[i + 2], 255], -amt); data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
      }
    },
    // Add a 1px outline *outside* the shape, in a dark tone of the neighbouring colour.
    outerline(amt = 0.7, color = null) {
      const src = new Uint8ClampedArray(data), A = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? 0 : src[(y * w + x) * 4 + 3];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (src[i + 3] >= 128) continue;
        let n = null; for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (A(x + dx, y + dy) >= 128) { const j = ((y + dy) * w + x + dx) * 4; n = [src[j], src[j + 1], src[j + 2], 255]; break; }
        if (!n) continue; const c = color ? hex(color) : shade(n, -amt); data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2]; data[i + 3] = 255;
      }
    },
    // Copy another painter (or part of one) in, over what's there.
    draw(q, dx = 0, dy = 0, flip = false) { for (let y = 0; y < q.h; y++) for (let x = 0; x < q.w; x++) { const c = q.get(flip ? q.w - 1 - x : x, y); if (c[3]) p.set(dx + x, dy + y, c); } },
    flipped() { const q = make(w, h); q.draw(p, 0, 0, true); return q; },
    canvas() { const c = mkCanvas(w, h), x = c.getContext('2d'); x.putImageData(new ImageData(data, w, h), 0, 0); return c; },
    clear() { data.fill(0); },
  };
  return p;
}

// A stamp of a few pixels from a little map: rows of characters, each mapped through `key` to a colour ('.' or ' ' is empty).
function stamp(p, x, y, rows, key, flip = false) {
  rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[flip ? row.length - 1 - i : i], c = key[ch]; if (c != null) p.set(x + i, y + j, c); } });
}

root.Pix = { make, stamp, hex, css, mix, shade, rampOf, ramp, RAMPS, rng, hash2, noise2, fbm, bayer, clamp, mkCanvas };
})(typeof window !== 'undefined' ? window : globalThis);
