// Heedwell — bodies for the scene (birchwood's Starlight engine). Each resident is built from one of the engine's stock adult bodies,
// chosen by sex and build, with their height, colouring and clothes taken from their look in the cast (the same look the village
// sprite and portrait are drawn from). All adult builds.
(function (root) {
'use strict';
const A = Object.assign;
const num = c => parseInt(String(c).replace('#', ''), 16);
const HAIR = { curls: 'long', long: 'long', longbraid: 'ponytail', braid: 'ponytail', ponytail: 'ponytail', bob: 'long', chignon: 'buns', workbun: 'buns', cropped: 'short', short: 'short', tousled: 'short', curly: 'short' };

function spec(id) {
  const S = root.Starlight, c = root.HeedCast.CAST[id], L = c.look, f = c.sex === 'f', b = c.body || { h: 1.7, build: 0.5 };
  const base = f ? (b.build < 0.35 ? 'rin' : b.build > 0.6 ? 'aya' : 'kiko') : (b.build > 0.55 ? 'kenji' : 'haru');
  const m = S.clone(S.PRESETS[base]);
  A(m, { name: c.short, height: Math.round(b.h * 100), skin: num(L.skin), youth: 0.3 + (25 - c.age) * 0.03 });
  m.outfit = A({}, m.outfit, { hair: num(L.hair), hairStyle: HAIR[L.hairStyle] || (f ? 'long' : 'short') });
  if (m.outfit.hairStyle === 'ponytail') { m.outfit.scrunchie = num(L.ribbon || L.hair); m.outfit.bobbles = [num(L.ribbon || L.hair)]; }
  if (m.outfit.hairStyle !== 'buns') { delete m.outfit.clips; if (m.outfit.hairStyle !== 'ponytail') delete m.outfit.bobbles; }
  const w = m.wardrobe, top = num(L.top), bot = num(L.bottom);
  if (f) {
    A(w, {
      bra: A({}, w.bra, { name: 'Linen bodice', color: 0xece4d4 }),
      briefs: A({}, w.briefs, { name: 'Linen drawers', color: 0xece4d4 }),
      bottom: A({}, w.bottom, { name: 'Under-shorts', color: 0xe6dccb, legLen: 0.4 }),
      skirt: { kind: 'skirt', name: L.kind === 'dress' ? 'Dress, skirt' : 'Skirt', color: bot, above: 0.01, length: 0.3, flare: 0.04 },
      top: { kind: 'top', name: L.kind === 'dress' ? 'Dress, bodice' : 'Blouse', color: top, from: 'belly', sleeves: 0.9 },
      shoes: A({}, w.shoes, { name: 'Shoes', color: num(L.shoes) }) });
    delete w.briefs.thong;
    m.looks = { Underwear: ['bra', 'briefs'], Everyday: ['bra', 'briefs', 'bottom', 'skirt', 'top', 'shoes'] };
  } else {
    A(w, {
      briefs: A({}, w.briefs, { name: 'Linen drawers', color: 0xd9d2c0 }),
      bottom: A({}, w.bottom, { name: 'Breeches', color: bot, legLen: 2.0, lowerTo: 'ankle' }),
      top: A({}, w.top, { name: 'Shirt', color: top, from: 'hip', sleeves: 1.2 }),
      shoes: A({}, w.shoes, { name: 'Boots', color: num(L.shoes) }) });
    m.looks = { Underwear: ['briefs'], Everyday: ['briefs', 'bottom', 'top', 'shoes'] };
  }
  m.look = 'Everyday';
  return m;
}
// The player: birchwood's two keepers (a woman in her forties; a man in his forties).
function keeper(k) { const B = root.FairyShoeBodies; return B ? B.keeper(k) : null; }
root.HeedBodies = { spec, keeper };
})(window);
