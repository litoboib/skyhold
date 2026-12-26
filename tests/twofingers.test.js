// Two fingers on the screen, neither of them on the stick (that is tests/stickhold.test.js): the browser
// makes no click of either, so the game makes them itself (js/stick.js).
const { withPage, newGame, eq, ok } = require('./lib');
const phone = { seed: 'fingers', viewport: { width: 844, height: 390 }, touch: true };

// A trip into the Mist led by hand, nobody else about, the whole party ready to cast.
function start() {
  SET.t3d = false;
  S.heroAsked = true;
  UI.busy = false;
  S.res.food = 90;
  startDungeon(1, { fed: 7 });
  R.mist.hunt = R.mist.rollAt = 1e9;
  byItself(R, false);
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  R.units.forEach(u => Object.assign(u, { mp: 999, mmax: 999 }));
  raidSelect(R.units.find(u => u.beh === 'tank'));
  raidHud();
}
async function hands(page) {
  const input = await page.context().newCDPSession(page),
    touch = (type, ...touchPoints) => input.send('Input.dispatchTouchEvent', { type, touchPoints }),
    at = (q, id) =>
      page.evaluate(
        ([q, id]) => {
          const r = document.querySelector(q).getBoundingClientRect();
          return { x: r.x + r.width / 2, y: r.y + r.height / 2, id };
        },
        [q, id],
      );
  return {
    touch,
    at,
    // Touches that say when they happened, ms after the first: a busy machine sends them further apart
    // than fingers move, and a finger down for 0.4 s on a skill is a look at its reach, not a tap.
    timed() {
      const from = Date.now() / 1000;
      return (ms, type, ...touchPoints) =>
        input.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: from + ms / 1000 });
    },
    // One finger lands on a, and while it is there another taps b.
    async both(a, b, held = 0) {
      const A = await at(a, 0),
        B = await at(b, 1);
      await touch('touchStart', A);
      if (held) await page.waitForTimeout(held);
      await touch('touchStart', A, B);
      await touch('touchEnd', B);
      await touch('touchEnd', A);
    },
  };
}
const inMist = fn => () =>
  withPage(phone, async page => {
    await newGame(page, 2);
    await page.evaluate(start);
    await fn(page, await hands(page));
  });

