// Heedwell: ported from subbi (github.com/asonichero/subbi, js/ui/spank.js). Two changes: o.holdBack goes through to js/correction.js, and
// when a resident holds back their word, the bar shows a warning that stays (css: .bar.heldback) with a word to you under it.
// Subbi: the spanking, played: js/correction.js (Thorn's session, in 2D) with the close-up from above (js/ui/scene.js), their face beside it
// (we can't see it from up here), what's said, and your controls: start and stop, soothe, the cream, the pace and how hard, which side, where, the hand
// or an implement (a row of icons, as many as fit, and … for all of them; one agreed for later greyed, till it's open: then picked, you ask
// them first), over the sofa or over your lap (the belt over the sofa only), their clothes, Count them, and ending it. A hand back over their
// seat waits for you: tell them to move it, or hold the wrist. Their word stops everything at once, and nothing here can override it.
//
// One screen, two ways. A correction (and maintenance): their word alone, Red, stops it. Play (a race's forfeit, a role play, "you asked for
// it", "because I want to"): their colours too (lights), with Colour? to check in, a line of guidance, yellow with why and what'd put it
// right, and red, which stops it as their word does. In both, everything's yours: it's warmed up first, with your hand (an implement's to hand
// once they're warm: js/correction.js), and a count, a stroke at a time with them counting, comes when you say: as many as you like (Count
// them), or what's set (a race's owed, a role's own part). The count done, it's back to as it comes. Only their word, or red, ends it before
// you do.
//
//   Spank.open({ look, body, profile, rel, marks, implement?, position?, clothes?, warm?, rng, voice, name, word, scale, hideMarks, still,
//     lights?, say, attitude?, more?, strokes?, set?, count0?, real?, gate?, covers? })
//   → Promise<result> (js/correction.js's result, and forfeit: the counts in it, together { counted, total, extra, forgot, missed, lost,
//     attitude, shh, called }; called (their attitude, called: play no more); set { done, n, implement, counted }; gate)
//
//   (implement, position: what's in your hand and where they are to begin with, if they're warm enough for it (warm: how warm they start, the
//   correction test's); else your hand, across your knee, and it's to hand once they're warm)
//   (say(key, fills) → line: the count's lines for Count them; attitude: how much attitude there'd be in a count, sour; more: play, how many
//   counts they may "forget", wanting more: they "forget", and it only sticks if you call it out, then that one doesn't count, and it's one
//   more. A count goes missing in a correction when it's too much to keep track of, or with attitude, when they're sour. strokes: [fewest,
//   most, usual], how many Count them offers)
//   (set: { n, implement, position, label, button, title?, say, pre ('race_' | 'count_'), attitude, more?, bare?, owed? (in words, kept in
//   sight all through), fade? (a role's own part: behind a fade to black, a card over the dark, and once they're past fighting it), receptive?,
//   (implement and position null: what's in your hand, where they are: a role's count when its own implement isn't theirs yet),
//   shh?, chef? }: the count that's set, opening once they're warm enough for its implement (and never before halfway): bare if it says so,
//   up and where it's given, its implement in your hand, and their ache settled to leave room for it. The library's taken quietly: a count
//   cried out, and Shh is one more. The kitchen's counted "Chef": a number without it, and What do we say? is that one again, and one more.)
//   (count0: counted from the start, as many, with what's in your hand: the correction test's)
//   (play, sour: their attitude in the count, twice or more, and That's attitude is yours to call. Called, it's play no more: their colours
//   go, what's set is dropped, and it's a correction from there, their word alone stopping it. real: { voice, say, called() → your line, reply() → theirs }:
//   as themselves, from then on)
//   (gate { open: [k], ask(k) → { you, text, yes }, offer?: { implement, on: [k], text }, take(k) }: implements open for them (js/world.js's
//   gates), not theirs yet. Picked, you ask them first (ask: your line, their answer); yes, it's in your hand, not yet, it's greyed again.
//   Their offer, in a correction: once they're into it with the rung below (on) and taking it well, they say they could take it; take it
//   up (take), and it's in your hand. The result has gate { asked: { k: yes }, offered, taken })
(function (root) {
'use strict';
const { Correction, SceneView, Figure, Pix, Icons, Sub } = root;
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = pn(text); return e; }
// (the sub's pronouns in what's shown: js/sub.js's Sub.pn)
const pn = t => (root.Sub && root.Sub.pn ? root.Sub.pn(t) : t);
const btn = (label, cls, fn) => { const b = el('button', 'btn' + (cls ? ' ' + cls : ''), label); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; };
const AREAS = [['cheek', 'Cheeks'], ['sitspot', 'Sit spots'], ['thighs', 'Thighs']];
const SIDES = [['alt', 'Both'], ['L', 'Left'], ['R', 'Right']];
const IMPL = root.Sub.IMPL_LABEL, NAME = root.Sub.IMPL_NAME;
// (under the bar, what the band's called: short enough to sit on one line beside their colour)
const BAND_SHORT = { composed: 'Composed', flinching: 'Flinching', struggling: 'Struggling', 'close to the edge of resistance': 'Close to the edge', 'past the edge of resistance': 'Past the edge', 'too harsh': 'Too harsh' };
// (a count: from halfway warm, the race's dozen)
const COUNT_WARM = 0.5;

function open(o) {
  return new Promise(resolve => {
    const SET = o.set || null, FADE = !!(SET && SET.fade);
    // (play: their colours, till their attitude's called)
    let lights = !!o.lights, called = false;
    const WF = Correction.WARM_FOR, startK = o.implement || 'hand', ready0 = (o.warm || 0) >= (WF[startK] || 0) - 1e-9;
    const c = Correction.create({ profile: o.profile, rel: o.rel, position: ready0 ? o.position || 'otk' : 'otk', implement: ready0 ? startK : 'hand', clothes: Object.assign({ top: 'down', bottoms: 'up', under: 'up' }, o.clothes),
      marks: o.marks, rng: o.rng, voice: o.voice, holdBack: o.holdBack, coverWaits: true, covers: o.covers !== false, lights, warm: o.warm, keep: SET ? SET.implement : null });
    const skirt = (o.look && o.look.bottomsStyle) === 'skirt';
    // ── The view ──
    const wrap = el('div'); wrap.id = 'scene';
    const view = el('div', 'view'), cv = el('canvas', 'main'), face = el('canvas', 'face'), phase = el('div', 'phase panel'), said = el('div', 'said panel gone');
    face.width = 48; face.height = 48;
    // (their state, top right, and the sound switch beside it: the smacks are heard, nothing else is, and never a voice)
    const corner = el('div', 'corner'), snd = btn('', 'ibtn', () => { const S = root.Sound; if (S) S.set(!S.on()); sndIcon(); });
    snd.dataset.a = 'Sound';
    function sndIcon() {
      const S = root.Sound, on = !!(S && S.on()); snd.innerHTML = ''; const i = el('img'); i.src = Icons.url(on ? 'sound' : 'mute', 1); i.alt = ''; snd.appendChild(i);
      snd.title = on ? 'Sound’s on (tap to turn it off)' : 'Sound’s off (tap to turn it on)'; snd.setAttribute('aria-label', snd.title); snd.setAttribute('aria-pressed', String(on));
    }
    sndIcon(); corner.append(phase, snd);
    view.append(cv, face, corner, said);
    // (as wide as the controls under it: css/app.css)
    const V = SceneView.create(cv, { look: o.look, body: o.body, hideMarks: !!o.hideMarks, still: !!o.still });
    // ── The controls ──
    const ctl = el('div', 'ctl');
    // (what's owed, kept in sight all through; or, their attitude called, what it is now)
    const noteL = el('div', 'owed', SET && SET.owed ? SET.owed : '');
    const dist = el('div', 'dist'), bar = el('div', 'bar'), fill = el('i'), bandLab = el('span', null, '');
    const MAX = c.harshAt * 1.05;
    for (const at of [0.3, 0.6, 0.9, 1]) { const b = el('b'); b.style.left = (at / MAX * 100) + '%'; bar.appendChild(b); }
    const hb = el('b', 'harsh'); hb.style.left = (c.harshAt / MAX * 100) + '%'; bar.append(hb, fill);
    dist.append(el('span', null, '{Them}'), bar);
    const bandRow = el('div', 'lab'); bandRow.appendChild(bandLab);
    // ── Their colours (play): where they are, Colour? to ask, a line of guidance, and yellow's what-for and what'd put it right ──
    const LIGHT = { green: 'Green', yellow: 'Yellow', red: 'Red' }, WHY = { fast: 'too fast', hard: 'too hard', implement: 'not that', much: 'it’s a lot' };
    const FIX = { fast: 'Slow the pace, and {they}’ll say green.', hard: 'Go lighter, and {they}’ll say green.', implement: 'Back to your hand (or something else), and {they}’ll say green.', much: 'Let {them} breathe: soothe, or bring it to an end.' };
    const lightL = el('span', 'light green'), askB = btn('Colour?', 'ask', () => { c.checkIn(); sync(); }), guide = el('div', 'guide');
    askB.title = pn('Ask {them} {their} colour: green, or yellow before it builds');
    const yel = el('div', 'yellow panel hide'), yelT = el('b'), yelS = el('small'), yelB = el('div', 'fixes');
    yel.append(yelT, yelS, yelB);
    if (lights) { bandRow.classList.add('lights'); bandRow.append(lightL, askB); }
    function drawYellow(why) {
      const fix0 = counting && why === 'much' ? 'Give {them} a moment, and {they}’ll say green.' : FIX[why];
      yelT.textContent = pn(`Yellow: ${WHY[why] || 'yellow'}.`); yelS.textContent = pn(fix0 + ' Carry on as you were, and it’s red.'); yelB.innerHTML = '';
      const fix = (label, fn) => yelB.appendChild(btn(label, 'big', () => { fn(); sync(); }));
      if (!counting) {
        if (why === 'fast') fix('Slower', () => c.set({ pace: Math.max(0.5, c.st.pace - 0.5) }));
        if (why === 'hard') fix('Lighter', () => c.set({ strength: Math.max(0.5, c.st.strength - 0.25) }));
        if (why === 'implement') fix('Back to the hand', () => c.implement('hand'));
        if (why === 'much') { fix('Soothe', () => c.set({ soothe: true })); fix('That’s enough', () => c.end()); }
      }
    }
    // (when what's set opens: warm enough for its implement, and never before halfway)
    const SET_WARM = SET ? Math.max(COUNT_WARM, WF[SET.implement] || 0) : 0;
    let setDone = false;
    function guideText() {
      const L = c.lights, D = c.distress(), k = c.phase().key;
      // (counting: no tips; the count's enough to be going on with)
      if (!L || L.color !== 'green' || counting || ['ending', 'over', 'word', 'red'].includes(k)) return '';
      if (!c.hits) return 'Warm up first, with your hand: steady and firm, then build. {They}’ll call yellow if something’s off, and red stops it.';
      if (D >= 1.5) return 'Near {their} limit: ease off, soothe, or bring it to an end.';
      if (D >= 1) return 'Past the edge: this is where it feels real. Check in now and then.';
      if (SET && !setDone && c.warm >= SET_WARM) {
        const what = SET.implement ? NAME[SET.implement] : `the count of ${SET.n}`;
        if (!FADE && !SET.receptive) return 'Warm enough: settle what’s owed when you’re ready.';
        return c.receptive ? `Past fighting it: ${what}, when you’re ready.` : `Warmed up. Keep on till {they} stop{s} fighting it; then ${what}.`;
      }
      if (c.warm < 0.5) return 'Warming up: keep it steady and firm for now.';
      if (c.warm < 1) return 'Warming up: you can build a little now.';
      return 'Warmed up: build as you like. The edge is the bar’s middle mark.';
    }
    const runB = btn('Spank', 'go big run', () => { if (c.st.soothe) c.set({ soothe: false }); if (c.st.cream) c.cream(false); c.run(); sync(); });
    const sootheB = btn('Soothe', 'big', () => { c.set({ soothe: !c.st.soothe }); sync(); });
    // (the cream: on bare skin, so it lowers what's in the way; worked in after the last smack, it eases sitting on it for hours)
    const creamB = btn('Cream', 'big', () => { c.cream(!(c.st.cream || c.st.creamNext)); sync(); }); creamB.title = pn('Some cream on {their} marks');
    const two = el('div', 'two three'); two.append(runB, sootheB, creamB);
    const stepper = (label, key, lo, hi, step, fmt) => {
      const box = el('div'), lab = el('div', 'lab', label), row = el('div', 'step'), v = el('span', 'v');
      const set = d => { c.set({ [key]: Math.round(Math.min(hi, Math.max(lo, c.st[key] + d)) * 100) / 100 }); sync(); };
      row.append(btn('−', '', () => set(-step)), v, btn('+', '', () => set(step))); box.append(lab, row);
      return { box, draw: () => { v.textContent = fmt(c.st[key]); } };
    };
    const pace = stepper('Pace', 'pace', 0.5, 2, 0.25, x => x <= 0.75 ? 'Slow' : x <= 1.25 ? 'Steady' : x <= 1.75 ? 'Brisk' : 'Fast');
    const hard = stepper('How hard', 'strength', 0.5, 1.5, 0.25, x => x <= 0.75 ? 'Light' : x <= 1.0 ? 'Firm' : x <= 1.25 ? 'Hard' : 'Very hard');
    const two2 = el('div', 'two'); two2.append(pace.box, hard.box);
    const segs = [];
    // (quiet: no heading over it, the buttons say what they're for; it's there for a screen reader. Fewer lines, so it all fits a phone)
    const seg = (label, opts, get, set, quiet) => {
      const box = el('div'), d = el('div', 'seg'); d.setAttribute('role', 'group'); d.setAttribute('aria-label', pn(label));
      if (quiet) box.append(d); else box.append(el('div', 'lab', label), d);
      const draw = () => { d.innerHTML = ''; for (const [v, l] of opts()) d.appendChild(btn(l, v === get() ? 'on' : '', () => { set(v); sync(); })); };
      segs.push(draw); return box;
    };
    const areaS = seg('Where', () => AREAS, () => c.st.area, v => c.set({ area: v }));
    const sideS = seg('Which side', () => SIDES, () => c.st.side, v => c.set({ side: v }), true);
    // ── With: your hand, or an implement, an icon each, as many as fit the row, and … for all of them; one agreed for later, not yet
    // theirs, greyed, and any of them till they're warm enough for it. And where, beside them: over the sofa, or over your lap, whichever
    // they're not. The belt's over the sofa only: picked across your lap, up they get; back over your lap with it, it's the hand. A move
    // asked for mid-swing goes once that one's landed. Nothing's counted of itself: Count them, for that ──
    const LATER = o.profile.limits.later || [], GATE = o.gate || null, OPEN = new Set((GATE && GATE.open) || []), opened = new Set(), refused = new Set();
    const allowed = k => k === 'hand' || Sub.allows(o.profile, 'spanking', k) || opened.has(k);
    // (open for them, not theirs yet: picked, you ask first. Not yet, and it's greyed again. And not till they're warm enough for it)
    const askable = k => !allowed(k) && OPEN.has(k) && !refused.has(k), locked = k => !allowed(k) && !askable(k), cold = k => !c.warmFor(k);
    const gateRes = { asked: {}, offered: null, taken: null };
    const TOOLS = Object.keys(IMPL).filter(k => allowed(k) || LATER.includes(k));
    const icon = k => { const i = el('img'); i.src = Icons.url(k === 'hand' ? 'spanking' : k, 1); i.alt = ''; return i; };
    const toolRow = el('div', 'tools'), toolB = {};
    for (const k of TOOLS) { const b = btn('', 'tool', () => tool(k)); b.append(icon(k)); b.title = pn(IMPL[k]); b.setAttribute('aria-label', b.title); toolB[k] = b; }
    const moreB = btn('…', 'tool more', () => openTools()); moreB.title = 'Everything to hand'; moreB.setAttribute('aria-label', 'Everything to hand');
    const posB = btn('Over the sofa', 'pos', () => flip());
    toolRow.append(...TOOLS.map(k => toolB[k]), moreB, posB);
    const toolNote = k => (askable(k) ? (cold(k) ? 'New to {them}: once {theyre} warm, ask first' : 'New: ask {them} first') : locked(k) ? 'Not yet' : cold(k) ? 'Once {theyre} warm' : c.st.implement === k ? 'In your hand'
      : k === 'belt' && c.st.position !== 'arm' ? 'Over the sofa for it' : 'Into your hand');
    let want = null, fitKey = '';
    function tool(k) {
      if (c.st.act || cold(k)) return;
      if (askable(k)) return openAsk(k);
      if (locked(k)) return;
      if (k !== c.st.implement) { if (k === 'belt' && c.st.position !== 'arm') { want = ['arm', 'belt']; goWant(); } else c.implement(k); }
      sync();
    }
    function flip() {
      if (c.st.act) return;
      const to = c.st.position === 'arm' ? 'otk' : 'arm';
      want = [to, to === 'otk' && c.st.implement === 'belt' ? 'hand' : c.st.implement]; goWant(); sync();
    }
    function goWant() { if (want && !c.st.swing) { c.move(want[0], want[1], { counted: false }); want = null; } }
    // (as many as fit: the one in your hand always among them)
    function fitTools() {
      if (!toolRow.isConnected || !toolRow.clientWidth) return;
      const key = c.st.implement + posB.textContent + toolRow.clientWidth; if (key === fitKey) return; fitKey = key;
      for (const k of TOOLS) toolB[k].style.display = '';
      const shown = TOOLS.slice();
      while (shown.length > 1 && toolRow.scrollWidth > toolRow.clientWidth + 1) {
        const i = shown[shown.length - 1] === c.st.implement ? shown.length - 2 : shown.length - 1;
        toolB[shown[i]].style.display = 'none'; shown.splice(i, 1);
      }
    }
    const refit = () => { fitKey = ''; fitTools(); };
    window.addEventListener('resize', refit);
    // (… : all of them, with what each is)
    const toolBox = el('div', 'cover panel move pick hide'); let toolsOpen = false;
    function openTools() { if (c.st.act) return; c.run(false); toolsOpen = true; drawTools(); sync(); }
    function drawTools() {
      toolBox.innerHTML = '';
      toolBox.append(el('b', null, 'What with'));
      for (const k of TOOLS) {
        const b = btn('', 'wide item' + (c.st.implement === k ? ' on' : ''), () => { toolsOpen = false; tool(k); }), t = el('span', 'grow');
        t.append(el('span', null, IMPL[k]), el('small', null, toolNote(k)));
        b.append(icon(k), t); b.disabled = locked(k) || cold(k); toolBox.appendChild(b);
      }
      toolBox.appendChild(btn('Not now', 'big wide', () => { toolsOpen = false; sync(); }));
    }
    // ── New to them: asked first. And their offer, partway through a correction: what's next up, once they're into it with the rung
    // below it and taking it well ──
    const askBox = el('div', 'cover panel move pick hide'); let askOpen = null, askWait = false;
    const Cap = k => NAME[k][0].toUpperCase() + NAME[k].slice(1);
    function openAsk(k) {
      toolsOpen = false; c.run(false); askOpen = k; askBox.innerHTML = '';
      askBox.append(el('b', null, `${IMPL[k]}: new to {them}`), el('small', null, 'You haven’t used it with {them} before. Ask first: yes, or not yet.'),
        btn('Ask {them}', 'go big wide', () => ask(k)), btn('Not now', 'big wide', () => { askOpen = null; sync(); }));
      sync();
    }
    function ask(k) {
      askOpen = null; askWait = true; const r = GATE.ask(k) || {};
      showSaid('you', r.you || `${Cap(k)}: are you all right with it?`); sync();
      setTimeout(() => {
        askWait = false; if (result) return;
        gateRes.asked[k] = !!r.yes;
        if (r.text) showSaid('sub', r.text);
        if (r.yes) { opened.add(k); setTimeout(() => { if (!result) { tool(k); sync(); } }, 1600); } else refused.add(k);
        drawTools(); sync();
      }, 1500);
    }
    const OFFER = GATE && GATE.offer && !o.lights && !SET ? GATE.offer : null, offerAt = 10 + Math.floor((o.rng ? o.rng.next() : Math.random()) * 6);
    const offerBox = el('div', 'cover panel move pick hide'); let offerHits = 0, offerState = null;
    const offerReady = () => OFFER && !offerState && !result && !counting && offerHits >= offerAt && OFFER.on.includes(c.st.implement) && c.st.phase === 'turn' && !c.st.ending
      && !c.st.word && !c.st.red && !c.covering && !c.st.act && ['composed', 'flinching', 'struggling'].includes(c.band());
    function offerNow() {
      offerState = 'open'; c.run(false); toolsOpen = false; cntOpen = false; const k = OFFER.implement;
      showSaid('sub', OFFER.text); offerBox.innerHTML = '';
      offerBox.append(el('b', null, `{They}’d take ${NAME[k]}`), el('small', null, '{Theyre} offering. Take it up, or not today: either way, it’s {their} yes.'),
        btn(`${Cap(k)}, then`, 'go big wide', () => { offerState = 'done'; gateRes.offered = gateRes.taken = k; if (GATE.take) GATE.take(k); opened.add(k); showSaid('you', `${Cap(k)}, then.`); tool(k); drawTools(); sync(); }),
        btn('Not today', 'big wide', () => { offerState = 'done'; gateRes.offered = k; showSaid('you', 'Not today. But thank you.'); sync(); }));
      sync();
    }
    // (clothes: the bottoms and the underwear, as they are; the underwear can't come down with the bottoms still up. The top stays down: it
    // comes to just above their seat)
    const clothes = el('div'), cl = el('div', 'seg'); cl.setAttribute('role', 'group'); cl.setAttribute('aria-label', pn('{Their} clothes')); clothes.append(cl);
    const drawClothes = () => {
      const C = c.clothes; cl.innerHTML = '';
      cl.appendChild(btn(C.bottoms === 'up' ? (skirt ? 'Lift skirt' : 'Lower bottoms') : (skirt ? 'Skirt down' : 'Pull bottoms up'), '', () => { c.dress({ bottoms: C.bottoms === 'up' ? 'down' : 'up' }); sync(); }));
      const u = btn(C.under === 'up' ? 'Lower underwear' : 'Underwear up', '', () => { c.dress({ under: C.under === 'up' ? 'down' : 'up' }); sync(); });
      if (C.under === 'up' && C.bottoms === 'up') u.disabled = true;
      cl.appendChild(u);
    };
    const endB = btn('That’s enough', 'good wide', () => { c.end(); sync(); });
    // ── A count: a stroke a tap, and their count; calling out a missed one; in play, their attitude, once it's more than a grumble; and
    // enough. Nothing's greyed out between strokes: one pressed mid-swing goes as soon as the last is done, and how soon is yours to judge ──
    const countL = el('div', 'count'), smackB = btn('Stroke', 'go big', () => { if (!F || F.done || F.counted >= F.total) return; if (c.strike()) sync(); else if (c.swing) F.next = true; });
    const callB = btn(SET && SET.chef ? 'What do we say?' : 'Call out the count', 'big', () => callOut()), attB = btn('That’s attitude', 'big wide', () => callAttitude());
    const shhB = SET && SET.shh ? btn('Shh!', 'big wide', () => shh()) : null; if (shhB) shhB.title = pn('Too loud: this is a library. One more');
    attB.title = pn('Play no more: {their} attitude makes it a real correction');
    callB.title = SET && SET.chef ? '“Chef” with every count: a number without it doesn’t count, and it’s one more' : 'No count: it doesn’t count, and it’s one more';
    const attBox = el('div', 'att hide'); attBox.append(attB, el('small', null, 'No more play: it’s a real correction from here.'));
    const strokeRow = el('div', 'two'); strokeRow.append(smackB, callB);
    // ── Count them: as many as you say, where they are, with what's in your hand. Or what's set: the race's owed, or the role's own part ──
    const SR = o.strokes || [4, 30, 12], M = { n: SR[2] };
    let cntOpen = false;
    const countB = btn('Count them', 'wide', () => openCount()); countB.title = pn('Once {theyre} warmed up: a stroke at a time, and {they} count{s} each one');
    const cntBox = el('div', 'cover panel move hide');
    const free = () => !counting && !switching && !PF && c.st.phase === 'turn' && !c.st.ending && !c.st.word && !c.st.red && !c.covering && !c.st.act && (!c.lights || c.lights.color === 'green');
    const countReady = () => free() && c.warm >= COUNT_WARM - 1e-9;
    function openCount() {
      if (!countReady()) return;
      if (c.st.cream || c.st.creamNext) c.cream(false);
      c.run(false); c.set({ soothe: false }); cntOpen = true; drawCount(); sync();
    }
    function drawCount() {
      cntBox.innerHTML = '';
      cntBox.append(el('b', null, `${IMPL[c.st.implement]}: counted, a stroke at a time`), el('small', null, '{They} count{s} each one. What’s built stays built.'));
      const n = el('div', 'step');
      n.append(btn('−', '', () => { M.n = Math.max(SR[0], M.n - 2); drawCount(); }), el('span', 'v', String(M.n)), btn('+', '', () => { M.n = Math.min(SR[1], M.n + 2); drawCount(); }));
      cntBox.append(el('div', 'lab', 'How many'), n, btn('Go on', 'go big wide', () => goCount()), btn('Not now', 'big wide', () => { cntOpen = false; sync(); }));
    }
    // (yours, as they are now: broken, there's no attitude in it; in play, a playful count, and maybe "forgetting" one)
    let moreLeft = o.more | 0;
    function goCount(n) {
      if (!c.count(true)) return;
      cntOpen = false;
      startCount({ n: n || M.n, attitude: c.receptive ? 0 : o.attitude | 0, more: lights ? moreLeft : 0, say: (called && o.real && o.real.say) || o.say, pre: lights ? 'race_' : 'count_', label: IMPL[c.st.implement] });
    }
    // ── What's set: the race's owed (bare, if it's owed bare; up, and over the arm, or the implement in your hand; then the count), or a
    // role's own part. Once they're warm enough for it, and (the role's) past fighting it: the view fades to black; in the dark, a card over
    // it, read at your own pace (the role's word as they get up for it, its implement in your hand, and how they take it), all of it held
    // still till you've read it; then it comes up again with them where it's given, their bar settled to leave room for the count
    // (js/correction.js's part) ──
    const setB = SET ? btn(SET.button || 'Settle what’s owed', 'wide', () => goSet()) : null;
    if (setB) setB.title = pn(SET.title || (FADE ? 'Once {theyre} warmed up and past fighting it: up {they} get{s}, and a stroke at a time, {them} counting' : 'Once {theyre} warmed up: as it was owed, and {they} count{s} each one'));
    const setReady = () => SET && !setDone && free() && c.warm >= SET_WARM - 1e-9 && (!SET.receptive || c.receptive);
    let switching = false, PF = null, setF = null, setK = null;
    function goSet() {
      if (!setReady()) return;
      if (c.st.cream || c.st.creamNext) c.cream(false);
      c.run(false); c.set({ soothe: false }); cntOpen = false;
      if (FADE) { PF = { stage: 'out', t: 0, op: 1, from: c.st.position }; sync(); return; }
      switching = true; owedStep(); sync();
    }
    function owedStep() {
      const C = c.clothes, W = SET.bare ? { bottoms: 'down', under: 'down' } : null;
      if (W && (C.bottoms !== W.bottoms || C.under !== W.under) && c.dress(W)) return;
      const pos = SET.position || c.st.position, k = SET.implement || c.st.implement;
      if ((pos !== c.st.position || k !== c.st.implement) && c.move(pos, k, { counted: false })) return;
      switching = false; startSet();
    }
    function startSet() {
      const k = SET.implement || c.st.implement;
      if (!c.part(SET.position || c.st.position, k, SET.n, { quiet: true })) return false;
      shownAt = c.st.position; setDone = true; setK = k;
      setF = startCount({ n: SET.n, attitude: SET.attitude | 0, more: SET.more | 0, say: SET.say || o.say, pre: SET.pre || 'race_', label: SET.label || IMPL[k], chef: SET.chef, shh: SET.shh });
      return true;
    }
    // (in the dark: there, with it, and the card; or, if that can't be now, back up as they were)
    function partIn() {
      if (!startSet()) { PF.stage = 'in'; PF.t = 0; sync(); return; }
      PF.stage = 'talk'; partTalk(PF.from);
    }
    async function partTalk(from) {
      const k = SET.implement, f = c.face(), L = [];
      const move = SET.position !== from && SET.say && SET.say('move'); if (move) L.push({ who: 'you', text: move, react: f });
      const you = o.voice && o.voice.you(k); if (you) L.push({ who: 'you', text: you, react: f });
      const her = o.voice && o.voice.react(k); if (her) L.push({ who: 'sub', text: her, expr: f });
      if (L.length && root.Dialogue && wrap.isConnected) {
        const D = root.Dialogue.create({ name: o.name, look: o.look, body: o.body });
        try { for (const l of L) await D.line(l); } finally { D.close(); }
      }
      if (PF) { PF.stage = 'dark'; PF.t = 0; }
    }
    function partFade(dt) {
      PF.t += dt;
      if (PF.stage === 'out') { PF.op = Math.max(0, 1 - PF.t / 0.7); if (PF.t >= 0.7) { PF.stage = 'dark0'; PF.t = 0; PF.op = 0; partIn(); } }
      else if (PF.stage === 'talk') PF.op = 0;
      else if (PF.stage === 'dark') { if (PF.t >= 0.3) { PF.stage = 'in'; PF.t = 0; } }
      else { PF.op = Math.min(1, PF.t / 0.9); if (PF.t >= 0.9) { PF = null; sync(); } }
    }
    // (the controls for what it is now: a count, or as it comes; the belt lands across both at once, so no side to choose)
    function layout() {
      ctl.innerHTML = '';
      smackB.textContent = c.st.implement === 'hand' ? 'Smack' : 'Stroke';
      const belt = c.st.implement === 'belt' || !!(c.st.act && c.st.act.move && c.st.act.move.implement === 'belt');
      const note = noteL.textContent ? noteL : null;
      if (counting) ctl.append(...[note, dist, bandRow, guide, yel, countL, strokeRow, shhB, attBox, hard.box, areaS, belt ? null : sideS, clothes, endB].filter(Boolean));
      // (How hard was lent to the count: back beside the pace. What's set, or Count them, just above That's enough)
      else { two2.append(pace.box, hard.box); ctl.append(...[note, dist, bandRow, guide, yel, two, two2, areaS, sideS, toolRow, SET && !setDone ? setB : countB, clothes, endB].filter(Boolean)); }
      if (!lights) { guide.remove(); yel.remove(); }
    }
    // ── A hand back over their seat: the choice covers the controls (it's all you can do till it's dealt with), and leaves the view clear
    // to see it; their word, over the view ──
    const cover = el('div', 'cover panel hide');
    cover.append(el('b', null, 'A hand back over {their} seat.'), el('small', null, 'It waits for you.'),
      btn('Tell {them} to move it', 'go big wide', () => { c.handDown(); sync(); }), btn('Hold {their} wrist', 'big wide', () => { c.takeHand(); sync(); }));
    const word = el('div', 'word panel hide'); view.append(word);
    const deck = el('div', 'deck'); deck.append(ctl, cover, cntBox, toolBox, askBox, offerBox);
    wrap.append(view, deck); document.body.appendChild(wrap);
    // (centred on the screen: the controls hold their tallest, so the view stays put as a line or a panel comes and goes)
    const unsteady = SceneView.steady(ctl);

    // ── What's said ──
    let saidT = 0;
    function showSaid(who, text) { said.textContent = pn(text); said.className = 'said panel' + (who === 'you' ? ' you' : ''); saidT = 2.6 + text.length / 40; }
    let result = null, raf = 0, last = performance.now(), faceKey = '', T = 0, lightsT = 0, shownAt = c.st.position, fadeIn = 0, lastImpl = c.st.implement, warmWas = c.warm;
    c.on((type, d) => {
      if (type === 'say') { said.textContent = pn(d.text); said.className = 'said panel' + (d.who === 'you' ? ' you' : ''); saidT = 2.6 + d.text.length / 40; }
      if (type === 'word') { word.innerHTML = ''; word.append(el('div', null, `“${o.word}.”`), el('small', null, 'Everything stops.')); word.classList.remove('hide'); }
      if (type === 'heldBack') { bar.classList.add('heldback'); dist.title = 'Holding back their word'; if (!dist.querySelector('.heldnote')) dist.appendChild(el('small', 'heldnote', '{They} {is} holding back {their} word.')); }
      if (type === 'red') { word.innerHTML = ''; word.append(el('div', null, '“Red.”'), el('small', null, 'Everything stops.')); word.classList.remove('hide'); }
      if (type === 'light') { if (d.color === 'yellow') drawYellow(d.why); sync(); }
      if (type === 'end') { result = d; setTimeout(close, d.outcome === 'word' || d.outcome === 'red' ? 2600 : 1400); }
      if (type === 'hit' && root.Sound) root.Sound.impact(d.implement, { strength: d.strength, cushion: d.cushion });
      if (type === 'hit' && F) counted();
      if (type === 'hit' && OFFER && OFFER.on.includes(d.implement)) offerHits++;
      // (warm enough, now, for what's to hand: halfway, and three-quarters)
      const crossed = type === 'hit' && [COUNT_WARM, 0.75].some(x => (warmWas < x - 1e-9) !== (c.warm < x - 1e-9)); if (type === 'hit') warmWas = c.warm;
      if (type === 'state' || type === 'cover' || type === 'pin' || (type === 'hit' && d.hits === 1) || crossed) sync();
    });
    // ── The count ──
    const NUM = ['nought', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen',
      'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'].concat(['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].map(w => 'twenty-' + w), ['thirty']);
    const num = n => NUM[n] || String(n);
    const R = () => (o.rng ? o.rng.next() : Math.random());
    // (the count under way, and those done before it, in the same spanking)
    let F = null, counting = false; const rounds = [];
    function startCount(ff) {
      if (F) rounds.push(F);
      F = { ff, total: Math.max(1, ff.n | 0), counted: 0, extra: 0, forgot: 0, missed: 0, lost: 0, attitude: 0, called: false, done: false, pending: null, since: 9, q: [],
        attLeft: ff.attitude | 0, moreLeft: ff.more | 0, face: null, faceT: 0, loud: false, shh: 0 };
      counting = true; layout(); sync(); return F;
    }
    // (the count done: back to as it comes, what's in your hand still in it, and where they are)
    function uncount() { rounds.push(F); F = null; counting = false; c.count(false); layout(); sync(); }
    const K = k => F.ff.pre + k;
    // (a line, a beat after: theirs or yours; and the face it's said with, for a moment)
    const speak = (who, key, fills, after, face) => F.q.push({ who, key, fills, t: after == null ? 0.35 : after, face });
    function show(x) {
      const text = x.text || (F && F.ff.say ? F.ff.say(x.key, x.fills || {}) : null); if (!text) return;
      said.textContent = pn(text); said.className = 'said panel' + (x.who === 'you' ? ' you' : ''); saidT = 2.2 + text.length / 40;
      if (x.face && F) { F.face = x.face; F.faceT = 1.8; }
    }
    function sour() { F.attitude++; }
    // (counted for real: how likely a count goes missing, as it gets to be too much: none short of the edge, then more, to about one in four)
    const LOSE = d => Math.min(0.25, Math.max(0, (d - 0.9) * 0.4));
    const CHEF_MISS = d => Math.min(0.35, 0.12 + 0.2 * Math.max(0, d - 0.5)), SHH_MAX = 6;
    // (each smack as it lands: their count; or the one before, caught up, if it went uncounted and you let it; or attitude; or, wanting more, nothing)
    function counted() {
      F.since = 0;
      const left = F.total - F.counted, real = F.ff.pre === 'count_';
      if (F.pending) {
        const m = F.pending; F.pending = null; F.missed++; F.counted = Math.min(F.total, F.counted + 2);
        speak('sub', K(m.sour ? 'countLateSour' : 'countLate'), { missed: num(F.counted - 1), num: num(F.counted) }, null, m.sour ? 'defiant' : null);
        if (m.sour) sour();
      } else if (F.attLeft > 0 && R() < F.attLeft / left) {
        F.attLeft--; sour();
        if (left > 1 && R() < 0.5) { F.pending = { sour: true }; speak('sub', K('skipSour'), {}, null, 'defiant'); }
        else { F.counted++; speak('sub', K('countSour'), { num: num(F.counted) }, null, 'defiant'); }
      } else if (F.moreLeft > 0 && (F.counted > 0 || F.total === 1) && c.distress() < 0.6 && R() < F.moreLeft / left) {
        F.moreLeft--; F.forgot++; if (F !== setF) moreLeft = Math.max(0, moreLeft - 1); F.pending = { sour: false }; F.face = 'smug'; F.faceT = 2.5;
      } else if (real && left > 1 && R() < LOSE(c.distress())) {
        // (too much to keep track of: no number, only the sound of it)
        F.lost++; F.pending = { sour: false, lost: true }; speak('sub', 'count_lost', {}, null, 'hurt');
      } else if (F.ff.chef && left > 1 && R() < CHEF_MISS(c.distress())) {
        // (the kitchen: a number, and no "Chef")
        F.pending = { sour: false, chef: true }; speak('sub', 'count_noChef', { num: num(F.counted + 1) });
      } else if (F.ff.shh && F.shh < SHH_MAX && c.distress() >= 0.9 && R() < 0.5) {
        // (the library: counted, but cried out)
        F.counted++; F.loud = true; speak('sub', 'loud', { num: num(F.counted) }, null, 'hurt');
      } else { F.counted++; speak('sub', F.counted >= F.total ? K('countLast') : K('count'), { num: num(F.counted) }); }
      sync();
    }
    // (Shh: it's a library. One more)
    function shh() {
      if (!F || !F.loud || F.done) return;
      F.loud = false; F.total++; F.extra++; F.shh++;
      speak('you', 'shh', {}, 0); speak('sub', 'shhd', {}, 1.0, 'hurt'); sync();
    }
    // (you call out the missed count: that one doesn't count, so it's one more; in fun they grin at it, sour they mutter)
    function callOut() {
      if (!F || !F.pending || F.since < 0.6 || F.done) return;
      const m = F.pending; F.pending = null; F.total++; F.extra++;
      speak('you', m.chef ? 'count_remindChef' : K('remind'), {}, 0); speak('sub', m.chef ? 'count_remindedChef' : K(m.sour ? 'remindedSour' : 'reminded'), {}, 1.1, m.sour ? 'defiant' : F.ff.pre === 'count_' ? 'hurt' : 'smug');
      if (m.sour) sour();
      sync();
    }
    // (their attitude, called: play no more. Their colours go, the count's dropped (and what was set with it), and it carries on as a
    // correction, as themselves; their word alone stops it now)
    function callAttitude() {
      if (!F || F.attitude < 2 || F.called || F.done || !lights) return;
      const text = (o.real && o.real.called && o.real.called()) || (F.ff.say && F.ff.say('race_called', {}));
      F.called = true; called = true; F.q = []; if (text) showSaid('you', text);
      // (and theirs, a moment later, as themselves)
      const reply = o.real && o.real.reply && o.real.reply();
      if (reply) setTimeout(() => { if (!result && wrap.isConnected) showSaid('sub', reply); }, text ? 1600 : 0);
      lights = false; c.unlight(); if (o.real && o.real.voice) c.voice(o.real.voice);
      lightL.remove(); askB.remove(); bandRow.classList.remove('lights');
      setDone = true; noteL.textContent = pn('That’s attitude: a real correction now. {Their} word stops it, as ever.');
      uncount();
    }
    function forfeitStep(dt) {
      F.since += dt; if (F.faceT > 0 && (F.faceT -= dt) <= 0) F.face = null;
      // (a press mid-swing: the next one, as soon as it's done; not once they've counted them all)
      if (F.next && !c.swing) { F.next = false; if (!F.done && F.counted < F.total && c.strike()) sync(); }
      if (F.loud && F.since > 3) { F.loud = false; sync(); }
      if (F.q.length && (F.q[0].t -= dt) <= 0) { show(F.q.shift()); sync(); }
      // (a missed count you let go by: they catch up on their own, after a moment)
      if (F.pending && F.since > 4 && !c.swing && !F.called && !c.st.red) {
        const m = F.pending; F.pending = null; F.missed++; F.counted++;
        speak('sub', K(m.sour ? 'countSelfSour' : 'countSelf'), { num: num(F.counted) }, 0, m.sour ? 'defiant' : null); sync();
      }
      // (the count done: back to as it comes, a moment after)
      if (!F.done && !F.called && !c.st.red && F.counted >= F.total && !F.pending && !F.loud && !F.q.length && !c.swing) {
        F.done = true; const was = F; sync(); setTimeout(() => { if (F === was && !result) uncount(); }, 900);
      }
    }
    function syncLights() {
      const L = c.lights; if (!L) return;
      lightL.className = 'light ' + L.color; lightL.textContent = LIGHT[L.color] + (L.color === 'yellow' && L.why ? `: ${WHY[L.why]}` : '');
      askB.disabled = c.st.phase !== 'turn' || !!c.st.ending || c.st.word || c.st.red || L.color !== 'green';
      yel.classList.toggle('hide', L.color !== 'yellow');
      const g = pn(guideText()); if (guide.textContent !== g) guide.textContent = g; guide.classList.toggle('hide', !g);
    }
    function sync() {
      syncLights();
      if (counting) {
        syncF(); hard.draw(); segs.forEach(f => f()); drawClothes();
        const off = c.st.phase !== 'turn' || !!c.st.ending || c.st.word || c.st.red || F.done || !!(c.st.act && c.st.act.move) || !!PF;
        // (how hard keeps its buttons, so it's set as it is now, not left as it was; the rest are drawn afresh, with their own reasons to be off)
        for (const b of hard.box.querySelectorAll('button')) b.disabled = off;
        for (const b of [areaS, sideS, clothes].filter(x => x.isConnected).flatMap(x => [...x.querySelectorAll('button')])) b.disabled = b.disabled || off;
        cntBox.classList.add('hide'); toolBox.classList.add('hide');
        return;
      }
      if (c.st.implement !== lastImpl) { lastImpl = c.st.implement; smackB.textContent = lastImpl === 'hand' ? 'Smack' : 'Stroke'; }
      runB.textContent = c.st.running ? 'Stop' : 'Spank'; runB.classList.toggle('on', c.st.running);
      sootheB.classList.toggle('on', !!c.st.soothe); creamB.classList.toggle('on', !!(c.st.cream || c.st.creamNext));
      const busy = c.st.phase !== 'turn' || !!c.st.ending || c.st.word || c.st.red;
      for (const b of ctl.querySelectorAll('button')) b.disabled = busy;
      askB.disabled = busy || !c.lights || c.lights.color !== 'green';
      pace.draw(); hard.draw(); segs.forEach(f => f()); drawClothes();
      if (!c.hits) creamB.disabled = true;
      if (busy || (c.st.act && c.st.act.move)) for (const b of ctl.querySelectorAll('button')) b.disabled = true;
      const off = busy || c.covering || !!c.st.act;
      for (const k of TOOLS) {
        const lk = locked(k) || cold(k);
        toolB[k].classList.toggle('on', c.st.implement === k); toolB[k].classList.toggle('locked', lk); toolB[k].disabled = off || lk;
        const tt = pn(IMPL[k] + (askable(k) && !cold(k) ? ': new, ask first' : locked(k) ? ': not yet' : cold(k) ? ': once {theyre} warm' : '')); if (toolB[k].title !== tt) { toolB[k].title = tt; toolB[k].setAttribute('aria-label', tt); }
      }
      posB.textContent = c.st.position === 'arm' ? 'Over your lap' : 'Over the sofa'; posB.disabled = moreB.disabled = off;
      fitTools();
      if (setB) setB.disabled = busy || !setReady();
      countB.disabled = busy || !countReady();
      if (PF) for (const b of ctl.querySelectorAll('button')) b.disabled = true;
      if (cntOpen && (busy || c.covering)) cntOpen = false;
      cntBox.classList.toggle('hide', !cntOpen);
      if (toolsOpen && (busy || c.covering || c.st.act)) toolsOpen = false;
      if (toolsOpen) drawTools();
      toolBox.classList.toggle('hide', !toolsOpen);
      if (askOpen && (busy || c.covering || c.st.act)) askOpen = null;
      askBox.classList.toggle('hide', !askOpen);
      if (offerState === 'open' && (busy || c.covering)) offerState = 'done';
      offerBox.classList.toggle('hide', offerState !== 'open');
      if (askWait || offerState === 'open') for (const b of ctl.querySelectorAll('button')) b.disabled = true;
      cover.classList.toggle('hide', !c.covering);
    }
    function syncF() {
      const busy = c.st.phase !== 'turn' || !!c.st.ending || c.st.word || c.st.red, off = busy || F.done || F.called;
      smackB.disabled = off || !!c.st.act || !!PF;
      callB.disabled = off || !F.pending || F.since < 0.6;
      if (shhB) shhB.disabled = off || !F.loud;
      attBox.classList.toggle('hide', !lights || F.attitude < 2); attB.disabled = off;
      endB.disabled = busy || F.called;
      const t = `Counted ${F.counted} of ${F.total}` + (F.extra ? ` · ${F.extra === 1 ? 'one' : num(F.extra)} added back` : '');
      if (countL.textContent !== t) countL.textContent = t;
      cover.classList.toggle('hide', !c.covering);
    }
    layout();
    // (counted from the start, as many, with what's in your hand: the correction test's)
    if (o.count0) goCount(o.count0);
    function frame(now) {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
      // (the card over the dark, before the role's part: held still till it's read)
      if (!result && !(PF && PF.stage === 'talk')) { c.update(dt); if (counting) forfeitStep(dt); }
      if (switching && !c.st.act && !result) { owedStep(); sync(); }
      if (want && !c.st.swing && !result) { goWant(); sync(); }
      if (!counting && !switching && !cntOpen && (countB.disabled === countReady() || (setB && !setDone && setB.disabled === setReady()))) sync();
      if (offerReady()) offerNow();
      if (counting && !result) syncF();
      if (lights && !result && (lightsT -= dt) <= 0) { lightsT = 0.25; syncLights(); }
      const D = c.distress(); fill.style.width = Math.min(100, D / MAX * 100) + '%'; const bt = BAND_SHORT[c.band()] || c.band(); if (bandLab.textContent !== bt) bandLab.textContent = bt;
      const ph = c.phase(), live = !['over', 'word', 'ending', 'red', 'moving'].includes(ph.key);
      phase.textContent = pn(counting && live ? `${F.ff.label || 'Counted'}: ${F.counted} of ${F.total}` : lights && live && c.hits && c.warm < COUNT_WARM && ['settling', 'receptive', 'defiance', 'pride'].includes(ph.key) ? 'Warming up' : ph.label);
      const f = counting && F.face && !c.st.word && !c.st.red ? F.face : c.face(), bl = c.blush > 0.3 ? 1 : 0, key = f + bl;
      // (moved: the view goes dark as they get up, and comes up again with them where they're going)
      const A = c.st.act, away = A && A.move && A.move.from !== A.move.position;
      if (c.st.position !== shownAt) { shownAt = c.st.position; fadeIn = 0.5; }
      if (PF) partFade(dt);
      const op = PF ? PF.op : away ? Math.max(0, 1 - A.t / 0.5) : fadeIn > 0 ? 1 - (fadeIn = Math.max(0, fadeIn - dt)) / 0.5 : 1;
      cv.style.opacity = op < 1 ? String(op) : '';
      if (key !== faceKey) { faceKey = key; const P = Figure.portrait(o.look, { body: o.body, expr: f, blush: !!bl }); Pix.toCanvas(P.data, P.w, P.h, face); }
      if (saidT > 0) { saidT -= dt; if (saidT <= 0) said.classList.add('gone'); }
      V.draw({ t: T, position: c.st.position, swing: c.swing, area: c.st.area, implement: c.st.implement, soothe: (c.st.soothe || c.st.cream) && !c.swing, salve: c.creamed, clothes: c.clothes, marks: c.marks,
        squirm: c.squirm(), fight: c.fight(), covering: c.covering, pinned: c.pinned, hits: c.hits });
      raf = requestAnimationFrame(frame);
    }
    function close() {
      cancelAnimationFrame(raf); unsteady(); window.removeEventListener('resize', refit); wrap.remove();
      // (every count in it, together)
      const all = rounds.concat(F ? [F] : []), sum = k => all.reduce((a, x) => a + (x[k] || 0), 0);
      if (result) {
        if (all.length) result.forfeit = { counted: sum('counted'), total: sum('total'), extra: sum('extra'), forgot: sum('forgot'), missed: sum('missed'), lost: sum('lost'), attitude: sum('attitude'), shh: sum('shh'), called };
        result.called = called;
        if (SET) result.set = { done: !!setF, n: SET.n, implement: setK || SET.implement, counted: setF ? setF.counted : 0, total: setF ? setF.total : 0 };
        if (GATE) result.gate = gateRes;
      }
      resolve(result);
    }
    sync(); raf = requestAnimationFrame(frame);
  });
}
root.Spank = { open };
})(typeof window !== 'undefined' ? window : globalThis);
