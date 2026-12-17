// Static game data: roles, classes, buildings, skills, items, skins, jobs, weather tables, relics, personalities, legends.
const RI = { tank: '🛡️', healer: '💚', damage: '⚔️', enhancer: '✨', sabotager: '☠️' };
const BASE = {
  tank: { hp: 120, atk: 6, def: 3 },
  healer: { hp: 70, atk: 4, def: 1 },
  damage: { hp: 60, atk: 14, def: 1 },
  enhancer: { hp: 65, atk: 4, def: 1 },
  sabotager: { hp: 60, atk: 7, def: 1 },
};
// Base stat multiplier for each star tier (index = stars). Summoned high stars are far stronger.
const STAR = [0, 1, 1.6, 2.6, 4.2, 7, 11],
  MULT = [0.9, 1, 1.1, 1.22, 1.4];
// Champion levels come only from climbing: each new dungeon level a champion clears in a
// victory raises them one level, up to MAX_LV. Each level adds LV_BONUS to base stats.
const MAX_LV = 100,
  LV_BONUS = 0.05;
// Summon odds in percent. `base` splits whatever the unlocked high stars leave over.
// A `high` row joins the odds once dungeon level `at` is unlocked.
const SUMMON_ODDS = {
  base: [
    [1, 60],
    [2, 30],
    [3, 10],
  ],
  high: [
    { star: 4, at: 45, pct: 5 },
    { star: 5, at: 70, pct: 1 },
    { star: 6, at: 90, pct: 0.2 },
  ],
};
const SYL1 = [
    'Bran',
    'Isol',
    'Kest',
    'Mar',
    'Odr',
    'Til',
    'Vex',
    'Yar',
    'Cael',
    'Dun',
    'Fenn',
    'Hal',
    'Lir',
    'Nox',
    'Per',
    'Sor',
    'Wren',
    'Ash',
    'Bryn',
    'Gar',
  ],
  SYL2 = ['a', 'en', 'ic', 'is', 'or', 'wyn', 'el', 'ar', 'ik', 'ine'];
const MON = ['Goblins', 'Wolves', 'Skeletons', 'Orcs', 'Wraiths'];
const BLD = {
  forge: { e: '⚒️', n: 'Forge', d: '+6% attack per level', c: { wood: 20, stone: 10 } },
  barracks: { e: '🛖', n: 'Barracks', d: '+6% health per level', c: { wood: 20, stone: 10 } },
  workshop: {
    e: '🧰',
    n: 'Workshop',
    d: '+10% loot per level',
    c: { wood: 20, stone: 10, gold: 15 },
  },
  farm: {
    e: '🌾',
    n: 'Farm',
    d: 'Farmers grow food for the lodge kitchen',
    c: { wood: 15, stone: 5 },
  },
  smithy: {
    e: '🔨',
    n: 'Smithy',
    d: 'Blacksmiths forge gear from ore and wood',
    c: { wood: 30, stone: 25, gold: 10 },
  },
  apoth: {
    e: '⚗️',
    n: 'Apothecary',
    d: 'Brewers make healing potions from herbs',
    c: { wood: 25, stone: 10, gold: 20 },
  },
  watch: {
    e: '🗼',
    n: 'Watchtower',
    d: 'Adds 2 guard posts and 4% break defense per level',
    c: { wood: 30, stone: 30 },
  },
  memorial: {
    e: '🕯️',
    n: 'Memorial',
    d: 'Honors the fallen. Grieving champions recover faster and regain courage',
    c: { wood: 10, stone: 40, gold: 10 },
  },
  tower: {
    e: '🔮',
    n: 'Magic Tower',
    d: 'Reserve mages study arcane lore here. New wings open as the tower grows',
    c: { wood: 60, stone: 80, gold: 60 },
  },
};
const CLASSES = ['Archer', 'Mage', 'Brawler', 'Assassin', 'Necromancer'],
  CLS = {
    Archer: { hp: 0.9, atk: 0.95, def: 0 },
    Mage: { hp: 0.8, atk: 1.15, def: 0 },
    Necromancer: { hp: 0.85, atk: 1, def: 0 },
    Brawler: { hp: 1.4, atk: 0.9, def: 2 },
    Assassin: { hp: 0.75, atk: 1.1, def: 0 },
  };
