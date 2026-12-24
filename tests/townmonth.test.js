// The faults two towns played for a month and more by touch turned up on their pages: a careful
// player's, and one's who ignores the tax (the rules' part: tests/rules/townmonth.test.js).
const { withPage, newGame, ok, eq } = require('./lib');
const phone = seed => ({ seed, viewport: { width: 840, height: 640 }, touch: true });
const low = seed => ({ seed, viewport: { width: 640, height: 360 }, touch: true });
const jail = () => {
  for (const c of allC()) c.jail = { at: worldNow() + 20 * 864e5, debt: 1000 };
  S.bench = allC();
  S.champs = [];
};

module.exports = {
  'the list of buildings can be left, and no panel lies over it': () =>
    withPage(phone('month-build'), async page => {
      await page.setViewportSize({ width: 844, height: 390 });
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        UI.msel = 0;
        draw();
      });
      await page.locator('[data-bk="farm"]').tap();
      const [panel, bar] = await page.evaluate(() =>
        ['.ip', '.bb'].map(s => document.querySelector(s).getBoundingClientRect().toJSON()),
      );
      ok(panel.bottom <= bar.top, `the panel ends (${panel.bottom}) above the cards (${bar.top})`);
      for (const k of await page.evaluate(() => Object.keys(BLD))) {
        const card = page.locator(`[data-bk="${k}"]`);
        if (!(await card.count())) continue;
        await card.tap();
        const cut = await page.evaluate(() => {
          const p = document.querySelector('.ip');
          return p.scrollHeight - p.clientHeight;
        });
        ok(cut < 90, `${k}: little of its panel is below the fold (${cut})`);
      }
      await page.locator('[data-act="leave"]').tap();
      eq(await page.locator('[data-bk]').count(), 0, 'the list is gone');
      eq(await page.evaluate(() => S.plots[0]), null, 'nothing was built');
    }),

  'what a promotion costs can be read on its bars': () =>
    withPage(phone('month-promo'), async page => {
      await newGame(page, 0);
      const light = await page.evaluate(() => {
        Object.assign(UI, { view: 'game', tab: 'units', usel: 0, ugrid: false });
        draw();
        const lum = c => {
          const [r, g, b] = c.match(/[\d.]+/g).map(Number);
          return (0.3 * r + 0.6 * g + 0.1 * b) / 255;
        };
        const bar = document.querySelector('.dt .mb');
        return [
          getComputedStyle(bar.querySelector('em')).color,
          getComputedStyle(bar).backgroundColor,
        ].map(lum);
      });
      ok(light[0] - light[1] > 0.5, 'light words on a dark bar: ' + light);
    }),

  'with everyone in jail the town says so, and nobody walks its streets': () =>
    withPage(phone('month-jail'), async page => {
      await newGame(page, 0);
      await page.evaluate(jail);
      const seen = await page.evaluate(() => {
        SET.t3d = true;
        SET.town = 'walk';
        UI.view = 'game';
        UI.tab = 'town';
        S.evNew = '';
        const view = townView();
        SET.town = 'map';
        draw();
        const tip = document.getElementById('fsay').textContent,
          walk = document.querySelectorAll('[data-act="walk"]').length;
        for (const c of allC()) delete c.jail;
        SET.town = 'walk';
        const free = townView();
        SET.town = 'map';
        draw();
        return { view, tip, walk, free, empty: document.getElementById('fsay').textContent };
      });
      eq([seen.view, seen.walk], ['map', 0], 'only the map, with no way into the streets');
      ok(/in jail/.test(seen.tip) && !/new town/.test(seen.tip), 'the tip: ' + seen.tip);
      eq(seen.free, 'walk', 'free again, they walk');
      ok(!/can still fight/.test(seen.empty), 'nobody is in the party: ' + seen.empty);
    }),

  'a wrecked inn is what the fairy speaks of first, even to a town with few champions': () =>
    withPage(phone('month-wreck'), async page => {
      await newGame(page, 0);
      const tip = await page.evaluate(() => {
        S.bench = [];
        S.champs.length = 1;
        S.evNew = '';
        S.lodge.hp = 0;
        draw();
        return document.getElementById('fsay').textContent;
      });
      ok(/repair/.test(tip), 'the tip: ' + tip);
    }),

  'the journal sends a quest’s player to where battles start, and counts one win': () =>
    withPage(phone('month-journal'), async page => {
      await newGame(page, 0);
      const [quest, hall] = await page.evaluate(() => {
        S.champs[0].pers = 'Brave';
        document.getElementById('journal-open').onclick();
        document.querySelector('[data-j="tab"][data-value="Quests"]').click();
        const at = () => document.getElementById('journal').innerText;
        const quest = at();
        S.fallen = [{ n: 'Old Friend', r: 'Tank', L: 1 }];
        S.journal.honors = [{ name: 'Old Friend', wins: 1 }];
        document.querySelector('[data-j="tab"][data-value="Heroes"]').click();
        return [quest, at()];
      });
      ok(quest.includes('Dungeon portal'), 'where to go: ' + quest);
      ok(/1 win\b/.test(hall), 'one win: ' + hall);
    }),

  'the room of the Town Hall has its name, the one on the map and its sign': () =>
    withPage(phone('month-hall'), async page => {
      await newGame(page, 0);
      const names = await page.evaluate(() => {
        SET.town = 'map';
        enterRoom('guard');
        const room = document.getElementById('inside').innerText;
        inClose();
        return [room.includes(t('map.guard')), /guardhouse/i.test(room)];
      });
      eq(names, [true, false], 'the Town Hall, not a guardhouse');
    }),

  'on a low screen every button of a building is in sight': () =>
    withPage(low('month-low'), async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        SET.town = 'map';
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [] };
        UI.msel = 0;
        draw();
      });
      const cut = await page.evaluate(() => {
        const edge = document.querySelector('.ip').getBoundingClientRect().bottom;
        return ['openwk', 'up'].map(a => {
          const b = document.querySelector(`.ip [data-act="${a}"]`).getBoundingClientRect();
          return (Math.min(edge, b.bottom) - b.top) / b.height > 0.7;
        });
      });
      eq(cut, [true, true], 'Manage workers and Upgrade show');
    }),

  'who can take a post comes into sight when the post is tapped': () =>
    withPage(low('month-post'), async page => {
      await newGame(page, 0);
      for (const [tab, post, who] of [
        ['def', '[data-ds="0"]', '[data-dh]'],
        ['lodge', '[data-cf="0"]', '[data-hc]'],
        ['work', '[data-ws="0"]', '[data-wh]'],
      ]) {
        await page.evaluate(tab => {
          S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [] };
          Object.assign(UI, { view: 'game', tab, wk: 0 });
          draw();
          scrollTo(0, 0);
        }, tab);
        await page.locator(post).tap();
        const top = await page.evaluate(
          who => innerHeight - document.querySelector(who).getBoundingClientRect().top,
          who,
        );
        ok(top > 60, `${tab}: the first of them shows (${Math.round(top)} px)`);
      }
    }),

  'what was given to a champion can be put on at once, on a low screen too': () =>
    withPage(low('month-give'), async page => {
      await newGame(page, 0);
      await page.evaluate(() => {
        for (let i = 0; i < 12; i++) S.stash.push(newItem(1));
        Object.assign(UI, { view: 'game', tab: 'inv', usel: 0, dbag: 'stash' });
        draw();
      });
      await page.locator('[data-h="6"]').tap();
      await page.locator('#gv').tap();
      ok(
        await page.evaluate(() => {
          const b = document.getElementById('eq').getBoundingClientRect(),
            body = document.querySelector('.dbody').getBoundingClientRect();
          return b.bottom <= body.bottom + 1;
        }),
        'Equip is in sight',
      );
    }),

  'a newcomer who has gone to jail is no longer said to wait in the reserve': () =>
    withPage(phone('month-came'), async page => {
      await newGame(page, 1);
      const tips = await page.evaluate(() => {
        const c = S.bench[0],
          say = () => (draw(), document.getElementById('fsay').textContent);
        Object.assign(UI, { view: 'game', tab: 'town' });
        portal().came = c.name;
        const before = say();
        c.jail = { at: worldNow() + 864e5, debt: 1000 };
        return [before, say()].map(x => /waits in your reserve/.test(x));
      });
      eq(tips, [true, false], 'the tip before and after');
    }),
};
