// The grass banks, hanging signs and washing lines the game adds to Stonebridge,
// and which chimneys smoke (js/stonebridgetrim.js).
const { withGame, eq } = require('./lib');

module.exports = {
  'banks and signposts stand clear of lots, doors, lamps and roads, and cannot be walked through':
    () =>
      withGame({}, async game => {
        const r = await game.evaluate(() => {
          const bad = [],
            onLot = (x, z, room) =>
              PLACES.lots.some(([lx, lz, turn, w, d]) => {
                const c = Math.cos(turn),
                  s = Math.sin(turn),
                  dx = x - lx,
                  dz = z - lz;
                return (
                  Math.abs(dx * c - dz * s) < w / 2 + room &&
                  Math.abs(dx * s + dz * c) < d / 2 + room
                );
              });
          standing(PLACES.lots.map(() => null));
          for (const [x, z, sign] of SIGNPOSTS) {
            if (!blocked(x, z)) bad.push(sign + ' can be walked through');
            if (onLot(x, z, 0.6)) bad.push(sign + ' is on a lot');
            for (const [name, ...m] of PLACES.placed)
              if (name === 'lamp' && Math.hypot(m[9] - x, m[11] - z) < 0.9)
                bad.push(sign + ' is at a lamp');
          }
          for (const b of BANKS)
            for (const run of b.runs)
              for (let r = run[0]; r < run.at(-2); r += 0.25) {
                const w = bankWide(run, r);
                if (onLot(...bankAt(b, r, w), 0)) bad.push('bank on a lot at ' + r);
                if (w > 0.8 && !blocked(...bankAt(b, r, w / 2))) bad.push('bank walked on at ' + r);
                if (stairAt(...bankAt(b, r, w / 2))) bad.push('bank on the road at ' + r);
              }
          return bad;
        });
        eq(r, [], 'what is wrong');
      }),

  'the inns always have a fire, the Blacksmith only once a forge works there': () =>
    withGame({}, async game => {
      const r = await game.evaluate(() => {
        const smith = p => fireLit('blacksmith', 0, 'day', [p, null]);
        return {
          inn: fireLit('inn', 0.99, 'night', []),
          homes: [fireLit('house-a', 0.1, 'night', []), fireLit('house-a', 0.95, 'dusk', [])],
          smith: [
            smith(null),
            smith({ k: 'smithy', l: 1, hp: 100 }),
            smith({ k: 'forge', l: 1, hp: 100 }),
            smith({ k: 'smithy', l: 1, hp: 0 }),
          ],
        };
      });
      eq(r, { inn: true, homes: [true, false], smith: [false, true, true, false] }, 'the fires');
    }),
};
