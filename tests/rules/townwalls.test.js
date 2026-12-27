// The goblin town's ruined houses are solid (js/townwalls.js): nobody stands or walks in one, no
// shot flies through one, and everything in the town can still be reached.
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

const town = `(${party})(1, 1, [0, 1, 3]);
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);`;
const inTown = (seed, fn) =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${town} }`);
    await fn(game);
  });

module.exports = {
  'every house is closed ground; no one starts in one, and every camp, chest and monster can be reached':
    () =>
      inTown('walls', async game => {
        const r = await game.evaluate(() => {
          const m = R.map,
            C = m.cols,
            cell = p => Math.floor(p.y / DCELL) * C + Math.floor(p.x / DCELL),
            // Every cell that can be walked to from where the party starts.
            seen = new Uint8Array(m.grid.length),
            q = [cell(R.units[0])];
          seen[q[0]] = 1;
          for (let h = 0; h < q.length; h++)
            for (const [dc, dr] of [
              [1, 0],
              [-1, 0],
              [0, 1],
              [0, -1],
            ]) {
              const c = (q[h] % C) + dc,
                j = q[h] + dr * C + dc;
              if (c < 0 || c >= C || j < 0 || j >= m.grid.length || seen[j] || !m.grid[j]) continue;
              seen[j] = 1;
              q.push(j);
            }
          const lost = list => list.filter(p => !seen[cell(p)]).length;
          return {
            houses: m.houses.length,
            // (A house that covers the middle of no cell would close nothing: none is that small.)
            closed: m.houses.filter(h => !dWalk(h.x, h.y)).length,
            hall: m.solid.map(o => [o.what, dWalk(o.x, o.y)].join()),
            shot: dClear({ x: 450, y: 300 }, { x: 450, y: 60 }),
            units: lost(R.units),
            gobs: lost(R.gobs),
            camps: lost(m.camps),
            chests: lost(m.chests),
            open: [...m.grid].filter(Boolean).length,
            reached: q.length,
            theme: m.theme,
          };
        });
        ok(
          r.houses > 20 && r.closed === r.houses,
          `all ${r.houses} houses are closed: ${r.closed}`,
        );
        eq(
          r.hall,
          ['hall', 'throne', 'banner', 'banner', 'drum', 'drum'].map(w => w + ',false'),
          'the hall and what stands before it',
        );
        eq(r.shot, false, 'no shot flies through the hall');
        eq([r.units, r.gobs, r.camps, r.chests], [0, 0, 0, 0], 'out of reach');
        eq(r.reached, r.open, 'no open ground is walled in');
        eq(r.theme, 'town', 'and it is still the open town, not a hall');
      }),

  'a champion sent past a house walks round it and arrives; a monster comes round it too': () =>
    inTown('round', async game => {
      const r = await game.evaluate(() => {
        // A house with open ground on both sides, left and right.
        const h = R.map.houses.find(
            o =>
              o.x > 200 &&
              o.x < 700 &&
              [-1, 1].every(s => [0, 30, 60].every(d => dWalk(o.x + s * (o.w / 2 + 40 + d), o.y))),
          ),
          west = { x: h.x - h.w / 2 - 50, y: h.y },
          east = { x: h.x + h.w / 2 + 50, y: h.y },
          u = R.units[0],
          g = R.gobs.find(o => !o.boss);
        R.gobs = [g];
        R.units = [u];
        const walk = (o, to, hero) => {
          let inside = 0,
            steps = 0;
          for (; steps < 2000 && !raidMoveTo(o, to.x, to.y, 60, 0.05); steps++)
            if (!dWalk(o.x, o.y, hero)) inside++;
          return { inside, secs: steps * 0.05, gap: Math.round(rdist(o, to)) };
        };
        Object.assign(u, west);
        Object.assign(g, east);
        return {
          through: dClear(west, east),
          straight: rdist(west, east) / 60,
          hero: walk(u, east, true),
          monster: walk(g, west, false),
        };
      });
      eq(r.through, false, 'no line through the house');
      for (const who of ['hero', 'monster']) {
        const w = r[who];
        eq([w.inside, w.gap < 3], [0, true], `${who}: never inside, and there`);
        ok(
          w.secs > r.straight * 1.2 && w.secs < r.straight * 4,
          `${who}: the way round, ${w.secs}s`,
        );
      }
    }),

  'no arrow, spell or blow of a monster goes through a house': () =>
    inTown('shots', async game => {
      const r = await game.evaluate(() => {
        const h = R.map.houses.find(
            o => o.x > 200 && o.x < 700 && [-1, 1].every(s => dWalk(o.x + s * (o.w / 2 + 40), o.y)),
          ),
          west = { x: h.x - h.w / 2 - 40, y: h.y },
          east = { x: h.x + h.w / 2 + 40, y: h.y },
          u = R.units.find(o => o.c.cls === 'Archer'),
          g = R.gobs.find(o => !o.boss);
        R.units = [u];
        R.gobs = [g];
        R.lead = null;
        Object.assign(u, west, { cd: 0, scd: 1e6, stance: 'hold', home: { ...west } });
        Object.assign(g, east, { hx: east.x, hy: east.y, hp: 1e6, max: 1e6, spd: 0, atk: 0 });
        Object.assign(g, { spawnAt: 0, aggro: true, tgt: u, rng: 300, cd: 1e6 });
        raidStep(0.05);
        // (The Archer leads now, and shoots while the button is held: straight at the goblin.)
        raidFire(true, Math.atan2(g.y - u.y, g.x - u.x));
        const was = g.hp,
          at = [u.x, u.y];
        for (let i = 0; i < 100; i++) raidStep(0.05);
        const behind = was - g.hp;
        // The same two with the house gone from between them.
        R.map.grid.fill(1);
        for (let i = 0; i < 100; i++) raidStep(0.05);
        return { behind, moved: rdist(u, { x: at[0], y: at[1] }) > 1, open: was - behind - g.hp };
      });
      eq(r.behind, 0, 'behind the house: not one arrow lands');
      ok(r.open > 0, 'in the open the same archer hits: ' + r.open);
    }),

  'followers come round a house behind their leader, and a shooter giving ground gets round it too':
    () =>
      inTown('behind', async game => {
        const r = await game.evaluate(() => {
          S.formation = 'ranks';
          // A house with open ground all round it.
          const clear = (o, s, d, dy) => dWalk(o.x + s * (o.w / 2 + 40 + d), o.y + dy),
            h = R.map.houses.find(
              o =>
                o.x > 250 &&
                o.x < 650 &&
                [-1, 1].every(s =>
                  [0, 30, 60, 90].every(d => [-60, 0, 60].every(dy => clear(o, s, d, dy))),
                ),
            ),
            west = { x: h.x - h.w / 2 - 70, y: h.y },
            east = { x: h.x + h.w / 2 + 90, y: h.y },
            one = R.gobs.find(o => !o.boss),
            L = R.lead;
          R.gobs = [];
          R.map.chests = [{ x: 20, y: 20 }]; // (something left to find: the battle goes on)
          for (const u of R.units)
            Object.assign(u, {
              x: west.x - 40 + u.slot.side - L.slot.side,
              y: west.y + u.slot.depth - L.slot.depth,
            });
          // The leader is sent to the far side of the house, as a tap on the map does.
          let inside = 0,
            far = 0;
          delveTap(east.x, east.y);
          for (let i = 0; i < 60 * 12; i++) {
            raidStep(1 / 60);
            if (R.units.some(u => !dWalk(u.x, u.y, true))) inside++;
            far = Math.max(far, ...R.units.map(u => rdist(u, L)));
          }
          const follow = {
            inside,
            far,
            lead: rdist(L, east),
            gaps: R.units.map(u => Math.round(rdist(u, L))),
          };

          // The archer with the house at their back, and a slow goblin that comes at them and can
          // neither hurt nor be hurt.
          const A = R.units.find(u => u.c.cls === 'Archer');
          R.dest = null;
          // (Free to go where they like: one told to hold stops at the end of their leash, houses
          // or none, which is js/fightstand.js's own rule and has its own tests.)
          for (const u of R.units) u.stance = 'engage';
          for (const u of R.units)
            if (u !== A) Object.assign(u, { x: west.x - 200, y: west.y + 200, cd: 1e6 });
          Object.assign(A, { x: h.x - h.w / 2 - 22, y: h.y, cd: 1e6, scd: 1e6 });
          const g = {
            ...one,
            x: A.x - 60,
            y: A.y,
            hx: A.x - 60,
            hy: A.y,
            hp: 1e6,
            max: 1e6,
            atk: 0,
            spd: 45,
          };
          Object.assign(g, {
            spawnAt: 0,
            aggro: true,
            tgt: A,
            rng: 0,
            cd: 1e6,
            pack: 0,
            threat: new Map(),
          });
          R.gobs = [g];
          const from = { x: A.x, y: A.y };
          let caught = 0;
          inside = 0;
          for (let i = 0; i < 60 * 30; i++) {
            g.tgt = A;
            raidStep(1 / 60);
            if (!dWalk(A.x, A.y, true)) inside++;
            if (rdist(A, g) < 30) caught++;
          }
          return {
            follow,
            kite: { inside, caught: caught / 60, moved: rdist(A, from), gap: rdist(A, g) },
          };
        });
        const { follow: f, kite: k } = r;
        eq(f.inside, 0, 'followers: nobody steps into the house');
        ok(f.lead < 5, 'the leader is on the far side: ' + f.lead.toFixed(0));
        ok(
          f.gaps.every(d => d < 110) && f.far < 170,
          `all with them (${f.gaps}), never far (${f.far.toFixed(0)})`,
        );
        eq(k.inside, 0, 'the shooter never steps into the house');
        ok(k.moved > 150, 'they are not held against it: moved ' + k.moved.toFixed(0));
        ok(
          k.caught < 1 && k.gap > 40,
          `the goblin does not have them: ${k.caught.toFixed(2)}s close, ${k.gap.toFixed(0)} away at the end`,
        );
      }),

  'a goblin that is after someone comes to them from anywhere in the town, never standing against a house':
    () =>
      inTown('comes', async game => {
        const r = await game.evaluate(() => {
          // One champion who cannot move, be hurt or strike, at each camp in turn; one plain goblin
          // at a time set down awake at 16 places round them, behind houses too. No dice: the town
          // is the same every time, and the goblin's speed is given.
          const u = R.units[0],
            one = R.gobs.find(o => !o.boss),
            SPEED = 60,
            slow = [],
            idle = [];
          let tried = 0,
            behind = 0;
          R.units = [u];
          R.lead = u;
          for (const k of R.map.camps)
            for (let i = 0; i < 16; i++) {
              const a = (i * Math.PI) / 4,
                far = i < 8 ? 150 : 280,
                at = { x: k.x + Math.cos(a) * far, y: k.y + Math.sin(a) * far };
              if (at.x < 30 || at.y < 30 || at.x > R.map.w - 30 || at.y > R.map.h - 30) continue;
              if (!dWalk(at.x, at.y)) continue;
              Object.assign(u, { x: k.x, y: k.y, home: { x: k.x, y: k.y }, hp: 1e9, max: 1e9 });
              Object.assign(u, { cd: 1e9, scd: 1e9, snared: 1e9, dash: null, dead: false });
              const g = {
                ...one,
                ...at,
                hx: at.x,
                hy: at.y,
                k: 'goblin',
                hp: 1e9,
                max: 1e9,
                atk: 0,
              };
              Object.assign(g, {
                spd: SPEED,
                rng: 0,
                spawnAt: 0,
                aggro: true,
                tgt: u,
                cd: 1e9,
                wing: 0,
              });
              Object.assign(g, { pack: 0, camp: k.i, threat: new Map(), windup: null, pth: null });
              R.gobs = [g];
              tried++;
              if (!dClear(g, u)) behind++;
              // Time enough for twice the straight way and a house to go round.
              const most = (far / SPEED) * 2 + 4;
              let best = rdist(g, u),
                since = 0,
                worst = 0,
                secs = 0;
              for (; secs < most && rdist(g, u) > 34; secs += 1 / 30) {
                g.tgt = u;
                g.aggro = true;
                raidStep(1 / 30);
                if (rdist(g, u) < best - 3) [best, since] = [rdist(g, u), secs];
                worst = Math.max(worst, secs - since);
              }
              const where = [k.i, i, Math.round(g.x), Math.round(g.y), Math.round(rdist(g, u))];
              if (rdist(g, u) > 34) slow.push(where);
              else if (worst > 4) idle.push([...where, worst.toFixed(1)]);
            }
          return { tried, behind, slow, idle };
        });
        ok(
          r.tried > 90 && r.behind > 10,
          `${r.tried} goblins tried, ${r.behind} of them from behind a house`,
        );
        eq(r.slow, [], 'never got there: [camp, place, x, y, how far still]');
        eq(r.idle, [], 'made no headway for over 4 seconds on the way');
      }),

  'the Mist keeps the land without the houses: nothing there to walk round': () =>
    withGame({ seed: 'mistwalls' }, async game => {
      const r = await game.evaluate(`() => {
        (${party})(1, 1);
        S.res.food = 60;
        startDungeon(1, { fed: 7 });
        if (R.raf) cancelAnimationFrame(R.raf);
        return [!!R.mist, !!R.map.grid || !!R.map.solid, R.map.houses.length, dWalk(450, 1800), dClear({ x: 100, y: 100 }, { x: 800, y: 2200 })];
      }`);
      eq(r, [true, false, 0, true, true]);
    }),
};
