// Heedwell: what's said during a spanking, for js/correction.js's voice ({ react(key), you(key) }), in place of subbi's js/lines.js (whose
// lines are about one sub in a flat). The resident's by how they resist (subbi's four styles), with their own word and name filled in; and
// yours. Also the lines for asking about what happened, and for aftercare.
//
//   Voice.of(resident, rng) → { react(key), you(key) } · Voice.line(key, resident, rng, fills?) → text · Voice.REACT · Voice.YOU
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);
const REACT = {
  repetition: {
    first: ['Oh!', 'Ah—'], defy: ['I only forgot!', 'It was one time.', 'I didn’t mean to. Doesn’t that count?'],
    flinching: ['I’ll remember— I will—', 'Ow— yes— I hear you—'], struggling: ['I wasn’t thinking— I just drifted off—', 'Ah! I know, I know—'],
    edge: ['Please— I’ve got it— I’ve really got it—', 'I’ll keep my head— I promise—'], past: ['…', '…I’m sorry. I’m sorry.'],
    yield: ['…All right. You’re right. I never think.', 'All right. I’m listening.'], end: ['…I’ll remember. I mean it.', '…Is it done? Thank you.'],
  },
  overt: {
    first: ['Ow!', 'Oh, that’s—'], defy: ['This is ridiculous.', 'Everyone does it!', 'You’re making far too much of this.', 'I was about to put it right!'],
    flinching: ['Fine— fine, I heard you—', 'Ow— point taken—'], struggling: ['All right, I was wrong— I was wrong—', 'Ah— enough, I said I know—'],
    edge: ['Please— I’ll stop arguing— I will—', 'I’m done— I’m done fighting it—'], past: ['…', '…I’m sorry. Truly.'],
    yield: ['…You’re right. I hate that you’re right.', 'All right. I’ll stop fighting you.'], end: ['…Fine. You win. This time.', '…I think I can actually hear myself now.'],
  },
  charm: {
    first: ['Oh!', 'Ah— that was quick—'], defy: ['Couldn’t it just be a warning?', 'What if I scrubbed the whole bakery instead?', 'You’re far too clever to need this.', 'Be fair, it was hardly anything.'],
    flinching: ['Okay— okay, no more bargaining—', 'Ow— all right, I’ll do it properly—'], struggling: ['I always think I’ll talk my way out—', 'Ah— no more excuses— none—'],
    edge: ['Please— I’ve learned it, I swear I have—', 'I’ll be good— I mean it this time—'], past: ['…', '…I’m sorry. No tricks.'],
    yield: ['…All right. I’ll stop bargaining.', 'You win. You actually win.'], end: ['…That worked. I hate that it worked.', '…Nobody’s ever not let me off before.'],
  },
  control: {
    first: ['Oh—', 'Ah!'], defy: ['I had it in hand.', 'It wasn’t as bad as it looks.', 'You don’t know what my week’s been.', 'I’m fine. I’m always fine.'],
    flinching: ['Right— right, that’s real—', 'Mm— all right—'], struggling: ['I let it slide— I know—', 'I’m trying to hold it together—'],
    edge: ['I can’t— I can’t keep it in—', 'Please— I’ll let you— I’ll let go—'], past: ['…', '…I’m sorry. I couldn’t carry it.'],
    yield: ['…All right. I’ll stop. I’ll let you.', 'You’ve got it. You’ve got it.'], end: ['…First time I’ve breathed out all week.', '…I feel lighter.'],
  },
};
const COMMON = {
  spent: ['…', 'Mm…'], flushed: ['Don’t look at my face.', 'I’m scarlet, aren’t I. Don’t say it.'], soothe: ['…mm. That’s kind.', 'Oh— that helps.'],
  salve_cool: ['Oh— that’s cold.', 'Ah— cold.', '…Mm.'], word: ['{word}. {word}— please stop.'],
  // (holding back their word, with one call left: it always gives itself away)
  heldBack: ['…I’m all right. I’m all right. Keep— keep going.', '…{word}— no. No. I’m not saying it. I’m fine.', '…I can take it. I can. I have to.'],
  hairbrush: ['Not the hairbrush—', 'Oh— not the brush—'], spoon: ['The spoon? Oh, that stings—', 'Not the spoon—'], paddle: ['Not that one—', 'Oh, no.'], belt: ['The belt? Oh—', 'Not the belt—'],
};
const YOU = {
  hands: ['Hand down, {name}.', 'Move the hand.', 'That hand goes back where it was.'], take: ['Give me your wrist. There.', 'I’ll hold that for you. Stay.'],
  salve_on: ['Cream now. Hold still.', 'This’ll be cold. Then it helps.'], hand: ['Just my hand now.', 'My hand again.'],
  hairbrush: ['The hairbrush now, {name}.', 'Now the brush.'], spoon: ['The spoon now, {name}.', 'Now the spoon.'], paddle: ['The paddle now. Hold on.'], belt: ['The belt now. Stay down.'],
  light_ask: ['Colour?'],
  // (asking about it, and aftercare)
  ask: ['I need a word about {what}.', 'Tell me about {what}.', 'Something happened: {what}. What do you know about it?'],
  hold: ['Come here. It’s done.', 'It’s over. You took it well.'], talk: ['Tell me what you’ll do differently.', 'What was going on, before?'],
};
// (what they say when asked: owning up, denying it, or naming someone else)
const ASKED = {
  owned: ['…It was me. I’m sorry.', '…Yes. I did it.', 'I was going to tell you. It was me.'],
  denied: ['Not me. I don’t know anything about it.', 'Why would you think it was me?', 'I was nowhere near.'],
  named: ['It wasn’t me. Ask {other}.', 'I saw {other} there, not me.'],
  told: ['I saw it. It was {other}.', 'I don’t like telling, but it was {other}.'],
  nothing: ['I didn’t see anything.', 'No idea, sorry.'],
};
const AFTER = {
  after_hold: ['…Thank you. For not letting it go.', '…Can I stay here a minute?', '…I’m all right. I am.'],
  after_talk: ['I’ll think before I do it. I will.', 'I knew it was wrong. I did it anyway. I won’t.'],
  after_cream: ['…Oh. That’s kind.', '…Cold. Thank you.'],
  after_word: ['…I’m sorry. I couldn’t.', '…I had to say it.'],
};

function pick(list, rng) { return Array.isArray(list) ? list[rng ? rng.int(0, list.length - 1) : 0] : list; }
function fill(t, R, fx) {
  const Cast = use('Cast', './cast.js'), c = Cast.get(R.id || R);
  const F = Object.assign({ name: c.called, word: R.charter ? R.charter.word : c.word }, fx || {});
  return String(t).replace(/\{(\w+)\}/g, (m, k) => (F[k] == null ? m : F[k]));
}
function line(key, R, rng, fx) {
  const Cast = use('Cast', './cast.js'), c = Cast.get(R.id || R), st = REACT[c.style] || REACT.repetition;
  const list = st[key] || COMMON[key] || YOU[key] || ASKED[key] || AFTER[key];
  return list ? fill(pick(list, rng), R, fx) : null;
}
function of(R, rng) {
  return { react: k => line(k, R, rng), you: k => (YOU[k] ? fill(pick(YOU[k], rng), R) : null) };
}

const api = { REACT, COMMON, YOU, ASKED, AFTER, of, line, fill };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Voice = api;
})(typeof window !== 'undefined' ? window : globalThis);
