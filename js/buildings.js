// Building data: the town's buildings, the lodge, town jobs and the Magic Tower. (The rooms
// inside buildings and their furniture are in js/roomtables.js.)
// The town's buildings. cat: its category (BLD_CAT). e: icon. n: name. d: what it does.
// c: what level 1 costs (bcost() in js/town.js scales it for higher levels). top: its highest
// level, if not 10.
export const BLD_CAT = {
  war: 'Military',
  make: 'Production',
  civic: 'Civic',
  arcane: 'Arcane',
};
// What buildings do, in numbers: the rules and every sentence that names one read them here.
export const WORKS = {
  forge: 0.06, // more attack for every champion, for each level
  barracks: 0.06, // more health for every champion, for each level
  workshop: 0.1, // more wood and stone from the dungeon, for each level
  watch: 0.04, // less damage in a dungeon break, for each level of the watchtowers...
  wall: 0.08, // ...and for each level of the walls
  posts: 3, // guard posts without a watchtower
  towerPosts: 2, // and those each watchtower adds
  gear: { ore: 3, wood: 2 }, // what a smithy uses for one piece of gear
};
const pct = (/** @type {number} */ share) => Math.round(100 * share) + '%';
export const BLD = {
  forge: {
    cat: 'war',
    e: '⚒️',
    n: 'Forge',
    d: `+${pct(WORKS.forge)} attack per level`,
    c: { wood: 20, stone: 10 },
  },
  barracks: {
    cat: 'war',
    e: '🛖',
    n: 'Barracks',
    d: `+${pct(WORKS.barracks)} health per level`,
    c: { wood: 20, stone: 10 },
  },
  workshop: {
    cat: 'make',
    e: '🧰',
    n: 'Workshop',
    d: `+${pct(WORKS.workshop)} wood and stone from the dungeon per level`,
    c: { wood: 20, stone: 10, crystals: 75 },
  },
  farm: {
    cat: 'make',
    e: '🌾',
    n: 'Farm',
    d: 'Farmers grow food for the Budget Inn',
    c: { wood: 15, stone: 5 },
  },
  garden: {
    cat: 'make',
    e: '🌿',
    n: 'Herb garden',
    d: 'A gardener grows 6 herbs a day for potions',
    c: { wood: 15, stone: 5 },
    top: 1,
  },
  quarry: {
    cat: 'make',
    e: '⛏️',
    n: 'Quarry',
    d: 'A quarry worker digs 6 ore a day for the smithy',
    c: { wood: 15, stone: 10 },
    top: 1,
  },
  smithy: {
    cat: 'make',
    e: '🔨',
    n: 'Smithy',
    d: 'Blacksmiths forge gear from ore and wood',
    c: { wood: 30, stone: 25, crystals: 50 },
  },
  apoth: {
    cat: 'make',
    e: '⚗️',
    n: 'Apothecary',
    d: 'Brewers make the healing and mana potions you order',
    c: { wood: 25, stone: 10, crystals: 100 },
  },
  watch: {
    cat: 'war',
    e: '🗼',
    n: 'Watchtower',
    d: `Adds ${WORKS.towerPosts} guard posts, and ${pct(WORKS.watch)} break defense per level`,
    c: { wood: 30, stone: 30 },
  },
  memorial: {
    cat: 'civic',
    e: '🕯️',
    n: 'Memorial',
    d: 'Honors the fallen. Grieving champions recover faster and regain courage',
    c: { wood: 10, stone: 40, crystals: 50 },
  },
  tower: {
    cat: 'arcane',
    e: '🔮',
    n: 'Magic Tower',
    d: 'Mages study arcane lore here, and enchant gear once the tower is level 6',
    c: { wood: 60, stone: 80, crystals: 300 },
  },
};
// Buildings planned for later: not buildable yet, kept here as the plan. To add one, give it an
// entry in BLD (and a job in JOB if champions work there).
export const BLD_IDEAS = {
  tavern: { cat: 'civic', n: 'Tavern', d: 'Champions relax, make friends and take on bounties.' },
  kitchen: {
    cat: 'make',
    n: 'Kitchen',
    d: 'Cooks turn pantry ingredients into meals that boost the party.',
  },
  market: { cat: 'civic', n: 'Market', d: 'Trade spare materials and ingredients for crystals.' },
  library: { cat: 'arcane', n: 'Library', d: 'Champions study to learn skills faster.' },
  chapel: { cat: 'civic', n: 'Chapel', d: 'Restores resolve and comforts the grieving.' },
  stables: { cat: 'make', n: 'Stables', d: 'Trips into the Mist bring more home.' },
  dock: { cat: 'make', n: 'Sky dock', d: 'Fishers catch sky-fish for the pantry.' },
  mill: { cat: 'make', n: 'Lumber mill', d: 'Turns wood into planks for better buildings.' },
  granary: { cat: 'make', n: 'Granary', d: 'Stores more food so the inn never goes hungry.' },
  alchemist: {
    cat: 'arcane',
    n: 'Alchemist lab',
    d: 'Brews stronger potions from rare ingredients.',
  },
  arena: { cat: 'war', n: 'Arena', d: 'Champions spar to gain experience between dungeon runs.' },
  wall: {
    cat: 'war',
    n: 'Town wall',
    d: 'Slows dungeon-break invaders before they reach the gate.',
  },
};
// What is on the inn's menu at each of its levels.
export const MEALS = [
  'Simple stew',
  'Hearty roast',
  'Spiced feast',
  'Skyfruit banquet',
  'Royal banquet',
];
// The jobs. steady: what one day's work brings in of `res`, whoever does it and at any level (the
// others are worked out in prodHour(), js/town.js). max: the most workers, if fewer than usual.
/** @type {Record<string, Job>} */
export const JOB = {
  farm: {
    t: 'Farmer',
    e: '🧑‍🌾',
    info: 'Farmers grow food. Each guest fed at the inn eats 1 food per hour, so keep the pantry stocked.',
    rate: { x: 3, dec: 1, unit: ' 🌾/h' },
    made: { floor: true, unit: ' 🌾' },
  },
  garden: {
    t: 'Gardener',
    e: '🧑‍🌾',
    info: 'A gardener grows 6 herbs for each full day of work. Brewers need herbs for every potion.',
    res: 'herbs',
    steady: 6,
    max: 1,
    rate: { x: 6, unit: ' 🌿/day' },
    made: { floor: true, unit: ' 🌿' },
  },
  quarry: {
    t: 'Quarry worker',
    e: '👷',
    info: 'A quarry worker digs 6 ore for each full day of work. Blacksmiths turn ore into gear, and enchanters need it too.',
    res: 'ore',
    steady: 6,
    max: 1,
    rate: { x: 6, unit: ' ⛏️/day' },
    made: { floor: true, unit: ' ⛏️' },
  },
  smithy: {
    t: 'Blacksmith',
    e: '🧑‍🏭',
    info: `Blacksmiths forge gear for your stash. Each piece uses ${WORKS.gear.ore} ore and ${WORKS.gear.wood} wood. Higher smithy levels make stronger gear.`,
    rate: { x: 1 / 3, dec: 2, unit: ' 🗡️/h' },
    made: { unit: ' 🗡️' },
  },
  apoth: {
    t: 'Brewer',
    e: '🧑‍🔬',
    info: 'Brewers make the potions you order below, and nothing else. Potions are costly: keep them for when a life depends on one. Pack them in the Inventory.',
    rate: { x: 100, unit: '% speed' },
    made: { unit: ' 🧪' },
  },
  tower: {
    t: 'Apprentice',
    e: '🧙',
    info: 'Only mages can study here. Each hour of study raises their Arcane study skill, which adds spell power in every battle once they join a party. Study never raises a champion’s level: that still comes only from climbing the dungeon.',
    rate: { text: '+2% spell / 24 h' },
    made: { floor: true, unit: ' h studied' },
  },
};
// (The rooms inside the buildings and their furniture: js/roomtables.js.)
export { FURNITURE, FURN_TILE, ROOMS } from './roomtables.js';
// Magic Tower blueprint. A work in progress: only wings with live:true do anything yet; the rest
// are planned and show as locked previews in the tower screen. `lv` is the tower level a wing
// opens at. `unlock` is the dungeon level the player must reach before the tower can be built.
export const TOWER = {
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
      d: 'For now, change a mage’s element under Champions.',
    },
    {
      k: 'enchant',
      e: '✨',
      n: 'Enchanting',
      lv: 6,
      live: true,
      d: 'Apprentices inscribe elemental runes on gear from the stash.',
    },
    { k: 'well', e: '💧', n: 'Mana well', lv: 7, d: 'Distill mana potions for champion bags.' },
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
export const JSK = {
  farm: 'farm',
  garden: 'herb',
  quarry: 'quarry',
  smithy: 'smith',
  apoth: 'brew',
  tower: 'arcane',
};
export const SKL = {
  farm: { e: '🌾', n: 'Farming', fx: 'Each level makes farm work 10% faster.' },
  cook: { e: '🍳', n: 'Cooking', fx: 'Every 2 levels, a chef can feed 1 more guest at the inn.' },
  herb: {
    e: '🌿',
    n: 'Herb growing',
    fx: 'Hours worked in the herb garden. It gives 6 herbs a day at any level, for now.',
  },
  quarry: {
    e: '⛏️',
    n: 'Quarrying',
    fx: 'Hours worked in the quarry. It gives 6 ore a day at any level, for now.',
  },
  smith: { e: '🔨', n: 'Smithing', fx: 'Each level makes smithy work 10% faster.' },
  brew: { e: '⚗️', n: 'Brewing', fx: 'Each level makes brewing 10% faster.' },
  guard: {
    e: '🛡️',
    n: 'Guarding',
    fx: 'Each level adds 1% health and attack in dungeon break battles.',
  },
  arcane: { e: '📖', n: 'Arcane study', fx: 'Mages only. Each level adds 2% spell power.' },
};
