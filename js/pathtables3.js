// Data: the healer's paths (Sun Cantor, Briarsage and Red Doctor), from the owner's package
// (docs/proposals/mage-healer-package/; how they were fitted to this game: docs/proposals/MAGE_HEALER_FIT.md).
// Part of the tables of js/pathtables.js, which says what each field means; `mend` and what goes with it:
// js/pathheals.js. What a healer gives is counted in their plain heal (oneHeal there): the package's Bind
// Wounds, 1.5, is one of ours. They were measured to give a little more than a healer on no path (npm run
// paths -- healer): what holds that is mostly how long their heals wait.

/** @type {Record<string, { n: string, role: string, cls?: string, wants: Record<string, string>, turn: string[] }>} */
export const HEALER_CLASS = {
  healer: {
    n: 'Healer',
    role: 'healer',
    wants: { break: 'no_interrupt' },
    turn: [
      'row',
      'heal',
      'rescue',
      'cleanse',
      'last',
      'break',
      'vein',
      'circle',
      'march',
      'seed',
      'area',
    ],
  },
};

/** @type {Record<string, any>} */
export const HEALER_PATHS = {
  sun_cantor: {
    n: 'Sun Cantor',
    of: 'healer',
    gear: 'Any staff or wand',
    d: 'The last priest of a ruined chapel: holds one clear note between a friend and the next blow.',
    weak: 'The note fades after 2 seconds. Sung too early, only the heal is left of it.',
    hp: 1,
    takes: 1,
    speed: 1,
    threat: 1,
    signature: 'sun_cantor_mercy_verse',
    passive: {
      id: 'sun_cantor_held_note',
      n: 'Held Note',
      type: 'note',
      holds: [0.27, 0.4],
      last: 2,
      pow: 0.7,
      r: 60,
      d: [
        'Mercy Verse also gives a barrier of about a third of the heal for 2 seconds. If a blow breaks it, it does 70% damage to all monsters nearby.',
        'Mercy Verse also gives a barrier of half the heal for 2 seconds. If a blow breaks it, it does 70% damage to all monsters nearby.',
      ],
    },
    masteries: {
      sun_cantor_long_measure: {
        n: 'Long Measure',
        needs: 'sun_cantor_mercy_verse',
        last: 3,
        d: 'Held Note lasts 3 seconds.',
      },
      sun_cantor_answering_choir: {
        n: 'Answering Choir',
        needs: 'sun_cantor_mercy_verse',
        heal: 0.3,
        d: 'When a blow breaks a Held Note, the most hurt friend is healed by about a third of Mercy Verse, once for each casting.',
      },
    },
  },
  briarsage: {
    n: 'Briarsage',
    of: 'healer',
    gear: 'Any staff or wand',
    d: 'Grafts sleeping buds onto friends. When a friend is wounded, the bud opens and heals them.',
    weak: 'A great blow can land before the first bud is planted.',
    hp: 1,
    takes: 1,
    speed: 1,
    threat: 1,
    signature: 'briarsage_green_stitch',
    passive: {
      id: 'briarsage_sleeping_bud',
      n: 'Sleeping Bud',
      type: 'bud',
      hits: 3,
      heals: [0.4, 0.5],
      ticks: 4,
      last: 12,
      d: [
        'Every third basic attack that hits plants a bud on the friend in most danger. It sleeps for 12 seconds. When they are wounded it opens and heals them over 4 seconds, by less than half of Green Stitch.',
        'Every third basic attack that hits plants a bud on the friend in most danger. It sleeps for 12 seconds. When they are wounded it opens and heals them over 4 seconds, by more than half of Green Stitch.',
      ],
    },
    masteries: {
      briarsage_winter_stock: {
        n: 'Winter Stock',
        needs: '',
        last: 24,
        d: 'Buds sleep for 24 seconds, so they can be planted before a fight.',
      },
      briarsage_fruitfall: {
        n: 'Fruitfall',
        needs: '',
        fruit: 0.2,
        r: 80,
        d: 'When an open bud has healed its last, other friends nearby are healed by a quarter of Green Stitch.',
      },
    },
  },
  red_doctor: {
    n: 'Red Doctor',
    of: 'healer',
    gear: 'Any staff or wand',
    d: 'Draws a thread of life from a monster, and gives it to the friend who needs it most.',
    weak: 'Heals little while there is nothing to hit. Keep Last Dose for that.',
    hp: 1,
    takes: 1,
    speed: 1,
    threat: 1,
    signature: 'red_doctor_open_vein',
    passive: {
      id: 'red_doctor_vital_exchange',
      n: 'Vital Exchange',
      type: 'exchange',
      share: [0.21, 0.25],
      cap: 0.45,
      d: [
        'Part of the health their attacks and skills take from monsters heals the most hurt friend. Each cast heals once, and no more than about half of Last Dose.',
        'Part of the health their attacks and skills take from monsters heals the most hurt friend, and more than before. Each cast heals once, and no more than about half of Last Dose.',
      ],
    },
    masteries: {
      red_doctor_redline: {
        n: 'Redline',
        needs: '',
        cap: 0.13,
        d: 'Each blow on an Open Vein can heal a third more.',
      },
      red_doctor_spare_vial: {
        n: 'Spare Vial',
        needs: 'red_doctor_last_dose',
        extra: 0.3,
        under: 0.25,
        d: 'Last Dose heals about a third more if the friend has less than 25% health.',
      },
    },
  },
};

