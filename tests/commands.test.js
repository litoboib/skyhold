// Commanding champions by touch in a town's defense (raidTap in js/raidcontrol.js): choose one, send
// them after a goblin, let them go. The stick and the skills are in other files.
const { withPage, newGame, eq, ok } = require('./lib');
const touch = { seed: 'commands', viewport: { width: 844, height: 390 }, touch: true };

module.exports = {
  'a tap chooses a champion and a tap on a goblin sends them; empty ground and goblins not here yet do nothing':
    () =>
      withPage(touch, async page => {
        await newGame(page, 1);
        await page.evaluate(() => {
          SET.t3d = false;
          S.breakQ = 1;
          startDefense();
        });
        await page.waitForFunction(() => R.vp); // (drawn once: where the field lies is known)
        await page.evaluate(() => {
          // Everyone stands still, each clear of the others: the taps alone change something.
          byId('rgo').click();
          R.speed = 0;
          const [a, b] = R.gobs,
            { ox, oy, sc, dpr } = R.vp,
            // The spot of the field under the point (x, y) of the screen's middle, in finger widths.
            at = (x, y) => ({
              x: ox + ((innerWidth / 2 + x) * dpr) / sc,
              y: oy + ((innerHeight / 2 + y) * dpr) / sc,
            });
          R.gobs = [a, b];
          R.units.forEach((u, i) => Object.assign(u, at(-120 + i * 60, 60), { order: null }));
          Object.assign(a, at(60, -40), { spawnAt: 0, aggro: false });
          Object.assign(b, at(-60, -40), { spawnAt: 1e9, aggro: false });
          raidSelect(null);
        });
        const tap = async who => {
            const p = await page.evaluate(who => {
              const o = { me: R.units[0], other: R.units[1], here: R.gobs[0], later: R.gobs[1] }[
                  who
                ] || {
                  x: (R.gobs[0].x + R.gobs[1].x) / 2,
                  y: R.gobs[0].y,
                },
                { ox, oy, sc, dpr } = R.vp,
                p = { x: ((o.x - ox) * sc) / dpr, y: ((o.y - oy) * sc) / dpr };
              window.taps = window.taps || 0;
              if (!window.counting)
                window.counting = addEventListener('click', () => window.taps++, true) || true;
              return {
                ...p,
                n: window.taps,
                clear: !!document.elementFromPoint(p.x, p.y)?.closest('#raid canvas'),
              };
            }, who);
            ok(p.clear, `nothing lies over the spot: ${who}`);
            await page.touchscreen.tap(p.x, p.y);
            await page.waitForFunction(n => window.taps > n, p.n);
          },
          now = () =>
            page.evaluate(() => {
              const [me, other] = R.units;
              return [
                R.sel ? (R.sel === me ? 'me' : R.sel === other ? 'other' : '?') : '',
                me.order ? me.order.k + (me.order.g === R.gobs[0] ? ' here' : ' ?') : '',
                R.units.filter(u => u.order).length,
              ];
            });
        await tap('here');
        eq(await now(), ['', '', 0], 'nobody chosen: nobody goes');
        eq(
          await page.evaluate(() => R.msg === t('raid.pickFirst')),
          true,
          'and it says what to do',
        );
        await tap('me');
        eq(await now(), ['me', '', 0], 'chosen');
        await tap('ground');
        await tap('later');
        eq(await now(), ['me', '', 0], 'open ground, and a goblin who has not come');
        await tap('here');
        eq(await now(), ['me', 'attack here', 1], 'sent after the goblin, and nobody else');
        await tap('other');
        eq(await now(), ['other', 'attack here', 1], 'choosing another leaves the first at it');
        await tap('me');
        await tap('me');
        eq(await now(), ['', '', 0], 'chosen twice: they act on their own again');
      }),
};
