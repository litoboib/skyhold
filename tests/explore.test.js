// Expeditions, the pantry and wanderers.
const { withPage, newGame, ok } = require('./lib');

module.exports = {
  'every expedition area brings back fitting ingredients': () =>
    withPage(async page => {
      await newGame(page, 4);
      const bad = await page.evaluate(() => {
        const b = [];
        for (const z of ALLZ) {
          const se = SEASONS.find(s => s.z.includes(z)).n;
          S.ing = {};
          S.exp = {
            team: S.bench.slice(0, 3).map(c => c.name),
            z: z.id,
            start: worldNow() - 6 * HR,
            end: worldNow() - 1,
          };
          expTick();
          const got = Object.keys(S.ing);
          if (!got.length) b.push(z.n + ' found nothing');
          got.forEach(k => {
            const I = INGREDIENTS[k];
            if ((I.land && I.land !== z.land) || (I.season && !I.season.includes(se)))
              b.push(z.n + ' found ' + k);
          });
          if (!/Ingredients:/.test(S.lastExp)) b.push(z.n + ' report');
        }
        return b;
      });
      ok(!bad.length, bad.join(', '));
    }),
  'farms harvest farm ingredients and the pantry shows them': () =>
    withPage(async page => {
      await newGame(page, 0);
      const r = await page.evaluate(() => {
        S.ing = {};
        for (let i = 0; i < 50; i++) ingFind('farm', null, 'Summer', 1);
        UI.tab = 'wild';
        draw();
        return {
          farm: Object.keys(S.ing).every(k => INGREDIENTS[k].by === 'farm'),
          n: Object.values(S.ing).reduce((a, b) => a + b, 0),
          pantry:
            !!document.querySelector('#wild') &&
            /Pantry/.test(document.getElementById('wild').textContent),
        };
      });
      ok(r.farm && r.n === 50, 'farm finds');
      ok(r.pantry, 'no pantry on the Wildgate screen');
    }),
  'a team picked on the Wildgate screen sets out on an expedition': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        // Stop the clock an hour into an open gate.
        const t0 = Math.floor(worldNow() / (8 * HR)) * 8 * HR + HR;
        setWorld(t0);
        S.exp = null;
        UI.wsT = [];
        UI.tab = 'wild';
        draw();
        const pick = document.querySelector('#wild [data-wt]');
        pick.click();
        const name = pick.dataset.wt;
        document.querySelector('#wild [data-wd]').click();
        document.getElementById('wgo').click();
        return { exp: S.exp, name, left: UI.wsT.length };
      });
      ok(r.exp && r.exp.team.length === 1 && r.exp.team[0] === r.name, 'no expedition set out');
      ok(r.exp.end > r.exp.start, 'expedition has no length');
      ok(r.left === 0, 'the team picks were not cleared');
    }),
  'wanderers walk the town map, and a tap tells what they found': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.bench.forEach(c => (c.idle = { k: 'wander', t: worldNow() }));
        const ws = wanderers(),
          box = document.createElement('div');
        box.innerHTML = walkersHtml();
        const name = ws[0] && ws[0].name,
          before = wanderPanel(name);
        S.wlog = [{ n: name, e: '🍄', s: 'found a mushroom', t: worldNow(), f: 1 }];
        return {
          n: ws.length,
          shown: box.querySelectorAll('.wkr').length,
          walking: !!WALK[name],
          empty: before && /Nothing found yet/.test(before.body),
          found: /found a mushroom/.test(wanderPanel(name).body),
        };
      });
      ok(r.n > 0 && r.shown > 0, 'no wanderers on the map');
      ok(r.walking, 'a shown wanderer has no walk');
      ok(r.empty, 'the panel does not say nothing was found');
      ok(r.found, 'the panel does not show a find');
    }),
  'wanderers on the map walk as fast north and south as east and west': () =>
    withPage(async page => {
      await newGame(page, 4);
      const far = await page.evaluate(async () => {
        const [a, b] = S.bench;
        for (const c of allC()) c.idle = { k: c === a || c === b ? 'wander' : 'lodge', h: 9 };
        a.pers = b.pers = 'Calm';
        delete a.grief;
        delete b.grief;
        UI.tab = 'town';
        SET.town = 'map';
        draw();
        // One sets off down the south street, the other out along the east one (WN, wanderview.js).
        const go = (c, deg, at0, to) => {
            const [x, y] = mapPct(...at(deg, SB.square - 2));
            return Object.assign(WALK[c.name], { x, y, at: at0, to, wait: 0, x0: x, y0: y });
          },
          south = go(a, 180, 4, 10),
          east = go(b, 90, 2, 8),
          gone = w => Math.hypot(w.x - w.x0, w.y - w.y0);
        for (let i = 0; i < 600 && gone(east) < 3; i++) await new Promise(requestAnimationFrame);
        return [gone(south), gone(east)];
      });
      ok(far[1] >= 3 && Math.abs(far[0] - far[1]) < 0.2, 'south and east: ' + far);
    }),
};
