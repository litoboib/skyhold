// Data: the Guardian's three paths (Vanguard, Revenant, Gravewarden) and the Mage's (Hellbinder,
// Veilweaver, Storm Thief), from the owner's packages (docs/proposals/skills-package/ and mage-healer-package/; how
// they were fitted to this game: docs/proposals/SKILLS_FIT.md and MAGE_HEALER_FIT.md). The healer's rows
// are in js/pathtables3.js, and are part of the same tables.
// Which skills may stand where: js/guardpath.js. What they do in a fight: js/pathskills.js and
// js/pathfight.js.
//
// The numbers are today's Guardian's, times what the package makes of the same job: its Sweeping
// Slash hits for 1.5 and its Whirlwind Slash for 1.6, ours hits for 0.9, so our Whirlwind hits for
// 0.96. So with waiting times, and with the lengths of what both have. What today's skill has no
// equal to keeps the package's length and share of health. Reach: 20 level units to the package's
// metre for blows, 33 for shouts and shelter. A Mage's numbers are made the same way from the plain
// bolt and the spells of the elements; 20 to the metre for all of theirs.

// (The Archer's: js/pathtables2.js. The Assassin's: js/pathtables4.js.)
import { CLASSES2, PATHS2, SKILLS2 } from './pathtables2.js';
import { CLASSES4, PATHS4, SKILLS4 } from './pathtables4.js';
import { HEALER_CLASS, HEALER_PATHS, HEALER_SKILLS } from './pathtables3.js';

// The classes that have paths. n: what they are called on screen. role (and cls: a class of damage
// dealer): who belongs to it. wants: the jobs a bar should have, and the warning if it has none
// (`paths.warn.` in js/text.js). turn: the order in which one who acts by themselves tries the jobs.
/** @type {Record<string, { n: string, role: string, cls?: string, wants: Record<string, string>, turn: string[] }>} */
export const PATH_CLASSES = {
  guardian: {
    n: 'Guardian',
    role: 'tank',
    wants: { guard: 'no_guard', break: 'no_interrupt' },
    turn: ['guard', 'last', 'break', 'taunt'],
  },
  // (Any Mage, of any element, which stays theirs: the owner has not decided otherwise.)
  mage: {
    n: 'Mage',
    role: 'damage',
    cls: 'Mage',
    wants: { break: 'no_interrupt' },
    turn: ['break', 'guard', 'bind', 'name', 'last', 'area', 'line', 'focus'],
  },
  ...CLASSES2,
  ...CLASSES4,
  ...HEALER_CLASS,
};
// The levels at which things open. star: how many levels each star above the first counts as (as
// MAGE_HEADSTART in js/skills.js does for mages); 0: stars count for nothing.
export const PATH_LV = { path: 15, rank2: 20, ultimate: 30, mastery: 40, star: 0 };
// Champions stand in front of a blow while it comes from within this arc (radians) before them.
export const PATH_FRONT = (Math.PI * 2) / 3;
// The least of a blow all of a path's protection together leaves; the most a barrier holds, as a
// share of health.
export const PATH_CAP = { takes: 0.2, barrier: 0.25 };

