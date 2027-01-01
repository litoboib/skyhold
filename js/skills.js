import { CLASS_SKILLS } from './classtables.js';
// Skill data: role skills, support (enhancer and sabotager) skills, healer skills, damage dealer
// skills and mage spells.
export const SKILLS = {
  enhancer: ['Vigor', 'Fury', 'Haste', 'Ward', 'Focus', 'Edge', 'Pierce', 'War Banner'],
  sabotager: ['Slow', 'Hex', 'Silence', 'Wither', 'Snare'],
};
// (Every amount told here is one of the tables below: tests/rules/skillwords.test.js. The party and
// monsters, never a team and enemies.)
export const DESC = {
  Vigor: 'Shields the party for 20% of their health, until it is used up.',
  Fury: 'The party deals 30% more damage for 10 seconds.',
  Haste: 'The party attacks 43% faster for 10 seconds.',
  Ward: 'The party takes 30% less damage for 10 seconds.',
  Focus: 'The party deals 20% more damage and never misses for 10 seconds.',
  Edge: 'The party has 20% more crit chance and 50% more crit damage for 10 seconds.',
  Pierce: 'The party ignores armor and deals 10% more damage for 10 seconds.',
  'War Banner': 'Plants a banner for 10 seconds. Those of the party beside it attack 30% faster.',
  Slow: 'Monsters, bosses too, move and attack 45% slower for 10 seconds.',
  Hex: 'Monsters deal 40% less damage for 10 seconds.',
  Silence:
    'Breaks every cast. Monsters cannot cast for 3 seconds, nor land critical hits for 10 seconds.',
  Wither: 'Monsters take 25% more damage for 10 seconds.',
  Snare: 'Lays a trap for 8 seconds. It holds the first 3 monsters in it for 2.5 seconds.',
  Archer:
    'Fires quick shots and rarely misses. Bows, longbows and crossbows each shoot differently.',
  Mage: 'Ignores armor and hits monsters close to the target too.',
  Brawler: 'Very sturdy, with extra health and armor.',
  Assassin: 'High crit chance, and critical hits that strike harder.',
  Necromancer:
    'A dark mage. Ignores armor. Some of the monsters they kill get up and fight for the party, 3 at most.',
};
/** The one skill told apart by its name: it stands on the ground among the party. */
export const BANNER = 'War Banner';
// How many skills an enhancer or a sabotager knows, by star tier (index = stars). One who earns a
// star learns the next (learnSupport in units.js).
export const SUPPORT_LEARN = [0, 1, 2, 2, 3, 3, 4];
// What enhancer and sabotager skills do in a real-time fight (js/supportskills.js).
export const SUPPORT = {
  Vigor: 0.2, // shield, as a share of max health
  Fury: 1.3, // damage
  Haste: 0.7, // time between attacks
  Ward: 0.7, // damage taken
  Focus: 1.2, // damage (and ranged shots never miss)
  Edge: 0.2, // extra crit chance (crits also hit +50% harder)
  Pierce: 1.1, // damage (and monster armour is ignored)
  'War Banner': 1.3, // attack speed of those beside it
  Slow: 0.55, // monster speed and attack rate
  Hex: 0.6, // monster damage
  Silence: 3, // seconds in which no monster can cast (and none lands a critical hit while it lasts)
  Wither: 1.25, // monsters take this much more damage
  Snare: 2.5, // seconds a monster in it is held
};
// Using them. mp: mana cost, of the RAID.mana they start with. cd: seconds before the same one can be
// used again. time: seconds it lasts (Vigor's shield stays until it is used up). They work on the
// whole party, or on every monster, except for the two laid on the ground: r is how far those reach,
// most how many monsters the snare holds. breaks: ends monsters' casts (js/raidcasts.js).
/** @type {Record<string, {mp: number, cd: number, time: number, r?: number, most?: number, breaks?: boolean, aim?: string}>} */
export const SUPPORT_USE = {
  Vigor: { mp: 20, cd: 12, time: 0 },
  Fury: { mp: 20, cd: 12, time: 10 },
  Haste: { mp: 20, cd: 12, time: 10 },
  Ward: { mp: 20, cd: 12, time: 10 },
  Focus: { mp: 20, cd: 12, time: 10 },
  Edge: { mp: 20, cd: 12, time: 10 },
  Pierce: { mp: 20, cd: 12, time: 10 },
  'War Banner': { mp: 15, cd: 14, time: 10, r: 110 },
  Slow: { mp: 20, cd: 12, time: 10 },
  Hex: { mp: 20, cd: 12, time: 10 },
  Silence: { mp: 20, cd: 12, time: 10, breaks: true },
  Wither: { mp: 20, cd: 12, time: 10 },
  Snare: { mp: 15, cd: 10, time: 8, r: 45, most: 3, aim: 'ground' },
};
// The picture (ICONS.buffs in icons.js) on every champion's portrait while an enhancer's skill
// works on the party; wall: the tank's Shield Wall, on the tank; wind and leech: health of their own
// coming back (js/selfheal.js).
export const BUFF_ICON = {
  Vigor: 'shield',
  Fury: 'fury',
  Haste: 'haste',
  Ward: 'ward',
  Focus: 'focus',
  Edge: 'edge',
  Pierce: 'pierce',
  wall: 'shield-wall',
  wind: 'second-wind',
  leech: 'blood-thirst',
};
// Healer spells. Each healer learns their own mix (HEAL_LEARN per star tier), so no two
// healers are quite alike. To add a spell, add a row using one of the existing types:
//   instant: heals one ally right away
//   hot:     heal over time; heals one ally every second for `dur` seconds
//   cast:    stands still for `cast` seconds, then heals one ally for a large amount
//   group:   heals every ally within `range` of the healer
//   cleanse: takes one ailment (AILMENTS in js/monsters.js) off one ally
// now: a heal over time that also heals this much at once.
// pow scales the healer's base heal (RAID.healBase + attack x RAID.healAtk).
// mp: mana cost. cd: seconds before the same spell can be used again.
// range: how far the healer can reach an ally; for group heals, the radius around the healer.
// icon: the spell's own picture (ICONS.spells in icons.js); none yet.
// buff: for heal-over-time spells, the picture on the portrait of the ally it heals while it
// lasts (ICONS.buffs in icons.js).
// Shown as a ring on the ground when the spell is pressed and held in battle.
export const HEAL_SKILLS = {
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
    buff: 'heal-over-time',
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
    buff: 'heal-over-time',
    mp: 32,
    cd: 8,
    now: 0.4,
    pow: 0.22,
    dur: 12,
    range: 280,
    d: 'Heals a little at once, then every second for 12 seconds.',
  },
  grace: {
    n: 'Sunlit Grace',
    type: 'cast',
    mp: 35,
    cd: 5,
    pow: 3,
    cast: 1.8,
    range: 340,
    d: 'A 1.8-second prayer that heals one ally for a large amount.',
  },
  radiance: {
    n: 'Dawnbreak Radiance',
    type: 'cast',
    mp: 55,
    cd: 12,
    pow: 5.5,
    cast: 3,
    range: 380,
    d: 'A 3-second invocation that can save an ally from the brink.',
  },
  chorus: {
    n: 'Choir of Dawn',
    type: 'group',
    mp: 45,
    cd: 10,
    pow: 1,
    range: 220,
    d: 'Heals every ally nearby.',
  },
  tide: {
    n: 'Gentle Tide',
    type: 'group',
    mp: 28,
    cd: 6,
    pow: 0.65,
    range: 160,
    d: 'A soft wave that heals allies close by.',
  },
  cleanse: {
    n: 'Cleanse',
    type: 'cleanse',
    mp: 15,
    cd: 8,
    range: 260,
    d: 'Takes one bleed, poison, chill or weakness off an ally.',
  },
};
// How many healer spells a healer knows, by star tier (index = stars).
export const HEAL_LEARN = [0, 2, 3, 3, 4, 4, 5];
// Damage dealer skills, randomized per champion (DPS_LEARN per star tier). `for`: the classes that
// can learn it (also: melee for Brawlers and Assassins, ranged for the rest). More of them, one
// class at a time: js/classtables.js.
// To add a skill, add a row using one of the existing types:
//   bleed:  hits one goblin and makes it bleed, taking pow x attack every second for `dur` seconds
//   cleave: hits every goblin within `range` of the champion for pow x attack (melee)
//   volley: hits every goblin within `range` of the target for pow x attack (ranged)
//   leech:  strikes one goblin for hit x attack; for `dur` seconds, pow of the damage their blows do comes back to them as health; on
//           their own they use it below `at` of their health (js/selfheal.js)
export const DPS_SKILLS = {
  bleed: {
    n: 'Bleed',
    type: 'bleed',
    for: ['Assassin'],
    mp: 25,
    cd: 7,
    pow: 0.5,
    dur: 6,
    d: 'Opens a wound that bleeds for 6 seconds. Their next blow on it is a sure critical hit.',
  },
  cleave: {
    n: 'Cleave',
    type: 'cleave',
    for: ['Brawler'],
    mp: 30,
    cd: 6,
    pow: 1,
    range: 45,
    d: 'Hits every monster within reach.',
  },
  whirl: {
    n: 'Whirlwind',
    type: 'spin',
    for: ['Brawler'],
    mp: 45,
    cd: 12,
    pow: 0.6,
    range: 70,
    dur: 3,
    d: 'Spins for 3 seconds while walking, hitting everything around.',
  },
  volley: {
    n: 'Volley',
    type: 'volley',
    for: ['Archer'],
    mp: 40,
    cd: 10,
    pow: 1.4,
    range: 60,
    aim: true,
    d: 'Rains shots on a group of monsters.',
  },
  barrage: {
    n: 'Barrage',
    type: 'rain',
    for: ['Archer'],
    mp: 55,
    cd: 14,
    pow: 0.6,
    range: 80,
    aim: 'ground',
    dur: 4,
    d: 'Arrows rain on one spot for 4 seconds. Best on monsters that cannot run.',
  },
  thirst: {
    n: 'Blood Thirst',
    type: 'leech',
    for: ['melee'],
    mp: 35,
    cd: 15,
    hit: 1.5,
    pow: 0.35,
    dur: 8,
    at: 0.8,
    d: 'A vicious blow, then 8 seconds in which 35% of the damage of their blows heals them. It keeps this fighter going; it does not protect the party.',
  },
};
// aim: true on any skill or spell that hits `range` round its target: its button can be held and slid
// to put the area where the player wants it (js/aim.js).
// breaks: true on any skill or spell: landing on a monster, it ends its cast (js/raidcasts.js).
// Assassin-only skills (`for` can name a class as well as melee/ranged):
//   vanish: hides for `dur` seconds; goblins lose track, and the next strike deals pow x damage
//   step:   blinks behind a goblin hunting an ally within `reach`, else the furthest within `any`, and
//           strikes it for pow x attack
//   clone:  splits off a shadow twin with pow x health and attack that fights for `dur` seconds; used with
//           monsters within `reach`, some of which turn on it
Object.assign(DPS_SKILLS, {
  vanish: {
    n: 'Vanish',
    type: 'vanish',
    for: ['Assassin'],
    mp: 30,
    cd: 14,
    pow: 2,
    dur: 3,
    d: 'Melts into the shadows for 3 seconds. Monsters lose track, and their next ordinary blow deals double damage.',
  },
  shadowstep: {
    n: 'Shadow Step',
    type: 'step',
    for: ['Assassin'],
    mp: 25,
    cd: 8,
    pow: 1.5,
    reach: 320,
    aim: 'one',
    any: 260,
    breaks: true,
    d: 'Blinks behind a monster that is hunting an ally and strikes it. Breaks its cast.',
  },
  clone: {
    n: 'Shadow Clone',
    type: 'clone',
    for: ['Assassin'],
    mp: 45,
    cd: 18,
    pow: 0.5,
    reach: 150,
    dur: 10,
    d: 'Splits off a shadow twin with half their strength. It fights for 10 seconds and draws monsters away.',
  },
});
Object.assign(DPS_SKILLS, CLASS_SKILLS);
// How many damage skills a damage dealer knows, by star tier (index = stars).
export const DPS_LEARN = [0, 1, 2, 2, 3, 3, 4];
// The plain attack of a tank (the Guardian): a combo of three swings (the owner, 1 January 2027). Each is
// a plain blow in all but looks: the same damage for good, by the owner's word, and the shield's has none
// of Shield Bash's effects. k: which one (how it looks: js/swingpose.js); bare: what it is without a
// shield. pause: after so many seconds without a swing the next one is the first again. step: how far a
// swing carries a tank whom the player is walking, in level units (20 to a metre), and in how many
// seconds. (Whose swing it is and the step: js/tankswings.js.)
/** @type {{ swings: { k: string, bare?: string }[], pause: number, step: { far: number, time: number } }} */
export const TANK_SWINGS = {
  swings: [
    { k: 'right' }, // a cut from the right
    { k: 'shield', bare: 'left' }, // a punch with the shield, or a cut back from the left
    { k: 'over' }, // from over the head: the finish
  ],
  pause: 2.5,
  step: { far: 10, time: 0.2 },
};
// What a tank learns, beside the skills every tank has (RAID.skill, wallAt, sweep in
// js/dungeons.js). star: from which star on (learnTank in js/units.js).
//   regen: pow of their full health comes back every second for `dur` seconds; on their own they
//          use it below `at` of their health, in a real fight (js/selfheal.js)
/** @type {Record<string, { n: string, type: 'regen', star: number, mp: number, cd: number, pow: number, dur: number, at: number, d: string }>} */
export const TANK_SKILLS = {
  wind: {
    n: 'Second Wind',
    type: 'regen',
    star: 1,
    mp: 30,
    cd: 40,
    pow: 0.02,
    dur: 8,
    at: 0.55,
    d: 'Brings back 2% of their full health every second for 8 seconds. Monsters nearby grow angrier at the guardian.',
  },
};
// Mage spells, one path per element. A mage walks their own element's path: each spell
// unlocks at level `lv`. Higher-star mages start further along (MAGE_HEADSTART levels per
// star above 1). Monster families' element weaknesses (FAMILY in js/monsters.js) apply to every spell.
// Spell types:
//   dot:    hits one goblin and burns it for pow x attack every second for `dur` seconds
//   volley: hits every goblin within `range` of the target for pow x attack
//   slow:   like volley, and slows the goblins hit for `dur` seconds
//   chain:  hits the target, then jumps to `jumps` more goblins nearby
// And one thing only their element does (js/classskills.js):
//   ground (fire):  the ground burns for `dur` seconds, taking pow x attack every second
//   daze (earth):   seconds everyone hit stands dazed (never a boss)
//   push, pull (wind): how far those hit are blown away, or drawn together
//   (water slows, lightning jumps)
export const MAGE_SPELLS = {
  fire: [
    {
      n: 'Ember Bolt',
      type: 'dot',
      lv: 1,
      mp: 20,
      cd: 5,
      pow: 0.4,
      dur: 5,
      d: 'Sets a monster ablaze, burning every second for 5 seconds.',
    },
    {
      n: 'Fireball',
      type: 'volley',
      lv: 20,
      mp: 40,
      cd: 9,
      pow: 1.6,
      range: 60,
      aim: true,
      ground: { pow: 0.3, dur: 3 },
      d: 'Explodes on a group of monsters and leaves the ground burning for 3 seconds.',
    },
    {
      n: 'Inferno',
      type: 'volley',
      lv: 45,
      mp: 70,
      cd: 16,
      pow: 2.8,
      range: 95,
      aim: true,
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
      d: 'Chills a monster and any beside it for 4 seconds.',
    },
    {
      n: 'Tidal Crash',
      type: 'slow',
      lv: 20,
      mp: 45,
      cd: 10,
      pow: 1.3,
      range: 70,
      aim: true,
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
      aim: true,
      dur: 6,
      d: 'A whirlpool that batters and slows a big group.',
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
      daze: 0.5,
      d: 'A spike of rock hits a monster and any beside it, and dazes them for a moment.',
    },
    {
      n: 'Quake',
      type: 'volley',
      lv: 20,
      mp: 45,
      cd: 11,
      pow: 1.2,
      range: 75,
      aim: true,
      daze: 0.8,
      d: 'Shakes the ground: monsters are hurt and stand dazed for a moment.',
    },
    {
      n: 'Landslide',
      type: 'volley',
      lv: 45,
      mp: 75,
      cd: 17,
      pow: 3,
      range: 90,
      aim: true,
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
      push: 40,
      d: 'A cutting gust that strikes up to 3 monsters and blows them back.',
    },
    {
      n: 'Cyclone',
      type: 'volley',
      lv: 20,
      mp: 40,
      cd: 10,
      pow: 1,
      range: 80,
      aim: true,
      pull: 60,
      d: 'A whirlwind that buffets a group and pulls it together.',
    },
    {
      n: 'Tempest',
      type: 'chain',
      lv: 45,
      mp: 65,
      cd: 14,
      pow: 1.6,
      jumps: 6,
      d: 'A storm of blades that hits up to 7 monsters.',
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
      breaks: true,
      d: 'A jolt that arcs between up to 3 monsters and breaks their casts.',
    },
    {
      n: 'Chain Lightning',
      type: 'chain',
      lv: 20,
      mp: 45,
      cd: 10,
      pow: 1.4,
      jumps: 4,
      d: 'Lightning that leaps through up to 5 monsters.',
    },
    {
      n: 'Thunderstorm',
      type: 'volley',
      lv: 45,
      mp: 75,
      cd: 17,
      pow: 3,
      range: 100,
      aim: true,
      d: 'Calls bolts down on a wide area.',
    },
  ],
};
export const MAGE_HEADSTART = 10;
