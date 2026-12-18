// The game's icons: small pictures in assets/icons/, each under a plain name, in four lists:
// - spells: a spell's own picture, for its button and the skills list (a spell's `icon` in
//   skills.js). None yet: spells show an emoji until they have one.
// - buffs: something helpful working on a champion (a heal over time...), shown on the right of
//   their portrait, outlined green, while it lasts (a spell's `buff` in skills.js).
// - debuffs: something harmful on a champion (a bleed, poison...), on the left of their
//   portrait, outlined red (an ailment's `icon` in AILMENTS, js/monsters.js).
// - curses: harmful dark magic on a champion, shown like debuffs (weakness...).
// To add one: put a small WebP (about 128 pixels across) in the folder of its list
// (assets/icons/spells/, buffs/, debuffs/ or curses/), add its name to that list, and name it
// where it is used. The single-file build carries every picture listed here.
export const ICONS = {
  /** @type {Record<string, string>} */
  spells: {},
  /** @type {Record<string, string>} */
  buffs: {
    // A glowing leaf in green and gold light (the owner's picture, its dark parts see-through).
    'heal-over-time': 'assets/icons/buffs/heal-over-time.webp',
  },
  /** @type {Record<string, string>} */
  debuffs: {
    // Drops of blood (a stand-in, drawn by Claude: replace the file to change it).
    bleed: 'assets/icons/debuffs/bleed.webp',
    // A green drop of poison (a stand-in, drawn by Claude).
    poison: 'assets/icons/debuffs/poison.webp',
    // A frosty snowflake: chilled, slowed (a stand-in, drawn by Claude).
    chill: 'assets/icons/debuffs/chill.webp',
  },
  /** @type {Record<string, string>} */
  curses: {
    // A pale sword on a dark purple glow: weakened (a stand-in, drawn by Claude).
    weakness: 'assets/icons/curses/weakness.webp',
  },
};
