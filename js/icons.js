// The game's icons: small pictures in assets/icons/, each under a plain name, kept in two lists:
// - spells: a spell's own picture, for its button and the skills list (a spell's `icon` in
//   skills.js). None yet: spells show an emoji until they have one.
// - effects: what a spell leaves on the one it works on, shown on their portrait while it lasts
//   (a spell's `effect` in skills.js). Several spells may share one effect.
// To add one: put a small WebP (about 128 pixels across) in assets/icons/spells/ or
// assets/icons/effects/, add its name to that list, and name it on the spell. The single-file
// build carries every picture listed here.
export const ICONS = {
  /** @type {Record<string, string>} */
  spells: {},
  /** @type {Record<string, string>} */
  effects: {
    // A glowing leaf in green and gold light (the owner's picture, its dark parts see-through).
    // On a champion's portrait while a heal-over-time spell heals them.
    'heal-over-time': 'assets/icons/effects/heal-over-time.webp',
  },
};
