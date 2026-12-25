// Storage fault injection uses real saves and the browser's storage API. Each test has
// an isolated context, so neither the planted damage nor the mocks reach other tests.
const fs = require('fs'),
  path = require('path');
const { withPage, newGame, reloadWith, started, frames, eq, ok } = require('./lib');
const PHONE = { width: 640, height: 360 };

// The game starts with an error while localStorage has 'fail': 'early' (before the death notes are
// read) or 'late' (the first drawing, before the town is saved).
const failing = () => {
  const how = localStorage.getItem('fail'),
    fail = () => {
      throw new Error('the start failed');
    };
  if (how === 'early') window.requestIdleCallback = fail;
  if (how === 'late')
    document.addEventListener('readystatechange', () => {
      const e = document.getElementById('lbreak');
      if (e && !window.failed)
        Object.defineProperty(e, 'innerHTML', {
          configurable: true,
          set: () => ((window.failed = true), delete e.innerHTML, fail()),
        });
    });
};
// Such a start, played on: someone falls in a battle. (The names the tests use are not on the
// window yet, so the game's own files are asked.) Gives who fell.
async function fallAfterCrash(page, how, i) {
  await page.evaluate(h => localStorage.setItem('fail', h), how);
  await page.reload();
  await page.waitForSelector('.crash');
  await page.click('#crkeep');
  ok(await page.isVisible('#save-warning'), 'they are told');
  ok(/nothing you do now is saved/.test(await page.textContent('#save-message')), 'of what');
  const r = await page.evaluate(async i => {
    const [core, raid, fight, hits, set, combat] = await Promise.all(
      ['core', 'raid', 'raidfight', 'raidhits', 'settings', 'combat'].map(
        f => import('/js/' + f + '.js'),
      ),
    );
    set.SET.t3d = false;
    const kept = localStorage.getItem('skyhold');
    combat.fight(1);
    cancelAnimationFrame(raid.R.raf);
    const u = raid.R.units[i];
    u.saved = 1;
    hits.raidHurtUnit(u, 1e9, raid.R.gobs[0], '');
    fight.raidStep(0.05);
    return [u.name, core.save(), localStorage.getItem('skyhold') === kept];
  }, i);
  eq(r.slice(1), [false, true], 'the saved town is as it was');
  await page.evaluate(() => localStorage.removeItem('fail'));
  return r[0];
}
// Who lives and who has fallen, and the line in the lobby.
const roll = () => [
  allC().map(c => c.name),
  S.fallen.map(f => f.n),
  document.getElementById('lnote').textContent,
];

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

  'after an error at the start, whoever falls while the player plays on stays dead': async () => {
    if (process.env.TEST_DIST) return; // (one file: its parts cannot be asked for)
    const old = fs.readFileSync(path.join(__dirname, 'saves/2026-12-17-35e2921.json'), 'utf8');
    for (const raw of [null, old])
      await withPage({ seed: 'half', init: failing, allowErrors: true }, async page => {
        if (raw) await page.evaluate(raw => localStorage.setItem('skyhold', raw), raw);
        else await newGame(page, 2);
        // Twice in a row, the second time before the first note was even read. Of the two places
        // for the notes, the one beside the save alone must have both.
        const dead = [
          await fallAfterCrash(page, 'late', 1),
          await fallAfterCrash(page, 'early', 2),
        ];
        await page.evaluate(
          () =>
            new Promise(done => {
              const q = indexedDB.deleteDatabase('skyhold-notes');
              q.onsuccess = q.onerror = done;
            }),
        );
        await page.reload();
        await started(page);
        const [living, fallen, line] = await page.evaluate(roll);
        for (const n of dead) {
          ok(!living.includes(n) && fallen.includes(n), `${n} is dead: ${living} / ${fallen}`);
          ok(line.includes(n), 'told in the lobby: ' + line);
        }
        ok(!(await page.isVisible('#save-warning')), 'the town saves again');
      });
  },

  "the hero's death in a battle that was cut short is told in the town, once, after a dungeon break too":
    () =>
      withPage({ viewport: PHONE, seed: 'hero-cut' }, async page => {
        await newGame(page, 4);
        await page.evaluate(() => {
          SET.t3d = false;
          saveSet();
          S.breakQ = 1;
          fight(1);
          cancelAnimationFrame(R.raf);
          const u = R.units.find(u => u.c.hero);
          u.saved = 1;
          raidHurtUnit(u, 1e9, R.gobs[0], '');
          raidStep(0.05);
        });
        const told = () =>
          page.evaluate(() => {
            const text = document.getElementById('main').textContent;
            return [
              text.split('Aria, your hero, has fallen').length - 1,
              /The dungeon broke open/.test(text),
            ];
          });
        await page.reload();
        await started(page);
        // The break is fought first, straight from the lobby.
        await page.waitForFunction(() => R && R.mode === 'defense');
        ok((await page.textContent('#lnote')).includes('Aria'), 'the lobby names them');
        await page.evaluate(() => {
          cancelAnimationFrame(R.raf);
          R.brief = '';
          R.gobs.forEach(g => (g.dead = true));
          raidFinish(true);
          raidClose();
          document.getElementById('town').click();
        });
        eq(await told(), [1, true], 'both are told in the town');
        await page.evaluate(() => save());
        await page.reload();
        await started(page);
        await page.evaluate(() => document.getElementById('town').click());
        eq(await told(), [1, true], 'not told again');
        // Nobody takes the name of the dead.
        const why = await page.evaluate(() => {
          heroOpen('join');
          const i = document.getElementById('hname');
          i.value = 'Aria';
          i.dispatchEvent(new Event('input', { bubbles: true }));
          return document.querySelector('#hero .herr').textContent;
        });
        ok(/already/.test(why), 'the name is refused: ' + why);
      }),

  'a note that is read a moment later buries them on whatever screen the player is': async () => {
    // The second place for the notes answers only once the test lets it.
    const gate = () => {
      const real = indexedDB.open.bind(indexedDB),
        free = new Promise(go => (window.letNotes = go));
      indexedDB.open = (...a) => {
        const o = {};
        free.then(() => {
          const q = real(...a);
          for (const k of ['onupgradeneeded', 'onerror', 'onblocked', 'onsuccess']) q[k] = o[k];
          Object.defineProperty(o, 'result', { get: () => q.result });
        });
        return /** @type {any} */ (o);
      };
    };
    // A town in which a champion of the reserve has died, known only from the second place.
    const opened = async (page, screen) => {
      await newGame(page, 5);
      const names = await page.evaluate(async () => {
        SET.t3d = false;
        saveSet();
        allC().forEach(c => Object.assign(c, { star: 1, fl: 30 }));
        S.res.essence = S.manaCrystals = 5000;
        save();
        noteDeath(S.bench[0], { L: 1, by: 'fight' });
        while (!(await second.lines()).length) await new Promise(r => setTimeout(r, 20));
        localStorage.removeItem('skyhold-deaths');
        return S.bench.map(c => c.name);
      });
      await page.addInitScript(gate);
      await page.reload();
      await started(page);
      eq(await page.evaluate(() => S.bench.map(c => c.name)), names, 'nobody knows yet');
      await page.evaluate(screen, names);
      await page.waitForSelector('#ask[open]');
      await page.evaluate(() => window.letNotes());
      await page.waitForFunction(n => !allC().some(c => c.name === n), names[0]);
      ok((await page.textContent('#lnote')).includes(names[0]), 'the lobby has the news');
      return names;
    };
    // Their own page, with the question about their promotion open.
    await withPage({ viewport: PHONE, seed: 'later' }, async page => {
      const [dead] = await opened(page, () => {
        UI.view = 'game';
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = S.champs.length;
        draw();
        document.getElementById('promo').click();
      });
      const r = await page.evaluate(() => [
        document.getElementById('ask').open,
        document.querySelector('#units .cname b').textContent === allUnits()[UI.usel].c.name,
        document.getElementById('units').textContent,
        S.res.essence,
      ]);
      eq([r[0], r[1], r[3]], [false, true, 5000], 'no question about the dead; someone else shown');
      ok(r[2].includes('🪦 ' + dead) || !r[2].includes(dead), 'the page is no longer theirs');
    });
    // Dissolving them and someone else.
    await withPage({ viewport: PHONE, seed: 'later' }, async page => {
      const [dead, other, ...rest] = await opened(page, names => {
        UI.view = 'game';
        UI.tab = 'synth';
        UI.syF = names.slice(0, 2);
        draw();
        window.worth = essOf(S.bench[1]);
        document.getElementById('sygo').click();
      });
      await page.waitForTimeout(600); // the question ignores taps meant for the button underneath
      await page.click('#ask [data-ask=yes]');
      const state = () =>
        page.evaluate(() => [S.bench.map(c => c.name), S.fallen.map(f => f.n), S.res.essence]);
      const now = await state();
      eq(now.slice(0, 2), [rest, [dead]], `${other} is dissolved, ${dead} has fallen`);
      eq(now[2], 5000 + (await page.evaluate(() => window.worth)), 'essence for the one only');
      const told = await page.textContent('.sth ~ .dt');
      ok(/^1 champion /.test(told), 'told of one: ' + told);
      await page.reload();
      await started(page);
      eq(await state(), now, 'the same after the app is opened again');
    });
  },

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
          S.res.wood = 50;
          const result = save();
          Storage.prototype.setItem = set;
          return [
            result,
            JSON.parse(localStorage.getItem('skyhold')).res.wood,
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

  'starting over asks first, and cannot destroy a town when storage fails': () =>
    withPage({ clock: true }, async page => {
      await page.evaluate(() => {
        SET.town = 'map';
        S.heroAsked = true;
        summon();
        byId('town').click();
      });
      // The question (js/ask.js) ignores a tap meant for the button underneath.
      const ask = async () => {
        await page.evaluate(() => {
          byId('reset').click();
          byId('reset').click();
          document.querySelector('#ask [data-ask=yes]').click();
        });
        await page.clock.fastForward(600);
      };
      await ask();
      await page.click('#ask [data-ask=no]');
      eq(await page.evaluate(() => S.champs.length), 3, 'a double tap, then no');
      await ask();
      eq(
        await page.evaluate(() => {
          const retained = S.champs.length;
          const set = Storage.prototype.setItem;
          Storage.prototype.setItem = () => {
            throw new DOMException('full', 'QuotaExceededError');
          };
          document.querySelector('#ask [data-ask=yes]').click();
          Storage.prototype.setItem = set;
          return [
            retained,
            S.champs.length,
            JSON.parse(localStorage.getItem('skyhold')).champs.length,
          ];
        }),
        [3, 3, 3], // a party of 3 (PARTY_MAX)
        'failed write',
      );
      await ask();
      await page.click('#ask [data-ask=yes]');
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
        S.res.wood = 83;
        save();
        S.res.wood = 91;
        save();
      });
      const damaged = '{"v":1,"champs":[null]}';
      await reloadWith(page, damaged);
      eq(
        await page.evaluate(() => [
          saveProblem,
          S.res.wood,
          JSON.parse(localStorage.getItem('skyhold')).res.wood,
          localStorage.getItem('skyhold-broken'),
        ]),
        ['restored', 91, 91, damaged],
        'restore and preserve damage',
      );
      await page.reload();
      await started(page);
      eq(
        await page.evaluate(() => [saveProblem, S.res.wood]),
        [null, 91],
        'repair survives reload',
      );
      await page.evaluate(() => localStorage.removeItem('skyhold'));
      await page.reload();
      await started(page);
      eq(await page.evaluate(() => [saveProblem, S.res.wood]), ['restored', 91], 'lost primary');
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
        S.res.wood = 33;
        save();
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) {
          if (k === 'skyhold') throw new DOMException('full', 'QuotaExceededError');
          return write.call(this, k, v);
        };
        S.res.wood = 44;
        const result = save();
        Storage.prototype.setItem = write;
        return [
          result,
          ...['skyhold', 'skyhold-good'].map(k => JSON.parse(localStorage.getItem(k)).res.wood),
        ];
      });
      eq(before, [false, 33, 33], 'failed write');
      await page.click('#save-retry');
      ok(await page.isHidden('#save-warning'), 'retry clears the warning');
      eq(
        await page.evaluate(() =>
          ['skyhold', 'skyhold-good'].map(k => JSON.parse(localStorage.getItem(k)).res.wood),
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
        await frames(page, 20);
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

  'a window that stops lets go of the journal and of a question': () =>
    withPage({ viewport: PHONE }, async page => {
      await newGame(page, 1);
      const other = await page.context().newPage(),
        journal = () => {
          UI.view = 'lobby';
          draw();
          document.getElementById('journal-open').click();
        },
        question = () => {
          document.getElementById('town').click();
          ask({ q: 'a', d: 'b', yes: 'c', no: 'd' }, () => {});
        };
      for (const open of [journal, question]) {
        await page.evaluate(open);
        ok(await page.locator('dialog[open]').count(), 'something lies over the page');
        // The other window opens the game (the second time, again: this one has taken it back).
        await other.goto(page.url());
        await started(other);
        // (A slow machine takes a while to hear of the other window; then nothing may cover the button.)
        await page.waitForSelector('#stopped-go', { state: 'visible' });
        ok(
          await page.evaluate(() => {
            const b = document.getElementById('stopped-go').getBoundingClientRect(),
              at = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
            return !!at?.closest('#stopped-go');
          }),
          'the button can be tapped: nothing lies over it',
        );
        await page.click('#stopped-go');
        await page.waitForFunction(() => document.getElementById('stopped')?.hidden);
        await started(page);
      }
    }),

  'word of its own last save, after a reload, does not stop the only window': () =>
    withPage(async page => {
      await newGame(page, 1);
      const got = await page.evaluate(() => {
        save();
        const saved = localStorage.getItem('skyhold'),
          word = newValue =>
            window.dispatchEvent(new StorageEvent('storage', { key: 'skyhold', newValue })),
          stopped = () => !document.getElementById('stopped').hidden;
        word(saved);
        const own = stopped();
        localStorage.setItem('skyhold', saved + ' ');
        word(saved + ' ');
        return [own, stopped()];
      });
      eq(got, [false, true], 'its own town, then one another window saved');
    }),

  'a question asked right after another one closed still takes its yes': () =>
    withPage(async page => {
      await newGame(page, 1);
      const words = { q: 'a', d: 'b', yes: 'c', no: 'd' };
      await page.evaluate(w => {
        window.saidYes = 0;
        ask(w, () => {});
        document.getElementById('ask').close();
        ask(w, () => window.saidYes++);
      }, words);
      await page.waitForTimeout(600); // it ignores taps meant for the button underneath
      await page.click('#ask [data-ask=yes]');
      eq(await page.evaluate(() => window.saidYes), 1, 'yes');
    }),

  'a stale tab cannot replace progress written since it loaded': () =>
    withPage(async page => {
      const other = await page.context().newPage();
      await other.goto(page.url());
      await started(other);
      eq(
        await other.evaluate(() => {
          S.res.wood = 97;
          return [save(), RUN.closed, document.getElementById('save-message').textContent];
        }),
        [true, false, ''],
        'the other window saves',
      );
      // (Two windows may run apart in the browser: word of a save takes a moment to cross over.)
      await page.waitForFunction(() => localStorage.getItem('skyhold') !== null);
      eq(
        await page.evaluate(() => [save(), JSON.parse(localStorage.getItem('skyhold')).res.wood]),
        [false, 97],
        'other tab wins',
      );
      ok(await page.isVisible('#save-warning'), 'conflict explained');
    }),
};
