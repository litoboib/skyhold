// Small wording on the town's pages: one of a thing is never told as many, nothing costs "0 stone",
// a guest's words are the guest's, and the days and hours of a rest stay together.
const { withPage, newGame, eq } = require('./lib');
const PHONE = { viewport: { width: 640, height: 360 }, touch: true, seed: 'one' };

module.exports = {
  'the Journal: a pennant costs wood and no "0 stone", one champion is not "1 champions", a guest is quoted':
    () =>
      withPage(PHONE, async page => {
        await newGame(page, 1);
        const r = await page.evaluate(async () => {
          S.bench = [];
          S.champs.length = 1;
          UI.tab = 'town';
          SET.town = 'map';
          draw();
          qs(document, '#journal-open').click();
          const text = () => qs(document, '#journal main').innerText,
            tap = q => qs(document, '#journal ' + q).click(),
            dispatch = text().includes('1 champion in town');
          tap('[data-j=visit]');
          const met = qs(document, '#journal [role=status]').innerText,
            says = visitor()[1];
          tap('[data-value=Square]');
          return [
            dispatch,
            met.endsWith(`: “${says}”`),
            text().includes('4 wood · 2 stone'),
            /\b0 stone/.test(text().slice(text().indexOf('pennant'))),
          ];
        });
        eq(r, [true, true, true, false]);
      }),

  'one monster slain, one ration left, one champion: none is told as many': () =>
    withPage(PHONE, async page => {
      await newGame(page, 3);
      const r = await page.evaluate(() => {
        const q = { win: true, days: 7, home: ['Aria'], fallen: [], gear: [], notes: [], rest: 30 };
        const report = kills => {
          S.tripReport = {
            ...q,
            kills,
            crystals: 0,
            share: 0,
            wood: 0,
            stone: 0,
            herbs: 0,
            ore: 0,
          };
          const p = document.createElement('div');
          p.innerHTML = reportHtml();
          delete S.tripReport;
          return p.textContent.match(/[12] monsters? slain/)?.[0];
        };
        const out = [report(1), report(2)];
        S.res.food = S.res.wood = 60;
        S.manaCrystals = 250;
        fight(1, {});
        tripLeave();
        trip().mist.rations = 1;
        openTrip();
        out.push(qs(document, '#tripdlg').innerText.match(/\d+ rations?/)?.[0]);
        S.bench = [];
        S.champs.length = 1;
        out.push(gridHtml().match(/\d+ champions?/)?.[0]);
        return out;
      });
      eq(r, ['1 monster slain', '2 monsters slain', '1 ration', '1 champion']);
    }),

  "the days and hours of a rest are on one line of a champion's card": () =>
    withPage({ viewport: { width: 840, height: 640 }, touch: true, seed: 'one' }, async page => {
      await newGame(page, 3);
      const r = await page.evaluate(() => {
        S.champs[0].restUntil = worldNow() + 30 * 864e5;
        UI.view = 'game';
        Object.assign(UI, { tab: 'units', ugrid: true });
        draw();
        const words = qs(document, '#units .ccw').firstChild,
          at = words.data.search(/\d+d/),
          range = document.createRange();
        range.setStart(words, at);
        range.setEnd(words, words.length);
        return [words.data.slice(at).replace(/\s/g, ' '), range.getClientRects().length];
      });
      eq(r, ['30d 0h', 1]);
    }),
};
