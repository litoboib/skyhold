// A shooter the player leads, who shoots and walks by turns (js/freeshot.js), against one goblin of
// each kind and its trick (js/goblintricks.js, js/raidcasts.js): what the trick does to one who
// keeps walking, and what their shots do to it.
/* global A, foe, run, lead */ // (made in the game by fightstage.js and `led`)
const { ok, eq } = require('./lib'),
  { fight } = require('./fightstage');

// lead(to): the player leads the Archer (A), at 450, 1400, that way (to: a spot, or null to stand),
// with the attack button held toward monster `at`, once the fight with it has begun (its first moment
// stops a walk). The other two hold their ground far off.
const led = `() => {
  R.units.forEach((u, i) => {
    Object.assign(u, { x: 450, y: u === A ? 1400 : 2300, cd: 1e6, hp: 1e5, max: 1e5 });
    if (u !== A) u.order = { k: 'hold', x: u.x, y: u.y, placed: true };
  });
  Object.assign(R, { lead: A, sel: null, pace: A.spd });
  Object.assign(A, { cd: 0, home: null });
  globalThis.lead = (to, at) => {
    Object.assign(R, { dest: null, fire: null });
    run(0.05);
    R.fog.vis.fill(1); // (put somewhere else, they see from there at once)
    R.dest = to;
    raidFire(true, Math.atan2(at.y - A.y, at.x - A.x));
  };
  run(0.1);
}`;
const walks = (seed, fn) =>
  fight('led ' + seed, 3, async game => {
    await game.evaluate(led);
    await fn(game);
  });

