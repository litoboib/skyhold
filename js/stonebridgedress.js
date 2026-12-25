// Stonebridge's street dressing: the lamps, trees, benches and stalls that stand along the streets
// and at the doors, beyond those of the Great Square itself. Plain data, as js/stonebridge.js: the
// grey box (tools/greybox/) places a model at each spot, and scripts/stonebridgedata.mjs carries them
// into the game. Every spot is on free ground, clear of the doors, the lots and the lanes, and not
// straight before the middle of a wall. After a change here: node scripts/stonebridgedata.mjs.

export const DRESS = {
  // Street lamps, each [x, z]: along the seven streets on alternate sides, round the ring road, and
  // beside the doors a new player is sent to.
  lamps: [
    [-46.7, -21.25],
    [26.55, -39.7],
    [42.1, 15.1],
    [-21.9, 48.1],
    [2.05, -24.5],
    [2.05, -32.2],
    [-2.05, -36.4],
    [2.05, -47.6],
    [-2.05, -53],
    [16.48, -21.36],
    [23.07, -22.56],
    [22.83, -28.42],
    [30.97, -31.33],
    [33.22, -39.37],
    [24.41, -2.9],
    [32.25, 0.92],
    [38.7, -3.4],
    [47.64, 0.39],
    [52.9, -3.9],
    [17.32, 17.45],
    [22.57, 23.09],
    [32.17, 35.15],
    [32.5, 41.92],
    [2.05, 26.9],
    [-2.05, 32.2],
    [2.05, 35.2],
    [-2.05, 47.25],
    [2.05, 53],
    [-16.84, 17.92],
    [-24.41, 19.22],
    [-26.57, 26.68],
    [-36.75, 30.33],
    [-38.01, 36.99],
    [-24.56, 1.19],
    [-28.65, 1.05],
    [-38.85, 0.69],
    [-46.3, -3.67],
    [-53.04, 0.2],
    [11.68, -38.2],
    [20.68, -38.89],
    [33.63, -21.56],
    [42.05, -13.12],
    [38.53, 10.56],
    [37.08, 23.78],
    [9.03, 43.11],
    [-11.01, 38.4],
    [-24.31, 36.73],
    [-42.98, 9.66],
    [-20.57, -38.95],
    [-52.85, -4.58],
    [-48.25, -4.58],
    [-51.96, 10.07],
    [-47.39, 9.51],
    [-38.16, 10.32],
    [-38.15, 13.65],
    [-33.55, 13.65],
    [17.41, 52.38],
    [23.9, 33.17],
    [27.47, 30.27],
  ],
  // Cypresses, each [x, z, turn, height]: up the Keep road on the terrace, and by the Explorers'
  // Guild, the Budget Inn, the Inn and the bank.
  cypress: [
    [-21, 42.6, -1.9, 7.35],
    [2.75, -26.3, 5.1, 7.15],
    [-2.75, -32.1, 1.86, 6.65],
    [2.75, -34.5, 3.86, 6.65],
    [-2.75, -49.5, 0.1, 6.95],
    [2.75, -49.5, 2.1, 6.95],
    [-54.85, -4.33, -4.84, 6.73],
    [-44.75, -4.33, -5.94, 6.73],
    [-53.92, 10.56, -2.03, 6.89],
    [22.5, 34.62, 1.14, 6.93],
    [29.19, 29.21, 2.36, 6.75],
  ],
  // Broad trees, each [x, z, turn]: one in each yard the houses leave open.
  trees: [
    [21, -42.5, 4.94],

    [-42.5, -16.5, -2.2],
    [37.5, -25.5, 0.28],
    [-34.5, 34.1, -4.66],
  ],
  // Benches, each [x, z, turn]: its seat towards the street or the tree beside it.
  benches: [
    [-40.9, -20.2, 0.1],
    [17.35, -43.44, 1.7],

    [28.48, 1.81, -3.11],
    [30.25, 40.41, 2.27],
    [-2.8, 24, 1.57],
    [-26.09, -3.71, -0.03],
  ],
  // Market stalls on River Gate street, each [x, z, the counter's turn in degrees].
  stalls: [],
};
