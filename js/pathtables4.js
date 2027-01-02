// Data: the Assassin's three paths (Stitchknife, Hushsteel, Gloamstep), from ChatGPT's package
// (docs/proposals/archer-assassin-package/; how they were fitted to this game: docs/proposals/
// ARCHER_ASSASSIN_FIT.md). js/pathtables.js takes these rows in among its own; what the words mean that are
// not said here stands there and in js/pathtables2.js. 20 units to the metre.
//
// A path's: blows 'blade': struck by hand, never missed, armor taken off.
//   passive seam: their wound (js/seams.js) hurts `of` times, a second apart, and the last time for `pow`
//     more. beat: a monster is open for `last` seconds after its own blow (js/openings.js), for `broke` once its cast is broken, and the
//     first plain blow on it then does `pow` more. nape: a plain blow from behind (js/backs.js) does `pow`
//     more, once in `rest` seconds; lurk: the longest one who acts by themselves looks for a back, hidden.
// A skill's: reach: how far off, past the monster's own width. who, when: js/blades.js.
//   sewn: the pow on the one with their seam. after: [stitches done, pow] there. each: more for every
//   stitch done, 5 at most. cuts: closes the seam, and does so much for every stitch not yet done.
//   sews: opens one, each stitch for so much. mends: below half health, this share of their own health back from a sewn monster.
//   opened: the pow on an open monster; spends: and uses that up; raps: slows it by so much. stopped: the pow on
//   one whose cast this very blow broke. sure: the blow that uses that opening is a sure critical.
//   parry: of the next blow they take only so much counts, and who struck it is open for `opens`.
//   rear: the pow from behind. dark: the pow out of hiding; darker: so much more out of hiding.
//   out: hides them; the plain blow that ends it does `pow` more, or `rear` from behind. hidden: one who acts by
//   themselves uses it while hiding too. takes: the share of each blow they take meanwhile.
//   cutsIn: the share of armor a plain blow ignores there. spell 'step': they land behind the monster, or stay.
// A mastery's: after, pow, late, opened, reach, open: in place of the skill's. longer: the opening lasts so much
//   more. hides: the step does not show them. hook: for so long their next plain blow counts as from behind.

/** @type {Record<string, { n: string, role: string, cls?: string, wants: Record<string, string>, turn: string[] }>} */
export const CLASSES4 = {
  assassin: {
    n: 'Assassin',
    role: 'damage',
    cls: 'Assassin',
    wants: { break: 'no_interrupt' },
    turn: [],
  },
};

