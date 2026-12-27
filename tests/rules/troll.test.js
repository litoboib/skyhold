// The Granary Troll, the goblin town's mini boss (js/troll.js): where he lives, his three moves and
// the answer to each, and what he guards. What the screen shows of him is in tests/troll.test.js.
/* global tank, healer, third, troll, run */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// Open ground on level 1 with a tank leading, a healer and one who shoots, and the troll alone, awake,
// `at` from the tank. Nobody strikes but he. `run(s, during)`: that many seconds.
const stage = `(${party})(1, 1);
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  R.map.grid.fill(1);
  var [tank, healer, third] = R.units,
    troll = R.gobs.find(g => g.mini);
  R.gobs = [troll];
  R.lead = tank;
  SET.taught = { 'raid.teach.lead': 1 };
  R.msgT = 0;
  R.units.forEach((u, i) =>
    Object.assign(u, { x: 450 + i * 20, y: 1300, hp: 1e6, max: 1e6, def: 0, cd: 1e9, mp: 0, scd: 1e9 }),
  );
  Object.assign(troll, { x: 450, y: 1270, spawnAt: 0, aggro: true, tgt: tank, cd: 1e9, mcd: 1e9 });
  troll.threat.clear();
  troll.threat.set(tank, 1e9);
  var run = (s, during) => {
    for (let i = 0; i < s * 20; i++) {
      R.units.forEach(u => (u.cd = 1e9));
      raidStep(0.05);
      if (during && during() === false) break;
    }
  };`;
const scene = (what, look) => withGame({}, async game => look(await game.evaluate(what, stage)));

