// How blows read in a battle (js/hitfx.js): numbers keep clear of each other, and with Animations
// off nothing flashes, shakes or flies.
const { withPage, newGame, eq, ok } = require('./lib');

// A battle on the flat map that stands still, two monsters beside the leader.
async function still(page) {
  await newGame(page, 4);
  await page.evaluate(() => {
    SET.t3d = false;
    fight(1);
    cancelAnimationFrame(R.raf);
    R.txt = [];
    R.fx = [];
    const L = R.lead || R.units[0];
    R.gobs.forEach((g, i) => {
      if (i > 1) g.spawnAt = Infinity;
      else Object.assign(g, { x: L.x - 30 + i * 60, y: L.y - 40, hp: 1e6, max: 1e6 });
    });
  });
}

module.exports = {
  'numbers that come at once do not cover each other, and each keeps its place': () =>
    withPage({ seed: 'numbers' }, async page => {
      await still(page);
      const [n, covered, moved] = await page.evaluate(() => {
        for (let i = 0; i < 6; i++) raidHurtGob(R.gobs[0], 5 + 3 * i, R.units[0], '');
        const cv = document.createElement('canvas').getContext('2d');
        let at = [];
        cv.drawImage = (pic, x, y, w, h) => at.push({ x, y, w, h });
        const show = () => {
          at = [];
          hitNumbers(cv, t => t, 12);
          return at;
        };
        const a = show(),
          b = show();
        let covered = 0;
        // (the letters themselves: a picture has a little air round them)
        a.forEach((p, i) =>
          a.slice(i + 1).forEach(q => {
            if (Math.abs(p.x + p.w / 2 - q.x - q.w / 2) < (p.w + q.w) * 0.3)
              covered += Number(Math.abs(p.y + p.h / 2 - q.y - q.h / 2) < (p.h + q.h) * 0.25);
          }),
        );
        return [a.length, covered, JSON.stringify(a) !== JSON.stringify(b)];
      });
      eq([n, covered, moved], [6, 0, false], 'six numbers side by side');
    }),
  'with Animations off a blow does not flash, shake or fly, and still shows its number': () =>
    withPage({ seed: 'calm-blows' }, async page => {
      await still(page);
      const seen = await page.evaluate(() =>
        [true, false].map(anim => {
          SET.anim = anim;
          R.parts = [];
          R.shake = 0;
          R.txt = [];
          const g = R.gobs[0],
            u = R.units[0];
          raidHurtGob(g, 9, u, 'crit');
          raidHurtUnit(u, u.max * 0.4 + u.def, g, '');
          emit('fx', 'slam', u.x, u.y, 40);
          const jolt = fxJolt(),
            off = fxOffset(g);
          raidDraw();
          return [
            R.parts.length > 0,
            !!(jolt.x || jolt.y),
            !!(off.x || off.y),
            hitFlash(g) > 0,
            R.txt.length,
          ];
        }),
      );
      eq(seen[0], [true, true, true, true, 2], 'with animations');
      eq(seen[1], [false, false, false, false, 2], 'without');
    }),
  'every skill draws its own mark, in both views and with Animations off': () =>
    withPage({ seed: 'marks' }, async page => {
      await still(page);
      const same = await page.evaluate(() => {
        const cv = document.createElement('canvas');
        cv.width = cv.height = 200;
        const x = cv.getContext('2d'),
          flat = (px, h, py) => ({ x: px, y: py - h * 12 }),
          kinds = [
            { as: 'cleave', t: 0.15 },
            { as: 'volley', t: 0.2 },
            { as: 'rend', t: 0.2 },
            { as: 'taunt', t: 0.3 },
            { as: 'Fury', t: 0.3 },
            { as: 'Hex', foe: true, t: 0.3 },
            ...['fire', 'water', 'earth', 'wind', 'lightning'].map(el => ({
              as: 'spell',
              el,
              t: 0.2,
            })),
          ],
          same = [];
        for (const anim of [true, false]) {
          SET.anim = anim;
          const seen = new Map();
          for (const k of kinds) {
            x.clearRect(0, 0, 200, 200);
            // (one colour for all: they must differ by shape)
            const f = { k: 'ring', x: 100, y: 100, r: 60, col: '#ffffff', ...k };
            ringMark(x, f);
            fallMarks(x, f, flat);
            const d = x.getImageData(0, 0, 200, 200).data;
            let shape = '';
            for (let i = 3; i < d.length; i += 4) shape += d[i] > 40 ? 1 : 0;
            const name = k.el || k.as;
            if (!shape.includes('1')) same.push(name + ' draws nothing');
            if (seen.has(shape)) same.push(name + ' looks like ' + seen.get(shape));
            seen.set(shape, name);
          }
        }
        return same;
      });
      ok(!same.length, same.join(', '));
    }),
};
