// The goblin warchief, the boss of the goblin town (js/warchief.js): his wide sweep, his war horn and
// his rage, and the answer to each. What the screen shows of him is in tests/goblinmodel.test.js.
/* global tank, healer, third, chief, run */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// Open ground on level 1 with a tank leading, a healer and one who shoots, and the warchief alone,
// awake, before the tank. Nobody strikes but he. `run(s, during)`: that many seconds.
const stage = `(${party})(1, 1);
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  R.map.grid.fill(1);
  var [tank, healer, third] = R.units,
    chief = R.gobs.find(g => g.k === 'goblin_warchief');
  R.gobs = [chief];
  R.lead = tank;
  SET.taught = { 'raid.teach.lead': 1 };
  R.msgT = 0;
  R.units.forEach((u, i) =>
    Object.assign(u, { x: 450 + i * 90, y: 1300, hp: 1e6, max: 1e6, def: 0, cd: 1e9, mp: 0, scd: 1e9 }),
  );
  Object.assign(chief, { x: 450, y: 1270, spawnAt: 0, aggro: true, tgt: tank, cd: 0, mcd: 3 });
  chief.threat.clear();
  chief.threat.set(tank, 1e9);
  var run = (s, during) => {
    for (let i = 0; i < s * 20; i++) {
      R.units.forEach(u => (u.cd = 1e9));
      raidStep(0.05);
      if (during && during() === false) break;
    }
  };`;
const scene = async what => {
  let r;
  await withGame({}, async game => (r = await game.evaluate(what, stage)));
  return r;
};

module.exports = {
  'the sweep: a red half circle before him, which hits whoever stands in it and nobody behind him':
    async () => {
      const r = await scene(stage => {
        eval(stage);
        chief.sweepAt = 0;
        run(3, () => !chief.windup);
        const z = chief.windup,
          at = (u, on, side = 0) =>
            Object.assign(u, {
              x: z.x + Math.cos(z.half) * on - Math.sin(z.half) * side,
              y: z.y + Math.sin(z.half) * on + Math.cos(z.half) * side,
              order: { k: 'move', x: u.x, y: u.y },
            }),
          half = z.half != null && Math.abs(z.half - Math.PI / 2) < 0.2,
          says = R.msg === t('raid.chief.sweep');
        const was = R.units.map(u => u.hp);
        run(2, () => {
          at(tank, 30);
          at(healer, -30);
          at(third, 20, 80);
          return !!chief.windup;
        });
        return { half, says, hit: R.units.map((u, i) => u.hp < was[i]) };
      });
      eq(r, { half: true, says: true, hit: [true, false, false] });
    },

  'champions nobody steers get out of the half circle by themselves': async () => {
    const r = await scene(stage => {
      eval(stage);
      R.lead = tank;
      Object.assign(third, { x: 470, y: 1300 });
      Object.assign(healer, { x: 430, y: 1310 });
      Object.assign(chief, { sweepAt: 0 });
      run(3, () => !chief.windup);
      const z = chief.windup,
        was = [healer, third].map(u => u.hp),
        stood = [healer, third].filter(u => inZone(u, z)).length;
      run(2, () => !!chief.windup);
      return { stood, hit: [healer, third].map((u, i) => u.hp < was[i]) };
    });
    eq(r, { stood: 2, hit: [false, false] });
  },

  'the war horn: at two thirds and one third of his health; broken it is lost, else goblins come':
    async () => {
      const r = await scene(stage => {
        eval(stage);
        const out = {},
          { n } = CHIEF.horn;
        run(1);
        out.early = !!chief.cast;
        chief.windup = null;
        chief.hp = chief.max * 0.6;
        run(1, () => !chief.cast);
        out.lifts = !!chief.cast;
        // The first is broken by the tank's Shield Bash: nobody comes, and he does not try it again.
        Object.assign(tank, { x: chief.x, y: chief.y + 25, mp: 100, kcd: 0 });
        out.bashed = raidBash(tank, true);
        run(6);
        out.broken = [!!chief.cast, R.gobs.length];
        // The second he blows to its end.
        chief.windup = null;
        chief.hp = chief.max * 0.3;
        run(8, () => R.gobs.length === 1);
        const came = R.gobs.slice(1);
        out.came = [
          came.length === n,
          came.every(g => g.k === 'goblin' && g.aggro && g.camp === chief.camp && g.max > 0),
          came.every(g => [g.atk, g.def, g.spd, g.mcd, g.x, g.y].every(Number.isFinite)),
          came.every(g => g.max < chief.max / RAID.bossHp),
        ];
        run(8);
        out.once = R.gobs.length === 1 + n;
        // His hall is free only once they have fallen too.
        raidHurtGob(chief, 1e9, tank, 'crit');
        out.held = !!R.map.camps[chief.camp].freed;
        came.forEach(g => raidHurtGob(g, 1e9, tank, 'crit'));
        out.freed = !!R.map.camps[chief.camp].freed;
        return out;
      });
      eq(r, {
        ...{ early: false, lifts: true, bashed: true, broken: [false, 1] },
        ...{ came: [true, true, true, true], once: true, held: false, freed: true },
      });
    },

  'the rage: below a third of his health he strikes and walks faster, to the end': async () => {
    const r = await scene(stage => {
      eval(stage);
      chief.horns = 9;
      chief.sweepAt = 1e9;
      const blows = () => {
        let n = 0,
          up = false;
        run(40, () => {
          if (chief.windup && !up) n++;
          up = !!chief.windup;
        });
        return n;
      };
      const calm = [haste(chief), blows()];
      chief.hp = chief.max * 0.3;
      return { calm, rage: [haste(chief), blows(), haste(chief)] };
    });
    eq([r.calm[0], r.rage[0], r.rage[2] > 1], [1, 1, true]);
    ok(r.rage[1] > r.calm[1], `${r.rage[1]} blows in a rage, ${r.calm[1]} before`);
  },

  'in the Mist the goblins he calls carry nothing and never come back': () =>
    withGame({}, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        chief.horns = 1;
        chief.hp = chief.max * 0.3;
        run(8, () => R.gobs.length === 1);
        return R.gobs.slice(1).map(g => [g.called, g.crystals]);
      }, stage);
      ok(r.length > 0 && r.every(([called, c]) => called && c === 0), JSON.stringify(r));
    }),
};
