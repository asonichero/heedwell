// Heedwell — people as sprites, 16 by 32, four ways round (down, up, right; left is right mirrored), four frames of a walk. Bodies and
// hair are pixel maps drawn by hand, one letter a pixel, and coloured from each person's look (skin, hair, eyes, lips, clothes: the looks
// come from the Fenwick cast and the Red's Lessons villagers). Outlines are added after, in a dark tone of each colour.
//
//   Sprites.sheet(look) → { img (64 by 128: columns are frames, rows are down, up, right, left), frame(dir, i) → [sx, sy] }
//   look: { sex, skin, hair, hairStyle, eyes, lips, top, bottom, kind ('dress'|'skirt'|'trousers'), shoes, apron, hat, cloak, beard, sleeves }
(function (root) {
'use strict';
const P = root.Pix, { hex, shade, mix } = P;

// ── Bodies. Letters: s skin  S skin shade  k cheek  e eye  m mouth  t top  T top shade  u top light  c neckline (skin)
//    b bottom (skirt, trousers)  B its shade  v its light  f shoe  F shoe shade  w belt/waistband.  Face rows: eyes at 8–9.
const HEAD_F = [
  '................',
  '................',
  '................',
  '....ssssssss....',
  '...ssssssssss...',
  '...ssssssssss...',
  '...ssssssssss...',
  '...ssssssssss...',
  '...ssessssess...',
  '...ssessssess...',
  '...skssssssks...',
  '...sssssmmsss...',
  '....ssssssss....',
  '.....SssssS.....',
  '......SssS......',
];
const HEAD_FM = HEAD_F.slice(); HEAD_FM[11] = '...ssssmmssss...'; HEAD_FM[12] = '...ssssssssss...'; HEAD_FM[13] = '....SssssssS....'; HEAD_FM[10] = '...ssssssssss...';
const HEAD_S = [
  '................',
  '................',
  '................',
  '.....sssssss....',
  '....sssssssss...',
  '....sssssssss...',
  '....sssssssss...',
  '....sssssssss...',
  '....ssssssess...',
  '....ssssssesss..',
  '....sssssskssss.',
  '....ssssssssms..',
  '.....sssssss....',
  '......SssssS....',
  '......SsssS.....',
];
const BODY = {
  // a dress or a skirt and bodice
  fdown: [
    '....ttcsscTt....',
    '...tttttttttT...',
    '..ttttttttttTT..',
    '..utttttttttTT..',
    '..utttttttttTT..',
    '..stTTttttTTts..',
    '..sbbbbbbbbbbs..',
    '..sbbbbbbbbbbs..',
    '..SbbbbbbbbbBS..',
    '..vbbbbbbbbbBB..',
    '.vvbbbbbbbbbbBB.',
    '.vbbbbbbbbbbbBB.',
    '.BBBBBBBBBBBBBB.',
  ],
  fright: [
    '.....tttttT.....',
    '.....ttttttT....',
    '.....tuuuttT....',
    '.....tuuuttT....',
    '.....tuuuttT....',
    '.....TuuuTT.....',
    '.....bsssbB.....',
    '....bbsssbbB....',
    '....vbbbbbbB....',
    '....vbbbbbbBB...',
    '...vvbbbbbbbB...',
    '...vbbbbbbbbB...',
    '...BBBBBBBBBB...',
  ],
  // shirt and trousers
  mdown: [
    '...tttcssctTt...',
    '..ttttttttttTT..',
    '..ttttttttttTT..',
    '..utttttttttTT..',
    '..utttttttttTT..',
    '..uttttttttTTT..',
    '..swwwwwwwwwws..',
    '..Sbbbbbbbbbbs..',
    '...vbbbbbbbbB...',
    '...vbbB..vbbB...',
    '...vbbB..vbbB...',
    '...vbbB..vbbB...',
    '...vbbB..vbbB...',
  ],
  mright: [
    '.....ttttttT....',
    '....tttttttT....',
    '....ttuuuttT....',
    '....ttuuuttT....',
    '....ttuuuttT....',
    '....ttuuuttT....',
    '....wwsssww.....',
    '....bbsssbbB....',
    '.....vbbbbB.....',
    '.....vbbbbB.....',
    '.....vbbbbB.....',
    '.....vbbbbB.....',
    '.....vbbbbB.....',
  ],
};
// Legs and feet, by frame (0 stand, 1 left foot forward, 2 stand, 3 right foot forward). Rows 28–31.
const LEGS = {
  fdown: [['....ss....ss....', '....SS....SS....', '...fff....fff...', '...FFF....FFF...'],
          ['....ss....ss....', '....SS....SS....', '...fff....FFF...', '...FFF..........'],
          null,
          ['....ss....ss....', '....SS....SS....', '...FFF....fff...', '..........FFF...']],
  fright: [['......sS........', '......sS........', '......ffff......', '......FFFF......'],
           ['.....s...sS.....', '....sS....sS....', '...ffff...fff...', '...FFF.....FFF..'],
           null,
           ['.......sS.......', '......sS.s......', '.....ffffff.....', '.....FFFFFF.....']],
  mdown: [['...vbbB..vbbB...', '...vbbB..vbbB...', '...ffff..ffff...', '...FFFF..FFFF...'],
          ['...vbbB..vbbB...', '...vbbB..ffff...', '...ffff..FFFF...', '...FFFF.........'],
          null,
          ['...vbbB..vbbB...', '...ffff..vbbB...', '...FFFF..ffff...', '.........FFFF...']],
  mright: [['.....vbbbbB.....', '.....vbbbbB.....', '.....ffffff.....', '.....FFFFFF.....'],
           ['....vbB..vbB....', '...vbB....vbB...', '..ffff....fff...', '..FFF......FFF..'],
           null,
           ['.....vbbbbB.....', '......vbbbB.....', '.....ffffff.....', '.....FFFFFF.....']],
};
// Arms swing: on the step frames the hands (the 's' at the body's sides) move a row.
function backOf(rows) { return rows.map(r => r.replace(/[ekm]/g, 's').replace(/c/g, 't')); }

// ── Hair, over the head: h hair  H shade  l light  x skin showing through (left as is). Front, back and side (right) for each style.
// Rows from the top of the sprite; anything longer than the head hangs down the back or over the shoulders.
const HAIR = {
  curls: {
    down: ['.....hhhhhh.....', '...hhllhhhhhh...', '..hhlhhhhhhhhH..', '..hlhhlhhhlhhH..', '..hhhhhhhhhhhH..', '.hhhh.hh.hhhhHH.', '.hhh........hHH.', '.hhh........hHH.', '.hh..........hH.', '.Hh..........hH.', '.Hh..........HH.', '.HH..........HH.', '..H..........H..'],
    up: ['.....hhhhhh.....', '...hhllhhhhhh...', '..hhlhhhhhhhhH..', '..hlhhlhhhlhhH..', '.hhhhhhhhhhhhHH.', '.hhlhhhhhhlhhHH.', '.hhhhhhhhhhhhHH.', '.hhhhlhhhhhlhHH.', '.hhhhhhhhhhhhHH.', '.Hhhhhhhhhhhh HH', '.HHhhhhhhhhhHHH.', '..HHhhhhhhhHHH..', '...HHHHHHHHHH...'],
    right: ['.....hhhhhhh....', '...hhllhhhhhh...', '..hhlhhhhhhhhH..', '..hlhhlhhhhhhH..', '.hhhhhhhhhhhh...', '.hhhhhhhh.......', '.hhhhhhh........', '.hhhhhhh........', '.hhhhhh.........', '.Hhhhhh.........', '.HHhhhH.........', '..HHHH..........'],
  },
  braid: {   // hair drawn back into one long braid, down the back
    down: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhh....hhH...', '...hh......hH...', '...h........H...'],
    up: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '....hhhhhhhH....', '.....HhhhhH.....', '.......lH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '.......rr.......', '.......hH.......'],
    right: ['.....hhhhhhh....', '....hhllhhhhh...', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhh......', '...hhhhhh.......', '...hhhhh........', '...hhhh.........', '...Hhh..........', '...hH...........', '..hlH...........', '...hH...........', '..hlH...........', '...hH...........', '...rr...........', '...hH...........'],
  },
  longbraid: {   // Rapunzel: the braid to below the knee
    down: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhh....hhH...', '...hh......hH...', '...h........H...'],
    up: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '....hhhhhhhH....', '.....HhhhhH.....', '.......lH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '......hlH.......', '.......hH.......', '.......rr.......', '.......hH.......', '.......hH.......'],
    right: ['.....hhhhhhh....', '....hhllhhhhh...', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhh......', '...hhhhhh.......', '...hhhhh........', '...hhhh.........', '...Hhh..........', '...hH...........', '..hlH...........', '...hH...........', '..hlH...........', '...hH...........', '..hlH...........', '...hH...........', '..hlH...........', '...hH...........', '..hlH...........', '...hH...........', '...rr...........', '...hH...........', '...hH...........'],
  },
  chignon: {   // swept up, a knot at the back of the head
    down: ['.....hhhhhh.....', '....hllhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhh....hhhH..', '...hh......hH...', '...H........H...'],
    up: ['.....hhhhhh.....', '....hllhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhllhhhH...', '...hhhlhhhhhH...', '...hhhhhhhhhH...', '....hhhhhhhH....', '.....HhhhhH.....'],
    right: ['....hhhhhhhh....', '...hllhhhhhhh...', '..hlhhhhhhhhH...', '.hhhhhhhhhhhH...', '.hlhhhhhhh......', '.hhhhhhhh.......', '..Hhhhhh........', '...hhhh.........', '...Hhh..........'],
  },
  workbun: {   // tied up for work, a few strands loose
    down: ['.......hh.......', '.....hhllhh.....', '....hhhhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hh.h..h.hH...', '...h.......hH...', '...h........H...', '..........h.....'],
    up: ['......hhhh......', '.....hllhhH.....', '.....hhhhhH.....', '....hhhhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '....HhhhhhhH....', '.....HhhhhH.....'],
    right: ['....hhhh........', '...hllhhH.......', '...hhhhhhhh.....', '...hlhhhhhhhH...', '..hhhhhhhhhhH...', '..hhhhhhhh......', '..hhhhhhh.......', '..Hhhhhh........', '...hhhh.........', '...Hh...........'],
  },
  cropped: {   // short, practical, cut close
    down: ['................', '.....hhhhhh.....', '....hllhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hh.hh.h.hH...', '...h........H...'],
    up: ['................', '.....hhhhhh.....', '....hllhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...HhhhhhhhhH...', '....HHhhhhHH....'],
    right: ['................', '.....hhhhhh.....', '....hllhhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhh....', '...hhhhhh.......', '...hhhhh........', '...Hhhh.........', '....HH..........'],
  },
  long: {   // loose, past the shoulders
    down: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '..hhhhhhhhhhhH..', '..hhh......hhH..', '..hh........hH..', '..hh........hH..', '..hh........hH..', '..hh........HH..', '..hh........HH..', '..Hh........HH..', '..HH........HH..', '..HH........HH..', '..HH........HH..', '...H........H...', '..HH........HH..', '..H..........H..'],
    up: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '..hhhhhhhhhhhH..', '..hhhlhhhhhhhH..', '..hhhhhhhhhhhH..', '..hhhhhhhhhhhH..', '..hhlhhhhhlhhH..', '..hhhhhhhhhhhH..', '..hhhhhhhhhhhH..', '..Hhhhhhhhhhhh..', '..HhhhhhhhhhHH..', '..HHhhhhhhhhHH..', '..HHhhhhhhhhHH..', '..HHHhhhhhhHHH..', '..HHHHHHHHHHHH..', '...HHH....HHH...'],
    right: ['.....hhhhhhh....', '....hhllhhhhh...', '...hlhhhhhhhhH..', '..hhhhhhhhhhhH..', '..hhhhhhhh......', '..hhhhhhh.......', '..hhhhhhh.......', '..hhhhhhh.......', '..hhhhhhh.......', '..Hhhhhhh.......', '..Hhhhhh........', '..HHhhhh........', '..HHhhhH........', '..HHHhhH........', '..HHHHH.........', '...HHH..........'],
  },
  ponytail: {
    down: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhh....hhH...', '...hh......hH...', '...h........H...'],
    up: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhrrhhhH...', '...hhhhhhhhhH...', '....hhhhhhhH....', '.....HhhhhH.....', '.......hhH......', '.......hlH......', '.......hhH......', '.......hlH......', '.......hH.......', '........H.......'],
    right: ['.....hhhhhhh....', '....hhllhhhhh...', '...hlhhhhhhhH...', '..hhhhhhhhhhH...', '.rhhhhhhh.......', 'hhhhhhhh........', 'hlhhhhh.........', 'hhhHhh..........', 'hlH.............', '.hH.............', '.hH.............', '..H.............'],
  },
  // the men
  short: {
    down: ['................', '.....hhhhhh.....', '....hhllhhhh....', '...hhlhhhhhhH...', '...hhhhhhhhhH...', '...hhhh.hhhhH...', '...h........H...'],
    up: ['................', '.....hhhhhh.....', '....hhllhhhh....', '...hhlhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhhhhhH...', '...HhhhhhhhhH...', '....HHHHHHHH....'],
    right: ['................', '.....hhhhhhh....', '....hhllhhhhh...', '...hhlhhhhhhH...', '...hhhhhhhhhH...', '...hhhhhh.......', '...hhhhh........', '...Hhhh.........', '....HH..........'],
  },
  tousled: {
    down: ['......h..h......', '....hhhhhhhh....', '...hhllhhhhhh...', '..hhlhhhhhhhhH..', '...hhhhhhhhhhH..', '...hh.hhh.hhhH..', '...h.h.....hH...', '...h........H...'],
    up: ['......h..h......', '....hhhhhhhh....', '...hhllhhhhhh...', '..hhlhhhhhhhhH..', '..hhhhhhhhhhhH..', '...hhhhhhhhhhH..', '...hhhhhhhhhH...', '...hHhhhhhhhH...', '...HhhHhhHhhH...', '....H..H..H.....'],
    right: ['......h..h......', '....hhhhhhhh....', '...hhllhhhhhh...', '..hhlhhhhhhhhh..', '..hhhhhhhhhhhH..', '..hhhhhhh.h.....', '..hhhhhh........', '..Hhhhh.........', '..HhH...........', '...H............'],
  },
  curly: {   // short curls (Puck, Nico)
    down: ['.....h.hh.h.....', '....hhhhhhhh....', '...hlhlhhlhhH...', '..hhhhhhhhhhhH..', '..hhh.h.h.hhhH..', '..hh........hH..', '...h........H...'],
    up: ['.....h.hh.h.....', '....hhhhhhhh....', '...hlhlhhlhhH...', '..hhhhhhhhhhhH..', '..hhlhhlhhlhhH..', '..hhhhhhhhhhhH..', '..hhhlhhhlhhhH..', '..HhhhhhhhhhHH..', '...HHhHhHhHH....'],
    right: ['.....h.hh.h.....', '....hhhhhhhh....', '...hlhlhhlhhH...', '..hhhhhhhhhhhH..', '..hhlhhhhhhhH...', '..hhhhhh........', '..hhhhh.........', '..Hhlhh.........', '...HHH..........'],
  },
  bob: {
    down: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '..hhhhhhhhhhhH..', '..hhhh....hhhH..', '..hh........hH..', '..hh........hH..', '..hh........hH..', '..Hh........HH..', '..HH........HH..'],
    up: ['.....hhhhhh.....', '....hhllhhhh....', '...hlhhhhhhhH...', '..hhhhhhhhhhhH..', '..hhhlhhhhhhhH..', '..hhhhhhhhhhhH..', '..hhhhhhhhhhhH..', '..hhhhhhhhhhhH..', '..HhhhhhhhhhHH..', '..HHHHHHHHHHHH..'],
    right: ['.....hhhhhhh....', '....hhllhhhhh...', '...hlhhhhhhhhH..', '..hhhhhhhhhhhH..', '..hhhhhhhh......', '..hhhhhhh.......', '..hhhhhhh.......', '..hhhhhhh.......', '..Hhhhhhh.......', '..HHHHHH........'],
  },
};
// Hats, over the hair. q hat  Q its shade  y band.
const HATS = {
  mob: { down: ['....qqqqqqqq....', '...qqqqqqqqqQ...', '..qqqqqqqqqqqQ..', '..qyyyyyyyyyyQ..'], up: ['....qqqqqqqq....', '...qqqqqqqqqQ...', '..qqqqqqqqqqqQ..', '..qqqqqqqqqqqQ..', '..qyyyyyyyyyyQ..'], right: ['....qqqqqqqq....', '...qqqqqqqqqQ...', '..qqqqqqqqqqqQ..', '..qyyyyyyyyyQ...'] },
  flatcap: { down: ['................', '.....qqqqqq.....', '....qqqqqqqqQ...', '...yyyyyyyyyyQ..'], up: ['................', '.....qqqqqq.....', '....qqqqqqqqQ...', '...qqqqqqqqqqQ..'], right: ['................', '.....qqqqqq.....', '....qqqqqqqQ....', '....qqqqqqqyyyy.'] },
  tricorn: { down: ['................', '......qqqq......', '..qqqqqqqqqqqq..', '.qQyyyyyyyyyyQq.', '..Q..........Q..'], up: ['................', '......qqqq......', '..qqqqqqqqqqqq..', '.qqqqqqqqqqqqqq.', '..Q..........Q..'], right: ['................', '......qqqq......', '...qqqqqqqqqq...', '.qqyyyyyyyyyqq..', '..Q.........Q...'] },
  hood: { down: ['.....qqqqqq.....', '...qqqqqqqqqQ...', '..qqqqqqqqqqqQ..', '..qqq......qqQ..', '..qq........qQ..', '..qq........qQ..', '..qq........qQ..', '..qq........QQ..', '..QQ........QQ..'], up: ['.....qqqqqq.....', '...qqqqqqqqqQ...', '..qqqqqqqqqqqQ..', '..qqqqqqqqqqqQ..', '..qqqqqqqqqqqQ..', '..qqqqqqqqqqqQ..', '..qqqqqqqqqqqQ..', '..qqqqqqqqqqqQ..', '..QqqqqqqqqqQQ..'], right: ['.....qqqqqqq....', '...qqqqqqqqqq...', '..qqqqqqqqqqqQ..', '..qqqqqqqq......', '..qqqqqqq.......', '..qqqqqqq.......', '..qqqqqqq.......', '..Qqqqqqq.......', '..QQqqqqQ.......'] },
};
// A cloak over the shoulders (Rose's red one): rows 15–26 of the body, k cloak, K shade.
const CLOAK = {
  down: ['...kkkcssckkk...', '..kkkkttttkkkK..', '..kkkttttttkkK..', '..kkkttttttkKK..', '..kkkttttttkKK..', '..kkkTttttTkKK..', '..kkkbbbbbbkKK..', '..kkkbbbbbbkKK..', '..KkkbbbbbbkKK..', '..KKkbbbbbbKKK..', '..KKKbbbbbbKKK..'],
  up: ['...kkkkkkkkkk...', '..kkkkkkkkkkkK..', '..kkkkkkkkkkkK..', '..kkkkkkkkkkkK..', '..kkkkkkkkkkKK..', '..kkkkkkkkkkKK..', '..kkkkkkkkkkKK..', '..KkkkkkkkkkKK..', '..KkkkkkkkkkKK..', '..KKkkkkkkkKKK..', '..KKKKKKKKKKKK..'],
  right: ['....kkkkkkT.....', '...kkkkkkkkT....', '...kkkkuuttT....', '...kkkkuuttT....', '..kkkkkuuttT....', '..kkkkkuuTT.....', '..kkkkkbbbB.....', '..kkkkkbbbbB....', '..Kkkkkbbbbb....', '..KKkkKbbbbB....', '..KKKKKbbbbbB...'],
};

const ROWS = { down: 0, up: 1, right: 2, left: 3 };
function palette(look) {
  const skin = hex(look.skin || '#f0d0b4'), hair = hex(look.hair || '#6a4a2a'), top = hex(look.top || '#e6dcc8'), bot = hex(look.bottom || '#5a4a3a'), shoes = hex(look.shoes || '#3a2a1e');
  const key = {
    s: skin, S: shade(skin, -0.22), k: mix(skin, [222, 120, 110, 255], 0.35), e: shade(hex(look.eyes || '#4a3a2a'), -0.45), m: mix(hex(look.lips || '#b86a6a'), skin, 0.25), c: skin,
    t: top, T: shade(top, -0.28), u: shade(top, 0.18), b: bot, B: shade(bot, -0.28), v: shade(bot, 0.16), f: shoes, F: shade(shoes, -0.3), w: hex(look.belt || shade(bot, -0.45)),
    h: hair, H: shade(hair, -0.32), l: shade(hair, 0.32), r: hex(look.ribbon || '#a8282a'),
    q: hex(look.hatColour || '#f4f0e6'), Q: shade(hex(look.hatColour || '#f4f0e6'), -0.25), y: hex(look.hatBand || shade(hex(look.hatColour || '#f4f0e6'), -0.4)),
    K: shade(hex(look.cloak || '#a01828'), -0.3), x: null,
  };
  return key;
}

// One frame: dir ('down', 'up', 'right'), i (0..3).
function frame(look, dir, i) {
  const p = P.make(16, 32), key = palette(look), male = look.sex === 'm' && look.kind !== 'dress' && look.kind !== 'skirt';
  const kind = male ? 'm' : 'f', bodyKey = kind + (dir === 'right' ? 'right' : 'down');
  const bob = (i === 1 || i === 3) ? -1 : 0;      // (the body rises a pixel on each step)
  const head = dir === 'right' ? HEAD_S : dir === 'up' ? backOf(look.sex === 'm' ? HEAD_FM : HEAD_F) : (look.sex === 'm' ? HEAD_FM : HEAD_F);
  let body = BODY[bodyKey].slice(); if (dir === 'up') body = backOf(body);
  const legs = LEGS[bodyKey][i] || LEGS[bodyKey][0];
  // legs first (they don't bob), then the body and head
  P.stamp(p, 0, 28, legs, key);
  // arms swing: in the step frames, nudge the hands
  P.stamp(p, 0, 15 + bob, body, key);
  // a long skirt over the legs' tops (dress): already in BODY rows; an apron
  if (look.apron) apron(p, look, dir, bob);
  if (look.cloak) { const ck = Object.assign({}, key, { k: hex(look.cloak) }); P.stamp(p, 0, 15 + bob, CLOAK[dir === 'right' ? 'right' : dir], ck); }
  P.stamp(p, 0, 0 + bob, head, key);
  // the face's eyes blink on frame 2 of standing? (no: the walk has its own frames; blinking is done by the renderer swapping frame 2)
  const style = HAIR[look.hairStyle] ? look.hairStyle : (look.sex === 'm' ? 'short' : 'long');
  const hd = dir === 'right' ? 'right' : dir;
  const hairRows = HAIR[style][hd];
  if (dir === 'down' || dir === 'right') {
    // long hair hangs behind the body: draw what's below the head (rows past 12) only where the body isn't (behind), then the rest over
    behind(p, hairRows, key, bob, 13);
  } else P.stamp(p, 0, bob + 2, hairRows, key);
  if (dir === 'up' || look.hairStyle === 'none') { /* already */ }
  if (look.beard) beard(p, look, dir, bob, key);
  if (look.hat && HATS[look.hat]) P.stamp(p, 0, bob + (look.hat === 'hood' ? 2 : 1), HATS[look.hat][hd], Object.assign({}, key, look.hat === 'hood' ? { q: hex(look.cloak || '#a01828'), Q: shade(hex(look.cloak || '#a01828'), -0.3) } : {}));
  if (look.flour) for (const [x, y] of [[6, 22], [9, 24], [7, 26]]) p.over(x, y + bob, [240, 236, 226, 255]);
  p.outline(0.58);
  return p;
}
// Draw rows from row `from` on only where nothing's painted (so hair falls behind the shoulders), the rest normally.
function behind(p, rows, key, bob, from) {
  rows.forEach((row, j) => {
    const y = bob + 2 + j;
    for (let i = 0; i < row.length; i++) { const c = key[row[i]]; if (c == null) continue; if (y >= from && p.alpha(i, y)) continue; p.set(i, y, c); }
  });
}
function apron(p, look, dir, bob) {
  const c = hex(look.apron), d = shade(c, -0.22);
  if (dir === 'up') { for (let x = 4; x < 12; x++) p.over(x, 21 + bob, d); return; }      // (the ties at the back)
  const x0 = dir === 'right' ? 9 : 5, x1 = dir === 'right' ? 11 : 10;
  for (let y = 19; y <= 27; y++) for (let x = x0; x <= x1; x++) if (p.alpha(x, y + bob)) p.set(x, y + bob, (x === x1 || y === 27) ? d : c);
  if (dir !== 'right') for (let y = 15; y < 19; y++) { p.over(6, y + bob, c); p.over(9, y + bob, c); }
}
function beard(p, look, dir, bob, key) {
  const c = look.beard === 'stubble' ? mix(key.s, key.h, 0.45) : key.h;
  const pts = dir === 'right' ? [[9, 11], [10, 12], [11, 12], [8, 12], [9, 13], [10, 13]] : dir === 'down' ? [[4, 11], [5, 12], [6, 12], [7, 13], [8, 13], [9, 12], [10, 12], [11, 11], [6, 13], [9, 13]] : [];
  for (const [x, y] of pts) p.set(x, y + bob, c);
}

const cache = new Map();
function sheet(look) {
  const key = JSON.stringify(look); if (cache.has(key)) return cache.get(key);
  const p = P.make(64, 128);
  for (const dir of ['down', 'up', 'right']) for (let i = 0; i < 4; i++) p.draw(frame(look, dir, i), i * 16, ROWS[dir] * 32);
  for (let i = 0; i < 4; i++) p.draw(frame(look, 'right', i).flipped(), i * 16, ROWS.left * 32);
  const s = { img: p.canvas(), frame: (dir, i) => [(i % 4) * 16, ROWS[dir] * 32] };
  cache.set(key, s); return s;
}

root.Sprites = { sheet, frame, HAIR, HATS };
})(typeof window !== 'undefined' ? window : globalThis);
