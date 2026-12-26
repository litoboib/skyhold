// Talking to somebody inside a building, on small sideways phones, and the inn's own page.
const { withPage, newGame, ok, eq } = require('./lib');

const SMALL = { width: 640, height: 360 };
// In the barracks with one champion beside you, and nobody else.
const beside = async (page, talk = true) => {
  await newGame(page, 3);
  await page.evaluate(talk => {
    SET.town = 'map';
    S.plots[0] = { k: 'barracks', l: 3, hp: 900, w: [], made: 0 };
    calcB();
    enterRoom(0);
    const m = IN.men.find(m => m !== IN.you && m.c);
    IN.men = [IN.you, m];
    IN.room.props = [];
    Object.assign(m, { x: IN.you.x + 24, y: IN.you.y, path: [] });
    IN.you.path = [];
    if (talk) inTap(m.x, m.y);
  }, talk);
};
const talking = async page => {
  await page.waitForSelector('#ipan:not([hidden]) [data-ia="chat"]');
  await page.evaluate(() => document.querySelector('#ipan [data-ia="chat"]').click());
  await page.waitForSelector('#ipan:not([hidden]) [data-ia="bye"]');
};

module.exports = {
  'saying goodbye in a room ends the talk': () =>
    withPage({ viewport: SMALL, touch: true, seed: 'roomtalk' }, async page => {
      await beside(page);
      await talking(page);
      await page.tap('#ipan [data-ia="bye"]');
      eq(await page.evaluate(() => [IN.sel, byId('ipan').hidden]), [null, true], 'closed');
    }),
  'nothing lies over the answers of somebody in a room': () =>
    withPage({ viewport: SMALL, touch: true, seed: 'roomtalk' }, async page => {
      await beside(page);
      await talking(page);
      // Someone else steps closer: the round button now offers to talk to them.
      const offered = await page.evaluate(() => {
        const [you, m] = IN.men;
        IN.men.push({
          ...m,
          c: allC().find(c => c !== you.c && c !== m.c),
          x: you.x - 4,
          y: you.y,
        });
        nearHud('inside');
        const b = qs(document, '#inside > .nbub');
        return !b.hidden && !!nearNow('inside');
      });
      ok(offered, 'somebody else is near');
      const covered = await page.evaluate(() =>
        [...document.querySelectorAll('#ipan button')]
          .filter(b => {
            const r = b.getBoundingClientRect(),
              n = qs(document, '#inside > .nbub').getBoundingClientRect();
            return (
              n.width > 0 &&
              n.left < r.right &&
              n.right > r.left &&
              n.top < r.bottom &&
              n.bottom > r.top
            );
          })
          .map(b => b.textContent),
      );
      eq(covered, [], 'answers under the round button');
    }),
  'somebody near you in a room has their name over them once': () =>
    withPage({ viewport: SMALL, touch: true, seed: 'roomtalk' }, async page => {
      await beside(page, false);
      const names = await page.evaluate(() => {
        const g = ctx2d(document.createElement('canvas')),
          said = [],
          n = nearOf('inside', 1e4);
        g.fillText = s => void said.push(s);
        nearHud('inside');
        nearMark('inside', g, () => ({ x: 100, y: 100 }), 0);
        return [!!n?.person, said];
      });
      eq(names, [true, []], 'the ring adds no second name');
    }),
  'they thank you for a promise, and tell no news of themselves': () =>
    withPage({ viewport: SMALL, touch: true, seed: 'roomtalk' }, async page => {
      await beside(page);
      await talking(page);
      const [name, thanks, rumor, none] = await page.evaluate(() => {
        const c = IN.men[1].c,
          life = resident(c),
          ask = a => {
            const s = { you: IN.you, sel: { m: IN.men[1] }, msg: '' };
            conversation(s, a, 'ia');
            return s.msg;
          };
        life.quest = null;
        const p = ask('promise');
        life.rumor = c.name + ' sang all night.';
        ledger().news.unshift({ line: c.name + ' is tired.' }, { line: 'The mill turns again.' });
        const r = ask('rumor');
        ledger().news.length = 0;
        return [c.name, p, r, ask('rumor')];
      });
      ok(thanks.includes('Thank you. I will not forget it.'), 'thanks: ' + thanks);
      ok(thanks.includes(name + ' asked for help'), 'what it is about stands under it: ' + thanks);
      ok(rumor.includes('The mill turns again.'), 'news of somebody else: ' + rumor);
      ok(none.includes('The old well'), 'and none at all: ' + none);
    }),
  'the inn promises nobody more than 100 happiness, and "24 days" stays on one line': () =>
    withPage(
      { viewport: { width: 840, height: 640 }, touch: true, seed: 'roomtalk' },
      async page => {
        await newGame(page, 3);
        const [said, days] = await page.evaluate(() => {
          SET.t3d = false;
          SET.town = 'map';
          UI.view = 'game';
          UI.tab = 'lodge';
          for (const c of allC()) {
            resident(c).coin = 180;
            c.tax = { at: worldNow() + 24 * 24 * 36e5 };
          }
          const said = [];
          for (const lv of [1, 4, 5]) {
            S.lodge.lv = lv;
            lodgeFix();
            draw();
            const text = byId('lodge').innerText;
            said.push([...text.matchAll(/settles around (\d+)/g)].map(m => Number(m[1])));
          }
          const line = [...document.querySelectorAll('#lodge .rm small')].find(e =>
            e.textContent.startsWith('Tax:'),
          );
          return [said, line.textContent.split(' · ')[1]];
        });
        eq(
          said,
          [[70, 80], [100, 100], [100]],
          'at levels 1, 4 and 5, and what the next one gives',
        );
        eq(days, '24\u00a0days', 'the days');
      },
    ),
};
