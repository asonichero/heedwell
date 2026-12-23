// Heedwell — what happens when you talk to someone, hold a hearing, see to someone after, sit at the study desk, or go to bed.
// (design doc: "The core loop", "Hearings", "Answers", "Aftercare", "The study", "Letters and interviews")
(function (root) {
'use strict';
const H = root.HeedSim, W = root.HeedWorld, CAST = root.HeedCast;
const C = CAST.CAST;
const pick = a => a[Math.floor(Math.random() * a.length)];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const STAT_ORDER = ['wil', 'att', 'res', 'sat', 'val', 'com'];
const POSITIONS = [['lap', 'Across your lap'], ['case', 'Over the table'], ['chair', 'Hands on the chair'], ['head', 'Hands on head']];

function createFlows(G) {
  const UI = G.ui, h = UI.h, s = () => G.s;
  const name = id => C[id].short, they = id => C[id].sex === 'f' ? 'she' : 'he', them = id => C[id].sex === 'f' ? 'her' : 'him', their = id => C[id].sex === 'f' ? 'her' : 'his';
  const moodOf = id => { const r = s().residents[id]; if (!r) return 'calm'; const st = r.stats; return st.res >= 6 ? 'sulk' : st.val <= 3 ? 'upset' : st.sat >= 6 && st.res <= 3 ? 'smile' : 'calm'; };
  const changesText = ch => ch.length ? ch.map(c => H.STAT_NAMES[c.stat] + ' ' + (c.d > 0 ? '+' : '') + c.d).join(' · ') : 'Nothing you can see changed, yet.';

  // ── Talking to someone ──
  async function talk(id) {
    const r = s().residents[id]; if (!r) return;
    const c = C[id], w = H.whereIs(s(), id);
    if (w && w.doing === 'sleep') { await UI.say(null, name(id) + ' is asleep.'); return; }
    // caught in the act: you were here to see it
    const live = s().incidents.find(i => i.who === id && i.status === 'open' && w && w.inc === i.id);
    if (live) { H.discover(s(), live.id, 'act'); await UI.say(null, 'You’ve caught ' + name(id) + ' at it: ' + live.text + '.'); await UI.say(id, pick(c.lines.greet), { mood: 'upset' }); return hearing(live, id); }
    await UI.say(id, r.greeted === s().day ? pick(['Yes?', 'Something else?', 'Mm?']) : pick(c.lines.greet), { mood: moodOf(id) });
    r.greeted = s().day;
    for (;;) {
      const opts = [];
      if (s().aftercareDue[id]) opts.push({ label: 'See to ' + them(id), value: ['after'], hint: 'Aftercare' });
      for (const inc of s().incidents.filter(i => i.who === id && i.status === 'known' || i.who === id && i.status === 'held')) opts.push({ label: 'About ' + inc.text, value: ['hear', inc] });
      opts.push({ label: 'Anything you need to tell me?', value: ['confess'] });
      const witnessOf = s().incidents.filter(i => i.who !== id && (i.status === 'known') && i.witnesses.includes(id) && !i.told.includes(id));
      if (witnessOf.length) opts.push({ label: 'Did you see what happened? (' + witnessOf[0].text.replace(/^\w+ /, '') + ')', value: ['witness', witnessOf[0]] });
      opts.push({ label: 'How are you getting on?', value: ['mood'] });
      const r2 = s().residents[id];
      if (r2.lines) opts.push({ label: 'Your lines', value: ['lines'] });
      if (r2.owed.length) opts.push({ label: 'What you owe', value: ['owed'] });
      opts.push({ label: 'That’s all.', value: ['bye'] });
      const [k, arg] = await UI.choose(null, opts, { id, mood: moodOf(id), escape: ['bye'] });
      if (k === 'bye') return;
      if (k === 'after') { await aftercareFlow(id); continue; }
      if (k === 'hear') { await hearing(arg, id); if (!s().residents[id]) return; continue; }
      if (k === 'confess') {
        const res = H.askConfess(s(), id);
        if (res.owned) { await UI.say(id, pick(c.lines.own), { mood: 'upset' }); await UI.say(null, name(id) + ' owns up: ' + res.inc.text + '.'); const go = await UI.choose('Deal with it now?', [{ label: 'Now.', value: true }, { label: 'Later.', value: false }]); if (go) { await hearing(res.inc, id); if (!s().residents[id]) return; } }
        else if (res.none) await UI.say(id, pick(['No. Nothing.', 'Nothing. Honestly.', 'Not that I know of.']), { mood: moodOf(id) });
        else await UI.say(id, pick(['Nothing at all.', 'Why? Has someone said something?', 'No.']), { mood: 'calm' });
        continue;
      }
      if (k === 'witness') {
        const a = H.account(s(), arg, id); arg.told.push(id);
        await UI.say(id, a.line, { mood: moodOf(id) });
        if (/It was/.test(a.line)) H.note(s(), name(id) + ' says it was ' + name(arg.who) + '.', 'info');
        continue;
      }
      if (k === 'mood') { await UI.say(id, moodLine(id), { mood: moodOf(id) }); continue; }
      if (k === 'lines') { await UI.say(id, r2.lines.due >= s().day ? 'I’m doing them. ' + r2.lines.count + ' lines: “' + r2.lines.text + '” By tomorrow.' : 'I… haven’t finished them.'); if (Math.random() < 0.5 + r2.inner.compliance / 20) { r2.lines = null; await UI.say(null, name(id) + ' hands you the lines, written out neatly.'); H.bump(s(), id, 'att', 0.5); } continue; }
      if (k === 'owed') { const o = r2.owed[0]; await UI.say(id, o.what + '. I’ll see to it' + (o.to ? ' for ' + name(o.to) : '') + '.'); if (Math.random() < 0.4 + r2.inner.compliance / 20) { r2.owed.shift(); await UI.say(null, 'Done: ' + o.what.toLowerCase() + '.'); if (o.to && s().residents[o.to]) H.bump(s(), o.to, 'res', -0.5); } continue; }
    }
  }
  function moodLine(id) {
    const r = s().residents[id], st = r.stats;
    if (st.res >= 7) return 'Fine. Is that what you want to hear?';
    if (st.val <= 2) return 'Does it matter how I am?';
    if (st.sat <= 2) return 'I don’t know what I’m doing here, some days.';
    if (r.stage === 'settled') return 'Well. Really well. It’s home now.';
    if (st.wil >= 8) return 'Why? What have you heard?';
    if (st.com <= 2) return 'I’m… a bit all over the place. Sorry.';
    if (r.stage === 'turning') return 'Better. I’m trying. I think it shows?';
    if (st.sat >= 7) return 'I like it here. I like the work.';
    return pick(['All right, I think.', 'Busy. It’s good to be busy.', 'Getting there.']);
  }

  // ── A hearing (design doc, "Hearings"): what's known, their account, a verdict, an answer ──
  async function hearing(inc, id) {
    const S = s(); id = id || inc.who;
    if (!S.residents[inc.who]) { await UI.say(null, name(inc.who) + ' has gone.'); return; }
    const how = inc.found ? { act: 'You saw it yourself.', evidence: 'You found it: ' + inc.evidence + '.', confession: name(inc.who) + ' told you.', word: (inc.found.by ? name(inc.found.by) : 'Someone') + ' told you.', report: 'The Watcher reported it.' }[inc.found.how] : '';
    await UI.say(null, cap(inc.text) + '. ' + how);
    const acc = H.account(S, inc, inc.who);
    await UI.say(inc.who, acc.line, { mood: acc.kind === 'owned' ? 'upset' : 'calm' });
    const others = Object.keys(S.residents).filter(x => x !== inc.who);
    const verdict = await UI.choose('Your verdict:', [
      { label: 'It was you.', value: 'them' }, { label: 'It was an accident.', value: 'accident' },
      { label: 'Someone else did this.', value: 'other', disabled: !others.length }, { label: 'I’ll deal with this later.', value: 'later' }], { id: inc.who });
    if (verdict === 'later') { inc.status = 'held'; inc.heldDay = S.day; await UI.say(null, 'You leave it for now. Not too long: a thing left lying is a thing let slide.'); return; }
    let other = null;
    if (verdict === 'other') {
      other = await UI.choose('Who, then?', others.map(o => ({ label: C[o].name, value: o })));
    }
    const target = other || inc.who, r = S.residents[target], ch = r.charter;
    if (verdict === 'accident') { const res = H.decide(S, inc.id, { verdict: 'accident', answer: 'letgo' }); await UI.say(target, verdict === 'accident' && inc.cause === 'accident' ? 'Thank you. It really was.' : pick(C[target].lines.after), { mood: 'calm' }); return outcome(res); }
    const answer = await UI.choose('Your answer:', [
      { label: 'Let it go.', value: 'letgo' }, { label: 'A warning.', value: 'warning' },
      { label: 'A spanking.', value: 'spanking', disabled: !ch.spanking, hint: ch.spanking ? null : 'Their charter rules it out' }], { id: target });
    const d = { verdict: other ? 'other' : 'them', other, answer, followons: [], witnessed: false };
    if (answer === 'warning') { await UI.say('you', pick(['That’s a warning. I don’t want to see it again.', 'Once. That’s all it gets. Next time is different.', 'You know better. Show me you do.'])); }
    if (answer === 'letgo') { await UI.say('you', 'Let’s leave it there.'); }
    if (answer === 'spanking') {
      const set = await sceneSetup(target, inc); if (!set) { inc.status = 'known'; return; }
      Object.assign(d, { followons: set.followons, witnessed: set.witnessed });
      const res = await G.discipline.perform({ by: 'you', who: target, position: set.position, implement: set.implement, clothes: set.clothes, inc });
      Object.assign(d, { peak: res.peak, tooHarsh: res.tooHarsh, heldBack: res.heldBack, word: res.word });
      if (res.word) {
        const call = H.callWord(S, target);
        inc.status = 'dealt'; inc.dealt = { ...d, day: S.day };
        if (call.left) { await UI.say(null, name(target) + ' said the word. It stops, at once. And this time ' + they(target) + ' won’t stay: by morning ' + they(target) + ' will be gone.'); return; }
        await UI.say(target, C[target].word + '.', { mood: 'upset' });
        await UI.say(null, 'It stops, at once. That’s what the word is for. It costs ' + them(target) + ': and it costs you ' + their(target) + ' trust. (' + call.calls + (call.calls === 1 ? ' call' : ' calls') + ' in ' + their(target) + ' time here.)');
        S.aftercareDue[target] = { day: S.day, min: S.min, fit: 'harsh' };
        await aftercareFlow(target, true); return;
      }
      if (res.heldBack) await UI.say(null, name(target) + ' held on past what ' + they(target) + ' could bear rather than say the word. It shows.');
    }
    const result = H.decide(S, inc.id, d);
    if (answer !== 'letgo') await UI.say(target, pick(C[target].lines.after), { mood: result.fit === 'harsh' || result.fit === 'nothing' ? 'sulk' : 'upset' });
    await outcome(result);
    if (answer === 'spanking' && S.residents[target]) {
      if (d.followons.includes('corner')) { await G.discipline.corner(target, 20, 'head'); await UI.say(null, 'Corner time. ' + name(target) + ' stands with ' + their(target) + ' nose to the wall, hands on ' + their(target) + ' head: twenty minutes.'); }
      else if (d.followons.includes('lines')) { await G.discipline.lines(target, 40); await UI.say(null, name(target) + ' sits down to ' + their(target) + ' lines.'); }
      const now = await UI.choose('They’ll need seeing to.', [{ label: 'See to ' + them(target) + ' now.', value: true }, { label: 'Later (before bed).', value: false }]);
      if (now) { const a = G.world.actors[target]; if (a && a.pose) { a.pose = null; a.pinned = false; a.want = null; } await aftercareFlow(target); }
    }
  }
  async function outcome(res) {
    if (!res) return;
    const fitWord = { well: 'Fair.', gentle: 'What they needed.', short1: 'Nearly.', lenient: 'Too lenient.', harsh1: 'A little much.', harsh: 'Too harsh.', nothing: 'For nothing.' }[res.fit];
    await UI.say(null, fitWord + ' ' + res.text + '  ' + changesText(res.changes));
  }
  // Before a spanking: what with, how, what follows, who sees.
  function sceneSetup(id, inc) {
    const S = s(), r = S.residents[id], ch = r.charter;
    const impls = S.implements.filter(k => ch.implements.includes(k));
    const want = H.deserved(S, inc);
    return new Promise(res => {
      const st = { implement: impls[0] || 'hand', position: 'lap', clothes: 'over', followons: [], witnessed: false };
      const near = Object.keys(S.residents).filter(o => o !== id && G.world.actors[o] && G.world.actors[o].map === G.player.map);
      const p = UI.panel('A spanking: ' + C[id].name, api => {
        const draw = () => api.set(
          h('p', { class: 'muted' }, 'What it needs, by your judgement of the breach and of ' + them(id) + ': ', h('b', {}, want.answer === 'spanking' ? H.BANDS[want.band] : 'less than this'), '. Where you stop is what counts.'),
          h('h3', {}, 'With'), h('div', { class: 'chips' }, Object.keys(W.IMPLEMENTS).map(k => h('button', { class: 'chip' + (st.implement === k ? ' on' : ''), disabled: !impls.includes(k), title: !S.implements.includes(k) ? 'You don’t have one' : !ch.implements.includes(k) ? 'Not in their charter' : null, onclick: () => { st.implement = k; draw(); } }, W.IMPLEMENTS[k]))),
          h('h3', {}, 'How'), h('div', { class: 'chips' }, POSITIONS.map(([k, l]) => h('button', { class: 'chip' + (st.position === k ? ' on' : ''), onclick: () => { st.position = k; draw(); } }, l))),
          h('h3', {}, 'Over or under'), h('div', { class: 'chips' }, [['over', 'Over their clothes'], ['lowered', 'Clothes lowered'], ['bare', 'Bare']].map(([k, l]) => h('button', { class: 'chip' + (st.clothes === k ? ' on' : ''), disabled: k === 'bare' && !ch.bare, title: k === 'bare' && !ch.bare ? 'Not in their charter' : null, onclick: () => { st.clothes = k; draw(); } }, l))),
          h('p', { class: 'muted small' }, 'You can change any of this as it goes, too.'),
          h('h3', {}, 'And after'), h('div', { class: 'chips' }, Object.entries(W.FOLLOWONS).map(([k, l]) => h('button', { class: 'chip' + (st.followons.includes(k) ? ' on' : ''), disabled: !ch.followons.includes(k), onclick: () => { st.followons = st.followons.includes(k) ? st.followons.filter(x => x !== k) : st.followons.concat(k); draw(); } }, l))),
          near.length ? h('label', { class: 'check' + (ch.witnessed ? '' : ' off') }, h('input', { type: 'checkbox', checked: st.witnessed, disabled: !ch.witnessed, onchange: e => { st.witnessed = e.target.checked; } }), ' Here, in front of ' + near.map(name).join(', ') + (ch.witnessed ? '' : ' (their charter says not)')) : null,
          h('p', { class: 'muted' }, ch.bare ? 'Their charter allows it bare.' : 'Their charter keeps their underthings up.', ' Their word is ', h('b', {}, '“' + ch.word + '”'), '.'),
          h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => { p.close(st); } }, 'Begin'), h('button', { onclick: () => p.close(null) }, 'Not now')));
        draw();
      }, { wide: true });
      p.done.then(v => res(v || null));
    });
  }

  // ── Aftercare (design doc, "Aftercare") ──
  async function aftercareFlow(id, afterWord) {
    const S = s(), due = S.aftercareDue[id]; if (!due) return;
    const fit = due.fit;
    const opts = Object.entries(H.AFTERCARE).filter(([, A]) => !A.when || A.when(fit)).map(([k, A]) => ({ label: A.name, value: k }));
    const k = await UI.choose(afterWord ? 'After the word: how do you see to ' + them(id) + '?' : 'How do you see to ' + them(id) + '?', opts, { id, mood: 'upset' });
    const res = H.aftercare(S, id, k);
    if (k === 'held') { await G.discipline.held('you', id); await UI.say(null, 'You hold ' + them(id) + ' until ' + their(id) + ' breathing settles.'); }
    else if (k === 'warm') await UI.say(null, 'You tell ' + them(id) + ' plainly that it’s over, and that ' + they(id) + ' did well to take it.');
    await UI.say(id, k === 'wrong' ? 'Thank you. For saying it.' : k === 'choose' ? pick(['Could I… just sit with you a bit?', 'Tea. Could we have tea?', 'Can I go and lie down?']) : pick(['Thank you.', 'I’m all right. I am.', '…Thanks.']), { mood: 'calm' });
    await UI.say(null, changesText(res.changes));
  }

  // ── The study (design doc, "The study") ──
  function study() {
    let tab = 'people';
    const p = UI.panel('The study', api => {
      const draw = () => {
        const S = s(), tabs = [['people', 'Residents'], ['letters', 'Letters' + (H.lettersDue(S).length ? ' (' + H.lettersDue(S).length + ')' : '')], ['breaches', 'Breaches'], ['ledger', 'Ledger'], ['upkeep', 'Upkeep'], ['notices', 'Notices'], ['record', 'Record']];
        api.set(h('div', { class: 'tabs' }, tabs.map(([k, l]) => h('button', { class: 'tab' + (tab === k ? ' on' : ''), onclick: () => { tab = k; draw(); } }, l))), h('div', { class: 'tabbody' }, TABS[tab](draw, api)));
      };
      draw();
    }, { wide: true });
    return p.done;
  }
  const bar = (v, bad) => h('span', { class: 'bar' + (bad ? ' bad' : '') }, h('i', { style: 'width:' + v * 10 + '%' }));
  const TABS = {
    people(draw) {
      const S = s();
      return Object.values(S.residents).map(r => {
        const c = C[r.id], R = W.ROLES[r.role] || { name: '—' }, ch = r.charter;
        return h('div', { class: 'card' },
          UI.portrait(r.id, moodOf(r.id)),
          h('div', { class: 'cbody' },
            h('div', { class: 'ctitle' }, h('b', {}, c.name), ' · ' + c.tale + ' · ' + c.age, h('span', { class: 'stage ' + r.stage }, r.stage)),
            h('div', { class: 'muted' }, R.name + (r.house ? ' · lives at ' + houseName(r.house) : ' · no bed') + ' · flaw: ' + c.flaw.toLowerCase()),
            h('div', { class: 'stats' }, STAT_ORDER.map(k => h('span', { class: 'st' }, H.STAT_NAMES[k], bar(r.stats[k], (k === 'wil' || k === 'res') ? r.stats[k] >= 6 : r.stats[k] <= 3)))),
            h('div', { class: 'charter' }, h('b', {}, 'Charter'), ' signed day ' + ch.signed + ' · word “' + ch.word + '” · ' + (ch.spanking ? 'spanking: yes' : 'no spanking') + ' · with: ' + ch.implements.map(k => W.IMPLEMENTS[k].replace(/^The /, '')).join(', ') + ' · after: ' + ch.followons.map(k => W.FOLLOWONS[k].toLowerCase()).join(', ') + ' · ' + (ch.bare ? 'bare allowed' : 'never bare') + ' · ' + (ch.witnessed ? 'may be seen' : 'in private only') + (ch.offLimits.length ? ' · rules out: ' + ch.offLimits.join(', ') : '') + (ch.delegates.length ? ' · answers also to ' + ch.delegates.map(d => name(d.who) + ' (' + d.scope + ')').join(', ') : '') + (r.calls ? ' · word called ' + r.calls + '×' : '')),
            h('div', { class: 'row' },
              h('select', { onchange: e => { const v = e.target.value; e.target.value = ''; if (!v) return; const [kind, arg] = v.split(':'); proposeTermFlow(r.id, kind, arg).then(draw); } },
                h('option', { value: '' }, 'Ask to add to their charter…'),
                ...['paddle', 'belt'].filter(k => !ch.implements.includes(k)).map(k => h('option', { value: 'implement:' + k }, 'The ' + k)),
                ...Object.keys(W.FOLLOWONS).filter(k => !ch.followons.includes(k)).map(k => h('option', { value: 'followon:' + k }, W.FOLLOWONS[k])),
                ch.bare ? null : h('option', { value: 'bare:1' }, 'Bare'), ch.witnessed ? null : h('option', { value: 'witnessed:1' }, 'In front of others'),
                ...employerOf(r.id).map(e => h('option', { value: 'delegate:' + e }, 'To answer to ' + name(e) + ' at work'))),
              h('select', { onchange: e => { const v = e.target.value; e.target.value = ''; if (!v) return; const [kind, arg] = v.split(':'); const t = kind === 'implement' ? { implement: arg } : kind === 'followon' ? { followon: arg } : kind === 'delegate' ? { delegate: arg, scope: 'work' } : { [kind]: true }; H.removeTerm(S, r.id, t); UI.toast('Struck from ' + name(r.id) + '’s charter.'); draw(); } },
                h('option', { value: '' }, 'Strike from their charter…'),
                ...ch.implements.filter(k => k !== 'hand').map(k => h('option', { value: 'implement:' + k }, W.IMPLEMENTS[k])),
                ...ch.followons.map(k => h('option', { value: 'followon:' + k }, W.FOLLOWONS[k])),
                ch.bare ? h('option', { value: 'bare:1' }, 'Bare') : null, ch.witnessed ? h('option', { value: 'witnessed:1' }, 'In front of others') : null,
                ...ch.delegates.map(d => h('option', { value: 'delegate:' + d.who }, 'Answering to ' + name(d.who)))),
              h('select', { onchange: e => { const v = e.target.value; if (!v) return; H.assignRole(S, r.id, v); UI.toast(name(r.id) + ' is now ' + W.ROLES[v].name.toLowerCase() + '.'); G.world.place(G.world.ensure(r.id)); draw(); } },
                h('option', { value: '' }, 'Give them another role…'),
                ...Object.entries(W.ROLES).filter(([k]) => !H.holder || !Object.values(S.residents).some(o => o.role === k)).map(([k, R]) => h('option', { value: k }, R.name + (R.key ? ' (key)' : '')))))));
      });
    },
    letters(draw) {
      const S = s(), due = H.lettersDue(S);
      if (!due.length) return [h('p', {}, 'No letters waiting. ' + (H.freeBerths(S) > 0 ? 'Someone will write while there’s a bed free.' : 'Every bed is taken: mend a cottage to make room.'))];
      return due.map(l => { const c = C[l.id]; return h('div', { class: 'card' }, UI.portrait(l.id, 'calm'), h('div', { class: 'cbody' },
        h('div', { class: 'ctitle' }, h('b', {}, c.name), ' · ' + c.tale + ' · ' + c.age), h('p', { class: 'letter' }, c.backstory),
        h('div', { class: 'muted' }, 'Would suit: ' + (W.ROLES[c.role] || {}).name + ' · flaw: ' + c.flaw.toLowerCase() + ' · their word would be “' + c.word + '”'),
        h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => interview(l.id).then(draw) }, 'Invite them to interview'), h('button', { onclick: () => { H.declineLetter(S, l.id); UI.toast('You write back kindly: not now.'); draw(); } }, 'Decline')))); });
    },
    breaches(draw, p) {
      const S = s(), list = S.incidents.filter(i => i.status === 'known' || i.status === 'held');
      if (!list.length) return [h('p', {}, 'Nothing known and waiting. (What you don’t know about, you can’t deal with: walk about, ask, look.)')];
      return list.map(i => h('div', { class: 'item' }, h('b', {}, cap(i.text)), h('span', { class: 'muted' }, ' · ' + H.dayName(i.day) + (i.status === 'held' ? ' · held over' : '')), h('button', { onclick: () => { p.close(); G.sendFor(i); } }, 'Send for ' + name(i.who))));
    },
    ledger() { const S = s(); return [h('p', { class: 'big' }, 'The ledger stands at ', h('b', {}, S.ledger.coin), '.'), h('p', { class: 'muted' }, 'Wages go out and the trades’ takings come in on Lay day. An empty key role costs 20 a week.'), ...S.ledger.entries.slice(-14).reverse().map(e => h('div', { class: 'item' }, h('span', {}, H.dayName(e.day) + ', day ' + e.day + ': ' + e.what), h('b', { class: e.d < 0 ? 'neg' : 'pos' }, (e.d > 0 ? '+' : '') + e.d)))]; },
    upkeep(draw) {
      const S = s(), out = [h('h3', {}, 'Repairs')];
      for (const [k, hs] of Object.entries(S.houses)) if (hs.derelict) out.push(h('div', { class: 'item' }, houseName(k) + ' is falling down.', h('button', { disabled: S.ledger.coin < W.HOUSES[k].repair, onclick: () => { H.repair(S, k); G.refreshBuildings(); draw(); } }, 'Mend it (' + W.HOUSES[k].repair + ')')));
      if (out.length === 1) out.push(h('p', { class: 'muted' }, 'Every house is sound.'));
      out.push(h('h3', {}, 'Implements'), h('p', { class: 'muted' }, 'You have: ' + S.implements.map(k => W.IMPLEMENTS[k].replace(/^The /, '')).join(', ') + '.'));
      for (const k of W.LATER_IMPLEMENTS) if (!S.implements.includes(k)) out.push(h('div', { class: 'item' }, W.IMPLEMENTS[k] + (S.orders.some(o => o.item === k) ? ' (ordered: it comes with the carrier)' : ''), h('button', { disabled: S.orders.some(o => o.item === k) || S.ledger.coin < W.PRICES[k], onclick: () => { H.orderImplement(S, k); draw(); } }, 'Order (' + W.PRICES[k] + ')')));
      out.push(h('h3', {}, 'Key roles empty'), h('p', { class: 'muted' }, H.keyRolesOpen(S).map(k => W.ROLES[k].name).join(', ') || 'None.'));
      return out;
    },
    notices() { const S = s(); return S.notices.slice(-30).reverse().map(n => h('div', { class: 'item ' + n.kind }, h('span', { class: 'muted' }, H.dayName(n.day) + ' ' + H.clockShort(n.min) + ' · '), n.text)); },
    record() {
      const S = s(), out = [h('p', {}, 'Settled: ', h('b', {}, H.settledCount(S)), ' of ' + Object.keys(S.residents).length + '.')];
      for (const r of Object.values(S.residents)) out.push(h('div', { class: 'item' }, h('b', {}, name(r.id)), ' · ' + r.stage + ' · came day ' + r.joined + ' · ' + r.memory.length + ' dealt with' + (r.calls ? ' · word called ' + r.calls + '×' : '')));
      for (const g of S.gone) out.push(h('div', { class: 'item warn' }, h('b', {}, name(g.id)), ' left on day ' + g.day + ' (' + g.why + ').'));
      return out;
    },
  };
  const houseName = k => { const m = { 'manor-scullery': 'the manor (scullery)', 'manor-spare': 'the manor (spare room)' }; if (m[k]) return m[k]; const I = W.HOUSES[k] && W.HOUSES[k].interior; return (I && G.maps[I] ? G.maps[I].name : k).replace(/^The /, 'the '); };
  const employerOf = id => { const R = W.ROLES[s().residents[id].role]; if (!R || !R.employer) return []; const e = Object.values(s().residents).find(o => o.role === R.employer); return e ? [e.id] : []; };

  async function proposeTermFlow(id, kind, arg) {
    const t = kind === 'implement' ? { implement: arg } : kind === 'followon' ? { followon: arg } : kind === 'delegate' ? { delegate: arg, scope: 'work', delegateRole: 'employer' } : { [kind]: true };
    const res = H.proposeTerm(s(), id, t);
    if (res.answer === 'yes') UI.toast(name(id) + ' agrees, and signs the change.', 'good');
    else if (res.answer === 'wait') UI.toast('You asked ' + name(id) + ' already. Not before day ' + res.until + '.', 'warn');
    else UI.toast(name(id) + ' says: not yet. You can ask again in a week.', 'warn');
  }
  // An interview: they come to the study; you offer a role they could fill and a bed.
  async function interview(id) {
    const S = s(), c = C[id];
    const open = Object.keys(W.ROLES).filter(k => !Object.values(S.residents).some(o => o.role === k) && H.freeBerthsFor(S, k) > 0);
    if (!open.length) { UI.toast('There’s no bed for them: mend a cottage first.', 'warn'); return; }
    await UI.say(id, c.backstory, { mood: 'calm' });
    open.sort((a, b) => (b === c.role) - (a === c.role) || (W.ROLES[b].key ? 1 : 0) - (W.ROLES[a].key ? 1 : 0));
    const rk = await UI.choose('Offer ' + c.short + ':', open.slice(0, 7).map(k => ({ label: W.ROLES[k].name + (k === c.role ? ' (what they’d hoped for)' : '') + (W.ROLES[k].key ? ' · key' : ''), value: k })).concat([{ label: 'Nothing, after all.', value: null }]), { id });
    if (!rk) { H.declineLetter(S, id); return; }
    H.takeIn(S, id, rk);
    await UI.say(id, 'Yes. Thank you. I’ll sign it.', { mood: 'smile' });
    await UI.say(null, c.short + ' signs a charter: the word is “' + c.word + '”. They move in today and start straight away.');
    G.world.ensure(id); G.world.place(G.world.actors[id]);
  }

  // ── Bed ──
  async function sleep(forced) {
    const S = s();
    if (!forced) { const ok = await UI.choose(S.min < 20 * 60 ? 'Go to bed this early?' : 'Go to bed?', [{ label: 'Sleep.', value: true }, { label: 'Not yet.', value: false }]); if (!ok) return; }
    const before = S.notices.length;
    if (forced) await UI.say(null, 'It’s two in the morning. You can’t keep your eyes open: you’re helped home to bed.');
    H.sleep(S);
    G.afterSleep();
    const news = S.notices.slice(before).filter(n => n.text);
    const p = UI.panel('Morning: ' + H.dayName(S.day) + ', day ' + S.day + ' · ' + H.season(S.day), api => api.set(
      news.length ? news.map(n => h('div', { class: 'item ' + n.kind }, n.text)) : h('p', {}, 'A quiet night.'),
      h('div', { class: 'row' }, h('button', { class: 'primary', onclick: () => p.close() }, 'Get up'))));
    await p.done;
  }
  return { talk, hearing, study, sleep, aftercareFlow, interview };
}
root.HeedFlows = { createFlows };
})(window);
