// Whole stretches of a trip into the Mist by the rules alone (js/trip.js, js/tripmind.js).
const { withGame, eq, ok } = require('./lib');

// Sends the party out with this pack and goes back to the town, the world standing still but for
// what each test adds to its clock.
const sendOut = (game, pack = {}) =>
  game.evaluate(pack => {
    S.res.food = 60;
    S.res.wood = 60;
    S.manaCrystals = 250;
    fight(1, pack);
    tripLeave();
    return trip().units.map(u => u.name);
  }, pack);

module.exports = {
  'back in town, or with the game opened again, nobody on the trip waits for the player': () =>
    withGame({ seed: 'manual' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const hands = () => trip().units.map(u => [u.manual, u.order]),
          // The party still leads itself (Auto) while the player sees to its champions.
          take = () => {
            for (const u of trip().units)
              Object.assign(u, { manual: true, order: { k: 'attack', g: trip().gobs[0] } });
          };
        const auto = trip().mist.auto;
        take();
        tripLeave();
        const left = hands();
        take();
        save();
        recoverMist();
        return [auto, left, hands()];
      });
      const free = Array(r[1].length).fill([false, null]);
      eq(r, [true, free, free], 'on their own again');
    }),

  'a trip read back from the save at every turn goes just as it would have': async () => {
    const play = async reload => {
      let out;
      await withGame({ seed: 'again2' }, async game => {
        await game.found(4);
        out = await game.evaluate(reload => {
          const now = Date.now();
          Date.now = () => now;
          S.res.food = S.res.wood = 60;
          startDungeon(1, { fed: 7, kits: 2 });
          tripLeave();
          const seen = [];
          // (With dice of its own: what the trip meets must not hang on what was rolled before.)
          withDice(2, () => {
            // 50 seconds of play at a time: fights, gathering, rest and the first night in camp.
            for (let i = 0; i < 40 && trip(); i++) {
              if (reload) {
                save();
                S.mistRun = JSON.parse(localStorage.getItem('skyhold')).mistRun;
                recoverMist();
              }
              S.wt += 50000 * CLOCK.speed;
              do tripTick();
              while (trip()?.mist.owed > 0.1);
              const r = trip();
              if (!r) break;
              const m = r.mist;
              seen.push([
                [r.t, r.killed, m.crystals, m.wood, m.stone, m.gear.length, m.rations, m.kits],
                [m.fatigue, m.doing, !!m.sleepUntil],
                r.units.map(u => [u.name, u.hp, u.mp, u.x, u.y]),
              ]);
            }
          });
          return seen;
        }, reload);
      });
      return out;
    };
    const [a, b] = await Promise.all([play(false), play(true)]);
    ok(
      a.length === 40 && a.at(-1)[0][1] > 5 && a.some(x => x[1][2]),
      'they fought and slept: ' + JSON.stringify(a.at(-1)),
    );
    const at = a.findIndex((x, i) => JSON.stringify(x) !== JSON.stringify(b[i]));
    eq([at, b[at]], [-1, undefined], 'the first difference');
  },

  'A trip lands at a chance spot outside the wall, never within sight of a pack': () =>
    withGame({ seed: 'gates' }, async game => {
      await game.found(0);
      const land = await game.evaluate(() => {
        const out = [];
        for (let i = 0; i < 18; i++) {
          S.res.food = 99;
          fight(1, true);
          const lead = R.units[0],
            at = R.map.start;
          out.push({
            x: Math.round(at.x),
            outside: at.y > R.map.h - 100 && Math.hypot(lead.x - at.x, lead.y - at.y) < 120,
            clear: R.gobs.every(
              g => !g.aggro && Math.hypot(g.hx - at.x, g.hy - at.y) > RAID.aggroR,
            ),
          });
          raidFinish(true);
          raidClose();
          for (const c of allC()) delete c.restUntil;
        }
        return out;
      });
      ok(
        land.every(l => l.outside && l.clear),
        'by the wall and out of sight: ' + JSON.stringify(land),
      );
      ok(new Set(land.map(l => l.x)).size > 12, 'a different spot each time');
    }),

  'A party left to itself goes after a monster together: nobody runs off alone': () =>
    withGame({ seed: 'together' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const r = R,
          tank = r.units.find(u => u.beh === 'tank'),
          mid = { x: 450, y: 1200 };
        // Nobody else about. One that shoots and backs away comes at the tank, who stands nearest.
        const g = r.gobs.find(g => MONSTER[g.k].rng && !g.boss);
        r.gobs = [g];
        r.mist.rollAt = 1e9;
        r.units.forEach((u, i) => Object.assign(u, { x: mid.x + i * 50, y: mid.y + 170 }));
        R.lead = r.units.find(u => u !== tank);
        Object.assign(tank, { x: mid.x, y: mid.y, hp: 9999, max: 9999, atk: 1 });
        Object.assign(g, { x: mid.x, y: mid.y - 200, hx: mid.x, hy: mid.y - 200 });
        Object.assign(g, { hp: 1e5, max: 1e5, aggro: true, hunting: true });
        g.threat.set(tank, 1e6);
        let apart = 0;
        for (let i = 0; i < 400; i++) {
          raidStep(0.05);
          for (const u of r.units) apart = Math.max(apart, rdist(u, tank));
        }
        return { n: r.units.length, awake: g.aggro, apart };
      });
      ok(r.n > 1 && r.awake, 'a party and a monster awake');
      ok(r.apart < 300, 'the furthest anybody was from the tank: ' + Math.round(r.apart));
    }),

  'Without a tank, a healer who comes first does not outrun the friends they should heal': () =>
    withGame({ seed: 'first' }, async game => {
      await game.found(2);
      const far = await game.evaluate(() => {
        // How far the healer gets from the friend beside them, with one slow monster about.
        const play = on => {
          RAID.firstStands = on;
          S.res.food = 60;
          startDungeon(1, { fed: 7 });
          const r = R,
            [healer, friend] = r.units,
            g = r.gobs.find(g => !MONSTER[g.k].rng && !g.boss);
          r.gobs = [g];
          r.units = [healer, friend];
          r.mist.rollAt = 1e9;
          r.lead = healer;
          Object.assign(healer, { beh: 'healer', x: 450, y: 1200, hp: 9999, max: 9999, atk: 0 });
          Object.assign(friend, { beh: 'melee', x: 450, y: 1160, hp: 9999, max: 9999, atk: 0 });
          Object.assign(g, { x: 450, y: 1100, hp: 1e6, max: 1e6, aggro: true, hunting: true });
          g.threat.set(friend, 1e6);
          for (let i = 0; i < 300; i++) raidStep(0.05);
          const d = rdist(healer, friend);
          tripFinish(false);
          raidForget();
          RUN.busy = false;
          for (const c of S.champs) delete c.restUntil;
          return d;
        };
        return [play(false), play(true)];
      });
      ok(far[0] > 600, 'today they run on: ' + Math.round(far[0]));
      ok(far[1] < 280, 'switched on, their heals still reach: ' + Math.round(far[1]));
    }),

  'The tests’ switch for battles that fight themselves leaves a trip as players have it': () =>
    withGame({ seed: 'march' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        window.skyAuto = true;
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        const r = R;
        r.mist.rollAt = 1e9;
        r.units[1].hp = r.units[1].max / 2;
        for (let i = 0; i < 40; i++) raidStep(0.05);
        const from = { x: r.lead.x, y: r.lead.y };
        for (let i = 0; i < 100; i++) raidStep(0.05);
        return { doing: r.mist.doing, walked: rdist(r.lead, from) };
      });
      eq(r.doing, 'rest', 'one of them is badly hurt');
      ok(r.walked < 5, 'and so they stay where they are, not ' + Math.round(r.walked) + ' further');
    }),

  'Whoever starves takes no further part, not even in the step they die': () =>
    withGame({ seed: 'starved' }, async game => {
      await game.found(0);
      await sendOut(game);
      const r = await game.evaluate(() => {
        tripLook();
        R.speed = 0;
        const lead = R.lead,
          g = R.gobs.find(g => !g.boss && !g.dead);
        for (const x of R.gobs) if (x !== g) Object.assign(x, { dead: true, downAt: 1e9 });
        R.mist.rollAt = 1e9;
        // At rest, with a heal over time, beside a monster set on them: every way to act or heal.
        Object.assign(lead, { calm: 100, hp: 5, unfed: true, hunger: 0.001, cd: 0 });
        lead.hots = [{ from: lead, amt: 50, left: 5, next: 0 }];
        for (const u of R.units) if (u !== lead) u.hp = u.max = 1e6;
        Object.assign(g, { x: lead.x + 20, y: lead.y, aggro: true, hp: 1e6, max: 1e6, cd: 0 });
        // (on a slow machine the party may have met some already: one still alive, not mid-blow)
        Object.assign(g, { windup: null, taunt: 0 });
        g.threat.set(lead, 1e6);
        g.tgt = lead;
        const at = [lead.x, lead.y];
        raidStep(0.05);
        const first = [lead.dead, lead.hp, R.lead !== lead && !R.lead.dead, g.tgt !== lead];
        for (let i = 0; i < 100; i++) raidStep(0.05);
        return [
          ...first,
          lead.hp,
          lead.x === at[0] && lead.y === at[1],
          !g.lastHit || g.lastHit.u !== lead,
          allC().some(c => c.name === lead.name),
        ];
      });
      eq(r, [true, 0, true, true, 0, true, true, false], 'the starved stay dead');
    }),

  'The party’s time is the world’s, whoever is looking, and runs four times faster asleep': () =>
    withGame({ seed: 'clock' }, async game => {
      await game.found(0);
      await sendOut(game, { kits: 1 });
      const r = await game.evaluate(() => {
        const real = Date.now;
        // The world's clock stands still but for what is added here.
        const now = real();
        Date.now = () => now;
        const run = trip(),
          m = run.mist;
        // No fights: only the clock is measured.
        for (const g of run.gobs) if (!g.dead) Object.assign(g, { dead: true, downAt: 1e9 });
        m.rollAt = 1e9;
        const step = () => {
          const t0 = run.t;
          S.wt += 20 * 1000 * 24;
          if (R) tripRun(true);
          else tripTick();
          return Math.round(run.t - t0);
        };
        step();
        const away = step();
        tripLook();
        const field = step();
        run.speed = 1;
        byItself(run, false);
        run.lead.cast = null;
        toggleCamp(run);
        const asleep = [!!m.sleepUntil, step()];
        tripLeave();
        const asleepAway = step();
        // Pausing the field holds the whole world.
        tripLook();
        R.speed = 0;
        Date.now = () => now + 5000;
        const w = S.wt;
        worldNow();
        Date.now = real;
        return [away, field, ...asleep, asleepAway, S.wt - w];
      });
      eq(r, [20, 20, true, 80, 80, 0], 'seconds');
    }),
};