// of: whose path it is (PATH_CLASSES). hp: times their class's health. takes: the share of a blow they
// take. speed: times their speed.
// threat: times the attention their blows draw. signature: the taunt every one of the path has.
//   passive: what they have without a button, [rank 1, rank 2] where it grows.
//     brace:  after `hits` blows from the front (at most one each `gap` seconds, none further apart
//             than `quiet`), the next within `last` seconds does `less` less
//     debt:   the share `delay` of a blow lands `last` seconds later; each basic attack that hits
//             clears `clear` of full health, the oldest first
//     bells:  each basic attack that hits stores a bell, `most` at once; each adds `each` of full
//             health to Burial Shroud
//     crumble: every hit counts on the monster it lands on; the last of `hits` bursts: `pow` more on it
//             and `near` on up to `most` others within `r`
//     echo:    a basic attack on a monster in chains does `pow` on each other one in them
//     note:    a barrier of `holds` plain heals for `last` seconds, with the signature heal; if a blow
//              breaks it, it does `pow` to the monsters within `r`
//     spark:   the first bolt of each False Name on a monster does `pow` on one other within `r`
//   masteries: one of two. needs: the skill without which it does nothing.
/** @type {Record<string, any>} */
export const PATHS = {
  vanguard: {
    n: 'Vanguard',
    of: 'guardian',
    gear: 'Sword and shield',
    d: 'Turns the pack away from the party, holds the narrow place and covers both allies.',
    weak: 'A blow from the side or from behind gets past Stand Fast. Face the biggest threat.',
    hp: 1.1,
    takes: 0.9,
    speed: 0.95,
    threat: 1,
    signature: 'vanguard_commanding_roar',
    passive: {
      id: 'vanguard_stand_fast',
      n: 'Stand Fast',
      type: 'brace',
      hits: 3,
      gap: 0.5,
      quiet: 4,
      last: 5,
      less: [0.35, 0.5],
      d: [
        'After 3 blows from the front, the next one within 5 seconds does 35% less damage.',
        'After 3 blows from the front, the next one within 5 seconds does 50% less damage.',
      ],
    },
    masteries: {
      vanguard_bulwark: {
        n: 'Bulwark',
        needs: 'vanguard_iron_fortress',
        r: 233,
        ally: 0.75,
        d: 'Iron Fortress reaches allies much further away, and they take 25% less damage.',
      },
      vanguard_reprisal: {
        n: 'Reprisal',
        needs: '',
        pow: 1.2,
        last: 4,
        d: 'When Stand Fast softens a blow, the next basic attack within 4 seconds does an extra 120% damage.',
      },
    },
  },
  revenant: {
    n: 'Revenant',
    of: 'guardian',
    gear: 'Any weapon, best with two hands',
    d: 'Takes a share of the party’s wounds, and strikes the damage away before it lands.',
    weak: 'Wounds that are not struck away land after all, and can kill. Stay close and keep hitting.',
    hp: 1,
    takes: 1.025,
    speed: 1.05,
    threat: 0.91,
    signature: 'revenant_death_grip',
    passive: {
      id: 'revenant_borrowed_time',
      n: 'Borrowed Time',
      type: 'debt',
      delay: [0.2, 0.3],
      last: 5,
      clear: 0.015,
      d: [
        '20% of every blow lands 5 seconds later. Each basic attack that hits clears 1.5% of full health from what is still to land.',
        '30% of every blow lands 5 seconds later. Each basic attack that hits clears 1.5% of full health from what is still to land.',
      ],
    },
    masteries: {
      revenant_long_fuse: {
        n: 'Long Fuse',
        needs: '',
        last: 7,
        d: 'Borrowed Time gives 7 seconds to clear a wound.',
      },
      revenant_red_reckoning: {
        n: 'Red Reckoning',
        needs: '',
        hits: 3,
        pow: 0.9,
        d: 'After 3 basic attacks that cleared a wound, the next one does an extra 90% damage.',
      },
    },
  },
  gravewarden: {
    n: 'Gravewarden',
    of: 'guardian',
    gear: 'Hammer and coffin shield',
    d: 'Every hammer blow rings a bell. The bells become a barrier, or one great burst.',
    weak: 'The slowest of the three, and in need of time to gather bells.',
    hp: 1.15,
    takes: 0.975,
    speed: 0.875,
    threat: 1.05,
    signature: 'gravewarden_funeral_bell',
    passive: {
      id: 'gravewarden_soul_reservoir',
      n: 'Soul Reservoir',
      type: 'bells',
      most: 3,
      each: [0.02, 0.03],
      d: [
        'Each basic attack that hits stores a bell, up to 3. Burial Shroud grows by 2% of full health for each.',
        'Each basic attack that hits stores a bell, up to 3. Burial Shroud grows by 3% of full health for each.',
      ],
    },
    masteries: {
      gravewarden_shelter: {
        n: 'Shelter',
        needs: 'gravewarden_burial_shroud',
        bells: 3,
        r: 133,
        barrier: 0.06,
        last: 6,
        d: 'Burial Shroud with 3 bells also gives allies nearby a barrier of 6% of their health for 6 seconds.',
      },
      gravewarden_last_toll: {
        n: 'Last Toll',
        needs: 'gravewarden_open_the_coffin',
        bells: 3,
        pow: 1.2,
        after: 1,
        d: 'Open the Coffin with 3 bells strikes the same place again 1 second later for 120% damage.',
      },
    },
  },
  hellbinder: {
    n: 'Hellbinder',
    of: 'mage',
    gear: 'Any staff or wand',
    d: 'A devil’s own contract, turned against him: chains a pack together, so that what one suffers all suffer.',
    weak: 'The chains fall off whoever gets out of sight. To snap them early gives up their echoes.',
    hp: 1,
    takes: 1,
    speed: 1,
    threat: 1,
    signature: 'hellbinder_chain_pact',
    passive: {
      id: 'hellbinder_fine_print',
      n: 'Fine Print',
      type: 'echo',
      pow: [0.3, 0.55],
      d: [
        'A basic attack on a monster in chains also does 30% damage to every other one in them. One alone takes it itself.',
        'A basic attack on a monster in chains also does 55% damage to every other one in them. One alone takes it itself.',
      ],
    },
    masteries: {
      hellbinder_blood_ink: {
        n: 'Blood Ink',
        needs: '',
        secs: 7,
        pow: 0.2,
        d: 'Chain Pact lasts 7 seconds, and a monster alone in chains takes 20% damage more each time.',
      },
      hellbinder_broken_seals: {
        n: 'Broken Seals',
        needs: 'hellbinder_foreclose',
        pow: 0.2,
        most: 3,
        d: 'Foreclose does 20% damage more for each basic attack that echoed in this pact, up to 3.',
      },
    },
  },
  veilweaver: {
    n: 'Veilweaver',
    of: 'mage',
    gear: 'Any staff or wand',
    d: 'Veyra’s craft: cuts the Mist into ribbons, and turns monsters to ash at the third touch.',
    weak: 'Monsters that move on escape the second strike of Last Bloom. Slow them first.',
    hp: 1,
    takes: 1,
    speed: 1,
    threat: 1,
    signature: 'veilweaver_draw_the_veil',
    passive: {
      id: 'veilweaver_crumble',
      n: 'Crumble',
      type: 'crumble',
      hits: 3,
      pow: [0.5, 0.7],
      near: [0.25, 0.35],
      r: 40,
      most: 5,
      d: [
        'Every 3rd hit on a monster bursts: 50% damage more to it, and 25% to up to 5 others right beside it.',
        'Every 3rd hit on a monster bursts: 70% damage more to it, and 35% to up to 5 others right beside it.',
      ],
    },
    masteries: {
      veilweaver_pale_thread: {
        n: 'Pale Thread',
        needs: '',
        pow: 0.45,
        d: 'Crumble does 45% damage more to a monster that stands alone.',
      },
      veilweaver_ash_garden: {
        n: 'Ash Garden',
        needs: 'veilweaver_last_bloom',
        r: 100,
        again: 0.2,
        d: 'The petals of Last Bloom fall wider, and do 20% damage more to a monster the roses hit too.',
      },
    },
  },
  storm_thief: {
    n: 'Storm Thief',
    of: 'mage',
    gear: 'Any staff or wand',
    d: 'Garran Rusk’s craft, whom the storm freed from the block: writes a false name on a monster, and lightning comes for it.',
    weak: 'Where the name falls next is left to chance. One monster alone gives few sparks.',
    hp: 1,
    takes: 1,
    speed: 1,
    threat: 1,
    signature: 'storm_thief_false_name',
    passive: {
      id: 'storm_thief_first_contact',
      n: 'First Contact',
      type: 'spark',
      pow: [0.25, 0.5],
      r: 80,
      d: [
        'The first bolt of each False Name on a monster throws a spark at one near it for 25% damage.',
        'The first bolt of each False Name on a monster throws a spark at one near it for 50% damage.',
      ],
    },
    masteries: {
      storm_thief_stolen_thunder: {
        n: 'Stolen Thunder',
        needs: 'storm_thief_false_name',
        bolts: 3,
        pow: 0.4,
        d: 'If all bolts of False Name strike the same monster, the last does 40% damage more.',
      },
      storm_thief_open_circuit: {
        n: 'Open Circuit',
        needs: 'storm_thief_false_name',
        pow: 0.5,
        d: 'First Contact throws a second spark, half as strong, at another monster.',
      },
    },
  },
  ...PATHS2,
  ...PATHS4,
  ...HEALER_PATHS,
};

