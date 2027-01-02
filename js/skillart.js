// Pictures of the skills for the skill circles and the Skills page, drawn as small SVGs in the style
// of the gear's (js/itemart.js): the healing spells, the damage dealers' skills, the mages' spells
// and the enhancers' and sabotagers' skills (js/skills.js) and the tank's own, told apart by shape as much as by colour. Stand-ins until painted icons
// come: skillPic() is the one place to swap them.
import { CLASS_DRAW } from './classskillart.js';
import { PATH_DRAW } from './pathart.js';
import { PATH_DRAW2 } from './pathart2.js';
import { PATH_DRAW4 } from './pathart4.js';
import { ICONS } from './icons.js';
import { artImg, fold, gem, p, shine, stuffTone, svgSrc } from './itemart.js';

const ray = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ turn) =>
  `<g transform="rotate(${turn} ${x} ${y})">${p(`M${x - 5} ${y - 19}L${x} ${y - 30}l5 11z`, 'b')}</g>`;
const HEART = 'M32 56C12 42 6 32 8 22C10 10 26 8 32 20C38 8 54 10 56 22C58 32 52 42 32 56z';

// A line as thick as `w`, inked round its edge: gusts, swirls and bolts.
export const band = (/** @type {string} */ d, w = 5, of = 'a') =>
  `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${d}" stroke="#0c0907" stroke-width="${w + 3}"/><path d="${d}" stroke="url(#${of})" stroke-width="${w}"/></g>`;
export const at =
  (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ turn, size = 1) =>
  (/** @type {string} */ s) =>
    `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${size})">${s}</g>`;
export const round = (/** @type {number[]} */ turns, /** @type {string} */ s) =>
  turns.map(turn => `<g transform="rotate(${turn} 32 32)">${s}</g>`).join('');
// Pointing down, its tip at 0 0: an arrow (c: the shaft, b: the feathers).
export const ARROW =
  p('M-2 -38h4v30h-4z', 'c') + p('M-2 -42l-5 5v9l5-4h4l5 4v-9l-5-5z', 'b') + p('M0 0l-7-13h14z');
const BOLT = 'M36 2L12 36h15l-7 26 32-38H35l11-22z';
const FLAME = 'M32 2c4 12 20 20 20 38a20 21 0 0 1-40 0c0-9 5-14 8-22c3 3 5 6 6 10c5-7 7-16 6-26z';
const BOOT = 'M24 6h18v28c4 5 16 6 17 14v8H24z';
const HOOD = 'M32 4C16 6 10 20 11 34L6 60h52l-5-26C54 20 48 6 32 4z';

