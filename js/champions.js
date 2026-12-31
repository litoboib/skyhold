// Champion data: roles, base stats, stars, classes, elements, names, summoning, skins,
// legends, the hero and promotion.
export const RI = { tank: '🛡️', healer: '💚', damage: '⚔️', enhancer: '✨', sabotager: '☠️' };
export const BASE = {
  tank: { hp: 120, atk: 6, def: 3 },
  healer: { hp: 70, atk: 4, def: 1 },
  damage: { hp: 60, atk: 14, def: 1 },
  enhancer: { hp: 65, atk: 7, def: 1 },
  sabotager: { hp: 60, atk: 9, def: 1 },
};
// Base stat multiplier for each star tier (index = stars). Summoned high stars are far stronger.
export const STAR = [0, 1, 1.6, 2.6, 4.2, 7, 11],
  MULT = [0.9, 1, 1.1, 1.22, 1.4];
// Champion levels come only from climbing: each new dungeon level a champion clears in a
// victory raises them one level, up to MAX_LV. Each level adds LV_BONUS to base stats.
export const MAX_LV = 100,
  LV_BONUS = 0.05;
// Summon odds in percent. `base` splits whatever the unlocked high stars leave over.
// A `high` row joins the odds once dungeon level `at` is unlocked.
export const SUMMON_ODDS = {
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
export const SYL1 = [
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
export const CLASSES = ['Archer', 'Mage', 'Brawler', 'Assassin', 'Necromancer'],
  CLS = {
    Archer: { hp: 0.9, atk: 0.95, def: 0 },
    Mage: { hp: 0.8, atk: 1.15, def: 0 },
    Necromancer: { hp: 0.85, atk: 1, def: 0 },
    Brawler: { hp: 1.4, atk: 0.9, def: 2 },
    Assassin: { hp: 0.75, atk: 1.1, def: 0 },
  };
// 3D models a class (or role) can wear, each kept as its own file (assets/packs, js/packs.js).
// A champion is given one when summoned and keeps it for good (c.model), so add new models at
// the end of a list: champions who already have one never change.
export const MODELS = /** @type {Record<string, string[]>} */ ({
  Mage: ['battlemage', 'battlemage-petite'],
});
// Picks from a list by a champion's name (the same name always picks the same).
export const byName = (/** @type {string} */ name, /** @type {any[]} */ l) => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return l[((h >>> 0) >>> 3) % l.length];
};
export const ELS = {
  fire: { e: '🔥', n: 'Fire' },
  water: { e: '💧', n: 'Water' },
  earth: { e: '⛰️', n: 'Earth' },
  wind: { e: '🌪️', n: 'Wind' },
  lightning: { e: '🌩️', n: 'Lightning' },
};
export const ROLED = {
  tank: 'Draws enemy attacks and protects the team.',
  healer: 'Heals whoever is hurt the most.',
};
// (The tank is called the Guardian on screen, the owner, 31 December 2026; in the code and in saves they stay
// 'tank'.)
export const ROLE = {
  tank: 'Guardian',
  healer: 'Healer',
  damage: 'Damage dealer',
  enhancer: 'Enhancer',
  sabotager: 'Sabotager',
};
// Gear kinds, slots, who wields what, quality and grade: see js/gear.js.
export const SKINS = [
  { id: 'stoneguard', n: 'Stoneguard', r: 'tank', e: '🗿', c: '#8d8a80', p: 750 },
  { id: 'frostwall', n: 'Frost Bulwark', r: 'tank', e: '🧊', c: '#6fb3d6', p: 1250 },
  { id: 'bloom', n: 'Bloom Mender', r: 'healer', e: '🌸', c: '#e79bb8', p: 750 },
  { id: 'moonlit', n: 'Moonlit Cleric', r: 'healer', e: '🌙', c: '#8f86d9', p: 1250 },
  { id: 'ember', n: 'Ember Blade', r: 'damage', e: '🔥', c: '#e0743c', p: 750 },
  { id: 'storm', n: 'Storm Hunter', r: 'damage', e: '⚡', c: '#e8c23a', p: 1250 },
  { id: 'starweave', n: 'Starweaver', r: 'enhancer', e: '🌟', c: '#d9b44a', p: 1000 },
  { id: 'hexmoth', n: 'Hexmoth', r: 'sabotager', e: '🦋', c: '#7d5fb5', p: 1000 },
];
// Pictures for the small round character portraits (the party bars in battle), by class for
// damage dealers (Archer, Mage, ...) or by role (tank, healer, ...); a legend shows their own
// picture (LEG img). None yet: add one like Archer: 'assets/portraits/archer.webp'. Until then
// the circle shows the face of their 3D figure, ringed in the role's colour with its icon.
/** @type {Record<string, string>} */
export const PORTRAIT = {};
export const LEG = {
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
// Summoning (js/portal.js). Only a new town's founding party is free; after that the portal calls
// a champion by itself once it holds the price in crystals and the inn has a free bed.
export const SUMMON = {
  each: 750, // the price: this much for each champion living in town...
  least: 1500, // ...and never less than this
  few: 3, // with fewer than this many champions free (freeChampions() in js/units.js)...
  draw: 150, // ...the portal draws this many crystals a day out of the mist
  skip: 4, // with nobody left, the hours that pass each second: 10 days in a minute
  ruin: 0.25, // ...and what is left of every building's health
};
// Crystals to teach a mage another element.
export const RETRAIN = 400;
// The most champions in a party. Any party from 1 up to this many may enter the dungeon.
export const PARTY_MAX = 3;
// Your hero: the main character, made in the character creator (js/hero.js) when a town is
// founded. They walk the town as you and lead the party in dungeons. If they fall, they are gone
// for good and the town carries on without a main character.
export const HERO = {
  star: 2, // starting stars (summons roll 1★ to 3★)
  tier: 2, // starting potential, 0-4 (summons roll it; 2 is above average)
  nameMax: 14,
  crests: ['🦁', '🐺', '🦅', '🐉', '🌙', '☀️', '🌹', '🗝️', '🔥', '❄️', '🌿', '⚔️'],
  colors: ['#c9a227', '#b3452f', '#4f7fd9', '#3f9a5a', '#8a5bb8', '#d8d8e0', '#2f2f3a', '#d9772b'],
};
// Star promotions, one champion at a time (placeholders). Keyed by current stars.
//   at:    the dungeon level the champion must have cleared themselves
//   cost:  resources spent on every attempt, success or not
//   fail:  percent chance the attempt fails (cost is lost, stars stay)
//   death: percent chance the champion dies in the attempt (gone for good)
export const PROMOTE = {
  1: { at: 20, cost: { essence: 150, crystals: 1000 }, fail: 15, death: 3 },
  2: { at: 35, cost: { essence: 300, crystals: 2000 }, fail: 20, death: 4 },
  3: { at: 50, cost: { essence: 600, crystals: 4000 }, fail: 25, death: 5 },
  4: { at: 60, cost: { essence: 1200, crystals: 7500 }, fail: 30, death: 6 },
  5: { at: 80, cost: { essence: 2500, crystals: 15000 }, fail: 40, death: 8 },
};
// A promoted champion gets this share of the stat gain that summoned champions of the new star
// have, so a summoned champion of the same star always has better base stats.
export const PROMO_SHARE = 0.5;
