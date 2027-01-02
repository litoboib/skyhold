// Old Furrow Fields and Briarhook Wood, and Greywatch Rise and Emberwick Heath on trial (ROAD_TRIALS). Keep 'test' for later areas and
// earlier saves.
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
    // The bank path (docs/proposals/FIRST_ZONE.md, step 1; its squares: FIRST_ZONE_STEP1.md): a footpath that
    // leaves the road where the first scouts stand, runs past the hayricks and along the river side of the
    // fields, and comes back before the last band. What stands on it comes after the road's own (bands 4 and
    // up), so the road is as it was.
    side: {
      name: 'bank',
      road: 'J24 G22 E20 E17 D14 C11 C9 E9 G9',
      width: 120,
      groups: [
        // Sackfingers, at the hayricks. Hurt, he runs to band 5: a goblin asleep in the hay close by, who sleeps
        // on until he, or a blow, wakes him. (A short run: a fight that led far up the path would part whoever
        // went after him from the healer.)
        [['kobold', 'E20', { named: 'sackfingers' }]],
        [['goblin', 'F19', 'sleep']],
        // (a) The scarecrow that moves.
        [['goblin', 'D16', { role: 'scarecrow' }]],
        // (b) The tipped harvest cart (the closed squares E12 and F12), and those who empty it.
        [
          ['goblin', 'E13'],
          ['goblin', 'E11'],
        ],
        // (c) The lookout on the bank. His horn readies band 2, at the bridge.
        [['goblin_archer', 'D9', { role: 'lookout' }]],
      ],
      names: ['hayricks', 'dozer', 'crop', 'cart', 'lookout'],
      finds: [['harvestCart', 'F13', 7]],
      flee: { named: 'sackfingers', to: 5 },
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
      ['thicket', 'J10', 'L10'],
      ['thicket', 'Q10', 'T10'],
      ['thicket', 'A11', 'C17'],
      ['thicket', 'I11', 'L11'],
      ['thicket', 'R11', 'T11'],
      ['thicket', 'S12', 'T12'],
      ['thicket', 'T13', 'T15'],
      ['thicket', 'J16', 'L16'],
      ['thicket', 'S16', 'T16'],
      ['thicket', 'K17', 'L17'],
      ['thicket', 'P17', 'T18'],
      // (The thicket of the south-west, less the Briar Walk that winds through it.)
      ['thicket', 'A18', 'D18'],
      ['thicket', 'A19', 'C19'],
      ['thicket', 'G19', 'G19'],
      ['thicket', 'A20', 'B24'],
      ['thicket', 'G20', 'H20'],
      ['thicket', 'G21', 'G21'],
      ['thicket', 'F22', 'G24'],
      ['thicket', 'A25', 'C25'],
      ['thicket', 'G25', 'G25'],
      ['thicket', 'A26', 'D26'],
      ['thicket', 'H26', 'H26'],
      ['thicket', 'A27', 'E27'],
      ['thicket', 'A28', 'F28'],
      ['thicket', 'A29', 'H30'],
      ['thicket', 'O19', 'T20'],
      ['thicket', 'M21', 'T25'],
      ['thicket', 'L26', 'T30'],
      ['cart', 'D17', 'E17'],
      ['rocks', 'I12', 'L15'],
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
    // The Briar Walk (FIRST_ZONE.md, step 1; its squares: FIRST_ZONE_STEP1.md): a third way, through the thicket
    // of the south-west, past the hollow oak. It leaves the road before the guards and joins the west trail
    // beyond them.
    side: {
      name: 'briar',
      road: 'I28 G27 F26 E25 D24 D22 D21 E19 F18 G17',
      width: 120,
      groups: [
        // Mother Bramble, before the hollow oak (B21), with two guards.
        [
          ['goblin_shaman', 'C21', { named: 'bramble' }],
          ['goblin', 'C20'],
          ['goblin', 'C22'],
        ],
        // (f) The thorn arch: these drop from the trees once its snare has somebody.
        [
          ['goblin', 'G26', { role: 'drop' }],
          ['goblin', 'F27', { role: 'drop' }],
          ['goblin_archer', 'E25', { role: 'drop' }],
        ],
      ],
      names: ['oak', 'arch'],
      finds: [],
      // (The arch stands across the walk's mouth, its feet on closed ground.)
      arch: { zone: ['H27', 'H28'], drops: 5 },
      // (e) The warning line stands across the road before the guards: whoever crosses it finds band 0 as it is
      // today. Who goes round by the Briar Walk finds them off their guard.
      line: { zones: [['I26', 'K26']], readies: 0 },
    },
  },
  // Greywatch Rise (a trial area; ChatGPT's design of 1 January 2027, checked square by square). Every name and number
  // here is a stand-in until the owner decides.
  greywatch: {
    daylight: true,
    entrance: 'K30',
    circle: 'K29',
    exit: 'J1',
    // The road round the broken watchtower, and the cart ruts that leave it at I22 and meet it again at K8.
    roads: ['K30 K27 I25 I22 F20 E17 E14 G11 I9 K8 L6 L4 J2 J1', 'I22 M22 P20 P16 M14 L11 K8'],
    width: 200,
    fork: true,
    // What its bands and ways are called ('field.road.' + each), where the Wood's names would be wrong.
    names: ['scout', 'band.tower', 'scout', 'band.cart', 'band.ridge', 'scout', 'scout', 'scout'],
    words: { east: 'ruts', horn: 'hornRise' },
    blocks: [
      ['rocks', 'A1', 'H3'],
      ['trees', 'A4', 'D10'],
      ['ruined', 'E4', 'I6'],
      ['trees', 'A11', 'B19'],
      ['ruined', 'C12', 'C13'],
      ['campfire', 'C14', 'C14'],
      ['bushes', 'C17', 'C19'],
      ['thicket', 'A20', 'D24'],
      ['rocks', 'A25', 'G30'],
      ['fence', 'E24', 'G24'],
      ['trees', 'H28', 'I30'],
      ['ruined', 'I12', 'J13'],
      ['cart', 'K12', 'K13'],
      ['rocks', 'H14', 'K17'],
      ['bushes', 'G15', 'G17'],
      ['thicket', 'H18', 'M19'],
      ['rocks', 'J20', 'M20'],
      ['bushes', 'L16', 'M17'],
      ['rocks', 'M1', 'T2'],
      ['trees', 'N3', 'T6'],
      ['ruined', 'M8', 'N9'],
      ['rocks', 'O7', 'Q8'],
      ['rocks', 'R7', 'T7'],
      ['rocks', 'P9', 'P14'],
      ['crates', 'O11', 'O12'],
      ['rocks', 'T8', 'T16'],
      ['bushes', 'R17', 'T20'],
      ['trees', 'R21', 'T25'],
      ['fence', 'O24', 'Q25'],
      ['thicket', 'O26', 'T30'],
      ['rocks', 'M26', 'N30'],
    ],
    groups: [
      [
        ['goblin', 'J26'],
        ['goblin', 'I26'],
        ['goblin_archer', 'K25'],
        ['kobold', 'K26'],
      ],
      // The watch at the tower. Longeye has the horn: blown, the band on the ridge (4) is on its guard.
      [
        ['goblin_archer', 'E14', { role: 'lookout', named: 'longeye' }],
        ['goblin', 'E15'],
        ['goblin', 'E13'],
        ['kobold', 'F14'],
      ],
      [
        ['kobold', 'M22'],
        ['goblin', 'N21'],
        ['goblin_archer', 'O21'],
        ['goblin', 'N22'],
      ],
      // Those who empty the tipped cart (the closed squares K12 and K13).
      [
        ['goblin', 'K11'],
        ['goblin', 'M11'],
        ['goblin_archer', 'M10'],
        ['kobold', 'L10'],
      ],
      [
        ['hobgoblin', 'L4'],
        ['goblin', 'K4'],
        ['goblin', 'M5'],
        ['goblin_shaman', 'K3'],
        ['goblin_archer', 'K5'],
      ],
      // More of them (the owner, 1 January 2027: "Needs more mobs too"): a band on each stretch that stood empty,
      // the road below the tower, the road above it and the cart ruts before the dig end. (After the others, so
      // that the horn's band and the finds' guards keep their numbers.)
      [
        ['goblin', 'F20'],
        ['goblin', 'G19'],
        ['goblin_archer', 'E20'],
      ],
      [
        ['goblin', 'H10'],
        ['kobold', 'G10'],
        ['goblin_archer', 'H9'],
      ],
      [
        ['goblin', 'P18'],
        ['goblin', 'O17'],
        ['goblin_shaman', 'Q18'],
      ],
    ],
    finds: [
      ['purse', 'K28', -1],
      ['watchSupply', 'F13', 1],
      ['harvestCart', 'L12', 3],
      ['supply', 'L2', 4],
    ],
    // The dig end: a dead end off the cart ruts, into a cut in the rock.
    side: {
      name: 'dig',
      road: 'P16 R15 R12 R9',
      width: 120,
      groups: [
        [
          ['kobold', 'R12', { named: 'deepnose' }],
          ['kobold', 'R11'],
          ['goblin_archer', 'Q9'],
        ],
        // (By himself, as the goblin in the hay is: he sleeps until Deepnose reaches him.)
        [['goblin', 'S10', 'sleep']],
      ],
      names: ['dig', 'digSleeper'],
      finds: [['stolenPouch', 'R9', 8]],
      flee: { named: 'deepnose', to: 9 },
      horn: { readies: 4 },
    },
  },
  // Emberwick Heath (a trial area; ChatGPT's design, checked square by square: docs/proposals/EMBERWICK_HEATH.md on the
  // design branch). A burnt heath: at I24 the road splits three ways, and all meet again at K7. Every name and number
  // here is a stand-in until the owner decides.
  emberwick: {
    daylight: true,
    entrance: 'J30',
    circle: 'I30',
    exit: 'J1',
    // The Fuse Road up the middle, and the Rutted Hollow that leaves it at I24 to the west and meets it again at K7.
    roads: ['J30 J28 I24 L21 L15 J11 K7 K4 J1', 'I24 F23 D20 D16 F13 E10 H8 K7'],
    width: 200,
    fork: true,
    names: ['scout', 'band.fuse', 'band.cart', 'band.cairn'],
    words: { west: 'fuse', east: 'hollow', horn: 'hornHeath' },
    blocks: [
      ...[['trees', 'A1', 'H6'], ['rocks', 'A7', 'E8'], ['thicket', 'A9', 'C15'], ['bushes', 'D9', 'D9']], // prettier-ignore
      ...[['trees', 'A16', 'A20'], ['cart', 'B18', 'B19'], ['rocks', 'A21', 'C23'], ['thicket', 'A24', 'E26']], // prettier-ignore
      ...[['trees', 'A27', 'G30'], ['bushes', 'F25', 'G26'], ['rocks', 'H28', 'H30'], ['fence', 'H10', 'H12']], // prettier-ignore
      ...[['thicket', 'G14', 'G15'], ['trees', 'F16', 'I20'], ['bushes', 'H13', 'I15'], ['fence', 'J15', 'J20']], // prettier-ignore
      ...[['ruined', 'M1', 'P6'], ['rocks', 'Q1', 'T6'], ['bushes', 'N7', 'Q7'], ['fence', 'R7', 'T7']], // prettier-ignore
      ...[['crates', 'Q8', 'Q12'], ['rocks', 'P9', 'P9'], ['trees', 'M11', 'M13'], ['bushes', 'N14', 'N17']], // prettier-ignore
      ...[['fence', 'N18', 'N21'], ['rocks', 'O15', 'O20'], ['trees', 'S16', 'T21'], ['thicket', 'Q22', 'T24']], // prettier-ignore
      ...[['bushes', 'P23', 'P24'], ['rocks', 'M25', 'O27'], ['trees', 'P25', 'T30'], ['thicket', 'L28', 'O30']], // prettier-ignore
    ],
    // (Powder goblins, the goblin town's keg carriers, stand on a road here for the first time.)
    groups: [
      [
        ['powder_goblin', 'K27'],
        ['goblin', 'L27'],
      ],
      // Old Sootwick's four, behind the rag line (K19 to M19).
      [
        ['powder_goblin', 'L16', { named: 'sootwick' }],
        ['goblin', 'M16'],
        ['goblin', 'M15'],
        ['goblin_archer', 'L14'],
      ],
      // The Hauler's three by the tipped cart (the closed squares B18 and B19).
      [
        ['hobgoblin', 'D18', { named: 'hauler' }],
        ['goblin', 'C17'],
        ['goblin', 'D17'],
      ],
      [
        ['goblin', 'K4'],
        ['powder_goblin', 'J4'],
        ['goblin', 'L4'],
        ['goblin_shaman', 'L3'],
        ['goblin_archer', 'K3'],
      ],
    ],
    finds: [
      ['purse', 'I29', -1],
      ['stolenPouch', 'L13', 1],
      ['harvestCart', 'D19', 2],
      ['supply', 'K2', 3],
    ],
    // The Ragged Ridge: the east way round. Off it at Q15 the barred cut runs north to a dead end (open ground, not a
    // way of the table: an area holds two roads and one side path), where Ironhat's three stand.
    side: {
      name: 'ridge',
      road: 'I24 N23 Q20 Q15 O13 O10 K7',
      width: 120,
      groups: [
        [
          ['goblin_archer', 'Q18', { role: 'lookout' }],
          ['goblin', 'P18'],
          ['goblin', 'P19'],
        ],
        [
          ['hobgoblin', 'S11', { named: 'ironhat' }],
          ['goblin', 'R10'],
          ['goblin_archer', 'S10'],
        ],
      ],
      names: ['lookout', 'cut'],
      finds: [
        ['watchSupply', 'R18', 4],
        ['denGoods', 'S9', 5],
      ],
      // The last horn: the archer on the ridge blows it unless felled first; then Ironhat's band is on its guard.
      horn: { readies: 5 },
      // The cold fuse: rags across the Fuse Road. Whoever crosses them finds Old Sootwick's band ready; who comes
      // round by a side way finds them off their guard.
      line: { zones: [['K19', 'M19']], readies: 1 },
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
  // Greywatch Rise's two (stand-ins): an archer with the horn, and a kobold as Sackfingers is.
  longeye: { hp: 1.4 / 0.65, atk: 1, size: 1.25 },
  deepnose: { hp: 1.4 / 0.6, atk: 1 / 0.7, size: 1.3 },
  // Emberwick Heath's three (stand-ins), each of its kind's ordinary strength: a name and a size to know them by.
  sootwick: { hp: 1, atk: 1, size: 1.2 },
  hauler: { hp: 1, atk: 1, size: 1.15 },
  ironhat: { hp: 1, atk: 1, size: 1.15 },
};
// The small events of the side paths. Distances in steps, times in seconds.
export const ROAD_SIDE = {
  // The goblin that stands as a scarecrow springs at whoever comes within `near`. Nobody having struck it or been
  // told to attack it, its first blow is `blow` times a plain one.
  scarecrow: { near: 46, blow: 2 },
  // Hurt to under `below` of his health, Sackfingers runs to his friends, `haste` times as fast; within `reach` of
  // one of them they are all up.
  flee: { below: 0.4, haste: 1.1, reach: 50 },
  // The lookout sees `sight` times as far as a goblin does (no further: from the bank he would see the fight at
  // the bridge, and today's road would not be what it was). His horn takes `time`.
  horn: { sight: 1, time: 4 },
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
// Areas on trial (the owner, 1 January 2027: Greywatch Rise first, "as a trial area you can walk on your phone").
// They join nothing: no circle of theirs is kept, their way out leads home, and what is found there is counted
// apart from the road's finds. Reached by roadTry() in js/road.js: with ?road=<key> in the address the South Gate
// leads there. layout: its land in ROAD_LAYOUTS; foes: as ROADS.goblins.foes, here the Fields' (a stand-in, as every
// name and number of a trial is until the owner decides).
export const ROAD_TRIALS = {
  greywatch: { layout: 'greywatch', foes: { hp: 1.4, atk: 1.8 } },
  // (The owner, 2 January 2027: "Yes, build Emberwick Heath as a second trial area".)
  emberwick: { layout: 'emberwick', foes: { hp: 1.4, atk: 1.8 } },
};