const ELS = {
  fire: { e: '🔥', n: 'Fire' },
  water: { e: '💧', n: 'Water' },
  earth: { e: '⛰️', n: 'Earth' },
  wind: { e: '🌪️', n: 'Wind' },
  lightning: { e: '🌩️', n: 'Lightning' },
};
const MWEAK = {
  Goblins: ['fire', 'earth'],
  Wolves: ['lightning', 'wind'],
  Skeletons: ['earth', 'lightning'],
  Orcs: ['water', 'fire'],
  Wraiths: ['wind', 'water'],
};
const SKILLS = {
  enhancer: ['Vigor', 'Fury', 'Haste', 'Ward', 'Focus', 'Edge', 'Pierce'],
  sabotager: ['Slow', 'Hex', 'Silence', 'Wither'],
};
const DESC = {
  Vigor: 'Shields the team with bonus health.',
  Fury: 'Raises team attack by 30%.',
  Haste: 'Gives the team a chance to attack twice.',
  Ward: 'Reduces damage taken by 30%.',
  Focus: 'Improves team accuracy.',
  Edge: 'Raises team crit chance and crit damage.',
  Pierce: 'Team attacks ignore enemy armor.',
  Slow: 'Enemies attack less often.',
  Hex: 'Enemies miss more often.',
  Silence: 'Enemies cannot use heavy strikes.',
  Wither: 'Enemies cannot regenerate health.',
  Archer:
    'Fires quick shots and rarely misses. Bows, longbows and crossbows each shoot differently.',
  Mage: 'Ignores armor and splashes nearby enemies.',
  Brawler: 'Very sturdy, with extra health and armor.',
  Assassin: 'High crit chance, strikes the weakest enemy first.',
  Necromancer:
    'A dark mage. Ignores armor and raises fallen enemies as skeleton minions that fight for the team and soak up hits.',
};
const ROLED = {
  tank: 'Draws enemy attacks and protects the team.',
  healer: 'Heals the weakest ally each round.',
};
const ROLE = {
  tank: 'Tank',
  healer: 'Healer',
  damage: 'Damage dealer',
  enhancer: 'Enhancer',
  sabotager: 'Sabotager',
};
const KIND = {
  weapon1h: ['🗡️', 'Blade'],
  weapon2h: ['🔨', 'Greatweapon'],
  shield: ['🛡️', 'Shield'],
  bow: ['🏹', 'Bow'],
  longbow: ['🏹', 'Longbow'],
  hcrossbow: ['🎯', 'Heavy crossbow'],
  dcrossbow: ['🎯', 'Double crossbow'],
  chest: ['🥋', 'Chestplate'],
  pants: ['👖', 'Leggings'],
  shoulder: ['🦺', 'Pauldrons'],
  boots: ['🥾', 'Boots'],
  gloves: ['🧤', 'Gloves'],
  head: ['🪖', 'Helm'],
  necklace: ['📿', 'Necklace'],
  ring: ['💍', 'Ring'],
  bracelet: ['🔗', 'Bracelet'],
  belt: ['➰', 'Belt'],
};
// Ranged weapons for Archers. atk: attack bonus per point of item power. shots: arrows or
// bolts per attack. hit: damage of each shot as a share of attack. crit: extra critical
// chance. pierce: ignores monster armor. An Archer with no ranged weapon fights like a bow.
const RANGED = {
  bow: { atk: 1.6, shots: 2, hit: 0.6, d: 'Two quick shots per attack.' },
  longbow: {
    atk: 1.8,
    shots: 2,
    hit: 0.6,
    crit: 0.1,
    d: 'Two shots per attack, +10% critical chance.',
  },
  hcrossbow: {
    atk: 2,
    shots: 1,
    hit: 1.2,
    pierce: 1,
    d: 'One heavy bolt per attack that ignores armor.',
  },
  dcrossbow: { atk: 1.4, shots: 3, hit: 0.5, d: 'Three lighter bolts per attack.' },
};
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
const ADJ = ['Worn', 'Sturdy', 'Fine', 'Runed', 'Gleaming'];
// The common, low-grade weapon each champion starts with, by class (damage dealers) or role:
// [item kind, name]. Power STARTER_P is below anything the first dungeon level drops.
const STARTER = {
  Archer: ['bow', 'Worn Bow'],
  Mage: ['weapon2h', 'Worn Staff'],
  Necromancer: ['weapon2h', 'Worn Bone Staff'],
  Brawler: ['weapon1h', 'Worn Knuckles'],
  Assassin: ['weapon1h', 'Worn Dagger'],
  tank: ['weapon1h', 'Worn Sword'],
  healer: ['weapon1h', 'Worn Mace'],
  enhancer: ['weapon1h', 'Worn Wand'],
  sabotager: ['weapon1h', 'Worn Sickle'],
};
const STARTER_P = 2;
const SKINS = [
  { id: 'stoneguard', n: 'Stoneguard', r: 'tank', e: '🗿', c: '#8d8a80', p: 150 },
  { id: 'frostwall', n: 'Frost Bulwark', r: 'tank', e: '🧊', c: '#6fb3d6', p: 250 },
  { id: 'bloom', n: 'Bloom Mender', r: 'healer', e: '🌸', c: '#e79bb8', p: 150 },
  { id: 'moonlit', n: 'Moonlit Cleric', r: 'healer', e: '🌙', c: '#8f86d9', p: 250 },
  { id: 'ember', n: 'Ember Blade', r: 'damage', e: '🔥', c: '#e0743c', p: 150 },
  { id: 'storm', n: 'Storm Hunter', r: 'damage', e: '⚡', c: '#e8c23a', p: 250 },
  { id: 'starweave', n: 'Starweaver', r: 'enhancer', e: '🌟', c: '#d9b44a', p: 200 },
  { id: 'hexmoth', n: 'Hexmoth', r: 'sabotager', e: '🦋', c: '#7d5fb5', p: 200 },
];
const AMEN = ['Bunk rooms', 'Dining hall', 'Bathhouse', 'Training yard', 'Sky garden'],
  MEALS = ['Simple stew', 'Hearty roast', 'Spiced feast', 'Skyfruit banquet', 'Royal banquet'];
const SKI = { forage: '🌿', wood: '🪓', mine: '⛏️', hunt: '🏹' },
  SKN = { forage: 'Foraging', wood: 'Woodcutting', mine: 'Mining', hunt: 'Hunting' };
