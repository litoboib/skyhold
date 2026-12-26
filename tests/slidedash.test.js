// Sliding down on the big attack button to dash (js/slidedash.js), with two real touches at once: the
// left thumb on the stick, the right one on the button. The rules of a dash are in tests/rules/dash.test.js.
const { withPage, eq, ok } = require('./lib');
// A battle moves at most 0.05 s for each picture drawn, and a slow machine draws few.
const LONG = 90000;
const phone = { seed: 'slide', viewport: { width: 640, height: 360 }, touch: true },
  STICK = [90, 200];

// A battle on open ground with one monster in reach of the leader, below them to the right, that hurts
// nobody and stands in no way they walk. Notes every dash
// (which way, as it begins), every press that attacks and every order that sends the leader at a monster.
function start({ mist = false, flat = true } = {}) {
  if (flat) SET.t3d = false;
  S.heroAsked = true;
  summon();
  S.res.food = 60;
  if (mist) {
    startDungeon(1, { fed: 7 });
    R.mist.hunt = R.mist.rollAt = 1e9;
    byItself(R, false);
  } else fight(1);
  R.map.grid?.fill(1);
  R.map.doors = [];
  R.map.dcell?.fill(-1);
  R.speed = 1;
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  // In the middle of the map, so that every way is free.
  R.units.forEach((u, i) =>
    Object.assign(u, { x: R.map.w / 2 + i * 30, y: R.map.h / 2, home: null }),
  );
  raidSelect(R.units[0]);
  const u = R.lead;
  Object.assign(R.gobs[0], { x: u.x + 75, y: u.y + 75, spd: 0, atk: 0, hp: 1e6, max: 1e6 });
  Object.assign(R.gobs[0], { spawnAt: 0, aggro: true, cd: 1e9 });
  R.fightWas = true; // (already fighting: a fight that begins halts the march)
  window.dashes = [];
  window.attacks = 0; // presses that begin a swing or a shot
  window.sent = 0;
  let dash = null,
    order = null,
    fire = null;
  Object.defineProperty(R, 'fire', {
    configurable: true,
    get: () => fire,
    set(v) {
      if (v && v !== fire) window.attacks++;
      fire = v;
    },
  });
  Object.defineProperty(u, 'dash', {
    get: () => dash,
    set(v) {
      dash = v;
      if (!v) return;
      window.dashes.push([Math.round(v.x - u.x), Math.round(v.y - u.y)]);
      window.dashFrom = [u.x, u.y]; // (where it began)
    },
  });
  Object.defineProperty(u, 'order', {
    get: () => order,
    set(v) {
      order = v;
      if (v?.k === 'attack') window.sent++;
    },
  });
  raidHud();
}
const noted = page => page.evaluate(() => [window.dashes, window.sent]);

// The two thumbs. Each call moves, lands or lifts one while the other stays as it is.
async function thumbs(page) {
  const input = await page.context().newCDPSession(page),
    down = new Map();
  const send = type =>
    input.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: [...down].map(([id, [x, y]]) => ({ x, y, id })),
    });
  const big = await page.evaluate(() => {
    const r = document.querySelector('#rwheel .rwb.big').getBoundingClientRect();
    return [r.x + r.width / 2, r.y + r.height / 2];
  });
  return {
    big,
    land: (id, at) => (down.set(id, at), send('touchStart')),
    move: (id, at) => (down.set(id, at), send('touchMove')),
    async lift(id) {
      const at = down.get(id);
      down.delete(id);
      await input.send('Input.dispatchTouchEvent', {
        type: 'touchEnd',
        // (The protocol wants the points that are lifted.)
        touchPoints: [{ x: at[0], y: at[1], id }],
      });
    },
    // The right thumb slides down this far, in steps, as a thumb does.
    async slide(far = 40, aside = 0) {
      for (let i = 1; i <= 4; i++)
        await this.move(1, [big[0] + (aside * i) / 4, big[1] + (far * i) / 4]);
    },
  };
}
const dashedOnce = page =>
  page.waitForFunction(() => window.dashes.length === 1, null, { timeout: LONG });

