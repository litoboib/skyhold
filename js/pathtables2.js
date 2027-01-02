// Data: the paths of whoever shoots, from ChatGPT's package (docs/proposals/archer-assassin-package/; how
// they were fitted to this game: docs/proposals/ARCHER_ASSASSIN_FIT.md). So far the Archer's Rainwright.
// js/pathtables.js takes these rows in among its own and says what they mean; here only what is new.
//
// The numbers are the package's as they stand: it knew an Archer's pace and reach. 20 units to the metre.
//
// A path's: blows: its skills are blows and arrows, no spells: they always land, armor is taken off, the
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
// A mastery's: r: how wide the second fall is. slow, last: what the first fall does besides.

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
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: true },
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
};
