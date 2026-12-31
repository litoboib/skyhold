// Pictures of gear for the inventory: every kind drawn here as a small SVG, shaded in what it is
// made of (cloth, leather, mail, plate, gold...). Stand-ins drawn by Claude until painted icons
// come: itemPic() is the one place to swap them. An empty slot shows its kind as a dark engraving.
import { BASES, CONSUMABLE } from './gear.js';

// What things are made of: light, middle, dark.
/** @type {Record<string, [string, string, string]>} */
const STUFF = {
  cloth: ['#d9ccb0', '#a08c69', '#54462f'],
  robe: ['#8f86b8', '#584f84', '#28223f'],
  leather: ['#b98250', '#7c4d2a', '#35200f'],
  mail: ['#b4bcc2', '#717a82', '#2e353b'],
  plate: ['#e3e9ee', '#8f9aa5', '#363f49'],
  steel: ['#eef2f5', '#9aa5af', '#46505a'],
  gold: ['#f6dc92', '#c4943c', '#5d3d12'],
  silver: ['#eef0f2', '#a5abb3', '#4b515a'],
  wood: ['#a9753f', '#6d4523', '#2f1c0c'],
  bone: ['#efe6cc', '#b9aa82', '#5d5136'],
  engraved: ['#6a5537', '#4a3a25', '#241b11'],
  // (what the skills' pictures are made of, js/skillart.js)
  leaf: ['#b9f29a', '#4fa84c', '#1c5a2c'],
  light: ['#fffbe0', '#ffdf7a', '#c98a26'],
  dawn: ['#ffd9a0', '#f58a3c', '#a03a1c'],
  petal: ['#ffd9ea', '#ee7fae', '#93305f'],
  water: ['#c8f4fa', '#46a9c8', '#17507a'],
  fire: ['#ffe680', '#ff8a2a', '#b8280f'],
  blood: ['#ff8a78', '#c9242a', '#5c0c16'],
  ice: ['#ffffff', '#b4e6f7', '#5b9fcb'],
  stone: ['#d3c6b0', '#8f8271', '#483d33'],
  wind: ['#f2fff4', '#9fdcc0', '#3d8a78'],
  storm: ['#a7b0cc', '#5d6688', '#292d48'],
  shadow: ['#b79af0', '#6a4ab0', '#2a1850'],
};
/** The middle tone of a stuff (a skill's button glows in it, js/skillart.js). */
export const stuffTone = (/** @type {string} */ of) => STUFF[of]?.[1] || '';
const INK = '#0c0907';
/** One shape: its outline, its fill (a: the item's stuff, b: its trim, c: a third) and the rest. */
export const p = (/** @type {string} */ d, fill = 'a', more = '') =>
  `<path d="${d}" fill="${fill.length === 1 ? `url(#${fill})` : fill}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" ${more}/>`;
// Lines on top: seams and folds (dark), or edges that catch the light.
export const fold = (/** @type {string} */ d, w = 1.4) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".55" stroke-width="${w}" stroke-linecap="round"/>`;
export const shine = (/** @type {string} */ d, w = 1.4) =>
  `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="${w}" stroke-linecap="round"/>`;
export const gem = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ r,
  col = '#b3262e',
) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="${INK}" stroke-width="1.4"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.3}" fill="#fff" fill-opacity=".75"/>`;
const lean = (/** @type {string} */ s, turn = 24) =>
  `<g transform="rotate(${turn} 32 48)">${s}</g>`;
const shaft = (y1 = 8, y2 = 92) =>
  p(`M30 ${y1}h4V${y2}h-4z`, 'c') + shine(`M31 ${y1 + 3}V${y2 - 3}`, 0.8);

// Each kind in a box 64 wide and 96 tall, or 64 tall for the small ones (SMALL below).
/** @type {Record<string, () => string>} */
const DRAW = {
  sword: () =>
    lean(
      p('M27 62V18l5-14 5 14v44z') +
        fold('M32 10v50') +
        shine('M29 20v40') +
        p('M18 62h28l2 5H16z', 'b') +
        p('M29.500 67h5v16h-5z', 'c') +
        fold('M29.500 71h5M29.500 75h5M29.500 79h5') +
        p('M32 82a5 5 0 1 1 0 9a5 5 0 1 1 0-9z', 'b'),
    ),
  greatsword: () =>
    lean(
      p('M25 62V14l7-13 7 13v48z') +
        p('M30 14h4v46h-4z', 'b', 'fill-opacity=".45"') +
        shine('M27 16v44') +
        p('M12 60l8 2h24l8-2-3 8H15z', 'b') +
        gem(32, 65, 3) +
        p('M29 68h6v18h-6z', 'c') +
        fold('M29 72h6M29 76h6M29 80h6') +
        p('M27 86h10l-2 8h-6z', 'b'),
      20,
    ),
  dagger: () =>
    lean(
      p('M26 56c-1-16 1-28 6-40c5 12 7 24 6 40z') +
        fold('M32 22v32') +
        shine('M28.500 34v20') +
        p('M20 56h24l-3 6H23z', 'b') +
        p('M29 62h6v14h-6z', 'c') +
        fold('M29 66h6M29 70h6') +
        gem(32, 80, 4.5),
    ),
  mace: () =>
    lean(
      shaft(34, 90) +
        p('M32 6l5 6 9 0-2 9 6 7-9 4-2 8h-14l-2-8-9-4 6-7-2-9 9 0z') +
        fold('M32 8v30M24 14l3 24M40 14l-3 24') +
        shine('M21 16l2 14') +
        p('M27 40h10v5H27z', 'b') +
        p('M28 86h8v6h-8z', 'b'),
    ),
  axe: () =>
    lean(
      shaft(8, 92) +
        p('M34 14c10-2 17-8 20-8c4 14 2 28-4 36c-4-6-9-9-16-9z') +
        fold('M46 13c3 8 2 18-1 24') +
        shine('M54 9c3 12 1 24-4 31') +
        p('M27 12h9v24h-9z', 'b'),
      14,
    ),
  greataxe: () =>
    lean(
      shaft(4, 94) +
        p('M35 14c9-1 14-6 19-9c5 14 5 28 0 40c-5-5-11-8-19-9z') +
        p('M29 14c-9-1-14-6-19-9c-5 14-5 28 0 40c5-5 11-8 19-9z') +
        shine('M54 9c4 12 4 22 1 32M10 9c-4 12-4 22-1 32') +
        p('M26 12h12v26H26z', 'b') +
        gem(32, 25, 3.5),
      10,
    ),
  warhammer: () =>
    lean(
      shaft(16, 94) +
        p('M10 10h36l8 6v14l-8 6H10l-3-5V15z') +
        fold('M18 10v26M44 10v26') +
        shine('M12 13h32') +
        p('M26 8h12v30H26z', 'b') +
        gem(32, 23, 4) +
        p('M28 88h8v6h-8z', 'b'),
      14,
    ),
  spear: () =>
    lean(
      shaft(28, 95) +
        p('M32 1c8 10 9 18 5 28H27c-4-10-3-18 5-28z') +
        fold('M32 6v22') +
        p('M28 28h8v7h-8z', 'b'),
      18,
    ),
  halberd: () =>
    lean(
      shaft(20, 95) +
        p('M32 0l5 20h-10z') +
        p('M36 18c8 0 13-4 18-6c2 12 0 20-4 26c-4-4-9-5-14-5z') +
        p('M28 20l-14 4 6 5 8 1z') +
        shine('M53 15c1 9 0 16-3 20') +
        p('M28 18h8v18h-8z', 'b'),
      14,
    ),
  staff: () =>
    lean(
      shaft(28, 95) +
        p('M30 32c-12-2-16-12-10-22c-1 9 4 13 9 15h6c5-2 10-6 9-15c6 10 2 20-10 22z', 'c') +
        gem(32, 14, 8, '#4c8fe0') +
        p('M28 32h8v5h-8z', 'b'),
      12,
    ),
  bone_staff: () =>
    lean(
      shaft(32, 95) +
        p('M20 12c0-14 24-14 24 0c0 6-2 9-5 11v7H25v-7c-3-2-5-5-5-11z') +
        `<circle cx="27" cy="14" r="3.600" fill="${INK}"/><circle cx="37" cy="14" r="3.600" fill="${INK}"/><circle cx="27" cy="14" r="1.300" fill="#7dffa8"/><circle cx="37" cy="14" r="1.300" fill="#7dffa8"/>` +
        fold('M29 26v4M32 26v4M35 26v4') +
        p('M27 30h10v5H27z', 'b'),
      12,
    ),
  wand: () =>
    lean(
      p('M30 34h4l1.500 48h-7z', 'c') +
        p('M28 78h8v8h-8z', 'b') +
        p('M27 30h10l-2 6h-6z', 'b') +
        gem(32, 22, 8, '#8a5be0'),
      24,
    ),
  sickle: () =>
    lean(
      p('M29 54h6v34h-6z', 'c') +
        fold('M29 62h6M29 68h6M29 74h6') +
        p('M30 54C52 46 56 22 34 6c30 2 36 40 2 50z') +
        shine('M38 10c18 8 18 32 2 42') +
        p('M27 50h10v6H27z', 'b'),
      -8,
    ),
  knuckles: () =>
    p('M12 40l6-16 7 10 5-14 6 14 7-13 4 14 6 4v18c-6 9-34 9-41 0z') +
    `<g fill="${INK}"><circle cx="20" cy="50" r="4"/><circle cx="29" cy="51" r="4"/><circle cx="38" cy="51" r="4"/><circle cx="46" cy="49" r="4"/></g>` +
    p('M16 66c10 5 24 5 32 0l-2 8c-8 4-20 4-28 0z', 'b') +
    shine('M15 42l4-10'),
  bow: () =>
    lean(
      `<path d="M22 6L22 90" stroke="#d8cdb4" stroke-width="1.200"/>` +
        p('M20 4c30 10 34 32 24 44c10 12 6 34-24 44l2-5c18-10 22-26 14-39c8-13 4-29-14-39z') +
        p('M37 40h8v16h-8z', 'b') +
        shine('M27 11c14 8 18 20 14 30'),
      10,
    ),
  crossbow: () =>
    lean(
      `<path d="M6 34L32 46L58 34" stroke="#d8cdb4" stroke-width="1.200" fill="none"/>` +
        p('M28 14h8v76l-4 4-4-4z', 'c') +
        p('M4 34C10 16 24 14 32 14s22 2 28 20c-10-10-18-12-28-12S14 24 4 34z') +
        p('M31 4h2v44h-2z', 'b') +
        p('M26 44h12v8H26z', 'b') +
        shine('M10 26c6-6 14-9 22-9'),
      10,
    ),
  buckler: () =>
    `<circle cx="32" cy="48" r="27" fill="url(#c)" stroke="${INK}" stroke-width="1.600"/><circle cx="32" cy="48" r="27" fill="none" stroke="url(#a)" stroke-width="6"/><circle cx="32" cy="48" r="23.500" fill="none" stroke="${INK}" stroke-opacity=".6"/>` +
    fold('M20 28v40M32 24v48M44 28v40') +
    `<circle cx="32" cy="48" r="9" fill="url(#a)" stroke="${INK}" stroke-width="1.600"/>` +
    shine('M27 43a7 7 0 0 1 6-3'),
  kite_shield: () =>
    p('M32 6c10 6 18 7 26 7c1 34-6 58-26 78C12 71 5 47 6 13c8 0 16-1 26-7z') +
    p('M32 14c8 4 13 5 19 6c0 28-5 46-19 61C18 66 13 48 13 20c6-1 11-2 19-6z', 'c') +
    p('M29 16h6v62l-3 4-3-4zM14 36h36v6H14z', 'b') +
    gem(32, 39, 5) +
    shine('M9 17c0 18 3 34 9 46'),
  goblin_shield: () =>
    [0, 45, 90, 135, 180, 225, 270, 315]
      .map(a => `<g transform="rotate(${a} 32 48)">${p('M28 23L32 16L36 23z')}</g>`)
      .join('') +
    `<circle cx="32" cy="48" r="26" fill="url(#c)" stroke="${INK}" stroke-width="1.600"/><circle cx="32" cy="48" r="26" fill="none" stroke="url(#a)" stroke-width="5.500"/><circle cx="32" cy="48" r="23" fill="none" stroke="${INK}" stroke-opacity=".6"/>` +
    fold('M18 32v32M27 26v44M37 26v44M46 32v32') +
    p('M12 38h40v4H12zM12 62h40v4H12z') +
    p('M10 50l5 8 4-5 4 7 5-5 4 7 4-7 5 5 4-7 4 5 5-8c-14 5-30 5-44 0z', '#a8231f') +
    `<circle cx="32" cy="48" r="8.500" fill="url(#a)" stroke="${INK}" stroke-width="1.600"/>` +
    shine('M27 44a7 7 0 0 1 6-3'),
  tower_shield: () =>
    p('M10 10c14-6 30-6 44 0v70c-14 10-30 10-44 0z') +
    p('M16 16c10-4 22-4 32 0v60c-10 6-22 6-32 0z', 'c') +
    p('M29 13h6v70h-6zM13 42h38v7H13z', 'b') +
    `<circle cx="32" cy="45" r="8" fill="url(#a)" stroke="${INK}" stroke-width="1.600"/>` +
    shine('M13 14v62'),
  helm: () =>
    p('M10 56C6 22 20 10 32 8c12 2 26 14 22 48l-6 26-10 6V58h-4v-6h-4v6h-4v30l-10-6z') +
    p('M30 4h4l2 46h-8z', 'b') +
    p('M12 48l16 2v8l-14-3zM52 48l-16 2v8l14-3z', INK) +
    shine('M15 42c0-14 5-22 11-27') +
    fold('M18 62v18M46 62v18'),
  hood: () =>
    p('M32 8c16 2 24 18 22 40l4 32c-14 10-38 10-52 0l4-32C8 26 16 10 32 8z') +
    p('M32 24c10 2 14 14 12 28c-2 10-7 16-12 18c-5-2-10-8-12-18c-2-14 2-26 12-28z', INK) +
    fold('M14 56c4 12 8 18 14 24M50 56c-4 12-8 18-14 24') +
    shine('M16 38c2-12 7-19 13-22') +
    p('M27 76h10v7H27z', 'b'),
  hat: () =>
    p('M20 66C22 40 26 24 44 6c-2 12 0 18 2 24s2 24-1 36z') +
    p('M2 72c8-10 52-12 60-2c-6 14-52 16-60 2z') +
    p('M19 60c8 4 18 4 27 0v8c-9 4-19 4-27 0z', 'b') +
    gem(32, 65, 3.5, '#4c8fe0') +
    fold('M30 34c3 8 3 16 2 24') +
    shine('M25 52c1-12 5-22 10-31'),
  shoulder: () =>
    p('M4 66C4 38 20 20 36 20c14 0 22 12 24 30l-12 10c-10-4-24 0-32 14z') +
    p('M10 70c4-22 18-36 34-38l8 6c-16 2-28 14-32 34z', 'b') +
    p('M14 74c6-18 20-28 38-28l2 12c-14-1-26 6-30 20z') +
    shine('M10 52c5-14 14-23 25-25') +
    gem(44, 39, 3.5),
  robe: () =>
    p('M22 8h20l14 10 6 32-10 3-4-14 6 50H10l6-50-4 14-10-3 6-32z') +
    p('M26 8h12l-3 20 5 61H24l5-61z', 'b') +
    p('M15 46h34v6H15z', 'c') +
    fold('M20 56l-3 30M44 56l3 30') +
    shine('M12 20L8 44'),
  shirt: () =>
    p('M20 14h24l14 8 5 28-11 3-3-12 2 40H13l2-40-3 12L1 50l5-28z') +
    p('M24 14c2 12 14 12 16 0l-3-1h-10z', INK) +
    fold('M32 24v16M29 28l6 3M29 34l6 3M20 54c4 8 3 16 1 24M44 54c-4 8-3 16-1 24') +
    shine('M12 26L8 44'),
  jerkin: () =>
    p('M20 10l8 6h8l8-6 12 10-4 22 4 40-20 8h-8L8 82l4-40-4-22z') +
    p('M28 16h8l3 74H25z', 'c') +
    fold('M26 28h12M26 38h12M26 48h12M14 40c4 3 8 4 11 4M50 40c-4 3-8 4-11 4') +
    p('M10 58h44v8H10z', 'b') +
    p('M27 56h10v12H27z', 'c') +
    shine('M14 24l3 14'),
  mailshirt: () =>
    p('M19 10h26l15 10 2 24-12 3-2-8 4 47H12l4-47-2 8-12-3 2-24z') +
    `<path d="M14 28h36M12 34h40M15 40h34M15 46h34M15 52h34M14 58h36M14 64h36M13 70h38M13 76h38" stroke="${INK}" stroke-opacity=".6" stroke-width="2.200" stroke-dasharray="2.600 2"/>` +
    p('M23 10c2 10 16 10 18 0z', INK) +
    p('M13 54h38v7H13z', 'b') +
    shine('M9 22L7 40'),
  cuirass: () =>
    p('M18 10l6 6c4 4 12 4 16 0l6-6 12 10-4 24-6 12 4 10-10 8H22l-10-8 4-10-6-12-4-24z') +
    fold('M32 20v34M12 40c8 8 14 8 20 4c6 4 12 4 20-4M18 58c8 4 20 4 28 0') +
    p('M15 58h34l1 7H14z', 'b') +
    p('M12 66l14 6-4 18-12-6zM52 66l-14 6 4 18 12-6z') +
    shine('M12 22l4 20M24 26c-3 5-4 9-3 14') +
    gem(32, 61, 3.5),
  gloves: () =>
    p('M18 92l-6-34-6-14 5-4 7 10-3-32 6-1 3 24 1-28 7 0 1 28 5-25 6 2-4 29 6-13 5 3-8 26 0 25z') +
    p('M14 66l32 0 1 9H16z', 'b') +
    p('M16 78h30l1 14H18z') +
    fold('M22 46l1 12M30 45v13M38 46l-1 12') +
    shine('M18 24l3 22'),
  pants: () =>
    p('M12 8h40l6 78-18 6-8-48-8 48-18-6z') +
    p('M11 8h42l1 10H10z', 'b') +
    p('M27 7h10v12H27z', 'c') +
    fold(
      'M32 20v24M16 26c3 5 6 7 11 7M48 26c-3 5-6 7-11 7M14 52c4 3 8 3 11 1M50 52c-4 3-8 3-11 1',
    ) +
    shine('M14 24L10 76'),
  boots: () =>
    p('M6 10h20l-2 46 8 18c1 8-2 12-6 12H4c-2-10 4-40 2-76z') +
    p('M36 10h20c0 30-1 40 0 50l6 16c1 8-2 10-6 10H36c-3-10 2-40 0-76z') +
    p('M5 10h22v9H5zM35 10h22v9H35z', 'b') +
    p('M4 82h26v7H4zM36 82h26v7H36z', INK) +
    fold('M7 38h17M7 46h17M37 38h19M37 46h19') +
    shine('M9 22v36M39 22v36'),
  belt: () =>
    p('M2 26c18-8 42-8 60 0v16c-18 8-42 8-60 0z') +
    fold('M6 29c16-6 36-6 52 0M6 39c16 6 36 6 52 0') +
    p('M20 20h24v24H20z', 'b') +
    p('M26 26h12v12H26z', INK) +
    p('M30 23h4v14h-4z', 'b') +
    shine('M6 27c5-2 9-3 13-3'),
  sash: () =>
    p('M2 22c18 8 42 8 60 0v14c-18 8-42 8-60 0z') +
    fold('M4 27c18 8 38 8 56 0M4 32c18 8 38 8 56 0') +
    p('M36 38l-4 22 8-3 6 5 2-26z') +
    p('M32 26h18v16H32z', 'b') +
    shine('M6 25c6 3 12 4 20 5'),
  necklace: () =>
    `<path d="M12 4C6 26 18 38 32 42C46 38 58 26 52 4" fill="none" stroke="${INK}" stroke-width="5"/><path d="M12 4C6 26 18 38 32 42C46 38 58 26 52 4" fill="none" stroke="url(#a)" stroke-width="3" stroke-dasharray="4 1.200"/>` +
    p('M32 34l12 10-4 14-8 5-8-5-4-14z') +
    gem(32, 48, 6.5),
  ring: () =>
    `<ellipse cx="32" cy="39" rx="21" ry="19" fill="none" stroke="${INK}" stroke-width="10.500"/><ellipse cx="32" cy="39" rx="21" ry="19" fill="none" stroke="url(#a)" stroke-width="7.500"/>` +
    shine('M14 36c2-7 7-12 12-13', 1.8) +
    p('M20 14l6-8h12l6 8-12 13z', 'b') +
    gem(32, 14, 6),
  // (Those of renewal: the leaf on them, c, is what tells them apart.)
  sprig: () =>
    `<ellipse cx="32" cy="41" rx="19" ry="18" fill="none" stroke="${INK}" stroke-width="10.500"/><ellipse cx="32" cy="41" rx="19" ry="18" fill="none" stroke="url(#a)" stroke-width="7.500"/>` +
    shine('M16 38c2-6 6-10 10-11', 1.8) +
    p('M32 28C14 27 9 16 10 5C25 5 33 13 32 28z', 'c') +
    p('M32 28C50 27 55 16 54 5C39 5 31 13 32 28z', 'c') +
    fold('M15 10c7 4 12 9 15 15M49 10c-7 4-12 9-15 15') +
    p('M32 21a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', 'b'),
  locket: () =>
    `<path d="M12 3C8 14 18 21 32 23C46 21 56 14 52 3" fill="none" stroke="${INK}" stroke-width="5"/><path d="M12 3C8 14 18 21 32 23C46 21 56 14 52 3" fill="none" stroke="url(#a)" stroke-width="3" stroke-dasharray="4 1.200"/>` +
    p('M32 20a20 21 0 1 1 0 42a20 21 0 1 1 0-42z') +
    p('M32 25a15 16 0 1 1 0 32a15 16 0 1 1 0-32z', '#12301f') +
    p('M32 27C45 34 45 47 32 56C19 47 19 34 32 27z', 'b') +
    fold('M32 31v24M32 41l6-4M32 41l-6-4M32 48l5-4M32 48l-5-4', 1.6) +
    shine('M20 38c1-5 4-8 8-10'),
  vine: () =>
    p('M2 26c18-8 42-8 60 0v16c-18 8-42 8-60 0z') +
    fold('M6 29c16-6 36-6 52 0M6 39c16 6 36 6 52 0') +
    p('M32 48C12 46 10 30 14 16C30 18 36 30 32 48z', 'c') +
    p('M32 48C52 46 54 30 50 16C34 18 28 30 32 48z', 'c') +
    fold('M18 22c6 6 10 13 13 22M46 22c-6 6-10 13-13 22') +
    p('M32 38a6 6 0 1 1 0 12a6 6 0 1 1 0-12z', 'b') +
    shine('M4 28c4-2 6-2 9-3'),
  brace: () =>
    p('M10 14c14-8 30-8 44 0l-5 38c-10 7-24 7-34 0z') +
    p(
      'M10 14c14-8 30-8 44 0l-1 8c-14-7-28-7-42 0zM14 44c11 7 25 7 36 0l-1 8c-10 7-24 7-34 0z',
      'b',
    ) +
    fold('M22 22l3 24M42 22l-3 24') +
    gem(32, 32, 6, '#2f9a72') +
    shine('M15 26l2 16'),
  potionS: () => vial(...RED),
  potion: () => bottle(...RED),
  potionL: () => jug(...RED),
  tonicS: () => vial(...BLUE, STAR),
  tonic: () => bottle(...BLUE, STAR),
  tonicL: () => jug(...BLUE, STAR),
  stoneskin: () => bottle('#b2a58c', '#4c4334', ''),
  firebomb: () =>
    `<circle cx="30" cy="40" r="20" fill="url(#a)" stroke="${INK}" stroke-width="1.600"/>` +
    p('M36 16l9 6-5 7-9-6z', 'b') +
    `<path d="M42 18c4-8 10-6 12-12" fill="none" stroke="#c9b48a" stroke-width="2.200"/>` +
    `<path d="M54 1l2 4 5 1-4 3 1 5-4-3-5 2 2-5-3-4h5z" fill="#ffb53a" stroke="${INK}"/>` +
    shine('M17 34c2-6 6-9 11-10', 2.2),
};
/** @type {[string, string]} */
const RED = ['#d2323a', '#6d1016'];
/** @type {[string, string]} */
const BLUE = ['#4a8cf0', '#142f78'];
// Told apart without colour too: a healing potion has a cross on it, a mana potion a star; and
// each size has a shape of its own (a slim vial, a round flask, a wide jug with two handles).
const CROSS = 'M-3-9h6v6h6v6h-6v6h-6v-6h-6v-6h6z',
  STAR = 'M0-11L3-3L11 0L3 3L0 11L-3 3L-11 0L-3-3z',
  mark = (/** @type {string} */ d, /** @type {number} */ y, /** @type {number} */ big) =>
    `<path d="${d}" transform="translate(32 ${y}) scale(${big})" fill="#fff" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
const vial = (/** @type {string} */ light, /** @type {string} */ deep, sign = CROSS) =>
  p('M21 20h22v29c0 8-4 12-11 12s-11-4-11-12z', '#cfe0e6', 'fill-opacity=".28"') +
  `<path d="M23 29h18v20c0 7-3 10-9 10s-9-3-9-10z" fill="${light}"/><path d="M23 48c5 4 13 4 18 0v1c0 7-3 10-9 10s-9-3-9-10z" fill="${deep}" fill-opacity=".7"/>` +
  p('M19 17h26v6H19z', 'b') +
  p('M25 8h14v9H25z', '#8a5b32') +
  mark(sign, 41, 0.8);
const jug = (/** @type {string} */ light, /** @type {string} */ deep, sign = CROSS) =>
  `<path d="M18 14C2 12 0 30 8 36M46 14C62 12 64 30 56 36" fill="none" stroke="${INK}" stroke-width="7"/><path d="M18 14C2 12 0 30 8 36M46 14C62 12 64 30 56 36" fill="none" stroke="url(#b)" stroke-width="4"/>` +
  p(
    'M18 10h28v8c10 4 14 12 14 22c0 14-8 22-28 22S4 54 4 40c0-10 4-18 14-22z',
    '#cfe0e6',
    'fill-opacity=".28"',
  ) +
  `<path d="M6 32c12-4 40 4 52 0c2 20-6 28-26 28S4 52 6 32z" fill="${light}"/><path d="M7 46c8 8 42 8 50 0c-3 10-11 14-25 14S10 56 7 46z" fill="${deep}" fill-opacity=".7"/>` +
  p('M15 9h34v7H15z', 'b') +
  p('M20 1h24v9H20z', '#8a5b32') +
  mark(sign, 42, 1.25) +
  shine('M10 32c1-6 4-9 9-11', 2.2);
const bottle = (/** @type {string} */ light, /** @type {string} */ deep, sign = CROSS) =>
  p(
    'M25 10h14v12c10 4 15 12 15 21c0 12-9 18-22 18s-22-6-22-18c0-9 5-17 15-21z',
    '#cfe0e6',
    'fill-opacity=".28"',
  ) +
  `<path d="M13 40c10-4 26 4 38 0c1 13-6 18-19 18s-20-5-19-18z" fill="${light}"/><path d="M14 48c4 8 32 8 36 0c-2 7-8 10-18 10s-16-3-18-10z" fill="${deep}" fill-opacity=".7"/>` +
  `<circle cx="26" cy="47" r="1.800" fill="#fff" fill-opacity=".5"/><circle cx="36" cy="44" r="1.300" fill="#fff" fill-opacity=".5"/>` +
  p('M23 9h18v5H23z', 'b') +
  p('M26 2h12v8H26z', '#8a5b32') +
  (sign && mark(sign, 44, 0.9)) +
  shine('M17 40c1-7 5-11 10-14', 2.2);
const SMALL = new Set([
  ...'belt vine sash necklace locket ring sprig brace'.split(' '),
  ...Object.keys(CONSUMABLE),
]);

// Which drawing and stuff each item type has: drawing, stuff, trim, third.
/** @type {Record<string, [string, string, string, string?]>} */
const LOOK = {
  spear: ['spear', 'steel', 'leather'],
  wand: ['wand', 'wood', 'gold'],
  staff: ['staff', 'wood', 'gold'],
  bone_staff: ['bone_staff', 'bone', 'leather', 'bone'],
  knuckles: ['knuckles', 'steel', 'leather'],
  wizard_hat: ['hat', 'robe', 'gold'],
  leather_cap: ['hood', 'leather', 'gold'],
  chain_coif: ['hood', 'mail', 'leather'],
  great_helm: ['helm', 'plate', 'gold'],
  robe: ['robe', 'robe', 'gold', 'leather'],
  leather_jerkin: ['jerkin', 'leather', 'wood', 'gold'],
  chain_shirt: ['mailshirt', 'mail', 'leather'],
  scale_mail: ['mailshirt', 'plate', 'gold'],
  plate_cuirass: ['cuirass', 'plate', 'leather'],
  cloth_shirt: ['shirt', 'cloth', 'leather'],
  sash: ['sash', 'robe', 'gold'],
  basic_belt: ['belt', 'leather', 'steel'],
  goblin_shield: ['goblin_shield', 'plate', 'leather', 'wood'],
  goblin_dagger: ['dagger', 'steel', 'blood', 'wood'],
  goblin_sword: ['sword', 'steel', 'leather', 'wood'],
  spiked_club: ['mace', 'plate', 'leather', 'wood'],
  goblin_bow: ['bow', 'bone', 'blood'],
  shaman_staff: ['bone_staff', 'bone', 'blood', 'wood'],
  troll_maul: ['warhammer', 'stone', 'plate', 'wood'],
  chief_cleaver: ['greataxe', 'plate', 'blood', 'wood'],
  ragged_hood: ['hood', 'cloth', 'blood'],
  blast_mask: ['helm', 'leather', 'gold'],
  chief_helm: ['helm', 'plate', 'blood', 'leather'],
  chief_pauldrons: ['shoulder', 'plate', 'blood', 'leather'],
  ragged_wrap: ['shoulder', 'cloth', 'bone', 'leather'],
  ragged_legs: ['pants', 'cloth', 'leather', 'blood'],
  ragged_boots: ['boots', 'cloth', 'leather', 'wood'],
  ragged_belt: ['belt', 'cloth', 'bone'],
  powder_guard: ['shoulder', 'leather', 'gold', 'steel'],
  powder_legs: ['pants', 'leather', 'gold', 'steel'],
  powder_boots: ['boots', 'leather', 'gold', 'steel'],
  powder_belt: ['belt', 'leather', 'gold'],
  chief_legs: ['pants', 'plate', 'blood', 'leather'],
  chief_boots: ['boots', 'plate', 'blood', 'leather'],
  chief_belt: ['belt', 'plate', 'blood'],
  tooth_necklace: ['necklace', 'bone', 'leather'],
  girdle_strength: ['belt', 'plate', 'gold'],
  band_strength: ['ring', 'steel', 'gold'],
  ring_protection: ['ring', 'silver', 'silver'],
  // Gear that brings health back: living wood and a leaf.
  ring_renewal: ['sprig', 'wood', 'gold', 'leaf'],
  pendant_renewal: ['locket', 'gold', 'leaf', 'leaf'],
  belt_renewal: ['vine', 'leather', 'gold', 'leaf'],
};
// By kind of gear, for the types not named above.
/** @type {Record<string, string>} */
const KIND = {
  weapon1h: 'sword',
  weapon2h: 'greatsword',
  shield: 'kite_shield',
  bow: 'bow',
  longbow: 'bow',
  crossbow: 'crossbow',
  hcrossbow: 'crossbow',
  lcrossbow: 'crossbow',
  head: 'helm',
  chest: 'cuirass',
  bracelet: 'brace',
};
const JEWEL = new Set(['necklace', 'ring', 'brace']);
/** @returns {[string, string, string, string?]} */
function lookOf(/** @type {any} */ it) {
  if (CONSUMABLE[it.k]) return [it.k, 'steel', 'gold'];
  const own = LOOK[it.b];
  if (own) return own;
  const kind = DRAW[it.b] ? it.b : KIND[it.k] || it.k,
    wt = BASES[it.b]?.wt,
    cloth = /^(cloth|basic|soft)/.test(it.b || '');
  if (JEWEL.has(kind)) return [kind, 'gold', 'silver'];
  if (kind === 'bow') return [kind, 'wood', 'leather'];
  if (kind === 'belt') return [kind, 'leather', 'gold'];
  if (wt === 'heavy') return [kind, 'plate', 'gold', 'leather'];
  if (wt === 'medium') return [kind, 'mail', 'leather', 'gold'];
  if (wt)
    return [
      kind,
      cloth && kind === 'pants' ? 'cloth' : 'leather',
      cloth ? 'leather' : 'gold',
      'steel',
    ];
  return [kind, 'steel', 'gold'];
}
// The stone in it, where types of one kind would look the same.
/** @type {Record<string, string>} */
const STONE = {
  talisman: '#2f9a72',
  amulet_health: '#d2528a',
  ward_charm: '#4c8fe0',
  signet_ring: '#d8a13a',
  ring_vitality: '#d2528a',
  ring_protection: '#4c8fe0',
  bracers_defense: '#4c8fe0',
  bracelet_fury: '#d2323a',
  charm_bracelet: '#8a5be0',
};
/** @type {Map<string, string>} */
const made = new Map();
function picture(/** @type {string} */ kind, /** @type {string[]} */ stuff, stone = '') {
  const key = [kind, stone, ...stuff].join(),
    had = made.get(key);
  if (had) return had;
  const plain = (DRAW[kind] || DRAW.brace)(),
    drawn = stone ? plain.replace(/#b3262e|#2f9a72/g, stone) : plain,
    src = svgSrc(stuff, drawn, SMALL.has(kind) ? 64 : 96);
  made.set(key, src);
  return src;
}
// A drawing `high` tall as a picture's address; its fills a, b and c are shaded as the stuffs.
/** A drawing as an address for an <img>. */
export function svgSrc(
  /** @type {string[]} */ stuff,
  /** @type {string} */ drawn,
  /** @type {number} */ high,
) {
  const shade = (/** @type {string} */ id, /** @type {string} */ of) => {
      const [light, mid, dark] = STUFF[of];
      return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".45" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`;
    },
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 -2 68 ${high + 4}">${stuff.map((of, i) => shade('abc'[i], of)).join('')}${drawn}</svg>`,
    src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  return src;
}
/** A picture in the drawings' frame, by its address. */
export const artImg = (/** @type {string} */ src, cls = 'iart') =>
  `<img class="${cls}" src="${src}" alt="" draggable="false">`;
/** An item's picture, as HTML. */
export function itemPic(/** @type {any} */ it) {
  const [kind, a, b, c = 'wood'] = lookOf(it);
  return artImg(picture(kind, [a, b, c], STONE[it.b]));
}
/** What goes in an empty slot, as a dark engraving. */
export function slotPic(/** @type {string} */ slot) {
  /** @type {Record<string, string>} */
  const of = { head: 'helm', chest: 'cuirass', main: 'sword', off: 'kite_shield' },
    kind = of[slot] || slot.replace(/\d$/, ''),
    e = 'engraved';
  return artImg(picture(kind, [e, e, e]), 'iart none');
}
