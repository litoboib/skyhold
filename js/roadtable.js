// A single plumbing test shared by the four slots until the designer supplies the maps.
// North first. One character = 100 steps. See docs/proposals/GOBLIN_ROAD.md.
export const ROAD_LAYOUTS = {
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
// Gate bearings match SB.streets. Consecutive entries connect. The last circle
// stands at the exit from the final stretch, immediately before level one.
export const ROADS = {
  goblins: {
    gate: 180,
    food: 0,
    repeatTown: true,
    crystals: 0,
    points: ['fields', 'woods', 'plains', 'war', 'town'],
    areas: ['test', 'test', 'test', 'test'],
  },
};
