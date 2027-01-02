// Pictures of the skills of an Archer's paths (js/pathtables2.js), for the battle buttons and the
// Skills page: small SVGs as in js/pathart.js. Stand-ins until painted ones come.
import { fold, p, shine } from './itemart.js';
import { ARROW, at, band } from './skillart.js';

const GROUND = 'M32 44a28 9 0 1 1 0 18a28 9 0 1 1 0-18z',
  RING = 'M32 47a19 6 0 1 1 0 12a19 6 0 1 1 0-12z';

/** @type {Record<string, [string[], () => string]>} */
export const PATH_DRAW2 = {
  // Side Nock: two arrows, one turning aside.
  'p:rainwright_side_nock': [
    ['steel', 'cloth', 'wood'],
    () => at(24, 60, 8, 1.25)(ARROW) + at(54, 50, -38, 0.95)(ARROW),
  ],
  // Drum Nock: a taut drumskin, struck.
  'p:rainwright_drum_nock': [
    ['steel', 'cloth', 'leather'],
    () =>
      p('M8 38v14c0 14 48 14 48 0V38z', 'c') +
      p('M32 28a24 10 0 1 1 0 20a24 10 0 1 1 0-20z', 'b') +
      fold('M12 48l8 12M26 52l6 10M38 62l6-10M52 48l-8 12', 2) +
      at(32, 40, 0, 0.95)(ARROW),
  ],
  // Orchard Rain: a falling pear, pierced by an arrow.
  'p:rainwright_orchard_rain': [
    ['steel', 'leaf', 'wood'],
    () =>
      p('M32 16c8 0 8 9 11 15c6 10 4 27-11 27S15 41 21 31c3-6 3-15 11-15z', 'b') +
      shine('M24 36c-3 6-2 11 1 15', 2.6) +
      at(50, 58, -42, 1.3)(ARROW),
  ],
  // Mud Scatter: a splash of mud.
  'p:rainwright_mud_scatter': [
    ['wood', 'leather', 'steel'],
    () =>
      p(GROUND, 'b') +
      p(
        'M12 52C14 40 8 32 6 24c8 4 12 10 16 16C22 28 26 16 32 6c5 12 8 22 9 34c5-7 9-12 17-15c-3 9-8 16-7 27z',
      ) +
      shine('M31 20c-2 8-3 14-3 20', 2.4),
  ],
  // Low Ceiling: a roof tile, broken by an arrow.
  'p:rainwright_low_ceiling': [
    ['steel', 'blood', 'wood'],
    () =>
      p('M4 12h25l-6 13 7 9-6 16H4z', 'b') +
      p('M36 12h24v38H32l6-15-7-10z', 'b') +
      fold('M4 30h20M36 30h24', 1.8) +
      at(31, 62, 0, 1.25)(ARROW),
  ],
  // Threshing Fan: a fan of arrows.
  'p:rainwright_threshing_fan': [
    ['steel', 'gold', 'wood'],
    () =>
      [-52, -26, 0, 26, 52]
        .map(a => at(32, 58, a + 180, 1)(`<g transform="translate(0 50)">${ARROW}</g>`))
        .join(''),
  ],
  // Roof Nails: a square iron nail, driven in.
  'p:rainwright_roof_nails': [
    ['steel', 'stone', 'wood'],
    () =>
      p(GROUND, 'c') +
      p(RING, 'b') +
      p('M18 4h28v10H18z') +
      p('M26 14h12v24l-6 16-6-16z') +
      shine('M30 17v20', 2.4),
  ],
  // Late Harvest: a bent ear of wheat.
  'p:rainwright_late_harvest': [
    ['gold', 'gold', 'wood'],
    () =>
      band('M14 60C14 36 22 20 44 18', 4, 'c') +
      [
        [24, 30, -50],
        [32, 22, -30],
        [42, 18, 0],
        [30, 40, 110],
        [39, 33, 120],
        [49, 29, 130],
        [54, 20, 70],
      ]
        .map(([x, y, a]) => at(x, y, a)(p('M0 7C-7 2-6-7 0-14C6-7 7 2 0 7z')))
        .join(''),
  ],
  // Black Orchard: a black tree, arrows for its crown.
  'p:rainwright_black_orchard': [
    ['shadow', 'steel', 'wood'],
    () =>
      [-60, -30, 0, 30, 60]
        .map(a =>
          at(
            32,
            34,
            a,
            0.72,
          )(`<g transform="translate(0 -6) rotate(180) translate(0 42)">${ARROW}</g>`),
        )
        .join('') +
      p('M27 62c2-10 1-16-9-24l4-3c5 4 8 6 9 8V28h4v15c2-3 5-5 9-8l4 3c-10 8-11 14-9 24z'),
  ],
};
