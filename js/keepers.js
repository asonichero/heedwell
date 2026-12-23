// Heedwell — the player's own body in the scene: birchwood's two keepers, copied unchanged (Starlight presets; see CREDITS).
(function (root) {
'use strict';
const S = root.Starlight;
const A = Object.assign;
const KEEPERS = {
  a: { name: 'Mother Hubbard', label: 'Mother Hubbard: a woman in her forties, in jeans and a plum tank', make: () => {
    const m = S.clone(S.PRESETS.aya);
    A(m, { name: 'Mother Hubbard', height: 165, legs: 1.0, shoulders: 37, bust: 95, underbust: 78, cup: 4, waist: 72, hip: 103, glutes: 1.3, neck: 30, arm: 29, forearm: 23, wrist: 15, thigh: 57, knee: 37, calf: 35, ankle: 21,
      skin: 0xe6c6a8, youth: 0.05, brow: 0.3, lips: 0.95, cheeks: 0.9, jaw: 0.97,
      outfit: { hair: 0x6a5a52, hairStyle: 'ponytail', ponyDrop: 0.045, scrunchie: 0x3c2a38, bobbles: [0x3c2a38] },   // brown going to silver; tied at the base of the skull
      expr: { browInner: -0.1, browOuter: -0.05, mouthL: 0.1, mouthR: 0.1, lidUpper: -0.1, saccade: 0.15, contact: 0.85, blink: 0.7 } });
    m.moods = { effort: { browInner: 0.05, browFurrow: 0.5, lidUpper: -0.3, squint: 0.4, mouthL: -0.2, mouthR: -0.2 }, enjoyment: { browOuter: 0.05, squint: 0.2, mouthL: 0.4, mouthR: 0.4 } };
    m.wardrobe = {
      bra: { kind: 'bra', name: 'Plain bodice', color: 0xe9e2d4, style: 'classic' },
      briefs: { kind: 'briefs', name: 'Cotton drawers', color: 0xe9e2d4, rise: 0.7, side: 1.0, back: 'brief', backCurve: 0.5 },
      // (the plum dress, a bodice and a long skirt, is set aside: a disciplinarian's skirt does not agree with the furniture)
      bottom: { kind: 'bottom', name: 'Jeans', color: 0x547085, legLen: 2.0, lowerTo: 'calf' },
      top: { kind: 'top', name: 'Plum tank', color: 0x5c3a56, from: 'hip', sleeves: 0.25 },
      shoes: { kind: 'shoes', name: 'Black buckled shoes', color: 0x1c1618 },
    };
    m.looks = { Underwear: ['bra', 'briefs'], Everyday: ['bra', 'briefs', 'bottom', 'top', 'shoes'] }; m.look = 'Everyday';
    return m;
  } },
  b: { name: 'The Huntsman', label: 'The Huntsman: a man in his forties, in a white shirt and brown breeches', make: () => {
    const m = S.clone(S.PRESETS.kenji);
    A(m, { name: 'The Huntsman', height: 182, legs: 1.0, shoulders: 46, bust: 104, underbust: 96, waist: 86, hip: 98, neck: 39, arm: 34, forearm: 28, wrist: 17.5, thigh: 58, knee: 39, calf: 37, ankle: 23.5, glutes: 1.3,
      skin: 0xdcb48e, youth: 0.0, brow: 0.35, nose: 1.15, lips: 0.88,
      outfit: { hair: 0x4e4640, hairStyle: 'short' },   // dark, gone grey at the edges
      expr: { gazeX: 0.05, gazeY: 0.05, squint: 0.3, lidUpper: -0.2, browInner: 0.0, mouthL: -0.03, mouthR: -0.03, saccade: 0.2, contact: 0.8, blink: 0.7 } });
    m.wardrobe = {
      briefs: { kind: 'briefs', name: 'Linen drawers', color: 0xd9d2c0, rise: 0.7, leg: 0.12 },
      bottom: { kind: 'bottom', name: 'Brown breeches', color: 0x5a4128, legLen: 2.0, lowerTo: 'ankle', belt: { color: 0x3a2616, buckle: 0xb8aa80 } },
      top: { kind: 'top', name: 'White linen shirt', color: 0xf0ece2, from: 'belly', sleeves: 1.5, neck: 'v', collar: true, placket: true, cuffs: true, buttons: 0xd8d0bc },
      shoes: { kind: 'shoes', name: 'Hunting boots', color: 0x2a1d14 },
    };
    m.looks = { Underwear: ['briefs'], Everyday: ['briefs', 'bottom', 'top', 'shoes'] }; m.look = 'Everyday';
    return m;
  } },
};

root.FairyShoeBodies = { KEEPERS, keeper: k => (KEEPERS[k] || KEEPERS.a).make() };
})(window);
