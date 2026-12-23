// Stonebridge's layout and walking it (js/stonebridge.js): the stairs are the only way between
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
};
