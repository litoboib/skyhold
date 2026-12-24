// Pictures of each class's own skills (js/classtables.js) and of Cleanse, for the skill circles and
// the Skills page: small SVGs as in js/skillart.js, which shows them. Each in a box 64 by 64.
import { fold, p, shine } from './itemart.js';
import { ARROW, at, band, round } from './skillart.js';

// A hand reaching up: the wrist at 0 0, its fingertips near 0 -30.
const HAND =
  'M-6 10V-4L-13 -14l4 -3 5 6 -4 -15 4 -1 4 13 0 -17h4l1 17 4 -14 4 1-3 16 5 -5 3 3L6 0V10z';
const SKULL =
  'M32 8c-14 0-22 9-22 21c0 7 3 11 8 14v9h28v-9c5-3 8-7 8-14C54 17 46 8 32 8zM22 26a5 6 0 1 1 0 12a5 6 0 1 1 0-12zM42 26a5 6 0 1 1 0 12a5 6 0 1 1 0-12z';
const EYES =
  '<path d="M22 26a5 6 0 1 1 0 12a5 6 0 1 1 0-12zM42 26a5 6 0 1 1 0 12a5 6 0 1 1 0-12zM32 37l3 6h-6z" fill="#160e0a"/>';
const BONE =
  'M-3 -10C-9 -10 -9 -18 -4 -17C-3 -22 5 -22 4 -17C9 -18 9 -10 3 -10V10C9 10 9 18 4 17C5 22 -3 22 -4 17C-9 18 -9 10 -3 10z';