/** @type {Record<string, any>} */
export const PATHS4 = {
  stitchknife: {
    n: 'Stitchknife',
    of: 'assassin',
    gear: 'A sword and a dagger, or two daggers',
    d: 'Sews a wound into one monster and chooses when to pull it shut.',
    weak: 'If the monster falls early, the rest of the wound is lost with it.',
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: 'blade' },
    signature: 'stitchknife_running_stitch',
    turn: [
      'stitchknife_needle_check',
      'stitchknife_waxed_cord',
      'stitchknife_running_stitch',
      'stitchknife_the_last_knot',
      'stitchknife_baste',
      'stitchknife_cut_thread',
      'stitchknife_hem_cut',
    ],
    passive: {
      id: 'stitchknife_last_pull',
      n: 'Last Pull',
      type: 'seam',
      of: 6,
      pow: [0.55, 0.85],
      d: [
        'The last stitch of their Seam does 55% damage more, if it was left to run its time.',
        'The last stitch of their Seam does 85% damage more, if it was left to run its time.',
      ],
    },
    masteries: {
      stitchknife_double_back: {
        n: 'Double Back',
        needs: 'stitchknife_baste',
        after: [
          [2, 2.35],
          [4, 2.8],
        ],
        d: 'Baste is at its full 235% after two stitches, and does 280% after four.',
      },
      stitchknife_short_ends: {
        n: 'Short Ends',
        needs: 'stitchknife_cut_thread',
        ...{ late: 4, pow: 1.65 },
        d: 'After four stitches Cut Thread itself does 165% damage.',
      },
    },
  },
  hushsteel: {
    n: 'Hushsteel',
    of: 'assassin',
    gear: 'A sword and a dagger, or two daggers',
    d: 'Strikes in the moment after a monster has struck, and breaks casts.',
    weak: 'From afar they can break one cast, but must come close to make use of it.',
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: 'blade' },
    signature: 'hushsteel_cut_the_word',
    turn: [
      'hushsteel_still_the_hall',
      'hushsteel_silent_hinge',
      'hushsteel_cut_the_word',
      'hushsteel_crossguard',
      'hushsteel_loose_teeth',
      'hushsteel_knuckle_rap',
      'hushsteel_closing_time',
    ],
    passive: {
      id: 'hushsteel_missed_beat',
      n: 'Missed Beat',
      type: 'beat',
      ...{ last: 1.5, broke: 3 },
      pow: [0.2, 0.3],
      d: [
        'A monster that has just struck is open for 1.5 seconds, one whose cast they broke for 3. Their next basic attack on it does 20% damage more.',
        'A monster that has just struck is open for 1.5 seconds, one whose cast they broke for 3. Their next basic attack on it does 30% damage more.',
      ],
    },
    masteries: {
      hushsteel_far_catch: {
        n: 'Far Catch',
        needs: 'hushsteel_cut_the_word',
        ...{ reach: 140, open: 4 },
        d: 'Cut the Word flies further, and a cast it breaks leaves the monster open for 4 seconds.',
      },
      hushsteel_deadbolt: {
        n: 'Deadbolt',
        needs: 'hushsteel_knuckle_rap',
        ...{ opened: 2.55, longer: 0.5 },
        d: 'Knuckle Rap does 255% damage to an open monster, and it stays open half a second longer.',
      },
    },
  },
  gloamstep: {
    n: 'Gloamstep',
    of: 'assassin',
    gear: 'Two daggers, or a single blade',
    d: 'Slips out of sight, comes round behind and strikes from there.',
    weak: 'Cornered alone they hardly ever reach a monster’s back.',
    ...{ hp: 1, takes: 1, speed: 1, threat: 1, blows: 'blade' },
    signature: 'gloamstep_lantern_out',
    turn: [
      'gloamstep_quick_wick',
      'gloamstep_quay_crossing',
      'gloamstep_dark_sleeve',
      'gloamstep_lantern_out',
      'gloamstep_behind_the_flame',
      'gloamstep_lantern_hook',
      'gloamstep_lamp_sweep',
    ],
    passive: {
      id: 'gloamstep_blind_shoulder',
      n: 'Blind Shoulder',
      type: 'nape',
      ...{ rest: 2, lurk: 1.5 },
      pow: [0.18, 0.28],
      d: [
        'A monster’s back is the side away from whom it hunts. A basic attack from there does 18% damage more, once in 2 seconds.',
        'A monster’s back is the side away from whom it hunts. A basic attack from there does 28% damage more, once in 2 seconds.',
      ],
    },
    masteries: {
      gloamstep_dark_crossing: {
        n: 'Dark Crossing',
        needs: 'gloamstep_quay_crossing',
        hides: true,
        d: 'Quay Crossing does not show them: who was hidden stays hidden.',
      },
      gloamstep_crooked_hook: {
        n: 'Crooked Hook',
        needs: 'gloamstep_lantern_hook',
        hook: 2,
        d: 'After a Lantern Hook from behind, their next basic attack on that monster within 2 seconds counts as from behind too.',
      },
    },
  },
};

