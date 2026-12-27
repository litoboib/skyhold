// Stonebridge's layout and walking it (js/stonebridge*.js): the stairs are the only way between
// heights, a level's edge stops a walker, buildings and the canal are in the way, and nothing
// leaves through the town wall. All of it on the whole town, as in the grey box (WHOLE); the game
// draws and walks only a part: tests/rules/townedge.test.js.
const { withGame, eq, ok } = require('./lib');

// Walks from (bearing, distance) toward another in small steps; where the walker ends up.
function trek(from, to, start) {
  let [x, z] = start || at(from[0], from[1]);
  const [tx, tz] = at(to[0], to[1]);
  let y = heightAt(x, z),
    low = y,
    high = y;
  for (let i = 0; i < 2000; i++) {
    const d = Math.hypot(tx - x, tz - z);
    if (d < 0.05) break;
    const k = Math.min(0.2, d) / d;
    ({ x, z, y } = walk(x, z, (tx - x) * k, (tz - z) * k));
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return {
    r: Math.round(Math.hypot(x, z) * 10) / 10,
    deg: Math.round(bearing(x, z)),
    y: Math.round(y * 100) / 100,
    low: Math.round(low * 100) / 100,
    high: Math.round(high * 100) / 100,
  };
}

module.exports = {
  'new homes and handcarts block movement but leave approaches open': () =>
    withGame({}, async game => {
      const issues = await game.evaluate(() => {
        const out = [];
        for (const [x, z] of [...ROWS, ...CARTS]) if (!blocked(x, z)) out.push([x, z]);
        for (const [x, z, yaw, k] of ROWS) {
          const d = k * 0.3907 + 1.1,
            a = x + Math.sin(yaw) * d,
            b = z + Math.cos(yaw) * d;
          const end = route(0, 11, a, b).at(-1);
          if (!end || Math.hypot(end[0] - a, end[1] - b) > 0.01) out.push([x, z]);
        }
        return out;
      });
      eq(issues, [], 'street frontage');
    }),
  'a way found a little at a time is the way found at once, and heeds what is built since': () =>
    withGame({}, async game => {
      const got = await game.evaluate(() => {
        const spots = [at(0, 30), at(40, 27), [0, 11], [15.4, 53.5], [-50.6, -4], at(120, 40)],
          known = () => {
            // What is remembered of the steps from point to point, held against the town itself.
            let wrong = 0;
            const p = i => i * LATTICE.step + LATTICE.off;
            for (let i = -60; i < 60; i += 3)
              for (let j = -60; j < 60; j += 3)
                for (const [di, dj] of [
                  [1, 0],
                  [0, -1],
                  [1, 1],
                  [-1, 1],
                ]) {
                  const is = stepOpen(p(i), p(j), p(i + di), p(j + dj), !!di && !!dj);
                  if (latticeOpen(i, j, di, dj) !== is) wrong++;
                }
            return wrong;
          };
        let off = 0,
          most = 0,
          rests = 0;
        const ways = () => {
          for (const a of spots)
            for (const b of spots) {
              const search = routeSearch(...a, ...b);
              let r = search.next();
              for (; !r.done; r = search.next()) {
                most = Math.max(most, r.value);
                rests++;
              }
              if (JSON.stringify(r.value) !== JSON.stringify(route(...a, ...b))) off++;
            }
        };
        ways();
        const before = known(),
          was = route(0, 11, 0, 25);
        BUILT.push({ x: 0, z: 18, turn: 0.4, hw: 3, hd: 2 });
        ways();
        const now = route(0, 11, 0, 25);
        return {
          off,
          before,
          after: known(),
          round: JSON.stringify(was) !== JSON.stringify(now) && now.length > 1,
          through: now.some((p, i) => !clear(...(now[i - 1] || [0, 11]), ...p)),
          most,
          rests: rests > 1000,
        };
      });
      eq(
        got,
        { off: 0, before: 0, after: 0, round: true, through: false, most: 32, rests: true },
        'ways',
      );
    }),
  'the stairs lead up to the terrace and the College and down to the quay': () =>
    withGame({}, async game => {
      const got = await game.evaluate(trek => {
        WHOLE.on = true;
        const go = eval(`(${trek})`);
        // The foot of the College's stair, and a little way up its close.
        const s = STAIRS.find(s => s.name === 'College Steps'),
          foot = [s.x + s.dx * (s.len + 1), s.z + s.dz * (s.len + 1)];
        // Each from the square's edge, past the fountain, its lamps and the stalls.
        return {
          grand: go([0, 12], [0, 40]).y,
          church: go([42, 14], [42, 40]).y,
          quay: go([88, 18], [88, 80]).y,
          college: go(null, [COLLEGE.deg, COLLEGE.r], foot).y,
          down: go([0, 40], [0, 12]).y,
        };
      }, trek.toString());
      eq(
        got,
        { grand: 2.4, church: 2.4, quay: -1.6, college: 3.6, down: 0 },
        'heights reached by the stairs',
      );
    }),

  'a level edge stops a walker where there is no stair': () =>
    withGame({}, async game => {
      const got = await game.evaluate(trek => {
        WHOLE.on = true;
        const go = eval(`(${trek})`);
        return {
          // From the square straight north-east at a bearing with no stair: stopped at the
          // terrace's edge, never climbing it.
          terrace: go([20, 18], [20, 40]),
          // From the ground between the terrace and the quay into the quay's side: stopped at
          // its edge.
          quay: go([63.5, 75], [80, 75]),
          // Up from the quay, but not by its steps: stopped at its edge.
          quayUp: go([100, 75], [100, 50]),
        };
      }, trek.toString());
      ok(
        got.terrace.r < 21 && got.terrace.high === 0,
        'stopped below the terrace: ' + got.terrace.r,
      );
      ok(got.quay.deg < 66.5 && got.quay.low === 0, 'stopped above the quay: ' + got.quay.deg);
      ok(got.quayUp.r > 65.9 && got.quayUp.high === -1.6, 'stopped on the quay: ' + got.quayUp.r);
    }),

  'buildings and the canal stop a walker, and the streets stay open': () =>
    withGame({}, async game => {
      const got = await game.evaluate(trek => {
        WHOLE.on = true;
        const go = eval(`(${trek})`),
          mid = (QUAY.canal[0] + QUAY.canal[1]) / 2;
        return {
          fountain: blocked(0, 0),
          // From the terrace's ring road to a spot inside the first house beyond it: stopped
          // at its wall.
          house: go([10, 42], [10, 46.5]).r,
          // Every street, down its middle from the square to past the inner rows.
          streets: SB.streets
            .filter(s => {
              for (let r = 21; r < 33; r += 0.25) if (blocked(...at(s.deg, r))) return true;
              return false;
            })
            .map(s => s.to),
          canal: blocked(...at(80, mid)),
          bridge: blocked(...at(88, mid)),
          // From the quay toward the wall, beside the bridge: stopped at the water.
          swim: go([84, 80], [84, 86]).r,
        };
      }, trek.toString());
      eq(got.fountain, true, 'the fountain is in the way');
      ok(got.house > 44 && got.house < 45.5, 'stopped by the first house: ' + got.house);
      eq(got.streets, [], 'streets blocked');
      eq([got.canal, got.bridge], [true, false], 'the canal is crossed only by the bridge');
      ok(got.swim <= 81, 'stopped at the canal: ' + got.swim);
    }),

  'the town wall keeps walkers in and every stair is walkable': () =>
    withGame({}, async game => {
      const got = await game.evaluate(trek => {
        WHOLE.on = true;
        const go = eval(`(${trek})`);
        // Every stair, from its foot to its top and back: no step higher than a stride.
        const stairs = STAIRS.map(s => {
          const foot = [s.x + s.dx * (s.len + 0.6), s.z + s.dz * (s.len + 0.6)],
            top = [s.x - s.dx * 0.6, s.z - s.dz * 0.6];
          let [x, z] = foot,
            blocked = 0;
          for (let i = 0; i <= 100; i++) {
            const t = i / 100,
              nx = foot[0] + (top[0] - foot[0]) * t,
              nz = foot[1] + (top[1] - foot[1]) * t;
            if (!canStep(x, z, nx, nz)) blocked++;
            [x, z] = [nx, nz];
          }
          return [
            s.name,
            blocked,
            Math.abs(heightAt(...top) - s.top) < 1e-9,
            heightAt(...foot) === s.bottom,
          ];
        });
        return { wall: go([180, 60], [180, 120]).r, stairs };
      }, trek.toString());
      ok(got.wall < 88, 'kept inside the wall: ' + got.wall);
      for (const [name, blocked, top, foot] of got.stairs)
        eq([name, blocked, top, foot], [name, 0, true, true], name);
    }),

  'the back lanes can be walked from end to end': () =>
    withGame({}, async game => {
      const stuck = await game.evaluate(() =>
        [...LANES, { points: RING_ROAD }].flatMap(({ points }, lane) => {
          const line = points === RING_ROAD ? points : laneLine(points),
            bad = [];
          for (let i = 1; i < line.length; i++) {
            const [ax, az] = line[i - 1],
              [bx, bz] = line[i],
              n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1);
            for (let k = 0; k <= n; k++) {
              const x = ax + ((bx - ax) * k) / n,
                z = az + ((bz - az) * k) / n;
              // Leave room on both sides when rounding a bend, even by the new yards.
              const scale = 0.3 / Math.hypot(bx - ax, bz - az);
              for (const d of [0, -scale, scale])
                if (blocked(x - d * (bz - az), z + d * (bx - ax)))
                  bad.push([lane, +x.toFixed(1), +z.toFixed(1)]);
            }
          }
          return bad.slice(0, 1);
        }),
      );
      eq(stuck, [], 'a wall across a lane');
    }),

  'no house, shop, stall or cypress stands inside another, save the shared walls of a terrace':
    () =>
      withGame({}, async game => {
        const hits = await game.evaluate(() => {
          const box = ([x, z, turn], w, d) => {
            const c = Math.cos(turn),
              s = Math.sin(turn);
            return [
              [-w / 2, -d / 2],
              [w / 2, -d / 2],
              [w / 2, d / 2],
              [-w / 2, d / 2],
            ].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]);
          };
          const things = [
            ...PLACES.placed
              .filter(
                ([n]) =>
                  !/^(lamp|bench|tree-square|terrace-wall|stair|pennants)/.test(n) && !HUNG.test(n),
              )
              .map(([n, ...m]) => [n, outline(n, m).corners]),
            ...ROWS.map(r => ['home', box(r, 0.642 * r[3], 0.802 * r[3])]),
            ...CARTS.map(c => ['cart', box(c, 1.7, 3.1)]),
            ...PLACES.lots.map(l => ['lot', box(l, l[3], l[4])]),
          ];
          // How deep two boxes stand in each other (0: clear), along each one's own sides.
          const deep = (a, b) => {
            let least = Infinity;
            for (const q of [a, b])
              for (const [m, n] of [
                [0, 1],
                [0, 3],
              ]) {
                const x = q[n][0] - q[m][0],
                  z = q[n][1] - q[m][1],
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
          // Neighbours in a terrace share a wall: two houses square to each other, side by side.
          const turn = q => Math.atan2(q[1][1] - q[0][1], q[1][0] - q[0][0]),
            home = n => /^ho(us|m)e/.test(n),
            terrace = (n, a, m, b) =>
              home(n) && home(m) && Math.abs(Math.sin(2 * (turn(a) - turn(b)))) < 0.01;
          const out = [];
          things.forEach(([n, a], i) =>
            things.slice(i + 1).forEach(([m, b]) => {
              // (roofs may touch, and the Town Hall's wide eaves reach over the houses behind it)
              const over = deep(a, b);
              // (a flower box, barrel or bush stands against a house, under its eaves)
              const under = [n, m].some(q => SMALL.test(q)) && [n, m].some(q => !SMALL.test(q)),
                may =
                  under && !/^(lot|cart)$/.test(m)
                    ? 0.62
                    : n === 'town-hall' || m === 'town-hall'
                      ? 0.9
                      : terrace(n, a, m, b)
                        ? 0.65
                        : 0.25;
              if (over > may) out.push([n, m, +over.toFixed(2), a[0].map(Math.round)]);
            }),
          );
          return out;
        });
        eq(hits, [], 'standing in each other');
      }),

  'a building put up where your champion stands lets them out, and no one in': () =>
    withGame({}, async game => {
      const got = await game.evaluate(() => {
        const [x, z, turn, w, d] = PLACES.lots[0],
          b = { x, z, turn, hw: (w - 1.4) / 2 + 0.35, hd: (d - 1.4) / 2 + 0.35 };
        BUILT.push(b);
        const steps = (x, z, dx, dz) => {
          for (let i = 0; i < 80; i++) ({ x, z } = walk(x, z, dx * 0.2, dz * 0.2));
          return [x, z];
        };
        // Out by its front, by the stick and by a way worked out to the square.
        const fx = Math.sin(turn),
          fz = Math.cos(turn),
          front = [x + fx * (b.hd + 1), z + fz * (b.hd + 1)];
        return {
          inside: blocked(x, z),
          out: blocked(...steps(x, z, fx, fz)),
          way: route(x, z, 0, 11).length > 0,
          // And from its front, back at it: stopped at the wall.
          in: blocked(...steps(...front, -fx, -fz)),
        };
      });
      eq(got, { inside: true, out: false, way: true, in: false }, 'in the new building');
    }),

  'a way round the buildings can be walked to its end, past the tips of their corners': () =>
    withGame({}, async game => {
      const got = await game.evaluate(() => {
        for (const [x, z, turn, w, d] of PLACES.lots)
          BUILT.push({ x, z, turn, hw: (w - 1.4) / 2 + 0.35, hd: (d - 1.4) / 2 + 0.35 });
        // From behind the north-west lots to a door across the square, as js/square3d.js follows
        // a way: from three yards there, each at two frame rates.
        const door = placeDoor(placeSpots(S.plots)[1]);
        const from = [
          [-19.6, -20.5],
          [-26, -21],
          [-22, -14.5],
        ];
        const walks = from.flatMap(f => [0.075, 0.225].map(sp => [...f, sp]));
        return walks.filter(([x0, z0, sp]) => {
          let x = x0,
            z = z0;
          const path = route(x, z, door.x, door.z);
          for (let i = 0; i < 5000 && path.length; i++) {
            const [tx, tz] = path[0],
              d = Math.hypot(tx - x, tz - z),
              k = Math.min(d, sp) / d;
            if (d < 0.12) path.shift();
            else ({ x, z } = walk(x, z, (tx - x) * k, (tz - z) * k));
          }
          return Math.hypot(door.x - x, door.z - z) >= 0.2;
        });
      });
      eq(got, [], 'stuck on the way');
    }),
  'what is built on the lots blocks walking by the rules alone: no picture needed': () =>
    withGame({}, async game => {
      const got = await game.evaluate(() => {
        const [x, z, , w, d] = PLACES.lots[1],
          gate = at(PORTAL.deg, PORTAL.r),
          round = v => Math.round(v * 100) / 100;
        // A farm on the second lot, and a smithy on the third: the smithy stands in Stonebridge's
        // own blacksmith, so its lot stays bare.
        standing([null, { k: 'farm' }, { k: 'smithy' }]);
        const one = [BUILT.length, STAKED.slice(0, 4), !!builtAt(x, z), !!builtAt(...gate)],
          box = BUILT[0];
        standing([]);
        return [
          one,
          [round(box.hw - (w - LOT_MARGIN) / 2), round(box.hd - (d - LOT_MARGIN) / 2)],
          [BUILT.length, !!builtAt(x, z), !!builtAt(...gate)],
        ];
      });
      eq(
        got,
        [
          [2, [true, false, false, true], true, true],
          [0.35, 0.35],
          [1, false, true],
        ],
        'the farm and the portal; then the portal alone',
      );
    }),
};
