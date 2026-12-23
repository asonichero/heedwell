// Heedwell — the rooms behind every door, each house on one floor, as Stardew's are (the inn's rooms behind the taproom, the manor's
// study, hall, hearing room, kitchen and bedrooms all on the ground floor).
//
// Map letters:  # solid wall (seen from above)   W the back wall of a room (two rows: drawn as plaster over a wainscot)
//               b boards  B dark boards  t flagstones  k straw  h hearthstone  E the way out (to the door in the village)
// Furniture: [kind, variant, tx, ty] (ty: the row its foot stands on; the foot blocks), wall things: [kind, variant, tx, wallRow].
// Stations: where people stand to do things (named; work, beds).
//
//   Interiors.build() → { id: { id, name, W, H, grid, wall ('plaster'|'stone'|'paper'), furniture, decor, stations, exit: [tx, ty] } }
(function (root) {
'use strict';

const D = {
  manor: { name: 'The manor', wall: 'paper', map: [
    '################################',
    '#WWWWWWWWWW#WWWWWWWW#WWWWWWWWWW#',
    '#WWWWWWWWWW#WWWWWWWW#WWWWWWWWWW#',
    '#bbbbbbbbbb#BBBBBBBB#bbbbbbbbbb#',
    '#bbbbbbbbbb#BBBBBBBB#bbbbbbbbbb#',
    '#bbbbbbbbbbBBBBBBBBBBbbbbbbbbbb#',
    '#bbbbbbbbbb#BBBBBBBB#bbbbbbbbbb#',
    '#bbbbbbbbbb#BBBBBBBB#bbbbbbbbbb#',
    '############BBBBBBBB########b###',
    '#WWWWWWWWWW#BBBBBBBB#WWWWW#WWbW#',
    '#WWWWWWWWWW#BBBBBBBB#WWWWW#WWbW#',
    '#tttttttttt#BBBBBBBB#bbbbb#bbbb#',
    '#tttttttttt#BBBBBBBB#bbbbb#bbbb#',
    '#ttttttttttBBBBBBBBBBbbbbb#bbbb#',
    '#tttttttttt#BBBBBBBB#bbbbb#bbbb#',
    '#tttttttttt#BBBBBBBB#bbbbb#bbbb#',
    '#tttttttttt#BBBBBBBB#bbbbb#bbbb#',
    '###############EE###############'],
    rooms: { study: [1, 3, 10, 7], hall: [12, 3, 19, 16], hearing: [21, 3, 30, 7], kitchen: [1, 11, 10, 16], bedroom: [21, 11, 25, 16], spare: [27, 11, 30, 16] },
    furniture: [['desk', 0, 4, 4], ['chair', 0, 5, 5], ['bookcase', 0, 1, 3], ['bookcase', 0, 8, 3], ['chest', 0, 9, 7], ['rug', 1, 3, 7], ['plant', 0, 1, 7],
      ['rug', 0, 14, 9], ['plant', 0, 12, 3], ['plant', 0, 19, 3], ['smalltable', 0, 18, 12], ['chair', 0, 12, 13],
      ['settle', 0, 23, 4], ['fireplace', 0, 27, 3], ['chair', 0, 22, 6], ['rug', 2, 23, 7], ['smalltable', 0, 29, 7],
      ['fireplace', 0, 2, 12], ['table', 1, 5, 14], ['stool', 0, 5, 15], ['stool', 0, 7, 15], ['shelf', 1, 7, 11], ['barrel', 0, 10, 12], ['bed', 0, 1, 15], ['bed', 3, 3, 15],
      ['bed', 1, 21, 13], ['wardrobe', 0, 24, 12], ['chest', 0, 24, 15], ['rug', 1, 22, 16],
      ['bed', 2, 27, 13], ['smalltable', 0, 29, 12], ['chair', 0, 29, 15]],
    decor: [['window', 0, 3, 1], ['window', 0, 6, 1], ['painting', 0, 15, 1], ['sconce', 0, 13, 1], ['sconce', 0, 18, 1], ['window', 0, 22, 1], ['window', 0, 29, 1], ['window', 0, 7, 9], ['painting', 1, 22, 9], ['window', 0, 28, 9]],
    stations: { desk: [5, 5], study: [6, 6], settle: [24, 5], hearing: [25, 6], hall: [15, 12], kitchen: [6, 13], cookpot: [4, 13], scullery: [3, 13], bed: [22, 14], 'bed-housekeeper': [2, 14], 'bed-cook': [4, 14], 'bed-bookkeeper': [28, 14], spare: [29, 13], hallDoor: [15, 15] } },
  inn: { name: 'The Wheatsheaf', wall: 'plaster', map: [
    '######################',
    '#WWWWWW#WWWWW#WWWWWWW#',
    '#WWWWWW#WWWWW#WWWWWWW#',
    '#bbbbbb#bbbbb#bbbbbbb#',
    '#bbbbbb#bbbbb#bbbbbbb#',
    '###b######b#######b###',
    '#WWbWWWWWWbWWWWWWWbWW#',
    '#WWbWWWWWWbWWWWWWWbWW#',
    '#BBBBBBBBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBBBBBBBB#',
    '#BBBBBBBBBBBBBBBBBBBB#',
    '##########EE##########'],
    furniture: [['bed', 0, 1, 4], ['bed', 4, 5, 4], ['bed', 1, 8, 4], ['chest', 0, 11, 4], ['bed', 2, 14, 4], ['bed', 3, 19, 4], ['smalltable', 0, 16, 4],
      ['counter', 0, 1, 10], ['keg', 0, 1, 8], ['shelf', 1, 5, 8], ['fireplace', 0, 12, 8], ['table', 1, 8, 11], ['table', 0, 15, 11], ['table', 1, 15, 13],
      ['stool', 0, 8, 12], ['stool', 0, 10, 12], ['stool', 0, 15, 12], ['stool', 0, 17, 12], ['chair', 0, 7, 11], ['barrel', 0, 20, 9], ['barrel', 0, 19, 9], ['plant', 0, 20, 13]],
    decor: [['window', 0, 2, 1], ['window', 0, 10, 1], ['window', 0, 16, 1], ['window', 0, 6, 6], ['window', 0, 15, 6], ['sconce', 0, 9, 6], ['sconce', 0, 17, 6], ['painting', 0, 13, 6]],
    stations: { counter: [3, 11], cellar: [2, 9], tables: [12, 12], fire: [13, 10], 'bed-innkeeper': [2, 3], 'bed-server': [6, 3], guest: [9, 3], guest2: [17, 3], drinker: [9, 12], drinker2: [16, 12] } },
  bakery: { name: 'The bakery', wall: 'plaster', map: [
    '############',
    '#WWWWWWW#WW#',
    '#WWWWWWW#WW#',
    '#ttttttt#bb#',
    '#ttttttttbb#',
    '#ttttttt#bb#',
    '#tttttttttt#',
    '#tttttttttt#',
    '#####EE#####'],
    furniture: [['oven', 0, 1, 4], ['shelf', 1, 4, 3], ['counter', 3, 2, 6], ['sacks', 0, 6, 5], ['table', 0, 7, 7], ['bed', 4, 9, 4], ['chest', 0, 10, 5]],
    decor: [['window', 0, 6, 1]], stations: { oven: [2, 5], counter: [3, 7], kneading: [7, 6], 'bed-baker': [9, 3] } },
  forge: { name: 'The forge', wall: 'stone', map: [
    '############',
    '#WWWWWWWWWW#',
    '#WWWWWWWWWW#',
    '#tttttttttt#',
    '#tttttttttt#',
    '#tttttttttt#',
    '#tttttttttt#',
    '#tttttttttt#',
    '#####EE#####'],
    furniture: [['forgehearth', 0, 1, 3], ['anvil', 0, 4, 5], ['workbench', 0, 7, 3], ['barrel', 0, 10, 4], ['chest', 0, 10, 7]],
    decor: [['window', 0, 7, 1]], stations: { anvil: [5, 6], hearth: [3, 5], bellows: [1, 5], bench: [8, 4] } },
  mill: { name: 'The mill', wall: 'stone', map: [
    '##############',
    '#WWWWWWWWW#WW#',
    '#WWWWWWWWW#WW#',
    '#ttttttttt#bb#',
    '#tttttttttbbb#',
    '#ttttttttt#bb#',
    '#tttttttttttt#',
    '#tttttttttttt#',
    '#tttttttttttt#',
    '######EE######'],
    furniture: [['millstone', 0, 3, 5], ['sacks', 0, 1, 4], ['sacks', 0, 7, 4], ['sacks', 0, 8, 8], ['bed', 1, 11, 4], ['chest', 0, 12, 5], ['barrel', 0, 1, 8]],
    decor: [['window', 0, 7, 1]], stations: { stone: [5, 6], sacks: [7, 6], 'bed-miller': [11, 3], apprentice: [3, 7] } },
  workshop: { name: 'The workshop', wall: 'plaster', map: ['##########', '#WWWWWWWW#', '#WWWWWWWW#', '#bbbbbbbb#', '#bbbbbbbb#', '#bbbbbbbb#', '#bbbbbbbb#', '####EE####'],
    furniture: [['workbench', 0, 1, 3], ['shelf', 0, 5, 3], ['chest', 0, 8, 5], ['crate', 0, 1, 6]].map(f => f[0] === 'crate' ? ['chest', 0, 1, 6] : f),
    decor: [['window', 0, 7, 1]], stations: { bench: [2, 4], shelf: [6, 4] } },
  chandlery: { name: 'The chandlery', wall: 'plaster', map: ['##########', '#WWWWWWWW#', '#WWWWWWWW#', '#bbbbbbbb#', '#bbbbbbbb#', '#bbbbbbbb#', '#bbbbbbbb#', '####EE####'],
    furniture: [['candlerack', 0, 1, 3], ['counter', 3, 4, 5], ['shelf', 0, 6, 3], ['barrel', 0, 8, 6]],
    decor: [['window', 0, 4, 1], ['sconce', 0, 8, 1]], stations: { rack: [2, 4], counter: [5, 6] } },
  washhouse: { name: 'The washhouse', wall: 'plaster', map: ['############', '#WWWWWW#WWW#', '#WWWWWW#WWW#', '#tttttt#bbb#', '#ttttttbbbb#', '#tttttt#bbb#', '#tttttttttt#', '#tttttttttt#', '#####EE#####'],
    furniture: [['washtub', 0, 1, 4], ['washtub', 0, 3, 5], ['mangle', 0, 5, 4], ['line', 0, 1, 7], ['bed', 2, 8, 4], ['bed', 0, 9, 7], ['chest', 0, 10, 4]],
    decor: [['window', 0, 4, 1]], stations: { tub: [2, 5], mangle: [6, 5], 'bed-launderess': [8, 3], 'bed-seamstress': [9, 6], sewing: [8, 6] } },
  barn: { name: 'The barn', wall: 'plaster', map: ['##############', '#WWWWWWWWWWWW#', '#WWWWWWWWWWWW#', '#kkkkkkkkkkkk#', '#kkkkkkkkkkkk#', '#kkkkkkkkkkkk#', '#kkkkkkkkkkkk#', '#kkkkkkkkkkkk#', '######EE######'],
    furniture: [['sacks', 0, 1, 4], ['barrel', 0, 12, 4], ['chest', 0, 11, 7]], decor: [['window', 0, 6, 1]], stations: { stalls: [6, 5], hay: [3, 6] } },
};
// The cottages: one room, a hearth, beds by berths. (berths: how many sleep there)
function cottage(name, berths, opts = {}) {
  const map = ['##########', '#WWWWWWWW#', '#WWWWWWWW#', '#bbbbbbbb#', '#bbbbbbbb#', '#bbbbbbbb#', '#bbbbbbbb#', '####EE####'];
  const furniture = [['fireplace', 0, 1, 3], ['table', 1, 4, 5], ['chair', 0, 4, 6], ['stool', 0, 6, 6], ['chest', 0, 8, 6]];
  const stations = { hearth: [2, 4], table: [5, 6] };
  if (berths >= 1) { furniture.push(['bed', opts.q || 0, 7, 4]); stations['bed-1'] = [7, 3]; }
  if (berths >= 2) { furniture.push(['bed', (opts.q || 0) + 2, 5, 4]); stations['bed-2'] = [5, 3]; furniture.splice(1, 1, ['table', 1, 3, 6]); }
  if (opts.extra) furniture.push(...opts.extra);
  return { name, wall: opts.wall || 'plaster', map, furniture, decor: [['window', 0, 4, 1]], stations: Object.assign(stations, opts.stations || {}) };
}
Object.assign(D, {
  cottage1: cottage('Rose Cottage', 2, { q: 0 }), cottage2: cottage('Lime Cottage', 2, { q: 1 }), cottage3: cottage('Orchard Cottage', 2, { q: 2 }),
  cottage4: cottage('Pond Cottage', 2, { q: 3, wall: 'stone' }), cottage5: cottage('West Cottage', 2, { q: 4 }),
  watcher: cottage('The Watcher’s cottage', 1, { q: 1, stations: { 'bed-watcher': [7, 3] } }),
  farm: cottage('The farm cottage', 2, { q: 2, wall: 'stone', stations: { 'bed-farmer': [7, 3], 'bed-farmhand': [5, 3] } }),
  hut: cottage('The shepherd’s hut', 2, { q: 4, stations: { 'bed-shepherd': [7, 3], 'bed-cowherd': [5, 3] } }),
});

function build() {
  const out = {};
  for (const [id, d] of Object.entries(D)) {
    const H = d.map.length, W = d.map[0].length;
    let exit = null; d.map.forEach((row, y) => { const x = row.indexOf('E'); if (x >= 0 && !exit) exit = [x, y]; });
    const grid = d.map.map(row => row.replace(/E/g, row.includes('t') ? 't' : 'b'));
    const blocked = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = d.map[y][x]; if (c === '#' || c === 'W') blocked[y * W + x] = 1; }
    for (const [kind, v, tx, ty] of d.furniture) {
      const f = root.Furniture ? root.Furniture.make(kind, v) : null, fw = f ? f.foot[0] : 1, fh = f ? f.foot[1] : 1;
      if (f && f.flat) continue;
      for (let j = 0; j < fh; j++) for (let i = 0; i < Math.max(1, fw); i++) if (fw) blocked[(ty - j) * W + tx + i] = 1;
    }
    // stations stay walkable
    for (const s of Object.values(d.stations)) blocked[s[1] * W + s[0]] = 0;
    out[id] = { id, name: d.name, W, H, grid, raw: d.map, wall: d.wall, furniture: d.furniture, decor: d.decor || [], stations: d.stations, rooms: d.rooms || null, exit, blocked };
  }
  return out;
}
root.Interiors = { build, DEFS: D };
})(typeof window !== 'undefined' ? window : globalThis);
