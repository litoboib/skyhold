// Potions beside the rule of resting (js/raidrest.js; the owner: in combat health comes back only
// from a healer's spells, potions and one's own skill or gear, mana only from a mana potion; nobody
// rests while the party has a fight on): a potion gives its own amount and nothing more.
/* global A, H, T, foe, run, bag */ // (made in the game by fightstage.js and `bags`)
const { ok, eq } = require('./lib'),
  { fight } = require('./fightstage');

// Everyone is at half health with half their mana, and nobody strikes, casts or has a skill or gear
// that brings health back. bag(u, k, q): u's bag holds only q potions of kind k.
const bags = `() => {
  R.units.forEach(u => {
    Object.assign(u.c, { tskills: [], dskills: [], heals: [] });
    Object.assign(u, { hp: u.max / 2, mmax: 200, mp: 100, cd: 1e6, rcd: 1e6, calm: 0 });
    u.c.inv = u.c.inv.map(() => null);
  });
  globalThis.bag = (u, k, q = 1) => (u.c.inv[0] = { k, q });
}`;
const thirsty = (seed, fn) =>
  fight('potion ' + seed, 3, async game => {
    await game.evaluate(bags);
    await fn(game);
  });

module.exports = {
  'in a fight a potion gives its own amount, once, and starts nobody’s rest': thirsty(
    'fight',
    async game => {
      const r = await game.evaluate(() => {
        // A goblin far off is after the tank: that is a fight for all three.
        foe(T.x, T.y - 500);
        run(0.05);
        const at = () => R.units.map(u => [u.hp / u.max, u.mp]),
          out = [];
        for (const k of POTIONS) {
          R.units.forEach(u => Object.assign(u, { hp: u.max * 0.2, mp: 60, bagCd: 0 }));
          bag(A, k);
          const said = raidUseItem(A, 0);
          run(RAID.calm + 4);
          out.push({ k, said, left: A.c.inv[0], now: at(), rests: R.units.map(u => u.calm > 1) });
        }
        return {
          out,
          order: R.units.indexOf(A),
          heal: POTION.potion.heal,
          mana: POTION.tonic.mana,
        };
      });
      eq([r.order, r.heal, r.mana], [2, 0.4, 60]);
      const got = {
        potionS: [0.4, 60],
        potion: [0.6, 60],
        potionL: [0.9, 60],
        tonicS: [0.2, 90],
        tonic: [0.2, 120],
        tonicL: [0.2, 180],
      };
      eq(
        r.out.map(o => o.k),
        Object.keys(got),
        'every kind',
      );
      for (const o of r.out) {
        eq([o.said, o.left], ['', null], o.k + ': drunk, and gone');
        const [a, b, c] = o.now;
        eq([...a, ...b], [0.2, 60, 0.2, 60], o.k + ': the other two get nothing');
        ok(Math.abs(c[0] - got[o.k][0]) < 0.01 && c[1] === got[o.k][1], `${o.k}: ${c}`);
        eq(o.rests, [false, false, false], o.k + ': nobody rests');
      }
    },
  ),

  'drinking neither ends a rest nor hurries it, and never goes past full': thirsty(
    'rest',
    async game => {
      const r = await game.evaluate(() => {
        // Nothing is awake: they rest. The Archer drinks, the healer does not.
        run(RAID.calm + 0.1);
        const gain = (u, secs) => {
            const [hp, mp] = [u.hp, u.mp];
            run(secs);
            return [(u.hp - hp) / u.max / secs, (u.mp - mp) / secs];
          },
          before = gain(A, 2);
        bag(A, 'potionS');
        const said = raidUseItem(A, 0),
          calm = A.calm >= RAID.calm,
          after = gain(A, 2);
        Object.assign(A, { hp: A.max * 0.9, mp: 150, bagCd: 0 });
        bag(A, 'potionL');
        raidUseItem(A, 0);
        const hp = A.hp === A.max;
        A.bagCd = 0;
        bag(A, 'tonicL');
        raidUseItem(A, 0);
        const mp = A.mp === A.mmax;
        // At full they keep what they carry.
        A.bagCd = 0;
        bag(A, 'potion');
        const why = raidUseItem(A, 0);
        run(1);
        return {
          said,
          calm,
          before,
          after,
          hp,
          mp,
          why: !!why,
          kept: A.c.inv[0]?.q,
          past: A.hp > A.max,
        };
      });
      eq([r.said, r.calm], ['', true], 'drunk while resting, and still at rest');
      for (const i of [0, 1])
        ok(Math.abs(r.before[i] - r.after[i]) < 1e-6, `as fast as before: ${r.before} ${r.after}`);
      eq([r.hp, r.mp, r.past], [true, true, false], 'full, and no more than full');
      eq([r.why, r.kept], [true, 1], 'at full health a potion is not wasted');
    },
  ),

  'a mana potion does not hide a spell: whoever casts is in combat, drinking or not': thirsty(
    'cast',
    async game => {
      const r = await game.evaluate(() =>
        [false, true].map(drinks => {
          Object.assign(H, { mp: 60, bagCd: 0, calm: 0 });
          run(RAID.calm + 1);
          const rested = H.calm >= RAID.calm;
          // In one moment they spend 20 mana on a spell and drink a potion of 60.
          if (drinks) {
            bag(H, 'tonic');
            raidUseItem(H, 0);
          }
          H.mp -= 20;
          run(0.05);
          return [rested, H.calm < 1];
        }),
      );
      eq(
        r,
        [
          [true, true],
          [true, true],
        ],
        'rested before, in combat after',
      );
    },
  ),

  'by themselves they drink when close to falling in a fight, and out of one keep it and rest':
    thirsty('alone', async game => {
      const r = await game.evaluate(() => {
        R.units.forEach(u => Object.assign(u, { hp: u.max * 0.25 }));
        for (const u of [T, H, A]) bag(u, 'potion');
        run(RAID.calm + 2);
        const kept = R.units.map(u => u.c.inv[0]?.q),
          rested = R.units.every(u => u.hp > u.max * 0.25);
        R.units.forEach(u => Object.assign(u, { hp: u.max * 0.25 }));
        // Now a goblin is after the tank. The one the player steers waits for the player.
        A.manual = true;
        foe(T.x, T.y - 300);
        run(0.5);
        return { kept, rested, then: R.units.map(u => [!u.c.inv[0], u.hp > u.max * 0.6]) };
      });
      eq([r.kept, r.rested], [[1, 1, 1], true], 'no fight: the potions stay, rest does it');
      eq(
        r.then,
        [
          [true, true],
          [true, true],
          [false, false],
        ],
        'in a fight: who drank, and how full',
      );
    }),
};
