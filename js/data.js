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
    info: 'Brewers make healing potions from 2 herbs and 1 food. In a dungeon run, a champion below 30% health drinks one automatically, up to 3 per run.',
    rate: r => (r / 2).toFixed(2) + ' 🧪/h',
    made: p => (p.made || 0) + ' 🧪',
  },
};
const JSK = { farm: 'farm', smithy: 'smith', apoth: 'brew' };
const SKL = {
  farm: { e: '🌾', n: 'Farming', fx: 'Each level makes farm work 10% faster.' },
  cook: { e: '🍳', n: 'Cooking', fx: 'Every 2 levels, a chef can feed 1 more lodge resident.' },
  smith: { e: '🔨', n: 'Smithing', fx: 'Each level makes smithy work 10% faster.' },
  brew: { e: '⚗️', n: 'Brewing', fx: 'Each level makes brewing 10% faster.' },
  guard: { e: '🛡️', n: 'Guarding', fx: 'Each level adds 1% chance to repel break attacks.' },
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
