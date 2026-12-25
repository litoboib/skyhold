// What a find leaves with the party for a while (js/findmore.js, js/findlast.js) is theirs once: the
// same thing is not sold to them a second time, and closing the game takes none of it away. By the
// rules alone.
/* global ready, meet */ // (findstage.js puts them in the game)
const { withGame, eq } = require('./lib'),
  { setOut } = require('./findstage');

module.exports = {
  'a standing stone is not asked about while its gift lasts: nobody pays twice for one night': () =>
    withGame({ seed: 'twice' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const r = meet('stone', 5),
          m = r.mist,
          // Another stone where they stand, an hour of the trip later: do they ask about it?
          another = () => {
            ready();
            m.finds = [{ kind: 'stone', x: r.lead.x, y: r.lead.y, day: 0, seed: 9 }];
            return findsNow(r).length;
          };
        askChoose(r, 'give');
        const res = { paid: 100 - m.crystals, until: m.gift / m.hour };
        r.t += m.hour;
        res.again = another();
        res.kept = [m.crystals, m.gift / m.hour];
        // Closing the game takes nothing of it away.
        save();
        setS(JSON.parse(localStorage.getItem('skyhold')));
        recoverMist();
        const back = trip();
        res.reopened = [back.mist.gift / back.mist.hour, giftMul(back)];
        // After dawn the gift is over, and a stone is worth asking about again.
        r.t = m.gift;
        tickMore(r);
        res.after = [giftMul(r), another()];
        return res;
      });
      eq(
        r,
        { paid: 50, until: 24, again: 0, kept: [50, 24], reopened: [24, 1.1], after: [1, 1] },
        'one gift, one price',
      );
    }),

  'thick mist about them is kept through closing the game, and no second bank is met in it': () =>
    withGame({ seed: 'thick-twice' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const r = meet('thick', 5),
          m = r.mist,
          another = () => {
            ready();
            m.finds = [{ kind: 'thick', x: r.lead.x, y: r.lead.y, day: 0, seed: 9 }];
            return findsNow(r).length;
          };
        askChoose(r, 'through');
        const res = { paid: m.crystals - 100, hours: (m.thick - r.t) / m.hour };
        res.in = [inThick(r), sightMul(r), huntMul(r)];
        r.t += m.hour;
        res.again = another();
        save();
        setS(JSON.parse(localStorage.getItem('skyhold')));
        recoverMist();
        const back = trip();
        res.reopened = [inThick(back), sightMul(back), huntMul(back)];
        r.t = m.thick;
        tickMore(r);
        res.after = [inThick(r), sightMul(r), huntMul(r), another()];
        return res;
      });
      eq(
        r,
        {
          paid: 60,
          hours: 6,
          in: [true, 0.5, 2],
          again: 0,
          reopened: [true, 0.5, 2],
          after: [false, 1, 1, 1],
        },
        'six hours of it, once',
      );
    }),
};
