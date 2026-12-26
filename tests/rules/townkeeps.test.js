// What a save counts on in Stonebridge stays where the town of 24 December 2026 (the one players
// have) had it: the eight lots in plot order, the building each fixed place moved into, the six
// homes of the Inn Quarter and the portal. The town may be dressed and may grow round them, but a
// player's building still stands on its lot and a champion's home is still their home.
const { withGame, eq } = require('./lib');

// Each lot: its middle (x, z) and its turn; each named building and home: where it stands.
const LOTS = [
    [4.82, 22.69, 3.35],
    [-6.39, 22.3, 2.86],
    [10.89, 20.48, 3.63],
    [-12.29, 19.67, 2.58],
    [-20.48, 10.89, 2.06],
    [-22.69, 4.82, 1.78],
    [22.3, -6.39, 4.99],
    [-16.97, -15.82, 0.82],
  ],
  // (the middle of each, to a tenth: a building may be turned where it stands)
  NAMED = {
    apothecary: [22.8, 4],
    bank: [23.3, 28.8],
    blacksmith: [-36.5, 5.8],
    'budget-inn': [-50.1, 6.2],
    enchanter: [-35.8, 12],
    'explorers-guild': [-50.6, -9.8],
    fountain: [0, 0],
    inn: [14.2, 49.5],
    'notice-board': [4.7, -15.3],
    tavern: [-21.7, -8.3],
    'town-hall': [-7, -23],
  },
  HOMES = [
    [4.78, 45.38],
    [6.49, 45.17],
    [4.64, 52.73],
    [6.36, 52.42],
    [17.9, 42.55],
    [21.8, 46.35],
  ];

module.exports = {
  'every lot, named building, home and the portal stands where the players’ town has it': () =>
    withGame({}, async game => {
      const got = await game.evaluate(() => {
        const r2 = v => Math.round(v * 100) / 100;
        const r1 = v => Math.round(v * 10) / 10 || 0;
        const named = {};
        for (const [n, ...m] of PLACES.placed)
          if (!/^(house|lamp|bench|tree|terrace|stair|market)/.test(n))
            (named[n] ||= []).push(outline(n, m).mid.map(r1));
        return {
          lots: PLACES.lots.map(l => l.slice(0, 3).map(r2)),
          named,
          homes: ROWS.map(h => h.slice(0, 2)),
          portal: [PORTAL.deg, PORTAL.r],
          moved: MOVED,
          own: OWN,
          // How each way between the levels is made, and how steep it climbs.
          ways: STAIRS.filter(s => Math.hypot(s.x, s.z) < 58).map(s => [
            s.name,
            s.kind,
            Math.round((100 * (s.top - s.bottom)) / s.len) / 100,
            PLACES.placed.some(
              p =>
                p[0] === 'stair-small' &&
                Math.hypot(p[10] - s.x - (s.dx * s.len) / 2, p[12] - s.z - (s.dz * s.len) / 2) < 1,
            ),
          ]),
          // Which way the doors on the way from the portal face (north is -z), and whether a
          // champion can stand before each.
          doors: ['blacksmith', 'budget-inn', 'enchanter'].map(n => {
            const d = placeDoor({ model: n, m: placedAt(n), at: [0, 0] });
            return [n, Math.round(d.fx), Math.round(d.fz), blocked(d.x, d.z)];
          }),
        };
      });
      eq(got.lots, LOTS, 'the eight lots, in plot order');
      eq(
        got.named,
        Object.fromEntries(Object.entries(NAMED).map(([n, at]) => [n, [at]])),
        'the named buildings, one of each',
      );
      eq(got.homes, HOMES, 'the six homes');
      // (owner, 25 December 2026: the levels looked unnatural; the ring road now slopes onto the
      // terrace, and the Church stair is the Grand Stair's stone. Name, kind, climb, a plain stair
      // model on it.)
      eq(
        got.ways,
        [
          ['Grand Stair', 'grand', 0.5, false],
          ['Church Stair', 'grand', 0.5, false],
          ['Ring Road West Steps', 'ramp', 0.29, false],
          ['Ring Road East Steps', 'ramp', 0.29, false],
          ['College Steps', 'stair', 0.8, true],
        ],
        'the ways between the levels',
      );
      // (owner, 25 December 2026: turned where they stand, so a new player coming from the portal
      // meets their doors, not their backs)
      eq(
        got.doors,
        [
          ['blacksmith', 0, -1, false],
          ['budget-inn', 0, -1, false],
          ['enchanter', 1, 0, false],
        ],
        'the Blacksmith and the Budget Inn face the West Gate street, the Enchanter the lane off it',
      );
      eq(got.portal, [272, 13.5], 'the portal, on the west side of the Great Square');
      eq(
        got.moved,
        {
          chamber: 'inn',
          synth: 'enchanter',
          guard: 'town-hall',
          lodge: 'budget-inn',
          wild: 'explorers-guild',
        },
        'the building each fixed place is in',
      );
      eq(
        got.own,
        { smithy: 'blacksmith', forge: 'blacksmith', apoth: 'apothecary' },
        'the kinds with a building of their own',
      );
    }),
};
