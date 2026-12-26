// The edge of the town as it is drawn today (DRAWN in js/stonebridgeground.js): nobody walks off the
// drawn ground, nobody bumps into something that is not drawn, and every place stays in reach.
const { withGame, eq, ok } = require('./lib');

// These work inside the game. seen(): every square that can be walked to from the square, a
// quarter step across, as [x, z]. gap(x, z): how far a point is from the nearest thing the game
// draws there (a placed model's outline, a corner stake of an empty lot, a grass bank or a
// signpost; 0 inside it).
/* global seen, gap */
const town = fn =>
  withGame({}, async game => {
    await game.evaluate(() => {
      window.seen = () => {
        const C = 0.25,
          key = (i, j) => i + ',' + j,
          done = new Set([key(0, 44)]),
          todo = [[0, 44]],
          out = [];
        while (todo.length) {
          const [i, j] = todo.pop();
          out.push([i * C, j * C]);
          for (const [a, b] of [
            [i + 1, j],
            [i - 1, j],
            [i, j + 1],
            [i, j - 1],
          ])
            if (!done.has(key(a, b)) && canStep(i * C, j * C, a * C, b * C)) {
              done.add(key(a, b));
              todo.push([a, b]);
            }
        }
        return out;
      };
      const boxes = PLACES.placed.map(([n, ...m]) => outline(n, m).corners);
      // The grass banks, a short piece at a time, and the posts of the hanging signs.
      for (const b of BANKS)
        for (const run of b.runs)
          for (let r = run[0]; r < run.at(-2); r += 0.5) {
            const w = bankWide(run, r);
            if (w)
              boxes.push(
                [
                  [r, 0],
                  [r + 0.5, 0],
                  [r + 0.5, w],
                  [r, w],
                ].map(p => bankAt(b, ...p)),
              );
          }
      for (const [x, z, turn, w, d] of GARDENS) {
        const c = Math.cos(turn),
          s = Math.sin(turn);
        boxes.push(
          [
            [-w, -d],
            [w, -d],
            [w, d],
            [-w, d],
          ].map(([u, v]) => [x + (u * c + v * s) / 2, z + (v * c - u * s) / 2]),
        );
      }
      for (const [x, z] of SIGNPOSTS)
        boxes.push(
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([a, b]) => [x + a * 0.15, z + b * 0.15]),
        );
      // Include the rotated footprints of the extra models, without walk padding.
      for (const [x, z, yaw, k] of [...ROWS, ...CARTS]) {
        const w = k ? 0.321 * k : 0.85,
          d = k ? 0.401 * k : 1.55,
          c = Math.cos(yaw),
          s = Math.sin(yaw);
        boxes.push(
          [
            [-w, -d],
            [w, -d],
            [w, d],
            [-w, d],
          ].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]),
        );
      }
      for (const [x, z, turn, w, d] of PLACES.lots)
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
          const [p, q] = [(a * w) / 2, (b * d) / 2],
            sx = x + p * Math.cos(turn) + q * Math.sin(turn),
            sz = z - p * Math.sin(turn) + q * Math.cos(turn);
          boxes.push([
            [sx, sz],
            [sx + 0.01, sz],
            [sx + 0.01, sz + 0.01],
            [sx, sz + 0.01],
          ]);
        }
      window.gap = (x, z) =>
        Math.min(
          ...boxes.map(c => {
            const side = c.map(([ax, az], k) => {
              const [bx, bz] = c[(k + 1) % 4];
              return Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
            });
            if (side.every(s => s >= 0) || side.every(s => s <= 0)) return 0;
            return Math.min(
              ...c.map(([ax, az], k) => {
                const [bx, bz] = c[(k + 1) % 4],
                  l = (bx - ax) ** 2 + (bz - az) ** 2,
                  t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l));
                return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z);
              }),
            );
          }),
        );
    });
    await fn(game);
  });

