// Gear data: every kind of equipment, what its power gives, who can wield it, the slots it
// goes in, plus runes, consumables and the bag. The rules that use these tables live in
// js/inventory.js; balance gear here.
//
// An item in a bag or slot is { k, p, n, g?, r? }: its kind (a GEAR key), its power, its name,
// its grade (a GRADE key; common when missing) and an optional rune (see ENCHANT in data.js).
// ---------- equipment slots ----------
// Shown in this order in the Units screen's Equipment grid: [slot, label].
export const SLOTS = [
  ['head', 'Head'],
  ['shoulder', 'Shoulder'],
  ['chest', 'Chest'],
  ['gloves', 'Gloves'],
  ['pants', 'Pants'],
  ['boots', 'Boots'],
  ['belt', 'Belt'],
  ['necklace', 'Necklace'],
  ['ring1', 'Ring 1'],
  ['ring2', 'Ring 2'],
  ['brace1', 'Brace 1'],
  ['brace2', 'Brace 2'],
  ['main', 'Main hand'],
  ['off', 'Off hand'],
];

// ---------- gear kinds ----------
// e: icon. n: name (for items from before item types; drops take a type from BASES). grp: the wield group a weapon or
// shield belongs to (WIELD below says which weapons each class can use; gear with no grp, such as
// armor and jewelry, anyone can wear). hands: 2 takes the off hand too. slots: where it can go,
// first free one used. off: a one-handed weapon dual wielders may also put in the off hand.
// stat: what each point of power gives, rounded with rd ('round' by default, or 'ceil').
// (atk, hp, def, and regen: health that comes back every GEAR_REGEN.every seconds, fights included.)
// shot: for ranged weapons, the attack profile: shots per attack, hit (share of attack per
// shot), crit (extra critical chance), pierce (ignores monster armor). d: shown on the item.
// drop: how often it drops, relative to the other kinds (0 = never from loot).
/** @type {Record<string, GearKind>} */
export const GEAR = {
  weapon1h: {
    e: '🗡️',
    n: 'Blade',
    grp: '1h',
    slots: ['main'],
    off: true,
    stat: { atk: 1 },
    drop: 1,
  },
  weapon2h: {
    e: '🔨',
    n: 'Greatweapon',
    grp: '2h',
    hands: 2,
    slots: ['main'],
    stat: { atk: 1.6 },
    drop: 1,
  },
  shield: {
    e: '🛡️',
    n: 'Shield',
    grp: 'shield',
    slots: ['off'],
    stat: { def: 0.5, hp: 3 },
    rd: 'ceil',
    drop: 1,
  },
  // The four ranged weapons share one share of drops between them.
  bow: {
    e: '🏹',
    n: 'Bow',
    grp: 'ranged',
    hands: 2,
    slots: ['main'],
    stat: { atk: 1.6 },
    shot: { shots: 2, hit: 0.6 },
    d: 'Two quick shots per attack.',
    drop: 0.25,
  },
  longbow: {
    e: '🏹',
    n: 'Longbow',
    grp: 'ranged',
    hands: 2,
    slots: ['main'],
    stat: { atk: 1.8 },
    shot: { shots: 2, hit: 0.6, crit: 0.1 },
    d: 'Two shots per attack, +10% critical chance.',
    drop: 0.25,
  },
  hcrossbow: {
    e: '🎯',
    n: 'Heavy crossbow',
    grp: 'ranged',
    hands: 2,
    slots: ['main'],
    stat: { atk: 2 },
    shot: { shots: 1, hit: 1.2, pierce: 1 },
    d: 'One heavy bolt per attack that ignores armor.',
    drop: 0.25,
  },
  dcrossbow: {
    e: '🎯',
    n: 'Double crossbow',
    grp: 'ranged',
    hands: 2,
    slots: ['main'],
    stat: { atk: 1.4 },
    shot: { shots: 3, hit: 0.5 },
    d: 'Three lighter bolts per attack.',
    drop: 0.25,
  },
  chest: {
    e: '🥋',
    n: 'Chestplate',
    slots: ['chest'],
    stat: { hp: 4, def: 1 / 3 },
    rd: 'ceil',
    drop: 1,
  },
  pants: {
    e: '👖',
    n: 'Leggings',
    slots: ['pants'],
    stat: { hp: 4, def: 1 / 3 },
    rd: 'ceil',
    drop: 1,
  },
  shoulder: {
    e: '🦺',
    n: 'Pauldrons',
    slots: ['shoulder'],
    stat: { hp: 4, def: 1 / 3 },
    rd: 'ceil',
    drop: 1,
  },
  boots: {
    e: '🥾',
    n: 'Boots',
    slots: ['boots'],
    stat: { hp: 4, def: 1 / 3 },
    rd: 'ceil',
    drop: 1,
  },
  gloves: {
    e: '🧤',
    n: 'Gloves',
    slots: ['gloves'],
    stat: { hp: 4, def: 1 / 3 },
    rd: 'ceil',
    drop: 1,
  },
  head: { e: '🪖', n: 'Helm', slots: ['head'], stat: { hp: 4, def: 1 / 3 }, rd: 'ceil', drop: 1 },
  necklace: {
    e: '📿',
    n: 'Necklace',
    slots: ['necklace'],
    stat: { atk: 0.5, hp: 2 },
    rd: 'ceil',
    drop: 1,
  },
  ring: {
    e: '💍',
    n: 'Ring',
    slots: ['ring1', 'ring2'],
    stat: { atk: 0.5, hp: 2 },
    rd: 'ceil',
    drop: 1,
  },
  bracelet: {
    e: '🔗',
    n: 'Bracelet',
    slots: ['brace1', 'brace2'],
    stat: { atk: 0.5, hp: 2 },
    rd: 'ceil',
    drop: 1,
  },
  belt: { e: '➰', n: 'Belt', slots: ['belt'], stat: { hp: 4, def: 1 / 3 }, rd: 'ceil', drop: 1 },
};

