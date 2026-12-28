// Two thumbs on a sideways phone, leading an Archer through a dungeon: the left on the stick, the
// right holding the big attack button. They walk and shoot at once, the way they faced as the button
// went down; a slide down on the button is still the dash. (The rules: tests/rules/freeshot.test.js.)
/* global A, T, hurt */ // (the field makes them, inside the game)
const { withPage, newGame, eq, ok } = require('./lib'),
  { party } = require('./party');

// A dungeon on open ground led by the Archer (A), who faces east and fights alone. A column of goblins that do
// nothing and cannot be missed stands to the east, so that someone is in line wherever they walk.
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
  globalThis.A = R.units.find(u => u.c.cls === 'Archer');
  // (Alone on the field: the other two have fallen, so every shot is the Archer's.)
  R.units.forEach(u => u !== A && Object.assign(u, { dead: true, hp: 0, x: 100, y: 100 }));
  Object.assign(A, { x: 600, y: 1000, face: 0, cd: 0, readyStep: 0 });
  raidSelect(A);
  R.gobs = R.gobs.slice(0, 12);
  R.gobs.forEach((g, i) => {
    Object.assign(g, { k: 'goblin', x: 740, y: 1040 - i * 26, hp: 1e6, max: 1e6, atk: 0, def: 0,
      rng: 0, spd: 0, cd: 1e6, agi: -1e3, spawnAt: 0, trick: null, boss: false });
    raidWake(g);
  });
  R.fog.vis.fill(1);
  globalThis.hurt = () => R.gobs.reduce((n, g) => n + Math.round((g.max - g.hp) * 10), 0);
  raidHud(true);`;
const sizes = [
  [640, 360],
  [844, 390],
];
const onPhones = fn => async () => {
  for (const [width, height] of sizes)
    await withPage({ seed: 'shoot', viewport: { width, height }, touch: true }, async page => {
      await newGame(page, 2);
      await page.evaluate(`{ ${field} }`);
      ok(await page.evaluate(() => R.lead === A && aimsOwn(A)), 'the Archer leads, and aims');
      // (The fight is under way: its start would stop a walk, as an ambush does.)
      await page.waitForFunction(() => R.fightWas);
      const input = await page.context().newCDPSession(page),
        touch = (type, ...touchPoints) =>
          input.send('Input.dispatchTouchEvent', { type, touchPoints }),
        // (Once it is drawn: the stick and the wheel come with the battle's next picture.)
        at = async (q, id) =>
          (await page.waitForSelector(q, { state: 'attached' })) &&
          page.evaluate(
            ([q, id]) => {
              const r = document.querySelector(q).getBoundingClientRect();
              return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
            },
            [q, id],
          );
      await fn(page, { touch, at }, width + 'x' + height);
    });
};

module.exports = {
  'one thumb walks them and the other holds the button: they shoot and walk by turns': onPhones(
    async (page, { touch, at }, size) => {
      const thumb = await at('#raid .stick-home', 1),
        up = { ...thumb, y: thumb.y - 40 },
        big = await at('#rwheel .rwb.big', 0);
      // The button first: they turn to the goblins the party fights, east. Then the stick leads them north.
      await touch('touchStart', big);
      await touch('touchStart', big, thumb);
      await touch('touchMove', big, up);
      // Both thumbs are down: they go north, and the goblins to the east are hit again and again.
      await page.waitForFunction(() => 1000 - A.y > 60 && R.fire?.held);
      const first = await page.evaluate(() => [hurt(), A.y]);
      ok(first[0] > 0, size + ': a shot has landed while they walk');
      await page.waitForFunction(([was, y]) => hurt() > was && A.y < y - 40, first);
      eq(
        // (They look back at what the party fights as they go: how far south of east that is
        // by now depends on how far they have walked, so it is measured, not assumed.)
        await page.evaluate(() => {
          const foe = partyFoe(A),
            to = foe ? Math.atan2(foe.y - A.y, foe.x - A.x) : R.fire.a,
            off = Math.abs(Math.atan2(Math.sin(A.face - to), Math.cos(A.face - to)));
          return [A.order, A.face === R.fire.a && off < 0.5];
        }),
        [null, true],
        size + ': no monster is theirs to chase, and they look down their aim',
      );
      // The button let go: no more shots, though the stick still walks them.
      await touch('touchEnd', big);
      await page.waitForFunction(() => !R.fire);
      const then = await page.evaluate(() => [hurt(), A.y]);
      await page.waitForFunction(y => A.y < y - 40, then[1]);
      eq(
        await page.evaluate(() => hurt()),
        then[0],
        size + ': nothing shot once the button is let go',
      );
      await touch('touchEnd', up);
    },
  ),

  'the stick only walks: a tank who swings beside a goblin walks on past it': onPhones(
    async (page, { touch, at }, size) => {
      await page.evaluate(() => {
        // The tank leads instead, with a goblin close by on either side of the way north.
        const T = R.units.find(u => u.beh === 'tank');
        Object.assign(T, { dead: false, hp: T.max, x: 600, y: 1000, cd: 0, order: null });
        Object.assign(A, { dead: true, hp: 0, x: 100, y: 100 });
        raidSelect(T);
        R.gobs.forEach((g, i) =>
          Object.assign(g, { x: 600 + (i % 2 ? 17 : -17), y: 985 - i * 20 }),
        );
        window.T = T;
        raidHud(true);
      });
      ok(await page.evaluate(() => R.lead === T && !aimsOwn(T)), size + ': the tank leads');
      const thumb = await at('#raid .stick-home', 1),
        up = { ...thumb, y: thumb.y - 40 },
        big = await at('#rwheel .rwb.big', 0);
      await touch('touchStart', big);
      await page.waitForFunction(() => R.fire?.held && hurt() > 0);
      await touch('touchStart', big, thumb);
      await touch('touchMove', big, up);
      await page.waitForFunction(() => T.y < 900 || T.order);
      await touch('touchEnd', big);
      await page.waitForFunction(() => T.y < 820 || T.order);
      eq(await page.evaluate(() => T.order?.k || ''), '', size + ': nobody sent them at a goblin');
      await touch('touchEnd', up);
    },
  ),

  'a tap on the button is one shot, and a slide down on it is still the dash': onPhones(
    async (page, { touch, at }, size) => {
      const big = await at('#rwheel .rwb.big', 0);
      await page.tap('#rwheel .rwb.big');
      await page.waitForFunction(() => hurt() > 0 && !R.fire);
      const one = await page.evaluate(() => hurt());
      // (Long enough for a second shot, had the tap asked for one, or sent them after a monster.)
      await page.waitForFunction(
        t => R.t > t + 2 * RAID.atkCd.ranged,
        await page.evaluate(() => R.t),
      );
      eq(
        await page.evaluate(() => [hurt(), A.order, Math.round(A.x)]),
        [one, null, 600],
        size + ': one shot, and they stand where they stood',
      );
      // The other thumb pushes the stick west; the button's thumb slides down.
      const thumb = await at('#raid .stick-home', 1),
        west = { ...thumb, x: thumb.x - 40 };
      await touch('touchStart', thumb);
      await touch('touchMove', west);
      await touch('touchStart', west, big);
      await touch('touchMove', west, { ...big, y: big.y + 45 });
      await page.waitForFunction(() => A.dash || A.readyStep > R.t);
      await touch('touchEnd', west);
      await touch('touchEnd');
      await page.waitForFunction(() => !A.dash && A.x < 580);
    },
  ),
};
