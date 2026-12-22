// Heedwell: the village. Its places (after redlessons' js/village.js: one street, the green, the inn, the bakery, the forge, the mill, the
// pinfold, the farm, the wood, and cottages), which of them are private (for discipline taken somewhere out of sight), the 24 roles, and
// the homes. Roles are the design brief's Option B: one default role per resident, ten of them key, and for each key role a stand-in of
// the other gender, who takes it in a single-gender game when its default resident can't come.
//
//   Village.PLACES · Village.ROLES · Village.KEY · Village.HOMES · Village.EMPLOYER (role → the role over it)
//   · Village.roleFor(id, mix, taken) → the role a newly arrived resident takes · Village.privateNear(place) → a private place, or null
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);

// private: discipline can be taken there out of sight; near: the private places close by, for a resident who won't have witnesses
const PLACES = {
  manor: { label: 'the manor', private: true }, study: { label: 'your study', private: true },
  street: { label: 'the street', near: ['inn', 'bakery'] }, green: { label: 'the green', near: ['inn', 'bakery'] },
  well: { label: 'the well', near: ['washhouse'] }, bakery: { label: 'the bakery', private: true },
  inn: { label: 'the inn', private: true }, forge: { label: 'the forge', private: true }, mill: { label: 'the mill', private: true },
  farm: { label: 'the farm', private: true }, pinfold: { label: 'the pinfold', near: ['farm'] }, meadow: { label: 'the meadow', near: ['farm'] },
  washhouse: { label: 'the washhouse', private: true }, orchard: { label: 'the orchard' }, wood: { label: 'the wood' },
  chandlery: { label: 'the chandlery', private: true }, workshop: { label: 'the workshop', private: true },
  cottages: { label: 'the cottages', private: true },
};
// hours: [from, to] in hours of the day (to past 24 runs into the next morning); key: the village needs it filled; night: works the night
const ROLES = {
  baker: { label: 'Baker', place: 'bakery', key: true, hours: [4, 13], default: 'gretel' },
  counter: { label: 'Bakery counter and deliveries', place: 'bakery', key: true, hours: [7, 15], default: 'simon', over: 'baker' },
  innkeeper: { label: 'Innkeeper', place: 'inn', key: true, hours: [11, 22], default: 'kitty' },
  server: { label: 'Serving at the inn', place: 'inn', key: true, hours: [12, 22], default: 'cicely', over: 'innkeeper' },
  smith: { label: 'Smith', place: 'forge', key: true, hours: [7, 16], default: 'hans' },
  striker: { label: 'Smith’s striker', place: 'forge', hours: [7, 16], default: 'tom', over: 'smith' },
  miller: { label: 'Miller', place: 'mill', key: true, hours: [7, 17], default: 'colin' },
  apprentice: { label: 'Miller’s apprentice', place: 'mill', hours: [7, 15], default: 'georgie', over: 'miller' },
  farmer: { label: 'Farmer', place: 'farm', key: true, hours: [6, 17], default: 'jack' },
  farmhand: { label: 'Farmhand', place: 'farm', hours: [6, 15], default: 'hansel', over: 'farmer' },
  shepherd: { label: 'Shepherd', place: 'pinfold', key: true, hours: [7, 18], default: 'peep' },
  cowherd: { label: 'Cowherd and hayward', place: 'meadow', hours: [6, 16], default: 'davey' },
  watcher: { label: 'Watcher', place: 'street', key: true, hours: [21, 29], night: true, default: 'william' },
  well: { label: 'Water and well', place: 'well', hours: [7, 14], default: 'florian' },
  washhouse: { label: 'Washhouse', place: 'washhouse', hours: [7, 16], default: 'eleanor' },
  poultry: { label: 'Poultry and geese', place: 'farm', hours: [6, 14], default: 'adela' },
  gardener: { label: 'Gardener', place: 'orchard', key: true, hours: [8, 16], default: 'rapunzel' },
  forager: { label: 'Forager', place: 'wood', hours: [9, 17], default: 'rose' },
  seamstress: { label: 'Seamstress', place: 'cottages', hours: [8, 16], default: 'lucy' },
  chandler: { label: 'Chandler', place: 'chandlery', hours: [8, 16], default: 'puck' },
  carpenter: { label: 'Carpenter and repairs', place: 'workshop', hours: [8, 16], default: 'nico' },
  housekeeper: { label: 'Manor housekeeper', place: 'manor', hours: [7, 15], default: 'goldie' },
  bookkeeper: { label: 'Manor bookkeeper', place: 'study', hours: [9, 16], default: 'belle' },
  cook: { label: 'Manor cook', place: 'manor', hours: [7, 18], default: 'snow' },
};
const KEY = Object.keys(ROLES).filter(k => ROLES[k].key);
const EMPLOYER = {}; for (const k in ROLES) if (ROLES[k].over) EMPLOYER[k] = ROLES[k].over;

// Twelve cottages, two to a cottage. Two are sound at the start; the rest are repaired as the village grows (js/world.js: upkeep).
const HOMES = Array.from({ length: 12 }, (_, i) => ({ id: 'cottage' + (i + 1), beds: 2, sound: i < 2, cost: 40 + 10 * i }));

// The role a resident takes on arriving: in a single-gender game, a key role whose default can't come and for which they're the stand-in;
// else their own. If that's taken, the first empty key role, then the first empty role.
function roleFor(id, mix, taken) {
  const Cast = use('Cast', './cast.js'), here = new Set(Cast.pool(mix));
  taken = taken || {};
  let r = Cast.get(id).role;
  if (mix !== 'mixed') {
    const stand = KEY.find(k => !here.has(ROLES[k].default) && Cast.get(id).standIn === k);
    if (stand) r = stand;
  }
  if (!taken[r]) return r;
  return KEY.find(k => !taken[k]) || Object.keys(ROLES).find(k => !taken[k]) || null;
}
const privateNear = place => { const P = PLACES[place]; if (!P) return null; if (P.private) return place; return (P.near || []).find(p => PLACES[p].private) || null; };

const api = { PLACES, ROLES, KEY, EMPLOYER, HOMES, roleFor, privateNear };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Village = api;
})(typeof window !== 'undefined' ? window : globalThis);