module.exports = {
  'one troll lives in the Granary of the goblin town, and none in the Mist': () =>
    withGame({}, async game => {
      const r = await game.evaluate(party => {
        eval(`(${party})(1, 1)`);
        startDungeon(1);
        const g = R.gobs.filter(g => g.mini),
          chief = R.gobs.find(g => g.boss && !g.mini),
          out = [g.length, g[0].k, R.map.camps[g[0].camp].name, R.gobs.length, chief.k];
        out.push(Math.round((g[0].max / chief.max) * 100) / 100);
        // He wakes by himself, or with those who stand near him: not the whole Granary.
        for (const o of R.gobs)
          if (o !== g[0] && o.camp === g[0].camp) Object.assign(o, { x: 20, y: 20 });
        raidWake(g[0]);
        out.push(R.gobs.filter(o => o.aggro).length);
        RUN.busy = false;
        S.res.food = 100;
        startDungeon(1, { fed: 1 });
        return [...out, !!R.mist, R.gobs.filter(g => g.mini).length];
      }, String(party));
      eq(r, [1, 'granary_troll', 'Granary', 50, 'goblin_warchief', 0.59, 1, true, 0]);
    }),

  'the slam: whoever stays in the circle is hit, his fists stick, and he is hurt more': () =>
    scene(
      stage => {
        eval(stage);
        const out = {};
        run(6, () => !troll.windup);
        out.act = troll.act;
        out.r = troll.windup.radius;
        const z = troll.windup;
        // (The tank is the player's and stays; the third is put well out of it.)
        Object.assign(tank, { x: z.x, y: z.y + 10 });
        Object.assign(third, { x: z.x + 200, y: z.y });
        const was = [tank.hp, third.hp];
        run(2, () => !!troll.windup);
        out.hurt = [tank.hp < was[0], third.hp < was[1]];
        out.stuck = troll.daze;
        const at = [troll.x, troll.y],
          hp = troll.hp;
        raidHurtGob(troll, 10, null, '');
        out.open = hp - troll.hp;
        run(1);
        out.still =
          Math.hypot(troll.x - at[0], troll.y - at[1]) < 20 && !troll.windup && !troll.aim;
        run(3, () => troll.daze > 0);
        const now = troll.hp;
        raidHurtGob(troll, 10, null, '');
        out.after = now - troll.hp;
        out.taught = !!SET.taught['raid.teach.troll'];
        return out;
      },
      r => {
        eq([r.act, r.r, r.hurt, r.stuck], ['slam', 60, [true, false], 2], 'the slam');
        eq([r.open, r.after], [15, 10], 'hurt half as much again while stuck, and only then');
        eq([r.still, r.taught], [true, true], 'he stays, and the player is told once');
      },
    ),

  'the sack: thrown at whoever stands furthest off, it misses one who moves': () =>
    scene(
      stage => {
        eval(stage);
        const out = {};
        troll.next = { slam: 1e9, sack: 0, charge: 1e9, any: 0 };
        Object.assign(third, { x: 450, y: 1500 });
        run(1, () => !troll.windup);
        const z = troll.windup;
        out.at = [troll.act, rdist(z, third) < 20];
        out.zones = dangerSpots().length;
        // Nobody steers the third: they step off it by themselves.
        const was = third.hp;
        let flew = false;
        run(2, () => ((flew ||= R.fx.some(f => f.k === 'sack')), !!troll.windup));
        out.missed = third.hp === was;
        out.flew = flew;
        out.free = !(troll.daze > 0);
        return out;
      },
      r => {
        eq(r, { at: ['sack', true], zones: 1, missed: true, flew: true, free: true });
      },
    ),

  'the charge: only when hurt; it runs down whoever is on the line, and a wall dazes him': () =>
    scene(
      stage => {
        eval(stage);
        const out = {};
        troll.next = { slam: 1e9, sack: 1e9, charge: 0, any: 0 };
        Object.assign(tank, { x: 450, y: 1400 });
        Object.assign(healer, { x: 700, y: 1270 });
        Object.assign(third, { x: 720, y: 1290 });
        [healer, third].forEach(u => (u.hid = 1e9)); // (he goes for the tank)
        run(2);
        out.whole = !!troll.aim;
        troll.hp = troll.max * 0.4;
        Object.assign(troll, { x: 450, y: 1270 });
        Object.assign(tank, { x: 450, y: 1400 });
        // A wall across the street behind the tank.
        for (let c = 0; c < R.map.cols; c++) R.map.grid[50 * R.map.cols + c] = 0;
        run(2, () => !troll.aim);
        out.aims = !!troll.aim;
        const was = tank.hp;
        run(3, () => !(troll.daze > 0));
        out.hit = tank.hp < was;
        out.once = troll.charge === null && troll.aim === null;
        out.dazed = troll.daze;
        out.wall = troll.y < 1500 && troll.y > 1440;
        // Aside of the line, and with no wall: nobody is hurt, and he is not dazed.
        R.map.grid.fill(1);
        run(4, () => troll.daze > 0);
        Object.assign(troll, { x: 450, y: 1270 });
        Object.assign(tank, { x: 450, y: 1400 });
        troll.next.charge = troll.next.any = 0;
        troll.next.charge = R.t;
        run(2, () => !troll.aim);
        out.again = !!troll.aim;
        const now = tank.hp;
        // (They stand there: by themselves they would go back to him.)
        run(4, () => (Object.assign(tank, { x: 510, y: 1400 }), !!troll.aim));
        out.missed = tank.hp === now;
        out.free = !(troll.daze > 0);
        out.taught = !!SET.taught['raid.teach.charge'];
        return out;
      },
      r => {
        eq(r, {
          ...{ whole: false, aims: true, hit: true, once: true, dazed: 2.5, wall: true },
          ...{ again: true, missed: true, free: true, taught: true },
        });
      },
    ),

  'a slow phone’s long steps change nothing: he never runs through a wall or off the map': () =>
    scene(
      stage => {
        eval(stage);
        const out = [];
        for (const dt of [0.016, 0.05, 0.25]) {
          R.map.grid.fill(1);
          for (let c = 0; c < R.map.cols; c++) R.map.grid[50 * R.map.cols + c] = 0;
          Object.assign(troll, { x: 450, y: 1270, daze: 0, charge: null, windup: null, tgt: tank });
          troll.aim = lineAlong(troll, Math.PI / 2, 0, TROLL.charge);
          troll.next = { slam: 1e9, sack: 1e9, charge: 1e9, any: 0 };
          for (let t = 0; t < 4 && !(troll.daze > 0); t += dt) {
            R.t += dt;
            trollStep(troll, dt);
          }
          out.push(Math.round(troll.y));
        }
        return out;
      },
      r => {
        ok(r.every(y => y > 1460 && y < 1500 && Math.abs(y - r[0]) < 10), 'where he stops: ' + r); // prettier-ignore
      },
    ),

  'what he guards is paid with the win: a second piece of gear, and crystals; a lost battle pays none':
    () =>
      withGame({}, async game => {
        const pay = won =>
          game.evaluate(
            ([party, won]) => {
              eval(`(${party})(1, 1)`);
              S.dayWins = null;
              S.stash = [];
              startDungeon(1);
              if (won !== 'spared')
                raidHurtGob(
                  R.gobs.find(g => g.mini),
                  1e9,
                  null,
                  '',
                );
              const haul = R.haul;
              raidFinish(won !== 'lost');
              return { haul, gear: S.stash.filter(it => GEAR[it.k]).length };
            },
            [String(party), won],
          );
        const won = await pay('won'),
          spared = await pay('spared'),
          lost = await pay('lost');
        eq([won.haul, spared.haul], [30, 0], 'half of what the win pays');
        eq([won.gear - spared.gear, lost.gear], [1, 0], 'one more piece of gear, with a win only');
      }),
};
