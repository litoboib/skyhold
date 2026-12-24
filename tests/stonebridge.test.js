// Finding the way in Stonebridge (js/stonebridgeroute.js) to every place and favourite corner
// (js/townsfolk.js), quickly enough for the page not to freeze. Walking itself is checked in
// tests/rules/stonebridge.test.js.
const { withPage, eq } = require('./lib');

module.exports = {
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
};
