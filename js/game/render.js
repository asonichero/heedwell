// Heedwell — drawing a frame: the floor, then everything standing on it sorted by its feet (props, houses, people, animals), then the
// light of the hour (dawn, day, dusk, night; lamplit windows and the hearths inside), at a whole-number zoom with no smoothing.
(function (root) {
'use strict';
const T = 16;

function daylight(min) {
  const h = (((min % 1440) + 1440) % 1440) / 60;
  if (h < 5) return 0; if (h < 7) return (h - 5) / 2; if (h < 18) return 1; if (h < 21) return 1 - (h - 18) / 3; return 0;
}

const animals = new Map();
function animalImg(k, f, fl) { const key = k + f + fl; if (!animals.has(key)) animals.set(key, root.Props.animal(k, f, fl).canvas()); return animals.get(key); }

function createRenderer(canvas, G) {
  const ctx = canvas.getContext('2d');
  const dark = document.createElement('canvas'), dctx = dark.getContext('2d');
  let Z = 3, vw = 0, vh = 0;
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    Z = Math.max(2, Math.floor(Math.min(canvas.width / (24 * T), canvas.height / (13.5 * T))));
    vw = Math.ceil(canvas.width / Z); vh = Math.ceil(canvas.height / Z);
    dark.width = vw; dark.height = vh;
  }
  resize(); window.addEventListener('resize', resize);

  const cam = { x: 0, y: 0 };
  function frameCam(m, fx, fy) {
    const mw = m.W * T, mh = m.H * T;
    cam.x = mw <= vw ? Math.round((mw - vw) / 2) : Math.round(Math.max(0, Math.min(mw - vw, fx - vw / 2)));
    cam.y = mh <= vh ? Math.round((mh - vh) / 2) : Math.round(Math.max(0, Math.min(mh - vh, fy - vh / 2)));
  }

  function sprite(img, x, y, ox, oy) { ctx.drawImage(img, Math.round(x - ox), Math.round(y - oy)); }
  function shadow(x, y, rx, ry) { ctx.fillStyle = 'rgba(20,28,20,0.28)'; ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, 7); ctx.fill(); }
  function person(sheet, a) {
    const f = a.moving ? Math.floor(a.step) % 4 : 0, [sx, sy] = sheet.frame(a.dir, f);
    shadow(a.x, a.y, 5, 2);
    ctx.drawImage(sheet.img, sx, sy, 16, 32, Math.round(a.x - 8), Math.round(a.y - 30), 16, 32);
  }

  function draw(t) {
    const m = G.maps[G.player.map], s = G.s;
    frameCam(m, G.player.x, G.player.y - 8);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#0d0a09'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(Z, 0, 0, Z, -cam.x * Z, -cam.y * Z);
    ctx.drawImage(m.base, 0, 0);
    // water shimmer on the pond and stream (village): a few moving glints
    const x0 = cam.x - 64, x1 = cam.x + vw + 64, y0 = cam.y - 16, y1 = cam.y + vh + 140;
    const list = [];
    for (const it of m.items) if (!it.hidden && it.x + 200 > x0 && it.x - 200 < x1 && it.y > y0 && it.y - 160 < y1) list.push({ y: it.y, f: () => { if (it.shadow) shadow(it.x, it.y, it.shadow.rx, it.shadow.ry); sprite(it.img, it.x, it.y, it.ox, it.oy); } });
    if (m.id === 'village') {
      if (m.wheel) { const wimg = root.Buildings.wheel(Math.floor(t * 3) % 4); list.push({ y: m.wheel.y + 30, f: () => ctx.drawImage(wimg, Math.round(m.wheel.x - wimg.width / 2), Math.round(m.wheel.y - wimg.height / 2)) }); }
      for (const an of G.world.animals) { const img = an.img || null; list.push({ y: an.y, f: () => { const c = animalImg(an.kind, an.frame, an.flip); shadow(an.x, an.y, c.width / 3, 2); ctx.drawImage(c, Math.round(an.x - c.width / 2), Math.round(an.y - c.height + 2)); } }); }
    }
    for (const a of Object.values(G.world.actors)) {
      if (a.map !== m.id || a.hidden || a.doing === 'sleep' && a.path.length === 0 && !m.outdoor && !a.pinned && !a.pose) continue;
      if (a.pose) { list.push({ y: a.y, f: () => G.discipline.drawPose(ctx, a) }); continue; }
      list.push({ y: a.y, f: () => { person(a.sheet, a); if (a.doing === 'incident' && G.saw(a)) bubble(a.x, a.y - 34, '!'); else if (G.ui.marker(a.id)) bubble(a.x, a.y - 34, G.ui.marker(a.id)); } });
    }
    if (!G.player.hidden) list.push({ y: G.player.y, f: () => person(G.player.sheet, G.player) });
    for (const d of G.discipline.drawables(m.id)) list.push({ y: d.y, f: () => d.draw(ctx) });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) it.f();
    // evidence lying about: a glint where it is
    for (const ev of G.evidenceHere()) { const tw = 0.5 + 0.5 * Math.sin(t * 5 + ev.id); ctx.fillStyle = `rgba(255,246,200,${0.5 + tw * 0.5})`; const x = ev.x, y = ev.y - 4 - tw * 2; ctx.fillRect(x - 1, y - 3, 2, 6); ctx.fillRect(x - 3, y - 1, 6, 2); }
    // words said aloud, over their heads
    for (const sp of G.discipline.speechHere(m.id)) words(sp);
    // the light of the hour
    const day = daylight(s.min), night = 1 - day;
    if (m.outdoor ? night > 0.02 : true) {
      const a = m.outdoor ? night * 0.72 : 0.12 + night * 0.35;
      dctx.globalCompositeOperation = 'source-over'; dctx.clearRect(0, 0, vw, vh);
      dctx.fillStyle = m.outdoor ? `rgba(14,18,52,${a})` : `rgba(26,14,8,${a})`; dctx.fillRect(0, 0, vw, vh);
      dctx.globalCompositeOperation = 'destination-out';
      for (const L of m.lights) {
        if (L.day && night > 0.5) continue;
        const flick = L.fire ? 1 + 0.06 * Math.sin(t * 9 + L.x) + 0.04 * Math.sin(t * 23) : 1, r = L.r * flick, x = L.x - cam.x, y = L.y - cam.y;
        if (x < -r || y < -r || x > vw + r || y > vh + r) continue;
        const g = dctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(0,0,0,0.95)'); g.addColorStop(1, 'rgba(0,0,0,0)');
        dctx.fillStyle = g; dctx.beginPath(); dctx.arc(x, y, r, 0, 7); dctx.fill();
      }
      ctx.setTransform(Z, 0, 0, Z, 0, 0); ctx.drawImage(dark, 0, 0);
      // a warm glow on top where the lamps are
      ctx.globalCompositeOperation = 'lighter';
      ctx.setTransform(Z, 0, 0, Z, -cam.x * Z, -cam.y * Z);
      const glow = m.outdoor ? night : 0.5 + night * 0.5;
      for (const L of m.lights) {
        if (L.day) continue; if (!L.warm) continue;
        const r = L.r * 0.8, g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, r); g.addColorStop(0, `rgba(255,170,70,${0.22 * glow * L.warm})`); g.addColorStop(1, 'rgba(255,140,40,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(L.x, L.y, r, 0, 7); ctx.fill();
      }
      if (m.outdoor) { ctx.globalAlpha = Math.min(1, night * 1.3); for (const it of m.items) if (it.lit && it.x + 200 > x0 && it.x - 200 < x1) ctx.drawImage(it.lit, Math.round(it.x - it.ox), Math.round(it.y - it.oy)); ctx.globalAlpha = 1; }
      ctx.globalCompositeOperation = 'source-over';
    }
  }
  function bubble(x, y, ch) {
    ctx.fillStyle = '#fff8e8'; ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 1;
    ctx.fillRect(Math.round(x) - 4, Math.round(y) - 8, 9, 9); ctx.strokeRect(Math.round(x) - 3.5, Math.round(y) - 7.5, 8, 8);
    ctx.fillStyle = ch === '!' ? '#b02a1a' : '#3a5a8a'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center'; ctx.fillText(ch, Math.round(x) + 0.5, Math.round(y) - 0.5);
  }
  function words(sp) {
    ctx.font = '6px monospace'; const t = sp.text.length > 34 ? sp.text.slice(0, 33) + '…' : sp.text, w = Math.ceil(ctx.measureText(t).width) + 6;
    const x = Math.round(sp.x - w / 2), y = Math.round(sp.y - 10);
    ctx.fillStyle = 'rgba(255,248,232,0.94)'; ctx.fillRect(x, y, w, 9); ctx.strokeStyle = sp.who === 'you' ? '#3a5a8a' : '#6a2a2a'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 8);
    ctx.fillStyle = '#2a1a12'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x + 3, y + 5);
  }
  // screen position of a world point (for DOM labels)
  const toScreen = (x, y) => ({ x: (x - cam.x) * Z / (window.devicePixelRatio || 1), y: (y - cam.y) * Z / (window.devicePixelRatio || 1) });
  return { draw, resize, toScreen, get zoom() { return Z; }, daylight };
}
root.HeedRender = { createRenderer, daylight };
})(window);