/** @type {Record<string, any>} */
export const HEALER_SKILLS = {
  // ---------- Sun Cantor ----------
  sun_cantor_brass_chime: {
    ...{ n: 'Brass Chime', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.2,
    every: 1.33,
    d: 'A clear note that hits one monster for 120% damage.',
  },
  sun_cantor_mercy_verse: {
    ...{ n: 'Mercy Verse', job: 'heal', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 3, mend: 'one' },
    heal: 0.8,
    d: 'Heals the most hurt friend at once, or one about to take a great blow, and Held Note shelters them.',
  },
  sun_cantor_silence_break: {
    ...{ n: 'Silence Break', job: 'break', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 8, spell: 'one', breaks: true },
    pow: 1.1,
    d: 'Hits one monster for 110% damage and breaks its cast.',
  },
  sun_cantor_procession: {
    ...{ n: 'Procession', job: 'march', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 14, mend: 'march' },
    faster: 0.25,
    slows: 0.5,
    last: 4,
    d: 'The whole party walks 25% faster for 4 seconds, and whatever slows them does so half as much.',
  },
  sun_cantor_candle_circle: {
    ...{ n: 'Candle Circle', job: 'circle', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 15, mend: 'circle', r: 80 },
    takes: 0.85,
    last: 4,
    d: 'Candles light up round a friend. For 4 seconds everybody in the circle takes 15% less damage.',
  },
  sun_cantor_choir_bell: {
    ...{ n: 'Choir Bell', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 1.07,
    every: 1.67,
    ...{ pierces: 1, wide: 14, most: 4 },
    d: 'Slower notes that go through up to 4 monsters in a line, for 107% damage each.',
  },
  sun_cantor_clear_voice: {
    ...{ n: 'Clear Voice', job: 'cleanse', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 8, mend: 'cure' },
    heal: 0.53,
    d: 'Takes one bleed, poison, chill or weakness off a friend, and heals them by two thirds of Mercy Verse.',
  },
  sun_cantor_high_noon: {
    ...{ n: 'High Noon', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 9, spell: 'cone', r: 120, arc: 1.3 },
    pow: 1.2,
    d: 'Sunlight sweeps the ground before the healer: 120% damage to all it reaches.',
  },
  sun_cantor_the_great_peal: {
    ...{ n: 'The Great Peal', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 30, mend: 'peal' },
    heal: 0.33,
    times: 3,
    every: 2,
    d: 'Every bell rings: heals the whole party 3 times, every 2 seconds. The first time Held Note shelters them all.',
  },
  // ---------- Briarsage ----------
  briarsage_thorn_needle: {
    ...{ n: 'Thorn Needle', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 0.9,
    every: 1.07,
    d: 'A quick thorn that hits one monster for 90% damage. Every third that hits plants a bud.',
  },
  briarsage_green_stitch: {
    ...{ n: 'Green Stitch', job: 'heal', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 3, mend: 'one' },
    heal: 0.9,
    d: 'Heals the most hurt friend at once. An open bud on them gives all it has left.',
  },
  briarsage_orchard_row: {
    ...{ n: 'Orchard Row', job: 'row', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 7, mend: 'row', wide: 24 },
    heal: 0.6,
    d: 'Heals the healer and everybody in a line to a friend, each by two thirds of Green Stitch.',
  },
  briarsage_briar_snare: {
    ...{ n: 'Briar Snare', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 8, spell: 'area', r: 60, root: 2 },
    pow: 1.1,
    d: 'Thorns burst from the ground: 110% damage to all in a circle, who cannot walk for 2 seconds. Bosses can.',
  },
  briarsage_bitter_sap: {
    ...{ n: 'Bitter Sap', job: 'cleanse', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 9, mend: 'cure', buds: true },
    d: 'Takes one bleed, poison, chill or weakness off a friend, and plants a bud on them if they have none.',
  },
  briarsage_split_cane: {
    ...{ n: 'Split Cane', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 0.8,
    every: 1.47,
    ...{ most: 3, arc: 0.9 },
    d: 'Thorns fan out and hit up to 3 monsters for 80% damage each. A whole fan counts once for the buds.',
  },
  briarsage_wild_graft: {
    ...{ n: 'Wild Graft', job: 'seed', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 15, mend: 'graft' },
    d: 'Plants a bud on everybody in the party who has none.',
  },
  briarsage_seedburst: {
    ...{ n: 'Seedburst', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 9, spell: 'area', r: 60 },
    pow: 1,
    ...{ blooms: 0.25, upTo: 3 },
    d: 'Seeds burst: 100% damage to all in a circle, and 25% more for each open bud, up to 3.',
  },
  briarsage_spring_unburied: {
    ...{ n: 'Spring Unburied', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 30, mend: 'peal' },
    heal: 0.33,
    times: 3,
    every: 2,
    thorns: { pow: 0.6, r: 120, arc: 1.3 },
    d: 'The old orchard wakes: heals the whole party 3 times, every 2 seconds. Each time thorns fly ahead for 60% damage.',
  },
  // ---------- Red Doctor ----------
  red_doctor_ruby_needle: {
    ...{ n: 'Ruby Needle', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    pow: 1.1,
    every: 1.2,
    d: 'A needle that hits one monster for 110% damage.',
  },
  red_doctor_open_vein: {
    ...{ n: 'Open Vein', job: 'vein', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 8, spell: 'one', veins: { last: 6, share: 0.067, cap: 0.1 } },
    pow: 1.2,
    d: 'Hits one monster for 120% damage and opens a vein for 6 seconds: once a second, each champion’s basic attack on it heals the most hurt friend.',
  },
  red_doctor_heartseeker: {
    ...{ n: 'Heartseeker', job: 'rescue', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 6, spell: 'one', doubles: 0.4, under: 0.4 },
    pow: 1.5,
    d: 'Hits one monster for 150% damage. Heals twice as much if the friend has less than 40% health.',
  },
  red_doctor_shardburst: {
    ...{ n: 'Shardburst', job: 'area', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 8, spell: 'area', r: 80 },
    pow: 0.9,
    d: 'A vial shatters: 90% damage to all in a circle. All of it together heals once.',
  },
  red_doctor_last_dose: {
    ...{ n: 'Last Dose', job: 'rescue', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 5, mend: 'one', under: 0.4 },
    heal: 0.9,
    d: 'Heals the most hurt friend at once, even with no monster near.',
  },
  red_doctor_scarlet_fan: {
    ...{ n: 'Scarlet Fan', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    pow: 0.8,
    every: 1.6,
    ...{ most: 3, arc: 0.9 },
    d: 'Needles fan out and hit up to 3 monsters for 80% damage each. Together they heal once.',
  },
  red_doctor_cauterize: {
    ...{ n: 'Cauterize', job: 'break', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 8, spell: 'one', breaks: true },
    pow: 1.05,
    d: 'Hits one monster for 105% damage and breaks its cast.',
  },
  red_doctor_clean_cut: {
    ...{ n: 'Clean Cut', job: 'cleanse', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 9, spell: 'one', cures: true },
    pow: 1.1,
    d: 'Hits one monster for 110% damage. Whoever it heals loses one bleed, poison, chill or weakness.',
  },
  red_doctor_glass_heart: {
    ...{ n: 'Glass Heart', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 30, mend: 'peal' },
    heal: 0.33,
    times: 3,
    every: 2,
    beats: { times: 5, every: 1, r: 80, pow: 0.4, share: 0.2, cap: 0.08 },
    d: 'Heals the whole party 3 times, every 2 seconds. The heart also beats 5 times: 40% damage to all monsters nearby, and a little of it heals everybody.',
  },
};