/** @type {Record<string, [string[], () => string]>} */
export const CLASS_DRAW = {
  // Shoulder Charge: a spiked shoulder plate driven forward.
  'd:charge': [
    ['steel', 'gold', 'dawn'],
    () =>
      band('M2 18h14M0 32h12M2 46h14', 4, 'c') +
      p('M46 12L62 32 46 52 48 38 40 32 48 26z', 'c') +
      p('M16 50C10 26 22 8 42 10C46 24 46 40 42 54C34 48 26 48 16 50z') +
      fold('M20 40c8-4 16-4 23-2M22 28c7-4 14-4 22-2', 1.8) +
      shine('M20 28c2-8 8-13 15-14', 2.6) +
      p('M26 12l-2-10 9 8z', 'b') +
      p('M15 50c10-3 19-2 27 4l-2 6c-8-5-16-6-24-4z', 'b'),
  ],
  // Grit: teeth clenched.
  'd:grit': [
    ['bone', 'blood', 'dawn'],
    () =>
      p('M4 32C8 12 22 8 32 14C42 8 56 12 60 32C56 52 42 58 32 54C22 58 8 52 4 32z', 'b') +
      p('M10 32C14 20 24 18 32 20C40 18 50 20 54 32C50 44 40 47 32 46C24 47 14 44 10 32z') +
      fold('M10 32h44M18 22v21M25 20v26M32 20v26M39 20v26M46 22v21', 2.6) +
      shine('M10 24c3-6 9-9 16-7', 2.4),
  ],
  // Finish: a dagger coming down through a skull.
  'd:finish': [
    ['bone', 'steel', 'blood'],
    () =>
      at(0, 9, 0)(p(SKULL) + EYES + fold('M26 46v6M32 46v6M38 46v6', 2)) +
      at(
        41,
        34,
        24,
      )(
        p('M-5 -20h10v14l-5 10-5-10z', 'b') +
          p('M-10 -24h20v5h-20z', 'c') +
          p('M-3 -36h6v12h-6z', 'c'),
      ) +
      band('M36 40l-4 7 4 4', 2, 'c'),
  ],
  // Pinning Arrow: a boot nailed to the ground.
  'd:pin': [
    ['steel', 'cloth', 'leather'],
    () =>
      p('M2 54h60v8H2z', '#5a4630') +
      p('M12 10h19v26c4 5 18 5 21 12v7H12z', 'c') +
      fold('M12 18h19M13 48h38', 1.8) +
      shine('M16 22v22', 2.4) +
      at(39, 59, 14, 1.3)(ARROW),
  ],
  // Long Shot: one arrow through three rings.
  'd:longshot': [
    ['steel', 'light', 'wood'],
    () => {
      const ring = (/** @type {number} */ x, /** @type {number} */ y) =>
        `<ellipse cx="${x}" cy="${y}" rx="6" ry="12" transform="rotate(-45 ${x} ${y})" fill="none" stroke="#0c0907" stroke-width="7"/><ellipse cx="${x}" cy="${y}" rx="6" ry="12" transform="rotate(-45 ${x} ${y})" fill="none" stroke="url(#b)" stroke-width="4"/>`;
      return (
        ring(18, 46) +
        ring(31, 33) +
        ring(44, 20) +
        p('M4 57L48 13l3 3L7 60z', 'c') +
        p('M62 2L56 22 42 8z') +
        p('M2 50l8-3 7 7-3 8-5-4z', '#c9242a')
      );
    },
  ],
  // Blink: a star of light, and the way it came.
  'd:blink': [
    ['light', 'robe', 'ice'],
    () =>
      band('M6 58C10 40 22 46 26 34', 4, 'b') +
      `<g opacity=".7">${p('M10 40l3 8 8 3-8 3-3 8-3-8-6-3 6-3z', 'b')}</g>` +
      p('M41 2l6 18 16 6-16 6-6 20-6-20-16-6 16-6z') +
      p('M41 16l3 7 7 3-7 3-3 8-3-8-7-3 7-3z', 'c') +
      p('M56 44l2 5 5 2-5 2-2 5-2-5-5-2 5-2z', 'c'),
  ],
  // Repel: an open palm, and the waves off it.
  'd:repel': [
    ['robe', 'ice'],
    () =>
      round([-52, 0, 52], band('M20 8C27 4 37 4 44 8', 4.5, 'b')) +
      band('M20 17C27 13 37 13 44 17', 3, 'b') +
      p('M20 60V44L12 32l5-3 7 7-2-14 5-1 3 12 1-15h5l0 15 5-12 5 2-4 15 6-5 4 4L44 46V60z') +
      shine('M25 42c0 6 0 10 1 15', 2.4),
  ],
  // Raise: a hand breaking out of a grave.
  'd:raise': [
    ['bone', 'leaf', 'stone'],
    () =>
      p('M34 22V8a11 9 0 0 1 24 0v44H34z', 'c') +
      fold('M46 12v16M40 18h12', 2.6) +
      at(20, 44, -6, 1.15)(p(HAND)) +
      p('M0 62c2-12 12-16 22-15c12 0 30-2 42 15z', '#4a3520') +
      band('M6 40c-2-6 2-8 0-14M34 38c2-5-2-7 0-12', 2.6, 'b'),
  ],
  // Bone Burst: bones flying from the middle.
  'd:boneburst': [
    ['bone', 'fire', 'light'],
    () =>
      round([0, 45, 90, 135, 180, 225, 270, 315], p('M27 24L32 3l5 21z', 'b')) +
      p('M32 20a12 12 0 1 1 0 24a12 12 0 1 1 0-24z', 'c') +
      [
        [12, 13, -45],
        [52, 13, 45],
        [12, 51, 45],
        [52, 51, -45],
      ]
        .map(([x, y, turn]) => at(x, y, turn, 0.72)(p(BONE)))
        .join(''),
  ],
  // Grave Hands: three of them, clutching.
  'd:gravehands': [
    ['leaf', 'bone', 'shadow'],
    () =>
      p('M32 34a31 13 0 1 1 0 26a31 13 0 1 1 0-26z', 'c') +
      at(15, 44, -14, 0.75)(p(HAND, 'b')) +
      at(49, 44, 14, 0.75)(p(HAND, 'b')) +
      at(32, 48, 0, 1.15)(p(HAND)) +
      p('M8 54c8-6 40-6 48 0c-8 9-40 9-48 0z', '#251a14'),
  ],
  // Wither Touch: a sword that rots and breaks, its point falling off.
  'd:withertouch': [
    ['leaf', 'steel', 'shadow'],
    () =>
      p('M32 3a29 29 0 1 1 0 58a29 29 0 1 1 0-58z', 'c') +
      at(
        32,
        32,
        38,
      )(
        p('M-6 12V-6l4 4 4-6 4 5V12z', 'b') +
          p('M-13 12h26v5h-26z', 'a') +
          p('M-3 17h6v11h-6z', 'a'),
      ) +
      at(49, 15, 74)(p('M-6 7V-4L0-13 6-4V5L2 9l-4-5z', 'b')) +
      p('M41 40c4 5 6 7 6 10a6 6 0 0 1-12 0c0-3 2-5 6-10z', 'a'),
  ],
  // Cleanse: a drop of clear water with a star in it.
  'h:cleanse': [
    ['water', 'light', 'ice'],
    () =>
      p('M30 2C42 20 52 28 52 41a22 21 0 0 1-44 0C8 28 18 20 30 2z') +
      shine('M14 42c1 7 4 11 9 13', 3) +
      p('M31 24l4 11 11 4-11 4-4 11-4-11-11-4 11-4z', 'b') +
      p('M55 4l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', 'c'),
  ],
};
