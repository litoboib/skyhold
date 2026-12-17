// Gear data: every kind of equipment, what its power gives, who can wield it, the slots it
// goes in, plus runes, consumables and the bag. The rules that use these tables live in
// js/inventory.js; balance gear here.
//
// An item in a bag or slot is { k, p, n, g?, r? }: its kind (a GEAR key), its power, its name,
// its grade (a GRADE key; common when missing) and an optional rune (see ENCHANT in data.js).

// ---------- equipment slots ----------
// Shown in this order in the Units screen's Equipment grid: [slot, label].
const SLOTS = [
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
// e: icon. n: base name (drops are named "<quality> <n>"). grp: the wield group a weapon or
// shield belongs to (WIELD below says which groups each class can use; gear with no grp, such as
// armor and jewelry, anyone can wear). hands: 2 takes the off hand too. slots: where it can go,
// first free one used. off: a one-handed weapon dual wielders may also put in the off hand.
// stat: what each point of power gives, rounded with rd ('round' by default, or 'ceil').
// shot: for ranged weapons, the attack profile: shots per attack, hit (share of attack per
// shot), crit (extra critical chance), pierce (ignores monster armor). d: shown on the item.
// drop: how often it drops, relative to the other kinds (0 = never from loot).
const GEAR = {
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

// ---------- who wields what ----------
// By class for damage dealers, by role for everyone else. g: the weapon groups (GEAR grp) they
// can equip. dual: may hold a second one-handed weapon in the off hand. start: the common,
// low-grade weapon they are summoned with, [gear kind, name].
const WIELD = {
  Archer: { g: ['ranged'], start: ['bow', 'Worn Bow'] },
  Mage: { g: ['2h'], start: ['weapon2h', 'Worn Staff'] },
  Necromancer: { g: ['2h'], start: ['weapon2h', 'Worn Bone Staff'] },
  Brawler: { g: ['1h', '2h'], dual: true, start: ['weapon1h', 'Worn Knuckles'] },
  Assassin: { g: ['1h'], dual: true, start: ['weapon1h', 'Worn Dagger'] },
  tank: { g: ['1h', '2h', 'shield'], start: ['weapon1h', 'Worn Sword'] },
  healer: { g: ['1h', '2h', 'shield'], start: ['weapon1h', 'Worn Mace'] },
  enhancer: { g: ['1h', '2h'], start: ['weapon1h', 'Worn Wand'] },
  sabotager: { g: ['1h', '2h'], start: ['weapon1h', 'Worn Sickle'] },
};
// For a damage dealer whose class is not in WIELD.
const WIELD_DEFAULT = { g: ['1h'], start: ['weapon1h', 'Worn Blade'] };
// Power of the starting weapon: below anything the first dungeon level drops.
const STARTER_P = 2;

// ---------- quality and grade ----------
// Quality: the word a drop is named with. A drop's power is 2 + dungeon level + its index here.
const QUALITY = ['Worn', 'Sturdy', 'Fine', 'Runed', 'Gleaming'];
// Grade (rarity). n: shown name. col: its colour. mul: multiplies the item's stats. w: relative
// drop weight, from: lowest dungeon level it can drop on. Only common exists for now; add rarer
// grades here (for example rare: { n: 'Rare', col: '#4f8fe0', mul: 1.25, w: 0.1, from: 5 }).
const GRADE = {
  common: { n: 'Common', col: '#9a9a9a', mul: 1, w: 1, from: 1 },
};

// ---------- runes, consumables and the bag ----------
// Enchanting (Magic Tower wing). A rune adds a stat to the gear it is on (`per` × item power, or
// a flat share for spd/crit). A rune on a weapon also deals `weak` more damage to monsters that
// are weak to its element. Each try costs gold and ore by item power and can fail: the chance
// is `base` + `perLv` per Arcane study level of the best apprentice, + `match` when that
// apprentice walks the rune's own elemental path. A failed try spends the cost; the gear is safe.
const ENCHANT = {
  gold: [20, 3],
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
// Consumables champions carry in their bags (10 slots, shared with gear) and use in battle:
// tap a champion, then Bag. Potions come from the brewery: pack them in the Units screen.
// The others drop from dungeon wins. heal: share of max health. mana: mana restored.
// ward: seconds of half damage. bomb: times the user's attack, to monsters within range.
const CONSUMABLE = {
  potion: { e: '🧪', n: 'Healing potion', d: 'Restores 40% of health.', heal: 0.4 },
  tonic: { e: '🔮', n: 'Mana tonic', d: 'Restores 60 mana.', mana: 60 },
  stoneskin: { e: '🪨', n: 'Stoneskin draught', d: 'Halves damage taken for 8 seconds.', ward: 8 },
  firebomb: {
    e: '💣',
    n: 'Fire flask',
    d: 'Thrown at the nearest monster: 3× attack damage to every monster close to it.',
    bomb: 3,
    range: 70,
  },
};
const BAG = {
  stack: 5, // items of one kind per bag slot
  cd: 1, // seconds between items for one champion
  autoAt: 0.3, // champions on auto drink their own potion below this share of health
  drop: 0.4, // chance a dungeon win also brings back a consumable (the raid brings 2)
};
