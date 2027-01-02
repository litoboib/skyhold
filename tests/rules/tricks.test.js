// Three goblins with a trick (js/goblintricks.js), Stay close (js/gather.js) and aiming an area skill
// (js/aim.js): the rules. What the screen shows of them is in tests/tricks.test.js.
/* global tank, healer, third, foe, run, put */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// Open ground on level 1 with a tank leading, a healer and a third who shoots; only the monsters a
// case asks for (`foe`), which neither fall nor strike. `run(s, during)`: that many seconds.
const stage = `(${party})(1, 1);
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  if (R.raf) cancelAnimationFrame(R.raf);
  var [tank, healer, third] = R.units,
    spare = R.gobs.filter(g => !g.boss);
  R.gobs = [];
  R.lead = tank;
  SET.taught = { 'raid.teach.lead': 1 };
  R.msgT = 0;
  R.units.forEach((u, i) =>
    Object.assign(u, { x: 450 + i * 30, y: 1960, hp: 1e6, max: 1e6, def: 0, cd: 1e9, scd: 1e9 }),
  );
  var foe = (k, x, y, how) => {
    const g = spare.pop();
    Object.assign(g, { k, x, y, spawnAt: 0, aggro: true, captain: false, warned: true, dead: false });
    Object.assign(g, { hp: 1e6, max: 1e6, def: 0, atk: 100, cd: 1e9, mcd: 1e9, spd: 60, tgt: tank });
    g.rng = kindOf(g).rng || 0;
    g.threat.clear();
    g.threat.set(tank, 1e9);
    Object.assign(g, how);
    R.gobs.push(g);
    return g;
  };
  var run = (s, during = () => {}) => {
    for (const to = R.t + s; R.t < to; ) {
      raidStep(0.05);
      if (during()) return true;
    }
    return false;
  };
  var put = (u, x, y, order) => Object.assign(u, { x, y, order: order || null, home: null });
  // (One step, so that the fog lifts round them.)
  raidStep(0.01);`;

