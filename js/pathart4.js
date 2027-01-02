// Pictures of the skills of an Assassin's paths (js/pathtables4.js), for the battle buttons and the
// Skills page: small SVGs as in js/skillart.js. Stand-ins until painted ones come.
import { fold, p, shine } from './itemart.js';
import { at, band } from './skillart.js';

// Their middle at 0 0 (a blade: its hand guard; the lantern: its light).
const DAGGER =
    p('M-5 0V-26L0 -36L5 -26V0z') +
    fold('M0 -30V-3', 1.6) +
    p('M-10 0h20v5h-20z', 'b') +
    p('M-3 5h6v13h-6z', 'c'),
  NEEDLE =
    p('M0 -34C3 -18 4 4 4 18C4 28 -4 28 -4 18C-4 4 -3 -18 0 -34z') +
    p('M0 13c2 0 2 8 0 8s-2-8 0-8z', '#14100c'),
  LANTERN =
    p('M-5 -25h10v6h-10z', 'b') +
    p('M-12 -19h24l4 7H-16z', 'b') +
    p('M-13 -12h26l-3 27h-20z', 'c') +
    p('M-15 15h30v6h-30z', 'b') +
    fold('M0 -12V15', 2),
  FLAME = 'M0 -14C6 -6 8 0 7 5C6 12 -6 12 -7 5C-7 0 -3 -4 0 -14z',
  MASK = 'M-22 -12C-8 -18 8 -18 22 -12C22 6 14 18 0 22C-14 18 -22 6 -22 -12z';
// (Drawn when asked for: js/skillart.js, whose band() and at() these use, loads after this.)
const stitches = (/** @type {string} */ d) => band(d, 3.6, 'b');

