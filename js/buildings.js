// Building data: the town's buildings, the lodge's menu and the Magic Tower. (The rooms inside
// buildings and their furniture are in js/roomtables.js, the jobs in js/jobtables.js, and what a
// building does in numbers in js/works.js.)
// The town's buildings. cat: its category (BLD_CAT). e: icon. n: name. d: what it does.
// c: what level 1 costs (bcost() in js/town.js scales it for higher levels). top: its highest
// level, if not 10.
import { WORKS } from './works.js';

export const BLD_CAT = {
  war: 'Military',
  make: 'Production',
  civic: 'Civic',
  arcane: 'Arcane',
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
