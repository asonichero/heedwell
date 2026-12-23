// Heedwell — the boxes on the screen: the dialogue box (a portrait, a name, the line, typed out), choices, panels (the study, the
// hearing), notices, and the clock in the corner. Everything here stops the clock while it's open: conversations take no time.
(function (root) {
'use strict';
const $ = s => document.querySelector(s);
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat(9)) if (k != null && k !== false) e.append(k.nodeType ? k : document.createTextNode(String(k)));
  return e;
}

function createUI(G) {
  const layer = $('#ui');
  let open = 0;
  const busy = () => open > 0;
  const hold = () => { open++; G.paused = true; };
  const release = () => { open = Math.max(0, open - 1); G.paused = open > 0; };
  const C = () => root.HeedCast.CAST;

  function portrait(id, mood) {
    const look = id === 'you' ? G.player.look : root.HeedWorld2.lookFor(id);
    // drawn with the figures' own renderer, finer than the walking sprites: their mood on their face, a blink now and then, the mouth
    // moving while their line types out
    const wrap = h('div', { class: 'portrait' }), img = document.createElement('canvas'); img.width = 64; img.height = 64; wrap.append(img);
    const x = img.getContext('2d'); mood = mood || 'calm';
    let talking = false, blinkUntil = 0, nextBlink = performance.now() + 1200 + Math.random() * 2400, shown = '';
    const draw = now => {
      if (now > nextBlink) { blinkUntil = now + 130; nextBlink = now + 2200 + Math.random() * 3200; }
      const open = talking && Math.floor(now / 110) % 2 === 0, key = (open ? 't' : '') + (now < blinkUntil ? 'b' : '');
      if (key === shown) return; shown = key;
      x.clearRect(0, 0, 64, 64); x.drawImage(root.Poses.bust(look, mood, { talk: open, blink: now < blinkUntil }), 0, 0);
    };
    draw(0);
    const tick = now => { if (!wrap.isConnected && shown) return; draw(now); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    wrap.talk = on => { talking = !!on; };
    return wrap;
  }
  // A line of dialogue. Click or press a key to go on (the first press finishes the typing).
  function say(id, text, opts = {}) {
    return new Promise(res => {
      hold();
      const name = id ? (id === 'you' ? G.s.title === 'Sir' || G.s.title === 'Madam' ? 'You' : 'You' : C()[id].short) : (opts.name || '');
      const face = id ? portrait(id, opts.mood) : null;
      const body = h('div', { class: 'line' }), box = h('div', { class: 'dbox' + (id ? '' : ' narr') }, id ? h('div', { class: 'who' }, face, h('div', { class: 'nm' }, name)) : null, body, h('div', { class: 'more' }, '▼'));
      if (face) face.talk(true);
      layer.append(box);
      let i = 0, done = false; const full = String(text);
      const typer = setInterval(() => { i += 2; body.textContent = full.slice(0, i); if (i >= full.length) { clearInterval(typer); done = true; if (face) face.talk(false); } }, 16);
      const next = e => { if (e && e.type === 'keydown' && !['Space', 'Enter', 'KeyE', 'Escape', 'KeyX'].includes(e.code)) return; if (e) e.preventDefault(); if (!done) { clearInterval(typer); body.textContent = full; done = true; if (face) face.talk(false); return; } cleanup(); res(); };
      const cleanup = () => { box.remove(); document.removeEventListener('keydown', next, true); release(); };
      setTimeout(() => { box.addEventListener('click', () => next()); document.addEventListener('keydown', next, true); }, 120);
    });
  }
  // A choice: a list of answers (keys 1–9 pick one; Escape takes the last if it's a way out).
  function choose(prompt, options, opts = {}) {
    return new Promise(res => {
      hold();
      const list = h('div', { class: 'opts' });
      const box = h('div', { class: 'dbox choice' }, opts.id ? h('div', { class: 'who' }, portrait(opts.id, opts.mood), h('div', { class: 'nm' }, C()[opts.id].short)) : null,
        h('div', { class: 'col' }, prompt ? h('div', { class: 'line' }, prompt) : null, list));
      const pick = v => { cleanup(); res(v); };
      options.forEach((o, n) => list.append(h('button', { class: 'opt', disabled: o.disabled, title: o.hint || null, onclick: () => pick(o.value) }, h('span', { class: 'k' }, n + 1), o.label, o.hint ? h('small', {}, o.hint) : null)));
      const key = e => {
        const n = parseInt(e.key, 10);
        if (n >= 1 && n <= options.length && !options[n - 1].disabled) { e.preventDefault(); pick(options[n - 1].value); }
        else if (e.code === 'Escape' && opts.escape !== undefined) { e.preventDefault(); pick(opts.escape); }
      };
      const cleanup = () => { box.remove(); document.removeEventListener('keydown', key, true); release(); };
      layer.append(box); document.addEventListener('keydown', key, true);
      const first = list.querySelector('button:not([disabled])'); if (first) first.focus();
    });
  }
  // A panel: a sheet of paper over the game (the study, the hearing, a charter). Returns { el, close, done (promise) }.
  function panel(title, build, opts = {}) {
    hold();
    let resolve; const done = new Promise(r => { resolve = r; });
    const body = h('div', { class: 'pbody' });
    const closeBtn = opts.noClose ? null : h('button', { class: 'pclose', 'aria-label': 'Close', onclick: () => close() }, '✕');
    const el = h('div', { class: 'panel' + (opts.wide ? ' wide' : '') }, h('div', { class: 'phead' }, h('h2', {}, title), closeBtn), body);
    const veil = h('div', { class: 'veil' }, el);
    layer.append(veil);
    const key = e => { if (e.code === 'Escape' && !opts.noClose) { e.preventDefault(); close(); } };
    document.addEventListener('keydown', key, true);
    function close(v) { if (!veil.isConnected) return; veil.remove(); document.removeEventListener('keydown', key, true); release(); resolve(v); }
    const api = { el, body, close, done, set: (...kids) => body.replaceChildren(...kids.flat(9).filter(Boolean)) };
    build(api);
    return api;
  }
  function toast(text, kind = 'info') {
    const t = h('div', { class: 'toast ' + kind }, text); $('#toasts').append(t);
    setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 5000);
  }
  // The corner: day, time, coin; the prompt for what's in front of you.
  function hud() {
    const s = G.s, H = root.HeedSim;
    $('#hud-day').textContent = H.dayName(s.day) + ', day ' + s.day;
    $('#hud-time').textContent = H.clockShort(s.min);
    $('#hud-coin').textContent = s.ledger.coin;
    const late = s.min >= root.HeedWorld.CURFEW - 30;
    $('#hud-time').classList.toggle('late', late);
    $('#hud-place').textContent = G.maps[G.player.map].name;
  }
  function prompt(text) { const p = $('#prompt'); if (!text) { p.hidden = true; return; } p.hidden = false; p.textContent = text; }
  // A mark over someone's head: something waiting with them (aftercare owed, a breach you know of).
  function marker(id) {
    const s = G.s;
    if (s.aftercareDue[id]) return '♥';
    if (s.incidents.some(i => i.who === id && i.status === 'known')) return '?';
    return null;
  }
  return { h, say, choose, panel, toast, hud, prompt, marker, busy, hold, release, portrait };
}
root.HeedUI = { createUI, h };
})(window);
