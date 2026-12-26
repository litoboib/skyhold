// Stonebridge's street dressing: the lamps, trees, benches, stalls and stones that stand along the streets
// and at the doors, beyond those of the Great Square itself. Plain data, as js/stonebridge.js: the
// grey box (tools/greybox/) places a model at each spot, and scripts/stonebridgedata.mjs carries them
// into the game. Every spot is on free ground, clear of the doors, the lots and the lanes, and not
// straight before the middle of a wall. After a change here: node scripts/stonebridgedata.mjs.

export const DRESS = {
  // Street lamps, each [x, z]: along the seven streets on alternate sides, round the ring road, and
  // beside the doors a new player is sent to.
  lamps: [
    [2.05, -24.5],
    [2.05, -32.2],
    [-2.05, -36.4],
    [2.05, -47.6],
    [-2.05, -53],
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
    [-33.34, 14.29],
    [-34.19, 9.69],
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
    [21.08, -26.77, 0.84],
    [28.44, -34.95, 0.84],
    [49.37, -4.63, 0.03],
    [29.45, 38.6, 2.27],
    [2.25, 45, -1.57],
    [-20.08, 15.06, 0.73],
    [-31.94, 31.78, -2.41],
    [-25.38, -3.79, -0.03],
    [16.91, -41.46, -0.55],
    [36.09, -26.81, -1.75],
    [38.84, 22.48, -2.13],
    [11.45, 38.16, 0.3],
    [-17.57, 35.85, -0.47],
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

  // Flower boxes, each [x, z, turn]: on the ground against a house's front, beside its door.
  flowerBoxes: [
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

  // Places kept for the cared-for things the owner is having drawn. Empty until each has a model (then
  // the grey box's PROPS needs an entry for it, and this list its spots, each [x, z, turn]).
  /** Picket fences round side yards and gardens. @type {number[][]} */
  pickets: [],
  /** Washing lines (those there now are drawn: WASHING in js/stonebridgetrim.js). @type {number[][]} */
  washing: [],
  /** Baskets by doors and stalls. @type {number[][]} */
  baskets: [],
  /** Crystal street lanterns. @type {number[][]} */
  crystalLanterns: [],
  /** Pennants strung over the streets. @type {number[][]} */
  pennants: [],
};