// Every this many seconds each champion gets back the `regen` of the strongest such piece they wear
// (js/selfheal.js). Several do not add up: four together kept a tank at full health against the
// goblin warchief and two goblins.
export const GEAR_REGEN = { every: 5 };

// ---------- item types ----------
// The named items each gear kind comes as (a drop is "<quality> <n>", e.g. "Sturdy Chain shirt").
// k: its gear kind. stat / rd: replace the kind's (leave out to use the kind's). wt: armor
// weight ('light', 'medium' or 'heavy'; WIELD says who may wear each). drop: relative chance
// among the kind's types (1 when left out). d: one line about it.
//
// Armor's budget per point of power: light trades some health for attack, medium matches the
// plain kind, heavy adds health and defense (and only tanks wear it).
const LIGHT = { hp: 3, def: 0.25, atk: 0.25 },
  ROBE = { hp: 2, def: 0.2, atk: 0.5 },
  MEDIUM = { hp: 4, def: 1 / 3 },
  // Health that comes back, in place of attack and defense.
  RENEW = { hp: 1, regen: 0.3 },
  HEAVY = { hp: 5, def: 0.45 };
/** @type {Record<string, ItemBase>} */
export const BASES = {
  // One-handed weapons.
  sword: { k: 'weapon1h', n: 'Sword', d: 'A soldier’s plain blade.' },
  mace: { k: 'weapon1h', n: 'Mace', d: 'A flanged club favored by healers.' },
  axe: { k: 'weapon1h', n: 'Hand axe', d: 'Bites deep.' },
  spear: { k: 'weapon1h', n: 'Spear', d: 'Keeps foes at arm’s length.' },
  dagger: { k: 'weapon1h', n: 'Dagger', d: 'Quick and quiet.' },
  knuckles: { k: 'weapon1h', n: 'Knuckles', d: 'Iron for the fists.' },
  wand: { k: 'weapon1h', n: 'Wand', d: 'A focus for small magic.', drop: 0.5 },
  sickle: { k: 'weapon1h', n: 'Sickle', d: 'A curved hook for dirty work.', drop: 0.5 },
  // Two-handed weapons.
  greatsword: { k: 'weapon2h', n: 'Greatsword', d: 'A blade as tall as its wielder.' },
  warhammer: { k: 'weapon2h', n: 'Warhammer', d: 'Lands with a mighty thud.' },
  greataxe: { k: 'weapon2h', n: 'Greataxe', d: 'Huge, heavy and brutal.' },
  halberd: { k: 'weapon2h', n: 'Halberd', d: 'Axe head on a long pole.' },
  staff: { k: 'weapon2h', n: 'Staff', d: 'A mage’s focus, carved from old wood.' },
  bone_staff: { k: 'weapon2h', n: 'Bone staff', d: 'Hums with the voices of the dead.' },
  // Shields.
  buckler: {
    k: 'shield',
    n: 'Buckler',
    stat: { def: 0.4, hp: 2, atk: 0.15 },
    d: 'Small and light.',
  },
  kite_shield: { k: 'shield', n: 'Kite shield', d: 'The knight’s shield.' },
  tower_shield: {
    k: 'shield',
    n: 'Tower shield',
    stat: { def: 0.65, hp: 4 },
    d: 'A wall to hide behind.',
    drop: 0.6,
  },
  // Won only from the goblin that carries them (`loot` in js/monsters.js): `drop: 0` keeps them out of
  // all other loot. The owner's list, 27 December 2026; about as strong as other gear of their kind.
  goblin_dagger: {
    k: 'weapon1h',
    n: 'Goblin dagger',
    d: 'Chipped, crooked and still sharp.',
    drop: 0,
  },
  goblin_sword: {
    k: 'weapon1h',
    n: 'Goblin knight’s sword',
    d: 'Notched by better blades.',
    drop: 0,
  },
  spiked_club: {
    k: 'weapon1h',
    n: 'Spiked club',
    d: 'A log, eight spikes and no manners.',
    drop: 0,
  },
  goblin_bow: { k: 'bow', n: 'Goblin bow', d: 'Bone, sinew and spite.', drop: 0 },
  shaman_staff: {
    k: 'weapon2h',
    n: 'Shaman’s staff',
    d: 'The skull on top hums the chant.',
    drop: 0,
  },
  troll_maul: {
    k: 'weapon2h',
    n: 'Troll’s maul',
    d: 'Half a millstone on a tree trunk.',
    drop: 0,
  },
  chief_cleaver: {
    k: 'weapon2h',
    n: 'Warchief’s cleaver',
    stat: { atk: 1.75 },
    d: 'Hammered from a town’s gate. The goblins’ greatest prize.',
    drop: 0,
  },
  goblin_shield: {
    k: 'shield',
    n: 'Goblin knight’s shield',
    stat: { def: 0.6, hp: 2 },
    d: 'Spiked iron and old boards, won from its bearer.',
    drop: 0,
  },
  ragged_hood: {
    k: 'head',
    n: 'Ragged hood',
    wt: 'light',
    stat: LIGHT,
    d: 'Smells of goblin.',
    drop: 0,
  },
  blast_mask: {
    k: 'head',
    n: 'Blast mask',
    wt: 'medium',
    stat: MEDIUM,
    d: 'Worn by those who light fuses.',
    drop: 0,
  },
  chief_helm: {
    k: 'head',
    n: 'Warchief’s horned helm',
    wt: 'heavy',
    stat: HEAVY,
    d: 'Whoever wears it gives the orders.',
    drop: 0,
  },
  chief_pauldrons: {
    k: 'shoulder',
    n: 'Warchief’s shoulder pads',
    wt: 'heavy',
    stat: HEAVY,
    d: 'Iron plates, spikes and a strip of fur.',
    drop: 0,
  },
  ragged_wrap: {
    k: 'shoulder',
    n: 'Ragged shoulder wrap',
    wt: 'light',
    stat: LIGHT,
    d: 'Sackcloth, scraps and one small skull.',
    drop: 0,
  },
  ragged_legs: {
    k: 'pants',
    n: 'Ragged leg wraps',
    wt: 'light',
    stat: LIGHT,
    d: 'More patch than cloth.',
    drop: 0,
  },
  ragged_boots: {
    k: 'boots',
    n: 'Ragged boots',
    wt: 'light',
    stat: LIGHT,
    d: 'Bound tight, and quiet.',
    drop: 0,
  },
  ragged_belt: {
    k: 'belt',
    n: 'Ragged belt',
    stat: LIGHT,
    rd: 'ceil',
    d: 'Rope, an iron ring and a few bones.',
    drop: 0,
  },
  powder_guard: {
    k: 'shoulder',
    n: 'Powder shoulder guards',
    wt: 'medium',
    stat: MEDIUM,
    d: 'Black with soot.',
    drop: 0,
  },
  powder_legs: {
    k: 'pants',
    n: 'Powder leg guards',
    wt: 'medium',
    stat: MEDIUM,
    d: 'Quilted thick against the blast.',
    drop: 0,
  },
  powder_boots: {
    k: 'boots',
    n: 'Powder boots',
    wt: 'medium',
    stat: MEDIUM,
    d: 'Burnt at the toes.',
    drop: 0,
  },
  powder_belt: {
    k: 'belt',
    n: 'Powder belt',
    stat: MEDIUM,
    rd: 'ceil',
    d: 'The pots on it are empty. Mostly.',
    drop: 0,
  },
  chief_legs: {
    k: 'pants',
    n: 'Warchief’s leg guards',
    wt: 'heavy',
    stat: HEAVY,
    d: 'Iron over leather, with a spike at the knee.',
    drop: 0,
  },
  chief_boots: {
    k: 'boots',
    n: 'Warchief’s boots',
    wt: 'heavy',
    stat: HEAVY,
    d: 'Made for kicking goblins.',
    drop: 0,
  },
  chief_belt: {
    k: 'belt',
    n: 'Warchief’s belt',
    stat: HEAVY,
    rd: 'ceil',
    d: 'The buckle snarls.',
    drop: 0,
  },
  tooth_necklace: { k: 'necklace', n: 'Bone necklace', d: 'A kobold’s lucky teeth.', drop: 0 },
  // Head.
  wizard_hat: {
    k: 'head',
    n: 'Wizard hat',
    wt: 'light',
    stat: ROBE,
    d: 'Pointed, and proud of it.',
  },
  leather_cap: { k: 'head', n: 'Leather cap', wt: 'light', stat: LIGHT },
  chain_coif: { k: 'head', n: 'Chain coif', wt: 'medium', stat: MEDIUM },
  great_helm: { k: 'head', n: 'Great helm', wt: 'heavy', stat: HEAVY },
  // Shoulders.
  leather_mantle: { k: 'shoulder', n: 'Leather mantle', wt: 'light', stat: LIGHT },
  chain_pauldrons: { k: 'shoulder', n: 'Chain pauldrons', wt: 'medium', stat: MEDIUM },
  plate_pauldrons: { k: 'shoulder', n: 'Plate pauldrons', wt: 'heavy', stat: HEAVY },
  // Chest.
  robe: { k: 'chest', n: 'Robe', wt: 'light', stat: ROBE, d: 'Embroidered with runes.' },
  leather_jerkin: { k: 'chest', n: 'Leather jerkin', wt: 'light', stat: LIGHT },
  chain_shirt: { k: 'chest', n: 'Chain shirt', wt: 'medium', stat: MEDIUM },
  scale_mail: { k: 'chest', n: 'Scale mail', wt: 'medium', stat: MEDIUM },
  plate_cuirass: { k: 'chest', n: 'Plate cuirass', wt: 'heavy', stat: HEAVY },
  // Hands.
  leather_gloves: { k: 'gloves', n: 'Leather gloves', wt: 'light', stat: LIGHT },
  chain_gauntlets: { k: 'gloves', n: 'Chain gauntlets', wt: 'medium', stat: MEDIUM },
  plate_gauntlets: { k: 'gloves', n: 'Plate gauntlets', wt: 'heavy', stat: HEAVY },
  // Legs.
  cloth_trousers: { k: 'pants', n: 'Cloth trousers', wt: 'light', stat: ROBE },
  leather_leggings: { k: 'pants', n: 'Leather leggings', wt: 'light', stat: LIGHT },
  chain_leggings: { k: 'pants', n: 'Chain leggings', wt: 'medium', stat: MEDIUM },
  plate_greaves: { k: 'pants', n: 'Plate greaves', wt: 'heavy', stat: HEAVY },
  // Feet.
  soft_boots: { k: 'boots', n: 'Soft boots', wt: 'light', stat: LIGHT },
  studded_boots: { k: 'boots', n: 'Studded boots', wt: 'medium', stat: MEDIUM },
  plate_sabatons: { k: 'boots', n: 'Plate sabatons', wt: 'heavy', stat: HEAVY },
  // Belts (anyone may wear them).
  leather_belt: { k: 'belt', n: 'Leather belt', d: 'Holds everything together.' },
  sash: { k: 'belt', n: 'Silk sash', stat: LIGHT, d: 'Light and easy to move in.' },
  girdle_strength: {
    k: 'belt',
    n: 'Girdle of strength',
    stat: { atk: 0.5, hp: 2, def: 0.2 },
    rd: 'ceil',
    d: 'Its wearer hits harder.',
    drop: 0.6,
  },
  // Starter clothes: every new champion is summoned wearing one of each (STARTER_CLOTHES).
  // They never drop (drop: 0) and give very little: +1 health each, and the shirt +1 defense, at
  // their power (STARTER_P).
  cloth_shirt: {
    k: 'chest',
    n: 'Cloth shirt',
    wt: 'light',
    stat: { hp: 0.5, def: 0.5 },
    d: 'Plain homespun cloth.',
    drop: 0,
  },
  cloth_pants: {
    k: 'pants',
    n: 'Cloth pants',
    wt: 'light',
    stat: { hp: 0.5 },
    d: 'Plain homespun cloth.',
    drop: 0,
  },
  basic_shoes: { k: 'boots', n: 'Basic shoes', wt: 'light', stat: { hp: 0.5 }, drop: 0 },
  basic_gloves: { k: 'gloves', n: 'Basic gloves', wt: 'light', stat: { hp: 0.5 }, drop: 0 },
  basic_belt: { k: 'belt', n: 'Basic belt', stat: { hp: 0.5 }, drop: 0 },
  belt_fortitude: {
    k: 'belt',
    n: 'Belt of fortitude',
    stat: { hp: 5, def: 0.25 },
    rd: 'ceil',
    d: 'Its wearer shrugs off blows.',
    drop: 0.6,
  },
  belt_renewal: {
    k: 'belt',
    n: 'Belt of renewal',
    stat: RENEW,
    d: 'Woven with living vine.',
    drop: 0.6,
  },
  // Necklaces.
  talisman: { k: 'necklace', n: 'Talisman', d: 'A lucky charm on a cord.' },
  pendant_might: {
    k: 'necklace',
    n: 'Pendant of might',
    stat: { atk: 0.75, hp: 1 },
    rd: 'ceil',
    d: 'Favors strength over safety.',
  },
  amulet_health: {
    k: 'necklace',
    n: 'Amulet of health',
    stat: { atk: 0.25, hp: 3.5 },
    rd: 'ceil',
    d: 'Keeps its wearer on their feet.',
  },
  ward_charm: {
    k: 'necklace',
    n: 'Ward charm',
    stat: { def: 0.4, hp: 1.5 },
    rd: 'ceil',
    d: 'Softens every blow a little.',
  },
  pendant_renewal: {
    k: 'necklace',
    n: 'Pendant of renewal',
    stat: RENEW,
    d: 'A living leaf under glass.',
  },
  // Rings.
  signet_ring: { k: 'ring', n: 'Signet ring', d: 'Bears a forgotten house’s crest.' },
  band_strength: {
    k: 'ring',
    n: 'Band of strength',
    stat: { atk: 0.75, hp: 1 },
    rd: 'ceil',
  },
  ring_vitality: {
    k: 'ring',
    n: 'Ring of vitality',
    stat: { atk: 0.25, hp: 3.5 },
    rd: 'ceil',
  },
  ring_protection: {
    k: 'ring',
    n: 'Ring of protection',
    stat: { def: 0.4, hp: 1.5 },
    rd: 'ceil',
  },
  ring_renewal: {
    k: 'ring',
    n: 'Ring of renewal',
    stat: RENEW,
    d: 'Warm to the touch.',
  },
  // Bracelets.
  bangle: { k: 'bracelet', n: 'Bangle', d: 'Simple and well made.' },
  bracers_defense: {
    k: 'bracelet',
    n: 'Bracers of defense',
    stat: { def: 0.4, hp: 1.5 },
    rd: 'ceil',
  },
  bracelet_fury: {
    k: 'bracelet',
    n: 'Bracelet of fury',
    stat: { atk: 0.75, hp: 1 },
    rd: 'ceil',
  },
  charm_bracelet: {
    k: 'bracelet',
    n: 'Charm bracelet',
    stat: { atk: 0.25, hp: 3.5 },
    rd: 'ceil',
  },
};
// ---------- sets ----------
// Gear that belongs together. Whoever wears `some` of a set's pieces is stronger, and a little more with
// all of them (`all` instead of `some`, not on top): shares of their whole health and attack.
export const SET_SOME = 3;
/** @type {Record<string, GearSet>} */
export const SETS = {
  ragged: {
    n: 'Ragged set',
    pieces: ['ragged_hood', 'ragged_wrap', 'ragged_legs', 'ragged_boots', 'ragged_belt'],
    some: { hp: 0.03, atk: 0.03 },
    all: { hp: 0.05, atk: 0.05 },
  },
  powder: {
    n: 'Powder goblin’s set',
    pieces: ['blast_mask', 'powder_guard', 'powder_legs', 'powder_boots', 'powder_belt'],
    some: { atk: 0.05 },
    all: { atk: 0.08 },
  },
  chief: {
    n: 'Warchief’s set',
    pieces: ['chief_helm', 'chief_pauldrons', 'chief_legs', 'chief_boots', 'chief_belt'],
    some: { hp: 0.05 },
    all: { hp: 0.08 },
  },
};
// Armor weights, as shown on items.
export const ARMOR_WT = { light: 'Light armor', medium: 'Medium armor', heavy: 'Heavy armor' };

