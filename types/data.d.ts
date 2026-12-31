// The shapes of the game's main tables, for the type check (npm run types). Each table is marked
// with its shape in its own file (a JSDoc @type comment), so a misspelled or missing field in a
// table, or in code that reads one, is reported.

type Element3 = 'fire' | 'water' | 'earth' | 'wind' | 'lightning';
/** regen: health back every GEAR_REGEN.every seconds. */
type Stats = { atk?: number; hp?: number; def?: number; regen?: number };
type ArmorWeight = 'light' | 'medium' | 'heavy';

/** A gear kind (GEAR in js/gear.js). */
interface GearKind {
  e: string;
  n: string;
  grp?: string;
  hands?: number;
  slots: string[];
  off?: boolean;
  stat: Stats;
  rd?: 'ceil';
  /** Ranged weapons: shots per attack, their hit share, and extras. */
  shot?: { shots: number; hit: number; crit?: number; pierce?: number };
  d?: string;
  drop?: number;
}
/** Something a champion uses up in battle (CONSUMABLE in js/gear.js). */
interface Consumable {
  e: string;
  n: string;
  d?: string;
  heal?: number;
  mana?: number;
  ward?: number;
  bomb?: number;
  range?: number;
  find: number;
}
/** A potion (POTION in js/gear.js, which says what each amount is). */
interface Potion extends Consumable {
  size: string;
  below?: number;
  cost: Record<string, number>;
  hours: number;
  lv: number;
}
/** A named item type (BASES in js/gear.js). */
interface ItemBase {
  k: string;
  n: string;
  d?: string;
  stat?: Stats;
  rd?: 'ceil';
  wt?: ArmorWeight;
  w?: number;
  drop?: number;
}
/** Pieces that belong together (SETS in js/gear.js). */
interface GearSet {
  n: string;
  pieces: string[];
  some: { hp?: number; atk?: number };
  all: { hp?: number; atk?: number };
}
/** Who can wield and wear what (WIELD in js/gear.js). */
interface Wield {
  /** Item types (BASES) or whole gear kinds. */
  w: string[];
  armor: ArmorWeight[];
  dual?: boolean;
  start: string;
  startOff?: string;
}
/** A rarity grade (GRADE in js/gear.js). */
interface Grade {
  n: string;
  col: string;
  mul: number;
  w: number;
  from: number;
}
/** An item in a slot, bag or stash: kind, power, name, type, grade, rune. */
interface Item {
  k: string;
  p: number;
  n: string;
  b?: string;
  g?: string;
  r?: string;
  q?: number;
}

/** How a monster looks in 3D. */
interface MonsterLook {
  body?: string;
  skin?: string;
  s?: number;
  /** How much wider than its body is made (a stand-in for a broad monster). */
  wide?: number;
  /** Its own model (js/packs.js), and how tall it stands (a champion is 1.15). */
  pack?: string;
  tall?: number;
  tint?: number[];
  bone?: number;
  ghost?: number;
  /** a four-legged beast (js/beast3d.js), and how it differs from a plain wolf */
  wolf?: number;
  beast?: BeastLook;
}
/** The shape and colours of a four-legged beast. Leave out what is as on a plain wolf. */
interface BeastLook {
  /** drawn this much larger or smaller (the rules know nothing of it) */
  size?: number;
  /** how heavy the body and legs, how thick the ruff, how large the ears, how long the snout and the tail, how bushy the tail: 1 on a wolf */
  bulk?: number;
  ruff?: number;
  ears?: number;
  snout?: number;
  tail?: number;
  brush?: number;
  /** hair standing up along the back: 0 on a wolf */
  crest?: number;
  /** how much lower the hips are than the shoulders, how much longer the legs, how much higher the head (3D units): 0 on a wolf */
  slope?: number;
  legs?: number;
  neck?: number;
  /** darker bands over the flanks */
  stripes?: number;
  /** dark legs, not pale ones */
  socks?: boolean;
  /** colours: the coat (else the kind's col), along the back, the belly and muzzle, the eyes */
  coat?: string;
  back?: string;
  belly?: string;
  eyes?: string;
  /** colours of what only some have: thorns, antlers, embers in the crest and a glow over all of it */
  thorns?: string;
  antlers?: string;
  ember?: string;
}
type MonsterDraw = 'ears' | 'tusks' | 'wolf' | 'bones' | 'ghost';
/** A monster family (FAMILY in js/monsters.js). */
interface Family {
  n: string;
  e: string;
  weak: Element3;
  resist: Element3;
  col: string;
  fx: string;
  draw: MonsterDraw;
  look: MonsterLook;
  spd: number;
  cd: number;
  hp: number;
  atk: number;
  /** Agility: points of ranged accuracy it dodges. */
  agi: number;
  size?: number;
  boss: string;
  /** the kind of its mini boss */
  mini?: string;
  roster: [string, number][];
}
/** A kind of monster (MONSTER in js/monsters.js): multipliers on its family's numbers. */
interface Monster {
  n: string;
  e: string;
  d: string;
  hp?: number;
  atk?: number;
  def?: number;
  /** Agility, replacing the family's. */
  agi?: number;
  spd?: number;
  cd?: number;
  rng?: number;
  shot?: 'arrow' | 'bolt';
  /** The colour of its shots. */
  sc?: string;
  size?: number;
  col?: string;
  draw?: MonsterDraw;
  look?: MonsterLook;
  /** A harmful effect its hits may leave (AILMENTS) and the chance per hit. */
  inflict?: [string, number];
  /** What only this kind does (js/raidcasts.js). */
  trick?: 'chant' | 'fuse' | 'shield' | 'snare' | 'aim' | 'troll' | 'chief';
  /** Its own loot table: item types (BASES), or any piece of a set (SETS), it may leave as it falls, and the chance (0 to 1) of each. */
  loot?: { b?: string; set?: string; p: number }[];
  /** In the goblin town it leaves at least this many pieces, ordinary ones where its table gave none. */
  pieces?: number;
  /** How often one of those is a piece of one of these sets instead. */
  hoard?: { sets: string[]; p: number };
}
/** A harmful effect a monster leaves on a champion (AILMENTS in js/monsters.js). */
interface Ailment {
  n: string;
  kind: 'debuff' | 'curse';
  icon: string;
  /** dot: health lost every second; slow: moves and attacks slower; weak: hits do less */
  eff: 'dot' | 'slow' | 'weak';
  dur: number;
  pow: number;
  d: string;
}
/** Which family lives from which dungeon level, and its relic (DEPTHS in js/monsters.js). */
interface Depth {
  from: number;
  fam: string;
  relic: [string, string, string];
}

/** An ingredient (INGREDIENTS in js/ingredients.js). */
interface Ingredient {
  n: string;
  e: string;
  by: 'forage' | 'wood' | 'mine' | 'hunt' | 'farm';
  land?: 'forest' | 'cave' | 'plains';
  season?: ('Spring' | 'Summer' | 'Autumn' | 'Winter')[];
  w: number;
  use: ('cook' | 'brew' | 'craft')[];
  d: string;
}

/** A town job (JOB in js/jobtables.js). */
interface Job {
  /** what the worker is called, and their icon */
  t: string;
  e: string;
  info: string;
  /** steady work: how much of `res` a full day of work brings in, whatever the level or worker */
  steady?: number;
  res?: string;
  /** the most workers, if fewer than the building's level would allow */
  max?: number;
  /** how the Workers screen words the output per hour (or day), and what was made so far */
  rate: { x?: number; dec?: number; unit?: string; text?: string };
  made: { floor?: boolean; unit?: string };
}
