// The Explorers' Guild (js/guildview.js), its pantry, and wanderers.
const { withPage, newGame, eq, ok } = require('./lib');

module.exports = {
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
      ok(r.pantry, 'no pantry on the page of the Explorers’ Guild');
    }),
  'trips are planned at the Explorers’ Guild, and nothing in town sends anyone to the Wildgate':
    () =>
      withPage({ viewport: { width: 640, height: 360 }, touch: true }, async page => {
        await newGame(page, 2);
        const r = await page.evaluate(() => {
          SET.town = 'map';
          S.ing = { thyme: 2 };
          S.res.food = 60;
          const page = () => byId('wild').textContent,
            tapped = (/** @type {string} */ sel) =>
              /** @type {HTMLElement} */ (document.querySelector(sel)).click(),
            go = () => /** @type {HTMLButtonElement} */ (qs(byId('wild'), '[data-act="mist"]'));
          // The portal's panel and the guild's own both lead to its page.
          const ways = ['portal', 'wild'].map(k => {
            UI.tab = 'town';
            UI.sel = 1;
            UI.msel = k;
            draw();
            tapped('#island .ip [data-act="openwild"]');
            return UI.tab;
          });
          const party = S.champs.every(c => page().includes(c.name)),
            can = !go().disabled,
            stores = [
              page().includes(INGREDIENTS.thyme.n), // (some is left)
              page().includes(ING_BY.hunt), // (none is, and nobody hunts any more)
              /Wildgate|Rare materials/.test(page()),
            ];
          // Somebody still resting: the page says who, and nobody sets out.
          S.champs[1].restUntil = worldNow() + 9 * 864e5;
          S.mats = { opal: 2 };
          draw();
          const tired = [go().disabled, go().textContent.includes(S.champs[1].name)],
            rare = page().includes('Fire opal') && !page().includes('Dewpetal');
          delete S.champs[1].restUntil;
          tapped('#wdp');
          const change = UI.tab;
          act('openwild');
          go().click();
          const out = [!!S.trip, watching()];
          tripLeave();
          const back = UI.tab;
          act('openwild');
          const now =
            page().includes(t('trip.title')) && !document.querySelector('#wild .mistChoices');
          // Nothing the town says or offers needs the gate.
          const words = JSON.stringify(
            Object.entries(TEXT).filter(([k]) => !/^(gate|wild)\./.test(k)),
          );
          return {
            ways,
            party,
            can,
            stores,
            tired,
            rare,
            change,
            out,
            back,
            now,
            gate: /wildgate|expedition/i.test(words),
          };
        });
        eq(
          r,
          {
            ways: ['wild', 'wild'],
            party: true,
            can: true,
            stores: [true, false, false],
            tired: [true, true],
            rare: true,
            change: 'party',
            out: [true, true],
            back: 'town',
            now: true,
            gate: false,
          },
          'the page',
        );
      }),
  'from the streets, the guild and the notice board lead to its page, and back': () =>
    withPage({ viewport: { width: 844, height: 390 }, touch: true }, async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'walk';
        UI.tab = 'town';
        draw();
      });
      await page.waitForFunction(() => SQ.open && SQ.scene, null, { timeout: 60000 });
      // Standing there: what the panel offers, and where it goes.
      const seen = await page.evaluate(() =>
        [{ q: twPlaces().find(q => q.key === 'wild') }, { pr: TPROPS[1] }].map((sel, i) => {
          TW.sel = sel;
          twReach();
          const go = i ? 'contracts' : 'ex';
          /** @type {HTMLElement} */ (qs(byId('tpan'), `[data-ta="${go}"]`)).click();
          const board = qs(byId('wild'), '.mistBoard').getBoundingClientRect(),
            r = [UI.tab, !!document.querySelector('.mistPosting'), Math.abs(board.top) < 60];
          qs(byId('wild'), '#wdb').click();
          return [...r, UI.tab, SET.town];
        }),
      );
      eq(
        seen,
        [
          ['wild', false, false, 'town', 'walk'],
          ['wild', true, true, 'town', 'walk'],
        ],
        'the page, the contracts open and in view, and the streets again',
      );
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
