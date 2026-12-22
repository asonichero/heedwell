# Heedwell

A Stardew-like village game, installable as a web app with no build step, built on the
[subbi](https://github.com/asonichero/subbi) engine. You own the remote village of Heedwell; its residents are
fairytale and nursery-rhyme protagonists, all adults, who came for accountability and growth. 18+ only.

The design brief is [`docs/design.md`](docs/design.md).

## Playing it

```bash
npm run serve
```

Then open http://localhost:8125. It installs as an app from the browser and plays offline.

## Where it stands

Milestone 3, the vertical slice, is in place:
- you walk the village;
- three residents keep their routines and jobs;
- one full incident loop runs from flaw to aftercare (finding out, asking, a consequence in situ or held, subbi's spanking screen, aftercare);
- letters, repairs and saving work.

Not yet built:
- the side view of a spanking;
- interviews (letters are accepted straight from Matters);
- inside the manor;
- the spanking screen still uses subbi's room, wherever it happens.

Each file in `js/` works from a `<script>` tag or from Node.

| File | What it is |
|---|---|
| `rng.js`, `memory.js`, `pain.js` | Ported unchanged from subbi |
| `discipline.js` | subbi's weights and fit, plus restitution, extra work, curfew and witnessed consequences, in birchwood's six stats |
| `cast.js` | The 24 residents (18–25), their stats, ideals, flaws, styles, stop words, roles and stand-ins |
| `calendar.js` | redlessons' seven-day week, seasons, curfew at ten with the bell at half past nine |
| `village.js` | Places (and which are private), the 24 roles with ten key ones, employers, homes |
| `charter.js` | Terms, implements, witnessed, delegates, and the stop word with birchwood's costs |
| `schedule.js` | Where each resident is at any hour; the Watcher works the night and sleeps until after lunch |
| `incidents.js` | Flaws as incidents, with evidence, and how often they slip |
| `world.js` | The village: time, incidents, catching, judging, in situ or held, delegates and authority (earned or taken), the stop word and holding back, settling and drift, leaving, letters, repairs and the ledger |
| `save.js` | Versioned saves with migrations; refuses residents outside 18–25 |
| `sub.js`, `correction.js` | subbi's sub model and spanking simulation; `correction.js` adds holding back the word |
| `profile.js`, `voice.js` | A resident as subbi's sub (profile, relationship), and their lines on the screen and after |
| `ui/pix.js`, `figure.js`, `avatar.js`, `scene.js`, `icons.js`, `sound.js`, `dialogue.js` | subbi's pixel art, portraits, avatars, scene, icons, sound and conversation box, ported unchanged |
| `ui/spank.js` | subbi's spanking screen; passes holding back through and shows it on the bar |
| `ui/map.js` | The village drawn in code: buildings, roads, stream, green, trees, night; walking and routes |
| `ui/game.js` | The game: start, walking, the clock, residents, talking, the incident loop, letters, repairs, sleep, saving |

```bash
npm test
```

```bash
npm run sim -- 84 8 mixed
```

`tools/icons.js` redraws the app icons. The harness plays five policies (attentive, lenient, harsh, unfair, absent) over twelve weeks.
