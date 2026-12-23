# Heedwell

A manor village game in original pixel art. It's an installable web app with no build step.

Heedwell is yours: the manor, the green, the trades, the cottages, and the people in them. The residents are fairytale and nursery-rhyme folk, all adults (18 to 25). Each came of their own free will, signed a charter, and has a word that stops anything at once. When someone breaks the village's rules, you:

1. find out (in the act, by evidence, by confession or by word of others),
2. hear them out,
3. give a verdict and an answer (let it go, a warning, or a spanking with follow-ons such as lines, corner time, curfew or lost privileges),
4. see to them after.

Fair answers settle them over the weeks. Unfair ones make them resentful, and they leave.

**For adults only.** The game is about consensual spanking between adults, framed throughout by charters and stop words.

## Playing

- Open `index.html`. It works from a file, or serve the folder to install it as an app: `npm run serve`, then go to http://localhost:8000.
- **Move**: arrow keys or WASD, or the pad on a touch screen.
- **Talk, look, use**: E, Space or Enter (the round button on touch).
- **Your study**: M, or the quill button. It holds the charters, letters and interviews, breaches, the ledger, repairs and orders, notices and the record.
- **Go into a building**: walk up into its door. **Leave**: walk out of the door at the bottom of the room. Every interior is on one floor.
- **Bed**: the bed in your manor bedroom. At 2am you're put to bed whether you like it or not.

The clock runs at two game minutes a second while you walk, and stops while you talk. The week runs First day, Second day, Third day, Carrier's day, Fifth day, Baking day, Lay day. The bell rings at half past nine and curfew is at ten.

## How it's made

- `js/art/`: everything is painted in code at load: terrain, trees and props, buildings, furniture, the 16×32 walking sprites and the dialogue portraits.
- `js/data/`: the 24 residents (`cast.js`) and the roles, houses, incidents and answers (`world.js`).
- `js/map/`: the village (`village.js`) and the rooms behind every door (`interiors.js`).
- `js/sim/sim.js`: the simulation. Its state is plain JSON, so it saves and can be tested in Node.
- `js/game/`: the game itself: maps and pathfinding, residents walking their routines, the renderer, the UI, the flows (talk, hearing, aftercare, study, sleep) and the 3D scene.
- `engine/`: birchwood's Starlight engine (three.js), used for the spanking and the moments after.

Run the tests with `npm test`. Art previews are in `tools/`; `node tools/shot.js <page> <out.png>` screenshots one.
