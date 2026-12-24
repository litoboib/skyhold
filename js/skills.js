import { CLASS_SKILLS } from './classtables.js';
// Skill data: role skills, support (enhancer and sabotager) skills, healer skills, damage dealer
// skills and mage spells.
export const SKILLS = {
  enhancer: ['Vigor', 'Fury', 'Haste', 'Ward', 'Focus', 'Edge', 'Pierce'],
  sabotager: ['Slow', 'Hex', 'Silence', 'Wither'],
};
export const DESC = {
  Vigor: 'Shields the team with bonus health.',
  Fury: 'Raises team attack by 30%.',
  Haste: 'Makes the team attack faster.',
  Ward: 'Reduces damage taken by 30%.',
  Focus: 'Team deals 15% more damage and misses less.',
  Edge: 'Raises team crit chance and crit damage.',
  Pierce: 'Team attacks ignore enemy armor.',
  Slow: 'Enemies move and attack more slowly.',
  Hex: 'Enemies deal 40% less damage.',
  Silence: 'Enemies cannot land critical hits.',
  Wither: 'Enemies take 25% more damage.',
  Archer:
    'Fires quick shots and rarely misses. Bows, longbows and crossbows each shoot differently.',
  Mage: 'Ignores armor and splashes nearby enemies.',
  Brawler: 'Very sturdy, with extra health and armor.',
  Assassin: 'High crit chance, and critical hits that strike harder.',
  Necromancer:
    'A dark mage. Ignores armor and raises fallen enemies as skeleton minions that fight for the team and soak up hits.',
};
// What enhancer and sabotager skills do in a real-time fight.
export const SUPPORT = {
  every: 12, // seconds between uses
  time: 6, // seconds each lasts
  Vigor: 0.2, // shield, as a share of max health
  Fury: 1.3, // damage
  Haste: 0.7, // time between attacks
  Ward: 0.7, // damage taken
  Focus: 1.15, // damage
  FocusAcc: 10, // and accuracy for ranged shots (RAID.acc)
  Edge: 0.2, // extra crit chance (crits also hit +50% harder)
  Pierce: 1, // ignore monster armour
  Slow: 0.55, // monster speed and attack rate
  Hex: 0.6, // monster damage
  Silence: 0, // monsters cannot land critical hits
  Wither: 1.25, // monsters take this much more damage
};
// The picture (ICONS.buffs in icons.js) on every champion's portrait while an enhancer's skill
// works on the party; wall: the tank's Shield Wall, on the tank.
export const BUFF_ICON = {
  Vigor: 'shield',
  Fury: 'fury',
  Haste: 'haste',
  Ward: 'ward',
  Focus: 'focus',
  Edge: 'edge',
  Pierce: 'pierce',
  wall: 'shield-wall',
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
export const DPS_SKILLS = {
  bleed: {
    n: 'Bleed',
    type: 'bleed',
    for: ['Assassin'],
    mp: 25,
    cd: 7,
    pow: 0.5,
    dur: 6,
    d: 'Opens a wound that bleeds for 6 seconds. Their next blow on it is a sure critical.',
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
};
// aim: true on any skill or spell that hits `range` round its target: its button can be held and slid
// to put the area where the player wants it (js/aim.js).
// breaks: true on any skill or spell: landing on a monster, it ends its cast (js/raidcasts.js).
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
    d: 'Melts into the shadows for 3 seconds. Monsters lose track, and the next strike deals double damage.',
  },
  shadowstep: {
    n: 'Shadow Step',
    type: 'step',
    for: ['Assassin'],
    mp: 25,
    cd: 8,
    pow: 1.5,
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
    dur: 10,
    d: 'Splits off a shadow twin with half their strength. It fights for 10 seconds and draws monsters away.',
  },
});
Object.assign(DPS_SKILLS, CLASS_SKILLS);
// How many damage skills a damage dealer knows, by star tier (index = stars).
export const DPS_LEARN = [0, 1, 2, 2, 3, 3, 4];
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
