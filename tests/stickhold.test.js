const { withPage, eq, ok } = require('./lib');
const phone = { seed: 'steady-thumb', viewport: { width: 640, height: 360 }, touch: true };

function start() {
  SET.t3d = false;
  S.heroAsked = true;
  summon();
  fight(1);
  R.gobs.forEach(g => (g.spawnAt = Infinity));
  R.speed = 1;
  raidSelect(R.units.find(u => u.beh === 'healer'));
}

async function hold(page) {
  await page.mouse.move(90, 200);
  await page.mouse.down();
  await page.mouse.move(90, 150);
  ok(await page.evaluate(() => !!R.dest), 'first step');
}

module.exports = {
  'a stationary thumb keeps the chosen leader and party walking until release': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const y = await page.evaluate(() => R.units.map(u => u.y));
      await hold(page);
      // The battle moves at most 0.05 s per drawn frame, so a slow machine that draws few frames
      // walks the party slower in real time: give it room.
      await page.waitForFunction(
        orig => R.lead.beh === 'healer' && R.units.every((u, i) => u.y < orig[i] - 90),
        y,
        { timeout: 30000 },
      );
      await page.mouse.up();
      const stop = await page.evaluate(() => [R.lead.y, R.t]);
      await page.waitForFunction(t => R.t > t + 0.8, stop[1]);
      eq(
        await page.evaluate(() => [R.lead.y, !R.dest]),
        [stop[0], true],
        'release stops the march',
      );
    }),
  'held movement yields to another command, a cast, a dodge or an ambush': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      // Advance just the battle clock so normal AI cannot complete an order during the check.
      await page.evaluate(() => cancelAnimationFrame(R.raf));
      for (const action of ['order', 'cast', 'dodge', 'ambush', 'destination', 'blur', 'scene']) {
        await hold(page);
        const result = await page.evaluate(async action => {
          const u = R.units.find(u => u !== R.lead);
          const token = { x: 300, y: 1500 };
          if (action === 'order') u.order = token;
          if (action === 'cast') u.cast = token;
          if (action === 'dodge') u.dash = token;
          if (action === 'ambush') {
            R.gobs[0].aggro = true;
            delveStep(0.02);
            R.gobs[0].aggro = false;
          }
          if (action === 'destination') R.dest = token;
          if (action === 'blur') window.dispatchEvent(new Event('blur'));
          if (action === 'scene') byId('raid').hidden = true;
          R.t += 0.3;
          await new Promise(requestAnimationFrame);
          const kept =
            action === 'order'
              ? u.order === token
              : action === 'cast'
                ? u.cast === token
                : action === 'dodge'
                  ? u.dash === token
                  : true;
          const stopped = action === 'destination' ? R.dest === token : !R.dest;
          byId('raid').hidden = false;
          u.cast = u.order = u.dash = null;
          R.dest = null;
          return kept && stopped;
        }, action);
        await page.mouse.up();
        ok(result, action);
      }
    }),
  'a cancelled touch drops the held movement': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const input = await page.context().newCDPSession(page);
      const touch = (type, y) =>
        input.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 90, y }] : [] });
      await touch('touchStart', 200);
      await touch('touchMove', 150);
      ok(await page.evaluate(() => !!R.dest), 'touch started');
      await touch('touchCancel');
      // A slow machine may handle the cancel a frame later: wait for it rather than look once.
      ok(
        await page
          .waitForFunction(() => !R.dest && !document.querySelector('.stick:not([hidden])'), null, {
            timeout: 5000,
          })
          .then(() => true)
          .catch(() => false),
        'touch cancelled',
      );
    }),
  'the first tap after walking counts, and so does a second finger while the thumb walks': () =>
    withPage(phone, async page => {
      await page.evaluate(start);
      const input = await page.context().newCDPSession(page),
        touch = (type, ...at) =>
          input.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: at.map(([x, y, id]) => ({ x, y, id })),
          }),
        middle = q =>
          page.evaluate(q => {
            const r = document.querySelector(q).getBoundingClientRect();
            return [r.x + r.width / 2, r.y + r.height / 2];
          }, q),
        thumb = [90, 150, 0],
        walk = async () => {
          await touch('touchStart', [90, 200, 0]);
          await touch('touchMove', thumb);
          await page.waitForFunction(() => !!R.dest);
          // The thumb rests before it lets go: the browser takes a quick flick for a throw, and
          // the next tap for the finger that stops it, with no click.
          await page.waitForTimeout(300);
          await touch('touchMove', thumb);
        };
      await page.evaluate(() => {
        raidHud();
        window.clicks = 0;
        byId('rmapb').addEventListener('click', () => window.clicks++);
      });
      await walk();
      await touch('touchEnd', thumb);
      await page.tap('#rmapb');
      // (A tap's click comes a moment after the finger is up: wait for it.)
      const opens = why =>
        page
          .waitForFunction(() => !byId('rmini').hidden, null, { timeout: 5000 })
          .catch(() => {
            throw new Error('the map did not open: ' + why);
          });
      await opens('the first tap after walking');
      await page.tap('#rmapx');
      await page.waitForFunction(() => byId('rmini').hidden);
      // The thumb stays down; another finger taps.
      await walk();
      const map = [...(await middle('#rmapb')), 1];
      await touch('touchStart', thumb, map);
      await touch('touchEnd', map);
      await opens('a second finger');
      eq(await page.evaluate(() => window.clicks), 2, 'one tap, one click');
      await touch('touchEnd', thumb);
      await page.tap('#rmapx');
      await page.waitForFunction(() => byId('rmini').hidden);
      await walk();
      const n = await page.evaluate(() => R.units.findIndex(u => u !== R.lead)),
        face = [...(await middle(`[data-ru="${n}"]`)), 1];
      await touch('touchStart', thumb, face);
      await touch('touchEnd', face);
      await page.waitForFunction(n => R.lead === R.units[n], n, { timeout: 5000 });
      await touch('touchEnd', thumb);
    }),
};
