// Mana crystals: the town's money and each champion's purse (js/money.js).
const { withGame, eq } = require('./lib');

module.exports = {
  'the town and a champion pay only what they have, and money never goes below nothing': () =>
    withGame(async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        S.manaCrystals = 0;
        resident(c).coin = 0;
        townGain(10);
        townGain(-5);
        earn(c, 4);
        earn(c, NaN);
        return [
          [townPay(11), townMoney(), townPay(4), townMoney(), townPay(-1), townPay(NaN)],
          [pays(c, 5), purse(c), pays(c, 3), purse(c), pays(c, NaN), purse(c)],
        ];
      });
      eq(r[0], [false, 10, true, 6, false, false], 'the town');
      eq(r[1], [false, 4, true, 1, false, 1], 'a champion');
    }),
};