// ---------- who wields what ----------
// By class for damage dealers, by role for everyone else (the owner's list, 27 December 2026).
// w: the weapons and shields they can equip: item types (BASES) or, for bows and shields, whole
// gear kinds. armor: the armor weights they can wear. dual: may hold a second one-handed weapon
// in the off hand. start: the common, low-grade weapon they are summoned with: an item type
// (BASES) or, for weapons with no types, a gear kind; it is named "Worn <name>".
// startOff: the shield that comes with it: a tank starts with sword and shield (the owner, 31 December 2026).
/** @type {Record<string, Wield>} */
export const WIELD = {
  Archer: {
    w: ['bow', 'longbow', 'hcrossbow', 'dcrossbow'],
    armor: ['light', 'medium'],
    start: 'bow',
  },
  Mage: { w: ['staff', 'wand', 'shaman_staff'], armor: ['light'], start: 'staff' },
  Necromancer: {
    w: ['bone_staff', 'staff', 'shaman_staff'],
    armor: ['light'],
    start: 'bone_staff',
  },
  Brawler: {
    w: [
      'knuckles',
      'axe',
      'mace',
      'warhammer',
      'greataxe',
      'spiked_club',
      'troll_maul',
      'chief_cleaver',
    ],
    armor: ['light', 'medium'],
    dual: true,
    start: 'knuckles',
  },
  Assassin: {
    w: ['dagger', 'sword', 'goblin_dagger', 'goblin_sword'],
    armor: ['light'],
    dual: true,
    start: 'dagger',
  },
  tank: {
    w: [
      'sword',
      'axe',
      'mace',
      'spear',
      'greatsword',
      'warhammer',
      'greataxe',
      'halberd',
      'shield',
      'goblin_sword',
      'spiked_club',
      'troll_maul',
      'chief_cleaver',
    ],
    armor: ['light', 'medium', 'heavy'],
    start: 'sword',
    startOff: 'buckler',
  },
  healer: {
    w: ['mace', 'staff', 'wand', 'shaman_staff', 'shield'],
    armor: ['light', 'medium'],
    start: 'mace',
  },
  enhancer: { w: ['wand', 'staff', 'shaman_staff'], armor: ['light', 'medium'], start: 'wand' },
  sabotager: {
    w: ['sickle', 'dagger', 'spear', 'goblin_dagger'],
    armor: ['light'],
    start: 'sickle',
  },
};
// For a damage dealer whose class is not in WIELD.
/** @type {Wield} */
export const WIELD_DEFAULT = {
  w: ['sword', 'axe', 'mace', 'spear', 'dagger'],
  armor: ['light', 'medium'],
  start: 'sword',
};
// Power of the starting weapon and clothes: below anything the first dungeon level drops.
export const STARTER_P = 2;
// The clothes every new champion is summoned wearing: [slot, item type (BASES)].
export const STARTER_CLOTHES = [
  ['chest', 'cloth_shirt'],
  ['pants', 'cloth_pants'],
  ['boots', 'basic_shoes'],
  ['gloves', 'basic_gloves'],
  ['belt', 'basic_belt'],
];