module.exports = {
  'houses, lamps and benches sit on the playable terrain at the terrace and garden': () =>
    town(async game => {
      const bad = await game.evaluate(() =>
        PLACES.placed.filter(([name, ...m]) => {
          if (!/^(house-|lamp|bench)/.test(name)) return false;
          const base = m[10] + m[4] * PLACES.models[name].box[1];
          return Math.abs(base - heightAt(m[9], m[11])) > 0.04;
        }),
      );
      eq(bad, [], 'mismatched elevations');
    }),

  'the barred gates and all the stone between block travel in both directions': () =>
    town(async game => {
      const holes = await game.evaluate(() => {
        const bad = [];
        const radius = DRAWN[0].r - 1;
        for (let deg = 0; deg < 360; deg += 0.5) {
          const [x, z] = at(deg, radius - 0.02),
            [a, b] = at(deg, radius + 0.02);
          if (
            !blocked(a, b) ||
            canStep(x, z, a, b) ||
            canStep(a, b, x, z) ||
            clear(x, z, a, b) ||
            clear(a, b, x, z)
          )
            bad.push(deg);
        }
        return bad;
      });
      eq(holes, [], 'open bearings');
    }),

  'all six houses and six handcarts stay inside the district and block their full footprints': () =>
    town(async game => {
      const issues = await game.evaluate(() => {
        const bad = [];
        for (const [x, z, yaw, k] of [...ROWS, ...CARTS]) {
          const w = k ? 0.321 * k : 0.85,
            d = k ? 0.401 * k : 1.55,
            c = Math.cos(yaw),
            s = Math.sin(yaw);
          for (const a of [-w, 0, w])
            for (const b of [-d, 0, d]) {
              const px = x + a * c + b * s,
                pz = z - a * s + b * c;
              if (Math.hypot(px, pz) > 57 || !blocked(px, pz)) bad.push([px, pz]);
            }
        }
        return [ROWS.length, CARTS.length, bad];
      });
      eq(issues, [6, 6, []], 'count, edge and solid corners');
    }),

  'nobody can walk off the drawn ground, and every street goes right up to its edge': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        const all = seen(),
          far = all.reduce((most, [x, z]) => Math.max(most, Math.hypot(x, z)), 0);
        // Straight out from the square at each bearing with the stick, in the steps of a slow
        // phone (0.45), then along the edge both ways: still inside.
        let out = 0;
        for (let deg = 0; deg < 360; deg += 3) {
          for (const turn of [-60, 0, 60]) {
            let [x, z] = at(deg, 51);
            if (blocked(x, z)) continue;
            const [dx, dz] = at(deg + turn, 0.45);
            for (let i = 0; i < 120; i++) ({ x, z } = walk(x, z, dx, dz));
            out = Math.max(out, Math.hypot(x, z));
          }
        }
        // Down the middle of the South Gate and West Gate streets, from the ring road.
        const ends = [180, 272].map(deg => {
          let [x, z] = at(deg, 42);
          const [dx, dz] = at(deg, 0.1);
          for (let i = 0; i < 400; i++) ({ x, z } = walk(x, z, dx, dz));
          return Math.hypot(x, z);
        });
        return { squares: all.length, far, out, ends, drawn: DRAWN[0].r };
      });
      ok(r.squares > 100000, 'the district is open: ' + r.squares);
      ok(r.far <= r.drawn - 1, 'the furthest square: ' + r.far);
      ok(r.out <= r.drawn - 1, 'the furthest with the stick: ' + r.out);
      for (const e of r.ends) ok(e > r.drawn - 1.2, 'a street goes up to the edge: ' + e);
    }),

  'a tap beyond the edge and a way worked out to there stop at the edge': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        const [x, z] = at(180, 60);
        return [
          blocked(x, z),
          clear(...at(180, 50), x, z),
          route(0, 11, ...at(180, 70)).length,
          route(0, 11, x, z).every(p => edgeLeft(...p) > 0),
          route(0, 11, x, z).length > 0,
        ];
      });
      eq(r, [true, false, 0, true, true], 'blocked, not clear, too far, and as near as it gets');
    }),

  'nothing stands in the way that is not drawn': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        // Every solid square a champion can come up against has something drawn at it.
        const open = new Set(seen().map(p => p.join())),
          bad = [];
        for (const p of open) {
          const [x, z] = p.split(',').map(Number);
          for (const [a, b] of [
            [x + 0.25, z],
            [x - 0.25, z],
            [x, z + 0.25],
            [x, z - 0.25],
          ])
            if (blocked(a, b) && edgeLeft(a, b) > 0 && gap(a, b) > 0.75) bad.push([a, b]);
        }
        // What used to be in the way: The Inn's courtyard table and east wing, the stable, the
        // Church, the College, and figures in the square that show the grey box's scale. (A house
        // of the next row was one of them: that row is drawn now, and closes the town's edge.)
        const spots = [
          [12.2, 55.4],
          [22.3, 49.8],
          [7.4, 56],
          [37, -37],
          [-40, -36],
          [-5, 2],
          [4.2, 4.6],
          [-9, 12],
        ];
        return { bad: bad.slice(0, 5), stuck: spots.filter(p => blocked(...p)) };
      });
      eq(r, { bad: [], stuck: [] }, 'solid with nothing drawn there');
    }),

  'every landmark, place, lot and stall can be walked to, empty or built, inside the edge': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        const bad = [],
          farm = { k: 'farm', l: 1, hp: 100, w: [] },
          kinds = ['smithy', 'apoth', 'farm', 'forge', 'barracks', 'workshop', 'tower', 'watch'];
        let inn = 0;
        for (const plots of [
          Array(8).fill(null),
          Array(8).fill(farm),
          kinds.map(k => ({ ...farm, k })),
        ]) {
          BUILT.length = 0;
          const spots = placeSpots(plots),
            [px, pz] = at(PORTAL.deg, PORTAL.r);
          // What the town view puts there (js/square3dplaces.js).
          BUILT.push({ x: px, z: pz, turn: Math.atan2(-px, -pz) + PORTAL.turn, hw: 1.9, hd: 0.9 });
          plots.forEach((p, i) => {
            STAKED[i] = !p;
            if (!p || spots[i].model) return;
            const [x, z, turn, w, d] = PLACES.lots[i];
            BUILT.push({ x, z, turn, hw: (w - 1.4) / 2 + 0.35, hd: (d - 1.4) / 2 + 0.35 });
          });
          if (new Set(LANDMARKS.map(l => l.key)).size !== 16) bad.push('missing landmarks');
          for (const { key, door } of LANDMARKS) {
            let x = 0,
              z = 11;
            for (const [nx, nz] of route(x, z, ...door)) {
              if (!clear(x, z, nx, nz)) bad.push('blocked path to ' + key);
              x = nx;
              z = nz;
            }
            if (blocked(...door) || !(Math.hypot(x - door[0], z - door[1]) < 0.01))
              bad.push('no way to ' + key);
          }
          const doors = Object.entries(spots).map(([k, s]) => [k, placeDoor(s)]);
          for (const [n, ...m] of PLACES.placed)
            if (/^(market-stall|notice-board|tavern|bank)/.test(n))
              doors.push([n, placeDoor({ model: n, m, at: [0, 0] })]);
          for (const [k, d] of doors) {
            const way = route(0, 11, d.x, d.z),
              [ex, ez] = way.at(-1) || [NaN, NaN];
            if (!(Math.hypot(ex - d.x, ez - d.z) < 0.01)) bad.push('no way to ' + k);
            if (way.some(p => edgeLeft(...p) <= 0)) bad.push('over the edge to ' + k);
            // And back again.
            if (!route(d.x, d.z, 0, 11).length) bad.push('no way back from ' + k);
            if (k === 'chamber') inn = Math.hypot(d.x, d.z);
          }
        }
        return { bad, inn };
      });
      eq(r.bad, [], 'places out of reach');
      ok(r.inn > 55 && r.inn < 57, 'The Inn’s front door is the furthest: ' + r.inn);
    }),

  'the College stair is not there while the College is not drawn: flat ground to walk over': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        const s = STAIRS.find(s => s.name === 'College Steps'),
          mid = [s.x + (s.dx * s.len) / 2, s.z + (s.dz * s.len) / 2];
        return [
          stairThere(s),
          heightAt(...mid),
          blocked(...mid),
          // Straight across where its high sides stood.
          clear(mid[0] - s.dz * 3, mid[1] + s.dx * 3, mid[0] + s.dz * 3, mid[1] - s.dx * 3),
          PLACES.placed.some(p => p[0] === 'stair-small'),
          heightAt(...at(COLLEGE.deg, 54)),
          heightAt(...at(10, 40)),
        ];
      });
      eq(r, [false, 0, false, true, false, 0, 2.4], 'gone, flat, open, not drawn; the terrace');
    }),

  'the people working and playing in the streets keep clear of every house, on empty and built lots':
    () =>
      town(async game => {
        const bad = await game.evaluate(() => {
          const out = [],
            lots = PLACES.lots;
          for (const [how, plots] of [
            ['empty', lots.map(() => null)],
            ['built', lots.map(() => ({ k: 'farm', l: 1, hp: 100 }))],
          ]) {
            standing(plots);
            for (const [name, [, x, z, dx, dz]] of Object.entries(ROUTES)) {
              // (Someone who has been at the ale sways up to 0.18 to either side.)
              const r = Math.hypot(dx, dz);
              for (let i = 0; i <= 40; i++)
                for (const s of [-0.2, 0, 0.2])
                  if (blocked(x + (dx * i) / 40 - (dz * s) / r, z + (dz * i) / 40 + (dx * s) / r))
                    out.push([how, name, i]);
            }
            for (const [x, z] of GAMES)
              for (const s of [-1.89, 1.89]) if (blocked(x + s, z)) out.push([how, 'game', x]);
          }
          return out;
        });
        eq(bad, [], 'someone walks into a house');
      }),

  'an empty lot has a stake to walk round at each corner, a built one has not': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        const [x, z, turn, w, d] = PLACES.lots[3],
          c = Math.cos(turn),
          s = Math.sin(turn),
          corners = [
            [-w / 2, -d / 2],
            [w / 2, d / 2],
          ].map(([a, b]) => [x + a * c + b * s, z - a * s + b * c]),
          solid = () => corners.map(p => blocked(...p));
        const empty = solid();
        STAKED[3] = false;
        return [empty, solid()];
      });
      eq(
        r,
        [
          [true, true],
          [false, false],
        ],
        'empty, built',
      );
    }),

  'a part of town drawn later opens the edge there, and only there': () =>
    town(async game => {
      const r = await game.evaluate(() => {
        // As the yard of the Inn Quarter would (docs/proposals/INN_QUARTER.md): a circle round its
        // well, which meets the first one behind The Inn.
        const door = placeDoor(placeSpots(S.plots).chamber),
          yard = [18.7, 62],
          way = () => {
            const end = route(door.x, door.z, ...yard).at(-1);
            return !!end && Math.hypot(end[0] - yard[0], end[1] - yard[1]) < 0.01;
          },
          before = [way(), blocked(...yard)];
        DRAWN.push({ x: 18.7, z: 65.4, r: 14 });
        return [before, [way(), blocked(...yard)], blocked(...at(270, 60)), blocked(18.7, 79)];
      });
      eq(r, [[false, true], [true, false], true, true], 'closed, open, elsewhere, its own edge');
    }),
};
