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
};