module.exports = {
  'an archer’s line misses a led shooter who shoots and steps on across it, and hits one who stays':
    walks('line', async game => {
      const r = await game.evaluate(() =>
        [true, false].map(on => {
          R.gobs = [];
          Object.assign(A, { x: 450, y: 1400, hits: 0, cd: 0 });
          const g = foe(650, 1400, { k: 'goblin_archer', rng: 230, atk: 20, aimAt: 0, tgt: A });
          g.threat = new Map([[A, 1e9]]);
          // The button is held toward it; the stick leads them up, or nowhere.
          lead(on ? { x: 450, y: 1000 } : null, g);
          run(0.1);
          const aimed = !!g.aim;
          let walked = 0;
          while (g.aim) {
            run(0.05);
            walked = 1400 - A.y;
          }
          return { aimed, walked, hits: A.hits || 0, shot: g.hp < g.max };
        }),
      );
      const [on, still] = r;
      eq([on.aimed, still.aimed], [true, true], 'it aimed at them');
      ok(on.walked > 60 && on.hits === 0, `walked ${on.walked}, struck ${on.hits} times`);
      eq([still.walked, still.hits], [0, 1], 'one who stands is hit');
      eq([on.shot, still.shot], [true, true], 'and either way their own shots landed');
    }),

  'caught in a kobold’s snare a led shooter shoots on, and then walks on where the stick leads':
    walks('snare', async game => {
      const r = await game.evaluate(() => {
        const g = foe(450, 1200);
        R.snares = [{ x: 450, y: 1360, r: 24, from: 0, arm: 0, end: R.t + 12, see: 0 }];
        // (The player steers them: they walk right in.)
        lead({ x: 450, y: 1260 }, g);
        let n = 0;
        while (!(A.held > R.t) && n++ < 40) run(0.05);
        const at = A.y,
          hp = g.hp,
          from = R.t;
        while (A.held > R.t) run(0.05);
        const held = R.t - from,
          stood = Math.abs(A.y - at) < 6, // (free again, they take a step)
          shots = hp - g.hp > 0;
        run(0.5);
        return { in: Math.round(at), held, stood, shots, on: A.y < at - 30 };
      });
      ok(r.in < 1386 && r.in > 1340, 'it snapped as they stepped in: ' + r.in);
      ok(Math.abs(r.held - 2) < 0.11, `held for ${r.held} seconds`);
      eq([r.stood, r.shots, r.on], [true, true, true], 'stood, shot, and walked on');
    }),

  'a knight stops most of a led shooter’s shots while it comes at them, none when after another':
    walks('knight', async game => {
      const r = await game.evaluate(() => {
        const took = after => {
          R.gobs = [];
          Object.assign(A, { x: 450, y: 1400, cd: 0 });
          const g = foe(450, 1250, { k: 'goblin_knight', tgt: after, spd: after === A ? 75 : 0 });
          g.threat = new Map([[after, 1e9]]);
          R.buff.Focus = 1e9; // (every shot lands)
          lead({ x: 450, y: 1700 }, g);
          let shots = 0,
            most = 0;
          // They back away from it, shooting: the hardest and the count of what lands.
          for (let i = 0; i < 80; i++) {
            const hp = g.hp;
            g.lastHit = null;
            run(0.05);
            if (g.hp < hp) shots++;
            most = Math.max(most, hp - g.hp);
          }
          return { shots, most, walked: A.y - 1400 };
        };
        const T2 = R.units[0];
        Object.assign(T2, { y: 300 });
        T2.order.y = 300;
        return [took(A), took(T2)];
      });
      const [at, past] = r;
      ok(
        at.walked > 200 && at.shots >= 3 && past.shots,
        'walking and shooting: ' + JSON.stringify(r),
      );
      // (The other one stands with its back to them, so fewer reach it.)
      // (Each at its hardest is a critical hit or not: the gap between 30% and all is far wider.)
      ok(at.most < past.most * 0.5, `from the front ${at.most}, from behind ${past.most}`);
    }),

  'a powder goblin after a led shooter who walks away and shoots: shot down, it never bursts':
    walks('powder', async game => {
      const r = await game.evaluate(() =>
        [40, 1e6].map(hp => {
          R.gobs = [];
          Object.assign(A, { x: 450, y: 1400, hits: 0, cd: 0 });
          const g = foe(450, 1290, { k: 'powder_goblin', atk: 20, spd: 80, hp, max: hp, tgt: A });
          g.threat = new Map([[A, 1e9]]);
          R.buff.Focus = 1e9;
          lead({ x: 450, y: 2100 }, g);
          let lit = false,
            circle = false;
          for (let i = 0; i < 160 && !g.dead; i++) {
            run(0.05);
            lit ||= !!g.fuse;
            circle ||= !!g.windup;
          }
          return { lit, circle, dead: g.dead, hits: A.hits || 0 };
        }),
      );
      eq(r[0], { lit: true, circle: false, dead: true, hits: 0 }, 'one their shots bring down');
      eq(
        r[1],
        { lit: true, circle: true, dead: true, hits: 0 },
        'one they do not: walked away from',
      );
    }),

  'a shaman chants on under a led shooter’s shots; shot down before the end, nobody is fired up':
    walks('shaman', async game => {
      const r = await game.evaluate(() =>
        [1e6, 5].map(hp => {
          R.gobs = [];
          Object.assign(A, { x: 450, y: 1400, cd: 0 });
          const g = foe(450, 1220, { k: 'goblin_shaman', rng: 1, hp, max: hp, chantAt: 0 }),
            mate = foe(520, 1200);
          R.buff.Focus = 1e9;
          // It chants already as they walk up to it with the button held.
          Object.assign(R, { dest: null, fire: null });
          run(0.2);
          const chants = !!g.cast;
          lead({ x: 450, y: 1290 }, g);
          let fired = 0;
          for (let i = 0; i < 80; i++) {
            run(0.05);
            fired = Math.max(fired, mate.fury || 0);
          }
          return {
            chants,
            shot: g.hp < g.max,
            dead: !!g.dead,
            fired: fired > 0,
            broken: !!R.broken,
          };
        }),
      );
      const all = (dead, fired) => ({ chants: true, shot: true, dead, fired, broken: false });
      eq(r[0], all(false, true), 'one that lives through it');
      eq(r[1], all(true, false), 'one shot down in time');
    }),

  'a plain goblin catches up with a led shooter who stops for each shot, not with one who only walks':
    walks('goblin', async game => {
      const r = await game.evaluate(() => {
        const chase = fire => {
          R.gobs = [];
          Object.assign(A, { x: 450, y: 1400, hits: 0, cd: 0, stand: 0 });
          const g = foe(450, 1340, { spd: 70, cd: 0, mcd: 1, atk: 20, tgt: A });
          g.threat = new Map([[A, 1e9]]);
          lead({ x: 450, y: 2000 }, g);
          if (!fire) R.fire = null;
          run(4);
          return { g, hits: A.hits || 0, shot: g.hp < g.max };
        };
        const { hits: fled } = chase(false),
          { g, hits, shot } = chase(true),
          walking = { fled, caught: hits > 0, shot };
        lead(null, g);
        // (They give no ground by themselves: their feet are the player's.)
        const y = A.y;
        run(4);
        return { ...walking, stood: Math.abs(A.y - y) < 20, then: (A.hits || 0) > 0 };
      });
      eq(r, { fled: 0, caught: true, shot: true, stood: true, then: true });
    }),
};
