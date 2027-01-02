// Data: the paths of whoever shoots, from ChatGPT's package (docs/proposals/archer-assassin-package/; how
// they were fitted to this game: docs/proposals/ARCHER_ASSASSIN_FIT.md). So far the Archer's three: Rainwright, Gatekite and Stillstring.
// js/pathtables.js takes these rows in among its own and says what they mean; here only what is new.
//
// The numbers are the package's as they stand: it knew an Archer's pace and reach. 20 units to the metre.
//
// A path's: blows ('arrow', 'blade'): its skills are shots or blows, no spells: they always land, armor is taken off, the
// Magic Tower adds nothing, and what is still to fall is gone with whoever shot it. turn: its
// skills in the order in which one who acts by themselves tries them.
//   passive afterfall: the second fall of a skill does `pow` more, [rank 1, rank 2], to those its first hit
// A skill's: spell 'fan': all in a fan `arc` wide and `r` long before the champion.
//   beside: a landed shot also does `pow` to the nearest other monster within `r` of it.
//   rained: the shot's pow on a monster in a circle where more of this Archer's arrows are about to fall.
//   near: `pow` on every other monster within `r` of the one struck. below: the `pow` in place of the
//   usual on a monster below the share `at` of its health as it is struck.
//   auto: when one who acts by themselves uses it (js/rains.js): on `least` monsters, or on a boss among
//   `boss`; held: on one that is pinned; close: on one so near; walks: only those that can walk
//   count; weak: one must be below `below.at`. likes: of spots as good as each other, the one with more
//   monsters held or slowed ('held') or under a fall to come ('rain'); for a shot, whom it would rather have.
//   passive tight: a shot on a monster within `r` of whom it hunts does `pow` more and slows it, once in
//   `rest` seconds on each (js/tightline.js). heels: a shot does `pow` more after `still` seconds without a
//   step, at a monster `far` away or further; roots: they keep their place while they have such a one
//   in reach (js/setheels.js). back: how far behind the front they stand.
// More of a skill's: who: whom it is for (js/shotwho.js). likes 'gap', 'boss', 'chaser', leaves: for these
//   the Archer may leave the tank's monster. short: the shot's pow within r of them; walked: its pow
//   within `secs` of a step. spell 'friend': all within `r` of one of the party who is within `reach`.
//   'stance': for `last` seconds heels asks only for `far`. tow: pushes it so far from whom it hunts.
//   bossPow: the pow on a boss. held: on one pinned or slowed. through: the share of its armor ignored.
//   feather: so much more on the next flex skill or ultimate that hits it within `last`. alone: its late
//   part is for that one monster; ran: only if it has got so far; steady: the pow if the Archer has not
//   moved since and is `far` off.
// A mastery's: r: how wide the second fall is. slow, last: what the first fall does besides.
//   tow: how far; wall: a hit more if something stops it. nailed: the pow on a pinned one. through, still: as above.

/** @type {Record<string, { n: string, role: string, cls?: string, wants: Record<string, string>, turn: string[] }>} */
export const CLASSES2 = {
  archer: {
    n: 'Archer',
    role: 'damage',
    cls: 'Archer',
    wants: { break: 'no_interrupt' },
    turn: [],
  },
};