const AFF = {
  forage: { healer: 1.4, enhancer: 1.2 },
  wood: { tank: 1.3, Brawler: 1.3 },
  mine: { tank: 1.4, Brawler: 1.4 },
  hunt: { Archer: 1.5, Assassin: 1.4, sabotager: 1.2 },
};
const JOB = {
  farm: {
    t: 'Farmer',
    e: '🧑‍🌾',
    info: 'Farmers grow food. Each fed lodge resident eats 1 food per hour, so keep the pantry stocked.',
    rate: r => (3 * r).toFixed(1) + ' 🌾/h',
    made: p => Math.floor(p.made || 0) + ' 🌾',
  },
  smithy: {
    t: 'Blacksmith',
    e: '🧑‍🏭',
    info: 'Blacksmiths forge gear for your stash. Each piece uses 3 ore and 2 wood. Higher smithy levels make stronger gear.',
    rate: r => (r / 3).toFixed(2) + ' 🗡️/h',
    made: p => (p.made || 0) + ' 🗡️',
  },
  apoth: {
    t: 'Brewer',
    e: '🧑‍🔬',
    info: 'Brewers make healing potions from 2 herbs and 1 food. Pack potions into a champion’s bag in the Units screen. In battle, tap the champion to drink one, or let them drink it themselves below 30% health.',
    rate: r => (r / 2).toFixed(2) + ' 🧪/h',
    made: p => (p.made || 0) + ' 🧪',
  },
  tower: {
    t: 'Apprentice',
    e: '🧙',
    info: 'Only mages can study here, and only from the reserve. Each hour of study raises their Arcane study skill, which adds spell power in every battle once they join a party. Study never raises a champion’s level: that still comes only from climbing the dungeon.',
    rate: () => '+2% spell / 24 h',
    made: p => Math.floor(p.made || 0) + ' h studied',
  },
};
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
// Town wandering (js/wander.js). Idle champions walk the roads at `speed` (map % per second),
// pausing at crossroads (`pause` chance), at most `show` at once. Each hour, each wanderer has
// `find` chance to pick up `amt` of a resource or else `item` chance to find a consumable
// (×`curious` for Curious champions), gains `cheer` mood, and every pair has `meet` chance to
// run into each other (bond `bond`, or a quarrel for clashing personalities). `log` is how many
// recent wanderings are remembered; a wanderer shows ✨ for `fresh` hours after a find.
const WANDER = {
  speed: 4,
  pause: 0.35,
  show: 10,
  find: 0.06,
  res: ['wood', 'stone', 'gold', 'herbs', 'food'],
  amt: [2, 6],
  item: 0.01,
  curious: 2,
  cheer: 0.3,
  meet: 0.02,
  bond: 2,
  log: 30,
  fresh: 3,
  spots: ['well', 'old barrels', 'smithy', 'lodge', 'market stalls', 'hedges', 'gate'],
};
// Free time (js/wander.js). Champions with no job pick a spot to spend it, by weight `w` and
// their personality (`likes`), and stay `stay` hours (min, max) before choosing again. Only
// spots with live:true are used. `bld` names the town building a spot needs (not wrecked);
// the lodge needs the lodge. Each hour a spot adds `cheer` mood and bonds everyone there by
// `bond`. Taverns, restaurants and other amenities are planned: give one a building in BLD and
// live:true here.
const LEISURE = {
  stay: [2, 6],
  spots: {
    wander: { e: '🚶', n: 'Wandering the town', w: 1, live: true },
    lodge: { e: '🛋️', n: 'Relaxing at the lodge', w: 1, cheer: 0.6, bond: 0.3, live: true },
    tavern: { e: '🍺', n: 'Drinking at the tavern', w: 1, bld: 'tavern', cheer: 0.8, bond: 0.6 },
    restaurant: { e: '🍲', n: 'Dining at the restaurant', w: 1, bld: 'restaurant', cheer: 1 },
  },
  likes: {
    Curious: { wander: 2.5 },
    Cheerful: { wander: 1.5, tavern: 2 },
    Loner: { lodge: 2, tavern: 0.3 },
    Shy: { lodge: 1.6 },
    Calm: { lodge: 1.3 },
    Proud: { restaurant: 1.5 },
  },
};
// Building interiors (js/interior.js). Each room is 360×480 with the wall along the top and
// the door at the bottom middle. `wall`, `floor`: colors. Props: e emoji, n name, x y w h box,
// c fill color, solid:false to walk over it. `job`, `rest`, `cook`: where workers, relaxing
// champions and chefs stand. `act`: a town screen it opens (Manage workers, Open lodge...).
// `say`: a line shown when a champion walks up to it.
const ROOMS = {
  forge: {
    wall: '#5a4a44',
    floor: '#7b6a5c',
    props: [
      {
        e: '🔥',
        n: 'Great hearth',
        x: 130,
        y: 40,
        w: 100,
        h: 60,
        c: '#3a2a24',
        say: 'The hearth roars. Every blade your champions carry is tempered by it.',
      },
      {
        e: '⚒️',
        n: 'Anvil',
        x: 150,
        y: 200,
        w: 60,
        h: 36,
        c: '#55585e',
        job: 1,
        say: 'The forge sharpens every champion: +6% attack per level.',
      },
      {
        e: '🗡️',
        n: 'Weapon rack',
        x: 20,
        y: 90,
        w: 40,
        h: 120,
        c: '#6b4f36',
        say: 'Blades waiting for a new edge.',
      },
      {
        e: '🪣',
        n: 'Quench barrel',
        x: 290,
        y: 220,
        w: 44,
        h: 44,
        c: '#4f6b7a',
        say: 'The water hisses where hot steel went in.',
      },
      {
        e: '🪵',
        n: 'Coal pile',
        x: 290,
        y: 90,
        w: 50,
        h: 60,
        c: '#2e2a28',
        say: 'Plenty of fuel.',
      },
    ],
  },
  barracks: {
    wall: '#5d6a73',
    floor: '#8a7356',
    props: [
      { e: '🛏️', n: 'Bunk', x: 20, y: 90, w: 50, h: 80, c: '#6d5844', rest: 1 },
      { e: '🛏️', n: 'Bunk', x: 20, y: 190, w: 50, h: 80, c: '#6d5844', rest: 1 },
      { e: '🛏️', n: 'Bunk', x: 290, y: 90, w: 50, h: 80, c: '#6d5844', rest: 1 },
      {
        e: '🎯',
        n: 'Training dummy',
        x: 150,
        y: 150,
        w: 50,
        h: 50,
        c: '#a6784a',
        job: 1,
        say: 'Drills here toughen every champion: +6% health per level.',
      },
      { e: '🛡️', n: 'Armor stand', x: 290, y: 200, w: 44, h: 60, c: '#6e6e76', job: 1 },
      {
        e: '🍺',
        n: 'Mess table',
        x: 120,
        y: 300,
        w: 120,
        h: 44,
        c: '#7a5a3a',
        rest: 1,
        say: 'Old tally marks of dungeon wins are carved into the wood.',
      },
    ],
  },
  workshop: {
    wall: '#6a5a48',
    floor: '#9a8466',
    props: [
      {
        e: '🧰',
        n: 'Workbench',
        x: 30,
        y: 100,
        w: 100,
        h: 44,
        c: '#7a5a3a',
        job: 1,
        say: 'Sorting loot here brings back more from every run: +10% per level.',
      },
      { e: '⚙️', n: 'Tinker bench', x: 230, y: 100, w: 100, h: 44, c: '#7a5a3a', job: 1 },
      {
        e: '📦',
        n: 'Crates',
        x: 20,
        y: 260,
        w: 60,
        h: 60,
        c: '#a6784a',
        say: 'Dungeon salvage, waiting to be sorted.',
      },
      {
        e: '🗺️',
        n: 'Map table',
        x: 140,
        y: 230,
        w: 80,
        h: 60,
        c: '#6b4f36',
        say: 'Notes on every dungeon level your champions have seen.',
      },
    ],
  },
  farm: {
    wall: '#7a5a3a',
    floor: '#a08a5a',
    props: [
      { e: '🌾', n: 'Hay bales', x: 20, y: 90, w: 80, h: 60, c: '#d9b45a', rest: 1 },
      {
        e: '🌽',
        n: 'Grain sacks',
        x: 260,
        y: 90,
        w: 80,
        h: 60,
        c: '#c9a578',
        job: 1,
        act: 'openwk',
      },
      { e: '🐄', n: 'Stall', x: 20, y: 230, w: 90, h: 80, c: '#8a6648', job: 1 },
      {
        e: '🧺',
        n: 'Harvest table',
        x: 160,
        y: 200,
        w: 90,
        h: 44,
        c: '#7a5a3a',
        job: 1,
        act: 'openwk',
      },
    ],
  },
  smithy: {
    wall: '#4e4440',
    floor: '#6f6258',
    props: [
      { e: '🔥', n: 'Forge fire', x: 140, y: 40, w: 80, h: 60, c: '#3a2a24' },
      { e: '🔨', n: 'Anvil', x: 80, y: 190, w: 60, h: 36, c: '#55585e', job: 1, act: 'openwk' },
      { e: '🔨', n: 'Anvil', x: 220, y: 190, w: 60, h: 36, c: '#55585e', job: 1, act: 'openwk' },
      {
        e: '⛏️',
        n: 'Ore bin',
        x: 20,
        y: 90,
        w: 60,
        h: 60,
        c: '#5d5a66',
        say: 'Each piece of gear takes 3 ore and 2 wood.',
      },
      {
        e: '🛡️',
        n: 'Finished gear',
        x: 280,
        y: 90,
        w: 60,
        h: 80,
        c: '#6b4f36',
        say: 'New gear goes straight to the stash.',
      },
    ],
  },
  apoth: {
    wall: '#4f6b5a',
    floor: '#8a7a66',
    props: [
      { e: '🧪', n: 'Cauldron', x: 150, y: 170, w: 60, h: 60, c: '#3e3a44', job: 1, act: 'openwk' },
      {
        e: '⚗️',
        n: 'Shelf of bottles',
        x: 30,
        y: 40,
        w: 120,
        h: 50,
        c: '#6b4f36',
        say: 'Rows of potions. Pack them into champion bags from the Units screen.',
      },
      {
        e: '🌿',
        n: 'Herb table',
        x: 250,
        y: 120,
        w: 90,
        h: 44,
        c: '#7a5a3a',
        job: 1,
        act: 'openwk',
      },
      {
        e: '📜',
        n: 'Recipe desk',
        x: 20,
        y: 260,
        w: 80,
        h: 44,
        c: '#7a5a3a',
        say: 'Two herbs and one food make one potion.',
      },
    ],
  },
  watch: {
    wall: '#6a6058',
    floor: '#8f7f6a',
    props: [
      {
        e: '🪜',
        n: 'Ladder up',
        x: 160,
        y: 40,
        w: 40,
        h: 60,
        c: '#7a5a3a',
        say: 'From the top you can see the dungeon portal.',
      },
      {
        e: '🗺️',
        n: 'Patrol map',
        x: 120,
        y: 200,
        w: 120,
        h: 60,
        c: '#6b4f36',
        job: 1,
        act: 'opendef',
      },
      { e: '🏹', n: 'Bow rack', x: 20, y: 90, w: 40, h: 110, c: '#6b4f36', job: 1 },
      { e: '🔥', n: 'Brazier', x: 290, y: 120, w: 44, h: 44, c: '#3a2a24', rest: 1 },
    ],
  },
  memorial: {
    wall: '#4a4660',
    floor: '#6e6a80',
    props: [
      {
        e: '🪦',
        n: 'Names of the fallen',
        x: 110,
        y: 40,
        w: 140,
        h: 60,
        c: '#5a5670',
        act: 'fallen',
      },
      {
        e: '🕯️',
        n: 'Candles',
        x: 150,
        y: 150,
        w: 60,
        h: 30,
        c: '#4a4660',
        solid: false,
        say: 'Someone keeps the candles lit.',
      },
      { e: '🪑', n: 'Bench', x: 40, y: 250, w: 100, h: 34, c: '#6b4f36', rest: 1 },
      { e: '🪑', n: 'Bench', x: 220, y: 250, w: 100, h: 34, c: '#6b4f36', rest: 1 },
      {
        e: '💐',
        n: 'Flowers',
        x: 20,
        y: 110,
        w: 40,
        h: 40,
        c: '#5a7a4a',
        say: 'Fresh flowers. Grieving champions heal faster with the memorial standing.',
      },
    ],
  },
  tower: {
    wall: '#3d3a6a',
    floor: '#5a557e',
    props: [
      {
        e: '📚',
        n: 'Bookshelves',
        x: 20,
        y: 40,
        w: 120,
        h: 50,
        c: '#5b3a20',
        say: 'Spellbooks for every elemental path.',
      },
      {
        e: '🔮',
        n: 'Scrying orb',
        x: 240,
        y: 50,
        w: 60,
        h: 50,
        c: '#2e2b45',
        say: 'Clouded for now. The Scrying orb wing is still being built.',
      },
      {
        e: '📖',
        n: 'Study desk',
        x: 40,
        y: 190,
        w: 80,
        h: 40,
        c: '#6b4f36',
        job: 1,
        act: 'openwk',
      },
      {
        e: '📖',
        n: 'Study desk',
        x: 240,
        y: 190,
        w: 80,
        h: 40,
        c: '#6b4f36',
        job: 1,
        act: 'openwk',
      },
      {
        e: '✨',
        n: 'Enchanting table',
        x: 140,
        y: 300,
        w: 80,
        h: 44,
        c: '#4a3f7a',
        job: 1,
        act: 'openwk',
      },
      {
        e: '🌀',
        n: 'Rune circle',
        x: 130,
        y: 120,
        w: 100,
        h: 50,
        c: '#6d66b0',
        solid: false,
        rest: 1,
      },
    ],
  },
  lodge: {
    wall: '#6a4f3a',
    floor: '#a08060',
    props: [
      { e: '🔥', n: 'Fireplace', x: 140, y: 40, w: 80, h: 56, c: '#3a2a24', rest: 1 },
      { e: '🛋️', n: 'Couch', x: 120, y: 140, w: 120, h: 40, c: '#8a4a4a', rest: 1 },
      { e: '🍳', n: 'Kitchen', x: 260, y: 90, w: 80, h: 110, c: '#7a6a5a', cook: 1, act: 'openlg' },
      {
        e: '🍽️',
        n: 'Dining table',
        x: 120,
        y: 260,
        w: 120,
        h: 50,
        c: '#7a5a3a',
        rest: 1,
        say: 'The kitchen feeds every lodge resident each hour.',
      },
      {
        e: '🛏️',
        n: 'Rooms',
        x: 20,
        y: 90,
        w: 60,
        h: 150,
        c: '#6d5844',
        act: 'openlg',
        say: 'Champions earn a room by winning in the dungeon.',
      },
    ],
  },
  guard: {
    wall: '#5d6a73',
    floor: '#8a7a66',
    props: [
      { e: '📋', n: 'Duty roster', x: 140, y: 40, w: 80, h: 56, c: '#6b4f36', act: 'opendef' },
      { e: '🛡️', n: 'Armor stand', x: 20, y: 100, w: 44, h: 60, c: '#6e6e76', job: 1 },
      { e: '⚔️', n: 'Weapon rack', x: 300, y: 100, w: 44, h: 80, c: '#6b4f36', job: 1 },
      { e: '🛏️', n: 'Cots', x: 20, y: 260, w: 60, h: 70, c: '#6d5844', rest: 1 },
      { e: '🍺', n: 'Table', x: 140, y: 220, w: 90, h: 44, c: '#7a5a3a', job: 1 },
    ],
  },
};
// Furniture the player can place inside buildings (Build mode in js/interior.js). Sizes are in
// grid tiles of FURN_TILE. Placed pieces you remove go to storage (S.furn) to reuse. `rest`:
// relaxing champions use it; solid:false: walk over it. Later: crafted pieces, store pieces,
// and champions who want particular furniture.
const FURN_TILE = 40;
const FURNITURE = {
  chair: { e: '🪑', n: 'Chair', w: 1, h: 1, c: '#8a6648', rest: 1, cost: { wood: 8 } },
  plant: { e: '🪴', n: 'Potted plant', w: 1, h: 1, c: '#5a7a4a', cost: { wood: 4, herbs: 4 } },
  lamp: { e: '🏮', n: 'Lantern', w: 1, h: 1, c: '#6b4f36', cost: { wood: 4, gold: 6 } },
  barrel: { e: '🛢️', n: 'Barrel', w: 1, h: 1, c: '#7a5a3a', cost: { wood: 10 } },
  table: { e: '🍽️', n: 'Table', w: 2, h: 1, c: '#7a5a3a', rest: 1, cost: { wood: 16 } },
  shelf: { e: '📚', n: 'Bookshelf', w: 2, h: 1, c: '#5b3a20', cost: { wood: 20, gold: 10 } },
  couch: { e: '🛋️', n: 'Couch', w: 3, h: 1, c: '#8a4a4a', rest: 1, cost: { wood: 24, gold: 20 } },
  rug: {
    e: '',
    icon: '🧶',
    n: 'Rug',
    w: 3,
    h: 2,
    c: '#9a4a3a',
    solid: false,
    rest: 1,
    cost: { gold: 25 },
  },
  statue: { e: '🗿', n: 'Statue', w: 1, h: 1, c: '#8d8a80', cost: { stone: 30, gold: 15 } },
};
// Champion wishes: furniture each personality tends to want in their own building (their
// workplace, the guardhouse for guards, the lodge for everyone else). Each champion wants
// `count` pieces; every wish that is placed there raises their happiness target by `hap`.
const WISH = {
  count: 2,
  hap: 6,
  likes: {
    Cheerful: ['couch', 'lamp', 'table'],
    Brave: ['statue', 'barrel', 'table'],
    Shy: ['chair', 'plant', 'shelf'],
    'Hot-headed': ['barrel', 'statue'],
    Calm: ['plant', 'rug', 'lamp'],
    Proud: ['statue', 'rug', 'couch'],
    Kind: ['table', 'plant', 'chair'],
    Loner: ['shelf', 'chair', 'lamp'],
    Curious: ['shelf', 'statue', 'lamp'],
    Stubborn: ['chair', 'barrel'],
  },
};
// What champions say when you chat with them inside a building.
const ROOMTALK = {
  warm: [
    'Good to see you. Any news from the dungeon?',
    'I could get used to a quiet day like this.',
    'Did you hear that noise from the portal last night?',
    'Next run, I’ve got your back.',
    'This place feels more like home every day.',
    'I saved you a seat by the fire.',
  ],
  clash: [
    'Can’t you see I’m busy?',
    'Oh. It’s you.',
    'Go bother someone else.',
    'I don’t need your advice.',
  ],
};
// Magic Tower blueprint. A work in progress: only wings with live:true do anything yet; the rest
// are planned and show as locked previews in the tower screen. `lv` is the tower level a wing
// opens at. `unlock` is the dungeon level the player must reach before the tower can be built.
const TOWER = {
  unlock: 5,
  classes: ['Mage'],
  spellPow: 0.02,
  wings: [
    {
      k: 'study',
      e: '📖',
      n: 'Study hall',
      lv: 1,
      live: true,
      d: 'Apprentices train Arcane study. Each skill level adds 2% spell power.',
    },
    {
      k: 'research',
      e: '📜',
      n: 'Spell research',
      lv: 3,
      d: 'Learn path spells before the champion level they normally need.',
    },
    {
      k: 'attune',
      e: '🌀',
      n: 'Elemental attunement',
      lv: 5,
      d: 'Retrain a mage onto a different elemental path.',
    },
    {
      k: 'enchant',
      e: '✨',
      n: 'Enchanting',
      lv: 6,
      live: true,
      d: 'Apprentices inscribe elemental runes on gear from the stash.',
    },
    { k: 'well', e: '💧', n: 'Mana well', lv: 7, d: 'Distil mana tonics for champion bags.' },
    {
      k: 'scry',
      e: '🔭',
      n: 'Scrying orb',
      lv: 8,
      d: 'Reveal unknown dungeon levels before your party enters.',
    },
    {
      k: 'library',
      e: '📚',
      n: 'Grand library',
      lv: 10,
      d: 'Teach other classes a little magic.',
    },
  ],
};
const JSK = { farm: 'farm', smithy: 'smith', apoth: 'brew', tower: 'arcane' };
const SKL = {
  farm: { e: '🌾', n: 'Farming', fx: 'Each level makes farm work 10% faster.' },
  cook: { e: '🍳', n: 'Cooking', fx: 'Every 2 levels, a chef can feed 1 more lodge resident.' },
  smith: { e: '🔨', n: 'Smithing', fx: 'Each level makes smithy work 10% faster.' },
  brew: { e: '⚗️', n: 'Brewing', fx: 'Each level makes brewing 10% faster.' },
  guard: {
    e: '🛡️',
    n: 'Guarding',
    fx: 'Each level adds 1% health and attack in dungeon break battles.',
  },
  arcane: { e: '📖', n: 'Arcane study', fx: 'Mages only. Each level adds 2% spell power.' },
};
const WX = {
  clear: { e: '☀️', n: 'Clear', d: 'Fair skies. No effects.' },
  cloudy: { e: '⛅', n: 'Cloudy', d: 'Gray skies. No effects.' },
  rain: { e: '🌧️', n: 'Rain', d: 'Farms grow 25% more food.', farm: 1.25 },
  storm: {
    e: '⛈️',
    n: 'Storm',
    d: 'All production is 25% slower, and patrols find nothing.',
    all: 0.75,
    nopat: 1,
  },
  fog: { e: '🌫️', n: 'Fog', d: 'Patrols find nothing in the mist.', nopat: 1 },
  snow: { e: '🌨️', n: 'Snow', d: 'Farms grow 30% less food.', farm: 0.7 },
  heat: {
    e: '🥵',
    n: 'Heatwave',
    d: 'Farms grow 15% less food, and lodge residents are a little less happy.',
    farm: 0.85,
    hap: -5,
  },
  wind: { e: '🍃', n: 'Windy', d: 'Brisk winds. No effects.' },
};
const WXS = {
  Spring: ['clear', 'clear', 'cloudy', 'rain', 'rain', 'storm', 'fog'],
  Summer: ['clear', 'clear', 'clear', 'heat', 'heat', 'storm', 'cloudy'],
  Autumn: ['cloudy', 'cloudy', 'rain', 'wind', 'wind', 'fog', 'clear'],
  Winter: ['snow', 'snow', 'cloudy', 'clear', 'fog', 'storm', 'clear'],
};
const WXL = ['12–4 AM', '4–8 AM', '8 AM–12 PM', '12–4 PM', '4–8 PM', '8 PM–12 AM'];
const LEG = {
  emberlyn: {
    name: 'Emberlyn',
    title: 'The Cinder Bastion',
    role: 'tank',
    img: 'assets/emberlyn.webp',
    bio: 'A 23-year-old knight-mage and the shortest champion in Skyhold, standing behind a tower shield forged from a fallen phoenix’s wing. Hot-headed, loud and fiercely protective. People underestimate her exactly once.',
    kit: [
      ['Phoenix Bulwark', 'Draws most enemy attacks and takes 25% less damage from them.'],
      ['Small but Unbreakable', 'Hits harder the lower her health drops.'],
      ['Unshakable', 'Her resolve never falls below Steady, so she never becomes fearful.'],
    ],
    lines: [
      '“You needed a wall? You got a fortress. Don’t you dare call me short.”',
      '“Is that all?!”',
      '“I’ve had worse… probably!”',
      '“…I’ll carry their share. Every step of it.”',
    ],
  },
};
const RELICS = [
  ['banner', '🚩', 'Goblin warbanner'],
  ['fang', '🦷', 'Alpha wolf fang'],
  ['crown', '💀', 'Bone crown shard'],
  ['seal', '🔱', 'Warlord seal'],
  ['essence', '👻', 'Wraith essence'],
  ['cog', '⚙️', 'Goblin king’s cog'],
  ['heart', '❤️‍🔥', 'Dire wolf heart'],
  ['lichbone', '🦴', 'Lich bone'],
  ['ruby', '🔴', 'Blood ruby'],
  ['voidcore', '⚫', 'Void core'],
];
const PERS = {
  Cheerful: 'Lifts the mood of everyone around them.',
  Brave: 'Faces danger head-on.',
  Shy: 'Quiet, and slow to open up.',
  'Hot-headed': 'Quick to anger and quicker to act.',
  Calm: 'Steady under pressure.',
  Proud: 'Hates to lose, and hates to be pitied.',
  Kind: 'Looks out for the weaker champions.',
  Loner: 'Prefers peace and quiet to company.',
  Curious: 'Always wandering off to explore.',
  Stubborn: 'Never backs down once decided.',
};
const CLASH = {
  'Hot-headed': ['Proud', 'Stubborn', 'Calm'],
  Proud: ['Hot-headed', 'Proud'],
  Stubborn: ['Hot-headed', 'Stubborn'],
  Loner: ['Cheerful'],
};
const RESI = {
    wood: '🪵',
    stone: '🪨',
    gold: '🪙',
    food: '🌾',
    herbs: '🌿',
    ore: '⛏️',
    potion: '🧪',
    essence: '✨',
  },
  RESN = {
    wood: 'Wood',
    stone: 'Stone',
    gold: 'Gold',
    food: 'Food',
    herbs: 'Herbs',
    ore: 'Ore',
    potion: 'Potions',
    essence: 'Star essence',
  };

