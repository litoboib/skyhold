// The owner's rule on healing, out in the Mist: through a day, a night, meals, camps and whatever
// they find, health in a fight comes only from a healer's spells, potions and a champion's own
// skill or gear, and mana only from a mana potion; and whoever falls out there stays fallen. (The
// same below the town: calm.test.js.) By the rules alone.
const { withGame, eq, ok } = require('./lib'),
  { party } = require('../party');

// A party of 1★ sets out for 30 hours and leads itself; who answers the cards is a seeded dice.
const trip = (seed, take) => () =>
  withGame({ seed }, async game => {
    const r = await game.evaluate(
      `take => {
        (${party})(1, 1, take);
        const tank = S.champs[0],
          ring = Object.keys(BASES).find(b => BASES[b].stat?.regen && BASES[b].k === 'ring');
        // Every way to get health back: Second Wind, a ring that renews, and potions of three kinds.
        tank.tskills = ['wind'];
        tank.eq.ring1 = { k: 'ring', b: ring, p: 3, n: BASES[ring].n };
        for (const c of S.champs)
          c.inv = [{ k: 'potionS', q: 2 }, { k: 'potionL', q: 1 }, { k: 'tonicS', q: 2 }, ...Array(7).fill(null)]; // prettier-ignore
        S.res.food = 200;
        S.res.wood = 100;
        startDungeon(1, { fed: 7, kits: 3 });
        if (!R?.mist) throw Error('they did not set out');
        byItself(R, true);
        const dice = seededRng(7),
          m = R.mist,
          HEALS = ['potionS', 'potion', 'potionL'],
          TONICS = ['tonicS', 'tonic', 'tonicL'],
          used = ks => ks.map(k => R.used[k] || 0),
          sum = { fought: 0, asked: 0, odd: [], mana: [], back: [] };
        while (!R.over && R.t < 30 * m.hour) {
          if (m.ask && dice() < 0.02) {
            const can = askView(R)?.answers.filter(a => !a.off) || [];
            if (can.length && askChoose(R, can[Math.floor(dice() * can.length)].k)) sum.asked++;
          }
          const was = R.units.map(u => [u.hp, u.mp, (u.calm || 0) + 0.05 < RAID.calm - 1e-6, u.dead]),
            [spells, own] = [R.healed || 0, R.regained || 0],
            [sips, tonics] = [used(HEALS), used(TONICS)],
            most = Math.max(...R.units.map(u => u.max));
          raidStep(0.05);
          // The most this step can have given, from the sources the rule names.
          const health =
              (R.healed || 0) - spells + (R.regained || 0) - own +
              used(HEALS).reduce((a, n, i) => a + (n - sips[i]) * Math.round(most * POTION[HEALS[i]].heal), 0), // prettier-ignore
            mana = used(TONICS).reduce((a, n, i) => a + (n - tonics[i]) * POTION[TONICS[i]].mana, 0);
          let up = 0,
            more = 0;
          R.units.forEach((u, j) => {
            const [hp, mp, inCombat, dead] = was[j];
            if (dead && (!u.dead || u.hp > 0)) sum.back.push([u.name, R.t]);
            if (dead || !inCombat) return;
            sum.fought++;
            up += Math.max(0, u.hp - hp);
            more += Math.max(0, u.mp - mp);
          });
          const hour = Math.round(R.t / m.hour);
          if (up > health + 1e-6) sum.odd.push([hour, up, health, !!m.sleepUntil]);
          if (more > mana + 1e-6) sum.mana.push([hour, more, mana, !!m.sleepUntil]);
        }
        sum.own = R.regained || 0;
        sum.hours = Math.round(R.t / m.hour);
        sum.fell = R.units.filter(u => u.dead).map(u => u.name);
        sum.living = allC().map(c => c.name);
        return sum;
      }`,
      take,
    );
    ok(r.fought > 5000 && r.asked > 0, 'long fights and answered cards: ' + JSON.stringify(r));
    eq(r.odd.slice(0, 3), [], 'health in a fight from none of the sources (hour, got, could)');
    eq(r.mana.slice(0, 3), [], 'mana in a fight without a mana potion (hour, got, could)');
    eq(r.back, [], 'the fallen who stood up again');
    eq(
      r.fell.filter(n => r.living.includes(n)),
      [],
      'whoever fell is gone from the town',
    );
  });

module.exports = {
  'out in the Mist, with a healer: health and mana in a fight come only from what the rule names':
    trip('mist-healer', [0, 1, 2]),
  'out in the Mist, without a healer: only their own skill, gear and potions, and the fallen stay so':
    trip('mist-alone', [0, 2, 3]),
};
