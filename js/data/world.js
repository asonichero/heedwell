// Heedwell — the village's working parts: the week, the roles (design doc, "Roles"), the houses and their berths ("Where residents live"),
// and the incidents each flaw makes ("Incidents"). Plain data; js/sim/sim.js runs it.
(function (root) {
'use strict';

const DAYS = ['First day', 'Second day', 'Third day', 'Carrier’s day', 'Fifth day', 'Baking day', 'Lay day'];
const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
const CURFEW = 22 * 60, BELL = 21 * 60 + 30, WAKE = 6 * 60, BEDTIME = 24 * 60 + 60;      // (your bedtime: 1 in the morning at the latest)

// The roles. place: the building (an interior id) or a village place where the work is done; station: where in it; house: the berth that
// comes with it; key: an empty key role costs you; stand: the stand-in by cast mix; employer: who they'd answer to at work; hours: the
// working day ([from, to] in hours); wage: a week's; earns: what the trade brings in, a week, run well.
const ROLES = {
  baker:      { name: 'Baker', place: 'bakery', station: 'oven', key: true, default: 'gretel', stand: { men: 'hansel' }, house: 'bakery', hours: [5, 14], wage: 30, earns: 120, wrong: 'Loaves squirrelled away, then denied' },
  counter:    { name: 'Counter and deliveries', place: 'bakery', station: 'counter', key: true, default: 'simon', stand: { women: 'rose' }, employer: 'baker', hours: [7, 15], wage: 20, earns: 40, wrong: 'Pies eaten on the round; orders muddled' },
  innkeeper:  { name: 'Innkeeper', place: 'inn', station: 'counter', key: true, default: 'kitty', stand: { men: 'florian' }, house: 'inn', hours: [11, 23], wage: 30, earns: 130, wrong: 'Guests’ lost property kept; work left to others' },
  server:     { name: 'Server', place: 'inn', station: 'tables', key: true, default: 'cicely', stand: { men: 'georgie' }, employer: 'innkeeper', house: 'inn', hours: [12, 23], wage: 20, earns: 40, wrong: 'Guests’ finery borrowed; blame shifted' },
  smith:      { name: 'Smith', place: 'forge', station: 'anvil', key: true, default: 'hans', stand: { women: 'eleanor' }, hours: [7, 17], wage: 30, earns: 120, wrong: 'Reckless at the hearth; or overwork and burns' },
  striker:    { name: 'Striker', place: 'forge', station: 'hearth', default: 'tom', employer: 'smith', hours: [7, 17], wage: 18, earns: 30, wrong: 'Iron and tools taken on a dare' },
  miller:     { name: 'Miller', place: 'mill', station: 'stone', key: true, default: 'colin', stand: { women: 'belle' }, house: 'mill', hours: [7, 17], wage: 30, earns: 110, wrong: 'The apprentice’s work passed off as his own; or the store’s lock picked' },
  apprentice: { name: 'Miller’s apprentice', place: 'mill', station: 'sacks', default: 'georgie', employer: 'miller', hours: [7, 17], wage: 16, earns: 30, wrong: 'Off to the green; trouble with those he courts' },
  farmer:     { name: 'Farmer', place: 'field', station: null, key: true, default: 'jack', stand: { women: 'adela' }, house: 'farm', hours: [6, 18], wage: 30, earns: 120, wrong: 'Stock sold to the carrier; or put upon in silence' },
  farmhand:   { name: 'Farmhand', place: 'barn', station: 'stalls', default: 'hansel', employer: 'farmer', house: 'farm', hours: [6, 17], wage: 16, earns: 30, wrong: 'Off wherever there’s food and comfort' },
  shepherd:   { name: 'Shepherd', place: 'meadow', station: null, key: true, default: 'philippa', stand: { men: 'davey' }, house: 'hut', hours: [6, 19], wage: 20, earns: 70, wrong: 'Strays; gates left open' },
  cowherd:    { name: 'Cowherd and hayward', place: 'haystack', station: null, default: 'davey', house: 'hut', hours: [6, 19], wage: 16, earns: 30, wrong: 'Asleep under the haystack; cows in the corn' },
  watcher:    { name: 'Watcher', place: 'bell', station: null, key: true, default: 'william', stand: { women: 'lucy' }, house: 'watcher', hours: [21, 30], night: true, wage: 24, earns: 0, wrong: 'Oversteps and pries; or the lantern lost and the blame argued' },
  water:      { name: 'Water and well', place: 'well', station: null, default: 'florian', hours: [7, 15], wage: 14, earns: 20, wrong: 'Hauling left to whoever he can talk into it' },
  launderess: { name: 'Launderess', place: 'washhouse', station: 'tub', default: 'eleanor', house: 'washhouse', hours: [7, 18], wage: 18, earns: 50, wrong: 'Takes on everyone’s washing and is out after curfew to catch up' },
  poultry:    { name: 'Poultry and geese', place: 'coop', station: null, default: 'adela', hours: [6, 16], wage: 14, earns: 30, wrong: 'Bullied into others’ work and says nothing' },
  gardener:   { name: 'Gardener', place: 'manorGarden', station: null, key: true, default: 'rapunzel', stand: { men: 'robin' }, hours: [7, 16], wage: 18, earns: 40, wrong: 'Climbing, wandering off, gate left open' },
  forager:    { name: 'Forager', place: 'clearing', station: null, default: 'rose', hours: [8, 17], wage: 14, earns: 30, wrong: 'In the wood after dusk; off the path' },
  seamstress: { name: 'Seamstress', place: 'washhouse', station: 'sewing', default: 'lucy', house: 'washhouse', hours: [8, 17], wage: 18, earns: 50, wrong: 'Work mislaid and quarrelled over' },
  chandler:   { name: 'Chandler', place: 'chandlery', station: 'rack', default: 'robin', hours: [8, 17], wage: 18, earns: 50, wrong: 'Candles pocketed; leaping the candlestick near the straw' },
  carpenter:  { name: 'Carpenter and repairs', place: 'workshop', station: 'bench', default: 'nico', hours: [7, 16], wage: 18, earns: 50, wrong: 'Truant from jobs; lies about where he’s been' },
  housekeeper:{ name: 'Manor housekeeper', place: 'manor', station: 'hall', default: 'marigold', house: 'manor-scullery', hours: [7, 18], wage: 18, earns: 0, wrong: 'Your things used without asking' },
  bookkeeper: { name: 'Manor bookkeeper', place: 'manor', station: 'desk', default: 'belle', house: 'manor-spare', hours: [9, 17], wage: 20, earns: 0, wrong: 'Reads what she shouldn’t' },
  cook:       { name: 'Manor cook', place: 'manor', station: 'cookpot', default: 'eira', house: 'manor-scullery', hours: [6, 19], wage: 18, earns: 0, wrong: 'Peddlers let in at the back door' },
};
// The houses that come with jobs, and the cottages. berths: how many sleep there; beds: the interior's bed stations in order.
const HOUSES = {
  bakery: { interior: 'bakery', berths: 1, beds: ['bed-baker'] },
  mill: { interior: 'mill', berths: 1, beds: ['bed-miller'] },
  farm: { interior: 'farm', berths: 2, beds: ['bed-farmer', 'bed-farmhand'] },
  inn: { interior: 'inn', berths: 2, beds: ['bed-innkeeper', 'bed-server'] },
  washhouse: { interior: 'washhouse', berths: 2, beds: ['bed-launderess', 'bed-seamstress'] },
  'manor-scullery': { interior: 'manor', berths: 2, beds: ['bed-housekeeper', 'bed-cook'] },
  'manor-spare': { interior: 'manor', berths: 1, beds: ['bed-bookkeeper'] },
  watcher: { interior: 'watcher', berths: 1, beds: ['bed-watcher'] },
  hut: { interior: 'hut', berths: 2, beds: ['bed-shepherd', 'bed-cowherd'] },
  cottage1: { interior: 'cottage1', berths: 2, beds: ['bed-1', 'bed-2'], cottage: true },
  cottage2: { interior: 'cottage2', berths: 2, beds: ['bed-1', 'bed-2'], cottage: true },
  cottage3: { interior: 'cottage3', berths: 2, beds: ['bed-1', 'bed-2'], cottage: true },
  cottage4: { interior: 'cottage4', berths: 2, beds: ['bed-1', 'bed-2'], cottage: true, derelict: true, repair: 240 },
  cottage5: { interior: 'cottage5', berths: 2, beds: ['bed-1', 'bed-2'], cottage: true, derelict: true, repair: 260 },
};
const COTTAGES = ['cottage1', 'cottage2', 'cottage3', 'cottage4', 'cottage5'];

// Incidents. Each: what happened (a line with {who}, {owner}, {them}), where (an interior id or a village place; 'home' their own, 'owner'
// someone else's home, 'work' their work), who is harmed ('owner', 'employer', 'village', 'self', 'you'), what it leaves (evidence: a thing
// that can be found there for `lasts` hours), how heavy it is (1–3, the severity scale), how it's caused by default ('careless', 'purpose',
// 'brat'), when it can happen (hours), and what putting it right looks like (restitution).
const INCIDENTS = {
  trespass:       { text: '{who} let {them}self into {owner}’s home while they were out, and ate their bread', where: 'owner', harmed: 'owner', evidence: 'Crumbs on the table, the bread half gone, a chair pushed back', lasts: 10, weight: 2, cause: 'careless', hours: [9, 17], fix: 'Replace the bread from {their} wages and apologise to {owner}' },
  borrowed:       { text: '{who} took {owner}’s shawl from their peg without asking, and wore it about', where: 'owner', harmed: 'owner', evidence: 'An empty peg by the door', lasts: 12, weight: 1, cause: 'careless', hours: [8, 20], fix: 'Give it back, washed, and apologise' },
  broken:         { text: '{who} sat in {owner}’s chair, rocking on it, and broke it', where: 'owner', harmed: 'owner', evidence: 'A chair with a cracked leg', lasts: 20, weight: 2, cause: 'careless', hours: [9, 18], fix: 'Pay for the mending and help mend it' },
  daydream:       { text: '{who} drifted off in the middle of the work and left it half done', where: 'work', harmed: 'employer', evidence: 'Work left half done', lasts: 6, weight: 1, cause: 'careless', hours: [9, 16], fix: 'Finish it, and an hour extra' },
  'wood-dusk':    { text: '{who} was still in the wood after dusk, against the wood’s rule', where: 'clearing', harmed: 'self', evidence: 'Fresh mud on boots by the door, and a lantern unlit', lasts: 8, weight: 2, cause: 'careless', hours: [19, 21], late: true, fix: null },
  'gate-open':    { text: '{who} cut across the meadow and left the gate open: the sheep got into the gardens', where: 'meadowGate', harmed: 'village', evidence: 'Hoofprints in the cabbages, the meadow gate swinging', lasts: 8, weight: 2, cause: 'careless', hours: [8, 18], fix: 'Help Peep round them up and repair the beds' },
  offpath:        { text: '{who} went off the path in the wood after the bluebells and came back torn and muddy', where: 'clearing', harmed: 'self', evidence: 'A torn hem on the line', lasts: 10, weight: 1, cause: 'careless', hours: [10, 17], fix: null },
  late:           { text: '{who} turned up for work an hour late, having stopped to look at something', where: 'work', harmed: 'employer', evidence: 'The day’s work started without {them}', lasts: 6, weight: 1, cause: 'careless', hours: [8, 11], fix: 'Make up the hour' },
  letters:        { text: '{who} read the letters on your desk', where: 'manor', harmed: 'you', evidence: 'Your letters back in the wrong order', lasts: 16, weight: 2, cause: 'purpose', hours: [9, 17], fix: 'Say plainly what was read' },
  lock:           { text: '{who} picked the lock on the mill’s store to see what was kept there', where: 'mill', harmed: 'employer', evidence: 'Scratches on the store’s lock', lasts: 24, weight: 2, cause: 'purpose', hours: [12, 19], fix: 'Pay for a new lock' },
  forbidden:      { text: '{who} went into the manor’s locked room after being told not to', where: 'manor', harmed: 'you', evidence: 'The locked room’s key moved on its hook', lasts: 16, weight: 2, cause: 'brat', hours: [10, 18], fix: null },
  'curfew-inn':   { text: '{who} slipped out after curfew to the inn', where: 'inn', harmed: 'village', evidence: 'An empty bed, still made, at midnight', lasts: 9, weight: 2, cause: 'purpose', hours: [22, 24], night: true, fix: null },
  'others-chores':{ text: '{who} did {owner}’s chores as well as {their} own, and fell behind on {their} own', where: 'work', harmed: 'self', evidence: 'Two lots of work, one done badly', lasts: 8, weight: 1, cause: 'careless', hours: [9, 17], fix: null, trap: true },
  overwork:       { text: '{who} kept working through the meal and burned {their} hand', where: 'work', harmed: 'self', evidence: 'A bandaged hand', lasts: 24, weight: 1, cause: 'careless', hours: [12, 18], fix: null, trap: true },
  hoard:          { text: '{who} took loaves from the bakery and hid them under {their} bed', where: 'home', harmed: 'employer', evidence: 'Crumbs under the bed, and a loaf short at the counter', lasts: 20, weight: 2, cause: 'purpose', hours: [6, 14], fix: 'Return the bread and make up the shortfall' },
  lie:            { text: '{who} lied about where {they} had been', where: 'work', harmed: 'you', evidence: 'A story that doesn’t fit', lasts: 12, weight: 2, cause: 'purpose', hours: [9, 18], fix: null },
  'short-loaves': { text: '{who} sold short loaves and kept the difference', where: 'bakery', harmed: 'village', evidence: 'Light loaves on the rack', lasts: 10, weight: 2, cause: 'purpose', hours: [7, 13], fix: 'Pay back the difference' },
  climb:          { text: '{who} climbed the mill wheel to see the view', where: 'mill', harmed: 'self', evidence: 'Wet footprints on the wheel’s paddles', lasts: 6, weight: 2, cause: 'careless', hours: [9, 17], fix: null },
  'wander-gate':  { text: '{who} followed the carrier’s cart out of the east gate and was gone half the day', where: 'eastGate', harmed: 'employer', evidence: 'The garden tools left lying in the rain', lasts: 10, weight: 2, cause: 'careless', hours: [10, 16], fix: 'Finish the work left' },
  peddler:        { text: '{who} let a peddler in at the back door, and he poked about the house', where: 'manor', harmed: 'you', evidence: 'Muddy boot-prints in the kitchen', lasts: 10, weight: 2, cause: 'careless', hours: [9, 17], fix: null },
  bought:         { text: '{who} bought “medicine” from a stranger with money that wasn’t {theirs}', where: 'manor', harmed: 'you', evidence: 'A little brown bottle of nothing much', lasts: 20, weight: 2, cause: 'careless', hours: [10, 16], fix: 'Pay it back from {their} wages' },
  stranger:       { text: '{who} let a stranger in and gave him the household’s supper', where: 'manor', harmed: 'you', evidence: 'The stewpot scraped empty', lasts: 8, weight: 1, cause: 'careless', hours: [16, 20], fix: 'Cook again' },
  'borrow-finery':{ text: '{who} wore {owner}’s good dress without asking and blamed the stain on {owner}', where: 'owner', harmed: 'owner', evidence: 'A wine stain on {owner}’s good dress', lasts: 24, weight: 3, cause: 'purpose', hours: [17, 22], fix: 'Clean the dress and own the stain to {owner}' },
  blame:          { text: '{who} broke a jug at the inn and said {owner} did it', where: 'inn', harmed: 'owner', evidence: 'A broken jug swept behind the counter', lasts: 12, weight: 2, cause: 'purpose', hours: [12, 22], fix: 'Pay for the jug and clear {owner}’s name' },
  'put-upon':     { text: '{who} was talked into doing {owner}’s work all afternoon and said nothing', where: 'work', harmed: 'self', evidence: 'Someone else’s work done in {their} hand', lasts: 8, weight: 1, cause: 'careless', hours: [12, 17], fix: null, trap: true },
  silent:         { text: '{who} let {owner} take the blame for something rather than speak up', where: 'work', harmed: 'owner', evidence: 'An unfair word said about {owner}', lasts: 10, weight: 1, cause: 'careless', hours: [9, 18], fix: 'Tell {owner} the truth' },
  strays:         { text: 'Three of the flock strayed while {who} wasn’t watching', where: 'meadow', harmed: 'village', evidence: 'Sheep in the lane by the green', lasts: 6, weight: 1, cause: 'careless', hours: [9, 18], fix: 'Round them up and count them every evening' },
  lost:           { text: '{who} lost the crook and blamed the wind', where: 'meadow', harmed: 'self', evidence: 'No crook by the hut door', lasts: 12, weight: 1, cause: 'careless', hours: [9, 18], fix: null },
  mislaid:        { text: '{who} lost {owner}’s mending and accused {owner} of taking it back', where: 'washhouse', harmed: 'owner', evidence: 'A row overheard in the washhouse', lasts: 10, weight: 1, cause: 'careless', hours: [9, 17], fix: 'Find it, and apologise' },
  quarrel:        { text: '{who} quarrelled with {owner} in the street, loudly', where: 'street', harmed: 'owner', evidence: 'Talk of a row in the street', lasts: 8, weight: 1, cause: 'brat', hours: [10, 20], fix: 'Apologise to {owner}' },
  accuse:         { text: '{who} accused {owner} of theft and it was in {their} own basket', where: 'street', harmed: 'owner', evidence: 'The thimble, found in {their} own basket', lasts: 12, weight: 2, cause: 'careless', hours: [10, 18], fix: 'Apologise to {owner}, in front of whoever heard' },
  'keep-found':   { text: '{who} kept a purse a guest left at the inn', where: 'inn', harmed: 'village', evidence: 'A guest asking after a lost purse', lasts: 20, weight: 2, cause: 'purpose', hours: [12, 23], fix: 'Give it back' },
  'work-left':    { text: '{who} left the cellar and the tables for {owner} to do', where: 'inn', harmed: 'owner', evidence: 'Unwashed tankards in the cellar', lasts: 8, weight: 1, cause: 'brat', hours: [12, 22], fix: 'Do the cellar tomorrow alone' },
  bargain:        { text: '{who} sold the inn’s ale cheap to the carrier’s men for a cut', where: 'inn', harmed: 'village', evidence: 'The takings short', lasts: 16, weight: 2, cause: 'purpose', hours: [17, 23], fix: 'Make up the takings' },
  'sell-stock':   { text: '{who} sold the farm’s spare iron and a sack of seed to the carrier', where: 'field', harmed: 'village', evidence: 'An empty corner of the barn', lasts: 24, weight: 3, cause: 'purpose', hours: [9, 18], fix: 'Buy it back from {their} wages' },
  take:           { text: '{who} took the forge’s good hammer to fix a fence and lost it', where: 'forge', harmed: 'village', evidence: 'An empty hook at the forge', lasts: 20, weight: 2, cause: 'careless', hours: [9, 17], fix: 'Find or replace the hammer' },
  reckless:       { text: '{who} drove the cart too fast down the lane and broke a wheel', where: 'street', harmed: 'village', evidence: 'A broken wheel by the cart', lasts: 20, weight: 2, cause: 'careless', hours: [9, 17], fix: 'Mend it' },
  'reckless-hearth': { text: '{who} worked the forge with no apron and the sparks flying, and scorched the bench', where: 'forge', harmed: 'self', evidence: 'A scorch mark across the bench', lasts: 20, weight: 2, cause: 'careless', hours: [8, 17], fix: null },
  danger:         { text: '{who} walked out along the mill race wall for no reason but to see if {they} would fall', where: 'mill', harmed: 'self', evidence: 'Wet boots, and a story', lasts: 8, weight: 2, cause: 'careless', hours: [10, 18], fix: null },
  unbothered:     { text: '{who} picked up hot iron bare-handed in front of Tom, who copied him', where: 'forge', harmed: 'village', evidence: 'Tom’s blistered palm', lasts: 24, weight: 2, cause: 'careless', hours: [8, 17], fix: null },
  'wander-food':  { text: '{who} left the farm for the bakery for most of the morning', where: 'bakery', harmed: 'employer', evidence: 'The stalls not mucked out', lasts: 8, weight: 1, cause: 'careless', hours: [8, 12], fix: 'Muck them out and an hour extra' },
  sweets:         { text: '{who} ate the honey cakes laid by for Baking day', where: 'bakery', harmed: 'village', evidence: 'An empty tray and sticky fingers', lasts: 8, weight: 1, cause: 'careless', hours: [9, 15], fix: 'Pay for them' },
  skive:          { text: '{who} slept in the hayloft half the afternoon', where: 'barn', harmed: 'employer', evidence: 'A hollow in the hay', lasts: 6, weight: 1, cause: 'careless', hours: [13, 17], fix: 'Make up the work' },
  'kiss-run':     { text: '{who} kissed {owner} in front of everyone without asking, then ran off and left {owner} upset', where: 'green', harmed: 'owner', evidence: '{owner}, upset on the bench', lasts: 6, weight: 3, cause: 'brat', hours: [17, 21], fix: 'Apologise to {owner}, properly, and ask before ever doing it again' },
  'off-green':    { text: '{who} left the mill for the green half the afternoon', where: 'green', harmed: 'employer', evidence: 'Sacks unsewn at the mill', lasts: 6, weight: 1, cause: 'careless', hours: [13, 17], fix: 'Finish the sacks' },
  run:            { text: '{who} ran off when called to account', where: 'street', harmed: 'you', evidence: 'Nowhere to be found when called', lasts: 6, weight: 2, cause: 'brat', hours: [10, 20], fix: null },
  'dare-take':    { text: '{who} took a horseshoe from the forge on a dare and threw it in the pond', where: 'pond', harmed: 'village', evidence: 'Something heavy in the duck pond', lasts: 20, weight: 2, cause: 'brat', hours: [10, 20], fix: 'Fish it out' },
  break:          { text: '{who} broke a pane of the chandlery window showing off', where: 'chandlery', harmed: 'village', evidence: 'A broken pane', lasts: 30, weight: 2, cause: 'brat', hours: [12, 20], fix: 'Pay for the glass' },
  pocket:         { text: '{who} pocketed a handful of the chandlery’s best candles', where: 'chandlery', harmed: 'village', evidence: 'A gap on the rack', lasts: 12, weight: 2, cause: 'purpose', hours: [9, 17], fix: 'Put them back, and two more' },
  candlestick:    { text: '{who} jumped the candlestick near the straw and set it smouldering', where: 'chandlery', harmed: 'village', evidence: 'A scorched patch of straw', lasts: 16, weight: 3, cause: 'brat', hours: [9, 18], fix: null },
  'helps-himself':{ text: '{who} helped himself to the plum pie at the inn', where: 'inn', harmed: 'owner', evidence: 'A thumb-hole in the pie', lasts: 8, weight: 1, cause: 'brat', hours: [11, 20], fix: 'Pay for it' },
  'shirk-haul':   { text: '{who} talked {owner} into hauling the water for him', where: 'well', harmed: 'owner', evidence: '{owner}, wet to the elbow at the well', lasts: 6, weight: 1, cause: 'purpose', hours: [8, 14], fix: 'Haul {owner}’s share tomorrow' },
  'promise-broken': { text: '{who} promised {owner} help and didn’t turn up', where: 'street', harmed: 'owner', evidence: '{owner}, waiting', lasts: 8, weight: 1, cause: 'careless', hours: [10, 18], fix: 'Keep the promise, twice' },
  expects:        { text: '{who} ordered {owner} about as if {owner} were his servant', where: 'street', harmed: 'owner', evidence: '{owner}, put out', lasts: 6, weight: 1, cause: 'brat', hours: [10, 18], fix: 'Apologise to {owner}' },
  asleep:         { text: '{who} fell asleep under the haystack and the cows got into the corn', where: 'haystack', harmed: 'village', evidence: 'Cows trampling the corn', lasts: 6, weight: 2, cause: 'careless', hours: [12, 17], fix: 'Mend the corn' },
  'cows-corn':    { text: 'The cows were in the corn while {who} dozed', where: 'field', harmed: 'village', evidence: 'Trampled corn', lasts: 12, weight: 2, cause: 'careless', hours: [10, 17], fix: 'Mend the corn' },
  credit:         { text: '{who} took the credit for {owner}’s work at the mill', where: 'mill', harmed: 'owner', evidence: '{owner}, sullen at the mill', lasts: 10, weight: 1, cause: 'careless', hours: [9, 17], fix: 'Tell everyone whose work it was' },
  'let-lie':      { text: '{who} let {owner} lie for him to cover a short sack', where: 'mill', harmed: 'owner', evidence: 'A short sack and two stories', lasts: 12, weight: 2, cause: 'purpose', hours: [9, 17], fix: null },
  passive:        { text: '{who} left the mill to run itself and the flour went out wet', where: 'mill', harmed: 'village', evidence: 'Damp flour in the sacks', lasts: 10, weight: 1, cause: 'careless', hours: [9, 17], fix: 'Grind it again' },
  'pies-round':   { text: '{who} ate two of the pies on the round', where: 'bakery', harmed: 'employer', evidence: 'Two customers without their pies', lasts: 6, weight: 1, cause: 'careless', hours: [8, 14], fix: 'Pay for the pies' },
  muddle:         { text: '{who} took the orders to all the wrong doors', where: 'street', harmed: 'village', evidence: 'The wrong loaves on the wrong steps', lasts: 6, weight: 1, cause: 'careless', hours: [8, 14], fix: 'Put them right' },
  literal:        { text: '{who} was told to water the bakery’s step and flooded it', where: 'bakery', harmed: 'employer', evidence: 'A wet floor and wet flour', lasts: 6, weight: 1, cause: 'careless', hours: [8, 14], fix: null, trap: true },
  truant:         { text: '{who} didn’t turn up for the repair he’d been given and went to the wood with Tom', where: 'clearing', harmed: 'village', evidence: 'A fence still down', lasts: 10, weight: 2, cause: 'brat', hours: [9, 16], fix: 'Mend the fence' },
  'led-astray':   { text: '{who} went along with Tom’s dare to ring the curfew bell at noon', where: 'bell', harmed: 'village', evidence: 'Everyone asking why the bell rang', lasts: 6, weight: 2, cause: 'brat', hours: [11, 14], fix: null },
  pry:            { text: '{who} looked in at a window on his round and read what was on the sill', where: 'street', harmed: 'village', evidence: 'A neighbour who saw him at the window', lasts: 10, weight: 2, cause: 'purpose', hours: [21, 24], night: true, fix: 'Apologise to them' },
  overstep:       { text: '{who} told off a resident for something that was none of his business', where: 'street', harmed: 'owner', evidence: '{owner}, smarting', lasts: 8, weight: 1, cause: 'purpose', hours: [21, 24], night: true, fix: 'Apologise to {owner}' },
  'asleep-bell':  { text: '{who} fell asleep at the bell and curfew was never rung', where: 'bell', harmed: 'village', evidence: 'The bell silent at half past nine', lasts: 6, weight: 2, cause: 'careless', hours: [21, 23], night: true, fix: null },
};

// What each consequence and follow-on is (design doc, "Discipline"), and what a charter can hold.
const ANSWERS = { letgo: 'Let it go', warning: 'A warning', spanking: 'A spanking' };
const FOLLOWONS = {
  restitution: 'Restitution', extra: 'Extra work', lines: 'Lines', corner: 'Corner time', curfew: 'Curfew', privileges: 'Lost privileges',
};
const IMPLEMENTS = { hand: 'The hand', hairbrush: 'The hairbrush', spoon: 'The wooden spoon', paddle: 'The paddle', belt: 'The belt' };
const LATER_IMPLEMENTS = ['paddle', 'belt'];
const PRICES = { paddle: 30, belt: 25, repair: 40 };

const api = { DAYS, SEASONS, CURFEW, BELL, WAKE, BEDTIME, ROLES, HOUSES, COTTAGES, INCIDENTS, ANSWERS, FOLLOWONS, IMPLEMENTS, LATER_IMPLEMENTS, PRICES };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.HeedWorld = api;
})(typeof window !== 'undefined' ? window : globalThis);
