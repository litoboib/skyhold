// The first hour, as a newcomer meets it by touch on a sideways phone: the next step is always in
// sight, and what the guide says to tap is what the buttons are called.
const { withPage, newGame, inStreets, ok, eq } = require('./lib');

const SMALL = { width: 640, height: 360 },
  LARGE = { width: 844, height: 390 };
// Crystals in a purse that one more day of work makes enough for the tax.
const TAX_NEAR = 960;
const phone = viewport => ({ viewport, touch: true, seed: 'first hour' });
// Whether a finger in the middle of this button lands on it, without scrolling first.
const inReach = (page, q) =>
  page.evaluate(q => {
    const b = [...document.querySelectorAll(q)].find(e => e.checkVisibility());
    if (!b) return 'no ' + q;
    const r = b.getBoundingClientRect(),
      at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return b.contains(at) && r.bottom <= innerHeight ? true : 'out of sight: ' + q;
  }, q);
const textSize = (page, ts) =>
  page.evaluate(ts => {
    SET.ts = ts;
    applyTextSize();
  }, ts);
// The long way to the place just chosen goes by at once, up to the last few steps. (They walk at most
// a twentieth of a second for each picture: to the guild that is some 240 pictures, which took a slow
// machine a minute and a half.)
const nearlyThere = page =>
  page.evaluate(() => {
    const [x, z] = SQ.path[SQ.path.length - 1];
    for (let i = 0; i < 4000 && Math.hypot(SQ.x - x, SQ.z - z) > 3; i++) sqStep(0.05);
  });

