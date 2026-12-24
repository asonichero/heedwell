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

## Discipline, in the world

Everything happens where you are, in the village's own pixels. Once you decide on a spanking, the two of you walk to the nearest place it can happen. That's a chair, stool, settle or bench for across your lap, a table or bench to bend over, or a chair to put their hands on. If none is near, it's hands on head where you stand. There it plays out as an animation, and anyone else in the room turns to watch.

When it's yours, a close view opens: side-on by default, from above if you press C or the Camera button. It has all of Subbi's controls, on a panel beside the picture:

- **Your hand**: Spank, a steady run that becomes Pause while it's going (Space); One, a single smack (Enter); Soothe (S); Cream, if their charter allows bare
- **Pace** and **How hard**, a step at a time (← → and ↓ ↑)
- **Where**: cheeks, sit spots or thighs (1–3), on both sides or just the left or right (Q, E)
- **With**: your hand, or any implement in their charter that's to hand (Tab). Each unlocks once they're warm enough for it.
- **Placed**: across your lap, over the table, over the chair, or hands on head. Only places near enough are offered, and moving them walks them there.
- **Clothes**: the skirt or trousers, then what's underneath (bare only if their charter allows it)
- **A count**: as many strokes as you choose, one per press, and they count each one. A count they miss or skip can be called out, which adds one more.
- **That's enough** (Esc)

When their hand comes back to cover, the panel asks what you'll do: tell them to move it, or hold their wrist.

The meter shows how much they're feeling it, the band this breach needs, and the line where it becomes too much. They can always say their word.

When a resident with the authority deals with someone (the Watcher on the night round), it plays out in the world too. Walk up and press E to look closer. Corner time, lines and being held after are also played out where they happen.

## How it's made

- `js/art/`: everything is painted in code at load: terrain, trees and props, buildings and furniture. People are drawn by one figure renderer (`figure.js`): a rig (pelvis, torso, head, two-bone limbs) painted into a buffer of materials and tones, outlined and shaded the way the village is. It makes the 16×32 walking sprites and, at finer builds, every pose a spanking, corner time, lines or being held after needs (`poses.js`), side-on and from above, and the dialogue portraits: head and shoulders at the finest build, wearing their mood, blinking, and moving their mouth as their line types out.
- `js/data/`: the 24 residents (`cast.js`) and the roles, houses, incidents and answers (`world.js`).
- `js/map/`: the village (`village.js`) and the rooms behind every door (`interiors.js`).
- `js/sim/sim.js`: the simulation. Its state is plain JSON, so it saves and can be tested in Node.
- `js/engine/`: the correction engine and pain model (from Subbi), the sounds, and `terms.js`, which turns a resident's charter and feelings into the engine's terms.
- `js/game/`: the game itself: maps and pathfinding, residents walking their routines, the renderer, the UI, the flows (talk, hearing, aftercare, study, sleep), discipline in the world (`discipline.js`) and the close view (`close.js`).

Run the tests with `npm test`. Art previews are in `tools/`; `node tools/shot.js <page> <out.png>` screenshots one.