// By the ability's id on the wheel (raidAbilities, js/raidorders.js): h: a healing spell, d: a
// damage dealer's skill, m: a mage's spell, s: an enhancer's or a sabotager's; t:, c:, w: and r: are the
// tank's, b: the healer's Shield Bubble. Each in a box 64 by 64, with the two or three stuffs it is made of (STUFF in itemart.js).
/** @type {Record<string, [string[], () => string]>} */
const DRAW = {
  // Mending Light: a heart with a cross of light on it.
  'h:mend': [
    ['leaf', 'light'],
    () =>
      p(HEART) + shine('M14 26c0-6 4-9 8-9', 2.4) + p('M28 20h8v8h8v8h-8v8h-8v-8h-8v-8h8z', 'b'),
  ],
  // Quick Balm: a little pot of salve, its cloth lid tied down.
  'h:balm': [
    ['water', 'cloth', 'leaf'],
    () =>
      p('M14 28h36c6 8 6 22-4 30H18C8 50 8 36 14 28z') +
      shine('M15 36c-2 6-1 11 2 15', 2.4) +
      p('M12 14c10-8 30-8 40 0l2 10-4 6H14l-4-6z', 'b') +
      fold('M12 24h40M22 12l-2 12M32 10v14M42 12l2 12', 1.8) +
      p('M32 54c-9-4-9-12 0-18c9 6 9 14 0 18z', 'c'),
  ],
  // Verdant Renewal: a young shoot with two leaves.
  'h:renew': [
    ['leaf', 'leaf', 'wood'],
    () =>
      p('M29 58c1-12 0-18-1-26h7c-1 9-1 15 1 26z', 'c') +
      p('M31 36C12 38 4 26 4 10c18 0 28 8 27 26z') +
      p('M33 30C32 14 42 6 60 6c0 16-8 26-27 24z', 'b') +
      fold('M10 16c8 4 14 10 19 18M54 11c-8 4-14 9-19 17', 1.8) +
      shine('M9 14c8 0 14 3 18 9M56 10c-7 0-12 2-16 6', 2),
  ],
  // Spring Bloom: an open flower.
  'h:bloom': [
    ['petal', 'light'],
    () =>
      [0, 72, 144, 216, 288]
        .map(
          turn =>
            `<g transform="rotate(${turn} 32 33)">${p('M32 33C18 24 20 4 32 4s14 20 0 29z')}${shine('M27 10c-2 4-2 8 0 12', 2)}</g>`,
        )
        .join('') + p('M32 24a9 9 0 1 1 0 18a9 9 0 1 1 0-18z', 'b'),
  ],
  // Sunlit Grace: the sun high, with all its rays.
  'h:grace': [
    ['light', 'gold'],
    () =>
      [0, 45, 90, 135, 180, 225, 270, 315].map(turn => ray(32, 32, turn)).join('') +
      p('M32 17a15 15 0 1 1 0 30a15 15 0 1 1 0-30z') +
      shine('M22 30c1-5 4-8 9-8', 2.6),
  ],
  // Dawnbreak Radiance: the sun coming up over the hills.
  'h:radiance': [
    ['dawn', 'light', 'robe'],
    () =>
      [-68, -34, 0, 34, 68].map(turn => ray(32, 44, turn)).join('') +
      p('M14 44a18 18 0 0 1 36 0z') +
      shine('M20 38c2-5 6-8 11-8', 2.6) +
      p('M2 58V46c10-6 18-4 30 0s20 4 30-2v14z', 'c'),
  ],
  // Choir of Dawn: two notes sung together.
  'h:chorus': [
    ['gold', 'light'],
    () =>
      p('M22 12l32-7v36h-6V18l-20 5v26h-6z') +
      shine('M26 14l24-5', 2.2) +
      p('M18 42a10 8 0 1 1 0 16a10 8 0 1 1 0-16z', 'b') +
      p('M44 34a10 8 0 1 1 0 16a10 8 0 1 1 0-16z', 'b'),
  ],
  // Gentle Tide: a wave curling over.
  'h:tide': [
    ['water', 'silver'],
    () =>
      p('M2 58C4 26 18 8 38 8c14 0 22 9 20 20c-2 8-12 10-16 3c5 0 6-6 0-8c-10-2-14 16 20 21v14z') +
      shine('M10 44c4-16 13-28 27-29', 2.6) +
      fold('M20 52c2-8 5-14 9-18M34 54c-1-4-1-8 0-11', 1.8) +
      gem(50, 12, 3, '#bff0ff'),
  ],
  // Bleed: drops of blood.
  'd:bleed': [
    ['blood'],
    () =>
      p('M26 4C36 20 44 28 44 40a18 18 0 0 1-36 0C8 28 16 20 26 4z') +
      shine('M15 40c0 6 3 10 8 12', 3) +
      p('M52 6c4 6 7 9 7 14a7 7 0 0 1-14 0c0-5 3-8 7-14z') +
      p('M53 40c3 5 5 7 5 11a5 5 0 0 1-10 0c0-4 2-6 5-11z'),
  ],
  // Cleave: a sword at the end of its wide swing.
  'd:cleave': [
    ['steel', 'gold', 'leather'],
    () =>
      p('M6 44C2 20 22 2 48 6C28 12 16 24 18 46z', '#ff9a4a') +
      fold('M10 40C10 24 20 12 36 8', 1.6) +
      at(
        20,
        58,
        45,
      )(
        p('M-5 -14V-50l5-9 5 9v36z') +
          fold('M0 -52v36') +
          p('M-12 -14h24v5h-24z', 'b') +
          p('M-3 -9h6v10h-6z', 'c'),
      ),
  ],
  // Whirlwind: three blades spinning round.
  'd:whirl': [
    ['steel', 'gold'],
    () =>
      round([0, 120, 240], band('M41 8A26 26 0 0 1 57 26', 3, 'b')) +
      round([0, 120, 240], p('M27 32V12l5-11 5 11v20z') + fold('M32 6v20')) +
      p('M32 24a8 8 0 1 1 0 16a8 8 0 1 1 0-16z', 'b'),
  ],
  // Volley: three arrows coming down together.
  'd:volley': [
    ['steel', 'cloth', 'wood'],
    () =>
      [
        [5, 46],
        [21, 53],
        [37, 60],
      ]
        .map(([x, y]) => at(x, y, 25, 1.05)(ARROW))
        .join(''),
  ],
  // Barrage: arrows from all sides into one mark.
  'd:barrage': [
    ['steel', 'blood', 'wood'],
    () =>
      p('M32 32a30 15 0 1 1 0 30a30 15 0 1 1 0-30z', 'b') +
      p('M32 38a18 9 0 1 1 0 18a18 9 0 1 1 0-18z', '#f1e4c8') +
      at(18, 46, -20)(ARROW) +
      at(46, 46, 20)(ARROW) +
      at(32, 52, 0, 1.15)(ARROW),
  ],
  // Vanish: an eye that no longer sees.
  'd:vanish': [
    ['shadow', 'bone', 'steel'],
    () =>
      p('M2 32C14 12 50 12 62 32C50 52 14 52 2 32z', 'b') +
      p('M32 19a13 13 0 1 1 0 26a13 13 0 1 1 0-26z') +
      p('M32 26a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', '#120c1e') +
      p('M52 4l7 6L12 60l-7-6z', 'c'),
  ],
  // Shadow Step: a boot, gone before its shadow.
  'd:shadowstep': [
    ['leather', 'shadow', 'gold'],
    () =>
      `<g opacity=".8">${at(-15, -3, 0, 0.78)(p(BOOT, 'b'))}</g>` +
      at(
        13,
        12,
        0,
        0.82,
      )(
        p(BOOT) +
          p('M22 4h22v8H22z', 'c') +
          p('M22 54h38v7H22z', '#2a1a10') +
          shine('M28 16v30', 2),
      ),
  ],
  // Shadow Clone: a hooded figure and their dark twin.
  'd:clone': [
    ['shadow', 'steel'],
    () =>
      at(20, 0, 0, 0.8)(p(HOOD) + p('M32 18c-8 0-11 8-10 18h20c1-10-2-18-10-18z', '#120c1e')) +
      at(
        -4,
        9,
        0,
        0.88,
      )(
        p(HOOD, 'b') +
          p('M32 18c-8 0-11 8-10 18h20c1-10-2-18-10-18z', '#120c1e') +
          '<path d="M23 26l7 4-6 1zM41 26l-7 4 6 1z" fill="#ffdf7a"/>',
      ),
  ],
  // Fire. Ember Bolt: one small flame, flying.
  'm:Ember Bolt': [
    ['fire', 'light'],
    () =>
      at(
        32,
        32,
        50,
        0.95,
      )(at(-32, -32, 0)(p(FLAME) + p('M32 32c3 6 9 9 9 16a9 10 0 0 1-18 0c0-6 6-9 9-16z', 'b'))),
  ],
  // Fireball: a burning ball and its tail.
  'm:Fireball': [
    ['fire', 'light', 'blood'],
    () =>
      p(
        'M62 2C52 6 44 6 34 12C40 4 40 4 42 1C26 6 8 18 5 36L30 60C48 56 58 40 63 22C60 25 58 25 54 28C60 18 60 12 62 2z',
        'c',
      ) +
      p('M24 20a20 20 0 1 1 0 40a20 20 0 1 1 0-40z') +
      p('M22 32a10 10 0 1 1 0 20a10 10 0 1 1 0-20z', 'b') +
      shine('M9 38c2-6 5-10 10-12', 2.4),
  ],
  // Inferno: a wall of flames.
  'm:Inferno': [
    ['fire', 'light', 'blood'],
    () =>
      at(-6, 12, -8, 0.75)(p(FLAME, 'c')) +
      at(22, 6, 8, 0.75)(p(FLAME, 'c')) +
      at(3, -1, 0, 0.92)(p(FLAME)) +
      at(17, 28, 0, 0.48)(p(FLAME, 'b')) +
      p('M2 62c4-8 10-8 14-3c5-6 11-6 16 0c5-6 11-6 16 0c4-5 10-5 14 3z', 'c'),
  ],
  // Water. Frost Shard: a splinter of ice.
  'm:Frost Shard': [
    ['ice', 'water'],
    () =>
      at(
        32,
        32,
        35,
      )(
        p('M0 -34L12 -14 8 20 0 34 -8 20 -12 -14z') +
          fold('M0 -34V34M-12 -14L0 -6 12 -14', 1.8) +
          shine('M-7 -13l4 28', 2.4),
      ) + p('M10 6l5 8-5 8-5-8zM54 42l5 8-5 8-5-8z', 'b'),
  ],
  // Tidal Crash: water thrown up where the wave breaks.
  'm:Tidal Crash': [
    ['water', 'ice'],
    () =>
      p(
        'M2 60C8 50 8 34 4 20c8 4 13 10 16 18C22 24 26 12 32 2c6 10 10 22 12 36c3-8 8-14 16-18c-4 14-4 30 2 40z',
      ) +
      p('M14 60c4-6 6-10 7-14c4 4 7 4 11-6c4 10 7 10 11 6c1 4 3 8 7 14z', 'b') +
      shine('M30 14c-3 8-5 16-5 24', 2.4) +
      gem(16, 10, 3.5, '#8fdcf0') +
      gem(48, 10, 3.5, '#8fdcf0'),
  ],
  // Maelstrom: a whirlpool.
  'm:Maelstrom': [
    ['water', 'ice'],
    () =>
      p('M32 6a30 26 0 1 1 0 52a30 26 0 1 1 0-52z') +
      band('M56 26C48 8 14 8 10 30C8 50 40 56 47 38C50 24 28 18 23 31C22 40 34 42 36 34', 4.5, 'b'),
  ],
  // Earth. Stone Spike: rock driven up out of the ground.
  'm:Stone Spike': [
    ['stone', 'leather'],
    () =>
      p('M6 56L14 30l10 26zM40 56l10-32 9 32z') +
      p('M18 58L33 2l14 56z') +
      fold('M33 6l-3 24 5 26M14 34l1 18M50 28l-1 24', 1.8) +
      shine('M31 14L23 50', 2.4) +
      p('M2 60c6-8 14-5 18-3c8-5 16-4 24 0c6-4 14-3 18 3z', 'b'),
  ],
  // Quake: the ground split open.
  'm:Quake': [
    ['stone', 'fire', 'leather'],
    () =>
      p('M4 22L60 16 62 46 34 60 2 50z', 'b') +
      p('M2 18L27 12 22 26 31 34 22 44 28 58 2 50z') +
      p('M36 10L62 14V46L37 57 32 45 41 34 32 25z') +
      fold('M8 26l8 4-3 10M54 22l-6 6 5 9', 1.8) +
      shine('M6 21l16-4M41 14l16 3', 2.2) +
      band('M12 5l4 4M32 1v5M52 4l-4 4', 2, 'c'),
  ],
  // Landslide: boulders rolling down a slope.
  'm:Landslide': [
    ['stone', 'leather'],
    () =>
      p('M2 12C16 20 34 42 62 52V62H2z', 'b') +
      fold('M8 28c8 6 14 14 22 22', 1.8) +
      p('M20 4l11 1 5 9-6 9-12-1-5-9z') +
      p('M44 16l13 3 5 12-8 11-14-2-6-12z') +
      fold('M20 9l6 4-2 6M46 22l7 5-3 9', 1.8) +
      shine('M17 12l4-5M39 27l6-8', 2.2) +
      p('M42 4l6 1 1 6-6 1-3-4z'),
  ],
  // Wind. Gale Blade: one cutting crescent of air.
  'm:Gale Blade': [
    ['wind', 'silver'],
    () =>
      p('M22 2C50 4 66 26 56 58C52 36 42 20 22 2z') +
      shine('M32 9c14 9 21 22 23 36', 2.4) +
      band('M4 22h18M8 36h24M2 50h32', 3.5, 'b'),
  ],
  // Cyclone: a funnel of wind.
  'm:Cyclone': [
    ['wind', 'silver'],
    () =>
      p('M4 10C10 2 54 2 60 10C58 28 44 38 38 60C36 63 32 63 30 60C28 40 8 30 4 10z') +
      band(
        'M9 15c12 6 34 6 46 0M15 27c10 5 24 4 34-1M23 39c6 3 14 2 20-1M29 50c3 1 7 1 10-1',
        3,
        'b',
      ),
  ],
  // Tempest: many blades of wind, wheeling.
  'm:Tempest': [
    ['wind', 'silver'],
    () =>
      round(
        [0, 72, 144, 216, 288],
        p('M30 27C24 14 32 2 48 2C40 8 38 16 38 26z') + shine('M33 18c0-6 3-10 7-12', 2),
      ) + p('M32 25a7 7 0 1 1 0 14a7 7 0 1 1 0-14z', 'b'),
  ],
  // Lightning. Spark: a single jolt.
  'm:Spark': [
    ['light'],
    () => at(8, 8, 0, 0.75)(p(BOLT)) + band('M8 12l5 5M4 32h6M56 50l-5-5M60 30h-6', 2.6),
  ],
  // Chain Lightning: a bolt leaping from one to the next.
  'm:Chain Lightning': [
    ['light', 'storm'],
    () =>
      band('M10 50L20 30 26 38 36 14 42 28 54 14', 4.5) +
      p('M10 41a9 9 0 1 1 0 18a9 9 0 1 1 0-18z', 'b') +
      p('M34 5a8 8 0 1 1 0 16a8 8 0 1 1 0-16z', 'b') +
      p('M54 24a9 9 0 1 1 0 18a9 9 0 1 1 0-18z', 'b') +
      shine('M4 49c1-3 3-4 5-4M29 12c1-2 3-3 5-3M48 32c1-3 3-4 5-4', 2),
  ],
  // Blood Thirst: two fangs and the drop they drew.
  'd:thirst': [
    ['blood', 'bone', 'shadow'],
    () =>
      p('M3 13C18 1 46 1 61 13L57 23C42 14 22 14 7 23z', 'c') +
      p('M10 16C15 13 20 12 25 13C25 26 22 36 16 43C11 35 9 26 10 16z', 'b') +
      p('M54 16C49 13 44 12 39 13C39 26 42 36 48 43C53 35 55 26 54 16z', 'b') +
      p('M32 20C36 32 46 38 46 48a14 14 0 0 1-28 0C18 38 28 32 32 20z') +
      shine('M24 49c0-5 3-8 5-12', 3),
  ],
  // Thunderstorm: a black cloud, throwing bolts.
  'm:Thunderstorm': [
    ['light', 'storm'],
    () =>
      at(2, 30, 0, 0.46)(p(BOLT)) +
      at(34, 30, 0, 0.46)(p(BOLT)) +
      at(15, 24, 0, 0.62)(p(BOLT)) +
      p('M14 36a12 12 0 0 1-1-24C17 0 36-2 42 9C54 6 63 14 62 24C61 32 56 36 50 36z', 'b') +
      shine('M10 20c1-3 3-5 6-5M20 9c4-4 9-5 13-3', 2.4),
  ],
  // The tank (on screen: the Guardian; their Taunt is painted, PAINTED below).
  // Sweeping Slash: the bright half circle the blade leaves.
  'c:sweep': [
    ['steel', 'gold', 'leather'],
    () =>
      p('M2 44A30 32 0 0 1 62 44L46 40A15 16 0 0 0 18 40z', '#d2ec62') +
      `<path d="M7 36A26 28 0 0 1 52 26" fill="none" stroke="#fbffd8" stroke-width="3" stroke-linecap="round"/>` +
      at(
        30,
        58,
        38,
      )(
        p('M-5 -12V-46l5-9 5 9v34z') +
          fold('M0 -48v34') +
          p('M-11 -12h22v5h-22z', 'b') +
          p('M-3 -7h6v10h-6z', 'c'),
      ),
  ],
  // Shield Wall: three tower shields side by side.
  'w:wall': [
    ['steel', 'water', 'gold'],
    () => {
      const one = p('M-13 -24h26v34L0 24l-13-14z') + p('M-8 -19h16V7L0 16l-8-9z', 'b');
      return (
        at(15, 28, 0, 0.9)(one) +
        at(49, 28, 0, 0.9)(one) +
        at(32, 34, 0, 1.12)(one + p('M-3 -14h6v8h5v6h-5v9h-6v-9h-5v-6h5z', 'c'))
      );
    },
  ],
  // Second Wind: a heart, green again, with a deep breath blowing round it.
  'r:wind': [
    ['leaf', 'wind'],
    () =>
      at(7, 1, 0, 0.78)(p(HEART) + shine('M14 26c0-6 4-9 8-9', 3)) +
      band('M3 45C16 52 34 52 49 45C58 40 61 30 54 27C49 25 45 30 49 34', 5, 'b') +
      band('M12 57C24 61 38 60 48 56', 4, 'b'),
  ],
  // (Shield Bash is painted too.)
  // The healer's Shield Bubble: someone safe inside it.
  'b:bubble': [
    ['water', 'ice'],
    () =>
      p('M32 3a29 29 0 1 1 0 58a29 29 0 1 1 0-58z') +
      p(
        'M32 14a8 8 0 1 1 0 16a8 8 0 1 1 0-16zM18 50c0-12 6-18 14-18s14 6 14 18c-8 5-20 5-28 0z',
        'b',
      ) +
      shine('M9 28C11 18 17 12 25 9', 3.6),
  ],
  // The enhancers. Vigor: a heart with a shield round it.
  's:Vigor': [
    ['blood', 'water'],
    () =>
      p('M32 2C42 8 52 9 60 9C60 34 52 52 32 62C12 52 4 34 4 9C12 9 22 8 32 2z', 'b') +
      at(11, 12, 0, 0.66)(p(HEART) + shine('M14 26c0-6 4-9 8-9', 3.4)),
  ],
  // Fury: a blade on fire.
  's:Fury': [
    ['fire', 'steel', 'gold'],
    () =>
      at(-3, -1, 0, 1.08)(p(FLAME)) +
      p('M27 46V20l5-10 5 10v26z', 'b') +
      fold('M32 14v30') +
      p('M20 46h24v5H20z', 'c') +
      p('M29 51h6v11h-6z', '#5a351c'),
  ],
  // Haste: a bolt with wings.
  's:Haste': [
    ['light', 'silver'],
    () => {
      const wing = p(
        'M28 40C14 42 4 32 2 12C8 18 14 20 18 20C12 14 12 10 12 6C18 14 26 18 30 26z',
        'b',
      );
      return wing + `<g transform="matrix(-1 0 0 1 64 0)">${wing}</g>` + at(7, 6, 0, 0.82)(p(BOLT));
    },
  ],
  // Ward: a shield with a cross.
  's:Ward': [
    ['water', 'silver'],
    () =>
      p('M32 2C42 8 52 9 60 9C60 34 52 52 32 62C12 52 4 34 4 9C12 9 22 8 32 2z', 'b') +
      p('M32 9C40 13 47 15 53 15C52 34 46 47 32 55C18 47 12 34 11 15C17 15 24 13 32 9z') +
      p('M28 16h8v10h10v8H36v13h-8V34H18v-8h10z', 'b'),
  ],
  // Focus: an eye that misses nothing.
  's:Focus': [
    ['light', 'bone', 'gold'],
    () =>
      p('M2 32C14 12 50 12 62 32C50 52 14 52 2 32z', 'b') +
      p('M32 18a14 14 0 1 1 0 28a14 14 0 1 1 0-28z') +
      p('M32 25a7 7 0 1 1 0 14a7 7 0 1 1 0-14z', '#1c1208') +
      band('M32 3v9M32 52v9M10 8l5 7M54 8l-5 7M10 56l5-7M54 56l-5-7', 3, 'c'),
  ],
  // Edge: a gleaming blade.
  's:Edge': [
    ['steel', 'light', 'leather'],
    () =>
      at(
        14,
        52,
        45,
      )(
        p('M-6 -12V-44l6-12 6 12v32z') +
          fold('M0 -48v34') +
          shine('M-3 -42v28', 2) +
          p('M-12 -12h24v5h-24z', 'b') +
          p('M-3 -7h6v12h-6z', 'c'),
      ) +
      [
        [17, 15, 1],
        [50, 45, 0.7],
      ]
        .map(([x, y, z]) => at(x, y, 0, z)(p('M0 -14L3 -3 14 0 3 3 0 14 -3 3 -14 0 -3 -3z', 'b')))
        .join(''),
  ],
  // Pierce: an arrow right through a breastplate's steel.
  's:Pierce': [
    ['stone', 'light', 'wood'],
    () =>
      p('M36 6C44 11 52 12 58 12C58 34 52 48 36 57C20 48 14 34 14 12C20 12 28 11 36 6z') +
      shine('M20 17c1 14 4 22 9 28', 2.4) +
      p('M34 22l5 6 8-2-3 8 5 6-8 0-4 8-5-6-9 1 4-8-4-7 8 1z', '#120c08') +
      p('M2 57l32-26 4 4L6 62z', 'c') +
      p('M62 6L56 28 41 13z', 'b') +
      p('M34 31l14-13 4 4-14 13z', 'c'),
  ],
  // War Banner: a standard planted in the ground, its cloth cut to two points.
  's:War Banner': [
    ['blood', 'gold', 'wood'],
    () =>
      p('M10 4h5v56h-5z', 'c') +
      p('M15 8C28 2 40 14 60 7L51 23 60 39C40 46 28 34 15 40z') +
      shine('M19 12c10-3 18 3 28 2', 2.4) +
      p('M33 13l3 7 7 1-5 5 1 7-6-4-7 4 2-7-5-5 7-1z', 'b') +
      p('M12 1a5 5 0 1 1 0 9a5 5 0 1 1 0-9z', 'b') +
      p('M2 62c3-7 18-7 22 0z', 'c'),
  ],
  // The sabotagers. Slow: sand running down.
  's:Slow': [
    ['ice', 'light', 'wood'],
    () =>
      p('M14 8h36c0 14-6 18-14 24c8 6 14 10 14 24H14c0-14 6-18 14-24C20 26 14 22 14 8z') +
      p('M20 18h24c-2 5-7 8-12 12c-5-4-10-7-12-12zM18 54c1-7 8-9 14-13c6 4 13 6 14 13z', 'b') +
      p('M9 2h46v8H9zM9 54h46v8H9z', 'c'),
  ],
  // Hex: a sword broken by dark magic.
  's:Hex': [
    ['steel', 'shadow', 'gold'],
    () =>
      p('M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56z', 'b') +
      at(
        17,
        49,
        45,
      )(
        p('M-6 -10V-24l5 5 3-6 4 4v11z') + p('M-11 -10h22v5h-22z', 'c') + p('M-3 -5h6v10h-6z', 'c'),
      ) +
      at(26, 40, 52)(p('M-6 -14l5 4 3-6 4 4V-32l-6-12-6 12z')),
  ],
  // Silence: words struck out.
  's:Silence': [
    ['bone', 'blood'],
    () =>
      p('M10 6h44a7 7 0 0 1 7 7v24a7 7 0 0 1-7 7H32L16 58V44h-6a7 7 0 0 1-7-7V13a7 7 0 0 1 7-7z') +
      fold('M14 18h34M14 26h36M14 34h22', 3) +
      p('M54 1l7 7L10 59l-7-7z', 'b'),
  ],
  // Wither: a flower gone over.
  's:Wither': [
    ['shadow', 'wood', 'leather'],
    () =>
      band('M28 60C30 40 22 24 34 14C40 9 47 12 49 20', 4.5, 'b') +
      p('M28 46C16 48 8 42 6 32C18 32 26 36 28 46z', 'c') +
      p('M49 17c8 1 12 6 11 14l-5 12-4-8-5 11-4-11-6 6c-2-12 3-23 13-24z') +
      p('M42 18c4-5 11-5 15 0l-3 6H45z', 'b') +
      p('M8 58c2-6 10-7 13-1c-3 5-10 6-13 1zM42 57c3-6 11-6 14 0c-4 5-11 5-14 0z'),
  ],
  // Snare: iron jaws lying open, their teeth up, on a peg and a chain.
  's:Snare': [
    ['steel', 'shadow', 'wood'],
    () =>
      p('M32 14a30 20 0 1 1 0 40a30 20 0 1 1 0-40z', 'b') +
      [
        [8, 28],
        [17, 18],
        [28, 13],
        [40, 14],
        [50, 20],
      ]
        .map(([x, y]) => p(`M${x} ${y + 8}l2-16 7 14z`))
        .join('') +
      p('M2 34C4 12 60 12 62 34L55 36C50 20 14 20 9 36z') +
      [
        [10, 44],
        [21, 51],
        [33, 52],
        [45, 47],
      ]
        .map(([x, y]) => p(`M${x} ${y + 5}l3-17 7 15z`))
        .join('') +
      p('M2 34C4 60 60 60 62 34L55 34C50 50 14 50 9 34z') +
      p('M32 30a7 5 0 1 1 0 10a7 5 0 1 1 0-10z', 'c') +
      shine('M7 42c4 8 12 12 21 13', 2.4),
  ],
};
// Skills with a painted picture of their own, by the same id.
/** @type {Record<string, string>} */
// (hit:tank: the Guardian's attack button, in place of the weapon in their hand. Those that are drawn above as well
// keep their drawing for a build that goes without the painted ones.)
export const PAINTED = {
  't:taunt': ICONS.spells.taunt,
  'k:bash': ICONS.spells['shield-bash'],
  'c:sweep': ICONS.spells['sweeping-slash'],
  'w:wall': ICONS.spells['shield-wall'],
  'r:wind': ICONS.spells['second-wind'],
  'hit:tank': ICONS.spells['guardian-strike'],
};
// What a painted one's round button glows in behind it; a drawn one glows in the first stuff it is made of.
/** @type {Record<string, string>} */
const GLOW = {
  't:taunt': '#e08a2a',
  'k:bash': '#c8372a',
  'c:sweep': '#f07a1c',
  'w:wall': '#3d7fd6',
  'r:wind': '#3fb85a',
  'hit:tank': '#c08a2c',
};
// A path's skills are painted too, each under its own key in ICONS.spells, and glow in their path's colour.
for (const k in ICONS.spells) if (k.includes('_')) PAINTED['p:' + k] = ICONS.spells[k];
/** @type {Record<string, string>} */
const PATH_GLOW = {
  vanguard: '#3d7fd6',
  revenant: '#b82834',
  gravewarden: '#7a54c8',
  // The Mage's paths, then the healer's.
  hellbinder: '#d6541e',
  veilweaver: '#6a5cbe',
  storm_thief: '#229cc8',
  briarsage: '#4a963e',
  sun_cantor: '#d8a428',
  red_doctor: '#b01e3a',
  // The Archer's.
  rainwright: '#5c8a3a',
  gatekite: '#2f8a86',
  stillstring: '#a8843a',
  // The Assassin's.
  stitchknife: '#a82840',
  hushsteel: '#8a7a4a',
  gloamstep: '#5a4aa8',
};
const pathGlow = (/** @type {string} */ id) =>
  PATH_GLOW[Object.keys(PATH_GLOW).find(p => id.startsWith('p:' + p + '_')) || ''];
