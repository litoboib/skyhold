// The side paths of the goblin road (js/roadside.js): the bank path and the Briar Walk, their two named monsters and
// five small events. Today's road is held to what it was by tests/rules/road.test.js; here, that the side paths
// leave it alone, and that each of their own things does what the table says.
const { withGame, ok, eq } = require('./lib');
const trial = {
  seed: 'roadside',
  query: '?road=goblins',
  init: () => {
    if (!window.location) window.location = { search: '?road=goblins' };
  },
};
// Run inside the game: sets out, into the Wood if asked, and gives what the cases use.
const begin = wood => {
  roadSetOut();
  if (wood) {
    Object.assign(R.lead, R.map.exit);
    roadTravel();
  }
  const of = i => R.gobs.filter(g => g.camp === i);
  // (Everybody at a place, apart enough not to stand in one spot.)
  const put = (x, y) => R.units.forEach((u, i) => Object.assign(u, { x: x + i * 6, y }));
  const run = (secs, until = () => false) => {
    for (let t = 0; t < secs && !until(); t += 0.05) raidStep(0.05);
  };
  return { of, put, run, m: R.map };
};

module.exports = {
  'the bank path leaves the road and joins it again, and stands clear of it': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { m } = eval(begin)(false);
        const key = p => String.fromCharCode(65 + (p.x - 50) / 100) + (p.y + 50) / 100,
          on = p => off(p, m.road) < 101,
          off = (p, line) =>
            Math.min(
              ...line.slice(1).map((q, j) => {
                const o = line[j],
                  dx = q.x - o.x,
                  dy = q.y - o.y,
                  k = Math.max(
                    0,
                    Math.min(1, ((p.x - o.x) * dx + (p.y - o.y) * dy) / (dx * dx + dy * dy)),
                  );
                return Math.hypot(p.x - o.x - dx * k, p.y - o.y - dy * k);
              }),
            );
        const side = R.gobs.filter(g => m.camps[g.camp].side);
        return {
          line: m.sideRoad.map(key).join(' '),
          ends: on(m.sideRoad[0]) && on(m.sideRoad.at(-1)),
          walk: m.sideRoad.every(p => dWalk(p.x, p.y, true)),
          clear: m.sideRoad.every((p, j) => !j || dClear(m.sideRoad[j - 1], p)),
          // Nothing of the side path sees whoever keeps to the road, not even the lookout.
          apart: side.every(
            g => off(g, m.road) > RAID.aggroR * sightOf(g) + 20 && off(g, m.eastRoad) > 300,
          ),
          own: side.map(g => g.k + (g.named || g.role ? ':' + (g.named || g.role) : '')).join(' '),
          bands: m.camps.filter(k => k.side).map(k => k.name),
          find: m.chests.at(-1).find + ' ' + m.chests.at(-1).guard,
          zone: m.zone.name,
        };
      }, begin.toString());
      eq(a.line, 'J24 G22 E20 E17 D14 C11 C9 E9 G9', 'the path');
      ok(a.ends, 'it begins and ends on the road');
      ok(a.walk && a.clear, 'every stretch of it can be walked');
      ok(a.apart, 'nobody on it notices a party on the road');
      eq(
        a.own,
        'kobold:sackfingers goblin goblin:scarecrow goblin goblin goblin_archer:lookout',
        'who stands on it',
      );
      eq(
        a.bands.join(),
        'The hayricks,Asleep in the hay,Watchers in the crop,Cart looters,Lookout',
        'their names',
      );
      eq(a.find, 'harvestCart 7', 'the cart is its band’s to guard');
      eq(a.zone, 'bank');
    }),
  'the road’s own goblins are rolled as they were without a side path': () =>
    withGame(trial, async game => {
      await game.found(2);
      const roll = () => {
        roadSetOut();
        const own = R.gobs.slice(0, 13).map(g => [g.cd, g.spd, g.wob].join());
        raidStep(0.05);
        return own.join(';') + ' then ' + rand();
      };
      const withIt = await game.evaluate(roll);
      await withGame(trial, async other => {
        await other.found(2);
        await other.evaluate(() => void delete ROAD_LAYOUTS.furrow2.side);
        eq(await other.evaluate(roll), withIt, 'the same dice');
      });
    }),
  'Sackfingers is as strong as a hobgoblin there, runs when hurt, and his friends are up when he gets to them':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const a = await game.evaluate(begin => {
          const { of, put, run } = eval(begin)(false);
          const g = of(4)[0],
            plain = of(0)[0],
            friends = of(5);
          const out = {
            name: gobName(g),
            hp: g.max / plain.max,
            atk: g.atk / plain.atk,
            size: gobSize(g),
          };
          put(g.x + 40, g.y + 60);
          R.units.forEach(u => (u.atk = 0.01)); // (they only look on)
          run(1, () => g.aggro);
          out.woke = g.aggro && friends.every(o => !o.aggro);
          run(2);
          out.stays = !g.flee && !g.fled;
          g.hp = g.max * 0.39;
          raidStep(0.05);
          out.runs = g.flee === true;
          const from = rdist(g, friends[0]);
          run(1);
          out.nearer = rdist(g, friends[0]) < from - 30;
          run(60, () => !g.flee);
          out.there = !g.flee && g.fled && g.aggro && friends.every(o => o.aggro);
          // Once is all: hurt again, he fights on.
          g.hp = g.max * 0.1;
          run(1);
          out.once = !g.flee;
          return out;
        }, begin.toString());
        eq(a.name, 'Sackfingers');
        ok(Math.abs(a.hp - 1.4) < 1e-9, 'a hobgoblin’s health: ' + a.hp);
        ok(a.atk <= 1.15 && a.atk >= 0.99, 'no more than a hobgoblin’s blow: ' + a.atk);
        ok(a.size > 1, 'larger than his kind');
        ok(a.woke, 'he wakes alone');
        ok(a.stays, 'unhurt, he stays');
        ok(a.runs && a.nearer, 'hurt, he runs to his friend asleep in the hay');
        ok(a.there, 'they are up when he gets there, and he with them');
        ok(a.once, 'he runs once');
      }),
  'felled before he gets there, Sackfingers wakes nobody': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { of, put, run } = eval(begin)(false);
        const g = of(4)[0];
        put(g.x + 40, g.y + 60);
        run(1, () => g.aggro);
        g.hp = g.max * 0.39;
        raidStep(0.05);
        const ran = g.flee === true;
        raidHurtGob(g, g.max * 10, R.lead, '');
        // (They stay where he fell.)
        R.units.forEach(u => (u.order = { k: 'hold' }));
        run(3);
        return [ran, g.dead, of(5).every(o => !o.aggro)];
      }, begin.toString());
      ok(a.every(Boolean), JSON.stringify(a));
    }),
  'one of the scarecrows is a goblin: it has the first blow, a hard one, unless it is struck or told of first':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const once = how =>
          game.evaluate(
            ([begin, how]) => {
              raidForget();
              RUN.busy = false;
              delete S.road;
              const { of, run } = eval(begin)(false);
              const [g, ...lying] = of(6),
                u = R.lead;
              // Seen from as near as any goblin would notice, it does not stir.
              Object.assign(u, { x: g.x + 90, y: g.y });
              run(1);
              const still = !g.aggro && standsStill(g);
              if (how === 'struck') raidHurtGob(g, 1, u, '');
              if (how === 'told') u.order = { k: 'attack', g };
              const hp = u.hp;
              Object.assign(u, { x: g.x + 30, y: g.y });
              raidStep(0.05);
              return {
                still,
                up: g.aggro && lying.every(o => o.aggro),
                lost: hp - u.hp,
                plain: Math.max(1, Math.round(monsterBlow(g) - u.def)),
                said: R.msg === t('field.road.scarecrow'),
              };
            },
            [begin.toString(), how],
          );
        const surprised = await once('walked'),
          struck = await once('struck'),
          told = await once('told');
        ok(surprised.still && struck.still && told.still, 'it stands still while they only look');
        ok(surprised.up && struck.up && told.up, 'then it is up');
        ok(
          surprised.lost > surprised.plain * 1.5,
          `a hard first blow: ${surprised.lost} against a plain ${surprised.plain}`,
        );
        ok(surprised.said, 'and the game says what it was');
        eq(struck.lost, 0, 'struck first, it has no such blow');
        eq(told.lost, 0, 'nor when somebody was told to attack it');
      }),
  'the lookout’s horn puts the band at the bridge on its guard, unless he falls or it is broken first':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const once = how =>
          game.evaluate(
            ([begin, how]) => {
              raidForget();
              RUN.busy = false;
              delete S.road;
              const { of, put, run } = eval(begin)(false);
              const g = of(8)[0],
                bridge = of(2);
              R.units.forEach(u => (u.atk = 0.01));
              // (From up the path, as far off as any goblin notices them.)
              put(g.x + RAID.aggroR * ROAD_SIDE.horn.sight - 20, g.y);
              run(1, () => g.aggro);
              const far = g.aggro;
              run(0.3);
              const lifts = !!g.cast?.horn;
              if (how === 'broken') breakCast(g);
              if (how === 'felled') raidHurtGob(g, g.max * 10, R.lead, '');
              run(ROAD_SIDE.horn.time + 0.5);
              return {
                far,
                lifts,
                ready: bridge.every(
                  o => o.ready && noticesFrom(o) === RAID.aggroR * ROAD_SIDE.ready,
                ),
                none: bridge.every(o => !o.ready && noticesFrom(o) === RAID.aggroR),
                asleep: bridge.every(o => !o.aggro),
                again: !!g.cast,
              };
            },
            [begin.toString(), how],
          );
        const blown = await once('blown'),
          broken = await once('broken'),
          felled = await once('felled');
        ok(blown.far && blown.lifts, 'he sees them and lifts his horn');
        ok(
          blown.ready && blown.asleep,
          'blown: the band at the bridge is on its guard, and stays where it is',
        );
        ok(broken.none && !broken.again, 'broken: they are not, and he does not lift it again');
        ok(felled.none, 'felled: they are not');
      }),
  'the Briar Walk is a third way through the wood, and the other two are as they were': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { m } = eval(begin)(true);
        const key = p => String.fromCharCode(65 + (p.x - 50) / 100) + (p.y + 50) / 100,
          line = ps => ps.map(key).join(' ');
        const side = R.gobs.filter(g => m.camps[g.camp].side),
          road = R.gobs.filter(g => !m.camps[g.camp].side);
        return {
          area: R.road.i,
          west: line(m.road),
          east: line(m.eastRoad),
          briar: line(m.sideRoad),
          walk: m.sideRoad.every(p => dWalk(p.x, p.y, true)),
          clear: m.sideRoad.every((p, j) => !j || dClear(m.sideRoad[j - 1], p)),
          // The walls between the three ways stand: nobody on one sees a band of another.
          walls: side
            .filter(g => g.camp === 4)
            .every(g => road.every(o => rdist(g, o) > RAID.aggroR * 2 || !dClear(g, o))),
          own: side.map(g => g.k + (g.named || g.role ? ':' + (g.named || g.role) : '')).join(' '),
          road: road.length,
          bands: m.camps.filter(k => k.side).map(k => k.name),
        };
      }, begin.toString());
      eq(a.area, 1, 'in the wood');
      eq(a.west, 'J30 J26 J23 J20 I18 G16 F14 E12 G10 I8 J7 J4 J1', 'the west trail');
      eq(a.east, 'J20 M19 N17 O14 P12 N10 M8 J7', 'the den track');
      eq(a.briar, 'I28 G27 F26 E25 D24 D22 D21 E19 F18 G17', 'the Briar Walk');
      ok(a.walk && a.clear, 'every stretch of it can be walked');
      ok(a.walls, 'Mother Bramble’s band is out of the other bands’ sight');
      eq(
        a.own,
        'goblin_shaman:bramble goblin goblin goblin:drop goblin:drop goblin_archer:drop',
        'who is on it',
      );
      eq(a.road, 18, 'the wood’s own eighteen');
      eq(a.bands.join(), 'The hollow oak,The thorn arch');
    }),
  'Mother Bramble is as strong as a hobgoblin there, and the fury of her chant lasts twice as long':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const a = await game.evaluate(begin => {
          const { of, put, run } = eval(begin)(true);
          const [g, ...guards] = of(4),
            plain = of(0)[0];
          const out = { name: gobName(g), hp: g.max / plain.max, atk: g.atk / plain.atk };
          R.units.forEach(u => Object.assign(u, { atk: 0.01, max: 1e6, hp: 1e6 }));
          // (They stand off and only look on: a Shield Bash would break her chant.)
          put(g.x + 110, g.y);
          R.units.forEach(u => (u.order = { k: 'hold' }));
          run(12, () => guards.some(o => o.fury > 0));
          out.fury = Math.max(...guards.map(o => o.fury || 0));
          out.usual = RAID.chant.lasts;
          return out;
        }, begin.toString());
        eq(a.name, 'Mother Bramble');
        ok(Math.abs(a.hp - 1.4) < 1e-9, 'a hobgoblin’s health: ' + a.hp);
        ok(a.atk <= 1.15, 'no more than a hobgoblin’s blow: ' + a.atk);
        ok(a.fury > a.usual * 1.9 && a.fury <= a.usual * 2, `her chant’s fury: ${a.fury} s`);
      }),
  'who crosses the warning line finds the guards as they are today; who goes round finds them off their guard':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const once = way =>
          game.evaluate(
            ([begin, way]) => {
              raidForget();
              RUN.busy = false;
              delete S.road;
              const { of, put, run, m } = eval(begin)(true);
              const last = of(0);
              const before = last.every(g => g.unready);
              // Along the trail asked for, bend by bend (set down on each: no band on the way is fought).
              const line =
                way === 'west'
                  ? m.road
                  : way === 'east'
                    ? m.road.slice(0, 4).concat(m.eastRoad)
                    : m.sideRoad;
              R.gobs.forEach(g => g.camp !== 0 && (g.spawnAt = 1e9));
              for (const p of line.filter(p => p.y > 2400)) {
                put(p.x, p.y);
                raidStep(0.05);
              }
              const crossed = !!R.side.line,
                told = R.msg === t('field.road.line');
              put(last[0].x, last[0].y + 100 * (way === 'briar' ? -1 : 1));
              run(1, () => last[0].aggro);
              return {
                before,
                crossed,
                told,
                woke: last.every(g => g.aggro),
                dazed: last.every(g => g.daze > ROAD_SIDE.unready - 1.1),
                not: last.every(g => !(g.daze > 0)),
              };
            },
            [begin.toString(), way],
          );
        const west = await once('west'),
          east = await once('east'),
          briar = await once('briar');
        ok(
          west.before && east.before && briar.before,
          'until somebody crosses it they are off their guard',
        );
        ok(
          west.crossed && west.told && west.woke && west.not,
          'by the west trail: ' + JSON.stringify(west),
        );
        ok(east.crossed && east.woke && east.not, 'by the den track: ' + JSON.stringify(east));
        ok(
          !briar.crossed && briar.woke && briar.dazed,
          'by the Briar Walk: ' + JSON.stringify(briar),
        );
      }),
  'the thorn arch holds whoever walks under it while goblins drop from the trees, and a saved walk keeps it so':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const a = await game.evaluate(begin => {
          const { m } = eval(begin)(true);
          const out = {};
          const drops = () => R.gobs.filter(g => g.camp === 5);
          out.hidden =
            drops().length === 3 && drops().every(g => !delveShown(g) && R.t < g.spawnAt);
          // Beside it, nothing.
          Object.assign(R.lead, { x: m.zone.arch.x1 + 30, y: m.zone.arch.y0 + 100 });
          raidStep(0.05);
          out.beside = !R.side.arch;
          // Saved and opened again: still in the trees.
          save();
          RUN.busy = false;
          out.resumed = roadResume();
          out.kept =
            drops().length === 3 && drops().every(g => R.t < g.spawnAt && !g.aggro) && !R.side.arch;
          const u = R.lead;
          Object.assign(u, { x: R.map.zone.arch.x0 + 50, y: R.map.zone.arch.y0 + 100 });
          raidStep(0.05);
          out.sprung = R.side.arch === true;
          out.held = heldFast(u) && Math.abs(u.held - R.t - ROAD_SIDE.arch.hold) < 0.1;
          out.down = drops().every(g => g.aggro && R.t >= g.spawnAt);
          out.told = R.msg === t('field.road.arch');
          // Only once.
          for (const g of drops()) raidHurtGob(g, g.max * 10, u, '');
          u.held = 0;
          raidStep(0.05);
          out.once = !heldFast(u);
          return out;
        }, begin.toString());
        ok(Object.values(a).every(Boolean), JSON.stringify(a));
      }),
  'told to go by the side path, the party walks it bend by bend to the way out': () =>
    withGame(trial, async game => {
      await game.found(2);
      const walk = wood =>
        game.evaluate(
          ([begin, wood]) => {
            raidForget();
            RUN.busy = false;
            delete S.road;
            const { m } = eval(begin)(wood);
            R.gobs.forEach(g => (g.spawnAt = 1e9)); // (an empty land: only the way is asked about)
            if (m.zone.arch) R.side.arch = true;
            const passed = m.sideRoad.map(() => false);
            roadWalk(false, false, true);
            for (let j = 0; j < 4000 && !roadNear(m.exit); j++) {
              raidStep(0.05);
              m.sideRoad.forEach((p, i) => rdist(R.lead, p) < 70 && (passed[i] = true));
              // Half way, they stop and are told again: they go on from where they are.
              if (j === 400) {
                R.dest = null;
                roadWalk(false, false, true);
              }
            }
            return { passed, there: roadNear(m.exit), secs: Math.round(R.t) };
          },
          [begin.toString(), wood],
        );
      for (const wood of [false, true]) {
        const a = await walk(wood);
        ok(a.there, (wood ? 'the Briar Walk' : 'the bank path') + ': they reach the way out');
        ok(a.passed.every(Boolean), 'by every bend of it: ' + JSON.stringify(a));
      }
    }),
};
