// The grass banks, hanging signs and washing lines the game adds to Stonebridge,
// and which chimneys smoke (js/stonebridgetrim.js).
const { withGame, eq } = require('./lib');

module.exports = {
  'banks, gardens and signposts stand clear of lots, doors and roads, and cannot be walked through':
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
          const doors = [
            ...LANDMARKS.map(l => l.door),
            ...PLACES.placed
              .filter(p => /^(house|market|tavern|inn|bank)/.test(p[0]))
              .map(([model, ...m]) => placeDoor({ model, m, at: [0, 0] }))
              .map(d => [d.x, d.z]),
            // (a building on any lot, its door towards the street)
            ...Object.values(placeSpots(PLACES.lots.map(() => ({ k: 'farm', l: 1, hp: 1, w: [] }))))
              .map(s => placeDoor(s))
              .map(d => [d.x, d.z]),
          ];
          for (const [x, z, turn, w, d] of GARDENS) {
            const c = Math.cos(turn),
              s = Math.sin(turn),
              level = heightAt(x, z);
            for (let u = -w / 2; u <= w / 2; u += 0.2)
              for (let v = -d / 2; v <= d / 2; v += 0.2) {
                const p = [x + u * c + v * s, z - u * s + v * c],
                  is = what => bad.push(`the garden at ${x}, ${z} ${what}`);
                if (onLot(...p, 1)) is('is on a lot');
                if (!blocked(...p)) is('can be walked through');
                if (heightAt(...p) !== level) is('is not level');
                if (doors.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.7)) is('is at a door');
              }
          }
          return [...new Set(bad)];
        });
        eq(r, [], 'what is wrong');
      }),

  'the dressed street: grass and stones hug the walls, off every way and door, and it stays open to walk':
    () =>
      withGame({}, async game => {
        const r = await game.evaluate(() => {
          standing(PLACES.lots.map(() => null));
          const bad = [],
            named = name => PLACES.placed.filter(p => p[0] === name).map(p => [p[10], p[12]]),
            grass = weedSpots(),
            stones = named('mossy-stone'),
            doors = [
              ...PLACES.placed
                .filter(p => /^(house|market|tavern|inn|bank)/.test(p[0]))
                .map(([model, ...m]) => placeDoor({ model, m, at: [0, 0] }))
                .map(d => [d.x, d.z]),
              ...ROWS.map(([x, z, turn, k]) => [
                x + Math.sin(turn) * (0.401 * k + 0.6),
                z + Math.cos(turn) * (0.401 * k + 0.6),
              ]),
              ...PLACES.lots.map(([x, z]) => [x, z]),
              // (a door built up against a neighbour's wall is nobody's way in)
            ].filter((d, i, all) => i >= all.length - PLACES.lots.length || !blocked(...d)),
            // How far a point is from the middle of a way made of points.
            off = (x, z, line) =>
              Math.min(
                ...line.slice(1).map(([bx, bz], i) => {
                  const [ax, az] = line[i],
                    l = (bx - ax) ** 2 + (bz - az) ** 2 || 1,
                    t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
                  return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
                }),
              ),
            ways = [
              {
                width: SB.street,
                line: SB.streets.map(s => at(s.deg, 58)).flatMap(p => [[0, 0], p]),
              },
              { width: SB.street, line: RING_ROAD },
              ...LANES.map(l => ({ width: l.width, line: laneLine(l.points) })),
            ];
          for (const [what, list] of [
            ['grass', grass],
            ['a stone', stones],
          ])
            for (const [x, z] of list) {
              const is = why => bad.push(`${what} at ${x.toFixed(2)}, ${z.toFixed(2)} ${why}`);
              if (ways.some(w => off(x, z, w.line) < w.width / 2)) is('is on a way');
              if (doors.some(d => Math.hypot(d[0] - x, d[1] - z) < 0.6)) is('is at a door');
              let by = false;
              for (let a = 0; a < 6.3; a += 0.5)
                for (const d of [0, 0.25, 0.5])
                  by ||= blocked(x + Math.sin(a) * d, z + Math.cos(a) * d);
              if (!by) is('stands by itself');
            }
          // The post and the fence are solid, and every way past them is still there.
          const [post] = PLACES.placed.filter(p => p[0] === 'lantern-post'),
            [fence] = named('broken-fence');
          return {
            bad,
            some: [grass.length > 60, stones.length > 24],
            solid: [
              blocked(post[10] + 0.165 * post[1], post[12] + 0.165 * post[3]),
              blocked(...fence),
            ],
            open: [
              clear(0, 27, 0, 56),
              clear(-1.4, 38.5, -1.4, 56),
              clear(1.4, 38.5, 1.4, 56),
              route(0, 49.3, -8.8, 46.24).length > 0,
              route(0, 49.3, 6.6, 47).length > 0,
              route(0, 42, 3.1, 43.4).length > 0,
            ],
          };
        });
        eq(
          r,
          {
            bad: [],
            some: [true, true],
            solid: [true, true],
            open: [true, true, true, true, true, true],
          },
          'the dressed street',
        );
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