/** @type {Record<string, [string[], () => string]>} */
export const PATH_DRAW4 = {
  // ---------- Stitchknife ----------
  // Seam Pick: a sail needle, thread through its eye.
  'p:stitchknife_seam_pick': [
    ['steel', 'blood', 'wood'],
    () => band('M14 52C2 40 22 30 12 14S34 2 40 10', 3, 'b') + at(36, 32, 40, 1.05)(NEEDLE),
  ],
  // Hook Knife: a hooked blade.
  'p:stitchknife_hook_knife': [
    ['steel', 'gold', 'leather'],
    () =>
      p('M24 40C22 14 36 2 56 10C46 12 42 20 46 30L38 28C34 30 33 34 33 41z') +
      shine('M28 36C27 20 35 11 46 9', 2.2) +
      at(28, 41, 12, 1)(p('M-11 -1h22v6h-22z', 'b') + p('M-4 5h8v17h-8z', 'c')),
  ],
  // Running Stitch: a wound sewn with red thread.
  'p:stitchknife_running_stitch': [
    ['leather', 'blood', 'steel'],
    () =>
      p('M6 12C20 4 44 4 58 12L54 54C40 62 22 62 10 54z') +
      fold('M12 46C24 40 40 26 52 16', 3.4) +
      stitches('M14 36l9 12M22 30l9 12M30 23l9 12M38 16l9 12'),
  ],
  // Cut Thread: open shears.
  'p:stitchknife_cut_thread': [
    ['steel', 'blood', 'leather'],
    () =>
      band('M2 20H24M40 20H62', 3.6, 'b') +
      p('M33 34L18 4C14 10 16 20 27 38z') +
      p('M31 34L46 4C50 10 48 20 37 38z') +
      band('M27 38C14 36 10 46 14 54S30 58 31 40M37 38C50 36 54 46 50 54S34 58 33 40', 4.5, 'c'),
  ],
  // Baste: three long stitches.
  'p:stitchknife_baste': [
    ['leather', 'blood', 'steel'],
    () =>
      p('M4 16L30 10V58L8 52z') +
      p('M60 16L34 10V58L56 52z') +
      stitches('M18 20L46 24M18 33L46 36M19 46L45 48'),
  ],
  // Needle Check: a bent needle.
  'p:stitchknife_needle_check': [
    ['steel', 'blood', 'dawn'],
    () =>
      band('M36 8l-5-7M46 12l6-8M50 22l10-2', 4, 'c') +
      p(
        'M12 58C6 54 10 46 16 38L32 18C38 12 46 16 54 30C44 24 40 22 36 26L22 46C18 54 16 60 12 58z',
      ) +
      p('M15 50c2 1 4-2 5-4l-2-1c-2 2-4 4-3 5z', '#14100c') +
      shine('M18 42L34 21', 2),
  ],
  // Waxed Cord: a spool.
  'p:stitchknife_waxed_cord': [
    ['wood', 'blood', 'gold'],
    () =>
      p('M12 6h40v10H12z') +
      p('M16 16h32v32H16z', 'b') +
      fold('M16 22l32 4M16 29l32 4M16 36l32 4M16 43l32 4', 2) +
      p('M12 48h40v10H12z') +
      band('M47 44C58 46 54 56 62 60', 3, 'b') +
      shine('M15 9h22', 2),
  ],
  // Hem Cut: a torn hem, a blade gone through it.
  'p:stitchknife_hem_cut': [
    ['cloth', 'blood', 'steel'],
    () =>
      p('M4 6h56v26l-7 10-6-7-8 15-7-10-8 9-7-14-7 6-6-9z') +
      stitches('M9 14h7M22 14h7M35 14h7M48 14h7') +
      band('M4 60C22 52 42 50 60 56', 4.5, 'c'),
  ],
  // The Last Knot: a tight red knot.
  'p:stitchknife_the_last_knot': [
    ['blood', 'gold', 'blood'],
    () =>
      band('M4 14C22 14 20 46 36 46S50 24 34 22S12 36 4 50', 8) +
      band('M60 14C42 14 46 42 32 44M60 50C50 48 44 36 34 24', 8) +
      fold('M26 28l10 10M30 22l10 10M22 36l9 9', 2.4),
  ],

  // ---------- Hushsteel ----------
  // Latch Tap: a lifted latch.
  'p:hushsteel_latch_tap': [
    ['steel', 'wood', 'gold'],
    () =>
      p('M4 4h24v56H4z', 'b') +
      p('M36 4h24v56H36z', 'b') +
      fold('M12 6v52M20 6v52M44 6v52M52 6v52', 1.6) +
      at(12, 40, -28, 1)(p('M-4 -4h46v9H-4z')) +
      p('M12 33a7 7 0 1 1 0 14a7 7 0 1 1 0-14z', 'c') +
      p('M46 34h6v14H38v-6h8z', 'c'),
  ],
  // Lock Pick: a long pick, turning in a lock.
  'p:hushsteel_lock_pick': [
    ['steel', 'gold', 'leather'],
    () =>
      p('M26 28h34v32H26z', 'b') +
      band('M32 28V20a11 11 0 0 1 22 0v8', 5) +
      p('M43 36a5 5 0 0 1 3 9l2 9H38l2-9a5 5 0 0 1 3-9z', '#14100c') +
      band('M4 8L36 40l6-2', 4) +
      p('M2 2l10 4-6 6z', 'c'),
  ],
  // Cut the Word: a knife through a curl of speech.
  'p:hushsteel_cut_the_word': [
    ['steel', 'bone', 'leather'],
    () =>
      band('M8 56C10 44 2 30 12 18S44 4 52 18S46 42 34 38S26 22 36 22', 6, 'b') +
      at(20, 48, 48, 1.05)(DAGGER),
  ],
  // Crossguard: two blades crossed.
  'p:hushsteel_crossguard': [
    ['steel', 'gold', 'leather'],
    () => at(46, 46, -45, 1.2)(DAGGER) + at(18, 46, 45, 1.2)(DAGGER),
  ],
  // Knuckle Rap: a studded glove.
  'p:hushsteel_knuckle_rap': [
    ['leather', 'steel', 'dawn'],
    () =>
      band('M6 14l-4-6M14 8l-2-7M4 24l-4-1', 4, 'c') +
      p(
        'M14 20C14 10 24 12 25 16C26 8 36 8 37 15C40 8 48 10 48 18C54 14 58 20 56 28L52 46H22C14 42 12 32 14 20z',
      ) +
      p('M22 46h30v14H22z', 'b') +
      p('M16 20h8v7h-8zM27 17h8v8h-8zM38 17h8v8h-8zM48 21h7v7h-7z', 'b') +
      fold('M20 32C28 36 40 36 52 32', 2),
  ],
  // Closing Time: a padlock snapping shut.
  'p:hushsteel_closing_time': [
    ['gold', 'steel', 'blood'],
    () =>
      band('M18 30V18a14 14 0 0 1 28 0v12', 7, 'b') +
      p('M10 28h44v32H10z') +
      shine('M15 33v22', 2.6) +
      p('M32 36a6 6 0 0 1 3 11l2 9H27l2-9a6 6 0 0 1 3-11z', 'c'),
  ],
  // Silent Hinge: a hinge, bent.
  'p:hushsteel_silent_hinge': [
    ['steel', 'wood', 'gold'],
    () =>
      p('M3 12h24v40H3z') +
      at(37, 32, 14, 1)(p('M0 -20h24v40H0z')) +
      p('M26 6h12v12H26zM26 20h12v11H26zM26 33h12v11H26zM26 46h12v12H26z', 'c') +
      p('M9 18h6v6H9zM9 40h6v6H9zM47 22h6v6h-6zM44 42h6v6h-6z', '#14100c'),
  ],
  // Loose Teeth: a cog with a tooth broken off.
  'p:hushsteel_loose_teeth': [
    ['steel', 'gold', 'dawn'],
    () =>
      [0, 45, 90, 135, 180, 225, 270].map(a => at(30, 35, a, 1)(p('M-5 -26h10v12H-5z'))).join('') +
      p('M30 17a18 18 0 1 1 0 36a18 18 0 1 1 0-36z') +
      p('M30 28a7 7 0 1 1 0 14a7 7 0 1 1 0-14z', 'b') +
      at(8, 9, -30, 0.9)(p('M-6 -6h12v10l-4 3-4-4-4 2z')),
  ],
  // Still the Hall: a bell, a hand on its clapper.
  'p:hushsteel_still_the_hall': [
    ['gold', 'steel', 'bone'],
    () =>
      p('M32 2C50 2 50 20 52 30C53 38 56 41 60 44V50H4V44C8 41 11 38 12 30C14 20 14 2 32 2z') +
      shine('M21 12C18 20 18 30 15 38', 2.6) +
      band('M32 44V56', 5, 'b') +
      band('M12 62C18 50 24 56 28 52M40 52H26M42 57H28M40 62H28', 4.5, 'c'),
  ],

  // ---------- Gloamstep ----------
  // Underarm Cut: a knife turned upward.
  'p:gloamstep_underarm_cut': [
    ['steel', 'shadow', 'leather'],
    () => band('M6 50C22 62 46 56 56 34', 5, 'b') + at(28, 42, 18, 1.15)(DAGGER),
  ],
  // Back Seam: a backplate split down its middle.
  'p:gloamstep_back_seam': [
    ['steel', 'shadow', 'blood'],
    () =>
      p('M29 6L10 10L6 24L12 56L30 60L26 40L31 24z') +
      p('M37 6L54 10L58 24L52 56L36 60L31 42L37 26z') +
      shine('M14 16L12 26l4 24', 2.4) +
      fold('M12 30h12M16 44h9M40 30h13M37 46h13', 1.8),
  ],
  // Lantern Out: a lantern gone dark.
  'p:gloamstep_lantern_out': [
    ['shadow', 'steel', 'shadow'],
    () =>
      band('M24 14a8 8 0 0 1 16 0', 4, 'b') +
      at(32, 36, 0, 1.2)(LANTERN) +
      band('M32 40C26 34 38 30 32 22', 3, 'b'),
  ],
  // Quay Crossing: a bootprint close behind another.
  'p:gloamstep_quay_crossing': [
    ['shadow', 'wood', 'dawn'],
    () =>
      p('M2 46h60v6H2zM6 54h52v6H6z', 'b') +
      band('M18 30C22 14 38 10 46 18M46 18l-9 0M46 18l-2-9', 3.6, 'c') +
      p('M6 26c8-4 16 0 16 8v4H8C4 36 3 29 6 26z') +
      p('M42 26c8-4 16 0 16 8v4H44c-4-2-5-9-2-12z'),
  ],
  // Lantern Hook: a hook that catches a wick.
  'p:gloamstep_lantern_hook': [
    ['steel', 'shadow', 'gold'],
    () =>
      band('M14 4V34C14 58 46 58 46 36L38 44M46 36l7 8', 6.5) +
      band('M32 30C36 24 28 20 32 14', 3, 'b') +
      at(33, 26, 0, 1.15)(p(FLAME, 'c')),
  ],
  // Dark Sleeve: a black cuff.
  'p:gloamstep_dark_sleeve': [
    ['shadow', 'shadow', 'gold'],
    () =>
      p('M18 2h30l6 38H10z') +
      p('M6 36h52v22H6z', 'b') +
      fold('M24 4l-4 30M34 4v30M44 4l3 30', 2) +
      p('M44 43a4 4 0 1 1 0 8a4 4 0 1 1 0-8z', 'c') +
      shine('M10 41h26', 2.4),
  ],
  // Quick Wick: a wick clipped in two.
  'p:gloamstep_quick_wick': [
    ['bone', 'steel', 'dawn'],
    () =>
      p('M20 38h24v22H20z') +
      band('M32 38V31M34 24C36 20 32 18 34 14', 3.6, 'b') +
      at(36, 13, 14, 1)(p(FLAME, 'c')) +
      at(12, 28, 82, 0.95)(DAGGER),
  ],
  // Lamp Sweep: a crescent of light.
  'p:gloamstep_lamp_sweep': [
    ['dawn', 'steel', 'leather'],
    () =>
      p('M6 44C4 14 34-4 60 12C40 10 26 22 24 42z') +
      shine('M12 38C12 20 28 8 44 8', 2.6) +
      at(38, 48, 30, 0.85)(DAGGER),
  ],
  // Behind the Flame: a hooded face, and a knife before the fire.
  'p:gloamstep_behind_the_flame': [
    ['steel', 'shadow', 'dawn'],
    () =>
      p(
        'M32 0C40 12 58 22 56 42C55 56 44 64 32 64S9 56 8 42C6 28 20 22 20 10C26 14 28 18 28 22C33 16 34 8 32 0z',
        'c',
      ) +
      at(32, 40, 0, 0.72)(p(MASK, 'b')) +
      at(32, 48, 0, 1.1)(DAGGER),
  ],
};
