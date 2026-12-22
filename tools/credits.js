#!/usr/bin/env node
// Heedwell: writes CREDITS.md from the LPC character parts' own credit data (assets/lpc/parts.json, from the Universal LPC Spritesheet
// Character Generator's sheet definitions) and the tile atlases' attribution files.   node tools/credits.js
'use strict';
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), P = JSON.parse(fs.readFileSync(path.join(root, 'assets/lpc/parts.json'), 'utf8'));
const lines = ['# Credits', '',
  'Heedwell\'s village art is from the [Liberated Pixel Cup](https://lpc.opengameart.org/) (LPC) and the artists who built on it. It is used under the licences each artist chose, listed below: mostly [CC-BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), [CC-BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), [GPL 3.0](https://www.gnu.org/licenses/gpl-3.0.html), [OGA-BY 3.0](https://opengameart.org/content/oga-by-30-faq) and CC0. The art under `assets/lpc/` stays under those licences (share-alike where they require it). It has been recoloured and combined, but not otherwise changed.', '',
  'Heedwell\'s own code, and subbi\'s ported code and art, are separate from these.', '',
  '## Tiles', '',
  'The tile atlases in `assets/lpc/tiles/` (`terrain_atlas.png`, `base_out_atlas.png`, `build_atlas.png`, `obj_misk_atlas.png`) are the LPC Tile Atlas and Atlas 2, compiled from LPC entries and base assets. Their full attribution files sit beside them: [`Attribution-Atlas.txt`](assets/lpc/tiles/Attribution-Atlas.txt) and [`Attribution-Atlas2.txt`](assets/lpc/tiles/Attribution-Atlas2.txt). Artists include Lanea Zimmerman (Sharm), Stephen Challener (Redshrike), Charles Sanchez (CharlesGabriel), Manuel Riecke (MrBeast), Daniel Armstrong (HughSpectrum), Casper Nilsson, Daniel Eddeland, Johann Charlot, Skyler Robert Colladay, Barbara Rivera, Chris Phillips, Joshua Taylor, Leo Villeveygoux, Mark Weyer, Matthew Nash, Jonas Klinger and others named in those files. Licence: CC-BY-SA 3.0 or GPL 3.0, as the files set out.', '',
  '## Characters', '',
  'The character parts in `assets/lpc/chars/` come from the [Universal LPC Spritesheet Character Generator](https://github.com/LiberatedPixelCup/Universal-LPC-Spritesheet-Character-Generator), with these credits:', ''];
const seen = new Set();
for (const [k, e] of Object.entries(P)) {
  for (const c of e.credits || []) {
    const key = JSON.stringify([c.file, c.authors]); if (seen.has(key)) continue; seen.add(key);
    lines.push(`- **${e.name || k}** (\`${c.file}\`): ${(c.authors || []).join(', ')}. Licence: ${(c.licenses || []).join(', ')}.${(c.urls || []).length ? ' Sources: ' + c.urls.map(u => `<${u}>`).join(' ') : ''}${c.notes ? ' ' + c.notes.replace(/\s+/g, ' ').trim() : ''}`);
  }
}
lines.push('');
fs.writeFileSync(path.join(root, 'CREDITS.md'), lines.join('\n'));
console.log('CREDITS.md:', seen.size, 'credited parts');
