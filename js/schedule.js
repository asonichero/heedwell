// Heedwell: where each resident is. As in redlessons (js/villagers.js there), where someone is follows from the day and the time, the same
// every time it's asked: asleep at home overnight, at their role's place in its hours, home or at the inn for a midday meal, and of an
// evening at the green, the inn, the well or home. Lay day lays work by. The Watcher works the night (nine till five) and sleeps until after
// lunch. A flaw bends this (js/world.js puts a resident somewhere else while an incident lasts).
//
//   Schedule.where(resident, t) → { place, doing: 'asleep' | 'work' | 'meal' | 'free' } · Schedule.at(residents, place, t) → ids there
//   · Schedule.awake(resident, t) · Schedule.wakes(resident, t) → the minute they next wake
(function (root) {
'use strict';
const use = (name, file) => root[name] || require(file);
// (a steady pseudo-random number for a resident on a day: the same whenever it's asked)
function hash(str) { let h = 2166136261; for (const ch of str) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }

function where(R, t) {
  const Cal = use('Calendar', './calendar.js'), V = use('Village', './village.js');
  const a = Cal.at(t), h = a.minute / 60, role = R.role ? V.ROLES[R.role] : null, home = 'cottages';
  const pick = (salt, opts) => { const x = hash(R.id + ':' + a.day + ':' + salt); let acc = 0; for (const [p, w] of opts) { acc += w; if (x < acc) return p; } return opts[opts.length - 1][0]; };
  if (role && role.night) {
    // (the Watcher: on the round from nine at night till five, asleep till one, then their own afternoon and evening)
    if (h >= 21 || h < 5) return { place: pick('round' + Math.floor(h), [['street', 0.4], ['green', 0.3], ['well', 0.15], ['cottages', 0.15]]), doing: 'work' };
    if (h < 13) return { place: home, doing: 'asleep' };
    if (h < 14) return { place: pick('meal', [[home, 0.6], ['inn', 0.4]]), doing: 'meal' };
    return { place: pick('free', [['green', 0.35], ['inn', 0.35], [home, 0.3]]), doing: 'free' };
  }
  // (an early start, like the baker's at four, means up for it and to bed early the night before)
  const rise = role && role.hours[0] < 6 ? role.hours[0] : 6, bed = rise < 6 ? 20 : 22;
  const early = role && role.hours[0] < 6 && !Cal.isLayDay(t + 1440) ;
  if (h >= (early ? bed : 22) || h < (Cal.isLayDay(t) ? 6 : rise)) return { place: home, doing: 'asleep' };
  const working = role && !Cal.isLayDay(t) && h >= role.hours[0] && h < role.hours[1] && !(h >= 12 && h < 13 && role.hours[1] - role.hours[0] > 6);
  if (working) return { place: role.place, doing: 'work' };
  if (h >= 12 && h < 13) return { place: pick('meal', [[home, 0.6], ['inn', 0.4]]), doing: 'meal' };
  if (h >= 18) return { place: pick('evening', [['green', 0.3], ['inn', 0.3], ['well', 0.1], [home, 0.3]]), doing: 'free' };
  return { place: pick('day' + Math.floor(h / 3), [['green', 0.3], ['well', 0.15], ['orchard', 0.1], [home, 0.45]]), doing: 'free' };
}
const awake = (R, t) => where(R, t).doing !== 'asleep';
function wakes(R, t) {
  for (let m = t; m < t + 1440; m += 10) if (awake(R, m)) return m;
  return t;
}
const at = (residents, place, t) => residents.filter(R => where(R, t).place === place).map(R => R.id);

const api = { where, at, awake, wakes, hash };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Schedule = api;
})(typeof window !== 'undefined' ? window : globalThis);
