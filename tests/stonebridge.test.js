// Stonebridge's layout and walking it (js/stonebridge.js): the stairs are the only way between
// heights, a level's edge stops a walker, buildings and the canal are in the way, and nothing
// leaves through the town wall.
const { withPage, eq, ok } = require('./lib');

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
  'the stairs lead up to the terrace and the College and down to the quay': () =>
    withPage({}, async page => {
      const got = await page.evaluate(trek => {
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
    withPage({}, async page => {
      const got = await page.evaluate(trek => {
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
    withPage({}, async page => {
      const got = await page.evaluate(trek => {
        const go = eval(`(${trek})`),
          mid = (QUAY.canal[0] + QUAY.canal[1]) / 2;
        return {
          fountain: blocked(0, 0),
          // From the terrace's ring road to a spot inside the first house beyond it: stopped
          // at its wall.
          house: go([20, 42], [20, 46.5]).r,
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
    withPage({}, async page => {
      const got = await page.evaluate(trek => {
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

  // Working out a way must not freeze the phone (one to The Inn once took ten seconds).
  'every place and favourite corner can be walked to, and the way is found quickly': () =>
    withPage({}, async page => {
      const bad = await page.evaluate(() => {
        const out = [],
          to = Object.entries(placeSpots(Array(8).fill(null))).map(([k, s]) => {
            const d = placeDoor(s);
            return [k, d.x, d.z];
          });
        for (const [who, spot] of Object.entries(HAUNTS)) to.push([who, ...at(...spot)]);
        for (const [k, x, z] of to) {
          const t = performance.now(),
            end = route(-3, 11, x, z).at(-1),
            ms = performance.now() - t;
          if (blocked(x, z)) out.push(k + ' is inside something solid');
          else if (!end || Math.hypot(end[0] - x, end[1] - z) > 0.01) out.push('no way to ' + k);
          if (ms > 1000) out.push(k + ' took ' + Math.round(ms) + ' ms');
        }
        return out;
      });
      eq(bad, [], 'ways');
    }),

  'a building put up where your champion stands lets them out, and no one in': () =>
    withPage({}, async page => {
      const got = await page.evaluate(() => {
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
    withPage({}, async page => {
      const got = await page.evaluate(() => {
        for (const [x, z, turn, w, d] of PLACES.lots)
          BUILT.push({ x, z, turn, hw: (w - 1.4) / 2 + 0.35, hd: (d - 1.4) / 2 + 0.35 });
        // From behind the north-west lots into the square, as js/square3d.js follows a way: at
        // two frame rates.
        const door = placeDoor(placeSpots(S.plots)[1]);
        return [0.075, 0.225].map(sp => {
          let x = -19.13,
            z = -24.01;
          const path = route(x, z, door.x, door.z);
          for (let i = 0; i < 5000 && path.length; i++) {
            const [tx, tz] = path[0],
              d = Math.hypot(tx - x, tz - z),
              k = Math.min(d, sp) / d;
            if (d < 0.12) path.shift();
            else ({ x, z } = walk(x, z, (tx - x) * k, (tz - z) * k));
          }
          return Math.hypot(door.x - x, door.z - z) < 0.2;
        });
      });
      eq(got, [true, true], 'arrived');
    }),
};
