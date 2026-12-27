// The grass banks, hanging signs and washing lines the game adds to Stonebridge,
// and which chimneys smoke (js/stonebridgetrim.js), and the grass,
// stones, posts and fences (js/stonebridgeclutter.js).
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

  'the dressed town: grass, stones, posts, fences and flower boxes keep off every way, door, lot and stair':
    () =>
      withGame({}, async game => {
        const r = await game.evaluate(() => {
          standing(PLACES.lots.map(() => null));
          const bad = [],
            named = name => PLACES.placed.filter(p => p[0] === name).map(p => [p[10], p[12]]),
            grass = weedSpots(),
            stones = stoneSpots(),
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
              if (Math.hypot(x, z) < SB.square - 1.3) is('is in the Great Square');
              for (const [lx, lz, turn, w, d] of PLACES.lots) {
                const c = Math.cos(turn),
                  s = Math.sin(turn);
                if (
                  Math.abs((x - lx) * c - (z - lz) * s) < w / 2 &&
                  Math.abs((x - lx) * s + (z - lz) * c) < d / 2
                )
                  is('is on a lot');
              }
              const step = stairAt(x, z);
              if (step) is('is on ' + step.stair.name);
            }
          // No stone lies more than a hand into a building's outline (as the grey box's own rule, in
          // tests/rules/stonebridge.test.js), and each rests in the ground, not over it.
          const over = (a, b) => {
            let least = Infinity;
            for (const q of [a, b])
              for (const n of [1, 3]) {
                const x = q[n][0] - q[0][0],
                  z = q[n][1] - q[0][1],
                  len = Math.hypot(x, z),
                  [pa, pb] = [a, b].map(o => o.map(p => (p[0] * x + p[1] * z) / len));
                least = Math.min(
                  least,
                  Math.min(Math.max(...pa), Math.max(...pb)) -
                    Math.max(Math.min(...pa), Math.min(...pb)),
                );
              }
            return least;
          };
          const homes = PLACES.placed
            .filter(p => !/^(tree|terrace|mossy|stair)/.test(p[0]))
            .map(([name, ...m]) => [name, outline(name, m).corners]);
          for (const s of stones) {
            const m = stonePlace(s),
              box = outline('mossy-stone', m).corners,
              foot = m[10] - heightAt(s[0], s[1]);
            for (const [name, o] of homes)
              if (Math.hypot(o[0][0] - s[0], o[0][1] - s[1]) < 16 && over(box, o) > 0.25)
                bad.push(`a stone at ${s[0].toFixed(2)}, ${s[1].toFixed(2)} is in ${name}`);
            if (foot > s[4] / 2) bad.push('a stone floats at ' + s.slice(0, 2));
          }
          // Every post, fence and flower box is solid and off the ways, no lamp stands by a post, and each part of
          // town can still be walked to.
          const posts = PLACES.placed
              .filter(p => p[0] === 'lantern-post')
              .map(p => [p[10] + 0.165 * p[1], p[12] + 0.165 * p[3]]),
            fences = named('broken-fence'),
            // The owner's small things (js/stonebridgedress.js), at what of each stands on the ground.
            sides = (name, u) =>
              PLACES.placed
                .filter(p => p[0] === name)
                .map(([, ...m]) => outline(name, m))
                .map(({ mid, corners: [a, b] }) => [
                  mid[0] + (u * (b[0] - a[0])) / 2,
                  mid[1] + (u * (b[1] - a[1])) / 2,
                ]),
            things = [
              ...['flower-box', 'barrel', 'trough', 'flower-bush', 'picket', 'rose-gate'].flatMap(
                named,
              ),
              ...['cat-bench', 'baskets', 'potted-shrub', 'wood-shed'].flatMap(named),
              ...[
                'goods-cart',
                'rowing-boat',
                'sack',
                'ladder',
                'flat-rock',
                'tall-rock',
                'milestone',
                'mooring-post',
              ].flatMap(named),
              ...sides('crystal-lamp', -0.5),
              ...sides('pennants', -0.95),
              ...sides('pennants', 0.95),
            ],
            // The signs and wall lamps hang clear of a grown head (1.8), each sign from its post.
            hung = PLACES.placed.filter(p => HUNG.test(p[0])),
            foot = ([n, ...m]) =>
              m[10] + m[4] * PLACES.models[n].box[1] - heightAt(...outline(n, m).mid);
          for (const [x, z] of [...posts, ...fences, ...things]) {
            const is = why => bad.push(`at ${x.toFixed(2)}, ${z.toFixed(2)}: ${why}`);
            if (!blocked(x, z)) is('not solid');
            if (ways.some(w => off(x, z, w.line) < w.width / 2)) is('on a way');
            if (doors.some(d => Math.hypot(d[0] - x, d[1] - z) < 0.6)) is('at a door');
          }
          for (const p of hung) if (foot(p) < 1.95) bad.push(`${p[0]} hangs at ${foot(p)}`);
          for (const [name, x, z] of signSpots())
            if (!SIGNPOSTS.some(p => p[2] === name && Math.hypot(p[0] + 0.66 - x, p[1] - z) < 0.1))
              bad.push(name + ' hangs in the air');
          for (const [x, z] of posts)
            if (named('lamp').some(l => Math.hypot(l[0] - x, l[1] - z) < 4.5))
              bad.push(`a street lamp stands by the post at ${x.toFixed(2)}, ${z.toFixed(2)}`);
          for (const d of doors.slice(0, -PLACES.lots.length))
            if (!route(0, 26, ...d).length) bad.push('no way to the door at ' + d);
          for (const l of LANES)
            if (!route(0, 26, ...laneLine(l.points)[Math.floor(l.points.length / 2)]).length)
              bad.push('no way to the lane at ' + l.points[0]);
          return {
            bad: bad.slice(0, 20),
            blooming: Math.round(grass.length / grass.filter(g => blooms(g[4])).length),
            some: [grass.length > 2500, stones.length > 90, stones.length < 220],
            posts: posts.length >= 2 && posts.length <= 4,
            fences: fences.length >= 1 && fences.length <= 2,
            things: [named('flower-box').length, hung.length, signSpots().length],
            same: JSON.stringify(weedSpots()) === JSON.stringify(grass),
          };
        });
        eq(
          r,
          {
            bad: [],

            blooming: 8,

            some: [true, true, true],
            posts: true,
            fences: true,
            things: [24, 23, 4],
            same: true,
          },
          'the dressed town',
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
