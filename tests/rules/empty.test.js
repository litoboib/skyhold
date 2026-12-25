// A death that empties the town, whatever it was (js/burial.js), leaves a town where nobody lives
// (js/portal.js) and never a fallen one: everyone is buried once, the days pass, and someone new
// comes. The page's side of it is in tests/units.test.js.
const { withGame, eq, ok } = require('./lib');

const KEYS = ['skyhold', 'skyhold-good'];
const closed = game =>
  game.evaluate(
    keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)]).filter(e => e[1])),
    KEYS,
  );
// How the town stands: [fallen for good, nobody left, the living, the buried, honours, unfinished].
const stands = () => [
  townLost(),
  townEmpty(),
  allC().length,
  (S.fallen || []).map(f => f.n).sort(),
  S.journal.honors.length,
  'slain' in S || !!S.trip || !!S.mistRun || RUN.busy,
];
// Lets the days fly by until someone comes, as js/main.js does each second.
// (What the portal has drawn already counts as seconds gone by: on a page the days fly by
// themselves, a real second at a time, between a test's steps.)
const waitForOne = () => {
  const gone = S.portal.held / ((SUMMON.draw / 24) * SUMMON.skip);
  let secs = 0;
  while (!allC().length && secs < 200) {
    secs++;
    skipDays();
    checkBreak();
    hapTick();
  }
  const c = allC()[0];
  return {
    secs: secs + Math.round(gone),
    gone,
    living: allC().length,
    back: S.fallen.some(f => f.n === c.name),
    buried: S.fallen.length,
    food: S.res.food,
    news: S.journal.news.filter(n => n.line === t('lost.empty.news')).length,
    calm: [S.breakQ || 0, townEmpty(), townLost()],
  };
};
async function someoneComes(game, buried, what) {
  const r = await game.evaluate(waitForOne);
  ok(r.secs >= 50 && r.secs <= 65, what + ': about a minute, not ' + r.secs + ' seconds');
  eq(
    [r.living, r.back, r.buried, r.food, r.news, r.calm],
    [1, false, buried, 0, 1, [0, false, false]],
    what + ': a newcomer, nobody back from the dead, the pantry spoiled once',
  );
}
// Everyone in battle R is struck down.
const strike = `for (const u of R.units) { u.saved = 1; raidHurtUnit(u, 1e9, R.gobs[0], ''); }`;

module.exports = {
  'a battle that kills everyone leaves an empty town, in a dungeon and at the gate': async () => {
    for (const kind of ['town', 'defence'])
      await withGame({ seed: 'all-' + kind }, async game => {
        await game.found(0);
        const names = await game.evaluate(
          `kind => {
            const names = allC().map(c => c.name).sort();
            S.portal = { held: 0 };
            if (kind === 'town') fight(1);
            else { S.breakQ = 1; maybeDefend(); }
            raidStep(0.05);
            ${strike}
            raidStep(0.05);
            raidForget();
            return names;
          }`,
          kind,
        );
        eq(await game.evaluate(stands), [false, true, 0, names, 3, false], kind + ': the town');
        await someoneComes(game, 3, kind);
      });
  },
  'a trip that kills everyone leaves an empty town and pays nobody': () =>
    withGame({ seed: 'all-trip' }, async game => {
      await game.found(0);
      const r = await game.evaluate(`() => {
        const names = allC().map(c => c.name).sort();
        S.res.food = 60;
        S.manaCrystals = 0;
        S.portal = { held: 0 };
        fight(1, {});
        tripLeave();
        trip().mist.crystals = 90;
        withBattle(trip(), () => { ${strike} });
        setWorld(worldNow() + 60000);
        tripTick();
        const q = S.tripReport;
        return [names, [q.win, q.crystals, q.share, q.home, q.herbs], townMoney() + portal().held];
      }`);
      eq(r.slice(1), [[false, 0, 0, [], 0], 0], 'the report, and the town’s money');
      eq(await game.evaluate(stands), [false, true, 0, r[0], 3, false], 'the town');
      await someoneComes(game, 3, 'trip');
    }),
  'only those who come home share a trip’s pay, and the dead are buried before it is paid': () =>
    withGame({ seed: 'some-trip' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        S.manaCrystals = 0;
        S.portal = { held: 0 };
        fight(1, {});
        const m = R.mist,
          u = R.units[0];
        for (const c of allC()) resident(c).coin = 0;
        Object.assign(m, { crystals: 91, herbs: 7, ore: 2 });
        const had = [S.res.herbs, S.res.ore];
        // Struck down in the very last step: nothing has buried them yet when the trip ends.
        Object.assign(u, { hp: 0, dead: true });
        raidFinish(true);
        const q = S.tripReport;
        return [
          [q.crystals, q.share, q.home.length, q.herbs, q.ore],
          allC().map(purse),
          purse(u.c),
          townMoney() + portal().held,
          [S.res.herbs - had[0], S.res.ore - had[1]],
          S.fallen.length,
        ];
      });
      eq(r, [[91, 15, 2, 7, 2], [15, 15], 0, 61, [7, 2], 1], 'the report, purses and town');
    }),
  'the last champion dies in the promotion rite': () =>
    withGame({ seed: 'all-rite' }, async game => {
      await game.found(0);
      const name = await game.evaluate(() => {
        const c = S.champs[0];
        S.champs = [c];
        S.portal = { held: 0 };
        const p = PROMOTE[c.star];
        c.lv = MAX_LV;
        setFloor(c, p.at);
        S.res.essence = p.cost.essence;
        S.manaCrystals = p.cost.crystals;
        p.death = 100;
        const r = tryPromote(c);
        return r?.died && c.name;
      });
      ok(name, 'the rite killed them');
      eq(await game.evaluate(stands), [false, true, 0, [name], 1, false], 'the town');
      await someoneComes(game, 1, 'rite');
    }),
  'the app closed in the battle that killed everyone: they are buried once, the town is empty':
    async () => {
      for (const kind of ['town', 'defence']) {
        let storage, names;
        await withGame({ seed: 'shut-' + kind }, async game => {
          await game.found(0);
          names = await game.evaluate(
            `kind => {
            S.portal = { held: 0 };
            S.report = '';
            if (kind === 'town') fight(1);
            else { S.breakQ = 1; maybeDefend(); }
            raidStep(0.05);
            ${strike}
            fellInBattle(R); // saved, and the app is closed before the battle's end
            return allC().map(c => c.name).sort();
          }`,
            kind,
          );
          storage = await closed(game);
        });
        await withGame({ seed: 'open', storage }, async game => {
          eq(await game.evaluate(stands), [false, true, 0, names, 3, false], kind + ': the town');
          // Closed again while the days fly by: nothing is suffered twice.
          await game.evaluate(() => {
            for (let i = 0; i < 20; i++) {
              skipDays();
              hapTick();
            }
            save();
          });
          storage = await closed(game);
        });
        await withGame({ seed: 'later', storage }, async game => {
          const r = await game.evaluate(waitForOne);
          // (The 20 seconds before it was closed were kept, and the whole is still a minute.)
          const rest = r.secs - 20;
          ok(
            r.gone >= 20 && rest >= 30 && rest <= 45,
            kind + ': the rest of the minute, not ' + rest,
          );
          eq([r.living, r.back, r.buried, r.news], [1, false, 3, 1], kind + ': a newcomer');
        });
      }
    },
};
