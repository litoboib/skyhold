// Old Furrow Fields and Briarhook Wood. Keep 'test' for later areas and earlier saves.
// North first. One character = 100 steps. See docs/proposals/GOBLIN_ROAD.md.
export const ROAD_LAYOUTS = {
  furrow2: {
    daylight: true,
    // Decorative town packs only. Rectangles below never alter navigation.
    models: { sack: 'sack', baskets: 'baskets' },
    clearings: [
      ['H22', 'L26'],
      ['I13', 'M17'],
      ['F4', 'J8'],
      ['O17', 'S21'],
    ],
    // Kind, centre, width and depth in steps. Repeat over selected plots.
    decor: [
      ['sack', 'H28', 39, 33],
      ['baskets', 'K29', 52, 45],
      ['sack', 'K28', 37, 32],
      ['fence', 'L29', 32, 168],
      ['bushes', 'L30', 60, 60],
      ['bushes', 'G30', 73, 73],
      ['cart', 'N29', 130, 76],
      ['sack', 'M28', 42, 38],
      ['baskets', 'F30', 50, 42],
      ['fence', 'E26', 182, 32],
      ['bushes', 'G25', 60, 60],
      ['rocks', 'G23', 67, 60],
      ['baskets', 'M24', 48, 38],
      ['sack', 'N24', 42, 39],
      ['bushes', 'O24', 73, 73],
      ['fence', 'F21', 175, 30],
      ['baskets', 'G21', 44, 39],
      ['fence', 'J19', 35, 136],
      ['trees', 'H20', 92, 92],
      ['bushes', 'I21', 68, 68],
      ['rocks', 'M17', 62, 55],
      ['bushes', 'N16', 66, 66],
      ['bushes', 'G15', 72, 72],
      ['fence', 'G13', 28, 152],
      ['sack', 'E13', 41, 38],
      ['baskets', 'F13', 50, 40],
      ['bushes', 'J11', 76, 76],
      ['rocks', 'K10', 85, 70],
      ['trees', 'J9', 90, 90],
      ['bushes', 'E8', 82, 82],
      ['bushes', 'K4', 72, 72],
      ['rocks', 'G2', 65, 60],
    ],
    // Kind, northwest and southeast limits, density. The loader reserves the roads first.
    clusters: [
      ['trees', 'A11', 'D25', 0.38],
      ['bushes', 'B11', 'G26', 0.36],
      ['trees', 'Q24', 'T30', 0.45],
      ['bushes', 'P24', 'T30', 0.4],
      ['bushes', 'A27', 'B30', 0.6],
      ['rocks', 'N8', 'T14', 0.39],
      ['trees', 'R7', 'T14', 0.45],
      ['trees', 'A7', 'D10', 0.6],
      ['bushes', 'K1', 'T7', 0.42],
      ['trees', 'D1', 'H3', 0.52],
      ['bushes', 'H10', 'M12', 0.34],
    ],
    entrance: 'I30',
    circle: 'I29',
    exit: 'J1',
    roads: ['I30 I27 J24 L21 L20 L18 K15 H12 G9 H6 J3 J1', 'L20 O21 Q20 R19'],
    width: 200,
    blocks: [
      ['fence', 'G27', 'G29'],
      ['ruined', 'E28', 'F29'],
      ['fence', 'C28', 'C30'],
      ['fence', 'D27', 'E27'],
      ['fence', 'M27', 'O27'],
      ['fence', 'P28', 'P29'],
      ['cart', 'M23', 'N23'],
      ['bushes', 'D23', 'F23'],
      ['bushes', 'C24', 'G24'],
      ['bushes', 'D25', 'F25'],
      ['bushes', 'E26', 'E26'],
      ['bushes', 'C19', 'D21'],
      ['trees', 'B16', 'C18'],
      ['rocks', 'O11', 'P12'],
      ['rocks', 'N13', 'N14'],
      ['bushes', 'P13', 'Q14'],
      ['ruined', 'Q15', 'S16'],
      ['fence', 'T18', 'T20'],
      ['ruined', 'Q22', 'S23'],
      ['crates', 'P23', 'P23'],
      ['cart', 'E12', 'F12'],
      ['trees', 'B1', 'D3'],
      ['trees', 'B4', 'C6'],
      ['trees', 'D7', 'E8'],
      ['trees', 'K6', 'L7'],
      ['trees', 'N2', 'Q3'],
      ['trees', 'M4', 'O5'],
      ['trees', 'P5', 'S6'],
      ['trees', 'K8', 'M9'],
      ['bushes', 'D10', 'E10'],
    ],
    groups: [
      [
        ['goblin', 'J24', 'K23'],
        ['goblin', 'I23'],
      ],
      [
        ['goblin', 'K15'],
        ['goblin_archer', 'J14'],
        ['goblin', 'L14'],
      ],
      [
        ['goblin', 'H6'],
        ['goblin', 'G6'],
        ['goblin_archer', 'I6'],
        ['goblin', 'H7'],
        ['goblin_shaman', 'H5'],
      ],
      [
        ['kobold', 'R19'],
        ['goblin', 'S19'],
        ['goblin_archer', 'R18'],
      ],
    ],
    finds: [
      ['purse', 'J28', -1],
      ['supply', 'F4', 2],
      ['farm', 'S21', 3],
    ],
    // The bank path (docs/proposals/FIRST_ZONE.md, step 1): a loop that leaves the road after the farm track and
    // joins it again before the bridge. What stands on it comes after the road's own (bands 4 and up), so the
    // road is as it was.
    side: {
      name: 'bank',
      road: 'L18 I19 F18 D15 C13 F13 H12',
      width: 200,
      groups: [
        // (a) The scarecrow that moves, with two lying in the crop.
        [
          ['goblin', 'H19', { role: 'scarecrow' }],
          ['goblin', 'H20', 'sleep'],
          ['goblin_archer', 'G20', 'sleep'],
        ],
        // Sackfingers, at the hayricks. Hurt, he runs to band 6.
        [['kobold', 'E17', { named: 'sackfingers' }]],
        // (b) The tipped harvest cart, and those who empty it.
        [
          ['goblin', 'E13'],
          ['goblin_archer', 'E14'],
        ],
        // (c) The lookout on the bank. His horn readies band 2, at the bridge.
        [['goblin_archer', 'B13', { role: 'lookout' }]],
      ],
      names: ['crop', 'hayricks', 'cart', 'lookout'],
      finds: [['harvestCart', 'D12', 6]],
      flee: { named: 'sackfingers', to: 6 },
      horn: { readies: 2 },
    },
  },
  briarhook: {
    entrance: 'J30',
    circle: 'J29',
    exit: 'J1',
    roads: ['J30 J26 J23 J20 I18 G16 F14 E12 G10 I8 J7 J4 J1', 'J20 M19 N17 O14 P12 N10 M8 J7'],
    width: 200,
    fork: true,
    finalCircle: true,
    blocks: [
      ['thicket', 'A1', 'H1'],
      ['thicket', 'L1', 'T1'],
      ['thicket', 'A2', 'G7'],
      ['thicket', 'M2', 'T6'],
      ['thicket', 'O7', 'T8'],
      ['thicket', 'A8', 'F8'],
      ['thicket', 'A9', 'E9'],
      ['thicket', 'P9', 'T9'],
      ['thicket', 'A10', 'D10'],
      ['thicket', 'K10', 'L10'],
      ['thicket', 'Q10', 'T10'],
      ['thicket', 'A11', 'C17'],
      ['thicket', 'I11', 'I11'],
      ['thicket', 'K11', 'L11'],
      ['thicket', 'R11', 'T11'],
      ['thicket', 'S12', 'T12'],
      ['thicket', 'T13', 'T15'],
      ['thicket', 'K16', 'L16'],
      ['thicket', 'S16', 'T16'],
      ['thicket', 'K17', 'L17'],
      ['thicket', 'P17', 'T18'],
      ['thicket', 'A18', 'F18'],
      ['thicket', 'A19', 'G19'],
      ['thicket', 'O19', 'T20'],
      ['thicket', 'A20', 'H20'],
      ['thicket', 'A21', 'G25'],
      ['thicket', 'M21', 'T25'],
      ['thicket', 'A26', 'H30'],
      ['thicket', 'L26', 'T30'],
      ['cart', 'D17', 'E17'],
      ['rocks', 'I12', 'I15'],
      ['rocks', 'L12', 'L15'],
      ['ruined', 'R13', 'S14'],
      ['tent', 'R15', 'S15'],
      ['campfire', 'R16', 'R16'],
      ['crates', 'R12', 'R12'],
    ],
    groups: [
      [
        ['goblin', 'J23'],
        ['goblin', 'H23'],
        ['goblin_archer', 'L23'],
        ['goblin', 'K22'],
      ],
      [
        ['goblin', 'F14'],
        ['goblin_archer', 'G13'],
        ['goblin', 'E14'],
        ['goblin_shaman', 'F13'],
      ],
      [
        ['goblin', 'O14'],
        ['goblin', 'P14', 'sleep'],
        ['kobold', 'N13', 'sleep'],
        ['goblin_archer', 'O13', 'sleep'],
      ],
      [
        ['hobgoblin', 'J4'],
        ['goblin', 'H4'],
        ['goblin', 'L4'],
        ['goblin_archer', 'K3'],
        ['goblin', 'I3'],
        ['goblin_shaman', 'J3'],
      ],
    ],
    finds: [
      ['travelSupplies', 'K27', -1],
      ['stolenPouch', 'D12', 1],
      ['denGoods', 'Q16', 2],
      ['watchSupply', 'H2', 3],
    ],
    // The Briar Walk (FIRST_ZONE.md, step 1): a third way, between the west trail and the den track, past the
    // hollow oak. It comes out where the other two do. (Squares J10, J11, J16 and J12 to K15 were thicket and rock.)
    side: {
      name: 'briar',
      road: 'J20 J17 J14 J11 J9 J7',
      width: 100,
      groups: [
        // Mother Bramble, in the hollow oak, with two guards.
        [
          ['goblin_shaman', 'K15', { named: 'bramble' }],
          ['goblin', 'J15'],
          ['goblin', 'K14'],
        ],
        // (f) The thorn arch: these drop from the trees once its snare has somebody.
        [
          ['goblin', 'J9', { role: 'drop' }],
          ['goblin', 'J11', { role: 'drop' }],
          ['goblin_archer', 'J8', { role: 'drop' }],
        ],
      ],
      names: ['oak', 'arch'],
      finds: [],
      arch: { at: 'J10', drops: 5 },
      // (e) The warning line stands across both of today's trails, a little past the fork: whoever crosses it
      // finds band 3, at the way out, as it is today. Who comes by the Briar Walk finds them off their guard.
      line: {
        zones: [
          ['G16', 'H17'],
          ['M18', 'N19'],
        ],
        readies: 3,
      },
    },
  },
  test: {
    rows: [
      '..........+.........',
      '..........X.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '........##+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........O.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '.........$+.........',
      '..........+.........',
      '..........a.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........+.........',
      '..........E.........',
      '..........+.........',
    ],
    packs: { a: ['goblin', 'goblin_archer'] },
  },
};
// The named monsters of the side paths: today's kinds, larger. What each is times its kind is set so that it is
// about what a hobgoblin is in its area (1.4 of a goblin's health, 1.15 of its blow) and no more: Sackfingers has
// the kobold's snare and its speed, so less of a blow; Mother Bramble shoots from afar and chants, so the same.
// Their names are in js/text.js ('field.road.named.' + the key) and nowhere else.
// (All of it proposed: the owner may change any.)
export const ROAD_NAMED = {
  sackfingers: { hp: 1.4 / 0.6, atk: 1 / 0.7, size: 1.3 },
  bramble: { hp: 1.4 / 0.75, atk: 1, size: 1.25, chant: 2 }, // chant: how many times as long her chant's fury lasts
};
// The small events of the side paths. Distances in steps, times in seconds.
export const ROAD_SIDE = {
  // The goblin that stands as a scarecrow springs at whoever comes within `near`. Nobody having struck it or been
  // told to attack it, its first blow is `blow` times a plain one.
  scarecrow: { near: 46, blow: 2 },
  // Hurt to under `below` of his health, Sackfingers runs to his friends, `haste` times as fast; within `reach` of
  // one of them they are all up.
  flee: { below: 0.4, haste: 1.1, reach: 50 },
  // The lookout sees `sight` times as far as a goblin does. His horn takes `time`.
  horn: { sight: 1.6, time: 4 },
  // A band on its guard (the horn was blown) notices the party from `ready` times the usual distance. One off its
  // guard (nobody crossed the warning line) stands dazed for `unready` seconds when it notices them.
  ready: 1.5,
  unready: 2.5,
  // The thorn arch holds whoever steps within `r` of it for `hold`.
  arch: { r: 26, hold: 2 },
};
// Gate bearings match SB.streets. Consecutive entries connect. The last circle
// stands at the exit from the final stretch, immediately before level one.
export const ROADS = {
  goblins: {
    gate: 180,
    food: 0,
    repeatTown: true,
    // How much more health and attack each area's goblins have than the goblin town's, whose packs are three times
    // as large (the owner, 30 December 2026: "Both tougher"; before it nobody fell in 800 measured trips). Measured
    // with new parties: `npm run road`.
    foes: [
      { hp: 1.4, atk: 1.8 },
      { hp: 1.35, atk: 1.7 },
    ],
    gearFactor: 0.75,
    crystalFactor: 0.5,
    points: ['fields', 'woods', 'town'],
    areas: ['furrow2', 'briarhook'],
  },
};
