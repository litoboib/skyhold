// The game's icons: small pictures in assets/icons/, each under a plain name, in four lists:
// - spells: a spell's own picture, for its button and the skills list (a spell's `icon` in
//   skills.js, or PAINTED in skillart.js); the rest show their drawing there.
// - buffs: something helpful working on a champion (a heal over time, a party skill, a shield),
//   shown on the right of their portrait, outlined green, while it lasts (a spell's `buff` and
//   BUFF_ICON in skills.js).
// - debuffs: something harmful on a champion (a bleed, poison...), on the left of their
//   portrait, outlined red (an ailment's `icon` in AILMENTS, js/monsters.js).
// - curses: harmful dark magic on a champion, shown like debuffs (weakness...).
// To add one: put a small WebP (about 128 pixels across) in the folder of its list
// (assets/icons/spells/, buffs/, debuffs/ or curses/), add its name to that list, and name it
// where it is used. The single-file build carries every picture listed here.
export const ICONS = {
  /** @type {Record<string, string>} */
  spells: {
    // The Guardian's roar: a bearded man shouting (the owner's picture, 31 December 2026).
    taunt: 'assets/icons/spells/taunt.webp',
    // Shield Bash: a red shield with a golden sun, striking sparks (the owner's picture, 31 December 2026).
    'shield-bash': 'assets/icons/spells/shield-bash.webp',
    // The Guardian's other three and their attack (the owner's pictures, the same day): a sword's
    // burning sweep, three shields under a blue arrow, a kneeling man in green light, a sword in a
    // steel fist. (160 pixels across here; Godot has its own larger copies, godot/ui/icons/skills/.)
    'sweeping-slash': 'assets/icons/spells/sweeping-slash.webp',
    'shield-wall': 'assets/icons/spells/shield-wall.webp',
    'second-wind': 'assets/icons/spells/second-wind.webp',
    'guardian-strike': 'assets/icons/spells/guardian-strike.webp',
  },
  /** @type {Record<string, string>} */
  buffs: {
    // A glowing leaf in green and gold light (the owner's picture, its dark parts see-through).
    'heal-over-time': 'assets/icons/buffs/heal-over-time.webp',
    // The enhancers' party skills and the tank's Shield Wall (BUFF_ICON in skills.js); simple
    // stand-ins drawn by Claude: a flame, a lightning bolt, a blue shield with a cross, an eye,
    // a gleaming blade, an arrow through armor, a glowing bubble and a tower shield.
    fury: 'assets/icons/buffs/fury.webp',
    haste: 'assets/icons/buffs/haste.webp',
    ward: 'assets/icons/buffs/ward.webp',
    focus: 'assets/icons/buffs/focus.webp',
    edge: 'assets/icons/buffs/edge.webp',
    pierce: 'assets/icons/buffs/pierce.webp',
    shield: 'assets/icons/buffs/shield.webp',
    'shield-wall': 'assets/icons/buffs/shield-wall.webp',
    // Health of their own coming back (js/selfheal.js), drawn by Claude: a green heart in a gust
    // of air, and a drop of blood under two fangs.
    'second-wind': 'assets/icons/buffs/second-wind.webp',
    'blood-thirst': 'assets/icons/buffs/blood-thirst.webp',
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