const ways = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// Stick held one way, the other thumb slides down: a dash that way before it lifts, then walking on.
const steered = (way, opts) => () =>
  withPage(phone, async page => {
    await page.evaluate(start, opts);
    if (opts?.flat === false)
      await page.waitForFunction(() => D3 && D3.R === R && T3.ready, null, { timeout: LONG });
    const [dx, dy] = ways[way],
      t = await thumbs(page);
    await t.land(0, STICK);
    await t.move(0, [STICK[0] + dx * 45, STICK[1] + dy * 45]);
    await page.waitForFunction(() => !!R.dest, null, { timeout: LONG });
    await t.land(1, t.big);
    await t.slide();
    await dashedOnce(page);
    // (From where the dash began: a slow machine looks seconds later, by when they have walked
    // on, and a wall may be less than this far beyond.)
    const from = await page.evaluate(() => [...window.dashFrom, scrollY]);
    await t.lift(1);
    // Past the dash itself (65), so on their own feet, the left thumb never having moved.
    await page.waitForFunction(
      ([x, y, dx, dy]) => !R.lead.dash && (R.lead.x - x) * dx + (R.lead.y - y) * dy > 100,
      [from[0], from[1], dx, dy],
      { timeout: LONG },
    );
    await t.lift(0);
    await page.waitForFunction(() => !R.dest);
    eq(await noted(page), [[[dx * 65, dy * 65]], 0], 'dashes, and orders to go at a monster');
    eq(await page.evaluate(() => scrollY), from[2], 'the page stays put');
  });

