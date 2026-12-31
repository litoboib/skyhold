// Fights where watching pays (docs/proposals/FIGHTS_NEXT.md, section 5): the tank's wall and the
// group heals when they are needed. What the screen shows of it is in tests/casts.test.js.
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A battle on level 1 with everyone where a case wants them: only the monsters it asks for.
const stage = `(${party})(1, 1);
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  if (R.raf) cancelAnimationFrame(R.raf);
  R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 30, y: 1800, cd: 99, scd: 0 }));`;

module.exports = {
  'a tank close to falling raises Shield Wall with no mana, and just after a Taunt': () =>
    withGame({ seed: 'wall' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.units.find(u => u.beh === 'tank'),
          g = R.gobs[0];
        Object.assign(g, { x: u.x + 20, y: u.y, aggro: true });
        const wall = how => {
          Object.assign(u, { hp: u.max * 0.3, wall: 0, wcd: 0 }, how);
          raidSkill(u, [g]);
          return u.wall > 0;
        };
        return [
          wall({ mp: 0, scd: 0 }),
          wall({ mp: 150, scd: 7 }),
          wall({ mp: 0, scd: 7, hp: u.max * 0.9 }),
          wall({ wcd: 5 }),
        ];
      }, stage);
      eq(r, [true, true, false, false], 'no mana, after a Taunt, healthy, not back yet');
    }),

  'a group heal waits for 2 hurt allies in a party of 3, and for 3 among more': () =>
    withGame({ seed: 'choir' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const h = R.units.find(u => u.beh === 'healer');
        h.c.heals = ['chorus'];
        const sung = hurt => {
          Object.assign(h, { mp: 300, cd: 0, hcd: {} });
          R.units.forEach((u, i) => (u.hp = u.max * (i < hurt ? 0.6 : 1)));
          return raidHeal(h, R.units, []);
        };
        const three = [sung(1), sung(2)];
        R.units.push({ ...R.units[0], name: 'Fourth', hots: [] });
        return [...three, sung(2), sung(3)];
      }, stage);
      eq(r, [false, true, false, true], 'one and two of three hurt; two and three of four');
    }),

  'the leader’s skills wait for the player, everyone else casts, and a new leader waits too': () =>
    withGame({ seed: 'lead' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const [tank, healer] = R.units,
          g = R.gobs[0];
        R.gobs = [g];
        // (A heal for one, whichever two the dice dealt: a healer with only heals for many would
        // rightly wait for a second friend to be hurt.)
        healer.c.heals = ['balm', 'radiance'];
        // Both have every reason to: a hurt friend, a tank close to falling, a monster on another.
        const cast = (set = undefined, how = () => {}) => {
          SET.lead = set;
          Object.assign(tank, { hp: tank.max * 0.3, wall: 0, wcd: 0, scd: 0, mp: 150 });
          Object.assign(healer, { mp: 300, cd: 0, hcd: {}, hgcd: 0, cast: null });
          Object.assign(g, { x: 450, y: 1700, aggro: true, hp: 1e6, cd: 99, atk: 0, warned: true });
          R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 30, y: 1800, order: null }));
          how();
          raidStep(0.05);
          return [tank.wall > 0, healer.mp < 300];
        };
        R.lead = tank;
        const out = { tank: cast(), self: cast('self') };
        R.lead = healer;
        out.healer = cast();
        out.ordered = cast(undefined, () => (healer.order = { k: 'attack', g }));
        out.attacks = cast(undefined, () => {}) && healer.cd > 0;
        R.auto = true;
        out.auto = cast();
        return out;
      }, stage);
      eq(r.tank, [false, true], 'the tank leads');
      eq(r.self, [true, true], 'the tank leads, and Settings say by themselves');
      eq(r.healer, [true, false], 'the healer leads now');
      eq(r.ordered, [true, false], 'the healer leads, told to attack');
      eq(r.attacks, true, 'a leader still attacks');
      eq(r.auto, [true, true], 'a battle on auto');
    }),

  'Shield Bash strikes, breaks a cast and dazes; a boss is broken but not dazed': () =>
    withGame({ seed: 'bash' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.lead,
          [g, near] = R.gobs;
        R.gobs = [g, near];
        // (Two plain goblins, whichever kinds the dice dealt: a kobold's snare would hold the tank
        // on the way, a powder goblin runs.)
        for (const x of R.gobs) Object.assign(x, { k: 'goblin', rng: 0 });
        // (One step, so that the fog lifts round them.)
        raidStep(0.01);
        const bash = (how = {}, who = {}) => {
          Object.assign(u, { x: 450, y: 1800, mp: 150, kcd: 0, order: null }, who);
          Object.assign(near, {
            x: 460,
            y: 1800,
            aggro: true,
            hp: 1e6,
            daze: 0,
            cast: null,
            cd: 99,
          });
          Object.assign(g, { x: 505, y: 1800, aggro: true, hp: 1e6, daze: 0, def: 0, boss: false });
          g.cast = { from: R.t, end: R.t + 3 };
          Object.assign(g, how);
          const why = raidCast(u, 'k:bash');
          return [
            why,
            !!g.cast,
            g.daze,
            150 - u.mp,
            Math.round(1e6 - g.hp) === Math.round(u.atk * 1.2),
          ];
        };
        const out = {
          goblin: bash(),
          boss: bash({ boss: true }),
          poor: bash({}, { mp: 10 }),
          soon: bash({}, { kcd: 5 }),
          far: bash({ x: 640 }).slice(1, 3),
          runs: [u.order?.bash, u.order?.g === g],
        };
        for (let i = 0; i < 40 && g.cast; i++) raidStep(0.05);
        out.there = [!!g.cast, rdist(u, g) < 80, u.order?.bash];
        // Dazed, it neither walks nor strikes; the daze wears off.
        const at = g.x;
        let still = 0;
        while (g.daze > 0) {
          raidStep(0.05);
          if (g.x === at) still++;
        }
        out.still = still >= 25;
        return out;
      }, stage);
      eq(r.goblin, ['', false, 1.5, 20, true], 'the casting goblin, though another stood nearer');
      eq(r.boss, ['', false, 0, 20, true], 'a boss');
      eq([!!r.poor[0], r.poor[1]], [true, true], 'with no mana');
      eq([!!r.soon[0], r.soon[1]], [true, true], 'before it is back');
      eq(r.runs, [true, true], 'one out of reach: the tank sets off');
      eq(r.there, [false, true, false], 'and bashes it on arriving');
      eq(r.still, true, 'it stands still while dazed');
    }),

  'without a shield there is no Shield Bash: not by a tap, nor by themselves': () =>
    withGame({ seed: 'bare' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.units.find(u => u.beh === 'tank'),
          [g] = R.gobs;
        R.gobs = [g];
        Object.assign(g, { k: 'goblin', rng: 0, hp: 1e6, aggro: true });
        raidStep(0.01);
        const go = off => {
          u.c.eq.off = off;
          const out = [];
          for (const [far, force] of [
            [40, true],
            [40, false],
            [180, true],
          ]) {
            Object.assign(u, { x: 450, y: 1800, mp: 150, kcd: 0, order: null });
            Object.assign(g, { x: 450 + far, y: 1800, daze: 0 });
            g.cast = { from: R.t - 2, end: R.t + 1 }; // (by themselves they are a little late)
            const a = raidAbilities(u).find(a => a.id === 'k:bash');
            if (force) out.push(raidCast(u, 'k:bash'), a.lacks(), !!u.order);
            else out.push(raidBash(u));
            out.push(!!g.cast, 150 - u.mp);
          }
          return out;
        };
        const no = t('raid.ab.bashBare');
        return {
          no,
          with: go({ k: 'shield', b: 'tower_shield', p: 2, n: 'T' }),
          none: go(null),
          blade: go({ k: 'weapon1h', b: 'sword', p: 2, n: 'S' }),
        };
      }, stage);
      const bare = [r.no, r.no, false, true, 0, false, true, 0, r.no, r.no, false, true, 0];
      eq(r.none, bare, 'nothing in the off hand');
      eq(r.blade, bare, 'no shield in it');
      eq(r.with, ['', '', false, false, 20, true, false, 20, '', '', true, true, 0], 'with one');
    }),

  'every tank has Shield Bash, one from before it too, and nothing is added to the save': () =>
    withGame({ seed: 'tanks' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const keys = Object.keys(S.champs[0]).join();
        startDungeon(1);
        const u = R.units.find(u => u.beh === 'tank'),
          has = () => raidAbilities(u).map(a => a.id),
          now = has();
        u.c.tskills = []; // (one from before Second Wind)
        return [now, has(), Object.keys(S.champs[0]).join() === keys];
      });
      eq(
        r[0],
        ['t:taunt', 'c:sweep', 'k:bash', 'r:wind', 'w:wall'],
        'four on the circles, Shield Wall beside them',
      );
      eq(r[1], ['t:taunt', 'c:sweep', 'k:bash', 'w:wall'], 'without Second Wind: four circles');
      eq(r[2], true, 'the save as it was');
    }),

  'Shadow Step and Spark break a cast; a plain blow does not': () =>
    withGame({ seed: 'spark' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.units.find(u => u.c.role === 'damage'),
          [g, near] = R.gobs;
        R.gobs = [g, near];
        R.lead = u;
        const how = (id, c) => {
          Object.assign(u.c, c);
          Object.assign(u, { x: 450, y: 1800, mp: 150, scd: 0, hcd: {}, beh: raidBeh(u.c) });
          Object.assign(near, { x: 480, y: 1800, aggro: true, hp: 1e6, agi: -100, cast: null });
          Object.assign(g, { x: 560, y: 1800, aggro: true, hp: 1e6, agi: -100 });
          g.cast = { from: R.t, end: R.t + 3 };
          if (id) raidCast(u, id);
          else raidStrike(u, g);
          // (A spell does its work as its bolt gets there: 0.2 seconds.)
          R.t += 0.25;
          raidLand();
          return !!g.cast;
        };
        return [
          how('d:shadowstep', { cls: 'Assassin', dskills: ['shadowstep'] }),
          how('m:Spark', { cls: 'Mage', el: 'lightning', dskills: [] }),
          how(null, { cls: 'Mage' }),
        ];
      }, stage);
      eq(r, [false, false, true], 'still casting after a Step, a Spark and a blow');
    }),

  'a shaman’s chant makes the goblins round it hit harder, unless it is broken or killed': () =>
    withGame({ seed: 'chant' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.lead,
          g =
            R.gobs.find(g => g.k === 'goblin_shaman') ||
            Object.assign(R.gobs[0], { k: 'goblin_shaman' }),
          mates = R.gobs.filter(o => o !== g && !o.boss).slice(0, 3);
        R.gobs = [g, ...mates];
        // (Plain goblins beside it, whichever kinds the dice dealt: a powder goblin among them
        // lights its fuse and is gone before it can strike.)
        for (const o of mates) Object.assign(o, { k: 'goblin', rng: 0 });
        const chant = during => {
          R.units.forEach(o =>
            Object.assign(o, { hp: 1e6, max: 1e6, cd: 99, mp: 0, x: 450, y: 1800 }),
          );
          Object.assign(g, {
            x: 450,
            y: 1700,
            aggro: true,
            dead: false,
            hp: 1e6,
            cd: 99,
            cast: null,
          });
          Object.assign(g, { tgt: u, chantAt: R.t, fury: 0, daze: 0 });
          g.threat.set(u, 1);
          // Two beside it, one far from it.
          mates.forEach((o, i) =>
            Object.assign(o, {
              x: 400 + i * 40,
              y: i === 2 ? 1100 : 1690,
              aggro: true,
              hp: 1e6,
              cd: 99,
              fury: 0,
              spd: 0,
            }),
          );
          const from = R.t;
          raidStep(0.05);
          const began = !!g.cast;
          if (during) during();
          while (g.cast && R.t < from + 5) raidStep(0.05);
          return { began, took: R.t - from, fury: [g, ...mates].map(o => o.fury > 0) };
        };
        const done = chant(),
          blow = fury => {
            const o = mates[0];
            Object.assign(o, {
              x: u.x + 10,
              y: u.y,
              fury,
              k: 'goblin',
              tgt: u,
              atk: 1000,
              cd: 0,
              warned: true,
            });
            o.threat.clear();
            o.threat.set(u, 9);
            const hp = u.hp;
            u.def = 0;
            raidStep(0.01);
            return hp - u.hp;
          };
        const blows = [];
        for (let i = 0; i < 12; i++) blows.push(blow(8) / 1000);
        for (const o of mates) o.cd = 99;
        return {
          done,
          blows: blows.every(b => Math.abs(b - 1.3) < 0.01 || Math.abs(b - 2.6) < 0.01),
          broken: chant(() => breakCast(g)),
          killed: chant(() => raidHurtGob(g, 1e9, u, '')).fury.slice(1),
        };
      }, stage);
      eq(
        [r.done.began, Math.abs(r.done.took - 3) < 0.2],
        [true, true],
        'three seconds of chanting',
      );
      eq(r.done.fury, [true, true, true, false], 'itself and those near it, not the far one');
      ok(r.blows, 'they hit 30% harder');
      eq(r.broken.fury, [false, false, false, false], 'broken');
      eq(r.killed, [false, false, false], 'killed');
    }),

  'a powder goblin lights its fuse, runs, and bursts after three seconds on friend and foe': () =>
    withGame({ seed: 'powder' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = R.lead,
          [g, friend, far] = R.gobs.filter(o => !o.boss);
        R.gobs = [g, friend, far];
        const run = (how, during = () => {}) => {
          R.units.forEach((o, i) =>
            Object.assign(o, {
              hp: 1e6,
              max: 1e6,
              def: 0,
              cd: 99,
              mp: 0,
              x: 450,
              y: 1800 + i * 200,
              order: null,
            }),
          );
          u.order = { k: 'hold', x: 450, y: 1800 };
          Object.assign(g, {
            k: 'powder_goblin',
            x: 450,
            y: 1650,
            spd: 70,
            atk: 100,
            max: 70,
            hp: 70,
            dead: false,
          });
          Object.assign(g, { aggro: true, fuse: null, windup: null, tgt: u, daze: 0, boss: false });
          g.threat.clear();
          g.threat.set(u, 1e6);
          Object.assign(friend, {
            k: 'goblin',
            x: 430,
            y: 1790,
            aggro: true,
            dead: false,
            hp: 1000,
            max: 1000,
            cd: 99,
            spd: 0,
            tgt: u,
          });
          Object.assign(far, {
            x: 100,
            y: 1200,
            aggro: true,
            dead: false,
            hp: 1000,
            cd: 99,
            spd: 0,
          });
          Object.assign(g, how);
          let lit = 0,
            circle = 0;
          for (let i = 0; i < 200 && !g.dead; i++) {
            raidStep(0.05);
            if (g.fuse && !lit) lit = R.t;
            if (g.windup && !circle) {
              circle = R.t;
              during();
            }
          }
          return {
            fuse: R.t - lit,
            warned: R.t - circle,
            hurt: 1e6 - u.hp,
            friend: friend.hp,
            far: far.hp,
            dead: g.dead,
          };
        };
        const out = {
          burst: run({}),
          left: run({}, () => (u.order = { k: 'move', x: 450, y: 1900 })),
        };
        // Dashing as it bursts: where they are going counts, not where they are.
        const dash = dir =>
          run({}, () => {
            u.dash = { x: g.windup.x + dir * (RAID.fuse.r + 8), y: g.windup.y, end: 1e9 };
            u.dash.x -= dir < 0 ? 0 : 20;
            g.windup.end = R.t;
          });
        out.out = dash(-1).hurt;
        u.dash = null;
        out.into = dash(1).hurt;
        u.dash = null;
        // Killed before that, it does no harm.
        g.dead = false;
        Object.assign(g, { fuse: { stop: R.t + 1 }, windup: null, hp: 5 });
        const hp = u.hp;
        raidHurtGob(g, 10, u, '');
        for (let i = 0; i < 100; i++) raidStep(0.05);
        out.shot = u.hp === hp;
        out.killed = R.killed;
        return out;
      }, stage);
      ok(Math.abs(r.burst.fuse - 3) < 0.2, 'three seconds: ' + r.burst.fuse);
      ok(Math.abs(r.burst.warned - 1.25) < 0.1, 'the red circle shows for the last of them');
      eq([r.burst.hurt, r.burst.friend, r.burst.far, r.burst.dead], [300, 955, 1000, true], 'harm');
      eq([r.left.hurt, r.left.dead], [0, true], 'one who left the circle');
      eq([r.out, r.into], [0, 300], 'one dashing out of it, one dashing to a spot in it');
      eq([r.shot, r.killed], [true, 5], 'shot in time; each counts as killed');
    }),

  'resting tells how long, heals no faster, and ends when all are full, at a noise or on the march':
    () =>
      withGame({ seed: 'rest' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          // (One monster, far off and asleep.)
          R.gobs = R.gobs.slice(0, 1);
          Object.assign(R.gobs[0], { x: 60, y: 60, home: { x: 60, y: 60 } });
          const g = R.gobs[0],
            u = R.lead,
            hurt = () =>
              R.units.forEach(o => {
                Object.assign(o, { hp: o.max * 0.4, mp: o.mmax * 0.5, calm: 0, order: null });
                o.mpWas = o.mp;
              });
          const run = resting => {
            hurt();
            R.rest = false;
            if (resting) raidRest();
            const from = R.t,
              left = restSecs(),
              sat = !!R.rest;
            while (restSecs() > 0 && R.t < from + 120) raidStep(0.05);
            raidStep(0.05);
            return {
              sat,
              left,
              took: R.t - from,
              after: !!R.rest,
              full: R.units.every(o => o.hp >= o.max),
            };
          };
          const out = { rest: run(true), stand: run(false), whole: canRest() };
          hurt();
          raidRest();
          raidRest();
          out.up = !!R.rest;
          raidRest();
          delveTap(u.x + 60, u.y);
          raidStep(0.05);
          out.walked = !!R.rest;
          R.dest = null;
          hurt();
          raidRest();
          out.dash = [!!R.rest, steerDash(u, [1, 0])];
          raidStep(0.05);
          out.dash.push(!!R.rest);
          while (u.dash) raidStep(0.05);
          hurt();
          raidRest();
          out.again = !!R.rest;
          Object.assign(g, { x: u.x + 60, y: u.y });
          g.aggro = true;
          raidStep(0.05);
          out.noise = [!!R.rest, canRest()];
          raidRest();
          out.fight = !!R.rest;
          return out;
        }, stage);
        ok(Math.abs(r.rest.left - r.rest.took) < 0.5, `told ${r.rest.left}, took ${r.rest.took}`);
        ok(Math.abs(r.rest.took - r.stand.took) < 0.1, 'no faster than standing about');
        eq([r.rest.sat, r.rest.after, r.rest.full], [true, false, true], 'up again once full');
        eq(
          [r.whole, r.up, r.walked, r.again],
          [false, false, false, true],
          'whole, tapped, walking',
        );
        eq(r.dash, [true, 'dash', false], 'a dash gets them up');
        eq([r.noise, r.fight], [[false, false], false], 'a monster awake');
      }),

  'a lesson told once is told again if another message wiped it away before it was read': () =>
    withGame({ seed: 'lesson' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        R.gobs = [];
        const id = 'raid.teach.chant',
          run = s => {
            for (let i = 0; i < s * 20; i++) raidStep(0.05);
          },
          told = () => R.msg === t(id) && R.msgT > 0;
        SET.taught = {};
        const out = [];
        teach(id);
        run(1);
        out.push(told());
        raidToast('South gate liberated!');
        run(1);
        teach(id);
        out.push(told());
        run(4);
        raidToast('South gate liberated!');
        run(1);
        teach(id);
        out.push(told());
        // Never over a red circle's warning.
        SET.taught = {};
        raidToast(t('raid.circle'));
        teach(id);
        out.push(told(), !!SET.taught[id]);
        return out;
      }, stage);
      eq(r, [true, true, false, false, false], 'told, wiped so told again, read, over a warning');
    }),

  'in the Mist and in a town’s defense, only one the player steers waits': () =>
    withGame({ seed: 'steer' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        const waits = () => R.units.map(u => !castsAlone(u));
        S.breakQ = 1;
        startDefense();
        const nobody = waits();
        R.sel = R.units[1];
        const one = waits();
        raidForget();
        RUN.busy = false;
        S.breakQ = 0;
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const alone = waits();
        byItself(R, false);
        return [nobody.filter(x => x).length, one[1], one.filter(x => x).length, alone, waits()];
      });
      eq(r[0], 0, 'waiting in a defense nobody steers');
      eq(r.slice(1, 3), [true, 1], 'the one picked in a defense');
      eq(r[3].includes(true), false, 'nobody on a trip left to itself');
      eq(r[4].filter(x => x).length, 1, 'the leader, once the player steers');
    }),

  'those the player does not lead step out of a red circle once they have seen it': () =>
    withGame({ seed: 'circle' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const g = R.gobs[0],
          lead = R.lead,
          friend = R.units.find(u => u !== lead && u.beh !== 'healer'),
          was = RAID.circle.late;
        R.gobs = [g];
        // One circle under champion u, seen after `late` seconds: did it hurt, and did they move?
        const under = (u, late, how = {}) => {
          RAID.circle.late = late;
          R.units.forEach((o, i) =>
            Object.assign(o, { x: 300 + i * 90, y: 1700, hp: o.max }, { order: null }),
          );
          Object.assign(u, how);
          if (u.order) Object.assign(u, { x: u.order.x, y: u.order.y });
          const at = { x: u.x, y: u.y };
          Object.assign(g, { x: u.x + 24, y: u.y, aggro: true, hp: 1e6, cd: 0, warned: true });
          g.windup = { target: u, ...at, radius: 29, from: R.t, end: R.t + RAID.circle.time };
          for (let i = 0; g.windup && i < 100; i++) raidStep(0.05);
          const out = [u.hp < u.max, rdist(u, at) >= 29];
          g.cd = 99;
          return out;
        };
        const out = {
          soon: under(friend, [0.4, 0], { order: { k: 'hold', x: 390, y: 1700 } }),
          slow: under(friend, [1.2, 0], { order: { k: 'hold', x: 390, y: 1700 } }),
          led: under(lead, [0, 0], { order: { k: 'hold', x: 300, y: 1700 } }),
        };
        RAID.circle.late = was;
        return out;
      }, stage);
      eq(r.soon, [false, true], 'one who saw it in time');
      eq(r.slow, [true, false], 'one who saw it too late');
      eq(r.led, [true, false], 'the leader is the player’s to move');
    }),

  'the others fight on when the leader steps aside, and follow when they march away': () =>
    withGame({ seed: 'aside' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const lead = (R.lead = R.units.find(u => u.beh === 'tank')),
          [a, b] = R.units.filter(u => u !== lead),
          g = R.gobs[0];
        R.gobs = [g];
        // The leader walks dy from the fight: what the two others do in the next half second.
        const walk = dy => {
          Object.assign(g, { x: 450, y: 1770, aggro: true, hp: 1e6, atk: 0, cd: 99, tgt: lead });
          Object.assign(lead, { x: 450, y: 1800, home: null, order: null });
          Object.assign(a, { x: 430, y: 1770, order: { k: 'attack', g }, cast: null });
          Object.assign(b, { x: 470, y: 1820, order: null });
          R.dest = null;
          R.dir = { x: 0, y: -1 };
          raidStep(0.05);
          b.cast = { t: 9 };
          delveTap(450, 1800 + dy);
          return [a.order?.g === g, !!b.cast, R.dir.y];
        };
        const near = walk(52),
          far = walk(200);
        // And with no order of their own: a friend in reach keeps hitting while the leader walks.
        walk(52);
        Object.assign(a, { beh: 'melee', order: null, cd: 0, home: null });
        const hp = g.hp;
        for (let i = 0; i < 6; i++) raidStep(0.05);
        return { near, far, walking: !!R.dest, hit: g.hp < hp };
      }, stage);
      eq(r.near, [true, true, -1], 'a step aside: orders, casts and the formation stay');
      eq(r.far, [false, false, 1], 'a march calls everyone along');
      eq([r.walking, r.hit], [true, true], 'the others hit while the leader is on the way');
    }),

  'a leader’s Blink, charge, whirl and Gather do what they say, and leave the others their fight':
    () =>
      withGame({ seed: 'leader-skills' }, async game => {
        const r = await game.evaluate(party => {
          eval(`(${party})`)(1, 1, [0, 2, 4]);
          const out = {};
          // The third champion leads, with one goblin at the tank and the Assassin: the leader walks
          // (dest: from where they stand), uses the skill, and two seconds go by.
          const go = (cls, id, dest, act) => {
            startDungeon(1);
            R.map.grid.fill(1); // (open ground: no house stands in these scenes)
            if (R.raf) cancelAnimationFrame(R.raf);
            const [a, b, L] = R.units,
              g = R.gobs[0];
            R.gobs = [g];
            Object.assign(L.c, { cls, dskills: Object.keys(DPS_SKILLS) });
            Object.assign(g, { k: 'goblin', spawnAt: 0, aggro: true, hp: 1e6, max: 1e6, atk: 0 });
            Object.assign(g, { def: 0, agi: -1e3, cd: 99, tgt: L, boss: false, captain: false });
            Object.assign(L, { x: 450, y: 1800, home: { x: 450, y: 1800 }, cd: 99, scd: 99 });
            Object.assign(a, { x: 450, y: 1750, scd: 99, ccd: 99, kcd: 99 });
            Object.assign(b, { x: 472, y: 1770, scd: 99 });
            R.dir = { x: 0, y: -1 };
            const hold = () => Object.assign(g, { x: 450, y: 1772 });
            hold();
            R.lead = L;
            if (dest) delveTap(450 + dest[0], 1800 + dest[1]);
            if (id) classSkill(L, DPS_SKILLS[id], [g], true);
            act?.(a, b);
            let left = 0,
              spun = 0;
            const from = { x: L.x, y: L.y };
            for (let i = 0; i < 40; i++) {
              hold();
              raidStep(0.05);
              if (a.state === 'march' || b.state === 'march') left++;
              if (L.spin) spun++;
            }
            return { left, spun, far: rdist(L, from), near: rdist(L, g), dest: !!R.dest, L, a, b };
          };
          const plain = o => ({ ...o, L: 0, a: 0, b: 0 });
          out.blink = plain(go('Mage', 'blink'));
          out.walked = plain(go('Mage', 'blink', [0, 90]));
          out.charge = plain(go('Brawler', 'charge', [0, 90]));
          out.whirl = plain(go('Brawler', 'whirl', [0, 60]));
          const all = go('Mage', null, [0, 60], (a, b) => {
            raidGather();
            a.x = 250;
            b.x = 650;
          });
          out.gather = [all.a, all.b].map(u => rdist(u, all.L) < 110);
          return out;
        }, String(party));
        eq(r.blink.left, 0, 'a Blink takes only the leader away');
        eq([r.walked.left, r.walked.dest], [0, false], 'a Blink ends the walk they were on');
        eq(r.charge.dest, false, 'a charge too');
        // (This leader shoots: they step back from it until well clear, RAID.kiteAt and RAID.stand.clear.)
        ok(r.charge.near < 100, 'they stay with the one they ran into: ' + r.charge.near);
        ok(r.whirl.spun > 30 && r.whirl.left === 0, 'a whirl goes on through a step aside');
        eq(r.gather, [true, true], 'Gather still calls everyone to where the leader steps');
      }),
};
