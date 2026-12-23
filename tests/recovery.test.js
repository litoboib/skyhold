// Storage fault injection uses real saves and the browser's storage API. Each test has
// an isolated context, so neither the planted damage nor the mocks reach other tests.
const { withPage, reloadWith, started, eq, ok } = require('./lib');
const PHONE = { width: 640, height: 360 };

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

  'the lobby tells of a champion who fell in a battle the app was closed in': () =>
    withPage({ seed: 'cut-short' }, async page => {
      const name = await page.evaluate(() => {
        SET.t3d = false;
        saveSet();
        S.heroAsked = true;
        summon();
        save();
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const u = R.units[1];
        u.saved = 1;
        raidHurtUnit(u, 1e9, R.gobs[0], '');
        raidStep(0.05);
        return u.name;
      });
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => [allC().length, S.fallen.map(f => f.n), S.slain ?? null]),
        [2, [name], null],
        'buried at the next load',
      );
      const line = await page.textContent('#lnote');
      ok(line.includes(name) && (await page.isVisible('#lnote')), 'told in the lobby: ' + line);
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

  'a phone that keeps nothing says so at the start, and the game can still be played': () =>
    withPage(
      {
        viewport: PHONE,
        init: () => {
          Storage.prototype.setItem = () => {
            throw new DOMException('full', 'QuotaExceededError');
          };
          indexedDB.open = () => {
            throw new DOMException('no', 'SecurityError');
          };
        },
      },
      async page => {
        ok(await page.isVisible('#save-warning'), 'told before the town is founded');
        const line = await page.textContent('#save-message');
        ok(/does not let Skyhold save/.test(line), line);
        const r = await page.evaluate(async () => {
          SET.t3d = false;
          S.heroAsked = true;
          summon();
          save();
          fight(1);
          cancelAnimationFrame(R.raf);
          R.units[1].saved = 1;
          raidHurtUnit(R.units[1], 1e9, R.gobs[0], '');
          raidStep(0.05);
          await new Promise(r => setTimeout(r, 100));
          const t = R.t;
          raidStep(0.05);
          return R.t > t;
        });
        ok(r, 'the fight goes on: there is no saved town to go back to');
      },
    ),

  'a death the phone will not save stops the fight until it can, and says so over it': () =>
    withPage({ viewport: PHONE, touch: true, seed: 'unsaved' }, async page => {
      const name = await page.evaluate(() => {
        SET.t3d = false;
        saveSet();
        S.heroAsked = true;
        summon();
        save();
        fight(1);
        window.put = Storage.prototype.setItem;
        Storage.prototype.setItem = () => {
          throw new DOMException('full', 'QuotaExceededError');
        };
        window.second2 = second.set;
        second.set = async () => false;
        const u = R.units[1];
        u.saved = 1;
        raidHurtUnit(u, 1e9, R.gobs[0], '');
        return u.name;
      });
      await page.waitForSelector('#save-warning:not([hidden])');
      await page.waitForFunction(() => RUN.hold);
      const line = await page.textContent('#save-message');
      ok(line.includes(name) && /Try again/.test(line), line);
      eq(
        await page.evaluate(() => {
          const b = document.getElementById('save-retry').getBoundingClientRect(),
            at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
          return [at?.id, b.height >= 40, b.right <= innerWidth && b.x >= 0 && b.y >= 0];
        }),
        ['save-retry', true, true],
        'the button is over the battle and can be tapped',
      );
      const still = async () => {
        const t = await page.evaluate(() => R.t);
        await page.waitForTimeout(400);
        return (await page.evaluate(() => R.t)) === t;
      };
      ok(await still(), 'the fight waits');
      await page.tap('#save-retry');
      ok(
        (await still()) && (await page.isVisible('#save-warning')),
        'nothing changed: it still waits',
      );
      await page.evaluate(() => (Storage.prototype.setItem = window.put));
      await page.tap('#save-retry');
      ok(!(await still()), 'the fight goes on');
      ok(!(await page.isVisible('#save-warning')), 'the message is gone');
      eq(
        await page.evaluate(() => JSON.parse(localStorage.getItem('skyhold')).slain.map(s => s.n)),
        [name],
        'the death is saved',
      );
    }),

  'opened twice, the older window stops and the newer one plays': () =>
    withPage({ viewport: PHONE }, async page => {
      await page.evaluate(() => {
        SET.t3d = false;
        saveSet();
        S.heroAsked = true;
        summon();
        save();
        document.getElementById('town').click();
      });
      const other = await page.context().newPage();
      await other.goto(page.url());
      await started(other);
      ok(await page.isVisible('#stopped'), 'the older window says it has stopped');
      ok(!(await other.isVisible('#stopped')), 'the newer one plays');
      eq(
        await page.evaluate(() => {
          S.res.wood = 77;
          return [save(), JSON.parse(localStorage.getItem('skyhold')).res.wood === 77];
        }),
        [false, false],
        'nothing in the older one is saved',
      );
      ok(await other.evaluate(() => save()), 'the newer one saves');
      // "Play here instead": the other way round.
      await page.click('#stopped-go');
      await page.waitForFunction(() => document.getElementById('stopped')?.hidden);
      await started(page);
      ok(await other.isVisible('#stopped'), 'now the other one has stopped');
      ok(await page.evaluate(() => save()), 'this one plays');
    }),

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
