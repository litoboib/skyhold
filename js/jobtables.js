// The town's jobs and the skills they train: what a worker is called, what a day's work brings, and
// which skill grows (the rules that use them: js/town.js; the buildings they are done in:
// js/buildings.js).
import { WORKS } from './works.js';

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
