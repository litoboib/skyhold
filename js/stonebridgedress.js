// Stonebridge's street dressing: the lamps, trees, benches, stalls and stones that stand along the streets
// and at the doors, beyond those of the Great Square itself. Plain data, as js/stonebridge.js: the
// grey box (tools/greybox/) places a model at each spot, and scripts/stonebridgedata.mjs carries them
// into the game. Every spot is on free ground, clear of the doors, the lots and the lanes, and not
// straight before the middle of a wall. After a change here: node scripts/stonebridgedata.mjs.

export const DRESS = {
  // Street lamps, each [x, z]: along the seven streets on alternate sides, round the ring road, and
  // beside the doors a new player is sent to.
  lamps: [
    [16.48, -21.36],
    [23.07, -22.56],
    [22.83, -28.42],
    [30.97, -31.33],
    [32.84, -40.13],
    [23.21, -2.86],
    [38.85, 0.69],
    [47.5, -3.71],
    [53.04, 0.2],
    [17.32, 17.45],
    [22.57, 23.09],
    [32.17, 35.15],
    [32.5, 41.92],
    [2.05, 26.9],
    [-2.05, 32.2],
    [2.05, 35.2],
    [-2.05, 47.6],
    [2.05, 53],
    [-16.84, 17.92],
    [-24.41, 19.22],
    [-26.57, 26.68],
    [-36.75, 30.33],
    [-38.01, 36.99],
    [-24.56, 1.19],
    [-31.05, 0.97],
    [-35.25, 0.82],
    [-46.3, -3.67],
    [-53.04, 0.2],
    [11.68, -38.2],
    [20.68, -38.89],
    [33.63, -21.56],
    [38.53, 10.56],
    [37.08, 23.78],
    [9.03, 43.11],
    [-11.01, 38.4],
    [-23.34, 37.36],
    [-42.98, 9.66],
    [-20.57, -38.95],
    [-52.85, -4.58],
    [-48.25, -4.58],
    [-48.29, 2.24],
    [-52.85, 2.8],
    [-39.48, 1.97],
    [17.41, 52.38],
    [23.9, 33.17],
    [27.47, 30.27],
  ],
  // Cypresses, each [x, z, turn, height]: up the Keep road on the terrace, and by the Explorers'
  // Guild, the Budget Inn, the Inn and the bank.
  cypress: [
    [2.75, -26.3, 5.1, 7.15],
    [-2.75, -32.1, 1.86, 6.65],
    [2.75, -34.5, 3.86, 6.65],
    [-2.75, -49.5, 0.1, 6.95],
    [2.75, -49.5, 2.1, 6.95],
    [-54.85, -4.33, -4.84, 6.73],
    [-44.75, -4.33, -5.94, 6.73],
    [-54.87, 2.8, -4.88, 6.86],
    [22.5, 34.62, 1.14, 6.93],
    [29.19, 29.21, 2.36, 6.75],
    [-2.7, -56, -2, 7.2],
    [35.2, -43.13, 2.32, 7.4],
    [55.47, -4.64, 4.36, 7.5],
    [55.66, 0.76, 2.08, 7.5],
    [37.81, 40.86, 6.12, 7.2],
    [30.84, 40.96, 3.84, 7.2],
    [2.7, 55.6, 2.16, 7.2],
    [-39.51, 39.21, 6.2, 7.5],
    [-55.66, 0.76, 6.24, 7.4],
  ],
  // Broad trees, each [x, z, turn]: one in each yard the houses leave open.
  trees: [
    [20.5, -41.5, 5.44],
    [-43, -15, -0.2],
    [39, -25, 3],
  ],
  // Benches, each [x, z, turn]: its seat towards the street or the tree beside it.
  benches: [
    [-2.25, -28, 1.57],
    [18.4, -17.07, -2.3],
    [2.25, 45, -1.57],
    [-25.38, -3.79, -0.03],
    [21.08, -26.77, 0.84],
    [28.44, -34.95, 0.84],
    [29.45, 38.6, 2.27],
    [-31.94, 31.78, -2.41],
    [16.91, -41.46, -0.55],
    [36.09, -26.81, -1.75],
    [38.84, 22.48, -2.13],
    [-43.66, -7.03, 1.41],
    [-40.62, -17.74, 1.32],
  ],
  // Market stalls on River Gate street, each [x, z, the counter's turn in degrees].
  stalls: [
    [26.39, -3.47, -2],
    [29.6, -3.39, -2],
    [33.8, -3.53, -2],
    [28.56, 1.35, 178],
    [32.78, 1.61, 178],
  ],
  // The town is lived in and looked after, not ruined (the owner, 26 December 2026: "switch the town
  // dressing to the cared-for direction"). The grass, wildflowers and nearly all the stones go by
  // rule: js/stonebridgeclutter.js.
  // Old wooden lantern posts, each [x, z, turn, how far it leans towards its lantern] (its lantern
  // hangs towards its own left): only in back lanes and by the town wall, where no lamp stands near.
  posts: [
    [-29.3, -17.1, 0.3, 0.08], // behind the Tavern
    [50.6, 10.2, 0.1, 0.1], // the quay's loading yard
    [-48.4, 13.4, -0.2, 0.1], // behind the Budget Inn
  ],
  // Broken fences, each [x, z, turn]: only out by the town wall, where nobody has got round to them.
  fences: [
    [-46.5, 20.8, 0.3],
    [-31.5, -37.2, 0.7],
  ],
  // The mossy stone's model, once (the grey box measures it here).
  stones: [[2.61, 39.37, 5.49, 0.3, 0.22]],

  // The cared-for things, each a model of the owner's named as here: how large it is (its height, or its
  // longest side across) and its spots, each [x, z, turn, its own size, how high]. The fences
  // (js/stonebridgetrim.js: PICKETS) and the shops' signs (SIGNPOSTS) are placed from there.
  things: {
    // On the ground against a house's front, beside its door.
    'flower-box': {
      wide: 1.1,
      spots: [
        [7.52, -18.54, -0.25],
        [29.5, 4.1, -1.75],
        [-33.51, -14.75, 1.08],
        [-31.79, -17.91, 1.08],
        [-31.2, 19.29, 2.11],
        [-33.02, 16.22, 2.11],
        [-26.98, -16.82, -0.26],
        [-24.14, -16.06, -0.26],
        [-8.33, -35.52, 0.19],
        [-4.96, -36.14, 0.19],
        [-7.19, 31.49, 0.12],
        [-4.18, 31.14, 0.12],
        [3.96, -36.31, -0.19],
        [7.22, -35.67, -0.19],
        [7.28, 35.73, -2.99],
        [3.93, 36.25, -2.99],
        [6.02, -29.27, -0.22],
        [9.5, -28.47, -0.22],
        [24.53, 17.41, -0.59],
        [26.99, 19.07, -0.59],
        [30.13, 20.53, -2.21],
        [28.1, 23.2, -2.21],
        [11.26, 52.35, 0.28],
        [12.9, 51.9, 0.28],
      ],
    },
    // Covered barrels, two by two against a wall: by the inns, the Tavern, the Blacksmith and the shops.
    barrel: {
      tall: 1.05,
      spots: [
        [-22.5, -3.19, -0.37],
        [-23.34, -3.51, 1.83, 0.92],
        [11.01, 46.85, -2.46],
        [11.87, 46.59, -1.16, 0.92],
        [-47.29, 9.28, 0.92],
        [-48.19, 9.38, 1.32, 0.92],
        [4.41, -24.52, 4.09],
        [5.29, -24.3, 3.59, 0.92],
        [4.09, 30.74, 0.2],
        [3.93, 29.86, 0.8, 0.92],
        [24.99, -21.23, 2.26],
        [25.57, -20.53, 3.96, 0.92],
        [-22.21, -21.02, -0.45],
        [-22.81, -21.7, 0.35, 0.92],
        [32.39, 8.14, 2.2],
        [32.23, 9.02, 2.1, 0.92],
        [-35.53, 13.14, 1.2],
        [-36.43, 13.14, 2.2, 0.92],
        [24.53, 23.26, 1.46],
        [23.63, 23.14, 1.56, 0.92],
      ],
    },
    // Stone troughs with a lion for a spout, long side to a wall.
    trough: {
      wide: 2.4,
      spots: [
        [-36.31, 9.82, 1.73],
        [-50.01, -17.14, 1.47],
        [18.8, 51.77, 1.85],
        [27.92, -7.92, 0.31],
      ],
    },
    // Bushes in white flower, at the foot of the house walls.
    'flower-bush': {
      wide: 1.25,
      spots: [
        [-28.7, 10.44, -0.07],
        [35.97, 8.14, 1.18],
        [-7.91, 32.64, 2.72],
        [36.33, -3.76, 4.05],
        [-15.95, 31.21, 5.37],
        [-8.78, -34.24, 6.68],
        [7.86, -34.42, 7.61],
        [-4.26, 39.79, 8.87],
        [45.23, -4.3, 10.64],
        [-43.31, 14.59, 11.99],
        [32.52, 17.47, 12.62],
        [29.89, -37.64, 14.7],
        [14.61, 37.04, 16.02],
        [-18.21, -30.58, 17.35],
        [-34.72, -12.47, 17.71],
        [18.02, -30.78, 18.99],
        [-32.6, 23.11, 21.34],
        [-27.67, 40.9, 21.56],
        [41.02, 19.04, 22.84],
        [23.13, 17.68, 24.11],
      ],
    },
    // Benches somebody shares with a sleeping cat and a red blanket.
    'cat-bench': {
      wide: 1.7,
      spots: [
        [11.45, 38.16, 0.3],
        [-17.57, 35.85, -0.47],
        [-20.08, 15.06, 0.73],
        [49.37, -4.63, 0.03],
      ],
    },
    // Bread, apples and turnips by the shops and stalls.
    baskets: {
      wide: 1,
      spots: [
        [5.3, -28.27, -0.22],
        [11.16, 35.05, -1.15],
        [17.84, -23.72, 1.02],
        [-23.47, -14.92, -0.26],
        [37.64, 8.27, -0.12],
        [7.1, 53.96, 0.18],
        [37.98, -4.08, 0.15],
      ],
    },
    // Round shrubs in blue pots, by the inns, the Town Hall, the guild and the shops: never close to a lamp, or
    // a walker is held between the two.
    'potted-shrub': {
      tall: 1.3,
      spots: [
        [-6.51, -17.38, 0],
        [20.59, 47.62, -0.37],
        [28.12, 25.97, -0.64],
        [20.24, 5, -0.79],
        [-51.17, 9.75, 0.12],
        [-39.37, -3.85, -0.2],
        [-13.62, -22.87, -1.27],
        [-16.83, -9.43, 1.2],
        [24.59, -16.8, 0.69],
        [-21.55, -18.06, 1.31],
      ],
    },
    // Firewood under a roof, in the yards behind the houses.
    'wood-shed': {
      wide: 2.4,
      spots: [
        [-25.04, -12.02, -1.94],
        [-12.1, 30.29, 0.17],
        [26.3, 47.99, -0.99],
        [29.51, -24.12, 0.74],
      ],
    },
    // Carts of sacks and milk cans, drawn up along a wall.
    'goods-cart': {
      tall: 1.55,
      spots: [
        [31.52, -19.39, 2.17],
        [36.08, 17.3, 2.76],
        [-46.2, -24.31, 0.47],
      ],
    },
    // A rowing boat, carried up from the river and set down by the River Gate.
    'rowing-boat': {
      tall: 1.05,
      spots: [[48.29, -11.06, 3.38]],
    },
    // Sacks of grain by the shops and inns, and ladders leaning on the house walls.
    sack: {
      tall: 0.85,
      spots: [
        [9.25, -21.29, 1.32],
        [16.56, 36.71, 0.42],
        [-14.88, -25.05, 0.42],
        [-38.75, 10.07, 0.16],
        [17.77, 43.81, -0.38],
        [-18.12, -6.42, 1.2],
      ],
    },
    ladder: {
      tall: 2.6,
      spots: [
        [37.51, 14.1, 1.19],
        [-44.81, 18.83, -1.04],
        [-20.28, 43.21, -0.86],
        [13.2, -25.42, -0.55],
      ],
    },
    // Rocks left standing on the open ground, most of them out by the town wall.
    'flat-rock': {
      wide: 1.6,
      spots: [
        [-48.5, -26.5, 0.5],
        [-36, -34, 2.2],
        [-37, 40.5, -0.8],
        [-13.5, 53.5, 1.3],
      ],
    },
    'tall-rock': {
      tall: 1.6,
      spots: [
        [-55, 5.5, 0.9],
        [-29, -47, -0.4],
        [-45.5, 16, 2.6],
      ],
    },
    // Milestones with the town's bridge carved on both faces, by the roads to the gates (the West Gate's
    // has the Budget Inn's sign there). Toned down (tint) to the town's own stone.
    milestone: {
      tall: 0.9,
      tint: 0.62,
      spots: [
        [44.25, 0.55, 0.2],
        [-2.25, 51, 0.35],
        [36.5, -38, -0.75],
      ],
    },
    // Mooring posts by the River Gate: beside its road, by the rowing boat and in the loading yard.
    'mooring-post': {
      tall: 0.75,
      spots: [
        [53, -4, -0.3],
        [50.75, 1.3, 0.3],
        [49.75, -7, 0.2],
        [48.75, 15.5, -0.4],
      ],
    },
    // Pennants strung over the streets from post to post, high enough to walk under.
    pennants: {
      wide: 5.2,
      spots: [
        [0, -29.5, 0],
        [19.07, -21.18, -0.73],
        [17.03, 20.3, 0.7],
        [0, 29, 0],
        [-20.06, 18.07, -0.84],
      ],
    },
    // Crystal lamp posts, in place of the iron ones: up the Keep road and by the Enchanter's. The spot is
    // the middle between the foot and the lantern, which hangs along the way, not over it: it is low.
    'crystal-lamp': {
      tall: 3.1,
      spots: [
        [2.03, -23.97, -1.57],
        [2.03, -31.67, -1.57],
        [-2.03, -35.87, -1.57],
        [2.03, -47.07, -1.57],
        [-2.03, -52.47, -1.57],
        [-33.34, 13.76, 1.57],
        [-34.19, 10.22, -1.57],
      ],
    },
    // Crystal lanterns on the house fronts, a hand over head height: [x, z, turn, 0, how high].
    'wall-lamp': {
      tall: 0.8,
      spots: [
        [-34.1, -13.48, -0.49, 0, 2.15],
        [-33.62, 15.09, 0.54, 0, 2.15],
        [-28.1, -17.05, -1.83, 0, 2.15],
        [-3.73, -36.31, -1.39, 0, 2.15],
        [-8.36, 31.69, -1.45, 0, 2.15],
        [8.56, 35.35, 1.73, 0, 2.15],
        [10.74, -28.12, -1.79, 0, 2.15],
        [23.54, 16.81, -2.16, 0, 2.15],
        [27.22, 24.05, 2.5, 0, 2.15],
        [-31.34, -6.93, 3.05, 0, 2.15],
        [-25.04, 14.74, 0.84, 0, 2.15],
        [-19.96, -21.04, -0.85, 0, 2.15],
        [-14.98, 27.19, 1.75, 0, 2.15],
        [-10.76, 34.32, 1.34, 0, 2.15],
        [6.03, 31.94, -1.4, 0, 2.15],
        [19, -30.85, -2.08, 0, 2.15],
        [21.9, -19.35, -2.45, 0, 2.15],
        [29.04, 5.93, 2.97, 0, 2.15],
        [34.08, 11.21, 2.76, 0, 2.15],
      ],
    },
  },
};
