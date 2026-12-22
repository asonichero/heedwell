# Heedwell: design brief

Dec 22, 2026 · @Sir

## Premise and ground rules

Heedwell is a Stardew-like village game, installable as a web app with no build step, in which you own the remote village of Heedwell and hold its residents to account. It is built on the subbi engine. 18+ only.

The residents are fairytale and nursery-rhyme protagonists who never lived through the stories that would have taught them their lessons, so their flaws are intact. They chose to come because Heedwell offers accountability and growth through discipline. Each signs a charter setting out their terms, limits and stop word, and they can leave at any time.

Ground rules, which nothing in the game overrides:

- **Adults only.** Every resident is between 18 and 25 and looks and acts it. The art keeps subbi’s adult proportions (about 3½ heads, with a jaw, never chibi). A save or import holding anyone under 18 is refused, as in subbi.
- **Consent is the charter.** Nothing happens to a resident that their charter doesn’t allow. Adding to a charter means asking, and they can say not yet.
- **The stop word always works.** Saying it stops any consequence at once, and nothing can override it.
- **Leaving is real.** A resident who leaves is gone for good, and their house stands empty.
- **No sexual content and no romance with the player.** Warmth, praise and aftercare are part of the game. Intimacy is not.

## Decisions

These were settled on 22 December 2026, before any code.

| Question | Decision |
| --- | --- |
| Which version of shared characters | Fenwick’s (names, ages, roles, histories), with birchwood’s six stats mapped onto them |
| Who gives consequences | You, plus delegates: you can give a resident authority over others, and it’s written into the affected residents’ charters |
| Delegates’ powers | By default warnings, restitution, extra work and lines. A charter can add more, up to spanking, if both residents agree |
| Consequences | subbi’s set, plus restitution, extra work and curfew, all weighed on subbi’s scale |
| How it’s played | A walking pixel avatar on a top-down map, on a game clock (about 2 game minutes a second, as in redlessons) |
| Time away | The village waits while you’re not playing |
| Evenings | No limit on whom you visit: the evening ends at your bedtime, and walking between homes takes time |
| Stop word | Each resident chooses their own in their charter. Calling it costs them, birchwood-style, and repeated calls make them leave. Near their limit, a resident may hold back from calling it, and it shows |
| Over the arm | Whatever is to hand where it happens: a settle at the manor, a bench or a table’s edge in their home |
| Romance and intimacy | Left out entirely |
| The player | subbi’s unnamed “You”: you set how you look and present, and what residents call you |
| Your day beyond the residents | Village upkeep: homes, jobs, repairs and an income from the residents’ trades. No farming |
| How the village fills | It grows: a few residents at the start, then others write asking to come, you interview them and draw up a charter together |
| Cast mix | Your choice at a new game: women only, men only, or all. The pool is balanced so that each choice works |
| Ending | Both: residents can grow past their flaws and move on, inside a village that never ends |
| Code | A clean repo, with subbi modules ported one at a time as each is needed |
| First deliverable | This design brief, reviewed before any code |

## What comes from each source

subbi is the base: Heedwell starts as a fork of its engine and look, and the other three repos supply data and design rather than code.

