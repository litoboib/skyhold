// Storage fault injection uses real saves and the browser's storage API. Each test has
// an isolated context, so neither the planted damage nor the mocks reach other tests.
const { withPage, reloadWith, started, eq, ok } = require('./lib');

module.exports = {
  'automatic recovery preserves a death without an intervening reload': () =>
    withPage({ seed: 'recovery' }, async page => {
      const name = await page.evaluate(() => {
        SET.t3d = false;
        saveSet();
        S.heroAsked = true;
        summon();
        const team = S.champs.map((c, i) => ({ ...c, hp: i === 2 ? 0 : 10 }));
        runResult(false, team, 1);
        save();
        return team[2].name;
      });
      await reloadWith(page, 'broken after battle');
      eq(
        await page.evaluate(
          n => [
            saveProblem,
            S.champs.length,
            allC().some(c => c.name === n),
            S.fallen.some(f => f.n === n && f.L === 1),
          ],
          name,
        ),
        ['restored', 2, false, true], // a party of 3, one fallen
        'death retained',
      );
    }),

  'a failed backup can be retried independently of the primary': () =>
    withPage(async page => {
      eq(
        await page.evaluate(() => {
          save();
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) {
            if (k === 'skyhold-good') throw new DOMException('full', 'QuotaExceededError');
            set.call(this, k, v);
          };
          S.res.gold = 50;
          const result = save();
          Storage.prototype.setItem = set;
          return [
            result,
            JSON.parse(localStorage.getItem('skyhold')).res.gold,
            localStorage.getItem('skyhold-good'),
          ];
        }),
        [true, 50, null],
        'primary survives',
      );
      await page.click('#save-retry');
      ok(await page.isHidden('#save-warning'), 'backup warning dismissed');
      ok(
        await page.evaluate(
          () => localStorage.getItem('skyhold') === localStorage.getItem('skyhold-good'),
        ),
        'copies match',
      );
    }),

  'damage is archived before repair, even if storage fills up': () =>
    withPage(async page => {
      const damaged = 'invalid';
      eq(
        await page.evaluate(damaged => {
          save();
          localStorage.setItem('skyhold', damaged);
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = function (k, v) {
            if (k === 'skyhold-broken') throw new DOMException('full', 'QuotaExceededError');
            set.call(this, k, v);
          };
          setS(load() || fresh());
          finishLoad();
          Storage.prototype.setItem = set;
          return [saveProblem, localStorage.getItem('skyhold')];
        }, damaged),
        ['restored', damaged],
        'keep damaged text',
      );
      await page.click('#save-retry');
      eq(
        await page.evaluate(() => [
          localStorage.getItem('skyhold-broken'),
          localStorage.getItem('skyhold') === localStorage.getItem('skyhold-good'),
        ]),
        [damaged, true],
        'archived and repaired',
      );
    }),

  'reset expires and cannot destroy a town when storage fails': () =>
    withPage({ clock: true }, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        byId('town').click();
        byId('reset').click();
      });
      await page.clock.fastForward(6000);
      eq(
        await page.evaluate(() => {
          const reset = byId('reset');
          reset.click();
          const retained = S.champs.length;
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw new DOMException('full', 'QuotaExceededError');
          };
          reset.click();
          Storage.prototype.setItem = set;
          return [
            retained,
            S.champs.length,
            JSON.parse(localStorage.getItem('skyhold')).champs.length,
          ];
        }),
        [3, 3, 3], // a party of 3 (PARTY_MAX)
        'expired click and failed write',
      );
      await page.evaluate(() => {
        byId('reset').click();
        byId('reset').click();
      });
      eq(
        await page.evaluate(() => [
          S.champs.length,
          JSON.parse(localStorage.getItem('skyhold-good')).champs.length,
        ]),
        [0, 0],
        'confirmed reset updates backup too',
      );
    }),

  'recovery keeps first-session progress and repairs the primary': () =>
    withPage(async page => {
      await page.evaluate(() => {
        S.res.gold = 83;
        save();
        S.res.gold = 91;
        save();
      });
      const damaged = '{"v":1,"champs":[null]}';
      await reloadWith(page, damaged);
      eq(
        await page.evaluate(() => [
          saveProblem,
          S.res.gold,
          JSON.parse(localStorage.getItem('skyhold')).res.gold,
          localStorage.getItem('skyhold-broken'),
        ]),
        ['restored', 91, 91, damaged],
        'restore and preserve damage',
      );
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => [saveProblem, S.res.gold]),
        [null, 91],
        'repair survives reload',
      );
      await page.evaluate(() => localStorage.removeItem('skyhold'));
      await page.reload();
      await started(page);
      eq(await page.evaluate(() => [saveProblem, S.res.gold]), ['restored', 91], 'lost primary');
    }),

  'structural damage does not become the recovery copy': () =>
    withPage(async page => {
      const failures = await page.evaluate(() => {
        S.res.gold = 17;
        save();
        const samples = [
          { res: null },
          { res: { gold: 1 } },
          { unlocked: 1e9 },
          { v: -1 },
          { v: 0.5 },
          { bench: [null] },
          { plots: [{ k: 'forge', l: 1, w: 3 }] },
          { stash: [null] },
          { lodge: { lv: 1e9, rooms: [], chefs: [] } },
          { def: { guards: [null] } },
          { exp: { team: 42 } },
          { firstDone: {} },
        ];
        return samples.filter(patch => {
          const bad = JSON.stringify({ ...fresh(), ...patch });
          localStorage.setItem('skyhold', bad);
          setS(load() || fresh());
          finishLoad();
          return (
            saveProblem !== 'restored' ||
            S.res.gold !== 17 ||
            JSON.parse(localStorage.getItem('skyhold-good')).res.gold !== 17 ||
            localStorage.getItem('skyhold-broken') !== bad
          );
        });
      });
      eq(failures, [], 'all structural errors recovered');
    }),

  'a future format without champions is left completely alone': () =>
    withPage(async page => {
      const old = await page.evaluate(() => {
        save();
        return localStorage.getItem('skyhold-good');
      });
      const future = '{"v":10000,"world":"different"}';
      await reloadWith(page, future);
      eq(
        await page.evaluate(() => [
          saveProblem,
          save(),
          localStorage.getItem('skyhold'),
          localStorage.getItem('skyhold-good'),
          localStorage.getItem('skyhold-broken'),
        ]),
        ['newer', false, future, old, null],
        'no promotion or repair',
      );
    }),

  'a failed write preserves both copies and the retry saves current progress': () =>
    withPage(async page => {
      const before = await page.evaluate(() => {
        S.res.gold = 33;
        save();
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k === 'skyhold') throw new DOMException('full', 'QuotaExceededError');
          return write.call(this, k, v);
        };
        S.res.gold = 44;
        const result = save();
        Storage.prototype.setItem = write;
        return [
          result,
          ...['skyhold', 'skyhold-good'].map(k => JSON.parse(localStorage.getItem(k)).res.gold),
        ];
      });
      eq(before, [false, 33, 33], 'failed write');
      await page.click('#save-retry');
      ok(await page.isHidden('#save-warning'), 'retry clears the warning');
      eq(
        await page.evaluate(() =>
          ['skyhold', 'skyhold-good'].map(k => JSON.parse(localStorage.getItem(k)).res.gold),
        ),
        [44, 44],
        'updated',
      );
    }),

  'blocked storage at startup never silently replaces an existing island': () =>
    withPage(
      {
        init: () => {
          localStorage.setItem('skyhold', 'existing');
          window.restoreRead = Storage.prototype.getItem;
          Storage.prototype.getItem = () => {
            throw new DOMException('blocked', 'SecurityError');
          };
        },
      },
      async page => {
        ok(await page.isVisible('#save-warning'), 'read warning');
        eq(
          await page.evaluate(() => {
            Storage.prototype.getItem = window.restoreRead;
            return [save(), localStorage.getItem('skyhold')];
          }),
          [false, 'existing'],
          'reload required',
        );
      },
    ),

  'a stale tab cannot replace progress written since it loaded': () =>
    withPage(async page => {
      const other = await page.context().newPage();
      await other.goto(page.url());
      await started(other);
      await other.evaluate(() => {
        S.res.gold = 97;
        save();
      });
      eq(
        await page.evaluate(() => [save(), JSON.parse(localStorage.getItem('skyhold')).res.gold]),
        [false, 97],
        'other tab wins',
      );
      ok(await page.isVisible('#save-warning'), 'conflict explained');
    }),
};
