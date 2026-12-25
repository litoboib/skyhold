const { withPage, newGame, eq, ok } = require('./lib');
module.exports = {
  'The Frozen Bell saves a scout once across automatic recovery': () =>
    withPage({ seed: 'bell', viewport: { width: 640, height: 360 }, touch: true }, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        act('contracts');
      });
      for (const action of ['pack-frost', 'pack-contract-rescue', 'mist'])
        await page.click('[data-act="' + action + '"]');
      await page.evaluate(() => {
        const c = R.mist.contract;
        c.x = R.lead.x;
        c.y = R.lead.y;
        byItself(R, false); // the player leads, so the party waits here
        // No monsters here: a fight may draw the leader away from the scout, out of reach.
        R.gobs.length = 0;
        for (const u of R.units) u.target = null;
        // The card asks at the next step, wherever they came from.
        raidStep(0.05);
        raidHud(true);
      });
      await page.click('#finddlg [data-ans="escort"]');
      eq(
        await page.evaluate(() => [
          R.mist.contract.done,
          R.mist.contract.action,
          S.scoutsSaved || 0,
        ]),
        [true, 'escort', 0],
        'pending',
      );
      await page.reload();
      await page.waitForFunction(() => window.trip?.());
      eq(
        await page.evaluate(() => {
          tripLook(); // the trip carried on by itself
          // Everyone's crystals: the town's, the portal's and the champions' purses.
          const all = () =>
            (S.manaCrystals || 0) +
            (S.portal?.held || 0) +
            allC().reduce((n, c) => n + (c.life?.coin || 0), 0);
          const old = all();
          const m = R.mist,
            found = m.crystals;
          raidFinish(true);
          raidFinish(true);
          return [
            m.contract.title,
            S.scoutsSaved,
            S.contractsDone,
            all() - old - found,
            !!S.mistRun,
            S.unlocked,
          ];
        }),
        ['The Frozen Bell', 1, 1, 100, false, 1],
        'once',
      );
    }),
  'Timed defence, relic, merchant and named elite objectives': () =>
    withPage({ seed: 'four' }, async page => {
      await newGame(page, 0);
      const results = await page.evaluate(() => {
        const out = [];
        for (const [kind, roll] of [
          ['defend', 3],
          ['relic', 1],
          ['trade', 2],
          ['hunt', 0],
        ]) {
          S.noticeRoll = roll;
          S.res.food = 50;
          for (const c of S.champs) delete c.restUntil;
          fight(1, { region: 'woods', contract: kind });
          byItself(R, false);
          const m = R.mist,
            c = m.contract;
          if (c.target) {
            raidHurtGob(c.target, 1e7, R.lead, '');
            raidStep(0.01);
          } else {
            c.x = R.lead.x;
            c.y = R.lead.y;
            m.wood = 3;
            R.gobs.forEach(g => (g.aggro = false));
            raidStep(0.05);
            if (!askChoose(R, askView(R).answers[0].k)) throw Error('no answer to ' + kind);
            if (c.hold) {
              const duration = c.hold;
              c.x += 500;
              raidStep(0.05);
              if (duration !== c.hold) throw Error('timer ran outside camp');
              c.x -= 500;
              for (const g of R.gobs) g.y = 100;
              for (let i = 0; i < duration * 20 + 2; i++) raidStep(0.05);
            }
          }
          const completed = S.contractsDone || 0;
          raidFinish(kind !== 'trade');
          out.push([!!c.done, (S.contractsDone || 0) - completed]);
          raidClose();
        }
        return { out, relics: S.mistRelics };
      });
      eq(
        results.out,
        [
          [true, 1],
          [true, 1],
          [true, 0],
          [true, 1],
        ],
        'payouts',
      );
      ok(results.relics === 1, 'relic returned');
    }),
};
