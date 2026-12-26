// A thumb on the big attack button of a sideways phone, leading a tank with no monster near: they
// swing in front of them, seen on the figure and on the ground, and go on while it is held; the other
// thumb's stick says which way. (The rules: tests/rules/freeswing.test.js.)
/* global T */ // (the field makes them, inside the game)
const { withPage, newGame, eq, ok } = require('./lib'),
  { party } = require('./party');

// A dungeon on open ground led by the tank (T), alone but for one goblin asleep far off.
const field = `(${party})(1, 1, [0, 1, 3]);
  SET.t3d = false;
  S.heroAsked = true;
  UI.busy = false;
  fight(1);
  const m = R.map;
  m.cols = Math.ceil(m.w / DCELL);
  m.rows = Math.ceil(m.h / DCELL);
  m.grid = new Uint8Array(m.cols * m.rows).fill(1);
  m.dcell = new Int16Array(m.cols * m.rows).fill(-1);
  m.doors = [];
  R.speed = 1;
  globalThis.T = R.units.find(u => u.beh === 'tank');
  R.units.forEach(u => u !== T && Object.assign(u, { dead: true, hp: 0, x: 100, y: 100 }));
  Object.assign(T, { x: 600, y: 1000, face: 0, cd: 0, readyStep: 0 });
  raidSelect(T);
  R.gobs = R.gobs.slice(0, 1);
  Object.assign(R.gobs[0], { k: 'goblin', x: 1900, y: 100, hp: 1e6, max: 1e6, atk: 0, def: 0, rng: 0,
    spd: 0, cd: 1e6, agi: -1e3, spawnAt: 0, trick: null, boss: false, aggro: false });
  globalThis.swings = [];
  on('sound', k => k === 'swing' && swings.push(+T.face.toFixed(1)));
  raidHud(true);`;

module.exports = {
  'a tap swings once, a held thumb goes on swinging, and the stick says which way': async () => {
    for (const [width, height] of [
      [640, 360],
      [844, 390],
    ])
      await withPage({ seed: 'swing', viewport: { width, height }, touch: true }, async page => {
        const size = width + 'x' + height;
        await newGame(page, 2);
        await page.evaluate(`{ ${field} }`);
        ok(await page.evaluate(() => presser() === T && !shoots(T)), 'the tank leads');
        const input = await page.context().newCDPSession(page),
          touch = (type, ...touchPoints) =>
            input.send('Input.dispatchTouchEvent', { type, touchPoints }),
          at = async (q, id) =>
            (await page.waitForSelector(q, { state: 'attached' })) &&
            page.evaluate(
              ([q, id]) => {
                const r = document.querySelector(q).getBoundingClientRect();
                return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
              },
              [q, id],
            ),
          swings = () => page.evaluate(() => globalThis.swings);
        const big = await at('#rwheel .rwb.big', 0);
        await page.tap('#rwheel .rwb.big');
        await page.waitForFunction(() => globalThis.swings.length && !R.fire);
        // (Long enough for a second one, had the tap asked for it.)
        const t0 = await page.evaluate(() => R.t);
        await page.waitForFunction(t => R.t > t + 2 * RAID.atkCd.tank, t0);
        eq(await swings(), [0], size + ': one swing, the way they face');
        eq(
          await page.evaluate(() => [T.lgAt > 0, T.order, Math.round(T.x)]),
          [true, null, 600],
          size + ': the figure swung, and stands where it stood',
        );
        // The stick pushed north, then the button held.
        const thumb = await at('#raid .stick-home', 1),
          up = { ...thumb, y: thumb.y - 40 };
        await touch('touchStart', thumb);
        await touch('touchMove', up);
        await touch('touchStart', up, big);
        await page.waitForFunction(() => globalThis.swings.length >= 3);
        eq((await swings()).slice(1, 3), [-1.6, -1.6], size + ': north, again and again');
        ok(await page.evaluate(() => T.y < 960), size + ': walking meanwhile');
        await touch('touchEnd', big);
        await page.waitForFunction(() => !R.fire);
        await touch('touchEnd', up);
      });
  },
};
