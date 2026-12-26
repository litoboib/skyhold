// The attack button of a champion the player leads who fights hand to hand, with no monster for it to
// go for (js/freeshot.js): they swing in front of them, at their usual pace, and hit whoever is there
// or steps in before the blade is through. Nothing there: nothing happens beyond the swing.
/* global T, G, put, run, lost, swing */ // (field() makes them, inside the game)
const { withGame, eq, ok } = require('./lib'),
  { party } = require('../party');

// A dungeon on open ground, led by the player: a tank (T), who leads here, a healer and an Archer far
// off. Two goblins (G) that do nothing and cannot be missed stand out of the button's reach, asleep.
const field = `(${party})(1, 1, [0, 1, 3]);
  fight(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  const m = R.map;
  m.cols = Math.ceil(m.w / DCELL);
  m.rows = Math.ceil(m.h / DCELL);
  m.grid = new Uint8Array(m.cols * m.rows).fill(1);
  m.dcell = new Int16Array(m.cols * m.rows).fill(-1);
  m.doors = [];
  R.speed = 1;
  R.gobs = R.gobs.slice(0, 2);
  globalThis.G = R.gobs;
  G.forEach((g, i) => Object.assign(g, { k: 'goblin', x: 1500, y: 300 + i * 60, hp: 1e6, max: 1e6,
    atk: 0, def: 0, rng: 0, spd: 0, cd: 1e6, agi: -1e3, spawnAt: 0, trick: null, boss: false, aggro: false }));
  globalThis.T = R.units.find(u => u.beh === 'tank');
  R.units.forEach((u, i) => Object.assign(u, { x: 80, y: 1200 + i * 120, manual: u === T, cd: 99 }));
  R.units.forEach(u => u !== T && (u.order = { k: 'hold', x: u.x, y: u.y, placed: true }));
  Object.assign(T, { x: 300, y: 900, face: 0, cd: 0, order: null });
  Object.assign(R, { sel: null, lead: T, dest: null, pace: T.spd });
  globalThis.put = (o, x, y, more) => {
    R.fog.vis.fill(1);
    return Object.assign(o, { x, y, home: null }, more);
  };
  globalThis.run = secs => {
    for (let i = 0; i < Math.round(secs * 20); i++) raidStep(0.05);
  };
  globalThis.lost = () => G.map(g => +(g.hp < g.max));
  // One press, let go at once, and the first moment of its swing.
  globalThis.swing = way => {
    T.cd = 0;
    R.swing = R.fire = null;
    const said = raidAttack(T, way);
    raidStep(0.05);
    return said;
  };
  R.fog.vis.fill(1);`;
const onField = fn => () =>
  withGame({ seed: 'freeswing' }, async game => {
    await game.evaluate(`() => { ${field} }`);
    await fn(game);
  });

