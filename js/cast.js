// Heedwell: the cast. Twenty-four fairytale and nursery-rhyme protagonists, every one an adult between 18 and 25, each with their tale's
// flaw intact. Names, ages, roles and flaws are from the design brief (docs/design.md: Residents, Roles); the six stats, their scale (1–7),
// and the numbers for Red, Goldie, Rapunzel, Jack, Hans and Snow are birchwood's (github.com/asonichero/birchwood, js/content.js), carried
// over to fenwick's versions of them. The rest are new, in birchwood's terms.
//
// Each resident:
//   base    starting stats: wil (Wilfulness), att (Attention), res (Resentment), sat (Satisfaction), val (Valued), com (Composure), 1–7
//   ideal   what must hold, all at once, for them to settle (birchwood's moving-on thresholds); never shown to the player
//   style   how they resist, subbi's four: repetition (Drifts), overt (Argues), charm (Bargains), control (Manages it)
//   pain    the pain model's tolerance and resilience, 0–1 (js/pain.js)
//   traits  how a stat's changes bend for them (birchwood's changeStat): { stat, factor, sources?, when? }
//   tempt   the incidents their flaw produces, weighted (js/incidents.js)
//   role    their default role; standIn: the key role they take in a single-gender game where its default resident can't come (js/village.js)
//   look    how they're drawn (subbi's look: js/sub.js LOOK); body: 'f' | 'm' from gender
//   word    their stop word (their own, in their charter); witnessed: whether their charter accepts witnessed discipline
//   tells   how likely they are to tell you what they saw another resident do (0–1)
//   firm    as a delegate, how heavy-handed they are (−1 lenient … 1 harsh); assumes: how likely they are to take authority before it's given
//
//   Cast.RESIDENTS · Cast.ORDER · Cast.get(id) · Cast.full(id) → 'Marigold Locke' · Cast.pool(mix) → ids · Cast.TRIOS[mix] · Cast.STATS
(function (root) {
'use strict';
const STATS = ['wil', 'att', 'res', 'sat', 'val', 'com'];
const STAT_NAMES = { wil: 'Wilfulness', att: 'Attention', res: 'Resentment', sat: 'Satisfaction', val: 'Valued', com: 'Composure' };
const MIN_AGE = 18, MAX_AGE = 25;

const R = (o) => Object.assign({ traits: [], witnessed: true, tells: 0.4, firm: 0, assumes: 0.05, standIn: null, sibling: null }, o);
const RESIDENTS = {
  // ── Women ──
  goldie: R({ look: { skin: '#f0c8a0', hair: '#e8c050', hairStyle: 'long', eyes: '#5a7aa8', top: '#d8a040', bottoms: '#6a5038', topStyle: 'long', bottomsStyle: 'skirt' },
    given: 'Marigold', surname: 'Locke', called: 'Goldie', gender: 'f', age: 18, tale: 'Goldilocks',
    flaw: 'Carelessness, daydreaming, using others’ property without asking', style: 'charm',
    temperament: 'Curious, quick, unbothered by disapproval in the moment; argues her case instead of taking a consequence quietly.',
    base: { wil: 4, att: 3, res: 2, sat: 4, val: 2, com: 1 }, ideal: [['wil', '<=', 3], ['att', '>=', 4], ['val', '>=', 4]],
    pain: { tolerance: 0.5, resilience: 0.5 }, tempt: { trespass: 3, blunder: 1 }, role: 'housekeeper', word: 'Porridge', tells: 0.5 }),
  rose: R({ look: { skin: '#f0c4a0', hair: '#5a3020', hairStyle: 'long', eyes: '#5a4030', top: '#c03030', bottoms: '#4a4038', topStyle: 'long', bottomsStyle: 'skirt' },
    given: 'Rose', surname: 'Ridley', called: 'Red', gender: 'f', age: 19, tale: 'Little Red Riding Hood',
    flaw: 'Naivety, distraction, ignoring warnings', style: 'repetition',
    temperament: 'Warm, generous with her attention, restless under repetition, drawn off the path by whatever catches her eye.',
    base: { wil: 4, att: 2, res: 1, sat: 4, val: 3, com: 2 }, ideal: [['wil', '<=', 2], ['res', '<=', 1], ['val', '>=', 5], ['com', '>=', 4]],
    pain: { tolerance: 0.4, resilience: 0.5 }, tempt: { wood: 3, wandering: 1, blunder: 1 }, role: 'forager', standIn: 'counter', word: 'Cloak', tells: 0.3 }),
  belle: R({ look: { skin: '#e8b890', hair: '#6a4020', hairStyle: 'ponytail', eyes: '#6a5030', top: '#e0c060', bottoms: '#3a4a7a', topStyle: 'long', bottomsStyle: 'skirt' },
    given: 'Belle', surname: 'Villeneuve', called: 'Belle', gender: 'f', age: 20, tale: 'Beauty and the Beast',
    flaw: 'Obstinacy, intellectual pride, testing forbidden boundaries', style: 'overt',
    temperament: 'Precise, well read, guarded and deeply proud of being capable; handles feeling privately.',
    base: { wil: 5, att: 5, res: 2, sat: 3, val: 2, com: 3 }, ideal: [['wil', '<=', 3], ['val', '>=', 4], ['res', '<=', 2]],
    pain: { tolerance: 0.55, resilience: 0.6 }, tempt: { snooping: 3, trespass: 1 }, role: 'bookkeeper', standIn: 'miller', word: 'Library', witnessed: false, tells: 0.5, firm: 0.3 }),
  eleanor: R({ look: { skin: '#ecc0a0', hair: '#c0a070', hairStyle: 'bob', eyes: '#6a8aa8', top: '#8a8a90', bottoms: '#5a5048', topStyle: 'tee', bottomsStyle: 'skirt' },
    given: 'Eleanor', surname: 'Ashby', called: 'Cinders', gender: 'f', age: 20, tale: 'Cinderella',
    flaw: 'Self-neglect, letting herself be exploited, sneaking out at night', style: 'control',
    temperament: 'Patient, dutiful and quiet, with a stubborn kindness she hides behind work.',
    base: { wil: 2, att: 5, res: 3, sat: 2, val: 2, com: 3 }, ideal: [['sat', '>=', 4], ['val', '>=', 4], ['res', '<=', 2]],
    pain: { tolerance: 0.6, resilience: 0.55 }, tempt: { curfew: 3, selfNeglect: 2 }, role: 'washhouse', standIn: 'smith', word: 'Hearth', tells: 0.15, firm: -0.3 }),
  gretel: R({ look: { skin: '#f0c8a8', hair: '#c88a40', hairStyle: 'ponytail', eyes: '#4a6a3a', top: '#5a7a4a', bottoms: '#6a4a3a', topStyle: 'tee', bottomsStyle: 'skirt' },
    given: 'Gretel', surname: 'Brandt', called: 'Gretel', gender: 'f', age: 19, tale: 'Hansel and Gretel',
    flaw: 'Distrust born of scarcity, lying by reflex, hoarding food', style: 'control',
    temperament: 'Sharp, practical and watchful; trusts nothing she hasn’t tested; quietly funny once she’s fed.',
    base: { wil: 4, att: 5, res: 3, sat: 3, val: 1, com: 3 }, ideal: [['val', '>=', 4], ['res', '<=', 2], ['wil', '<=', 3]],
    pain: { tolerance: 0.65, resilience: 0.7 }, tempt: { hoarding: 3, keeping: 1 }, role: 'baker', word: 'Breadcrumb', tells: 0.35, firm: 0.6, assumes: 0.5, sibling: 'hansel' }),
  rapunzel: R({ look: { skin: '#f4d0b0', hair: '#f0d070', hairStyle: 'long', eyes: '#6a8a5a', top: '#9a70b0', bottoms: '#6a5080', topStyle: 'long', bottomsStyle: 'skirt' },
    given: 'Rapunzel', surname: 'Rampling', called: 'Rapunzel', gender: 'f', age: 20, tale: 'Rapunzel',
    flaw: 'Ignorance of the world, wandering into danger out of wonder', style: 'repetition',
    temperament: 'Wonderstruck, trusting the first kindness she meets; reads any enclosure as another tower.',
    base: { wil: 2, att: 5, res: 4, sat: 2, val: 1, com: 3 }, ideal: [['val', '>=', 5]],
    pain: { tolerance: 0.35, resilience: 0.35 }, tempt: { wandering: 3, curfew: 1 }, role: 'gardener', word: 'Tower', witnessed: false, tells: 0.3 }),
  snow: R({ look: { skin: '#f6e0d0', hair: '#1a1418', hairStyle: 'bob', eyes: '#4a3a30', top: '#3a5aa0', bottoms: '#d8b040', topStyle: 'tee', bottomsStyle: 'skirt' },
    given: 'Eira', surname: 'Gwynne', called: 'Snow', gender: 'f', age: 18, tale: 'Snow White',
    flaw: 'Gullibility; can’t turn away a stranger', style: 'repetition',
    temperament: 'Warm, trusting, quick to love, with a small vanity about being liked; says yes to whoever is kindest.',
    base: { wil: 1, att: 5, res: 1, sat: 2, val: 4, com: 2 }, ideal: [['com', '>=', 5], ['sat', '>=', 4]],
    pain: { tolerance: 0.3, resilience: 0.4 }, traits: [{ stat: 'val', factor: 2 }, { stat: 'sat', factor: 0.5 }],
    tempt: { stranger: 3, blunder: 1 }, role: 'cook', word: 'Apple', tells: 0.6, firm: -0.5 }),
  cicely: R({ look: { skin: '#e8bc98', hair: '#8a2a20', hairStyle: 'long', eyes: '#4a6a4a', top: '#a03a60', bottoms: '#3a3048', topStyle: 'long', bottomsStyle: 'skirt' },
    given: 'Cicely', surname: 'Vane', called: 'Cicely', gender: 'f', age: 20, tale: 'The Goose Girl (the false bride)',
    flaw: 'Deceit, out of envy', style: 'charm',
    temperament: 'Quick, bold, proud and envious; sharp-tongued when crossed; has never had anything that was hers.',
    base: { wil: 5, att: 3, res: 3, sat: 2, val: 2, com: 2 }, ideal: [['wil', '<=', 3], ['sat', '>=', 4], ['res', '<=', 2]],
    pain: { tolerance: 0.45, resilience: 0.5 }, tempt: { deceit: 3, keeping: 1 }, role: 'server', word: 'Crown', tells: 0.7, firm: 0.4 }),
  adela: R({ look: { skin: '#f0c8a8', hair: '#e0c890', hairStyle: 'long', eyes: '#7a9ab8', top: '#e8e0c8', bottoms: '#7a8a5a', topStyle: 'tee', bottomsStyle: 'skirt' },
    given: 'Adela', surname: 'Gosling', called: 'Adela', gender: 'f', age: 19, tale: 'The Goose Girl (the true bride)',
    flaw: 'Meekness: keeps her word even against herself', style: 'control',
    temperament: 'Gentle, meek and dutiful; quietly grieving; says nothing when she’s put upon.',
    base: { wil: 1, att: 5, res: 3, sat: 2, val: 2, com: 4 }, ideal: [['val', '>=', 4], ['sat', '>=', 4]],
    pain: { tolerance: 0.4, resilience: 0.45 }, tempt: { putUpon: 3, selfNeglect: 1 }, role: 'poultry', standIn: 'farmer', word: 'Falada', tells: 0.1, firm: -0.6 }),
  peep: R({ look: { skin: '#f2caa8', hair: '#d8a868', hairStyle: 'ponytail', eyes: '#6a8ab0', top: '#f0a8b8', bottoms: '#e8e0e8', topStyle: 'tee', bottomsStyle: 'skirt' },
    given: 'Philippa', surname: 'Beaumont', called: 'Peep', gender: 'f', age: 18, tale: 'Little Bo Peep',
    flaw: 'Loses track of what she’s responsible for, and trusts it’ll come home by itself', style: 'repetition',
    temperament: 'Easy-going and sunny; leaves things to sort themselves out.',
    base: { wil: 3, att: 2, res: 1, sat: 5, val: 3, com: 2 }, ideal: [['att', '>=', 4], ['com', '>=', 4]],
    pain: { tolerance: 0.45, resilience: 0.55 }, tempt: { strays: 3, wandering: 1 }, role: 'shepherd', word: 'Crook', tells: 0.4 }),
  lucy: R({ look: { skin: '#d8a078', hair: '#3a2418', hairStyle: 'bob', eyes: '#4a3020', top: '#4aa0a0', bottoms: '#3a4058', topStyle: 'tee', bottomsStyle: 'skirt' },
    given: 'Lucy', surname: 'Locket', called: 'Lucy', gender: 'f', age: 20, tale: 'Lucy Locket',
    flaw: 'Careless with what’s hers, then quarrels over who has it', style: 'overt',
    temperament: 'Lively, quick to blame and quick to make up.',
    base: { wil: 4, att: 2, res: 3, sat: 3, val: 3, com: 2 }, ideal: [['att', '>=', 4], ['res', '<=', 2]],
    pain: { tolerance: 0.5, resilience: 0.5 }, tempt: { quarrel: 3, blunder: 1 }, role: 'seamstress', standIn: 'watcher', word: 'Pocket', tells: 0.6, firm: 0.3, assumes: 0.15 }),
  kitty: R({ look: { skin: '#a8704a', hair: '#1e1410', hairStyle: 'ponytail', eyes: '#3a2418', top: '#e07040', bottoms: '#4a3a30', topStyle: 'long', bottomsStyle: 'skirt' },
    given: 'Kitty', surname: 'Fisher', called: 'Kitty', gender: 'f', age: 24, tale: 'Lucy Locket',
    flaw: 'Keeps what she finds: finders keepers', style: 'charm',
    temperament: 'Breezy and good company; sees no harm in a little luck.',
    base: { wil: 4, att: 4, res: 2, sat: 4, val: 3, com: 3 }, ideal: [['wil', '<=', 2], ['com', '>=', 4]],
    pain: { tolerance: 0.55, resilience: 0.6 }, tempt: { keeping: 3, shirking: 1 }, role: 'innkeeper', word: 'Ribbon', tells: 0.45, firm: 0.1, assumes: 0.1 }),
  // ── Men ──
  jack: R({ look: { skin: '#e8b48a', hair: '#8a5a2a', hairStyle: 'short', eyes: '#4a7a4a', top: '#6a9a40', bottoms: '#5a4a38', topStyle: 'tee', bottomsStyle: 'trousers' },
    given: 'Jack', surname: 'Spriggs', called: 'Jack', gender: 'm', age: 25, tale: 'Jack and the Beanstalk',
    flaw: 'It always worked out: reckless, takes what isn’t his', style: 'overt',
    temperament: 'Bold and cheerful; defiance is appetite, not grievance.',
    base: { wil: 6, att: 3, res: 1, sat: 5, val: 4, com: 2 }, ideal: [['wil', '<=', 3]],
    pain: { tolerance: 0.7, resilience: 0.65 }, traits: [{ stat: 'res', factor: 0, sources: ['harsh'], when: { val: ['>=', 4] } }],
    tempt: { theft: 3, reckless: 1 }, role: 'farmer', word: 'Beanstalk', tells: 0.3, firm: 0.2 }),
  hans: R({ look: { skin: '#eabc94', hair: '#d8c8a0', hairStyle: 'short', eyes: '#6a8aa8', top: '#5a5a60', bottoms: '#3a3a40', topStyle: 'tee', bottomsStyle: 'trousers' },
    given: 'Hans', surname: 'Kessler', called: 'Hans', gender: 'm', age: 24, tale: 'The boy who never learned to shiver',
    flaw: 'Fearless to the point of foolishness, unmoved by consequence', style: 'control',
    temperament: 'Calm, frank and fearless; tells you honestly when something did nothing.',
    base: { wil: 2, att: 4, res: 1, sat: 4, val: 3, com: 1 }, ideal: [['com', '>=', 6]],
    pain: { tolerance: 0.97, resilience: 0.9 }, traits: [{ stat: 'wil', factor: 0.5, sources: ['consequence'] }],
    tempt: { reckless: 3, wandering: 1 }, role: 'smith', word: 'Shiver', tells: 0.5, firm: 0.1 }),
  hansel: R({ look: { skin: '#f0c8a8', hair: '#c88a40', hairStyle: 'short', eyes: '#4a6a3a', top: '#a07a4a', bottoms: '#5a4a3a', topStyle: 'tee', bottomsStyle: 'trousers' },
    given: 'Hansel', surname: 'Brandt', called: 'Hansel', gender: 'm', age: 21, tale: 'Hansel and Gretel',
    flaw: 'Greed and a sweet tooth: follows wherever comfort is offered, and trusts it too easily', style: 'charm',
    temperament: 'Easy, affectionate and hungry; loyal to his sister.',
    base: { wil: 3, att: 3, res: 1, sat: 4, val: 3, com: 2 }, ideal: [['att', '>=', 4], ['com', '>=', 4]],
    pain: { tolerance: 0.5, resilience: 0.55 }, tempt: { greed: 3, shirking: 1 }, role: 'farmhand', standIn: 'baker', word: 'Pebble', tells: 0.3, sibling: 'gretel' }),
  georgie: R({ look: { skin: '#f0c4a0', hair: '#e0b050', hairStyle: 'short', eyes: '#5a7aa8', top: '#d0a0c0', bottoms: '#4a4a6a', topStyle: 'tee', bottomsStyle: 'trousers' },
    given: 'Georgie', surname: 'Porter', called: 'Georgie', gender: 'm', age: 19, tale: 'Georgie Porgie',
    flaw: 'Kisses and runs: takes liberties, then flees what follows', style: 'charm',
    temperament: 'Charming, sweet on someone every week, and gone at the first sign of trouble.',
    base: { wil: 4, att: 3, res: 1, sat: 4, val: 3, com: 1 }, ideal: [['com', '>=', 4], ['wil', '<=', 3]],
    pain: { tolerance: 0.4, resilience: 0.45 }, tempt: { liberties: 3, truancy: 1 }, role: 'apprentice', standIn: 'server', word: 'Pudding', tells: 0.4 }),
  tom: R({ look: { skin: '#d8a07a', hair: '#a84a20', hairStyle: 'short', eyes: '#5a4030', top: '#b04a30', bottoms: '#4a3a2a', topStyle: 'tee', bottomsStyle: 'shorts' },
    given: 'Tom', surname: 'Piper', called: 'Tom', gender: 'm', age: 20, tale: 'Tom, the Piper’s Son',
    flaw: 'Dares and showing off: steals or breaks things for the thrill of it, then runs when caught', style: 'overt',
    temperament: 'Loud, daring and good-hearted underneath; can’t turn down a dare.',
    base: { wil: 5, att: 2, res: 2, sat: 4, val: 3, com: 1 }, ideal: [['wil', '<=', 3], ['com', '>=', 3]],
    pain: { tolerance: 0.6, resilience: 0.6 }, tempt: { theft: 2, reckless: 2 }, role: 'striker', word: 'Pig', tells: 0.25 }),
  puck: R({ look: { skin: '#c8906a', hair: '#3a2a1a', hairStyle: 'short', eyes: '#5a7a3a', top: '#3a7a40', bottoms: '#6a4a2a', topStyle: 'tee', bottomsStyle: 'shorts' },
    given: 'Robin', surname: 'Goodfellow', called: 'Puck', gender: 'm', age: 24, tale: 'Little Jack Horner and Jack Be Nimble',
    flaw: 'Helps himself and congratulates himself for it, and shows off recklessly near fire and danger', style: 'charm',
    temperament: 'Merry, vain and nimble; delighted with himself.',
    base: { wil: 5, att: 3, res: 1, sat: 5, val: 3, com: 2 }, ideal: [['wil', '<=', 3], ['com', '>=', 4]],
    pain: { tolerance: 0.55, resilience: 0.6 }, tempt: { greed: 2, reckless: 2 }, role: 'chandler', standIn: 'gardener', word: 'Candlestick', tells: 0.35 }),
  florian: R({ look: { skin: '#ecc8a8', hair: '#e8d070', hairStyle: 'short', eyes: '#4a8a5a', top: '#3a8a60', bottoms: '#e8d8a0', topStyle: 'long', bottomsStyle: 'trousers' },
    given: 'Florian', surname: 'Wells', called: 'Florian', gender: 'm', age: 25, tale: 'The Frog Prince',
    flaw: 'Entitlement: expects favours and promises kept for him, but keeps none himself', style: 'overt',
    temperament: 'Polished, spoilt and quick to take offence; expects to be waited on.',
    base: { wil: 5, att: 3, res: 3, sat: 3, val: 2, com: 3 }, ideal: [['wil', '<=', 3], ['res', '<=', 2], ['val', '>=', 4]],
    pain: { tolerance: 0.45, resilience: 0.5 }, tempt: { shirking: 3, credit: 1 }, role: 'well', standIn: 'innkeeper', word: 'Golden ball', witnessed: false, tells: 0.5, firm: 0.5, assumes: 0.2 }),
  davey: R({ look: { skin: '#7a4a30', hair: '#141010', hairStyle: 'short', eyes: '#2a1a10', top: '#4070c0', bottoms: '#3a3a4a', topStyle: 'tee', bottomsStyle: 'trousers' },
    given: 'Davey', surname: 'Blue', called: 'Davey', gender: 'm', age: 20, tale: 'Little Boy Blue',
    flaw: 'Sleeps on duty: the sheep in the meadow, the cows in the corn', style: 'repetition',
    temperament: 'Drowsy, gentle and well liked; means well and nods off.',
    base: { wil: 2, att: 2, res: 1, sat: 4, val: 3, com: 2 }, ideal: [['att', '>=', 4], ['com', '>=', 4]],
    pain: { tolerance: 0.45, resilience: 0.5 }, tempt: { asleep: 3, strays: 2 }, role: 'cowherd', standIn: 'shepherd', word: 'Horn', tells: 0.3 }),
  colin: R({ look: { skin: '#ecc4a0', hair: '#7a5030', hairStyle: 'short', eyes: '#6a5030', top: '#d8d0c0', bottoms: '#6a5a48', topStyle: 'long', bottomsStyle: 'trousers' },
    given: 'Colin', surname: 'Miller', called: 'Colin', gender: 'm', age: 22, tale: 'Puss in Boots (the miller’s son)',
    flaw: 'Lets others scheme and lie on his behalf, and takes credit he hasn’t earned', style: 'charm',
    temperament: 'Amiable, passive and keen to be thought well of.',
    base: { wil: 3, att: 3, res: 2, sat: 3, val: 3, com: 2 }, ideal: [['com', '>=', 4], ['att', '>=', 4]],
    pain: { tolerance: 0.45, resilience: 0.5 }, tempt: { credit: 3, shirking: 1 }, role: 'miller', word: 'Boots', witnessed: false, tells: 0.35, firm: 0.1, assumes: 0.1 }),
  simon: R({ look: { skin: '#f0c4a4', hair: '#c07030', hairStyle: 'short', eyes: '#5a7aa8', top: '#c8a060', bottoms: '#5a4a3a', topStyle: 'tee', bottomsStyle: 'trousers' },
    given: 'Simon', surname: 'Pye', called: 'Simon', gender: 'm', age: 22, tale: 'Simple Simon (from Simple Simon’s Misfortunes)',
    flaw: 'Blunders: takes instructions literally, gets them wrong, and wants things without paying for them', style: 'repetition',
    temperament: 'Earnest, literal and eager; always sure he understood.',
    base: { wil: 2, att: 1, res: 1, sat: 4, val: 3, com: 2 }, ideal: [['att', '>=', 3], ['com', '>=', 4]],
    pain: { tolerance: 0.4, resilience: 0.5 }, tempt: { blunder: 3, greed: 2 }, role: 'counter', word: 'Pieman', tells: 0.7 }),
  nico: R({ look: { skin: '#d8a880', hair: '#2a1a14', hairStyle: 'short', eyes: '#4a3020', top: '#c04040', bottoms: '#3a5a8a', topStyle: 'tee', bottomsStyle: 'shorts' },
    given: 'Nico', surname: 'Lorenzini', called: 'Nico', gender: 'm', age: 21, tale: 'A Pinocchio figure',
    flaw: 'Lies, truancy, and being easily led astray by bad company', style: 'charm',
    temperament: 'Bright, restless and impressionable; lies before he’s thought about it.',
    base: { wil: 5, att: 2, res: 2, sat: 3, val: 2, com: 1 }, ideal: [['wil', '<=', 3], ['com', '>=', 4], ['val', '>=', 4]],
    pain: { tolerance: 0.5, resilience: 0.55 }, tempt: { truancy: 3, curfew: 1 }, role: 'carpenter', word: 'Cricket', tells: 0.2 }),
  william: R({ look: { skin: '#e8bc98', hair: '#5a4030', hairStyle: 'short', eyes: '#4a5a7a', top: '#2a3a5a', bottoms: '#3a3040', topStyle: 'long', bottomsStyle: 'trousers' },
    given: 'William', surname: 'Winkle', called: 'William', gender: 'm', age: 23, tale: 'Wee Willie Winkie',
    flaw: 'Officious: oversteps his authority as the Watcher and pries into others’ business', style: 'overt',
    temperament: 'Earnest about rules, nosy, and pleased to be in charge of the night.',
    base: { wil: 3, att: 5, res: 2, sat: 4, val: 3, com: 3 }, ideal: [['com', '>=', 5], ['wil', '<=', 2]],
    pain: { tolerance: 0.5, resilience: 0.55 }, tempt: { prying: 3, asleep: 1 }, role: 'watcher', word: 'Nightcap', tells: 0.9, firm: 0.6, assumes: 0.5 }),
};
const ORDER = Object.keys(RESIDENTS);
for (const id of ORDER) RESIDENTS[id].id = id;

// The first three, fixed for each cast mix (docs/design.md: The cast pool), chosen to fill key roles and show off the incident loop.
const TRIOS = { mixed: ['goldie', 'gretel', 'hans'], women: ['gretel', 'kitty', 'peep'], men: ['hans', 'jack', 'florian'] };
const MIXES = ['mixed', 'women', 'men'];

const get = id => RESIDENTS[id] || null;
const full = id => { const c = get(id); return c ? `${c.given} ${c.surname}` : id; };
const pool = mix => ORDER.filter(id => mix === 'women' ? RESIDENTS[id].gender === 'f' : mix === 'men' ? RESIDENTS[id].gender === 'm' : true);
const adult = age => Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE;

const api = { STATS, STAT_NAMES, MIN_AGE, MAX_AGE, RESIDENTS, ORDER, TRIOS, MIXES, get, full, pool, adult };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Cast = api;
})(typeof window !== 'undefined' ? window : globalThis);
