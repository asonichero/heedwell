// Heedwell: the clock and the week. Time is counted in game minutes from midnight on the first day. The week is redlessons' (js/calendar.js
// there): First day, Second day, Third day, Carrier's day, Fifth day, Baking day and Lay day, when work is laid by. Seasons turn every 28
// days. The village curfew is ten, with the bell at half past nine. While you walk, two game minutes pass a real second.
//
//   Calendar.DAY · Calendar.at(t) → { day, dow, dayName, season, minute, hour, phase } · Calendar.time(t) → '4.30 in the afternoon'
//   · Calendar.stamp(t) → 'Day 12 · Carrier's day · 4.30 in the afternoon' · Calendar.isLayDay(t) · Calendar.isNight(t) · Calendar.dayStart(t)
//   · Calendar.CURFEW · Calendar.BELL · Calendar.START
(function (root) {
'use strict';
const DAY = 1440, HOUR = 60;
const WEEK = ['First day', 'Second day', 'Third day', 'Carrier’s day', 'Fifth day', 'Baking day', 'Lay day'];
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const CURFEW = 22 * HOUR, BELL = 21 * HOUR + 30, WAKE = 6 * HOUR;
const START = WAKE;                       // a new game begins at six on the morning of the first day
const SPEED = 2;                          // game minutes a real second, while walking

function at(t) {
  const day = Math.floor(t / DAY), minute = ((t % DAY) + DAY) % DAY, hour = Math.floor(minute / HOUR);
  const phase = hour < 5 ? 'night' : hour < 7 ? 'dawn' : hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : hour < 20 ? 'evening' : hour < 22 ? 'dusk' : 'night';
  return { day, dow: day % 7, dayName: WEEK[day % 7], season: SEASONS[Math.floor(day / 28) % 4], seasonDay: day % 28, minute, hour, phase };
}
function time(t) {
  const { minute } = at(t), h = Math.floor(minute / HOUR), m = minute % HOUR, h12 = ((h + 11) % 12) + 1;
  const part = h < 12 ? 'in the morning' : h < 17 ? 'in the afternoon' : h < 21 ? 'in the evening' : 'at night';
  return `${h12}${m ? '.' + String(m).padStart(2, '0') : ' o’clock'} ${part}`;
}
const stamp = t => { const a = at(t); return `Day ${a.day + 1} · ${a.dayName} · ${time(t)}`; };
const isLayDay = t => at(t).dow === 6;
const isNight = t => { const m = at(t).minute; return m >= CURFEW || m < 5 * HOUR; };
const afterCurfew = t => { const m = at(t).minute; return m >= CURFEW || m < 5 * HOUR; };
const dayStart = t => Math.floor(t / DAY) * DAY;

const api = { DAY, HOUR, WEEK, SEASONS, CURFEW, BELL, WAKE, START, SPEED, at, time, stamp, isLayDay, isNight, afterCurfew, dayStart };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.Calendar = api;
})(typeof window !== 'undefined' ? window : globalThis);
