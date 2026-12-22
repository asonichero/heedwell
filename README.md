# Heedwell

A Stardew-like village game, installable as a web app with no build step, built on the
[subbi](https://github.com/asonichero/subbi) engine. You own the remote village of Heedwell; its residents are
fairytale and nursery-rhyme protagonists, all adults, who came for accountability and growth. 18+ only.

The design brief is [`docs/design.md`](docs/design.md).

## Where it stands

Milestone 2, the headless engine, is in place: no screens yet. Each file in `js/` works from a `<script>` tag or from Node.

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

```bash
npm test
```

```bash
npm run sim -- 84 8 mixed
```

The harness plays five policies (attentive, lenient, harsh, unfair, absent) over twelve weeks.