/** @type {Record<string, any>} */
export const PATHS2 = {
  rainwright: {
    n: 'Rainwright',
    of: 'archer',
    gear: 'A bow or a double crossbow',
    d: 'Sends two falls of arrows at the same ground, and the second punishes whoever is still there.',
    weak: 'A pack that moves on leaves the second fall empty. Slow it first.',
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: 'arrow' },
    signature: 'rainwright_orchard_rain',
    turn: [
      'rainwright_low_ceiling',
      'rainwright_mud_scatter',
      'rainwright_black_orchard',
      'rainwright_orchard_rain',
      'rainwright_roof_nails',
      'rainwright_late_harvest',
      'rainwright_threshing_fan',
    ],
    passive: {
      id: 'rainwright_afterfall',
      n: 'Afterfall',
      type: 'afterfall',
      pow: [0.15, 0.25],
      d: [
        'When arrows fall twice on a place, the second fall does 15% damage more to a monster the first one hit.',
        'When arrows fall twice on a place, the second fall does 25% damage more to a monster the first one hit.',
      ],
    },
    masteries: {
      rainwright_low_branches: {
        n: 'Low Branches',
        needs: 'rainwright_orchard_rain',
        ...{ slow: 0.3, last: 1.5 },
        d: 'The first fall of Orchard Rain also slows by 30% for 1.5 seconds. Bosses keep their speed.',
      },
      rainwright_roofing_crew: {
        n: 'Roofing Crew',
        needs: 'rainwright_roof_nails',
        r: 50,
        d: 'The second fall of Roof Nails is much wider.',
      },
    },
  },
  gatekite: {
    n: 'Gatekite',
    of: 'archer',
    gear: 'A bow or a double crossbow',
    d: 'Guards the party from afar: catches whatever has reached a friend, slows it, pins it and drives it off.',
    weak: 'A lone boss cannot be slowed, pinned or pushed, and leaves the cords little to do.',
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: 'arrow' },
    signature: 'gatekite_towline',
    turn: [
      'gatekite_cut_the_cry',
      'gatekite_bar_the_road',
      'gatekite_towline',
      'gatekite_running_knot',
      'gatekite_wheel_pin',
      'gatekite_gravel_wake',
      'gatekite_gate_bolt',
    ],
    passive: {
      id: 'gatekite_tight_line',
      n: 'Tight Line',
      type: 'tight',
      ...{ r: 50, last: 1.5, rest: 5 },
      pow: [0.3, 0.45],
      slow: [0.25, 0.35],
      d: [
        'A basic attack on a monster close to whom it hunts does 30% damage more and slows it by 25% for 1.5 seconds. On each monster once in 5 seconds.',
        'A basic attack on a monster close to whom it hunts does 45% damage more and slows it by 35% for 1.5 seconds. On each monster once in 5 seconds.',
      ],
    },
    masteries: {
      gatekite_long_rope: {
        n: 'Long Rope',
        needs: 'gatekite_towline',
        ...{ tow: 60, wall: 0.4 },
        d: 'Towline pushes half as far again, and a monster that meets a wall on the way takes 40% damage more.',
      },
      gatekite_iron_ferrule: {
        n: 'Iron Ferrule',
        needs: 'gatekite_gate_bolt',
        nailed: 2.25,
        d: 'Gate Bolt does 225% damage to a pinned monster, and ends your own pin on it.',
      },
    },
  },
  stillstring: {
    n: 'Stillstring',
    of: 'archer',
    gear: 'A longbow or a heavy crossbow',
    d: 'Stands firm, takes aim from afar and brings down the greatest monster first.',
    weak: 'Whatever comes close or makes them step aside costs the next settled shot.',
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: 'arrow', back: 170 },
    signature: 'stillstring_red_fletching',
    turn: [
      'stillstring_narrow_gap',
      'stillstring_hock_cord',
      'stillstring_through_the_eye',
      'stillstring_red_fletching',
      'stillstring_range_stake',
      'stillstring_last_notch',
      'stillstring_rivet_shot',
    ],
    passive: {
      id: 'stillstring_set_heels',
      n: 'Set Heels',
      type: 'heels',
      ...{ still: 1.2, far: 120, roots: true },
      pow: [0.08, 0.14],
      d: [
        'After standing still for 1.2 seconds in a fight, basic attacks do 8% damage more to a monster well away from them.',
        'After standing still for 1.2 seconds in a fight, basic attacks do 14% damage more to a monster well away from them.',
      ],
    },
    masteries: {
      stillstring_split_rivet: {
        n: 'Split Rivet',
        needs: 'stillstring_rivet_shot',
        through: 1,
        d: 'Rivet Shot ignores all armor of a monster that wears the feather.',
      },
      stillstring_field_measure: {
        n: 'Field Measure',
        needs: 'stillstring_range_stake',
        still: 0.4,
        d: 'While Range Stake lasts, standing still for 0.4 seconds is enough.',
      },
    },
  },
};