// ---------- quality and grade ----------
// Quality: the word a drop is named with. A drop's power is 2 + dungeon level + its index here.
export const QUALITY = ['Worn', 'Sturdy', 'Fine', 'Runed', 'Gleaming'];
// Grade (rarity), from most to least common. n: shown name. col: its
// colour (item borders and names). mul: multiplies the item's stats. w: relative drop weight
// among the grades that can drop. from: the lowest dungeon level it can drop on (the smithy
// counts as level smithy level × 2 + half your deepest level).
//
// Chances on dungeon levels 1-2: 76% common, 24% uncommon. Levels 3-7 add rare (6%), levels
// 8-14 epic (about 1.6%), and from level 15 legendary (about 0.4%).
/** @type {Record<string, Grade>} */
export const GRADE = {
  common: { n: 'Common', col: '#9a9a9a', mul: 1, w: 70, from: 1 },
  uncommon: { n: 'Uncommon', col: '#3f9a5a', mul: 1.15, w: 22, from: 1 },
  rare: { n: 'Rare', col: '#3f7fd9', mul: 1.3, w: 6, from: 3 },
  epic: { n: 'Epic', col: '#9a4fd0', mul: 1.5, w: 1.6, from: 8 },
  legendary: { n: 'Legendary', col: '#e08a1e', mul: 1.8, w: 0.4, from: 15 },
};