/** @type {Record<string, any>} */
export const SKILLS4 = {
  // ---------- Stitchknife ----------
  stitchknife_seam_pick: {
    ...{ n: 'Seam Pick', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    ...{ pow: 1.25, every: 0.9, sewn: 1.33 },
    d: 'A blow for 125% damage, or 133% on the monster with their Seam.',
  },
  stitchknife_hook_knife: {
    ...{ n: 'Hook Knife', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    ...{ pow: 1.47, every: 1.1, cutsIn: { sewn: 0.25 } },
    d: 'A blow for 147% damage that ignores 25% of the armor of the monster with their Seam.',
  },
  stitchknife_running_stitch: {
    ...{ n: 'Running Stitch', job: 'focus', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 9, spell: 'one', reach: 34, who: 'seam', pow: 1.1, sews: 0.35 },
    d: 'Hits one monster for 110% damage and opens a Seam: six stitches, one a second, for 35% each. The first basic attack on it is a sure critical.',
  },
  stitchknife_cut_thread: {
    ...{ n: 'Cut Thread', job: 'focus', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 8, spell: 'one', reach: 34, who: 'cut', pow: 1.2, cuts: 0.35 },
    d: 'Pulls their Seam shut at once: 120% damage, and all the stitches still to come with it.',
  },
  stitchknife_baste: {
    ...{ n: 'Baste', job: 'focus', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 10, spell: 'one', reach: 34, who: 'baste', pow: 1.7, after: [[3, 2.35]] },
    d: 'Hits one monster for 170% damage, or 235% once their Seam on it has done three stitches.',
  },
  stitchknife_needle_check: {
    ...{ n: 'Needle Check', job: 'break', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 8, spell: 'one', reach: 34, breaks: true, pow: 1.45 },
    d: 'Hits one monster for 145% damage and breaks its cast.',
  },
  stitchknife_waxed_cord: {
    ...{ n: 'Waxed Cord', job: 'focus', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 16, spell: 'one', reach: 34, who: 'cord', pow: 1.25, mends: 0.03 },
    d: 'Hits one monster for 125% damage. Below half health, a blow on the one with their Seam gives back 3% of their own health.',
  },
  stitchknife_hem_cut: {
    ...{ n: 'Hem Cut', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 12, spell: 'fan', r: 40, arc: (Math.PI * 2) / 3, pow: 1.4, sewn: 2.05 },
    auto: { least: 2, likes: 'sewn' },
    d: '140% damage to all monsters before them, and 205% to the one with their Seam.',
  },
  stitchknife_the_last_knot: {
    ...{ n: 'The Last Knot', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'one', reach: 34, who: 'knot', pow: 2.3, each: 0.3 },
    d: 'Hits one monster for 230% damage, and 30% more for every stitch their Seam on it has done.',
  },

  // ---------- Hushsteel ----------
  hushsteel_latch_tap: {
    ...{ n: 'Latch Tap', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    ...{ pow: 1.4, every: 0.9 },
    d: 'A blow for 140% damage.',
  },
  hushsteel_lock_pick: {
    ...{ n: 'Lock Pick', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    ...{ pow: 1.57, every: 1.05, cutsIn: { opened: 0.5 } },
    d: 'A blow for 157% damage that ignores 50% of an open monster’s armor.',
  },
  hushsteel_cut_the_word: {
    ...{ n: 'Cut the Word', job: 'break', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 9, spell: 'one', reach: 100, who: 'word', breaks: true, pow: 1.4 },
    ...{ opened: 2.25, spends: true },
    d: 'Throws a knife for 140% damage and breaks a cast. On an open monster that does not cast, it does 225% and uses that up.',
  },
  hushsteel_crossguard: {
    ...{ n: 'Crossguard', job: 'guard', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 12, spell: 'stance', when: 'brace', last: 2, parry: 0.65, opens: 2 },
    d: 'For 2 seconds, the next blow on them does 35% less, and whoever struck it is open for 2 seconds.',
  },
  hushsteel_knuckle_rap: {
    ...{ n: 'Knuckle Rap', job: 'focus', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 8, spell: 'one', reach: 34, who: 'rap', pow: 1.4, opened: 2.2, raps: 0.3, last: 2 },
    d: 'Hits one monster for 140% damage. An open one takes 220% and walks 30% slower for 2 seconds.',
  },
  hushsteel_closing_time: {
    ...{ n: 'Closing Time', job: 'focus', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 10, spell: 'one', reach: 34, who: 'low', pow: 1.7, below: { at: 0.3, pow: 2.9 } },
    d: 'Hits one monster for 170% damage, or 290% below 30% health.',
  },
  hushsteel_silent_hinge: {
    ...{ n: 'Silent Hinge', job: 'break', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 15, spell: 'one', reach: 34, breaks: true, sure: true, pow: 1.6 },
    d: 'Hits one monster for 160% damage and breaks its cast. If it did, their next basic attack on it is a sure critical.',
  },
  hushsteel_loose_teeth: {
    ...{ n: 'Loose Teeth', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 12, spell: 'self', r: 40, when: 'teeth', pow: 1.35, opened: 2.05 },
    d: '135% damage to all monsters close around them, and 205% to those that are open.',
  },
  hushsteel_still_the_hall: {
    ...{ n: 'Still the Hall', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'self', r: 60, when: 'hall', breaks: true, pow: 2, stopped: 3.2 },
    d: '200% damage to all monsters around them. It breaks every cast, and whoever was casting takes 320%.',
  },

  // ---------- Gloamstep ----------
  gloamstep_underarm_cut: {
    ...{ n: 'Underarm Cut', job: 'strike', bank: 'primary', lv: 15, slot: 1 },
    ...{ pow: 1.4, every: 0.9 },
    d: 'A blow for 140% damage.',
  },
  gloamstep_back_seam: {
    ...{ n: 'Back Seam', job: 'strike', bank: 'primary', lv: 18, slot: 0 },
    ...{ pow: 1.62, every: 1.1, cutsIn: { rear: 0.4 } },
    d: 'A blow for 162% damage that ignores 40% of the armor from behind.',
  },
  gloamstep_lantern_out: {
    ...{ n: 'Lantern Out', job: 'guard', bank: 'signature', lv: 15, slot: 2 },
    ...{ cd: 14, spell: 'stance', when: 'hide', last: 3, out: { pow: 0.45, rear: 0.7 } },
    d: 'Hides them for 3 seconds or until they strike. A basic attack out of hiding does 45% damage more, or 70% from behind. Monsters stay awake and remember them.',
  },
  gloamstep_quay_crossing: {
    ...{ n: 'Quay Crossing', job: 'break', bank: 'flex', lv: 15, slot: 3 },
    ...{ cd: 10, spell: 'step', reach: 120, who: 'cross', breaks: true, pow: 1.7 },
    d: 'Steps behind a monster that hunts somebody else, hits it for 170% damage and breaks its cast.',
  },
  gloamstep_lantern_hook: {
    ...{ n: 'Lantern Hook', job: 'focus', bank: 'flex', lv: 15, slot: 4 },
    ...{ cd: 8, spell: 'one', reach: 34, who: 'hook', pow: 1.75, rear: 2.3 },
    d: 'Hits one monster for 175% damage, or 230% from behind.',
  },
  gloamstep_dark_sleeve: {
    ...{ n: 'Dark Sleeve', job: 'guard', bank: 'flex', lv: 15, slot: 5 },
    ...{ cd: 16, spell: 'stance', when: 'sleeve', last: 3, takes: 0.75, hidden: true },
    d: 'For 3 seconds, blows on them do 25% less.',
  },
  gloamstep_quick_wick: {
    ...{ n: 'Quick Wick', job: 'break', bank: 'flex', lv: 22, slot: 0 },
    ...{ cd: 9, spell: 'one', reach: 34, breaks: true, pow: 1.5, dark: 2.25, hidden: true },
    d: 'Hits one monster for 150% damage, or 225% out of hiding, and breaks its cast.',
  },
  gloamstep_lamp_sweep: {
    ...{ n: 'Lamp Sweep', job: 'area', bank: 'flex', lv: 26, slot: 0 },
    ...{ cd: 12, spell: 'fan', r: 40, arc: (Math.PI * 7) / 9, pow: 1.5, rear: 2 },
    auto: { least: 2, likes: 'rear' },
    d: '150% damage to all monsters before them, and 200% to those struck from behind.',
  },
  gloamstep_behind_the_flame: {
    ...{ n: 'Behind the Flame', job: 'last', bank: 'ultimate', lv: 30, slot: 6 },
    ...{ cd: 80, spell: 'one', reach: 34, who: 'flame', pow: 2.6, rear: 3.9, darker: 0.4 },
    hidden: true,
    d: 'Hits one monster for 260% damage, or 390% from behind, and 40% more out of hiding.',
  },
};