/** @type {Record<string, any>} */
export const SKILLS2 = {
  // ---------- Rainwright ----------
  rainwright_side_nock: {
    ...{ n: 'Side Nock', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    ...{ pow: 0.95, every: 1.2, beside: { pow: 0.3, r: 40 }, likes: 'crowd' },
    d: 'A shot for 95% damage. If it lands, the monster nearest to the one hit takes 30%.',
  },
  rainwright_drum_nock: {
    ...{ n: 'Drum Nock', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    ...{ pow: 1, every: 1.1, rained: 1.12, likes: 'rain' },
    d: 'A shot for 100% damage, or 112% where more of your arrows are about to fall.',
  },
  rainwright_orchard_rain: {
    ...{ n: 'Orchard Rain', job: 'area', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 12, spell: 'area', r: 50, pow: 0.55, late: [[1.5, 0.65]] },
    auto: { least: 2, boss: 1, likes: 'held' },
    d: 'Arrows fall on an area for 55% damage, and again 1.5 seconds later for 65%.',
  },
  rainwright_mud_scatter: {
    ...{ n: 'Mud Scatter', job: 'area', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 10, spell: 'area', r: 50, pow: 0.8, slow: 0.35, last: 2 },
    auto: { least: 2, walks: true, likes: 'rain' },
    d: '80% damage in an area, and those hit walk 35% slower for 2 seconds.',
  },
  rainwright_low_ceiling: {
    ...{ n: 'Low Ceiling', job: 'break', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 8, spell: 'one', breaks: true, pow: 1, near: { pow: 0.45, r: 30 } },
    auto: { least: 3 },
    d: 'Hits one monster for 100% damage and breaks its cast. Those right beside it take 45%.',
  },
  rainwright_threshing_fan: {
    ...{ n: 'Threshing Fan', job: 'area', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 9, spell: 'fan', r: 120, arc: (Math.PI * 70) / 180, pow: 1 },
    auto: { least: 2, close: 60 },
    d: 'A fan of arrows at close range: 100% damage to all in it.',
  },
  rainwright_roof_nails: {
    ...{ n: 'Roof Nails', job: 'area', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 14, spell: 'area', r: 30, pow: 0.7, late: [[1, 1]] },
    auto: { least: 2, boss: 1, held: true, likes: 'held' },
    d: 'Arrows fall on a small area for 70% damage, and again 1 second later for 100%.',
  },
  rainwright_late_harvest: {
    ...{ n: 'Late Harvest', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 16, spell: 'area', r: 60, late: [[1, 0.9]], below: { at: 0.4, pow: 1.5 } },
    auto: { least: 2, boss: 1, weak: true, likes: 'held' },
    d: 'After 1 second arrows fall on an area for 90% damage, or 150% on a monster below 40% health.',
  },
  rainwright_black_orchard: {
    ...{ n: 'Black Orchard', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'area', r: 70, pow: 1.1, late: [[2, 1.55]] },
    auto: { least: 4, boss: 2, likes: 'held' },
    d: 'Arrows blacken the sky: 110% damage in a wide area, and 155% more 2 seconds later.',
  },

  // ---------- Gatekite ----------
  gatekite_escort_shot: {
    ...{ n: 'Escort Shot', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    ...{ pow: 1, every: 1.1, likes: 'gap', leaves: true },
    d: 'A shot for 100% damage.',
  },
  gatekite_close_string: {
    ...{ n: 'Close String', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    ...{ pow: 0.9, every: 0.95, short: { pow: 1, r: 80 }, likes: 'gap', leaves: true },
    d: 'A quick shot for 90% damage, or 100% at a monster close to them.',
  },
  gatekite_towline: {
    ...{ n: 'Towline', job: 'focus', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 10, spell: 'one', who: 'towed', pow: 1, bossPow: 1.45, tow: 40, auto: { r: 50 } },
    d: 'Hits one monster for 100% damage and drags it away from whom it hunts. Bosses stay and take 145%.',
  },
  gatekite_wheel_pin: {
    ...{ n: 'Wheel Pin', job: 'focus', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 9, spell: 'one', who: 'runner', pow: 0.85, root: 2.5, auto: { from: 50, to: 100 } },
    d: 'Hits one monster for 85% damage and pins it for 2.5 seconds.',
  },
  gatekite_cut_the_cry: {
    ...{ n: 'Cut the Cry', job: 'break', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 8, spell: 'one', breaks: true, pow: 1.15 },
    d: 'Hits one monster for 115% damage and breaks its cast.',
  },
  gatekite_gravel_wake: {
    ...{ n: 'Gravel Wake', job: 'area', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 14, spell: 'friend', reach: 200, r: 40, pow: 0.8, slow: 0.4, last: 3 },
    auto: { least: 1, walks: true },
    d: '80% damage to all monsters round one of the party, and they walk 40% slower for 3 seconds.',
  },
  gatekite_running_knot: {
    ...{ n: 'Running Knot', job: 'focus', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 12, spell: 'one', who: 'runner', pow: 1, auto: { from: 60 } },
    ...{ late: [[1.5, 0.75]], rides: true, alone: true, ran: 30 },
    d: 'Hits one monster for 100% damage. If it has moved on 1.5 seconds later, it takes 75% more.',
  },
  gatekite_gate_bolt: {
    ...{ n: 'Gate Bolt', job: 'focus', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 11, spell: 'one', who: 'held', pow: 1.5, held: 2 },
    d: 'Hits one monster for 150% damage, or 200% if it is pinned or slowed.',
  },
  gatekite_bar_the_road: {
    ...{ n: 'Bar the Road', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'friend', reach: 200, r: 80, pow: 2.1, bossPow: 2.9, root: 2 },
    auto: { least: 3, boss: true, after: 'gatekite_towline', close: 20 },
    d: '210% damage to all monsters well round one of the party, and pins them for 2 seconds. Bosses take 290%.',
  },

  // ---------- Stillstring ----------
  stillstring_quiet_draw: {
    ...{ n: 'Quiet Draw', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    ...{ pow: 1.1, every: 1.2, likes: 'boss', leaves: true },
    d: 'A shot for 110% damage.',
  },
  stillstring_walking_nock: {
    ...{ n: 'Walking Nock', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    ...{
      pow: 0.9,
      every: 1,
      walked: { pow: 1.03, secs: 1, r: 120 },
      likes: 'chaser',
      leaves: true,
    },
    d: 'A quick shot for 90% damage, or 103% within 1 second of a step.',
  },
  stillstring_red_fletching: {
    ...{ n: 'Red Fletching', job: 'focus', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 10, spell: 'one', who: 'prey', pow: 0.8, feather: 0.4, last: 6 },
    d: 'Hits one monster for 80% damage and leaves a red feather on it for 6 seconds. Your next other skill that hits it does 40% more.',
  },
  stillstring_rivet_shot: {
    ...{ n: 'Rivet Shot', job: 'focus', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 9, spell: 'one', who: 'plated', pow: 1.55, through: 0.5 },
    d: 'Hits one monster for 155% damage and ignores 50% of its armor.',
  },
  stillstring_hock_cord: {
    ...{ n: 'Hock Cord', job: 'focus', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 12, spell: 'one', who: 'hunter', pow: 0.8, root: 1.8, auto: { r: 100 } },
    d: 'Hits one monster for 80% damage and pins it for 1.8 seconds.',
  },
  stillstring_narrow_gap: {
    ...{ n: 'Narrow Gap', job: 'break', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 8, spell: 'one', breaks: true, pow: 1.15 },
    d: 'Hits one monster for 115% damage and breaks its cast.',
  },
  stillstring_last_notch: {
    ...{ n: 'Last Notch', job: 'focus', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 12, spell: 'one', who: 'weak', pow: 1.1, below: { at: 0.3, pow: 2.05 } },
    d: 'Hits one monster for 110% damage, or 205% below 30% health.',
  },
  stillstring_range_stake: {
    ...{ n: 'Range Stake', job: 'guard', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 16, spell: 'stance', last: 5, far: 60 },
    d: 'For 5 seconds Set Heels works on monsters half as far away.',
  },
  stillstring_through_the_eye: {
    ...{ n: 'Through the Eye', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'one', who: 'eyed', late: [[1, 3]], rides: true, alone: true },
    steady: { pow: 4.1, far: 120 },
    d: 'Takes aim for 1 second, then hits one monster for 300% damage, or 410% if they stood still and well away from it.',
  },
};