// Gold to summon one champion. Only a new town's founding 5 champions are free: a town with no
// champions and not enough gold to summon one has fallen, and the player founds a new one.
const SUMMON_GOLD = 60;
// The most champions in a party. Any party from 1 up to this many may enter the dungeon.
const PARTY_MAX = 5;
// Dungeon level `level` is the goblin-held town (js/raid.js startTown). Placeholder balance.
// World units are pixels of the town map; times are in seconds.
const RAID = {
  level: 1,
  w: 900,
  h: 2300,
  view: 520, // how much of the town's width fits on screen
  // Goblin camps from the south gate to the town hall: 100 goblins in total.
  camps: [
    { name: 'South gate', x: 450, y: 2040, n: 8 },
    { name: 'Market row', x: 300, y: 1790, n: 10 },
    { name: 'Smithy lane', x: 600, y: 1530, n: 12 },
    { name: 'Old well', x: 430, y: 1290, n: 10 },
    { name: 'Granary', x: 260, y: 1050, n: 14 },
    { name: 'Temple steps', x: 630, y: 810, n: 12 },
    { name: 'Barracks ruins', x: 390, y: 570, n: 16 },
    { name: 'Town hall', x: 450, y: 340, n: 18, boss: 1 },
  ],
  gobHp: 4, // goblin health and attack, times a level-1 dungeon monster (mon() in combat.js)
  gobAtk: 2, // tuned for exploring: careless play wins ~92%, losing a champion now and then
  bossHp: 12, // the warchief at the town hall
  bossAtk: 2.5,
  gobSpeed: 70,
  gobCd: 1.1, // seconds between goblin attacks
  heroDmg: 1,
  atkCd: { tank: 1.1, melee: 0.9, ranged: 1.2, healer: 1.2 },
  speed: { tank: 85, melee: 95, ranged: 90, healer: 90 },
  mana: { tank: 100, melee: 100, ranged: 100, healer: 150 },
  manaRegen: { tank: 5, melee: 5, ranged: 5, healer: 7 }, // per second
  // Mana skills: tank Taunt, melee Cleave, ranged Volley/Blast, enhancer Rally, sabotager Hex.
  skill: {
    tank: { mp: 30, cd: 8 },
    melee: { mp: 30, cd: 6 },
    ranged: { mp: 40, cd: 10 },
    healer: { mp: 999, cd: 99 },
  },
  tauntR: 200, // taunt radius
  wallAt: 0.4, // tanks raise Shield Wall below this share of health...
  wallTime: 5, // ...taking half damage for this long
  wallCd: 20,
  tauntTime: 6,
  tankThreat: 4, // tanks draw this many times more attention per point of damage
  healThreat: 0.3,
  retreatAt: 0.45, // melee fall back to the healer below this share of health...
  returnAt: 0.7, // ...and rejoin the fight above this
  healerBack: 150, // how far behind the tank healers and ranged stay
  rangedBack: 120,
  kiteAt: 70, // healers and ranged step away from goblins closer than this
  shootRange: 230,
  healRange: 280, // reach of any heal without its own range
  healMp: 18,
  healBase: 20, // heal = healBase + healer attack x healAtk
  healAtk: 4,
  aggroR: 170, // goblins notice the party this close
  restRegen: 0.04, // health regained per second between fights, as a share of max
  loseDead: 3, // the raid fails when this many champions fall
  lootWin: 3, // loot compared with a normal level-1 win
  drops: 3, // gear pieces for liberating the town
};
// Dungeon breaks: when the break timer runs out, part of the next uncleared level's monsters
// climb out and march on the town, in waves. Every champion in town defends (not chefs, workers
// or anyone on an expedition). These fights give no levels, loot or drops. Monsters that reach
// the town gate kill residents and damage buildings (walls and watchtowers soften the damage).
const BREAK = {
  share: 0.25, // of the level's monsters that invade (never its boss)
  wave: 6, // monsters per wave
  waveGap: 14, // seconds between waves (the next one comes early once the field is clear)
  march: 0.6, // marching speed, as a share of the monster's normal speed
  residents: 0.5, // share of residents killed if every invader gets through
  hits: 6, // attacks on buildings if every invader gets through
  guard: 0.25, // guards on watch fight with this much more health and attack (half on patrol)
};
// Dungeon levels are fought in real time on the same engine as the raid (raid.js).
// Monster health, attack and defence come from mon(L) in combat.js, which grows 10% per level,
// times the multipliers here. Raise them to make the climb harder.
const DUNGEON = {
  monHp: 5, // times a monster's base health at this level
  monAtk: 1.6, // times its base attack
  monDef: 1, // times its base armour
  bossHp: 12, // the guardian waiting at the end of every bottleneck level (each 5th level)
  bossAtk: 2.5,
  perRoom: 6, // monsters per room at level 1...
  perRoomGrow: 0.05, // ...plus this many more for each level
  roomGap: 330, // distance between rooms
  restRegen: 0.03, // health regained per second between rooms, as a share of max
};
// Your hero: the main character, made in the character creator (js/hero.js) when a town is
// founded. They walk the town as you and lead the party in dungeons. If they fall, they are gone
// for good and the town carries on without a main character.
const HERO = {
  star: 2, // starting stars (summons roll 1★ to 3★)
  tier: 2, // starting potential, 0-4 (summons roll it; 2 is above average)
  nameMax: 14,
  crests: ['🦁', '🐺', '🦅', '🐉', '🌙', '☀️', '🌹', '🗝️', '🔥', '❄️', '🌿', '⚔️'],
  colors: ['#c9a227', '#b3452f', '#4f7fd9', '#3f9a5a', '#8a5bb8', '#d8d8e0', '#2f2f3a', '#d9772b'],
};
// Exploring a level at your own pace (js/delve.js): the party goes only where you send it, and
// champions hold their ground unless set to engage.
const DELVE = {
  w: 1320, // dungeon width; rooms run from the entrance (bottom) to the deepest chamber (top)
  room: [300, 240], // main room size
  sway: 360, // how far rooms wander left and right of the middle
  side: 0.5, // chance of a side room beside each room but the last
  sideGuard: 0.6, // chance a side room is guarded
  sideMon: 3, // monsters guarding a side room
  chestGold: [12, 4], // gold in a chest: first + second × level
  chestItem: 0.5, // chance a chest also holds a consumable
  view: 380, // how much of the level's width fits on screen (the town view is RAID.view)
  sight: 250, // champions see this far (in a straight line, so not through walls)
  light: 175, // light around each champion
  torch: 130, // light around a wall torch
  dark: [1, 0.62], // dungeon darkness: never seen, seen before
  townDark: [0.72, 0.22], // the goblin-held town (level 1) is only hazy where unexplored
  leash: 110, // a holding champion fights no further than this from their spot
  door: 40, // a champion this close opens a door
  reach: 32, // a champion this close opens a chest
};
// How each kind of monster moves and fights, and how it looks. hp and atk multiply DUNGEON's.
const MONSTER = {
  Goblins: { spd: 70, hp: 1, atk: 1, col: '#6f9e3a', boss: 'Goblin warchief' },
  Wolves: { spd: 105, hp: 0.8, atk: 1.1, cd: 0.9, col: '#8b8d96', boss: 'Alpha wolf' },
  Skeletons: { spd: 55, hp: 1.15, atk: 0.95, cd: 1.2, col: '#ddd6c4', boss: 'Bone lord' },
  Orcs: { spd: 65, hp: 1.3, atk: 1.15, cd: 1.3, col: '#4f6b3a', boss: 'Orc chieftain' },
  Wraiths: { spd: 85, hp: 0.9, atk: 1.25, col: '#9aa7d8', boss: 'Wraith queen' },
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
// What enhancer and sabotager skills do in a real-time fight.
const SUPPORT = {
  every: 12, // seconds between uses
  time: 6, // seconds each lasts
  Vigor: 0.2, // shield, as a share of max health
  Fury: 1.3, // damage
  Haste: 0.7, // time between attacks
  Ward: 0.7, // damage taken
  Focus: 1.15, // damage
  Edge: 0.2, // extra crit chance (crits also hit +50% harder)
  Pierce: 1, // ignore monster armour
  Slow: 0.55, // monster speed and attack rate
  Hex: 0.6, // monster damage
  Silence: 0, // monsters cannot land critical hits
  Wither: 1.25, // monsters take this much more damage
};

// Healer spells. Each healer learns their own mix (HEAL_LEARN per star tier), so no two
// healers are quite alike. To add a spell, add a row using one of the existing types:
//   instant: heals one ally right away
//   hot:     heal over time; heals one ally every second for `dur` seconds
//   cast:    stands still for `cast` seconds, then heals one ally for a large amount
//   group:   heals every ally within `range` of the healer
// pow scales the healer's base heal (RAID.healBase + attack x RAID.healAtk).
// mp: mana cost. cd: seconds before the same spell can be used again.
// range: how far the healer can reach an ally; for group heals, the radius around the healer.
// Shown as a ring on the ground when the spell is pressed and held in battle.
const HEAL_SKILLS = {
  mend: {
    n: 'Mending Light',
    type: 'instant',
    mp: 18,
    cd: 1.5,
    pow: 1,
    range: 260,
    d: 'Instantly heals one ally.',
  },
  balm: {
    n: 'Quick Balm',
    type: 'instant',
    mp: 10,
    cd: 0.8,
    pow: 0.55,
    range: 200,
    d: 'A fast, cheap touch that heals a little.',
  },
  renew: {
    n: 'Verdant Renewal',
    type: 'hot',
    mp: 20,
    cd: 3,
    pow: 0.3,
    dur: 6,
    range: 300,
    d: 'Heals an ally every second for 6 seconds.',
  },
  bloom: {
    n: 'Spring Bloom',
    type: 'hot',
    mp: 32,
    cd: 8,
    pow: 0.22,
    dur: 12,
    range: 280,
    d: 'A long-lasting bloom that heals every second for 12 seconds.',
  },
  grace: {
    n: 'Sunlit Grace',
    type: 'cast',
    mp: 35,
    cd: 5,
    pow: 3,
    cast: 2.5,
    range: 340,
    d: 'A 2.5-second prayer that heals one ally for a large amount.',
  },
  radiance: {
    n: 'Dawnbreak Radiance',
    type: 'cast',
    mp: 55,
    cd: 12,
    pow: 5.5,
    cast: 4,
    range: 380,
    d: 'A 4-second invocation that can save an ally from the brink.',
  },
  chorus: {
    n: 'Choir of Dawn',
    type: 'group',
    mp: 45,
    cd: 10,
    pow: 0.8,
    range: 220,
    d: 'Heals every ally nearby.',
  },
  tide: {
    n: 'Gentle Tide',
    type: 'group',
    mp: 28,
    cd: 6,
    pow: 0.45,
    range: 160,
    d: 'A soft wave that heals allies close by.',
  },
};
// How many healer spells a healer knows, by star tier (index = stars).
const HEAL_LEARN = [0, 2, 3, 3, 4, 4, 5];

// Damage dealer skills, randomized per champion (DPS_LEARN per star tier). `for` says who can
// learn it: melee (Brawlers, Assassins) and/or ranged (Archers, Mages, Necromancers).
// To add a skill, add a row using one of the existing types:
//   bleed:  hits one goblin and makes it bleed, taking pow x attack every second for `dur` seconds
//   cleave: hits every goblin within `range` of the champion for pow x attack (melee)
//   volley: hits every goblin within `range` of the target for pow x attack (ranged)
const DPS_SKILLS = {
  bleed: {
    n: 'Bleed',
    type: 'bleed',
    for: ['melee', 'ranged'],
    mp: 25,
    cd: 7,
    pow: 0.5,
    dur: 6,
    d: 'Opens a wound that deals damage every second for 6 seconds.',
  },
  cleave: {
    n: 'Cleave',
    type: 'cleave',
    for: ['melee'],
    mp: 30,
    cd: 6,
    pow: 1,
    range: 45,
    d: 'Hits every goblin within reach.',
  },
  whirl: {
    n: 'Whirlwind',
    type: 'cleave',
    for: ['melee'],
    mp: 45,
    cd: 10,
    pow: 1.3,
    range: 70,
    d: 'Spins through a crowd, hitting everything around.',
  },
  volley: {
    n: 'Volley',
    type: 'volley',
    for: ['ranged'],
    mp: 40,
    cd: 10,
    pow: 1.4,
    range: 60,
    d: 'Rains shots on a group of goblins.',
  },
  barrage: {
    n: 'Barrage',
    type: 'volley',
    for: ['ranged'],
    mp: 55,
    cd: 14,
    pow: 2,
    range: 80,
    d: 'A heavy storm of shots on a wide area.',
  },
};
// Assassin-only skills (`for` can name a class as well as melee/ranged):
//   vanish: hides for `dur` seconds; goblins lose track, and the next strike deals pow x damage
//   step:   blinks behind a goblin hunting an ally and strikes it for pow x attack
//   clone:  splits off a shadow twin with pow x health and attack that fights for `dur` seconds
Object.assign(DPS_SKILLS, {
  vanish: {
    n: 'Vanish',
    type: 'vanish',
    for: ['Assassin'],
    mp: 30,
    cd: 14,
    pow: 2,
    dur: 3,
    d: 'Melts into the shadows for 3 seconds. Goblins lose track, and the next strike deals double damage.',
  },
  shadowstep: {
    n: 'Shadow Step',
    type: 'step',
    for: ['Assassin'],
    mp: 25,
    cd: 8,
    pow: 1.5,
    d: 'Blinks behind a goblin that is hunting an ally and strikes it.',
  },
  clone: {
    n: 'Shadow Clone',
    type: 'clone',
    for: ['Assassin'],
    mp: 45,
    cd: 18,
    pow: 0.5,
    dur: 10,
    d: 'Splits off a shadow twin with half their strength. It fights for 10 seconds and draws goblins away.',
  },
});
// How many damage skills a damage dealer knows, by star tier (index = stars).
const DPS_LEARN = [0, 1, 2, 2, 3, 3, 4];

// Mage spells, one path per element. A mage walks their own element's path: each spell
// unlocks at level `lv`. Higher-star mages start further along (MAGE_HEADSTART levels per
// star above 1). Element strengths and weaknesses (MWEAK) apply to every spell.
// Spell types:
//   dot:    hits one goblin and burns it for pow x attack every second for `dur` seconds
//   volley: hits every goblin within `range` of the target for pow x attack
//   slow:   like volley, and slows the goblins hit for `dur` seconds
//   chain:  hits the target, then jumps to `jumps` more goblins nearby
const MAGE_SPELLS = {
  fire: [
    {
      n: 'Ember Bolt',
      type: 'dot',
      lv: 1,
      mp: 20,
      cd: 5,
      pow: 0.4,
      dur: 5,
      d: 'Sets a goblin ablaze, burning every second for 5 seconds.',
    },
    {
      n: 'Fireball',
      type: 'volley',
      lv: 20,
      mp: 40,
      cd: 9,
      pow: 1.6,
      range: 60,
      d: 'Explodes on a group of goblins.',
    },
    {
      n: 'Inferno',
      type: 'volley',
      lv: 45,
      mp: 70,
      cd: 16,
      pow: 2.8,
      range: 95,
      d: 'A sea of flame over a wide area.',
    },
  ],
  water: [
    {
      n: 'Frost Shard',
      type: 'slow',
      lv: 1,
      mp: 20,
      cd: 6,
      pow: 1,
      range: 25,
      dur: 4,
      d: 'Chills one goblin, slowing it for 4 seconds.',
    },
    {
      n: 'Tidal Crash',
      type: 'slow',
      lv: 20,
      mp: 45,
      cd: 10,
      pow: 1.3,
      range: 70,
      dur: 5,
      d: 'A wave that hits and slows a group.',
    },
    {
      n: 'Maelstrom',
      type: 'slow',
      lv: 45,
      mp: 70,
      cd: 16,
      pow: 2.2,
      range: 100,
      dur: 6,
      d: 'A whirlpool that batters and holds a whole camp.',
    },
  ],
  earth: [
    {
      n: 'Stone Spike',
      type: 'volley',
      lv: 1,
      mp: 20,
      cd: 6,
      pow: 1.5,
      range: 25,
      d: 'Drives a spike of rock into one goblin.',
    },
    {
      n: 'Quake',
      type: 'slow',
      lv: 20,
      mp: 45,
      cd: 11,
      pow: 1.2,
      range: 75,
      dur: 4,
      d: 'Shakes the ground, hurting and slowing goblins.',
    },
    {
      n: 'Landslide',
      type: 'volley',
      lv: 45,
      mp: 75,
      cd: 17,
      pow: 3,
      range: 90,
      d: 'Buries a crowd under falling rock.',
    },
  ],
  wind: [
    {
      n: 'Gale Blade',
      type: 'chain',
      lv: 1,
      mp: 20,
      cd: 5,
      pow: 0.9,
      jumps: 2,
      d: 'A cutting gust that strikes up to 3 goblins.',
    },
    {
      n: 'Cyclone',
      type: 'slow',
      lv: 20,
      mp: 40,
      cd: 10,
      pow: 1,
      range: 80,
      dur: 5,
      d: 'A whirlwind that buffets and slows a group.',
    },
    {
      n: 'Tempest',
      type: 'chain',
      lv: 45,
      mp: 65,
      cd: 14,
      pow: 1.6,
      jumps: 6,
      d: 'A storm of blades that tears through 7 goblins.',
    },
  ],
  lightning: [
    {
      n: 'Spark',
      type: 'chain',
      lv: 1,
      mp: 20,
      cd: 5,
      pow: 1,
      jumps: 2,
      d: 'A jolt that arcs between up to 3 goblins.',
    },
    {
      n: 'Chain Lightning',
      type: 'chain',
      lv: 20,
      mp: 45,
      cd: 10,
      pow: 1.4,
      jumps: 4,
      d: 'Lightning that leaps through up to 5 goblins.',
    },
    {
      n: 'Thunderstorm',
      type: 'volley',
      lv: 45,
      mp: 75,
      cd: 17,
      pow: 3,
      range: 100,
      d: 'Calls bolts down on a wide area.',
    },
  ],
};
const MAGE_HEADSTART = 10;

// Star promotions, one champion at a time (placeholders). Keyed by current stars.
//   at:    the dungeon level the champion must have cleared themselves
//   cost:  resources spent on every attempt, success or not
//   fail:  percent chance the attempt fails (cost is lost, stars stay)
//   death: percent chance the champion dies in the attempt (gone for good)
const PROMOTE = {
  1: { at: 20, cost: { essence: 150, gold: 200 }, fail: 15, death: 3 },
  2: { at: 35, cost: { essence: 300, gold: 400 }, fail: 20, death: 4 },
  3: { at: 50, cost: { essence: 600, gold: 800 }, fail: 25, death: 5 },
  4: { at: 60, cost: { essence: 1200, gold: 1500 }, fail: 30, death: 6 },
  5: { at: 80, cost: { essence: 2500, gold: 3000 }, fail: 40, death: 8 },
};
// A promoted champion gets this share of the stat gain that summoned champions of the new star
// have, so a summoned champion of the same star always has better base stats.
const PROMO_SHARE = 0.5;