/** The colour a skill's button glows in ('' for one with no picture). */
export function skillGlow(/** @type {string} */ id) {
  const drawn = DRAW[id] || CLASS_DRAW[id] || PATH_DRAW[id] || PATH_DRAW2[id] || PATH_DRAW4[id];
  return GLOW[id] || (PAINTED[id] && pathGlow(id)) || (drawn ? stuffTone(drawn[0][0]) : '');
}
/** A skill's picture as HTML, by its id on the wheel ('' for one that has none drawn). */
export function skillPic(/** @type {string} */ id) {
  const src = skillSrc(id);
  // (full: a painted one fills its round button, css/battle.css)
  return src && artImg(src, PAINTED[id] ? 'iart full' : 'iart');
}
/** @type {Map<string, string>} */
const srcs = new Map();
/** The same picture's address alone (for a badge on a portrait or beside a health bar). */
export function skillSrc(/** @type {string} */ id) {
  let src = PAINTED[id] || srcs.get(id);
  if (src === undefined) {
    const drawn = DRAW[id] || CLASS_DRAW[id] || PATH_DRAW[id] || PATH_DRAW2[id] || PATH_DRAW4[id];
    srcs.set(id, (src = drawn ? svgSrc(drawn[0], drawn[1](), 64) : ''));
  }
  return src;
}
