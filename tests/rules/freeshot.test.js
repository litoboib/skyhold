// The plain ranged attack of the champion the player leads (js/freeshot.js): they shoot while the
// button is held, stop for each shot and walk on until the next. Each shot turns to what the party is fighting; with nothing
// awake in reach it flies the way they faced, and takes the first monster on its line. Companions
// choose their targets as before.
/* global A, G, put, run, lost */ // (field() makes them, inside the game)
const { withGame, eq, ok } = require('./lib'),
  { party } = require('../party');

// A dungeon on open ground, led by the player: a tank, a healer and an Archer (A), who leads here.
// Three goblins (G) that do nothing, cannot be missed and stand where a case puts them, awake.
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
  R.gobs = R.gobs.slice(0, 3);
  globalThis.G = R.gobs;
  G.forEach((g, i) => {
    Object.assign(g, { k: 'goblin', x: 900, y: 300 + i * 60, hp: 1e6, max: 1e6, atk: 0, def: 0,
      rng: 0, spd: 0, cd: 1e6, agi: -1e3, spawnAt: 0, trick: null, boss: false });
    raidWake(g);
  });
  globalThis.A = R.units.find(u => u.c.cls === 'Archer');
  R.units.forEach((u, i) => Object.assign(u, { x: 80, y: 1200 + i * 120, manual: u === A, cd: 99 }));
  // (The other two hold their ground far off, so that nobody bumps into the Archer.)
  R.units.forEach(u => u !== A && (u.order = { k: 'hold', x: u.x, y: u.y, placed: true }));
  R.sel = null;
  R.lead = A;
  R.dest = null;
  R.pace = A.spd;
  // (Where a champion is put is where they hold: nobody walks back to where they were.)
  // (And the party sees the whole field, wherever anyone is put.)
  globalThis.put = (o, x, y, more) => {
    R.fog.vis.fill(1);
    return Object.assign(o, { x, y, home: null }, more);
  };
  // The battle for so long, drawn so many times a second.
  globalThis.run = (secs, fps = 20) => {
    for (let i = 0; i < Math.round(secs * fps); i++) raidStep(1 / fps);
  };
  globalThis.lost = () => G.map(g => +(g.hp < g.max));
  // (The fight has begun: a walk is no longer stopped by its start.)
  run(0.05);`;
const onField = fn => () =>
  withGame({ seed: 'freeshot' }, async game => {
    await game.evaluate(`() => { ${field} }`);
    await fn(game);
  });

module.exports = {
  'on a trip left to walk by itself, a ranged leader shoots like the others: nobody holds the button':
    onField(async game => {
      const r = await game.evaluate(() => {
        put(A, 300, 900, { cd: 0 });
        put(G[0], 420, 900);
        // Led by hand, with the button untouched: not a shot.
        run(3);
        const byHand = [aimsOwn(A), lost()[0]];
        // The same fight on a trip that walks by itself.
        R.mist = { auto: true };
        const own = aimsOwn(A);
        run(3);
        return [byHand, own, lost()[0]];
      });
      eq(
        r,
        [[true, 0], false, 1],
        'whether they aim for themselves, and whether the goblin was hit',
      );
    }),
  'held, they walk and shoot in the same second, however often the battle is drawn': onField(
    async game => {
      const r = await game.evaluate(() =>
        [20, 30, 60].map(fps => {
          // A goblin due east; the stick leads them north, away from nothing in particular.
          put(A, 300, 900, { cd: 0, face: 0, order: null });
          put(G[0], 450, 900, { hp: 1e6 });
          R.dest = { x: 300, y: 500 };
          raidFire(true);
          const hp = G[0].hp;
          run(1, fps);
          raidFire(false);
          return [Math.round(900 - A.y) > 40, G[0].hp < hp];
        }),
      );
      for (const [walked, hit] of r) eq([walked, hit], [true, true], 'walked north and hit east');
      eq(
        await game.evaluate(() => A.spd > 0 && RAID.atkCd.ranged),
        1.2,
        'the time between shots is as before',
      );
    },
  ),

  'each shot stops their feet for a moment, a held stick walks them on, and walking slows no shot':
    onField(async game => {
      const r = await game.evaluate(() => {
        const go = (fire, walk) => {
          put(A, 300, 900, { cd: 0, face: 0, order: null });
          put(G[0], 400, 900, { hp: 1e6 });
          // (The goblin walks beside them, so it stays in line and in range the whole way.)
          R.dest = walk ? { x: 300, y: 100 } : null;
          R.fire = null;
          if (fire) raidFire(true);
          let shots = 0;
          let stood = 0;
          for (let i = 0; i < 100; i++) {
            G[0].y = A.y;
            const hp = G[0].hp,
              y = A.y;
            raidStep(0.05);
            if (G[0].hp < hp) shots++;
            if (A.y === y) stood++;
          }
          raidFire(false);
          return [shots, Math.round(900 - A.y), stood];
        };
        return [go(true, true), go(true, false), go(false, true)];
      });
      eq(r[0][0], r[1][0], 'as many shots walking as standing');
      const steps = r[0][0] * 7; /* 0.35 s: STAND */
      ok(Math.abs(r[0][2] - steps) <= r[0][0], `stood ${r[0][2]} steps for ${r[0][0]} shots`);
      ok(r[0][0] >= 4 && r[0][1] > 200, 'shots and steps in five seconds: ' + r[0]);
      ok(r[0][1] < r[2][1] - 80, 'not as far as one who only walks');
    }),

  'a dash right after a shot is a whole dash: planted feet do not hold it': onField(async game => {
    const r = await game.evaluate(() =>
      [false, true].map(fire => {
        put(A, 600, 900, { cd: 0, face: 0, order: null, stand: 0, readyStep: 0 });
        Object.assign(R, { dest: null, fire: null });
        put(G[0], 700, 900);
        if (fire) raidFire(true);
        run(0.05);
        raidFire(false);
        const did = steerDash(A, [-1, 0]);
        run(0.6);
        return [did, Math.round(600 - A.x)];
      }),
    );
    eq(r[1], r[0], 'as far after a shot as without one');
    ok(r[0][0] === 'dash' && r[0][1] > 40, 'it did dash: ' + r[0]);
  }),

  'with nothing awake, the shot takes the first monster on its line, and one aimed past a monster misses it':
    onField(async game => {
      const r = await game.evaluate(() => {
        const shot = (a, more) => {
          put(A, 300, 900, { cd: 0, face: a, order: null, ...more });
          // (Asleep, and too far off to notice anyone: a hit wakes one, so each shot starts anew.)
          G.forEach(g => Object.assign(g, { hp: g.max, aggro: false }));
          R.fire = null;
          raidFire(true);
          raidFire(false);
          run(0.1);
          return lost();
        };
        // Two in a row due east, the third due north.
        put(G[0], 500, 900);
        put(G[1], 450, 900);
        put(G[2], 300, 750);
        const out = [shot(0), shot(-Math.PI / 2), shot(Math.PI), shot(0.3)];
        // Out of range, and behind a wall.
        put(G[1], 300 + RAID.shootRange + 30, 900);
        put(G[0], 300 + RAID.shootRange + 60, 900);
        out.push(shot(0));
        put(G[1], 450, 900);
        const m = R.map;
        for (let row = 0; row < m.rows; row++) m.grid[row * m.cols + Math.floor(350 / DCELL)] = 0;
        out.push(shot(0));
        return out;
      });
      eq(r[0], [0, 1, 0], 'east: the nearer of the two in line');
      eq(r[1], [0, 0, 1], 'north');
      eq(r[2], [0, 0, 0], 'west: nothing there');
      eq(r[3], [0, 0, 0], 'a little off the line: past them both');
      eq(r[4], [0, 0, 0], 'out of range');
      eq(r[5], [0, 0, 0], 'a wall stops the shot');
    }),

  'running from what the party fights, they shoot behind them: each shot turns to it': onField(
    async game => {
      const r = await game.evaluate(() => {
        // The companions fight G[0]; G[1] is awake too, nearer the Archer, and G[2] is far off.
        const [tank] = R.units.filter(u => u !== A);
        put(tank, 460, 900);
        R.units.forEach(u => u !== A && u !== tank && put(u, 460, 940));
        R.units.forEach(u => u !== A && (u.order = { k: 'hold', x: u.x, y: u.y, placed: true }));
        put(G[0], 420, 900);
        put(G[1], 300, 800);
        put(G[2], 2000, 2000);
        // Facing west, and walking west, away from it all.
        put(A, 300, 900, { cd: 0, face: Math.PI, order: null });
        // (Not so far that it is out of their reach.)
        R.dest = { x: 200, y: 900 };
        raidFire(true);
        run(1);
        raidFire(false);
        return { lost: lost(), went: A.x < 260, face: Math.abs(A.face) < 0.5 };
      });
      eq(r.lost, [1, 0, 0], 'the one their companions fight, not the nearer one');
      ok(r.went && r.face, 'they ran west, looking east at it');
    },
  ),

  'a monster the party fights that steps aside is followed by their aim, and their feet stay':
    onField(async game => {
      const r = await game.evaluate(() => {
        put(A, 300, 900, { cd: 0, face: 0, order: null });
        put(G[0], 420, 900);
        put(G[1], 2000, 2000);
        put(G[2], 2000, 2100);
        raidFire(true);
        run(0.5);
        const first = lost()[0];
        // It steps well out of the line, and stays in range.
        put(G[0], 400, 800, { hp: G[0].max });
        run(4);
        const out = [first, lost()[0], Math.round(A.x), Math.round(A.y), +A.face.toFixed(2)];
        raidFire(false);
        // Let go, they do not shoot by themselves either.
        G[0].hp = G[0].max;
        A.cd = 0;
        run(3);
        return [...out, lost()[0], Math.round(A.x), Math.round(A.y)];
      });
      eq(
        r,
        [1, 1, 300, 900, -0.79, 0, 300, 900],
        'hit, hit again where it went, from where they stood',
      );
    }),

  'a press, however short, is one shot; and sent at a monster by a tap, they chase it until the button is theirs again':
    onField(async game => {
      const r = await game.evaluate(() => {
        put(A, 300, 900, { cd: 0.5, face: 0, order: null });
        put(G[0], 400, 900);
        raidFire(true);
        raidFire(false);
        run(0.3);
        const before = lost()[0];
        run(0.4);
        const once = [before, lost()[0], !!R.fire];
        G[0].hp = G[0].max;
        run(3);
        once.push(lost()[0]);
        // A tap on a monster is the player's own choice: as before.
        put(G[1], 300, 760);
        delveTap(G[1].x, G[1].y, true);
        const sent = A.order?.g === G[1];
        raidFire(true);
        return [once, sent, A.order];
      });
      eq(r[0], [0, 1, false, 0], 'one shot once they are ready, and no more');
      eq(r.slice(1), [true, null], 'the button takes them off the monster they were sent at');
    }),

  'companions choose their own targets as before, and so does an Archer nobody leads': onField(
    async game => {
      const r = await game.evaluate(() => {
        // The tank leads; the Archer is a companion again.
        const T = R.units.find(u => u.beh === 'tank');
        R.lead = T;
        A.manual = false;
        put(T, 300, 900, { cd: 99, order: null });
        put(A, 300, 1000, { cd: 0, face: Math.PI, order: null });
        put(G[0], 420, 900);
        put(G[1], 2000, 2000);
        put(G[2], 2000, 2100);
        const pressed = raidFire(true);
        run(1);
        return [pressed && R.fire.who === A.name, aimsOwn(A), lost()[0]];
      });
      eq(r, [false, false, 1], 'no button for them; they found the goblin themselves');
    },
  ),
};
