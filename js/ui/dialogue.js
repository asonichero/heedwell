// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/ui/dialogue.js).
// Subbi: the conversation box. It plays js/talk.js's conversations (the terms, aftercare, a serious talk) and single exchanges (asking
// about something you've found), centred over the room: their card on top, with their portrait in the expression the line names; and under
// it, in the same place, your card when you speak or the choices when you choose. Their card stays while you speak, their last line dimmed,
// their face reacting to what you're saying (the line's `react`, or attentive). Lines type out; a tap finishes the line, the next goes on.
//
//   const D = Dialogue.create({ name, look, body }) · await D.line({ who, text, expr, react }, hold) · await D.choose(options, prompt, note) → option
//   (note: a word to you, over the choices, that isn't theirs to say: that they're grounded, say; or an element: their drawing, held up)
//   · D.io({ took }) (for Talk.play) · D.close() · await D.say(text, expr, who?) (a single line, then a tap)
(function (root) {
'use strict';
const Pix = root.Pix, Figure = root.Figure;
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = pn(text); return e; }
// (the sub's pronouns in what's shown: js/sub.js's Sub.pn)
const pn = t => (root.Sub && root.Sub.pn ? root.Sub.pn(t) : t);
// (a card: who's speaking, what they say, and the arrow to go on)
function card(cls, who) {
  const box = el('div', 'box panel ' + cls), left = el('div'), name = el('div', 'who' + (cls === 'you' ? ' you' : ''), who), txt = el('div', 'txt'), next = el('div', 'next', '▸');
  left.append(name, txt); box.append(left, next);
  return { box, txt, next };
}
function create(who) {
  const wrap = el('div'); wrap.id = 'talk';
  const stack = el('div', 'stack'), them = card('sub', who.name), me = card('you', 'You'), choices = el('div', 'choices'), lower = el('div', 'lower');
  const cv = el('canvas'); cv.width = 48; cv.height = 48; them.box.insertBefore(cv, them.next);
  them.txt.textContent = '…'; them.box.classList.add('listening');
  me.box.style.display = 'none';
  // (under their card, a place kept for your card or the choices, so their card doesn't move as they come and go)
  lower.append(me.box, choices); stack.append(them.box, lower); wrap.appendChild(stack); document.body.appendChild(wrap);
  let typing = null, onTap = null, faceNow = null, reactT = null;
  // (a tap anywhere finishes the line, or goes on)
  wrap.addEventListener('click', () => { if (typing) { typing.finish(); return; } if (onTap) { const f = onTap; onTap = null; f(); } });
  function face(expr) { const e = expr || 'neutral'; if (e === faceNow) return; faceNow = e; const P = Figure.portrait(who.look, { body: who.body, expr: e }); Pix.toCanvas(P.data, P.w, P.h, cv); }
  face(who.expr);
  function type(c, text) {
    return new Promise(res => {
      let i = 0, done = false; c.txt.textContent = ''; c.next.style.visibility = 'hidden';
      const finish = () => { if (done) return; done = true; clearInterval(iv); c.txt.textContent = text; typing = null; res(); };
      const iv = setInterval(() => { i += 2; c.txt.textContent = text.slice(0, i); if (i >= text.length) finish(); }, 22);
      typing = { finish };
    });
  }
  async function line(step, hold) {
    const you = step.who === 'you', c = you ? me : them;
    clearTimeout(reactT); choices.innerHTML = '';
    if (you) {
      // (their card stays: their last line dimmed, their face reacting as you go)
      them.box.classList.add('listening'); me.box.style.display = '';
      reactT = setTimeout(() => face(step.react || 'concerned'), Math.min(700, 12 * (step.text || '').length));
    } else { them.box.classList.remove('listening'); me.box.style.display = 'none'; face(step.expr || who.expr); }
    await type(c, pn(step.text) || '…');
    if (you) { clearTimeout(reactT); face(step.react || 'concerned'); }
    if (hold === 'choices') return;
    c.next.style.visibility = 'visible';
    await new Promise(r => { onTap = r; });
    c.next.style.visibility = 'hidden';
  }
  function choose(options, prompt, note) {
    if (prompt && prompt.trim()) { them.box.classList.remove('listening'); them.txt.textContent = pn(prompt); }
    return new Promise(res => {
      choices.innerHTML = '';
      if (note) choices.appendChild(typeof note === 'string' ? el('div', 'note panel small', note) : note);
      for (const o of options) {
        const b = el('button', 'btn', o.label); b.addEventListener('click', e => { e.stopPropagation(); choices.innerHTML = ''; res(o); });
        choices.appendChild(b);
      }
    });
  }
  const say = (text, expr, w) => line({ who: w || 'sub', text, expr }, 'click');
  const io = o => ({ line, choose, took: x => o && o.took && o.took(x) });
  const close = () => { if (typing) typing.finish(); clearTimeout(reactT); wrap.remove(); };
  return { line, choose, say, io, close, face, el: wrap };
}
const api = { create };
root.Dialogue = api;
})(typeof window !== 'undefined' ? window : globalThis);
