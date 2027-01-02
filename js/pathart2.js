// Pictures of the skills of an Archer's paths (js/pathtables2.js), for the battle buttons and the
// Skills page: small SVGs as in js/skillart.js. Stand-ins until painted ones come.
import { fold, p, shine } from './itemart.js';
import { ARROW, at, band } from './skillart.js';

const GROUND = 'M32 44a28 9 0 1 1 0 18a28 9 0 1 1 0-18z',
  RING = 'M32 47a19 6 0 1 1 0 12a19 6 0 1 1 0-12z',
  // (Their middle, and the nail's tip, at 0 0. Drawn when asked for: js/skillart.js loads after this.)
  WHEEL = () =>
    band('M0-24a24 24 0 1 1 0 48a24 24 0 1 1 0-48z', 6, 'c') +
    band('M0-22V22M-19-11L19 11M-19 11L19-11', 3.5, 'c') +
    p('M0-7a7 7 0 1 1 0 14a7 7 0 1 1 0-14z'),
  NAIL = p('M-9-44h18v8H-9z') + p('M-4-36h8v26l-4 10-4-10z') + shine('M-1-34v20', 2);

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

  // ---------- Gatekite ----------
  // Escort Shot: an arrow over a wheel.
  'p:gatekite_escort_shot': [
    ['steel', 'cloth', 'wood'],
    () => at(32, 40, 0, 0.9)(WHEEL()) + at(60, 12, -115, 1.35)(ARROW),
  ],
  // Close String: a short curved bow.
  'p:gatekite_close_string': [
    ['steel', 'cloth', 'wood'],
    () =>
      band('M22 6C50 10 50 54 22 58', 7, 'c') +
      fold('M22 6L14 32L22 58', 2.6) +
      at(60, 32, -90, 1.15)(ARROW),
  ],
  // Towline: a taut loop of rope.
  'p:gatekite_towline': [
    ['bone', 'leather', 'steel'],
    () =>
      band('M26 38a15 15 0 1 1 1 1L4 60', 7) +
      fold('M8 53l5 5M15 46l5 5M24 20l6 3M34 8l2 7M50 12l-4 6M53 27l-7-1', 2) +
      p('M22 33l11 9-6 7-11-9z', 'b'),
  ],
  // Wheel Pin: a wheel nailed fast.
  'p:gatekite_wheel_pin': [
    ['steel', 'wood', 'wood'],
    () => at(28, 36, 0, 1.05)(WHEEL()) + at(28, 38, 35, 1.05)(NAIL),
  ],
  // Cut the Cry: a horn, its strap cut through.
  'p:gatekite_cut_the_cry': [
    ['gold', 'steel', 'leather'],
    () =>
      band('M12 14C22 4 32 6 36 14M46 22C54 28 56 36 50 42', 4, 'c') +
      p('M6 20C10 46 30 56 56 44l4 12C32 68 2 54 0 24z') +
      p('M4 18l-6 8 9 1z', 'c') +
      shine('M12 38C22 50 36 54 52 50', 2.4) +
      at(28, 30, 42, 0.95)(ARROW),
  ],
  // Gravel Wake: stones thrown up from the road.
  'p:gatekite_gravel_wake': [
    ['stone', 'wood', 'stone'],
    () =>
      p(GROUND, 'b') +
      p('M8 44l4-9 10-2 6 8-5 8-11 1zM34 46l3-11 12-3 8 9-5 9-13 2z') +
      p('M20 26l5-8 9 1 2 8-7 6-7-1zM46 22l3-7 8 0 2 7-5 5-6-1zM6 22l4-6 6 2 0 6-5 3z', 'c') +
      p('M33 10l3-5 5 1 1 5-4 3z', 'c'),
  ],
  // Running Knot: a slipknot, still loose.
  'p:gatekite_running_knot': [
    ['bone', 'bone', 'leather'],
    () =>
      band('M32 32C8 30 10 6 32 6S56 30 32 32C22 34 22 46 32 46S44 36 32 32V62', 6.5) +
      fold('M13 15l6 3M22 6l3 6M42 7l-3 6M51 16l-6 2M29 54l6 3', 2),
  ],
  // Gate Bolt: an iron bolt shot across a door.
  'p:gatekite_gate_bolt': [
    ['steel', 'wood', 'stone'],
    () =>
      p('M4 6h26v52H4zM34 6h26v52H34z', 'b') +
      fold('M13 8v48M21 8v48M43 8v48M51 8v48', 1.6) +
      p('M2 27h50l8 5-8 5H2z') +
      shine('M6 30h44', 2.4) +
      p('M12 22h7v20h-7zM42 22h7v20h-7z', 'c') +
      p('M24 37h6v10h-6z'),
  ],
  // Bar the Road: a portcullis come down.
  'p:gatekite_bar_the_road': [
    ['steel', 'stone', 'gold'],
    () =>
      p('M2 62V24C2-2 62-2 62 24v38H52V26C52 10 12 10 12 26v36z', 'b') +
      fold('M3 30h8M3 42h8M3 52h8M53 30h8M53 42h8M53 52h8M32 5v8M14 11l5 6M50 11l-5 6', 1.8) +
      p(
        'M16 20h5v36l-2.5 6-2.5-6zM25 15h5v41l-2.5 6-2.5-6zM34 15h5v41l-2.5 6-2.5-6zM43 20h5v36l-2.5 6-2.5-6z',
      ) +
      p('M12 27h40v5H12zM12 42h40v5H12z'),
  ],

  // ---------- Stillstring ----------
  // Quiet Draw: a bow drawn to the full.
  'p:stillstring_quiet_draw': [
    ['steel', 'cloth', 'wood'],
    () =>
      band('M40 4C58 18 58 46 40 60', 6.5, 'c') +
      fold('M40 4L10 32L40 60', 2.6) +
      at(62, 32, -90, 1.35)(ARROW),
  ],
  // Walking Nock: a boot, and an arrow beside it.
  'p:stillstring_walking_nock': [
    ['leather', 'steel', 'wood'],
    () =>
      p('M6 12h19v26c4 6 15 6 16 15v6H6z') +
      p('M4 8h23v9H4z', 'c') +
      fold('M6 52h34', 2) +
      shine('M10 20v26', 2.4) +
      at(52, 58, 0, 1.2)(ARROW),
  ],
  // Red Fletching: one crimson feather.
  'p:stillstring_red_fletching': [
    ['blood', 'bone', 'wood'],
    () =>
      band('M10 60L54 8', 3.5, 'b') +
      p('M56 4C38 4 20 20 16 46l6-4-1 8C44 46 60 26 56 4z') +
      fold('M20 47L52 9M28 37l-4-9M28 37l11 0M36 28l-4-10M36 28l12-1', 1.8) +
      shine('M48 8C34 12 24 24 20 38', 2.2),
  ],
  // Rivet Shot: a rivet in a plate, split by an arrow.
  'p:stillstring_rivet_shot': [
    ['steel', 'stone', 'wood'],
    () =>
      p('M6 14L30 8l28 8-4 42-22 4-24-6z', 'b') +
      p('M32 22a15 14 0 1 1 0 28a15 14 0 1 1 0-28z') +
      fold('M32 24l-4 8 6 6-5 11M12 20h3M50 21h3M13 50h3M48 52h3', 2.4) +
      at(33, 37, 28, 1.05)(ARROW),
  ],
  // Hock Cord: a cord knotted round a leg.
  'p:stillstring_hock_cord': [
    ['bone', 'leather', 'leather'],
    () =>
      p('M20 2h22l-3 30 4 14c6 3 12 5 12 14H18l3-28z', 'b') +
      band('M14 30C24 38 38 38 48 30M14 38C24 46 38 46 48 38', 5) +
      band('M48 34C58 28 62 40 52 42M48 34C56 40 56 50 60 54', 4.5) +
      fold('M22 33l3 4M32 35l1 4M40 33l-2 4', 1.8),
  ],
  // Narrow Gap: an arrow through a slit in a wall.
  'p:stillstring_narrow_gap': [
    ['steel', 'stone', 'wood'],
    () =>
      p('M2 4h24v56H2zM38 4h24v56H38z', 'b') +
      fold(
        'M2 18h24M2 32h24M2 46h24M38 18h24M38 32h24M38 46h24M14 4v14M14 32v14M50 18v14M50 46v14',
      ) +
      at(32, 62, 0, 1.4)(ARROW),
  ],
  // Last Notch: a broad arrowhead with a notch cut in it.
  'p:stillstring_last_notch': [
    ['steel', 'blood', 'wood'],
    () =>
      p('M28 36h8v26h-8z', 'c') +
      p('M32 2L54 42L36 38h-8L10 42z') +
      p('M32 17l6 11h-12z', 'b') +
      shine('M29 10L15 37', 2.6) +
      fold('M28 46h8M28 53h8', 2),
  ],
  // Range Stake: a striped post.
  'p:stillstring_range_stake': [
    ['bone', 'blood', 'wood'],
    () =>
      p(GROUND, 'c') +
      p('M25 8l7-6 7 6v44l-7 6-7-6z') +
      p('M25 14h14v8H25zM25 30h14v8H25zM25 46h14v6l-7 6-7-6z', 'b') +
      shine('M28 10v42', 2.2),
  ],
  // Through the Eye: a brass ring to sight through, and the arrow.
  'p:stillstring_through_the_eye': [
    ['gold', 'steel', 'wood'],
    () =>
      p(
        'M32 4a28 28 0 1 1 0 56a28 28 0 1 1 0-56zM32 15a17 17 0 1 0 0 34a17 17 0 1 0 0-34z',
        'a',
        'fill-rule="evenodd"',
      ) +
      p('M30 1h4v12h-4zM30 51h4v12h-4zM1 30h12v4H1zM51 30h12v4H51z', 'b') +
      shine('M13 20A23 23 0 0 1 28 9', 2.6) +
      at(33, 33, 42, 0.95)(ARROW),
  ],
};