module.exports = {
  'a finger held on a skill keeps no other tap from counting, and casts nothing itself': inMist(
    async (page, { both }) => {
      const n = await page.evaluate(() => R.units.findIndex(u => u !== R.lead));
      await both('.rwb[data-ra="t:taunt"], .rwb.s2', `[data-ru="${n}"]`, 600);
      await page.waitForFunction(n => R.lead === R.units[n], n, { timeout: 60000 });
      await both('.rwb.s0', '#rpack', 600);
      await page.waitForFunction(() => packIsOpen(), null, { timeout: 60000 });
      eq(await page.evaluate(() => R.units.every(u => u.mp >= 999)), true, 'nobody cast');
    },
  ),
  'two quick taps that overlap both count': inMist(async (page, { both }) => {
    await page.evaluate(() => {
      // (Somebody for the big button to go for: with nobody near it swings, as the thumb lands.)
      const g = R.gobs[0];
      Object.assign(g, {
        x: R.lead.x + 120,
        y: R.lead.y,
        spawnAt: 0,
        spd: 0,
        atk: 0,
        hp: 1e6,
        max: 1e6,
      });
      R.fog.vis.fill(1);
      if (!buttonFoe(R.lead)) throw new Error('nobody in reach');
      window.taps = [];
      byId('rwheel').addEventListener('click', e =>
        window.taps.push(e.target.closest('button').className.split(' ')[1]),
      );
    });
    await both('.rwb.big', '.rwb.s0');
    await page.waitForFunction(() => window.taps.length === 2, null, { timeout: 60000 });
    eq(await page.evaluate(() => window.taps), ['s0', 'big']);
  }),
  'with nobody near, a quick tap on the big button is one swing, and one that overlaps it counts too':
    inMist(async (page, { both }) => {
      await page.evaluate(() => {
        window.taps = [];
        window.swings = 0;
        byId('rwheel').addEventListener('click', e =>
          window.taps.push(e.target.closest('button').className.split(' ')[1]),
        );
        on('sound', k => k === 'swing' && window.swings++);
      });
      await both('.rwb.big', '.rwb.s0');
      await page.waitForFunction(() => window.taps.length && window.swings && !R.fire);
      const t = await page.evaluate(() => R.t);
      await page.waitForFunction(t => R.t > t + 2 * RAID.atkCd.tank, t);
      eq(await page.evaluate(() => [window.taps, window.swings]), [['s0'], 1]);
    }),
  'a skill tapped before the finger that drinks a potion has lifted is still cast': inMist(
    async (page, { timed, at }) => {
      await page.evaluate(() => {
        const u = R.lead;
        u.c.inv.fill(null);
        u.c.inv[0] = { k: 'potion', q: 2 };
        Object.assign(u, { hp: 5, bagCd: 0, ccd: 0 });
        raidHud();
      });
      const A = await at('.rwb.pot[data-rb]', 0),
        B = await at('.rwb[data-ra="w:wall"]', 1);
      const touch = timed();
      await touch(0, 'touchStart', A);
      await touch(60, 'touchStart', A, B);
      await touch(120, 'touchEnd', A);
      // (Drunk: the count on its button is another, and the wheel was drawn anew.)
      await page.waitForFunction(() => R.lead.c.inv[0].q === 1, null, { timeout: 60000 });
      await touch(180, 'touchEnd', B);
      await page.waitForFunction(() => R.lead.wall > 0, null, { timeout: 60000 });
    },
  ),
  'another finger’s tap does not swing an ability that is still being aimed': inMist(
    async (page, { touch, at }) => {
      const sweep = '.rwb[data-ra="c:sweep"]',
        aimed = () => page.evaluate(() => [!!R.pv?.aim, !R.lead.ccd]);
      const A = await at(sweep, 0),
        B = await at('.rwb.big', 1);
      await touch('touchStart', A);
      ok((await aimed())[0], 'aiming');
      await touch('touchStart', A, B);
      await touch('touchEnd', B);
      eq(await aimed(), [true, true], 'still aiming, nothing cast');
      await touch('touchEnd', A);
      await page.waitForFunction(() => R.lead.ccd > 0, null, { timeout: 60000 });
    },
  ),
  'while the thumb steers, a tap on the map counts, and a double tap on Camp makes one camp':
    inMist(async (page, { touch, at }) => {
      const thumb = { x: 160, y: 290, id: 0 };
      await touch('touchStart', { x: 120, y: 290, id: 0 });
      await touch('touchMove', thumb);
      await page.waitForFunction(() => !!R.dest);
      // (The view has come to rest: the tap lands where the champion is drawn.)
      await page.evaluate(() => (R.speed = 0));
      await page.waitForFunction(
        () => {
          const v = [R.vp.ox, R.vp.oy, R.vp.sc].map(n => n.toFixed(2)).join();
          window.still = v === window.view ? (window.still || 0) + 1 : 0;
          window.view = v;
          return window.still > 8;
        },
        null,
        { timeout: 60000 },
      );
      const other = await page.evaluate(() => {
          const u = R.units.find(u => u !== R.lead),
            v = R.vp,
            r = byId('rcv').getBoundingClientRect();
          // (Well apart from everyone else.)
          u.x = R.lead.x + 90;
          u.y = R.lead.y;
          window.other = u;
          return {
            x: r.x + ((u.x - v.ox) * v.sc) / v.dpr,
            y: r.y + ((u.y - v.oy) * v.sc) / v.dpr,
            id: 1,
          };
        }),
        tap = f => Promise.all([touch('touchStart', thumb, f), touch('touchEnd', f)]);
      await tap(other);
      await page.waitForFunction(() => R.lead === window.other, null, { timeout: 60000 });
      await page.evaluate(() => {
        R.speed = 1;
        R.mist.kits = 2;
        R.units.forEach(u => (u.calm = 99));
        raidHud();
      });
      const camp = await at('#rcamp', 1);
      // (Sent in one go, and the phone busy meanwhile: it hears of both taps late, one well after the other.)
      await page.evaluate(() => {
        byId('rcamp').addEventListener('click', () => {
          const until = performance.now() + 700;
          while (performance.now() < until);
        });
      });
      await Promise.all([tap(camp), tap(camp)]);
      await touch('touchEnd', thumb);
      await page.waitForTimeout(300);
      eq(await page.evaluate(() => [!!R.mist.sleepUntil, R.mist.kits]), [true, 1], 'asleep');
    }),
};