| Source | What Heedwell takes | How |
| --- | --- | --- |
| [subbi](https://github.com/asonichero/subbi) | Pixel renderer (`js/ui/pix.js`), font, PWA shell (`sw.js`, manifest), save/export/import, seeded RNG, house rules (`rules.js`), the four ways of catching, memory and recall (`memory.js`), terms and limits (`sub.js`), aftercare and talking it through (`talk.js`, `lines.js`), the discipline and fit engine (`discipline.js`), the spanking (`correction.js`, `pain.js`, `ui/spank.js`, `ui/scene.js`), corner time, lines, marks and cream, feelings and trust, the balance harness | Ported. `world.js` goes from one sub in one room to many residents in a village |
| [birchwood](https://github.com/asonichero/birchwood) | The six stats: Wilfulness, Attention, Resentment, Satisfaction, Valued, Composure; each character’s quirks in how stats move; moving-on thresholds; the stop word’s costs and leaving after repeated calls; chores with difficulty and paired chores | Data and rules, rewritten for 2D. Its three.js scene is not used |
| [fenwick](https://github.com/asonichero/fenwick) | The cast: names, ages, roles, histories, core flaws, how each resists, temperaments (`js/cast.js`, `docs/gdd.md`) | Data, with backstories rewritten for Heedwell (see Residents) |
| [redlessons](https://github.com/asonichero/redlessons) | Village size and layout (one street, the green, inn, bakery, forge, mill, cottages, pinfold); villagers’ daily schedules worked out from day and time; the seven-day week; curfew and the bell; errands with a grace period; the rhyme cast (Bo Peep, Georgie, Tom, Wee Willie Winkie, Lucy Locket, Kitty Fisher) | Layout redrawn as a top-down tile map; schedules and calendar ported as logic |

The 3D engines in birchwood, fenwick and redlessons (three.js, glTF figures, mocap) are not carried over. Everything is drawn in subbi’s pixel style.

## The village

Heedwell is redlessons’ village at redlessons’ size, redrawn as one top-down pixel map you walk with your avatar. Building interiors are separate small maps, entered through their doors, as in Stardew Valley.

**Layout** (after redlessons `js/village.js`):

- **The street** runs from the meadow gate in the north-west (and the wood beyond) to the east gate and the farms.
- **The green** lies south of the street: the well, the old lime tree with a bench round it, the curfew bell on its frame, the stocks and the duck pond. A lane loops round its far side, with the mill lane running south.
- **Workplaces**: the inn (two floors, rooms let upstairs), the bakery with its bread oven, the forge, the mill, the pinfold by the east gate, and a farm beyond it.
- **Homes**: about ten cottages with hurdle-fenced gardens. Some start derelict and are repaired as the village grows (see Village upkeep).
- **Your house**: the manor at the head of the street, with your study (charters, the ledger, letters) and a room for hearing accounts.
- **The wood** beyond the meadow gate, with its own rule: out of it by dusk.

**The clock.** Two game minutes pass for each real second while you walk, and the clock stops in conversations, judging and consequences. The day runs from about 6 in the morning, when you wake, to your own bedtime. Village curfew is 10, with the bell rung at half past 9. A resident’s charter can set an earlier curfew of their own.

**The week** (from redlessons): First day, Second day, Third day, Carrier’s day (the carrier’s men at the inn of an evening), Fifth day, Baking day (the bakery bakes double) and Lay day (work laid by; the forge cold, the bakery and mill shut). Seasons turn every 28 days, which changes the light, what the gardens and farm need, and which events come round (the spring fair, from redlessons, is the first).

**When you aren’t playing**, the village doesn’t run: it waits where you left it, as Stardew Valley does. That keeps incidents fair, since you can always find out what happened.

## Residents

Each resident is a fenwick character sheet (name, age, tale, core flaw, how they resist, temperament) carrying birchwood’s six stats and subbi’s inner state. Everyone in Heedwell has a charter. There are no villagers without one: the trades are jobs that residents hold.

**What each resident carries:**

- **The six stats** (birchwood, 0–10): Wilfulness, Attention, Resentment, Satisfaction, Valued, Composure. Each character keeps a quirk in how these move (birchwood’s Hans barely moved by severity, Snow White’s doubled Valued, and so on), written fresh for fenwick’s versions.
- **subbi’s inner state**: needs (fed, rest, clean, attention, structure, fun), compliance, submission, trust (comfort), feelings for you, brat pressure, and how readily they forgive.
- **Their flaw** as rules the simulation can break: each flaw has a list of incident types it produces (see Flaws into incidents).
- **How they resist** (subbi’s four styles: *Drifts*, *Argues*, *Bargains*, *Manages it*), which shapes denials, bargaining and how a consequence lands.
- **Their temperament** as line packs: what they say, by mood and style, filled from memory.
- **A home** (their own, or shared), **a job**, **a routine** worked out from the day and the hour, and **relationships** with other residents (fond, rivals, sweet on, owes).

**Routines** follow redlessons: where each resident is follows from the day and the time, the same every time it’s asked. They leave their doors, walk the lanes to work, the well, the green or the inn, and go home. Lay day and the seasons change the pattern. A flaw bends a routine: late to the forge, off into the wood, out after curfew.

**The cast pool.** At a new game you choose women only, men only, or all. The pool is filtered by that, and the village draws from it as it grows. The starting three are picked from whoever matches.

| Resident | Tale | Age | Core flaw |
| --- | --- | --- | --- |
| Marigold (Goldie) Locke | Goldilocks | 18 | Carelessness, daydreaming, using others’ property without asking |
| Rose (Red) Ridley | Little Red Riding Hood | 19 | Naivety, distraction, ignoring warnings |
| Belle Villeneuve | Beauty and the Beast | 20 | Obstinacy, intellectual pride, testing forbidden boundaries |
| Eleanor (Cinders) Ashby | Cinderella | 20 | Self-neglect, letting herself be exploited, sneaking out at night |
| Gretel Brandt | Hansel and Gretel | 19 | Distrust born of scarcity, lying by reflex, hoarding food |
| Rapunzel Rampling | Rapunzel | 20 | Ignorance of the world, wandering into danger out of wonder |
| Eira (Snow) Gwynne | Snow White | 18 | Gullibility, can’t turn away a stranger |
| Cicely Vane | The Goose Girl (the false bride) | 20 | Deceit, out of envy |
| Adela Gosling | The Goose Girl (the true bride) | 19 | Meekness: keeps her word even against herself |
| Philippa (Peep, Bo) Beaumont | Little Bo Peep | 18 | Loses track of what she’s responsible for, and trusts it’ll come home by itself |
| Lucy Locket | Lucy Locket | 20 | Careless with what’s hers, then quarrels over who has it |
| Kitty Fisher | Lucy Locket | 24 | Keeps what she finds: finders keepers |
| Jack Spriggs | Jack and the Beanstalk | 25 | It always worked out: reckless, takes what isn’t his |
| Hans Kessler | The boy who never learned to shiver | 24 | Fearless to the point of foolishness, unmoved by consequence |
| Hansel Brandt *(draft)* | Hansel and Gretel | 21 | Greed and a sweet tooth: follows wherever comfort is offered, and trusts it too easily |
| Georgie Porter | Georgie Porgie | 19 | Kisses and runs: takes liberties, then flees what follows |
| Tom Piper *(draft)* | Tom, the Piper’s Son (from redlessons’ Tom Ferrier) | 20 | Dares and showing off: steals or breaks things for the thrill of it, then runs when caught |
| Robin (Puck) Goodfellow *(draft)* | Little Jack Horner and Jack Be Nimble | 24 | Helps himself and congratulates himself for it (“what a good boy am I”), and shows off recklessly near fire and danger |
| Florian Wells *(draft)* | The Frog Prince | 25 | Entitlement: expects favours and promises kept for him, but keeps none himself |
| Davey Blue *(draft)* | Little Boy Blue | 20 | Sleeps on duty: the sheep in the meadow, the cows in the corn. Heedwell’s second shepherd, alongside Peep |
| Colin Miller *(draft)* | Puss in Boots (the miller’s son, “Marquis of Carabas”) | 22 | Lets others scheme and lie on his behalf, and takes credit he hasn’t earned |
| Simon Pye *(draft)* | Simple Simon, broadened from the chapbook *Simple Simon’s Misfortunes* | 22 | Blunders: takes instructions literally, gets them wrong, and wants things without paying for them |
| Nico Lorenzini *(draft)* | A Pinocchio figure (no wooden origin; surname from Collodi’s real name) | 21 | Lies, truancy, and being easily led astray by bad company |
| William Winkle *(draft)* | Wee Willie Winkie | 23 | Officious: oversteps his authority as the Watchman and pries into others’ business. A natural delegate for curfew, and a test of delegates |

The pool holds 12 women and 12 men, so a women-only, men-only or mixed game each has a full village to draw from. Both single-sex games have a shepherd (Peep or Davey Blue), and a mixed game has both. Rows marked *draft* are proposals for review. All surnames are proposals too: each one hints at its tale without naming it.

**Backstories.** Fenwick’s histories are kept but moved to Heedwell: each resident’s story stopped before its lesson, and they wrote asking to come. The one family tie inside the pool, Gretel and Hansel, is kept. Georgie and William are not related. Ties outside it (Goldie’s father the smith, Rose’s mother) are dropped or rewritten. Redlessons’ “eighteen and young for it” framing of Bo Peep is dropped: Philippa is a grown woman.

## Charters

A charter is subbi’s terms page, made into a signed document per resident, and kept in your study. It is drawn up at the interview, and changing it later follows subbi’s rules: removing a term is yours to do at once; anything new, you ask, and they may say not yet (a week before you can ask again).

**What a charter holds:**

1. **House rules** that apply to them, chosen from the rule library (village rules such as curfew, honesty and doing what’s asked are always in force).
2. **Consequences they accept**, in subbi’s order, each needing the one above: a warning (always), restitution, extra work, lines, corner time (and *bare, if you say so*), curfew, lost privileges, spanking (and *with implements*: the hairbrush and wooden spoon, with the paddle and belt agreed *for later*).
3. **Off limits**: what they rule out entirely.
4. **Delegates**: who else may hold them to account, and for what (see Discipline).
5. **Their stop word**, chosen by them.
6. **What they call you.**

**The stop word** (birchwood’s rule, as decided). Saying it stops any consequence at once, and nothing overrides it. It also costs them: Valued −2, Satisfaction −1, Composure −1, Resentment +1. On the second call, if their Resentment is 6 or more, or otherwise on the third, they leave Heedwell for good. Calls count over the resident’s whole stay.

The count is not shown on screen, but residents talk about it (“I’ve used it twice. I won’t again.”), so you know where things stand.

**Holding back.** A resident close to their limit (one call left) may push through instead of calling it. They’re likelier to hold back the more they want to stay, the more they trust you and the prouder they are. It always shows: distress past the point where they’d normally call it, a line that gives it away (“I’m fine. Keep going. I’m *fine*.”), and a warning on the distress bar. Noticing and stopping is up to you. Stopping without being asked costs them nothing and builds trust. Carrying on past it counts as too harsh, whatever the breach, with subbi’s costs to feelings and Resentment, and the resident brings it up when you talk it through.

**Leaving at any time.** Apart from the stop word, a resident leaves:

- after a serious talk you dismiss (subbi: feelings under 15% for two days, or a run of unfairness on probation);
- when they ask to go and you don’t change their mind, usually from high Resentment or low Satisfaction;
- by moving on, grown past their flaw (see Growth).

A resident who leaves packs up, says goodbye (or doesn’t), and walks out through the east gate. Their house stands empty, and the others react (relief, grief, blame).

## Flaws into incidents

The core loop: a flaw produces an incident in the world, you find out, you hear the people involved, and you decide what’s fair. subbi’s single-room breaches become village incidents that can touch several residents, property and places.

**An incident** has a cause (whose flaw, and whether on purpose, careless or bratting), a place and time, who was harmed or inconvenienced, what it left behind (evidence), who saw it, and a weight (subbi’s severity scale). The chance it happens follows subbi: higher with low needs, brat pressure, high Wilfulness and low compliance, lower with consistency and recent fair correction.

| Flaw | Example incidents |
| --- | --- |
| Goldie’s carelessness with others’ things | Lets herself into a cottage while its owner is at work, eats the bread, breaks a chair |
| Rose’s ignoring warnings | Still in the wood at dusk; takes the short cut across Peep’s field and leaves the gate open |
| Belle’s testing forbidden boundaries | Reads the letters in your study; picks the lock on the mill’s store |
| Eleanor’s sneaking out | Out after curfew to the inn; does Cicely’s chores for her and falls behind on her own |
| Gretel’s hoarding and lying | Bread goes missing from the bakery; denies it, and crumbs are found under her bed |
| Rapunzel’s wandering from wonder | Climbs the mill wheel; follows the carrier’s cart out of the east gate |
| Snow’s gullibility | Lets a peddler into someone’s house; buys “medicine” with the inn’s takings |
| Cicely’s envious deceit | Wears Adela’s good dress to the fair and blames the stain on her |
| Jack’s taking what isn’t his | Sells the forge’s spare iron to the carrier |
| Georgie’s kiss and run | Kisses a resident in front of everyone without asking, then runs off down the mill lane, leaving them upset |

**Finding out** uses subbi’s four ways of catching, spread across the village:

- **In the act**: it happens where you can see it.
- **Evidence**: something left in the world (a broken chair, a gate open, petals on boots, a loaf short) that fades if you don’t find it in time. A missed incident means they got away with it: structure drops and Wilfulness rises.
- **Confession**: they own up, likelier with trust and guilt. Asking at bedtime or in a talk (“Anything you need to tell me?”) works as in subbi.
- **Word of others**: new to Heedwell. A resident who saw it may tell you, keep quiet, or cover for them, depending on their temperament and how they get on. Lying for someone is a breach of its own if it comes out.

**Hearing it.** You can call a resident to the manor or speak to them where they are. You hear their account, ask the others, and look at the evidence. Owning up when asked counts in their favour. A denial later proved is a lie, and a breach of its own (subbi’s Honesty rule). Their memory brings up the past: “Not again. Don’t say it’s the fourth time.”

**Deciding.** You pick a verdict (it happened and was their fault; it was an accident; someone else is to blame; let it go) and then a consequence. Blaming the wrong resident counts as a consequence given for nothing, with subbi’s cost to feelings and trust, and the real culprit learns they got away with it.

## Discipline

Discipline is subbi’s engine, kept as it works now: every consequence has a weight, and fit decides the outcome. A consequence that fits builds compliance and submission and restores structure. One too harsh, or given for nothing, builds Resentment and costs feelings. One too lenient fails to restore structure. Several breaches answered together, the same rule broken again, and broken again within a day of being dealt with all weigh as subbi weighs them.

**The consequences**, only those their charter allows:

| Consequence | What it is in Heedwell | From |
| --- | --- | --- |
| A warning | Said plainly; always allowed | subbi |
| Restitution | Putting right what they did to someone: mending the chair, replacing the loaf from their wages, an apology in person. Owed to the harmed resident, who notices whether it’s done | New, weighed on subbi’s scale |
| Extra work | A chore or shift on top of their own, with birchwood’s difficulty and paired chores (done with another resident) | birchwood chores, subbi weights |
| Lines | Written and handed in, checked as subbi checks them (stopping short, a slipped line) | subbi |
| Corner time | Watched in your study or at home: fidgeting for attitude or strain, calling it out, more time, top-ups | subbi |
| Curfew | An earlier curfew for a set number of days, kept at home; broken, it’s a breach (keeping to a grounding) | subbi’s early night and grounding |
| Lost privileges | The inn, evenings on the green, the fair, visiting a friend, for a set time | subbi |
| Spanking | subbi’s spanking screen exactly: warmed up with your hand, implements to hand once warm, *Count them*, clothes, marks, cream, over your knee or over whatever is to hand, their stop word | subbi |

Spankings happen in private, in your study or in their own home. Over the arm uses whatever is to hand there: a settle at the manor, a bench or a table’s edge in a cottage, each drawn in subbi’s over-the-arm pose. The paddle and belt open by subbi’s ladder (taken well, trust, a calm fortnight), and they may ask for them, offer, or be asked.

**Delegates.** You can give a resident authority over another, for a scope you define: a housemate over shared chores, the Watchman over curfew, an employer at work. Both charters must say so: the delegate’s (they agree to hold it) and the affected resident’s (they accept it, and which consequences the delegate may give). By default a delegate can give only warnings, restitution, extra work and lines. A charter can add more, up to spanking, if both residents agree to it. Delegates have temperaments and flaws of their own. They can be too harsh, too lenient or unfair, and you hear about it. You can overturn a delegate’s decision, which costs the delegate some Valued and helps the resident.

**Aftercare** is subbi’s: held after, warm words, talking it through when they’re upset with you, “I got that wrong” within the hour, checking in the day after, and “what would you like to do?”. There is no budget for it. Birchwood’s candle is dropped, and the limit is the game clock: the evening ends at your bedtime, and walking between homes takes time. In a large village you can’t reach everyone, and those you missed notice.

**The village sees it.** Residents notice who’s been corrected (sitting gingerly, missing from the inn) and react according to their temperaments: sympathy, gloating, worry that they’re next. A fair consequence steadies the village. An unfair one spreads Resentment beyond the person who got it.

## Village upkeep

Your day beyond the residents is running Heedwell: who lives where, who works at what, and keeping the place standing. There is no farming.

- **Homes.** You decide who lives where, alone or shared. Housemates affect each other: a tidy one is worn down by a careless one, and sharers may cover for each other or tell on each other. Moving someone is a conversation, not a click.
- **Jobs.** Each trade (the inn, the bakery, the forge, the mill, the farm, the flock, the Watch) needs residents to run it. You assign them, considering skill, flaw and who they’d work beside. A job done badly is a source of incidents (Gretel at the bakery, Snow at the manor’s back door).
- **Income.** Each trade earns for the village by how well it’s run that week, paid into your ledger on Lay day. Wages go to residents, who spend them on things they want (which reveals their likes, as in subbi).
- **Spending.** Repairs to derelict cottages (which let new residents come), fixing what incidents broke, improvements (a new bench on the green, the inn’s upstairs rooms), and implements, which arrive the next day, as in subbi’s economy plan.
- **The ledger** in your study shows the week’s takings, wages and repairs owed.

### Roles

Every resident comes with a default role that suits their tale, and their flaw is what goes wrong in it. At the interview the default is offered and usually taken, but you decide: you can place anyone anywhere, then or later, and moving someone is a conversation. A resident in a role that suits them is more Satisfied. One placed against their grain is less Satisfied, but may be further from temptation (Gretel kept away from the larder).

There are 24 roles, one for each resident in the pool. The **core** roles keep the village running, and an empty core role has a cost you feel. The other roles add income and incidents, and simply close while empty.

| Role | Place | Core | Default resident | What tends to go wrong |
| --- | --- | --- | --- | --- |
| Baker | Bakery | Yes | Gretel Brandt | Loaves squirrelled away, then denied |
| Bakery counter and deliveries | Bakery |  | Simon Pye | Pies eaten on the round; orders muddled |
| Innkeeper | Inn | Yes | Kitty Fisher | Guests’ lost property kept |
| Serving at the inn | Inn |  | Cicely Vane | Guests’ finery borrowed; blame shifted |
| Smith | Forge | Yes | Hans Kessler | Reckless at the hearth; ignores the danger to others |
| Smith’s striker | Forge |  | Tom Piper | Iron and tools taken on a dare |
| Miller | Mill | Yes | Colin Miller | The apprentice’s work passed off as his own |
| Miller’s apprentice | Mill |  | Georgie Porter | Off from the mill to the green; trouble with the residents he courts |
| Farmhand | Farm | Yes | Jack Spriggs | Farm stock sold to the carrier |
| Farmhand | Farm |  | Hansel Brandt | Off wherever there’s food and comfort |
| Shepherd | The flock and pinfold | Yes | Philippa (Peep) Beaumont | Strays; gates left open |
| Cowherd and hayward | Meadow and pinfold | Yes | Davey Blue | Asleep under the haystack; the cows in the corn |
| Watchman | Curfew bell and night round | Yes | William Winkle | Oversteps; pries; reports too much, or too little |
| Water and well | Well and pond | Yes | Florian Wells | Leaves the hauling to whoever he can talk into it |
| Washhouse | Washhouse by the stream |  | Eleanor Ashby | Takes on everyone’s washing, falls behind, and is out after curfew to catch up |
| Poultry and geese | Behind the farm |  | Adela Gosling | Bullied into others’ work and says nothing |
| Gardens and orchard | Green, cottages, orchard |  | Rapunzel Rampling | Climbing, wandering off, the gate left open |
| Forager | The wood |  | Rose Ridley | In the wood after dusk; off the path |
| Seamstress | Her cottage |  | Lucy Locket | Work mislaid and quarrelled over |
| Chandler | Chandlery |  | Robin (Puck) Goodfellow | Candles pocketed; leaping the candlestick near the straw |
| Carpenter and repairs | Workshop |  | Nico Lorenzini | Truant from jobs; lies about where he’s been. Does the village’s repairs |
| Manor housekeeper | Your manor |  | Marigold Locke | Your things used without asking |
| Manor bookkeeper | Your study |  | Belle Villeneuve | Reads what she shouldn’t; locks picked |
| Manor cook | Your kitchen |  | Eira (Snow) Gwynne | Peddlers let in at the back door |

**Empty core roles.** No baker means bread from the carrier at a cost to the ledger. No Watchman means you ring the bell yourself at half past nine. No water carrier means everyone hauls their own, which drains rest. No shepherd or cowherd means beasts straying into gardens.

**Single-sex games** have 12 residents for 24 roles, so many roles stay empty. Your choices go to the core roles first, and some residents may hold two roles (for example the miller who also keeps the flock), which tires them and raises the chance of incidents.

Upkeep is deliberately lighter than Stardew Valley’s farming. It gives you reasons to walk the village and meet people, rather than competing with them for your time.

## Growth and moving on

Each resident has a growth arc that can be completed, inside a village that never ends.

**Growth** is fenwick’s track (tested, turning, ready) driven by birchwood’s moving-on thresholds: Wilfulness low, Composure and Valued high, Resentment low, Satisfaction steady, held for a stretch of weeks. Each character has its own thresholds and traps (birchwood’s Rapunzel looks nearly done while her Resentment is hidden). Growth shows in the world: the incidents their flaw produces come less often and smaller, and they start doing the right thing unprompted. They can slip back, too.

**Ready to move on.** A resident who reaches *ready* comes to you and says so. There are three outcomes:

- **Move on**: they leave Heedwell grown, with a farewell (the best outcome for them);
- **Stay free**: they stay in their house and job, but their charter is retired. They keep living alongside the rest, and can be made a delegate;
- **Not yet**: you ask them to stay under charter. Fair if they aren’t truly ready, but costly if they are (Resentment, Satisfaction).

**The endless village.** As people move on or leave, houses empty and letters arrive from the remaining pool. When the pool runs out, the village carries on with those who stayed free. The seasons, the fair and the incidents keep coming.

**The record.** A page in your study keeps each resident’s story: when they came, how often their flaw caught them, the stop-word calls, and how they left. Heedwell is judged on how many grew, how many left unhappy, and why.

## Look, tech and milestones

**Look.** subbi’s pixel art throughout: everything drawn in code at low resolution into a material buffer, rendered with outlines, shading, light and cast shadows, and scaled up in whole-number steps. There are no image files apart from the app icons. The village map is top-down at a three-quarter angle, Stardew-style, on a tile grid. Residents and your avatar use subbi’s avatar parts (big head, short legs, kept to an adult’s proportions) with four-direction walk cycles. Portraits in conversations come from subbi’s `figure.js`, and the spanking close-up is subbi’s `scene.js` as it stands. Day and night light, lanterns at dusk, and the season’s palette come from redlessons’ calendar.

**Tech.** subbi’s rules carry over:

- no build step and no runtime dependencies: every `js/` file works from a `<script>` tag and from `require` in Node;
- installable PWA with a service worker that caches everything, so it works offline;
- the save is versioned JSON on the device, exportable and importable, with older saves migrated a version at a time;
- a seeded RNG carried in the save, so the same save plays out the same way;
- headless tests for every module, and a balance harness that plays the village for weeks against ways of running it (attentive, lenient, harsh, unfair, absent).

The pieces that are new are the tile map and movement, multi-resident `world.js`, schedules, incidents and investigation, delegates, upkeep, and interiors. No push server is needed, because the village waits while you’re away.

**Milestones:**

1. **This brief**, reviewed and agreed.
2. **The engine, headless**: a clean repo with subbi’s modules ported one at a time (rng, save, pain, correction, discipline, memory, lines), and a new village world with stats, charters, schedules, the week, incidents, catching, judging, consequences and delegates. Tested, with the balance harness showing that fair play keeps residents and unfair play loses them.
3. **The vertical slice**: the PWA shell, the village map you can walk, your manor, three residents with routines and jobs, one full incident loop from flaw to aftercare, the spanking screen, and saving.
4. **The full cast and upkeep**: the whole pool, arrivals and interviews, homes and jobs, the ledger and repairs.
5. **Growth and seasons**: moving on, staying free, the record, the fair, and seasonal events.

## Open questions

- [ ] **Draft characters.** Review the draft flaws for Hansel, Tom, Puck, Florian, Davey, Colin, Simon, Nico and William, and the proposed surnames and default roles.
- [ ] **Redlessons’ other cast.** Should Agnes Thatcher and the Barrows (Wee Barrow, 22, from Goldilocks’s bears) join the pool?
- [ ] **Starting three.** Pick a starting trio for each cast mix, or draw them at random from the matching pool?
