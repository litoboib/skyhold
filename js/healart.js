// Pictures of the healing spells for the skill circles and the Skills page, drawn as small SVGs in the style of the
// gear's (js/itemart.js): one for each spell in HEAL_SKILLS (js/skills.js), told apart by shape as
// much as by colour. Stand-ins until painted icons come: healPic() is the one place to swap them.
import { fold, gem, p, shine, svgPic } from './itemart.js';

const ray = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ turn) =>
  `<g transform="rotate(${turn} ${x} ${y})">${p(`M${x - 5} ${y - 19}L${x} ${y - 30}l5 11z`, 'b')}</g>`;
const HEART = 'M32 56C12 42 6 32 8 22C10 10 26 8 32 20C38 8 54 10 56 22C58 32 52 42 32 56z';

// Each spell in a box 64 by 64, with the two or three stuffs it is made of (STUFF in itemart.js).
/** @type {Record<string, [string[], () => string]>} */
const DRAW = {
  // Mending Light: a heart with a cross of light on it.
  mend: [
    ['leaf', 'light'],
    () =>
      p(HEART) + shine('M14 26c0-6 4-9 8-9', 2.4) + p('M28 20h8v8h8v8h-8v8h-8v-8h-8v-8h8z', 'b'),
  ],
  // Quick Balm: a little pot of salve, its cloth lid tied down.
  balm: [
    ['water', 'cloth', 'leaf'],
    () =>
      p('M14 28h36c6 8 6 22-4 30H18C8 50 8 36 14 28z') +
      shine('M15 36c-2 6-1 11 2 15', 2.4) +
      p('M12 14c10-8 30-8 40 0l2 10-4 6H14l-4-6z', 'b') +
      fold('M12 24h40M22 12l-2 12M32 10v14M42 12l2 12', 1.8) +
      p('M32 54c-9-4-9-12 0-18c9 6 9 14 0 18z', 'c'),
  ],
  // Verdant Renewal: a young shoot with two leaves.
  renew: [
    ['leaf', 'leaf', 'wood'],
    () =>
      p('M29 58c1-12 0-18-1-26h7c-1 9-1 15 1 26z', 'c') +
      p('M31 36C12 38 4 26 4 10c18 0 28 8 27 26z') +
      p('M33 30C32 14 42 6 60 6c0 16-8 26-27 24z', 'b') +
      fold('M10 16c8 4 14 10 19 18M54 11c-8 4-14 9-19 17', 1.8) +
      shine('M9 14c8 0 14 3 18 9M56 10c-7 0-12 2-16 6', 2),
  ],
  // Spring Bloom: an open flower.
  bloom: [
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
  grace: [
    ['light', 'gold'],
    () =>
      [0, 45, 90, 135, 180, 225, 270, 315].map(turn => ray(32, 32, turn)).join('') +
      p('M32 17a15 15 0 1 1 0 30a15 15 0 1 1 0-30z') +
      shine('M22 30c1-5 4-8 9-8', 2.6),
  ],
  // Dawnbreak Radiance: the sun coming up over the hills.
  radiance: [
    ['dawn', 'light', 'robe'],
    () =>
      [-68, -34, 0, 34, 68].map(turn => ray(32, 44, turn)).join('') +
      p('M14 44a18 18 0 0 1 36 0z') +
      shine('M20 38c2-5 6-8 11-8', 2.6) +
      p('M2 58V46c10-6 18-4 30 0s20 4 30-2v14z', 'c'),
  ],
  // Choir of Dawn: two notes sung together.
  chorus: [
    ['gold', 'light'],
    () =>
      p('M22 12l32-7v36h-6V18l-20 5v26h-6z') +
      shine('M26 14l24-5', 2.2) +
      p('M18 42a10 8 0 1 1 0 16a10 8 0 1 1 0-16z', 'b') +
      p('M44 34a10 8 0 1 1 0 16a10 8 0 1 1 0-16z', 'b'),
  ],
  // Gentle Tide: a wave curling over.
  tide: [
    ['water', 'silver'],
    () =>
      p('M2 58C4 26 18 8 38 8c14 0 22 9 20 20c-2 8-12 10-16 3c5 0 6-6 0-8c-10-2-14 16 20 21v14z') +
      shine('M10 44c4-16 13-28 27-29', 2.6) +
      fold('M20 52c2-8 5-14 9-18M34 54c-1-4-1-8 0-11', 1.8) +
      gem(50, 12, 3, '#bff0ff'),
  ],
};
/** A healing spell's picture, as HTML. */
export function healPic(/** @type {string} */ id) {
  const [stuff, draw] = DRAW[id] || DRAW.mend;
  return svgPic(stuff, draw(), 64);
}
