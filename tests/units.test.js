// Champion screens whose rules live in units.js: dissolving into essence, star promotion and the
// "all lost" screen.
const { withPage, newGame, ok, eq } = require('./lib');

module.exports = {
  'dissolving a reserve champion gives essence and tells the player': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        const c = S.bench[0],
          ess0 = S.res.essence || 0;
        UI.tab = 'synth';
        UI.syF = [];
        draw();
        document.querySelector(`[data-syf="${c.name}"]`).click();
        document.getElementById('sygo').click(); // asks to confirm
        document.getElementById('sygo').click();
        return {
          gone: !S.bench.includes(c),
          gain: (S.res.essence || 0) - ess0,
          msg: UI.sym,
          picks: UI.syF.length,
        };
      });
      ok(r.gone, 'the champion is still in the reserve');
      ok(r.gain > 0, 'no essence gained');
      ok(/essence/i.test(r.msg), 'no message: ' + r.msg);
      eq(r.picks, 0, 'picks cleared');
    }),
  'the promotion rite ends in a told result': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        const c = S.champs[0];
        c.star = 1;
        c.fl = 20;
        S.res.essence = 1000;
        S.manaCrystals = 5000;
        UI.tab = 'units';
        UI.ugrid = false;
        UI.usel = 0;
        draw();
        document.getElementById('promo').click(); // asks to confirm
        document.getElementById('promo').click();
        const alive = allC().includes(c);
        return { msg: UI.promoMsg, star: c.star, alive, usel: UI.usel, paid: S.res.essence < 1000 };
      });
      ok(r.paid, 'the rite cost nothing');
      ok(r.msg && !/promo\./.test(r.msg), 'no message: ' + r.msg);
      ok(r.alive ? r.star >= 1 : r.usel === 0, 'a result that does not fit: ' + JSON.stringify(r));
    }),
  'a fallen town shows the lost screen, and founding a new town starts over': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.champs = [];
        S.bench = [];
        S.fell = true; // it had fallen before towns stopped falling
        UI.tab = 'units';
        draw();
        const lost = document.getElementById('lost'),
          shown = !!lost && !lost.hidden;
        document.getElementById('found').click();
        return {
          shown,
          towns: (S.towns || []).length,
          tab: UI.tab,
          hidden: document.getElementById('lost').hidden,
        };
      });
      ok(r.shown, 'no lost screen');
      eq([r.towns, r.tab, r.hidden], [1, 'town', true], 'a new town, on the town screen');
    }),
};