module.exports = {
  'a knight’s shield stops 70% from the front, nothing from behind, from a bleed or while dazed':
    () =>
      withGame({ seed: 'shield' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          const g = foe('goblin_knight', 450, 1900, { guard: Math.PI / 2 });
          const lost = (x, y, kind = '', how = {}) => {
            Object.assign(g, { daze: 0, lastHit: null, comboAt: 1e9 }, how);
            put(third, x, y);
            const was = g.hp;
            raidHurtGob(g, 100, third, kind);
            return Math.round(was - g.hp);
          };
          return {
            front: lost(450, 1930),
            critical: lost(450, 1930, 'crit'),
            shot: lost(500, 2050),
            behind: lost(450, 1870),
            beside: lost(480, 1900),
            bleed: lost(450, 1930, 'bleed'),
            dazed: lost(450, 1930, '', { daze: 1 }),
            asleep: lost(450, 1930, '', { guard: null }),
            taught: !!SET.taught['raid.teach.shield'],
          };
        }, stage);
        eq([r.front, r.critical, r.shot], [30, 30, 30], 'before it, near and far');
        eq(
          [r.behind, r.beside, r.bleed, r.dazed, r.asleep],
          [100, 100, 100, 100, 100],
          'elsewhere',
        );
        eq(r.taught, true, 'the first stopped blow says what to do');
      }),

  'a knight turns slowly to whom it is after, so one on foot gets behind it': () =>
    withGame({ seed: 'turning' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        put(tank, 450, 1960, { k: 'hold', x: 450, y: 1960, placed: true });
        const g = foe('goblin_knight', 450, 1938, { guard: -Math.PI / 2, spd: 0 }),
          away = shielded(g, tank);
        const took = R.t;
        run(5, () => shielded(g, tank));
        const first = R.t - took;
        run(2);
        return { away, first, facing: Math.abs(g.guard - Math.PI / 2) < 0.05 };
      }, stage);
      eq(r.away, false, 'its back to the tank');
      ok(r.first > 0.8 && r.first < 2.5, 'it takes a while to turn: ' + r.first);
      eq(r.facing, true, 'then it faces them');
    }),

  'fighters nobody steers go round behind the shield, a little late; shooters too, or shoot others':
    () =>
      withGame({ seed: 'behind' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          const hold = { k: 'hold', x: 450, y: 1924, placed: true },
            other = foe('goblin', 450, 1700, { spd: 0, aggro: false }),
            g = foe('goblin_knight', 450, 1900, { guard: Math.PI / 2, spd: 0 });
          const go = (beh, late) => {
            put(tank, 450, 1924, hold);
            put(healer, 450, 2050, { k: 'hold', x: 450, y: 2050, placed: true });
            put(third, beh === 'melee' ? 470 : 460, beh === 'melee' ? 1930 : 2030);
            Object.assign(third, {
              beh,
              rw: null,
              flank: null,
              stance: 'engage',
              cd: 0.2,
              hp: 1e6,
            });
            Object.assign(g, { guard: Math.PI / 2, hp: 1e6 });
            const from = R.t;
            const there = run(6, () => !shielded(g, third));
            return [there, R.t - from > late];
          };
          const out = { melee: go('melee', 0.4), ranged: go('ranged', 0.4) };
          // Another goblin in reach, with no shield: that one is shot, from where they stand.
          Object.assign(other, { x: 560, y: 1960, aggro: true, hp: 1e6, agi: -100 });
          put(third, 460, 2030);
          Object.assign(third, { flank: { g, from: R.t - 0.01 }, cd: 0 });
          const was = g.hp;
          run(0.3);
          out.other = [other.hp < 1e6, g.hp === was];
          // Whom the player leads stays where the player puts them.
          R.lead = third;
          out.led = roundShield(third, [g], 0.05);
          return out;
        }, stage);
        eq(r.melee, [true, true], 'a melee fighter: got behind, and not at once');
        eq(r.ranged, [true, true], 'one who shoots');
        eq(r.other, [true, true], 'the one with no shield is shot');
        eq(r.led, false, 'the leader is the player’s');
      }),

  'a kobold lays a snare and waits behind it; it holds the first to step in for two seconds': () =>
    withGame({ seed: 'snare' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        put(tank, 450, 1960, { k: 'hold', x: 450, y: 1960, placed: true });
        put(healer, 450, 2060, { k: 'hold', x: 450, y: 2060, placed: true });
        put(third, 500, 2060, { k: 'hold', x: 500, y: 2060, placed: true });
        const g = foe('kobold', 450, 1860),
          out = { hurt: 0 };
        const from = R.t;
        run(3, () => R.snares?.length);
        const s = R.snares[0];
        out.laid = [Math.round((R.t - from) * 10) / 10, rdist(s, { x: 450, y: 1860 }) < 5];
        run(1.5);
        out.behind = [rdist(g, tank) > rdist(s, tank) + 20, g.lurk > R.t];
        out.taught = !!SET.taught['raid.teach.snare'];
        // The leader walks into it, and is held while they push on.
        tank.order = { k: 'move', x: 450, y: 1800 };
        run(4, () => tank.held > R.t);
        const at = tank.y,
          t0 = R.t;
        out.left = R.snares.length;
        let still = true;
        run(4, () => {
          if (tank.held > R.t) still &&= Math.abs(tank.y - at) < 12;
          return !(tank.held > R.t);
        });
        out.held = [still, Math.round((R.t - t0) * 10) / 10];
        run(1);
        out.on = tank.y < at - 20;
        // Caught, they can still strike; a dash tears them loose.
        Object.assign(tank, { held: R.t + 2, order: null, home: null, cd: 0 });
        Object.assign(g, { x: tank.x, y: tank.y - 20, lurk: 0, layAt: 1e9 });
        const hp = g.hp;
        run(0.2);
        out.strikes = g.hp < hp;
        tank.held = R.t + 2;
        tank.dash = { x: tank.x + 60, y: tank.y, end: R.t + 0.23 };
        const x = tank.x;
        run(0.3);
        out.dash = [tank.x > x + 40, tank.held > R.t];
        return out;
      }, stage);
      ok(r.laid[0] >= 0.6 && r.laid[0] <= 0.9, 'after a moment’s work: ' + r.laid[0]);
      eq([r.laid[1], r.behind, r.taught], [true, [true, true], true], 'at its feet, itself behind');
      eq(r.left, 0, 'sprung once');
      ok(r.held[0] && Math.abs(r.held[1] - 2) < 0.15, 'held for two seconds: ' + r.held);
      eq([r.on, r.strikes, r.dash], [true, true, [true, false]], 'then on; strikes; dashes free');
    }),

  'champions nobody steers walk round a snare they have seen; one sent through it walks in': () =>
    withGame({ seed: 'round' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        foe('goblin', 450, 1500, { spd: 0 });
        const walk = (u, see) => {
          R.snares = [
            { x: 450, y: 1900, r: 24, from: R.t, arm: R.t, end: R.t + 60, see: R.t + see },
          ];
          for (const o of R.units) o.held = 0;
          put(tank, 300, 2060);
          put(healer, 600, 2060, { k: 'hold', x: 600, y: 2060, placed: true });
          put(third, 640, 2060, { k: 'hold', x: 640, y: 2060, placed: true });
          put(u, 452, 1960, { k: 'move', x: 450, y: 1840 });
          run(5, () => u.held > R.t || u.y < 1842);
          return u.held > R.t ? 'held' : u.y < 1842 ? 'there' : 'stuck';
        };
        return [walk(third, 0), walk(third, 9), walk(tank, 0)];
      }, stage);
      eq(r, ['there', 'held', 'held'], 'seen, not seen yet, and the leader');
    }),

  'an archer aims along a red line, then its shot hits whoever still stands on it, and no one else':
    () =>
      withGame({ seed: 'line' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          // (Nobody steps off by themselves here.)
          RAID.circle.late = [9, 0];
          const g = foe('goblin_archer', 450, 1840, { spd: 0 });
          const shot = (stand, during = () => {}) => {
            put(tank, 450, 1960, { k: 'hold', x: 450, y: 1960, placed: true });
            put(healer, ...stand, { k: 'move', x: stand[0], y: stand[1] });
            put(third, 600, 2060, { k: 'hold', x: 600, y: 2060, placed: true });
            R.units.forEach(u => Object.assign(u, { hp: 1e6, dash: null, evadeUntil: 0 }));
            Object.assign(g, { aim: null, aimAt: 0, daze: 0 });
            run(1, () => g.aim);
            const from = R.t,
              near = dangerZones().some(z => rdist(tank, z.windup) < z.windup.radius);
            during();
            run(3, () => !g.aim);
            return {
              near,
              time: Math.round((R.t - from) * 10) / 10,
              hurt: R.units.map(u => 1e6 - u.hp),
            };
          };
          const off = () => (tank.order = { k: 'move', x: 480, y: 1960 });
          return {
            // (The healer stands behind the tank on the line; then a step beside it.)
            both: shot([450, 2040]),
            beside: shot([480, 2040]),
            left: shot([480, 2040], off),
            // (In the air as the arrow comes: the end of the dash counts.)
            dashedOff: shot([480, 2040], () => {
              run(3, () => R.t > g.aim.end - 0.12);
              raidDash(tank, [{ x: 510, y: 1960 }], true);
            }),
            dashedAlong: shot([480, 2040], () => {
              run(3, () => R.t > g.aim.end - 0.12);
              raidDash(tank, [{ x: 450, y: 2020 }], true);
            }),
            dazed: shot([480, 2040], () => (g.daze = 1)),
            fallen: shot([480, 2040], () => raidHurtGob(g, 1e9, null, 'burst')),
            taught: !!SET.taught['raid.teach.aimed'],
          };
        }, stage);
        eq([r.both.near, r.both.time], [true, 1.2], 'a warning on the tank, for 1.2 seconds');
        eq(r.both.hurt, [300, 300, 0], 'both on the line');
        eq(r.beside.hurt, [300, 0, 0], 'one a step beside it');
        eq(r.left.hurt, [0, 0, 0], 'the tank stepped off');
        eq(r.dashedOff.hurt, [0, 0, 0], 'a dash off the line');
        eq(r.dashedAlong.hurt, [300, 0, 0], 'a dash along it');
        eq(
          [r.dazed.hurt, r.fallen.hurt],
          [
            [0, 0, 0],
            [0, 0, 0],
          ],
          'the archer dazed, or fallen',
        );
        eq(r.taught, true, 'told once');
      }),

  'those nobody steers step off the line, a little late; the leader is left to the player': () =>
    withGame({ seed: 'stepoff' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const g = foe('goblin_archer', 450, 1840, { spd: 0 }),
          was = RAID.circle.late;
        const under = (u, late) => {
          RAID.circle.late = late;
          put(tank, 300, 2060, { k: 'hold', x: 300, y: 2060, placed: true });
          put(healer, 600, 2060, { k: 'hold', x: 600, y: 2060, placed: true });
          put(third, 640, 2060, { k: 'hold', x: 640, y: 2060, placed: true });
          put(u, 450, 1960, { k: 'hold', x: 450, y: 1960, placed: true });
          Object.assign(g, { aim: null, aimAt: 0, tgt: u });
          g.threat.clear();
          g.threat.set(u, 1e9);
          u.hp = 1e6;
          run(1, () => g.aim);
          run(3, () => !g.aim);
          return u.hp < 1e6;
        };
        const out = [under(third, [0.5, 0]), under(third, [1.3, 0]), under(tank, [0, 0])];
        RAID.circle.late = was;
        return out;
      }, stage);
      eq(r, [false, true, true], 'hit: seen in time, seen too late, the leader');
    }),

  'Stay close brings everyone to the leader and keeps them there, fight after fight, until tapped again':
    () =>
      withGame({ seed: 'gather' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          const out = { quiet: canGather() };
          raidGather();
          out.none = !!R.close;
          const g = foe('goblin', 450, 1890, { spd: 0 }),
            close = () => [healer, third].map(u => rdist(u, tank) < 90),
            apart = () => {
              put(healer, 450, 2230);
              put(third, 640, 2160);
            };
          put(tank, 450, 1960);
          apart();
          healer.order = { k: 'attack', g };
          Object.assign(third, { beh: 'melee', rw: null });
          raidGather();
          run(4);
          out.close = close();
          out.fights = third.order?.g === g;
          // (Every 5 seconds they are let go for a moment, and called again.)
          let breaths = 0,
            was = true;
          run(20, () => {
            if (was && !gathering()) breaths++;
            was = gathering();
          });
          out.breaths = breaths;
          out.still = [closeOn(), ...close()];
          // An order of the player's comes first.
          healer.order = { k: 'move', x: 450, y: 2100 };
          run(1.5);
          out.sent = rdist(healer, tank) > 90;
          // The fight is over: nobody is held to a place. The next one starts: close again, untold.
          g.dead = true;
          run(0.1);
          out.over = [closeOn(), !!healer.order?.gather, !!third.order?.gather];
          apart();
          foe('goblin', 450, 1890, { spd: 0 });
          run(4);
          out.again = close();
          // Whoever leads next is the one they keep to.
          R.lead = third;
          put(third, 640, 2100);
          run(4);
          out.led = [healer, tank].map(u => rdist(u, third) < 90);
          raidGather();
          run(0.1);
          out.off = [closeOn(), !!healer.order?.gather, !!tank.order?.gather];
          return out;
        }, stage);
        eq([r.quiet, r.none], [false, false], 'nothing awake: nothing to switch');
        eq([r.close, r.fights], [[true, true], true], 'both close by, the fighter at the goblin');
        eq(r.still, [true, true, true], 'and still so long after');
        eq(r.breaths, 4, 'with a breath every 5 seconds');
        eq(r.sent, true, 'an order comes first');
        eq(r.over, [false, false, false], 'the fight is over');
        eq(r.again, [true, true], 'the next fight');
        eq(r.led, [true, true], 'the new leader');
        eq(r.off, [false, false, false], 'switched off');
      }),

  'switched off again, Stay close leaves nobody standing where it put them': () =>
    withGame({ seed: 'called-off' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        foe('goblin', 450, 1890, { spd: 0 });
        put(tank, 450, 1960);
        put(healer, 470, 1990);
        put(third, 430, 1990);
        const orders = () => [healer, third].map(u => u.order?.k || '');
        raidGather();
        run(1);
        const on = orders();
        raidGather();
        run(0.1);
        return [on, orders()];
      }, stage);
      eq(
        r,
        [
          ['hold', 'hold'],
          ['', ''],
        ],
        'told where to stand, then free again',
      );
    }),

  'when the leader falls while all gather, the next one is not told where to stand': () =>
    withGame({ seed: 'next-leader' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        foe('goblin', 450, 1890, { spd: 0 });
        put(tank, 450, 1960);
        put(healer, 470, 1990);
        put(third, 430, 1990);
        raidGather();
        run(1);
        raidFall(tank, '');
        run(0.1);
        const other = R.units.find(u => !u.dead && u !== R.lead);
        return [R.lead.dead, gathering() > 0, R.lead.order, other.order?.gather];
      }, stage);
      eq(r, [false, true, null, true], 'the new leader is free, the other gathers round them');
    }),

  'called together, those who shoot or heal stand behind the leader, each in a place of their own':
    () =>
      withGame({ seed: 'places' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          const g = foe('goblin', 450, 1800, { spd: 0 }),
            stand = (x, y) => {
              // (Switched off from the time before, and everyone let go.)
              R.close = false;
              run(0.1);
              Object.assign(g, { x, y });
              put(tank, 450, 1960);
              put(healer, 450, 2200);
              put(third, 640, 2120);
              raidGather();
              run(4);
              // Each further from the goblin than the leader, close by; and not on the same spot.
              return [
                ...[healer, third].map(u => rdist(u, g) > rdist(tank, g) && rdist(u, tank) < 45),
                rdist(healer.order, third.order) > 25 && rdist(healer, third) > 15,
              ];
            };
          // The goblin above, to the right, and to the left of the leader.
          return [stand(450, 1800), stand(620, 1960), stand(280, 1960)];
        }, stage);
        eq(
          r,
          Array(3).fill([true, true, true]),
          'behind the leader, wherever the goblin is; apart',
        );
      }),

  'nobody goes round a shield while they fall back or are steered; one who shoots does it from afar':
    () =>
      withGame({ seed: 'roundabout' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          const g = foe('goblin_knight', 450, 1900, { guard: Math.PI / 2, spd: 0 });
          const goes = (beh, how, more = {}) => {
            put(third, 460, beh === 'melee' ? 1930 : 2030);
            Object.assign(third, { beh, rw: null, stance: 'engage', cd: 9, hp: 1e6 });
            Object.assign(third, { retreat: false, manual: false, flank: { g, from: R.t - 0.1 } });
            Object.assign(third, more);
            R.lead = how === 'led' ? third : tank;
            Object.assign(g, { guard: Math.PI / 2, tgt: tank });
            return roundShield(third, [g], 0.01);
          };
          const out = {
            melee: [
              goes('melee'),
              goes('melee', '', { retreat: true }),
              goes('melee', 'led'),
              goes('melee', '', { hp: 1e6 * (RAID.retreatAt - 0.05) }),
            ],
            ranged: [goes('ranged'), goes('ranged', '', { retreat: true })],
            tank: goes('tank'),
          };
          // The one it is after stays before it: that one the shield follows.
          g.tgt = third;
          Object.assign(third, { beh: 'melee', retreat: false });
          R.lead = tank;
          out.after = roundShield(third, [g], 0.01);
          // Behind it, one who shoots keeps their distance and shoots as often as ever.
          put(tank, 450, 1924, { k: 'hold', x: 450, y: 1924, placed: true });
          put(healer, 450, 2050, { k: 'hold', x: 450, y: 2050, placed: true });
          Object.assign(third, { beh: 'ranged', flank: null, cd: 0, hp: 1e6, scd: 1e9 });
          put(third, 460, 2030);
          Object.assign(g, { tgt: tank, agi: -1e3, hp: 1e6 });
          run(8, () => !shielded(g, third));
          g.hp = 1e6;
          let least = 1e9;
          run(5, () => void (least = Math.min(least, rdist(third, g))));
          out.shoots = [g.hp < 1e6 - 2 * third.atk, least >= RAID.kiteAt - 5];
          return out;
        }, stage);
        eq(r.melee, [true, false, false, false], 'melee: goes; falling back; led; hurt');
        eq([r.ranged, r.tank], [[true, false], false], 'one who shoots; falling back; the tank');
        eq(r.after, false, 'nor the one it is after');
        eq(r.shoots, [true, true], 'behind it: shoots, and from afar');
      }),

  'a dazed kobold drops its work; the next snare comes 10 seconds later, and never beside another':
    () =>
      withGame({ seed: 'work' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          R.units.forEach((u, i) => {
            const at = { x: 450 + i * 40, y: 1960 + (i ? 100 : 0) };
            put(u, at.x, at.y, { k: 'hold', ...at, placed: true });
          });
          const g = foe('kobold', 450, 1860, { spd: 0 }),
            snares = () => R.snares?.length || 0,
            out = {};
          run(2, () => g.lay);
          out.starts = !!g.lay;
          g.daze = 1;
          run(1);
          out.dropped = [g.lay, snares()];
          // By itself it begins anew once it has come to.
          run(3, () => snares());
          out.anew = snares();
          const from = R.t;
          // (Moved away from its first one, else it would wait for that to be gone.)
          Object.assign(g, { x: 510, y: 1870 });
          run(11, () => snares() > 1);
          out.next = [snares(), Math.round(R.t - from)];
          // Free to lay again, but standing right beside one.
          Object.assign(g, { layAt: 0, lurk: 0, lay: null, x: 510 + TRICK.snare.r, y: 1870 });
          run(0.5);
          out.beside = !!g.lay;
          return out;
        }, stage);
        eq([r.starts, r.dropped], [true, [null, 0]], 'at work, then dazed: no snare');
        eq(
          [r.anew, r.next],
          [1, [2, 11]],
          'one, and one more after 10 seconds and a moment’s work',
        );
        eq(r.beside, false, 'not beside another');
      }),

  'an area skill lands where it is aimed, no further than it reaches, and is not used up on nobody':
    () =>
      withGame({ seed: 'aimed' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          Object.assign(third.c, { cls: 'Mage', el: 'fire', dskills: ['volley'], lv: 60 });
          Object.assign(third, { beh: 'ranged', rw: null });
          R.lead = third;
          const near = foe('goblin', 450, 1880, { agi: -100 }),
            a = foe('goblin', 560, 1800, { agi: -100, aggro: false }),
            b = foe('goblin', 590, 1810, { agi: -100 }),
            far = foe('goblin', 450, 1500, { agi: -100 });
          raidStep(0.01);
          const cast = (id, at) => {
            for (const g of R.gobs) g.hp = 1e6;
            Object.assign(third, { scd: 0, hcd: {}, cast: null });
            put(third, 450, 1960);
            const why = raidCast(third, id, undefined, undefined, at);
            // (A spell does its work as its bolt arrives.)
            for (const l of R.landing || []) l.at = R.t;
            raidLand();
            return [
              why === '',
              Object.values(third.hcd).some(s => s > 0),
              ...[near, a, b, far].map(g => g.hp < 1e6),
            ];
          };
          const spot = { x: 575, y: 1805 };
          const aimable = raidAbilities(third)
            .filter(x => x.ring?.spot)
            .map(x => x.n);
          return {
            aimable,
            tap: cast('d:volley'),
            volley: cast('d:volley', spot),
            fireball: cast('m:Fireball', spot),
            empty: cast('d:volley', { x: 330, y: 1960 }),
            // Aimed further than it reaches, it lands at the end of its reach.
            beyond: cast('d:volley', { x: 450 + 125 * 9, y: 1960 - 155 * 9 }),
            left: aimedAt(third),
          };
        }, stage);
        ok(
          ['Fireball', 'Inferno', 'Volley'].every(n => r.aimable.includes(n)) &&
            !r.aimable.includes('Ember Bolt'),
          'which can be aimed: ' + r.aimable,
        );
        eq(r.tap, [true, true, true, false, false, false], 'a tap: the nearest');
        eq(r.volley, [true, true, false, true, true, false], 'aimed: those there, asleep or not');
        eq(r.fireball, [true, true, false, true, true, false], 'a spell too');
        eq(r.empty, [false, false, false, false, false, false], 'nobody there: nothing spent');
        eq(r.beyond.slice(0, 2), [true, true], 'beyond its reach');
        eq(r.left, null, 'and the next tap aims itself');
      }),

  'any skill whose row says it can be aimed is, whatever its kind': () =>
    withGame({ seed: 'rows' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const ring = row => raidDpsRing({ beh: 'ranged' }, row),
          rows = Object.values(DPS_SKILLS).concat(Object.values(MAGE_SPELLS).flat());
        return {
          other: ring({ type: 'trap', range: 40, aim: 'ground' }).spot,
          plain: ring({ type: 'volley', range: 40 }).spot,
          noArea: rows.filter(k => [true, 'ground'].includes(k.aim) && !k.range).map(k => k.n),
        };
      }, stage);
      eq([r.other, r.plain, r.noArea], ['ground', undefined, []], 'from the row alone');
    }),
};
