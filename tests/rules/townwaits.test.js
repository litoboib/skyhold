// The two workshops that stand in Stonebridge before the player builds them (WAITS in
// js/stonebridgespots.js): the Blacksmith and the Apothecary are places of their own from the
// start, each a landmark that leads to its door, until a Smithy, Forge or Apothecary is built and
// moves in (the owner, 25 December 2026: "Where's the blacksmith?").
const { withGame, eq } = require('./lib');

module.exports = {
  'the Blacksmith and the Apothecary are places from the start, and give way to what is built':
    () =>
      withGame(async game => {
        const r = await game.evaluate(() => {
          const empty = Array(8).fill(null),
            with_ = k => empty.map((p, i) => (i === 2 ? { k, l: 1, hp: 10, w: [] } : null)),
            waiting = plots => Object.keys(placeSpots(plots)).filter(k => k in WAITS),
            at = k => placeSpots(empty)[k].at.map(n => +n.toFixed(1));
          return {
            waits: WAITS,
            empty: waiting(empty),
            smithy: [waiting(with_('smithy')), placeSpots(with_('smithy'))[2].model],
            forge: [waiting(with_('forge')), placeSpots(with_('forge'))[2].model],
            apoth: [waiting(with_('apoth')), placeSpots(with_('apoth'))[2].model],
            farm: waiting(with_('farm')),
            stands: [at('blacksmith'), at('apothecary')],
          };
        });
        eq(
          r,
          {
            waits: { blacksmith: 'smithy', apothecary: 'apoth' },
            empty: ['blacksmith', 'apothecary'],
            smithy: [['apothecary'], 'blacksmith'],
            forge: [['apothecary'], 'blacksmith'],
            apoth: [['blacksmith'], 'apothecary'],
            farm: ['blacksmith', 'apothecary'],
            stands: [
              [-36.5, 5.8],
              [22.8, 4],
            ],
          },
          'the waiting workshops',
        );
      }),

  'each is in Find a landmark, which leads on foot to its door': () =>
    withGame(async game => {
      const r = await game.evaluate(() => {
        const bad = [];
        standing(Array(8).fill(null));
        for (const model in WAITS) {
          const point = LANDMARKS.find(p => p.key === 'sbm.' + model),
            door = placeDoor(placeSpots(Array(8).fill(null))[model]);
          if (!point) {
            bad.push('no landmark for ' + model);
            continue;
          }
          if (Math.hypot(point.door[0] - door.x, point.door[1] - door.z) > 0.05)
            bad.push(model + ' landmark is not at its door: ' + [door.x, door.z]);
          if (blocked(...point.door)) bad.push(model + ' door is blocked');
          const way = route(0, 11, ...point.door),
            end = way.at(-1) || [NaN, NaN];
          if (!(Math.hypot(end[0] - point.door[0], end[1] - point.door[1]) < 0.01))
            bad.push('no way to ' + model);
          if (!TEXT[point.key] || !TEXT['sbm.wait.' + model] || !TEXT['sq.place.' + model])
            bad.push('no words for ' + model);
        }
        // The walk's list of places has them too, each naming what to build.
        setS({ ...S, plots: Array(8).fill(null) });
        const walk = twPlaces()
          .filter(q => q.wait)
          .map(q => [q.key, q.n, q.wait]);
        return { bad, walk };
      });
      eq(
        r,
        {
          bad: [],
          walk: [
            ['blacksmith', 'Blacksmith', 'smithy'],
            ['apothecary', 'Apothecary', 'apoth'],
          ],
        },
        'the landmarks',
      );
    }),
};
