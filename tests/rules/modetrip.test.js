// A trip into the Mist lasts longer than a champion hurt on it lies in bed (a Normal town, js/hurt.js):
// what the town feels and says of them when the trip ends is what is true by then.
const { withGame, ok, eq } = require('./lib');

/** A Normal town whose second champion is struck down as a trip begins; meanwhile: run before its end. */
async function fellOut(game, { won = true, days = 0, meanwhile = '' } = {}) {
  await game.evaluate(() => {
    const now = Date.now();
    Date.now = () => now; // (the world's clock moves only as a test says)
    window.skyAuto = true;
    chooseMode('normal');
  });
  await game.found(3);
  return game.evaluate(
    ({ won, days, meanwhile }) => {
      S.res.food = S.res.wood = 60;
      S.clearedAt = worldNow() + 1e10; // (no break meanwhile)
      fight(1, {});
      tripLeave();
      const r = trip(),
        u = r.units[1],
        friend = S.bench[0];
      relAdd(u.name, friend.name, 80);
      for (const c of allC()) Object.assign(c, { rs: 50, hap: 50 });
      withBattle(r, () => {
        u.saved = 1;
        raidHurtUnit(u, 1e9, R.gobs[0], '');
        raidStep(0.05);
      });
      const grief = allC().some(c => c.grief);
      if (days) {
        setWorld(worldNow() + days * 864e5);
        healHour(worldNow());
        r.mist.at = worldNow();
      }
      if (meanwhile === 'dissolved') synth([u.name]);
      if (meanwhile === 'jail') friend.jail = { at: worldNow() + 1e10, debt: 10 };
      for (const c of allC()) Object.assign(c, { rs: 50, hap: 50 });
      withBattle(r, () => raidFinish(won));
      const c = allC().find(c => c.name === u.name);
      return {
        name: u.name,
        friend: friend.name,
        grief,
        mood: friend.rs,
        hurt: !!c && isHurt(c),
        fallen: S.tripReport.fallen,
        says: S.tripReport.notes.join(' '),
      };
    },
    { won, days, meanwhile },
  );
}

module.exports = {
  'nobody grieves for a friend who is only hurt': () =>
    withGame({ seed: 'mt' }, async game => {
      const r = await fellOut(game);
      eq([r.grief, r.hurt], [false, true]);
      ok(!/grieving/.test(r.says), r.says);
    }),
  'who is well again when the party comes home is not said to need days in bed': () =>
    withGame({ seed: 'mt' }, async game => {
      const r = await fellOut(game, { days: 4 });
      eq(r.hurt, false);
      ok(r.says.includes(r.name) && /well again/.test(r.says), r.says);
      ok(!/days in bed|sits up/.test(r.says), r.says);
    }),
  'who has part of their days behind them is said to need what is left': () =>
    withGame({ seed: 'mt' }, async game => {
      const r = await fellOut(game, { days: 2 });
      eq(r.hurt, true);
      ok(/1d/.test(r.says) && !/3 days in bed/.test(r.says), r.says);
    }),
  'who was dissolved after they were well is not told as dead, and frightens nobody': () =>
    withGame({ seed: 'mt' }, async game => {
      const r = await fellOut(game, { days: 4, meanwhile: 'dissolved' });
      eq(r.fallen, [], 'the report’s fallen');
      ok(!/will not return/.test(r.says), r.says);
      ok(r.mood >= 50, 'nobody is afraid: ' + r.mood);
    }),
  'a friend in jail does not sit up with the hurt': () =>
    withGame({ seed: 'mt' }, async game => {
      const at = await fellOut(game);
      ok(at.says.includes(at.friend + ' sits up with'), 'a free one does: ' + at.says);
    }).then(() =>
      withGame({ seed: 'mt' }, async game => {
        const r = await fellOut(game, { meanwhile: 'jail' });
        ok(!/sits up/.test(r.says), r.says);
      }),
    ),
  'what the hurt put on at home does not wear with the trip they fell on, what they fell in does':
    () =>
      withGame({ seed: 'mt' }, async game => {
        await game.evaluate(() => {
          window.skyAuto = true;
          chooseMode('normal');
        });
        await game.found(3);
        const r = await game.evaluate(() => {
          S.res.food = S.res.wood = 60;
          fight(1, {});
          tripLeave();
          const r = trip(),
            u = r.units[1],
            old = u.c.eq.main;
          r.t = 55; // (six points of wear)
          withBattle(r, () => {
            u.saved = 1;
            raidHurtUnit(u, 1e9, R.gobs[0], '');
            raidStep(0.05);
          });
          const c = allC().find(c => c.name === u.name),
            fresh = newItem(1, old.b);
          c.eq.main = fresh;
          r.t = 900;
          withBattle(r, () => raidFinish(true));
          return [durability(old), durability(fresh), 'lost' in old];
        });
        eq(r, [94, 100, false]);
      }),
  'the town’s news counts survivors only where the fallen die': async () => {
    for (const mode of ['normal', 'hardcore'])
      await withGame({ seed: 'news' }, async game => {
        await game.evaluate(m => void chooseMode(m), mode);
        await game.found(1);
        const line = await game.evaluate(() => {
          fight(1);
          R.units[1].saved = 1;
          raidHurtUnit(R.units[1], 1e9, R.gobs[0], '');
          raidFinish(false);
          return S.journal.news.map(n => n.line).find(l => /Back from level/.test(l));
        });
        eq(/survivor/.test(line), mode === 'hardcore', mode + ': ' + line);
      });
  },
  'nobody spars with a friend who lies hurt in bed; once they are up, they do again': () =>
    withGame({ seed: 'spar' }, async game => {
      await game.evaluate(() => void chooseMode('normal'));
      await game.found(1);
      const r = await game.evaluate(() => {
        const [a, b] = allC(),
          spars = () => {
            S.evts = [];
            S.rel = { [rk(a.name, b.name)]: 80 };
            let n = 0;
            for (let i = 0; i < 3000; i++) {
              bfEvents();
              n += S.evts.filter(e => / sparred /.test(e.txt)).length;
              S.evts = [];
            }
            return n;
          };
        b.hurtUntil = worldNow() + 1e9;
        const inBed = spars();
        delete b.hurtUntil;
        return [inBed, spars() > 0];
      });
      eq(r, [0, true]);
    }),
};
