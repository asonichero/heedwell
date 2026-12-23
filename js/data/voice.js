// Heedwell — what's said during a spanking, for the correction engine's voice (js/engine/correction.js asks react(key) for theirs and you(key)
// for yours). A handful of lines for each moment, picked without repeating the last; their own words (the cast's lines) where they fit,
// and their resist style colouring the defiant ones. Adults, all of them: what they say is about the breach and the sting, nothing more.
//   HeedVoice.make(id, cast, charter, opts) → { react(key), you(key) }
(function (root) {
'use strict';
const THEIRS = {
  start: ['Fine.', 'I know. I know.', 'Do we have to do it here?', '…All right.', 'I’m going. I’m going.'],
  first: ['Ow!', 'Ah—!', 'Oh!', 'Hh!'],
  flinching: ['That stings.', 'Ow. Ow.', 'All right, I felt that.', 'Mm—!'],
  struggling: ['Please—', 'I’m sorry! I’m sorry!', 'It hurts!', 'Ow, ow, ow—'],
  edge: ['I won’t do it again!', 'Please, I’ve learned it!', 'I’m sorry, I mean it!', 'I can’t—'],
  past: ['…', 'I’m sorry…', 'I know, I know…', 'Mm.'],
  yield: ['All right. All right. I deserved it.', 'I’m sorry. I really am.', 'Okay… okay.'],
  spent: ['…', 'Mm…', 'I’m sorry…'],
  accept: ['I know.', 'I earned it.', 'I’m sorry.'],
  plead: ['Please, that’s enough!', 'Not so hard!', 'I’ll be good!'],
  soothe: ['…Thank you.', 'Mm.', 'Is it over?'],
  end: ['…Thank you.', 'I’m sorry.', 'I understand.'],
  word: ['{word}.'],
  flushed: ['Don’t look at me like that.'],
  hairbrush: ['Not the hairbrush—', 'Oh, not that.'], spoon: ['Not the spoon!', 'That’s from the kitchen…'], paddle: ['The paddle? Please—'], belt: ['Not the belt…'],
  moved_otk: ['…'], cover: ['Wait—', 'Just a second—'],
};
const DEFY = {
  argues: ['This is ridiculous!', 'It wasn’t even that bad!', 'You’re not being fair!', 'I don’t see why—'],
  drifts: ['Ow— can we stop now?', 'I said I was sorry!', 'Is that enough?'],
  bargains: ['I’ll do extra chores instead!', 'What if I make it up to you?', 'Two more and we’re square?'],
  manages: ['…', 'If you’re quite done.', 'Noted.'],
};
const YOURS = {
  'place:otk': ['Over my knee.', 'Come here. Across my lap.'], 'place:table': ['Over the table.', 'Bend over the table.'],
  'place:arm': ['Hands on the chair.', 'Bend over. Hands on the seat.'], 'place:worktop': ['Hands on your head.', 'Hands on your head, and keep them there.'],
  hands: ['Move your hand.', 'Hand away.'], pin: ['Again? Then I’ll hold it.'], take: ['I’ll hold that.'],
  hairbrush: ['The hairbrush, now.'], spoon: ['The spoon.'], paddle: ['The paddle.'], belt: ['The belt.'],
};
function make(id, c, charter, o) {
  o = o || {};
  const last = {}, pick = (key, list) => { if (!list || !list.length) return null; let i = Math.floor(Math.random() * list.length); if (list.length > 1 && i === last[key]) i = (i + 1) % list.length; last[key] = i; return list[i]; };
  const fill = t => t && t.replace('{word}', charter.word);
  const own = c.lines || {};
  return {
    react(key) {
      if (key === 'defy') return fill(pick(key, (DEFY[c.resist] || DEFY.drifts).concat(own.deny || [])));
      if (key === 'end' || key === 'yield') return fill(pick(key, (THEIRS[key] || []).concat(own.own || [])));
      if (key === 'start' && o.by) return fill(pick(key, ['Not you as well…', 'Fine. Fine.', 'You’re not even— fine.']));
      return fill(pick(key, THEIRS[key]));
    },
    you(key) { return fill(pick(key, YOURS[key])); },
  };
}
root.HeedVoice = { make, THEIRS, YOURS, DEFY };
})(typeof window !== 'undefined' ? window : globalThis);
