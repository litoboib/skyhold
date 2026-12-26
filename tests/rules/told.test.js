// What the game tells the player before they choose is what then happens: the piece a new one
// would send back to the bag, the way to the job's place, and the Camp button out in the Mist.
// By the rules alone.
const { withGame, eq, ok } = require('./lib');

// A party of the town out in the Mist with the job `kind`, led by the player, with no monster left.
const job = kind => {
  S.res.food = 90;
  S.noticeRoll = Math.max(0, ['hunt', 'relic', 'trade', 'defend'].indexOf(kind));
  fight(1, { region: 'woods', contract: kind });
  byItself(R, false);
  R.gobs = [];
  R.speed = 1;
  return R.mist.contract;
};

module.exports = {
  'the piece shown as “this would come off” is the one that does, whoever puts on whatever': () =>
    withGame({ seed: 'comes-off' }, async game => {
      await game.found(12);
      const r = await game.evaluate(() => {
        const wrong = [],
          did = { on: 0, off: 0, free: 0, no: 0 };
        for (const c of allC())
          for (let i = 0; i < 150; i++) {
            ensureInv(c);
            const it = newItem(1),
              at = c.inv.indexOf(null);
            if (at < 0) {
              // (A full bag: one piece goes, so the next has room.)
              c.inv[0] = null;
              continue;
            }
            c.inv[at] = it;
            const said = wornFor(c, it),
              why = equip(c, at);
            if (why) {
              did.no++;
              c.inv[at] = null;
              continue;
            }
            did.on++;
            const came = c.inv[at];
            if (came) did.off++;
            else did.free++;
            if (came !== said) wrong.push([c.cls || c.role, it.k, said?.k, came?.k]);
            if (!Object.values(c.eq).includes(it)) wrong.push([c.cls || c.role, it.k, 'not worn']);
          }
        const potion = { k: 'potion', q: 1 };
        return { wrong: wrong.slice(0, 5), did, potion: wornFor(allC()[0], potion) };
      });
      eq(r.wrong, [], 'said one thing, did another');
      ok(
        r.did.off > 200 && r.did.free > 50 && r.did.no > 50,
        'pieces that replaced one, found a free place, and were refused: ' + JSON.stringify(r.did),
      );
      eq(r.potion, null, 'a potion replaces nothing');
    }),

  'the job’s line points the way and counts the distance, says when they are there, and the pay once it is done':
    () =>
      withGame({ seed: 'job-line' }, async game => {
        await game.found(0);
        await game.evaluate(`() => { globalThis.job = ${job}; }`);
        const r = await game.evaluate(() => {
          const c = job('rescue'),
            L = R.lead,
            from = (dx, dy) => {
              Object.assign(L, { x: c.x + dx, y: c.y + dy });
              return contractView(R).hint;
            },
            way = (arrow, n) => t('job.range', { arrow, n });
          const res = {
            title: contractView(R).title === c.title,
            // (On the map, down the screen is a larger y.)
            ways: [
              from(-300, 0) === way('→', 30),
              from(300, 0) === way('←', 30),
              from(0, -300) === way('↓', 30),
              from(0, 300) === way('↑', 30),
              from(-300, -300) === way('↘', 43),
              from(300, 300) === way('↖', 43),
            ],
            // There from 80 away; a step further it is still "that way".
            there: [from(80, 0) === t('job.here.rescue'), from(81, 0) === way('←', 9)],
          };
          c.done = true;
          res.done = [from(500, 0) === t('job.return', { n: c.reward }), contractView(R).done];
          R.over = true;
          res.over = contractView(R);
          R.over = false;
          return res;
        });
        eq(
          r,
          {
            title: true,
            ways: [true, true, true, true, true, true],
            there: [true, true],
            done: [true, true],
            over: null,
          },
          'the line under the job’s name',
        );
      }),

  'a job that asks them to hold counts down only while they stand there, and its line says how long':
    () =>
      withGame({ seed: 'job-hold' }, async game => {
        await game.found(0);
        await game.evaluate(`() => { globalThis.job = ${job}; }`);
        const r = await game.evaluate(() => {
          const c = job('defend'),
            L = R.lead,
            line = () => contractView(R).hint;
          c.hold = 20;
          Object.assign(L, { x: c.x, y: c.y });
          const res = { at: line() === t('job.hold', { n: 20 }) };
          tickContract(R, 5.5);
          res.later = [c.hold, line() === t('job.hold', { n: 15 })];
          // Led away, the count stops, and the line points back.
          Object.assign(L, { x: c.x + 400, y: c.y });
          tickContract(R, 5);
          res.away = [c.hold, line() === t('job.range', { arrow: '←', n: 40 })];
          // Asleep on the spot does not count either.
          Object.assign(L, { x: c.x, y: c.y });
          R.mist.sleepUntil = R.t + 100;
          tickContract(R, 5);
          res.asleep = c.hold;
          R.mist.sleepUntil = 0;
          tickContract(R, 20);
          res.end = [c.hold, c.done, line() === t('job.return', { n: c.reward })];
          return res;
        });
        eq(
          r,
          {
            at: true,
            later: [14.5, true],
            away: [14.5, true],
            asleep: 14.5,
            end: [0, true, true],
          },
          'holding the place',
        );
      }),

  'the Camp button makes a bed with a kit, breaks camp when pressed again, and hands the lead to the player':
    () =>
      withGame({ seed: 'camp-button' }, async game => {
        await game.found(0);
        await game.evaluate(`() => { globalThis.job = ${job}; }`);
        const r = await game.evaluate(() => {
          job('rescue');
          const m = R.mist,
            res = {};
          Object.assign(m, { kits: 1, hunt: 1e9, rollAt: 1e9 });
          // While the picture stands still, the button does nothing.
          R.speed = 0;
          raidCamp();
          res.paused = [m.kits, !!m.sleepUntil];
          R.speed = 1;
          raidCamp();
          res.bed = [m.kits, m.sleepUntil === R.t + m.nap, !!m.camp];
          // Left to itself and asleep: waking them puts the player in charge.
          byItself(R, true);
          raidCamp();
          res.woken = [m.kits, m.sleepUntil, m.camp, !!m.auto];
          // Without a kit there is no bed.
          raidCamp();
          res.none = [m.kits, m.sleepUntil];
          return res;
        });
        eq(
          r,
          {
            paused: [1, false],
            bed: [0, true, true],
            woken: [0, 0, null, false],
            none: [0, 0],
          },
          'the Camp button',
        );
      }),
};