// Each skill. job: strike (the basic attack), taunt, break, area, line, focus (one monster), bind, name, guard or last
// (the ultimate). spell: cast from afar; what such a row holds is told in js/pathspells.js.
// bank: where it may stand: primary (the first place), signature (the second), flex (the third to
// the fifth) or ultimate (the sixth). lv: the level it opens at. slot: its place in a new bar.
//   pow: times their attack; every (a strike): seconds between blows; cd: the wait.
//   r: reach; arc: how wide a swing opens (radians, none: all round); dash: how far they run for it.
//   shield: needs one, as Shield Bash does. breaks: ends a monster's cast. daze: seconds.
//   undo: the share of all wounds still to land that goes. clear: as much of full health of them.
//   marks: for `last` seconds, basic attacks on this monster clear so much more.
//   third: what every third basic attack that hits does.
//   also, always: what an area skill does besides hitting: `also` at most once in `rest` seconds
//   (ours come round four times as often as the package's), `always` every time.
/** @type {Record<string, any>} */
export const PATH_SKILLS = {
  // ---------- Vanguard ----------
  vanguard_shielded_strike: {
    ...{ n: 'Shielded Strike', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 0.9,
    every: 0.99,
    third: { slow: 0.2, last: 2 },
    d: 'Quick blows of 90% damage. Every third slows the monster by 20% for 2 seconds.',
  },
  vanguard_commanding_roar: {
    ...{ n: 'Commanding Roar', job: 'taunt', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 8 },
    cow: 0.85,
    last: 4,
    d: 'A Taunt. The monsters it reaches do 15% less damage to the rest of the party for 4 seconds.',
  },
  vanguard_crushing_bash: {
    ...{ n: 'Crushing Bash', job: 'break', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 8, r: 70, shield: true, breaks: true },
    pow: 1.4,
    daze: 2.25,
    d: 'Smashes one monster for 140% damage, breaks its cast and dazes it for 2.25 seconds.',
  },
  vanguard_whirlwind_slash: {
    ...{ n: 'Whirlwind Slash', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 1.5, r: 60 },
    pow: 0.96,
    always: { push: 20 },
    d: 'Hits every monster close by for 96% damage and pushes it back a little.',
  },
  vanguard_iron_fortress: {
    ...{ n: 'Iron Fortress', job: 'guard', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 20 },
    takes: 0.36,
    ally: 0.8,
    r: 133,
    last: 5,
    d: 'For 5 seconds the guardian takes 64% less damage, and allies nearby 20% less.',
  },
  vanguard_unbreakable: {
    ...{ n: 'Unbreakable', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 40 },
    takes: 0.75,
    last: 8,
    d: 'Second Wind, and for its 8 seconds 25% less damage.',
  },
  vanguard_sentry_cut: {
    ...{ n: 'Sentry Cut', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 1.1,
    every: 1.32,
    third: { barrier: 0.03, last: 4 },
    d: 'Slower blows of 110% damage. Every third gives the nearest ally a barrier of 3% of their health for 4 seconds.',
  },
  vanguard_shield_rush: {
    ...{ n: 'Shield Rush', job: 'break', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 10, dash: 100, shield: true, breaks: true },
    pow: 1.1,
    daze: 1.5,
    d: 'Runs at a monster, hits it for 110% damage, breaks its cast and dazes it for 1.5 seconds.',
  },
  vanguard_hold_the_line: {
    ...{ n: 'Hold the Line', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 2, r: 100, arc: Math.PI, rest: 8 },
    pow: 0.78,
    also: { slow: 0.45, last: 3 },
    d: 'A long half circle for 78% damage. Once every 8 seconds it also slows them by 45% for 3 seconds.',
  },
  // ---------- Revenant ----------
  revenant_runeblade_strike: {
    ...{ n: 'Runeblade Strike', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.21,
    every: 1.21,
    d: 'Heavy swings of 121% damage. Each that hits clears a wound.',
  },
  revenant_death_grip: {
    ...{ n: 'Death Grip', job: 'taunt', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 8 },
    pulls: 3,
    pact: 0.25,
    most: 0.1,
    r: 200,
    last: 4,
    d: 'A Taunt that drags 3 monsters close. For 4 seconds the guardian takes on 25% of the blows that hit allies nearby, up to 10% of their own full health, as wounds still to land.',
  },
  revenant_blood_strike: {
    ...{ n: 'Blood Strike', job: 'break', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 8, r: 70, breaks: true },
    pow: 1.6,
    marks: 0.01,
    last: 4,
    d: 'Hits one monster for 160% damage and breaks its cast. For 4 seconds basic attacks on it clear 1% more of full health.',
  },
  revenant_soul_cleave: {
    ...{ n: 'Soul Cleave', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 1.5, r: 70, arc: (Math.PI * 5) / 4, rest: 6 },
    pow: 1.11,
    always: { push: 20 },
    also: { clear: 0.01, most: 3 },
    d: 'A wide swing for 111% damage. Once every 6 seconds it also clears 1% of full health in wounds for each monster hit, up to 3%.',
  },
  revenant_bone_armor: {
    ...{ n: 'Bone Armor', job: 'guard', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 20 },
    takes: 0.57,
    last: 5,
    undo: 0.5,
    d: 'Clears 50% of the wounds still to land, and for 5 seconds takes 43% less damage.',
  },
  revenant_refuse_death: {
    ...{ n: 'Refuse Death', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 40 },
    undo: 1,
    saves: 4, // (the owner's word, 31 December 2026: allowed with permanent death)
    d: 'Second Wind, every wound still to land is cleared at once, and for 4 seconds the first killing blow leaves them at 1 health.',
  },
  revenant_quick_draw: {
    ...{ n: 'Quick Draw', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 0.82,
    every: 0.88,
    d: 'Quick swings of 82% damage, which clear wounds more often.',
  },
  revenant_grave_step: {
    ...{ n: 'Grave Step', job: 'break', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 10, dash: 120, breaks: true },
    pow: 1.3,
    clear: 0.02,
    d: 'Rushes at a monster, hits it for 130% damage, breaks its cast and clears 2% of full health in wounds.',
  },
  revenant_reaping_wheel: {
    ...{ n: 'Reaping Wheel', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 2, r: 60, rest: 8 },
    pow: 1.2,
    always: { push: 20 },
    also: { barrier: 0.04, last: 3 },
    d: 'Spins for 120% damage to all close by. Once every 8 seconds it also gives the guardian a barrier of 4% of their health for 3 seconds.',
  },
  // ---------- Gravewarden ----------
  gravewarden_executioners_hammer: {
    ...{ n: 'Executioner’s Hammer', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.14,
    every: 1.32,
    d: 'Heavy blows of 114% damage. Each that hits stores a bell.',
  },
  gravewarden_funeral_bell: {
    ...{ n: 'Funeral Bell', job: 'taunt', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 8 },
    slow: 0.3,
    last: 3,
    d: 'A Taunt. The monsters it reaches walk 30% slower for 3 seconds.',
  },
  gravewarden_coffin_slam: {
    ...{ n: 'Coffin Slam', job: 'break', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 8, r: 70, arc: (Math.PI * 3) / 4, shield: true, breaks: true },
    pow: 1.3,
    daze: 1.5,
    d: 'Slams all in front for 130% damage, breaks their casts and knocks them down for 1.5 seconds.',
  },
  gravewarden_soul_harvest: {
    ...{ n: 'Soul Harvest', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 1.5, r: 60, rest: 6 },
    pow: 0.87,
    always: { push: 20 },
    also: { bells: 1 },
    d: 'Hits every monster close by for 87% damage. Once every 6 seconds it also stores 1 bell.',
  },
  gravewarden_burial_shroud: {
    ...{ n: 'Burial Shroud', job: 'guard', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 20 },
    barrier: 0.08,
    last: 6,
    d: 'Spends every bell on a barrier for 6 seconds: 8% of full health, and more for each bell.',
  },
  gravewarden_open_the_coffin: {
    ...{ n: 'Open the Coffin', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 40, r: 100 },
    pow: 2,
    bell: 0.6,
    d: 'Second Wind, and a burst round the guardian for 200% damage, 60% more for each bell it spends.',
  },
  gravewarden_knell: {
    ...{ n: 'Knell', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 0.76,
    every: 0.99,
    d: 'Quick blows of 76% damage, which fill the coffin sooner.',
  },
  gravewarden_pallbearers_hook: {
    ...{ n: 'Pallbearer’s Hook', job: 'break', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 10, r: 120, breaks: true },
    pow: 1,
    pull: true,
    d: 'Hits one monster further off for 100% damage, breaks its cast and drags it close.',
  },
  gravewarden_grave_circle: {
    ...{ n: 'Grave Circle', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 2, r: 80, rest: 8 },
    pow: 1.02,
    also: { root: 1.5 },
    d: 'Hits every monster around for 102% damage. Once every 8 seconds it also holds them in place for 1.5 seconds.',
  },
  // ---------- Hellbinder ----------
  hellbinder_wax_seal: {
    ...{ n: 'Wax Seal', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.5,
    every: 1.13,
    d: 'A burning seal for 150% damage.',
  },
  hellbinder_chain_pact: {
    ...{ n: 'Chain Pact', job: 'bind', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 7, spell: 'one' },
    pow: 0.7,
    binds: { most: 6, r: 100, secs: 5 },
    d: 'Hits one monster for 70% damage and chains it to those near it, 6 in all, for 5 seconds.',
  },
  hellbinder_burn_notice: {
    ...{ n: 'Burn Notice', job: 'focus', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 8, spell: 'one', r: 60, rides: true },
    late: [[2, 1]],
    d: 'Brands one monster. 2 seconds later it bursts for 100% damage to all around it.',
  },
  hellbinder_foreclose: {
    ...{ n: 'Foreclose', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 11, spell: 'chains' },
    pow: 1,
    d: 'Snaps the chains: every monster in them takes 100% damage.',
  },
  hellbinder_gag_order: {
    ...{ n: 'Gag Order', job: 'break', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 8, spell: 'one', breaks: true },
    pow: 0.5,
    d: 'Hits one monster for 50% damage and breaks its cast.',
  },
  hellbinder_hellfire_fan: {
    ...{ n: 'Hellfire Fan', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 1.4,
    every: 1.6,
    ...{ most: 3, arc: 1.13 },
    d: 'Slower shots that hit up to 3 monsters for 140% damage each. Only the first of them echoes.',
  },
  hellbinder_iron_gate: {
    ...{ n: 'Iron Gate', job: 'area', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 6, spell: 'area', r: 40 },
    pow: 0.5,
    root: 1.5,
    d: 'Bars burst from the ground in a small area: 50% damage, and nobody hit can walk for 1.5 seconds.',
  },
  hellbinder_brimstone: {
    ...{ n: 'Brimstone', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 10, spell: 'area', r: 80, burns: 3 },
    late: [
      [1, 0.3],
      [2, 0.3],
      [3, 0.3],
    ],
    d: 'Sets an area ablaze: 30% damage every second for 3 seconds.',
  },
  hellbinder_the_devil_kneels: {
    ...{ n: 'The Devil Kneels', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'area', r: 100 },
    pow: 4.5,
    chained: 0.8,
    d: 'A burning claw comes down on an area for 450% damage, and 80% more on monsters in chains.',
  },
  // ---------- Veilweaver ----------
  veilweaver_fray: {
    ...{ n: 'Fray', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.15,
    every: 1.13,
    d: 'A silver needle for 115% damage.',
  },
  veilweaver_draw_the_veil: {
    ...{ n: 'Draw the Veil', job: 'line', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 7.9, spell: 'line', wide: 14 },
    pow: 0.7,
    slow: 0.3,
    last: 2,
    d: 'A ribbon of Mist through all in its way: 70% damage, and 30% slower for 2 seconds.',
  },
  veilweaver_borrowed_time: {
    ...{ n: 'Borrowed Time', job: 'focus', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 9, spell: 'one', r: 60, rides: true },
    slow: 0.4,
    last: 3,
    late: [[3, 0.8]],
    d: 'Slows one monster by 40% for 3 seconds. Then it bursts for 80% damage to all around it.',
  },
  veilweaver_last_bloom: {
    ...{ n: 'Last Bloom', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 11, spell: 'area', r: 80 },
    pow: 0.5,
    late: [[2, 0.55]],
    d: 'Roses strike an area for 50% damage, and their petals for 55% 2 seconds later.',
  },
  veilweaver_sever: {
    ...{ n: 'Sever', job: 'break', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 8, spell: 'one', breaks: true },
    pow: 0.5,
    d: 'Hits one monster for 50% damage and breaks its cast.',
  },
  veilweaver_ash_fan: {
    ...{ n: 'Ash Fan', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 0.95,
    every: 1.53,
    ...{ most: 3, arc: 1.3 },
    d: 'Slower shots that hit up to 3 monsters for 95% damage each.',
  },
  veilweaver_shroud: {
    ...{ n: 'Shroud', job: 'guard', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 15, spell: 'ward' },
    barrier: 0.1,
    last: 3,
    d: 'Wraps the mage in Mist: a barrier of 10% of their health for 3 seconds.',
  },
  veilweaver_midnight: {
    ...{ n: 'Midnight', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 10, spell: 'area', r: 80 },
    pow: 0.65,
    cracked: 0.35,
    d: 'Hits an area for 65% damage, and for 35% more where the next hit is the one that makes a monster crumble.',
  },
  veilweaver_a_century_in_a_breath: {
    ...{ n: 'A Century in a Breath', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'area', r: 100 },
    pow: 2.4,
    crumbles: true,
    slow: 0.4,
    last: 3,
    d: 'A great strike on an area for 240% damage. All it hits crumble at once, and are 40% slower for 3 seconds.',
  },
  // ---------- Storm Thief ----------
  storm_thief_storm_ink: {
    ...{ n: 'Storm Ink', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.5,
    every: 1.13,
    ...{ pierces: 3, wide: 14 },
    d: 'An iron quill for 150% damage. Every 3rd goes through all in its way.',
  },
  storm_thief_false_name: {
    ...{ n: 'False Name', job: 'name', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 8, spell: 'one' },
    seeks: { bolts: 4, pow: 0.3, every: 1 },
    d: 'A name lights up on a monster. 4 bolts of 30% damage come for it, one each second, and after each the name jumps to another.',
  },
  storm_thief_ball_lightning: {
    ...{ n: 'Ball Lightning', job: 'area', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 10, spell: 'area', r: 60 },
    late: [
      [1, 0.25],
      [2, 0.25],
      [3, 0.25],
    ],
    d: 'A ball of lightning strikes an area for 25% damage every second for 3 seconds.',
  },
  storm_thief_crosscurrent: {
    ...{ n: 'Crosscurrent', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 11, spell: 'area', r: 60, across: 16 },
    pow: 0.3,
    late: [
      [1, 0.3],
      [2, 0.3],
    ],
    d: 'Lightning runs between two quills, across the way: 30% damage at once, and again after 1 and 2 seconds.',
  },
  storm_thief_thunderclap: {
    ...{ n: 'Thunderclap', job: 'break', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 8, spell: 'area', r: 60, breaks: true },
    pow: 0.45,
    d: 'Strikes a monster and all around it for 45% damage and breaks their casts.',
  },
  storm_thief_forked_quill: {
    ...{ n: 'Forked Quill', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 1.35,
    every: 1.47,
    ...{ most: 2, arc: 1.3 },
    d: 'Slower shots that hit 2 monsters for 135% damage each.',
  },
  storm_thief_storm_cage: {
    ...{ n: 'Storm Cage', job: 'area', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 8.4, spell: 'area', r: 60 },
    pow: 0.45,
    root: 2,
    d: 'A cage of lightning: 45% damage in an area, and nobody hit can walk for 2 seconds.',
  },
  storm_thief_black_lightning: {
    ...{ n: 'Black Lightning', job: 'focus', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 9, spell: 'one' },
    pow: 0.7,
    lit: 0.25,
    d: 'Hits one monster for 70% damage, and 25% more if the false name is on it.',
  },
  storm_thief_the_sky_knows_my_name: {
    ...{ n: 'The Sky Knows My Name', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'area', r: 100 },
    pow: 4,
    daze: 1,
    d: 'Lightning falls on an area and tears up again for 400% damage in all, and lifts those it hits for 1 second.',
  },
  ...SKILLS2,
  ...SKILLS4,
  ...HEALER_SKILLS,
};
/** The path a skill belongs to ('' for none): its id begins with it, and a path's own id may have more
 * than one word. @param {string} id */
export const pathOfSkill = id => Object.keys(PATHS).find(p => id.startsWith(p + '_')) || '';
