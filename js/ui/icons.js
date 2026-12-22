// Heedwell: ported unchanged from subbi (github.com/asonichero/subbi, js/ui/icons.js).
// Subbi: small pixel icons, drawn by hand as rows of letters (js/ui/pix.js art): the needs, the care, the consequences, and the emotes
// that float over the sub in the room. In the browser, Icons.url(name, scale) gives a data URL for CSS and <img>.
//
//   Icons.ART · Icons.get(name) → { w, h, data } · Icons.url(name, k) · Icons.canvas(name)
(function (root) {
'use strict';
const Pix = root.Pix || require('./pix.js');
const K = { k: '#3a2228', w: '#fbf6ec', r: '#d84a4a', R: '#9a2a36', p: '#f08aa0', y: '#f0c850', Y: '#c8902a', b: '#5a8ad8', B: '#3a5aa0', c: '#9ad0f0',
  g: '#6ab05a', G: '#3a7a3a', o: '#e8904a', n: '#a8744a', N: '#6a4a30', s: '#c8c0b8', S: '#8a8480', l: '#e8dcc8', v: '#9a6ac8', t: '#f2d0b0', T: '#c89470' };
const ART = {
  // needs
  fed: ['..k.k.k..', '..k.k.k..', '..kkkkk..', '...kkk...', 'kkkkkkkkk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..'],
  rest: ['...kkk...', '..kyyk...', '.kyyk....', '.kyyk..k.', '.kyyk.kyk', '.kyyyk.k.', '..kyyyyk.', '...kkkk..'],
  clean: ['....k....', '...kck...', '..kcwck..', '.kcwccck.', '.kcccccbk', '.kcccccbk', '..kcccbk.', '...kkkk..'],
  attention: ['.kk...kk.', 'kppk.kppk', 'kpwpkpppk', 'kpppppppk', '.kpppppk.', '..kpppk..', '...kpk...', '....k....'],
  structure: ['.kkkkkkk.', '.kwwwwwk.', '.kwkkwwk.', '.kwwwwwk.', '.kwkkkwk.', '.kwwwwwk.', '.kwkkwwk.', '.kkkkkkk.'],
  fun: ['....k....', '...kyk...', 'kkkkykkkk', 'kyyyyyyyk', '.kyyyyyk.', '..kyyyk..', '.kyykyyk.', '.kk...kk.'],
  // care
  water: ['.k.....k.', '.kwcccck.', '.kwcccck.', '.kwcccck.', '..kccck..', '..kccck..', '..kccck..', '..kkkkk..'],
  meal: ['..k.k.k..', '..k.k.k..', '..kkkkk..', '...kkk...', 'kkkkkkkkk', 'kwwoowwwk', '.kwwwwwk.', '..kkkkk..'],
  snack: ['....kk...', '...kG....', '.kkkkkk..', 'krrrrrrk.', 'krwrrrrk.', 'krrrrrrk.', '.krrrrk..', '..kkkk...'],
  treat: ['...kkk...', '..kpwpk..', '.kpppppk.', 'kkkkkkkkk', 'knNnNnNnk', '.knNnNnk.', '.knNnNnk.', '..kkkkk..'],
  bath: ['.kk......', 'k..k.....', '...k..c..', 'kkkkkkkkk', 'kwwwwwwwk', 'kwwwwwwwk', '.kwwwwwk.', '.k.kkk.k.'],
  talk: ['.kkkkkkk.', 'kwwwwwwwk', 'kwkwkwkwk', 'kwwwwwwwk', '.kwkkkkk.', '.kk......', '.k.......', '.........'],
  praise: ['....k....', '...kyk...', '..kyyyk..', 'kkyyyyykk', '.kyywyyk.', '..kyyyk..', '.kyykyyk.', '.kk...kk.'],
  salve: ['.kkkkkkk.', '.kbbbbbk.', 'kkkkkkkkk', 'kwwwwwwwk', 'kwpppppwk', 'kwpwwwpwk', 'kwwwwwwwk', '.kkkkkkk.'],
  cuddle: ['.kk...kk.', 'krrk.krrk', 'krwrkrrrk', 'krrrrrrrk', '.krrrrrk.', '..krrrk..', '...krk...', '....k....'],
  play: ['kkkkk....', 'kwwwk....', 'kwrwkkkkk', 'kwwwkwwwk', 'kwrwkwkwk', 'kkkkkwwwk', '....kwkwk', '....kkkkk'],
  tidy: ['......kk.', '.....kNk.', '....kNk..', '...kNk...', '..kyk....', '.kyyyk...', 'kyYyYk...', 'kkkkk....'],
  // consequences
  warning: ['....k....', '...kyk...', '...kyk...', '..kykyk..', '..kykyk..', '.kyyyyyk.', '.kyykyyk.', 'kkkkkkkkk'],
  lines: ['kkkkkk...', 'kwwwwk.k.', 'kwkkwkkyk', 'kwwwwkyk.', 'kwkkkyk..', 'kwwwyk...', 'kwwkkk...', 'kkkkkk...'],
  corner: ['k........', 'kk.......', 'kNk......', 'kNNk.....', 'kNNNk....', 'kNNNNk...', 'kNNNNNk..', 'kkkkkkkk.'],
  earlyBed: ['......kk.', '.....kyk.', '......kk.', 'k........', 'kkkkkkkkk', 'kwwbbbbbk', 'kkkkkkkkk', 'k.......k'],
  privileges: ['..kkkkk..', '..kbbbk.r', '..kbbbkr.', '..kbbrkk.', '..kbrbk..', '..krbbk..', '.rkkkkk..', 'r........'],
  spanking: ['..k.k.k..', '.ktktktk.', '.ktktktk.', '.ktttttkk', '.ktttttktk', '.kttttttk.', '..kttttk..', '...kkkk...'],
  hairbrush: ['...kkk...', '..knnnk..', '..knnnk..', '..knnnk..', '...knk...', '...knk...', '...knk...', '....k....'],
  // (the implements, to pick from: the wooden spoon, the paddle, the belt; the hand is the spanking's own)
  spoon: ['.....kkk.', '....kTTnk', '....kTnnk', '....knnNk', '...knkkk.', '..knk....', '.knk.....', '.kk......'],
  paddle: ['..kkkkk..', '.knnnnnk.', '.knNnNnk.', '.knnnnnk.', '.knnnnnk.', '..kknkk..', '...knk...', '...kkk...'],
  belt: ['.kkk.....', 'kyYyk....', 'kykyNk...', '.kkNNNk..', '..kNNNNk.', '...kNNNNk', '....kNNNk', '.....kkk.'],
  // play: the computer, a drawing and its pencil, a hand of cards, a jigsaw piece, a board game (a film is the telly)
  pc: ['kkkkkkkkk', 'kbbbbbbbk', 'kbcbbbbbk', 'kbbbbbbbk', 'kbbbbbbbk', 'kkkkkkkkk', '...kkk...', '.kkkkkkk.'],
  pencil: ['kkkkkk.k.', 'kwwwwkkok', 'kwywwkkok', 'kyyywkkok', 'kwywwkkok', 'kwwgwkkTk', 'kgggwk.k.', 'kkkkkk...'],
  cards: ['kkkkk....', 'kRRRk....', 'kRkkkkkkk', 'kRkwwwwwk', 'kRkwrwrwk', 'kkkwrrrwk', '..kwwrwwk', '..kkkkkkk'],
  jigsaw: ['..kk.....', '.kggk....', 'kkggkkk..', 'kgggggkk.', '.kggggggk', 'kGggggkk.', 'kGGgggk..', 'kkkkkkk..'],
  board: ['kkkkkkkkk', 'kwNwNwNwk', 'kNwNrNwNk', 'kwNwNwNwk', 'kNwNwNwNk', 'kwNwNbNwk', 'kNwNwNwNk', 'kkkkkkkkk'],
  // what's to deal with
  rule: ['.kkkkkk..', 'kwwwwwwk.', '.kwkkwwk.', '.kwwwwwk.', '.kwkkkwk.', '.kwwwwwk.', 'kwwwwwwk.', '.kkkkkk..'],
  search: ['..kkk....', '.kcwck...', 'kcwcck...', 'kccccck..', '.kccck...', '..kkkkk..', '.....kk..', '......kk.'],
  // (a pager, its screen lit; an old telly, its aerial up)
  pager: ['.........', 'kkkkkkkk.', 'kSSSSSSkk', 'kSgggggSk', 'kSgGgGgSk', 'kSSSSSSSk', 'kSkSSkSSk', 'kkkkkkkkk'],
  book: ['.........', 'kkk...kkk', 'kwwkkkwwk', 'kwswkwswk', 'kwwwkwwwk', 'kwswkwswk', 'kbbbkbbbk', '.kkk.kkk.'],
  telly: ['..k...k..', '...k.k...', 'kkkkkkkkk', 'kcccccSSk', 'kcwcccSSk', 'kcccccSrk', 'kkkkkkkkk', '.k.....k.'],
  away: ['....kkk..', '...kwwwk.', '..kwkwkwk', '..kwkkkwk', '..kwwwwwk', '...kwwwk.', '....kkk..', '.........'],
  menu: ['.........', 'kkkkkkkkk', '.........', 'kkkkkkkkk', '.........', 'kkkkkkkkk', '.........', '.........'],
  // sound on and off: a speaker, with its waves or crossed out
  sound: ['...k.....', '..kk..k..', 'kkwk...k.', 'kwwk.k.k.', 'kwwk.k.k.', 'kkwk...k.', '..kk..k..', '...k.....'],
  mute: ['...k.....', '..kk.....', 'kkwk.k..k', 'kwwk..kk.', 'kwwk..kk.', 'kkwk.k..k', '..kk.....', '...k.....'],
  // the sandbox's clock: paused, playing, five, ten and twenty times as fast (what it's doing now; the two-digit ones are wider)
  tPause: ['.........', '.kkk.kkk.', '.kwk.kwk.', '.kwk.kwk.', '.kwk.kwk.', '.kwk.kwk.', '.kkk.kkk.', '.........'],
  tPlay: ['.kk......', '.kgkk....', '.kgggkk..', '.kgggggk.', '.kgggggk.', '.kgggkk..', '.kgkk....', '.kk......'],
  t5x: ['.........', '.kkkk....', '.k.......', '.kkkk.k.k', '....k..k.', '.kkkk.k.k', '.........', '.........'],
  t10x: ['...........', '.kk.kkk....', '..k.k.k....', '..k.k.k.k.k', '..k.k.k..k.', '..k.kkk.k.k', '...........', '...........'],
  t20x: ['...........', 'kkk.kkk....', '..k.k.k....', 'kkk.k.k.k.k', 'k...k.k..k.', 'kkk.kkk.k.k', '...........', '...........'],
  them: ['...kkk...', '..knnnk..', '..kttnk..', '..kttk...', '...kk....', '.kkbbkk..', 'kbbbbbbk.', 'kbbbbbbk.'],
  // emotes
  e_heart: ['.kk.kk.', 'kppkppk', 'kpwpppk', 'kpppppk', '.kpppk.', '..kpk..', '...k...'],
  e_anger: ['.k...k.', 'krk.krk', '.krkrk.', '..k.k..', '.krkrk.', 'krk.krk', '.k...k.'],
  e_dots: ['.......', '.......', '.......', 'kk.kk.k', 'kk.kk.k', '.......', '.......'],
  e_exclaim: ['..kk...', '..kyk..', '..kyk..', '..kyk..', '..kk...', '..kk...', '..kk...'],
  e_question: ['.kkk...', 'k...k..', '....k..', '...k...', '..k....', '.......', '..k....'],
  e_zzz: ['...kkkk', '.....k.', 'kkk.k..', '..k.kkk', '.k.....', 'kkk....', '.......'],
  e_note: ['...kkk.', '...k.k.', '...k.k.', '...k.k.', '.kkk.k.', 'kkkkkk.', '.kk....'],
  e_sweat: ['...k...', '..kck..', '.kcwck.', '.kccck.', '..kkk..', '.......', '.......'],
  e_tear: ['...k...', '..kck..', '.kcwck.', '.kccck.', '..kkk..', '...k...', '..kck..'],
  e_sparkle: ['...k...', '...y...', 'k.yyy.k', '.yyyyy.', 'k.yyy.k', '...y...', '...k...'],
  e_cloud: ['..kkk..', '.kSSSk.', 'kSSSSSk', 'kSSSSSk', '.kkkkk.', '..b.b..', '.b.b...'],
  e_ouch: ['k.....k', '.k...k.', '..k.k..', '.......', '..k.k..', '.k...k.', 'k.....k'],
  e_munch: ['.kkkkk.', 'kooooook', 'koNoNok', 'koooook', '.kkkkk.', '.......', '.......'],
  e_sick: ['....kk.', '...kwwk', '..kwwk.', '.krrk..', 'krrrk..', 'krrk...', '.kk....'],
};
const store = {};
function get(name) { if (!store[name]) { const a = ART[name]; if (!a) return null; store[name] = Pix.art(a, K); } return store[name]; }
function canvas(name, k) {
  const A = get(name); if (!A) return null; const s = k || 1, c = Pix.canvas(A.w * s, A.h * s), g = c.getContext('2d');
  const src = Pix.toCanvas(A.data, A.w, A.h); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0, A.w * s, A.h * s); return c;
}
const urls = {};
function url(name, k) { const key = name + '@' + (k || 1); if (!urls[key]) { const c = canvas(name, k); urls[key] = c && c.toDataURL ? c.toDataURL() : ''; } return urls[key]; }

const api = { ART, PAL: K, get, canvas, url };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Icons = api;
})(typeof window !== 'undefined' ? window : globalThis);