module.exports = {
  'stick up, thumb down: a dash up, and they walk on': steered('up'),
  'stick down, thumb down: a dash down, and they walk on': steered('down'),
  'stick left, thumb down: a dash left, and they walk on': steered('left'),
  'stick right, thumb down: a dash right, and they walk on': steered('right'),
  'the same in the Mist': steered('left', { mist: true }),
  'the same in 3D': steered('up', { flat: false }),
  'with no stick a slide leaves the nearest monster; a second before the wait ends does nothing':
    () =>
      withPage(phone, async page => {
        await page.evaluate(start);
        const t = await thumbs(page);
        await t.land(1, t.big);
        await t.slide();
        await dashedOnce(page);
        // Still down, on and on: one slide is one dash, however long it is.
        await page.evaluate(() => (R.lead.readyStep = 0));
        await t.move(1, [t.big[0], t.big[1] + 90]);
        await t.move(1, [t.big[0], t.big[1] + 20]);
        await t.lift(1);
        const first = await noted(page),
          [[x, y]] = first[0];
        ok(x < -30 && y < -30 && Math.abs(Math.hypot(x, y) - 65) < 2, `away from it: ${[x, y]}`);
        eq([first[0].length, first[1]], [1, 0], 'the first');
        await page.evaluate(() => {
          R.lead.readyStep = R.t + 1e6;
          raidHud();
        });
        eq(await page.evaluate(() => byId('rwheel').dataset.dash), 'wait', 'the ring shows');
        await t.land(1, t.big);
        await t.slide();
        await page.waitForSelector('.rwb.big.nodash');
        await t.lift(1);
        eq(await noted(page), first, 'the second');
        // Lifted, waited, slid again: the next.
        await page.evaluate(() => {
          R.lead.readyStep = 0;
          raidHud();
        });
        eq(await page.evaluate(() => byId('rwheel').dataset.dash), 'ready', 'the ring goes');
        await t.land(1, t.big);
        await t.slide();
        await t.lift(1);
        eq(
          (await noted(page)).map(n => n.length ?? n),
          [2, 0],
          'the third',
        );
      }),
  'a tap still attacks, with the stick held or not, and a wobble or a sideways slide never dashes':
    () =>
      withPage(phone, async page => {
        await page.evaluate(start);
        const t = await thumbs(page),
          attacks = n => page.waitForFunction(n => window.attacks === n, n, { timeout: LONG });
        await t.land(1, t.big);
        await t.lift(1);
        await attacks(1);
        await t.land(0, STICK);
        await t.move(0, [STICK[0], STICK[1] - 45]);
        await t.land(1, t.big);
        // (A thumb rolls a little as it presses.)
        for (const [x, y] of [
          [3, 8],
          [-5, 16],
          [2, -6],
          [0, 4],
        ])
          await t.move(1, [t.big[0] + x, t.big[1] + y]);
        await t.lift(1);
        await attacks(2);
        await t.land(1, t.big);
        await t.slide(30, -60);
        await t.lift(1);
        await t.lift(0);
        eq((await noted(page))[0], [], 'dashes');
        // After a slide the next tap attacks again.
        await t.land(1, t.big);
        await t.slide();
        await t.lift(1);
        eq(
          (await noted(page)).map(n => n.length ?? n),
          [1, 0],
          'a slide',
        );
        // (The browser itself drops a tap that comes within a few hundredths of a second of a slide,
        // sooner than any thumb: then it is tapped again.)
        const was = await page.evaluate(() => window.attacks),
          again = () => page.evaluate(was => window.attacks > was, was);
        for (let i = 0; i < 20 && !(await again()); i++) {
          await t.land(1, t.big);
          await t.lift(1);
          await page
            // eslint-disable-next-line skyhold/waits -- if nothing comes, it is tapped again
            .waitForFunction(was => window.attacks > was, was, { timeout: 1500 })
            .catch(() => {});
        }
        ok(await again(), 'the tap after a slide');
      }),
  'the arrow glows while the champion you play stands in a red circle, and works without a slide':
    () =>
      withPage({ ...phone, touch: false }, async page => {
        await page.evaluate(start);
        // A circle that never goes off, under someone else and then under the leader.
        const glows = at =>
          page.evaluate(at => {
            const u = R.units[at];
            R.gobs[0].windup = { target: u, x: u.x, y: u.y, radius: at ? 12 : 29, end: R.t + 1e6 };
            raidHud();
            return byId('rwheel').dataset.danger;
          }, at);
        eq([await glows(1), await glows(0)], ['false', 'true'], 'under another, under the leader');
        eq(await page.locator('#rdodge').count(), 0, 'the old button is gone');
        const dash = page.getByRole('button', { name: 'Dash', exact: true });
        await dash.focus();
        await page.keyboard.press('Enter');
        await dashedOnce(page);
        eq((await noted(page))[1], 0, 'orders to go at a monster');
        eq(await dash.getAttribute('aria-disabled'), 'true', 'until the next');
      }),
  'on a keyboard Shift dashes the way the arrow keys are held': () =>
    withPage({ ...phone, touch: false }, async page => {
      await page.evaluate(start);
      await page.keyboard.down('ArrowUp');
      await page.keyboard.down('ArrowLeft');
      await page.keyboard.press('Shift');
      eq(await noted(page), [[[-46, -46]], 0], 'aslant');
      await page.waitForFunction(() => !!R.dest, null, { timeout: LONG });
      await page.keyboard.up('ArrowUp');
      await page.keyboard.up('ArrowLeft');
      await page.waitForFunction(() => !R.dest);
    }),
  'the ring and the arrow lie on the screen and over nothing, whatever the phone and text size':
    () =>
      withPage(phone, async page => {
        await page.evaluate(start);
        for (const [width, height] of [
          [640, 360],
          [844, 390],
          [840, 640],
        ])
          for (const ts of ['1', '1.3']) {
            await page.setViewportSize({ width, height });
            const over = await page.evaluate(ts => {
              document.documentElement.style.setProperty('--ts', ts);
              byId('rparty').dataset.sig = ''; // (its height is measured anew)
              raidHud();
              const box = q => document.querySelector(q).getBoundingClientRect(),
                hits = (a, b) =>
                  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
              return ['.rdash', '#rdash'].filter(q => {
                const a = box(q);
                return (
                  a.right > innerWidth ||
                  a.bottom > innerHeight ||
                  [...document.querySelectorAll('.rwb:not(.big), .rpm, .rbar button')].some(
                    e => e.checkVisibility() && hits(a, e.getBoundingClientRect()),
                  )
                );
              });
            }, ts);
            eq(over, [], `${width}x${height}, text ${ts}`);
          }
        ok(await page.isVisible('#rdash'), 'the arrow shows');
      }),
};