module.exports = {
  // (An old town's page: a new one chooses its hero in the opening, tests/opening.test.js.)
  'the button that raises a hero is in sight on the hero page, and so is why it waits': () =>
    withPage(phone(SMALL), async page => {
      await page.evaluate(() => {
        S.started = true;
        summonOne();
      });
      await page.tap('#town');
      await page.waitForSelector('#hero:not([hidden])');
      for (const size of [SMALL, LARGE])
        for (const ts of [1, 1.3]) {
          await page.setViewportSize(size);
          await textSize(page, ts);
          eq(await inReach(page, '#hero [data-h=go]'), true, `${size.width}, text ${ts}`);
        }
      await textSize(page, 1);
      await page.setViewportSize(SMALL);
      await page.tap('#hero [data-h=role][data-v=damage]');
      const why = await page.evaluate(() => {
        const e = document.querySelector('#hero .herr'),
          r = e.getBoundingClientRect();
        return [e.textContent, e.contains(document.elementFromPoint(r.left + 5, r.top + 5))];
      });
      eq(why, [await page.evaluate(() => t('hero.why.class')), true], 'the reason, in sight');
    }),
  'the fight comes first on the portal’s page, and its button is in sight on a small phone': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.msel = 'portal';
        draw();
      });
      for (const size of [SMALL, LARGE]) {
        await page.setViewportSize(size);
        const r = await page.evaluate(() => {
          const top = q => document.querySelector('#island .ip ' + q).getBoundingClientRect().top;
          return top('[data-act=enter]') < top('.mistOffer');
        });
        ok(r, 'the fight above the trips, ' + size.width);
        eq(await inReach(page, '#island .ip [data-act=enter]'), true, 'at ' + size.width);
      }
    }),
  'the guide’s first step names buttons that are there, all the way into the fight': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      await inStreets(page);
      const says = await page.textContent('#fsay');
      const tapNamed = async (q, name) => {
        ok(says.includes(name), `the guide says “${name}”: ${says}`);
        await page.locator(q).filter({ hasText: name }).tap();
      };
      await tapNamed('#tbar button', 'Places');
      await tapNamed('.sqDestination', 'Dungeon portal');
      await nearlyThere(page);
      await page.locator('#tpan [data-ta=to][data-tv=portal]').tap({ timeout: 90000 });
      await tapNamed('#island .ip button', 'Enter the goblin town');
      await page.waitForFunction(() => !!R && R.mode === 'raid');
    }),
  'gear given to a champion says it is not worn yet, and Equip is right there': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      for (const tab of ['inv', 'units']) {
        await page.evaluate(tab => {
          S.stash = [{ k: 'ring', p: 7, n: 'Ring of ' + tab }];
          allUnits()[0].c.eq = {};
          Object.assign(UI, {
            tab,
            usel: 0,
            dbag: 'stash',
            ugrid: false,
            utab: 'gear',
            isel: null,
          });
          draw();
        }, tab);
        const at = tab === 'inv' ? '#stashv ' : '#units ';
        await page.tap(at + '[data-h="0"]');
        await page.tap(at + '#gv');
        ok((await page.textContent(at)).includes('not worn yet'), tab + ': it says so');
        await page.waitForTimeout(600); // a second tap at once is taken for a double tap
        await page.tap(at + '#eq');
        eq(
          await page.evaluate(() => Object.values(allUnits()[0].c.eq).map(x => x.n)),
          ['Ring of ' + tab],
          'worn, from ' + tab,
        );
      }
    }),
  'every tab on the rail holds its word, at every text size': () =>
    withPage(phone(SMALL), async page => {
      await page.tap('#town');
      for (const ts of [1, 1.3]) {
        await textSize(page, ts);
        const out = await page.evaluate(() =>
          [...document.querySelectorAll('.tabs button')]
            .filter(b => {
              const r = document.createRange();
              r.selectNodeContents(b);
              return r.getBoundingClientRect().width > b.clientWidth;
            })
            .map(b => b.textContent),
        );
        eq(out, [], 'too long at text ' + ts);
      }
    }),
  'a screen opens at its top, wherever the one before it was scrolled to': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      const top = () => page.evaluate(() => byId('game').scrollTop);
      const open = tab =>
        page.evaluate(tab => {
          SET.town = 'map';
          UI.tab = tab;
          draw();
          byId('game').scrollTop = 120;
        }, tab);
      await open('lodge');
      ok((await top()) > 0, 'the inn’s page scrolls');
      await page.evaluate(() => draw());
      ok((await top()) > 0, 'and stays there when it is drawn again');
      await page.tap('#lgb');
      eq(await top(), 0, 'the town from its top');
      await open('wild');
      await page.tap('#tu');
      eq(await top(), 0, 'the champions from their top');
      await page.evaluate(() => (byId('game').scrollTop = 120));
      await page.locator('.ccard').first().tap();
      eq(await top(), 0, 'one champion’s page from its top');
    }),
  'the Guild Master shows the page with thirty names once, a line at a time, and it stops nobody':
    () =>
      withPage(phone(SMALL), async page => {
        if (process.env.TEST_DIST) return; // (the single file has no such person: its guild page tells it)
        await newGame(page, 2);
        await page.evaluate(() => (S.thirty = true));
        await inStreets(page);
        const talk = async () => {
          await page.tap('#tbar [data-ta=places]');
          await page.locator('.sqDestination').filter({ hasText: 'Explorers’ Guild' }).tap();
          // (The second time you stand there already.)
          if (await page.evaluate(() => SQ.path.length)) await nearlyThere(page);
          await page.waitForFunction(() => twTalking() && !SQ.path.length);
        };
        const now = () =>
          page.evaluate(() => [
            document.querySelector('.tk-roll p').textContent,
            document.querySelector('.tk-next').classList.contains('end'),
            !!document.querySelector('.tk-acts [data-ta=ex]'),
            !!S.thirty,
          ]);
        const line = i => page.evaluate(i => t('open.thirty.' + i, { name: TW.you.c.name }), i);
        await talk();
        eq(await now(), [await line(1), false, true, true], 'the first line');
        await page.tap('.tk-next');
        // (Walking off in the middle: it is told again.)
        await page.evaluate(() => twStop());
        await talk();
        eq(await now(), [await line(1), false, true, true], 'from the start again');
        await page.tap('.tk-next');
        eq(await now(), [await line(2), false, true, true], 'the second');
        await page.waitForTimeout(500);
        await page.tap('.tk-next');
        eq(await now(), [await line(3), true, true, false], 'the last, and heard');
        await page.waitForTimeout(500);
        await page.tap('.tk-next');
        eq(await page.evaluate(() => twTalking()), false, 'goodbye');
        await talk();
        eq(
          (await now())[0],
          await page.evaluate(() => t('sq.keeper.guild')),
          'as always from now on',
        );
      }),
  'the button after the first fight leads to the Guild Master, who begins with the thirty names':
    () =>
      withPage(phone(SMALL), async page => {
        if (process.env.TEST_DIST) return; // (nobody stands there in the single file)
        await newGame(page, 2);
        await page.evaluate(() => {
          S.thirty = true;
          S.opening = { step: 'after' };
          draw();
        });
        await page.locator('#opening [data-op=guild]').tap();
        await page.waitForFunction(() => twTalking());
        eq(
          await page.evaluate(() => [
            UI.tab,
            !!S.opening,
            document.querySelector('.tk-roll p').textContent === t('open.thirty.1'),
            !!document.querySelector('.tk-acts [data-ta=ex]'),
          ]),
          ['town', false, true, true],
          'face to face, with the trip one tap away',
        );
      }),
  'the innkeeper stands before the Budget Inn, and on an evening after a death speaks of the bowl, once':
    () =>
      withPage(phone(SMALL), async page => {
        await newGame(page, 3);
        const fallen = await page.evaluate(() => {
          const c = allC()[2],
            d = new Date(worldNow());
          S.bowl = 0;
          die(c, { L: 1, by: 'fight' });
          d.setHours(19, 0, 0, 0);
          S.wt = +d;
          draw();
          return c.name;
        });
        await inStreets(page);
        const talk = async () => {
          await page.tap('#tbar [data-ta=places]');
          await page.locator('.sqDestination').filter({ hasText: 'Budget Inn' }).tap();
          if (await page.evaluate(() => SQ.path.length)) await nearlyThere(page);
          await page.waitForFunction(() => twTalking() && !SQ.path.length);
          return page.evaluate(() => [
            document.querySelector('#tkname').textContent,
            document.querySelector('.tk-roll p').textContent,
            !!document.querySelector('.tk-acts [data-ta=lg]'),
          ]);
        };
        const line = (key, parts) => page.evaluate(([k, p]) => t(k, p), [key, parts]);
        eq(
          await talk(),
          ['Pell [Innkeeper]', await line('lodge.bowl.1', { fallen }), true],
          'the bowl',
        );
        for (const i of [2, 3]) {
          await page.waitForTimeout(500);
          await page.tap('.tk-next');
          eq(
            await page.locator('.tk-roll p').first().textContent(),
            await line('lodge.bowl.' + i, { name: 'Aria' }),
            'line ' + i,
          );
        }
        eq(await page.evaluate(() => 'bowl' in S), false, 'heard');
        await page.evaluate(() => twStop());
        eq((await talk())[1], await line('sq.keeper.inn'), 'as always from now on');
      }),
  'the baker stands on the square on a morning, speaks as you come up to him, and is gone once heard':
    () =>
      withPage(phone(SMALL), async page => {
        await newGame(page, 3);
        await page.evaluate(() => {
          const d = new Date(worldNow());
          d.setHours(8, 0, 0, 0);
          S.wt = +d;
          S.loaf = true;
          draw();
        });
        await inStreets(page);
        const baker = () => SQ.keepers.find(p => p.k.name === 'sq.name.baker');
        await page.waitForFunction(baker);
        ok(!(await page.evaluate(() => twTalking())), 'not from afar');
        await page.evaluate(() => {
          const { x, z } = SQ.keepers.find(p => p.k.name === 'sq.name.baker').holder.position;
          SQ.path = route(SQ.x, SQ.z, x, z + 2);
          for (let i = 0; i < 4000 && SQ.path.length; i++) sqStep(0.05);
        });
        await page.waitForFunction(() => twTalking());
        const line = i => page.evaluate(i => t('sq.loaf.' + i), i);
        eq(await page.locator('#tkname').textContent(), 'Orrin [Baker]');
        eq(await page.locator('.tk-roll p').first().textContent(), await line(1), 'line 1');
        for (const i of [2, 3]) {
          await page.waitForTimeout(500);
          await page.tap('.tk-next');
          eq(await page.locator('.tk-roll p').first().textContent(), await line(i), 'line ' + i);
        }
        eq(await page.evaluate(() => 'loaf' in S), false, 'heard');
        // He is let go once you are far off.
        await page.evaluate(() => {
          twStop();
          sqStand(SQ.x + 30, SQ.z);
        });
        await page.waitForFunction(() => !SQ.keepers.some(p => p.k.name === 'sq.name.baker'));
      }),
  'the town’s map shows what the baker says a line at a time, until you go on': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 3);
      await page.evaluate(() => {
        const d = new Date(worldNow());
        d.setHours(8, 0, 0, 0);
        S.wt = +d;
        S.loaf = true;
        SET.ts = 1.3;
        applyTextSize();
        SET.town = 'map';
        UI.tab = 'town';
        draw();
      });
      for (const i of [1, 2, 3]) {
        const said = await page.locator('#sbloaf p').textContent();
        eq(said, '“' + (await page.evaluate(i => t('sq.loaf.' + i), i)) + '”', 'line ' + i);
        const box = await page.locator('#sbloaf').boundingBox();
        ok(box.y >= 0 && box.y + box.height <= SMALL.height, 'on the screen');
        await page.tap('#sbloafok');
      }
      eq(await page.locator('#sbloaf').count(), 0, 'once');
      eq(await page.evaluate(() => 'loaf' in S), false, 'and it is kept');
    }),
  'the inn’s page shows the innkeeper’s bowl on an evening after a death, until you go on': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 3);
      const fallen = await page.evaluate(() => {
        const c = allC()[2],
          d = new Date(worldNow());
        S.bowl = 0;
        die(c, { L: 1, by: 'fight' });
        d.setHours(19, 0, 0, 0);
        S.wt = +d;
        SET.ts = 1.3;
        applyTextSize();
        SET.town = 'map'; // (in the streets the innkeeper says it)
        UI.tab = 'lodge';
        draw();
        return c.name;
      });
      const said = await page.locator('#lgbowl').textContent();
      ok(said.includes(fallen) && said.includes(await page.evaluate(() => S.walker)), 'names');
      await page.tap('#lgbowlok');
      eq(await page.locator('#lgbowl').count(), 0, 'once');
      eq(await page.evaluate(() => 'bowl' in S), false, 'and it is kept');
    }),
  'without 3D the guild’s page tells of the thirty names, until you go on': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      await page.evaluate(() => {
        S.thirty = true;
        SET.town = 'map';
        UI.tab = 'wild';
        draw();
      });
      const said = await page.locator('#wdthirty').textContent();
      ok(
        said.includes(await page.evaluate(() => t('open.thirty.3', { name: S.walker }))),
        'their page',
      );
      await page.tap('#wdt');
      eq(await page.locator('#wdthirty').count(), 0, 'once');
      eq(await page.evaluate(() => !!S.thirty), false, 'and it is kept');
    }),
  'planning a trip while the Guild Master talks opens the guild': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      await inStreets(page);
      await page.tap('#tbar [data-ta=places]');
      await page.locator('.sqDestination').filter({ hasText: 'Explorers’ Guild' }).tap();
      await nearlyThere(page);
      // (The Guild Master is one of the downloaded models: the single file has no such person, and
      // shows the guild's own box.)
      await page
        .locator(`#tpan${process.env.TEST_DIST ? '' : '.tk'} [data-ta=ex]`)
        .tap({ timeout: 90000 });
      await page.waitForSelector('#wild:not([hidden]) .mistOffer');
      // (What went wrong came a frame later: the box that was closed is told its size is gone.)
      await page.evaluate(
        () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))),
      );
      eq(await page.locator('.crash').count(), 0, 'nothing broke');
    }),
  'planning a trip warns when the dungeon may break before they are home': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      const warned = days =>
        page.evaluate(days => {
          S.clearedAt = worldNow() - LIMIT + days * DAY;
          UI.tab = 'wild';
          draw();
          return byId('wild').textContent.includes('They may not be home by then');
        }, days);
      eq(await warned(2), true, 'it breaks on their second day');
      eq(await warned(8), false, 'it breaks after they are back: a trip takes seven days at most');
    }),
  'the tax question only says “Find them work” while work can still be enough': () =>
    withPage(phone(SMALL), async page => {
      await newGame(page, 2);
      for (const [saved, says, tab] of [
        [TAX_NEAR, 'tax.leave', 'def'],
        [0, 'tax.unpaid', 'town'],
      ]) {
        await page.evaluate(saved => {
          SET.town = 'map';
          UI.tab = 'town';
          draw();
          for (const c of allC()) {
            c.tax = { at: worldNow() + DAY / 2 };
            resident(c).coin = TAX.due;
          }
          resident(allC()[0]).coin = saved;
        }, saved);
        const leave = page.locator('#taxdlg[open] [data-tax=leave]');
        await leave.waitFor();
        eq(await leave.textContent(), await page.evaluate(k => t(k), says), 'saved ' + saved);
        await page.waitForTimeout(800); // (a tap as the question appears is not an answer)
        await leave.tap();
        eq(await page.evaluate(() => UI.tab), tab, 'where it leads, saved ' + saved);
      }
    }),
};