module.exports = {
  'with nothing near, a press is one swing the way they face, or the way the stick is pushed':
    onField(async game => {
      const r = await game.evaluate(() => {
        const heard = [];
        on('sound', k => heard.push(k));
        const said = swing(),
          mark = R.fx.find(f => f.k === 'slash'),
          first = [said, T.face, mark.x > T.x, Math.round(mark.y - T.y), T.cd];
        run(3);
        const after = [R.fire, R.swing, T.x, T.y, T.order];
        swing(-Math.PI / 2);
        return [first, after, +T.face.toFixed(2), heard, lost()];
      });
      eq(r[0], ['', 0, true, 0, 1.1], 'a swing to the east, at a tank’s usual pace');
      eq(r[1], [null, null, 300, 900, null], 'one swing, and they stand where they stood');
      eq(r[2], -1.57, 'north, with the stick');
      eq(r[3], ['swing', 'swing'], 'heard once each');
      eq(r[4], [0, 0], 'nobody hurt');
    }),

  'held, they go on swinging at the pace of their blows, and the swings do not slow their feet':
    onField(async game => {
      const r = await game.evaluate(() => {
        const go = held => {
          put(T, 300, 900, { cd: 0, face: 0, order: null });
          R.dest = { x: 700, y: 900 };
          if (held && !raidFire(true)) return null;
          let n = 0;
          for (let i = 0; i < 66; i++) {
            const cd = T.cd;
            raidStep(0.05);
            if (T.cd > cd) n++;
          }
          const x = Math.round(T.x);
          raidFire(false);
          run(2);
          return [n, x];
        };
        G.forEach(g => put(g, 1900, 300));
        return [go(true), go(false), R.fire];
      });
      eq(r[0][0], 3, 'swings in 3.3 seconds, one every 1.1');
      eq(r[0][1], r[1][1], 'as far swinging as not');
      ok(r[0][1] > 400, 'and they did walk');
      eq([r[1][0], r[2]], [0, null], 'none once it is let go');
    }),

  'whoever steps in front of the blade before it is through is hit once, and only the nearest':
    onField(async game => {
      const r = await game.evaluate(() => {
        const step = (after, x, y, both) => {
          G.forEach(g => put(g, 1500, 300, { hp: g.max, aggro: false, tgt: null }));
          put(T, 300, 900, { face: 0, order: null });
          swing();
          run(after);
          const marks = R.fx.filter(f => f.k === 'slash').length;
          put(G[0], x, y);
          if (both) put(G[1], x - 4, y);
          raidStep(0.05);
          const hit = lost(),
            hp = G[0].hp;
          // (Off again at once: only this swing is asked about.)
          G.forEach(g => put(g, 1500, 300, { aggro: false, tgt: null }));
          run(0.3);
          return [marks, hit, G[0].hp === hp];
        };
        return [
          step(0.05, 324, 900),
          step(0.05, 322, 900, true),
          step(0.05, 310, 922), // to their side
          step(0.05, 278, 900), // behind
          step(0.05, 336, 900), // out of reach
          step(0.3, 324, 900), // too late
        ];
      });
      eq(r[0], [1, [1, 0], true], 'in front: hit, once');
      eq(r[1][1], [0, 1], 'two: the nearer one, as with any plain blow');
      eq([r[2][1], r[3][1], r[4][1], r[5][1]].flat(), Array(8).fill(0), 'none of the others');
    }),

  'a wall stops the blade': onField(async game => {
    const r = await game.evaluate(() => {
      const m = R.map;
      swing();
      for (let row = 0; row < m.rows; row++) m.grid[row * m.cols + Math.floor(312 / DCELL)] = 0;
      put(G[0], 325, 900);
      const clear = dClear(T, G[0]);
      raidStep(0.05);
      return [clear, lost()[0]];
    });
    eq(r, [false, 0], 'the goblin behind it is safe');
  }),

  'a swing that meets nobody gives nothing: no health, no fight begun or drawn out': onField(
    async game => {
      const r = await game.evaluate(() => {
        // Out of combat and hurt, with a skill that gives back health for damage done.
        const rest = swings => {
          Object.assign(T, { hp: T.max / 2, calm: 0, ambush: 3, cd: 0, regenIn: 1e6 });
          T.leech = { left: 1e6, next: 1, pow: 1, got: 0 };
          const was = R.regained || 0;
          if (swings) raidFire(true);
          run(6);
          const early = T.hp === T.max / 2;
          run(4);
          raidFire(false);
          const out = [early, Math.round(T.hp * 100), T.calm > RAID.calm, T.ambush];
          out.push(
            (R.regained || 0) === was,
            G.some(g => g.aggro),
          );
          R.fire = null;
          return out;
        };
        const still = rest(false),
          swinging = rest(true);
        return [still, swinging];
      });
      eq(r[1], r[0], 'they rest as they would have, no sooner and no later');
      eq(r[0][0], true, 'nothing before 8 seconds are up');
      eq(r[0].slice(2), [true, 3, true, false], 'out of combat, nothing used up, nothing woken');
    },
  ),

  'a swing draws no luck, and one that lands is a blow like any other: it puts them in combat':
    onField(async game => {
      const next = `(() => { const was = rand; return was(); })()`;
      const luck = swings =>
        withGame({ seed: 'luck' }, async g => {
          await g.evaluate(`() => { ${field} }`);
          return g.evaluate(`() => { if (${swings}) raidFire(true); run(5); return ${next}; }`);
        });
      eq(await luck(true), await luck(false), 'the next roll of the dice');
      const r = await game.evaluate(() => {
        T.calm = 20;
        swing();
        const air = T.calm > 20;
        put(G[0], 322, 900);
        raidStep(0.05);
        return [air, T.calm < 1, G[0].aggro, lost()[0]];
      });
      eq(r, [true, true, true, 1], 'the empty swing, then the hit');
    }),

  'the button never sends them at a monster: awake or asleep, near or far, they swing where they stand':
    onField(async game => {
      const r = await game.evaluate(() => {
        const press = (x, aggro) => {
          G.forEach(g => put(g, 1500, 300, { hp: g.max, aggro: false, tgt: null }));
          put(T, 300, 900, { face: 0, order: null, steady: 0, cd: 0 });
          put(G[0], x, 900, { aggro });
          raidAttack(T);
          run(SWING.stay - 0.2);
          return [Math.round(T.x), T.order, lost()[0], T.cd !== 0];
        };
        return [press(345, true), press(560, false), press(320, true), press(320, false)];
      });
      eq(r[0], [300, null, 0, true], 'awake, two steps away');
      eq(r[1], [300, null, 0, true], 'asleep in sight, where the button used to send them');
      eq(r[2], [300, null, 1, true], 'awake in reach: hit');
      eq(r[3], [300, null, 1, true], 'asleep in reach: hit');
    }),

  'a press takes them off a monster they were sent at, unless the stick is steering them; Shield Bash runs on':
    onField(async game => {
      const r = await game.evaluate(() => {
        put(G[0], 500, 900);
        const sent = (way, more) => {
          put(T, 300, 900, { cd: 0, order: { k: 'attack', g: G[0], ...more } });
          raidAttack(T, way);
          return !!T.order;
        };
        return [sent(), sent(0), sent(undefined, { bash: true })];
      });
      eq(r, [false, true, true], 'pressed alone, pressed while steering, on the way to a bash');
    }),

  'after a press they strike who comes within reach and go to nobody; left alone, their own sense returns':
    onField(async game => {
      const r = await game.evaluate(() => {
        put(G[0], 350, 900, { aggro: true });
        swing();
        run(1);
        const stood = [Math.round(T.x), lost()[0]];
        // It comes to them, and nobody presses again.
        put(G[0], 322, 900);
        run(0.5);
        const struck = [Math.round(T.x), lost()[0]];
        put(G[0], 350, 900, { hp: G[0].max });
        run(4);
        return [stood, struck, T.x > 305, lost()[0]];
      });
      eq(r[0], [300, 0], 'they wait for it');
      eq(r[1], [300, 1], 'and strike it as it arrives');
      eq(r.slice(2), [true, 1], 'seconds later they step up to it, as a leader left alone does');
    }),

  'pressing in a fight does not walk them back to where they last stood': onField(async game => {
    const r = await game.evaluate(() => {
      put(T, 300, 900, { cd: 0, order: null });
      T.home = { x: 300 + DELVE.leash * 2, y: 900 };
      put(G[0], 322, 900, { aggro: true });
      for (let i = 0; i < 10; i++) {
        raidAttack(T);
        run(0.4);
      }
      return [Math.round(T.x), lost()[0]];
    });
    eq(r, [300, 1], 'they stand and fight');
  }),

  'a healer’s button shoots from where they stand; the party sits no longer once somebody swings':
    onField(async game => {
      const r = await game.evaluate(() => {
        const H = R.units.find(u => u.beh === 'healer');
        T.hp = T.max / 2;
        raidRest();
        const sat = R.rest;
        swing();
        const up = R.rest;
        R.lead = H;
        const shot = x => {
          put(H, 300, 900, { cd: 0, face: 0, order: null, steady: 0 });
          put(G[0], x, 900, { hp: G[0].max, aggro: false });
          R.fx = [];
          raidAttack(H);
          raidStep(0.05);
          return [lost()[0], R.fx.some(f => f.k === 'bolt'), Math.round(H.x), H.order];
        };
        return [sat, up, shot(450), shot(900)];
      });
      eq(r.slice(0, 2), [true, false], 'sat, then stood up to swing');
      eq(r[2], [1, true, 300, null], 'a goblin in line');
      eq(r[3], [0, true, 300, null], 'nobody in range: the bolt flies out');
    }),

  'only whoever has the button swings: no companion, no party on its own, nobody asleep': onField(
    async game => {
      const r = await game.evaluate(() => {
        const H = R.units.find(u => u.beh === 'healer'),
          out = [];
        raidAttack(H);
        out.push(R.fire ?? null); // (a companion: the leader does not swing for them)
        R.auto = true;
        out.push(raidFire(true));
        R.auto = false;
        R.mist = { sleepUntil: 1e9 };
        out.push(raidFire(true));
        R.mist = null;
        out.push(raidFire(true), R.fire.who === T.name);
        // Another leads while the thumb is still down: the swings were not theirs.
        R.lead = H;
        run(0.1);
        out.push(R.fire);
        return out;
      });
      eq(r, [null, false, false, true, true, null], 'who the button swings for');
    },
  ),

  'in a town’s defense the picked champion swings where they stand too, and nobody else does': () =>
    withGame({ seed: 'wall' }, async game => {
      const r = await game.evaluate(
        `() => { (${party})(1, 1, [0, 1, 2]);
          S.breakQ = 1;
          startDefense();
          if (R.raf) cancelAnimationFrame(R.raf);
          R.brief = '';
          const [a, b] = R.units, g = R.gobs[0];
          R.gobs.forEach(o => Object.assign(o, { x: 60, y: 60, hp: 1e6, max: 1e6, atk: 0, spd: 0, cd: 1e6, rng: 0, trick: null }));
          R.units.forEach((u, i) => Object.assign(u, { x: 300 + i * 90, y: 1200, face: 0, cd: 0 }));
          Object.assign(g, { x: 300, y: 1090, spawnAt: 0 });
          const none = raidFire(true);
          R.sel = a;
          raidAttack(a);
          raidAttack(b);
          raidStep(0.05);
          const swung = R.swing?.who === a.name;
          for (let i = 0; i < 40; i++) raidStep(0.05);
          // (Friends standing close push each other a hair aside.)
          return [none, swung, a.order, Math.hypot(a.x - 300, a.y - 1200) < 8];
        }`,
      );
      eq(r, [false, true, null, true], 'nobody picked; then a swing, and no run at the goblin');
    }),
};