// ---------- runes, consumables and the bag ----------
// Enchanting (Magic Tower wing). A rune adds a stat to the gear it is on (`per` × item power, or
// a flat share for spd/crit). A rune on a weapon also deals `weak` more damage to monsters that
// are weak to its element. Each try costs crystals and ore by item power and can fail: the chance
// is `base` + `perLv` per Arcane study level of the best apprentice, + `match` when that
// apprentice walks the rune's own elemental path. A failed try spends the cost; the gear is safe.
export const ENCHANT = {
  crystals: [100, 15],
  ore: [2, 0.25],
  base: 0.6,
  perLv: 0.03,
  match: 0.1,
  max: 0.95,
  weak: 0.25,
  rune: {
    fire: { stat: 'atk', per: 0.5, d: 'attack' },
    earth: { stat: 'def', per: 0.4, d: 'defense' },
    water: { stat: 'hp', per: 3, d: 'health' },
    wind: { stat: 'spd', flat: 0.04, d: 'move speed' },
    lightning: { stat: 'crit', flat: 0.03, d: 'critical chance' },
  },
};
// Potions: a costly second lifeline (the owner, 24 December 2026), and every amount about them.
// Healing and mana, each in three sizes, the smallest first; how they are brewed, packed and
// chosen is in js/potions.js. ('potion' and 'tonic' are the names from before there were sizes.)
// heal: share of max health. mana: mana restored.
// below: champions drink one this large by themselves only under this share of health.
// cost: what the Apothecary takes for one, all of it when the brewing is ordered. At the market's
//   prices (herbs 21, food 1.45) a Minor one comes to about 150 crystals, a Regular 400, a Large 1,000.
// hours: one brewer's work on it, at first. lv: the Apothecary's level it needs.
// find: how often a consumable found (won below the town, in its chests, on a walk) is this one.
const SIP = [
  { size: 'minor', cost: { herbs: 2, food: 1, crystals: 105 }, hours: 8, lv: 1, find: 20 },
  { size: 'regular', cost: { herbs: 5, food: 3, crystals: 290 }, hours: 24, lv: 2, find: 4.5 },
  { size: 'large', cost: { herbs: 12, food: 8, crystals: 735 }, hours: 60, lv: 4, find: 0.5 },
];
/** @type {Record<string, Potion>} */
export const POTION = {
  potionS: { e: '🧪', n: 'Minor healing potion', heal: 0.2, below: 0.3, ...SIP[0] },
  potion: { e: '🧪', n: 'Regular healing potion', heal: 0.4, below: 0.2, ...SIP[1] },
  potionL: { e: '🧪', n: 'Large healing potion', heal: 0.7, below: 0.1, ...SIP[2] },
  tonicS: { e: '🔮', n: 'Minor mana potion', mana: 30, ...SIP[0] },
  tonic: { e: '🔮', n: 'Regular mana potion', mana: 60, ...SIP[1] },
  tonicL: { e: '🔮', n: 'Large mana potion', mana: 120, ...SIP[2] },
};
export const BREW = { most: 5 }; // potions in one order
for (const P of Object.values(POTION))
  P.d = P.heal ? `Restores ${Math.round(P.heal * 100)}% of health.` : `Restores ${P.mana} mana.`;
// Consumables champions carry in their bags (10 slots, shared with gear) and use in battle: the
// potions, and others that are only found. ward: seconds of half damage. bomb: times the user's
// attack, to monsters within range.
/** @type {Record<string, Consumable>} */
export const CONSUMABLE = {
  ...POTION,
  stoneskin: {
    e: '🪨',
    n: 'Stoneskin draught',
    d: 'Halves damage taken for 8 seconds.',
    ward: 8,
    find: 25,
  },
  firebomb: {
    e: '💣',
    n: 'Fire flask',
    d: 'Thrown at the nearest monster: 3× attack damage to every monster close to it.',
    bomb: 3,
    range: 70,
    find: 25,
  },
};
export const BAG = {
  stack: 5, // items of one kind per bag slot
  cd: 1, // seconds between items for one champion
  autoAt: 0.3, // champions on auto drink their own potion below this share of health
  drop: 0.4, // chance a dungeon win also brings back a consumable (the raid brings 2)
};
