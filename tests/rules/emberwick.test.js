// Emberwick Heath, the second area on trial (ROAD_TRIALS in js/roadtable.js, docs/proposals/EMBERWICK_HEATH.md): a
// burnt heath whose road splits three ways. Here: that it is the land of its table, that it joins nothing, that its
// three named goblins are of ordinary strength, its rag line and its horn, and a powder goblin on a road for the
// first time: it lights its keg, marks its circle and bursts as it does in the goblin town.
const { withGame, ok, eq } = require('./lib');
const at = road => ({
  seed: 'emberwick',
  query: '?road=' + road,
  init: `() => {
    if (!window.location) window.location = { search: '?road=${road}' };
  }`,
});
const trial = at('emberwick');
// Run inside the game: sets out, and gives what the cases use.
const begin = () => {
  raidForget();
  RUN.busy = false;
  delete S.road;
  const set = roadSetOut();
  const of = i => R.gobs.filter(g => g.camp === i);
  const put = (x, y) => R.units.forEach((u, i) => Object.assign(u, { x: x + i * 6, y }));
  const run = (secs, until = () => false) => {
    for (let t = 0; t < secs && !until(); t += 0.05) raidStep(0.05);
  };
  return { set, of, put, run, m: R.map };
};

module.exports = {
  'Emberwick Heath is the land of its table: three ways, six bands, six finds': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { set, m } = eval(begin)();
        const key = p => String.fromCharCode(65 + (p.x - 50) / 100) + (p.y + 50) / 100,
          ways = [m.road, m.eastRoad, m.sideRoad],
          long = l => Math.round(l.slice(1).reduce((n, p, j) => n + rdist(l[j], p), 0));
        return {
          set,
          name: R.msg,
          ways: ways.map(l => l.map(key).join(' ')),
          long: ways.map(long),
          walk: ways.every(l =>
            l.every((p, j) => dWalk(p.x, p.y, true) && (!j || dClear(l[j - 1], p))),
          ),
          points: [m.start, m.circle, m.exit].map(key).join(' '),
          stand: R.gobs.every(g => dWalk(g.x, g.y, true)),
          bands: m.camps.map(k => k.name + ' ' + k.n + (k.side ? ' side' : '')),
          who: R.gobs.reduce((o, g) => ((o[g.k] = (o[g.k] || 0) + 1), o), {}),
          named: R.gobs.filter(g => g.named).map(g => gobName(g) + ':' + g.k + (g.role || '')),
          finds: m.chests.map(c => c.find + ' ' + c.guard),
          reach: m.chests.every(c => dWalk(c.x, c.y, true)),
          bare: m.chests
            .flatMap(c => ['near.road.' + c.find, 'field.road.' + c.find])
            .concat(['field.road.' + m.words.west, 'field.road.' + m.words.east])
            .concat(['field.road.side.' + m.zone.name, 'field.road.sideHint.' + m.zone.name])
            .concat(['field.road.' + m.words.horn])
            .filter(k => !TEXT[k]),
          day: m.daylight,
          level: [R.mode, R.LS],
        };
      }, begin.toString());
      ok(a.set, 'they set out');
      eq(a.name, 'Emberwick Heath');
      eq(a.ways[0], 'J30 J28 I24 L21 L15 J11 K7 K4 J1', 'the Fuse Road');
      eq(a.ways[1], 'I24 F23 D20 D16 F13 E10 H8 K7', 'the Rutted Hollow');
      eq(a.ways[2], 'I24 N23 Q20 Q15 O13 O10 K7', 'the Ragged Ridge');
      eq(a.long.join(), '3112,2430,2517', 'how long each is');
      ok(a.walk, 'every stretch of each can be walked');
      eq(a.points, 'J30 I30 J1', 'the way in, the circle, the way out');
      ok(a.stand, 'every goblin stands on open ground');
      eq(
        a.bands.join(),
        'Scouts 2,Behind the rag line 4,Cart looters 3,The last cairn 5,Lookout 3 side,The barred cut 3 side',
        'the bands',
      );
      eq(
        JSON.stringify(a.who),
        JSON.stringify({
          powder_goblin: 3,
          goblin: 10,
          goblin_archer: 4,
          hobgoblin: 2,
          goblin_shaman: 1,
        }),
        '20 goblins',
      );
      eq(
        a.named.join(),
        'Old Sootwick:powder_goblin,The Hauler:hobgoblin,Ironhat:hobgoblin',
        'the three with names',
      );
      eq(
        a.finds.join(),
        'purse -1,stolenPouch 1,harvestCart 2,supply 3,watchSupply 4,denGoods 5',
        'the finds',
      );
      ok(a.reach, 'each can be walked to');
      eq(a.bare, [], 'every find and way has its words');
      ok(a.day, 'by day');
      eq(a.level.join(), 'road,1', 'level 1');
    }),
  'its goblins are as strong as the Fields’, and the three with names as any of their kind': () =>
    withGame(trial, async game => {
      await game.found(2);
      const here = await game.evaluate(begin => {
        eval(begin)();
        const one = g => [g.k, g.max, g.atk].join(),
          plain = [...new Set(R.gobs.filter(g => !g.named).map(one))].sort();
        return {
          plain,
          // (The two hobgoblins have no plain one beside them: held to a goblin's numbers times their kind's.)
          named: R.gobs
            .filter(g => g.named)
            .map(g => {
              const gob = R.gobs.find(o => o.k === 'goblin'),
                K = kindOf(g),
                near = (x, y) => Math.abs(x / y - 1) < 0.02;
              return (
                gobSize(g) > 1 &&
                (plain.includes(one(g)) ||
                  (near(g.max / gob.max, K.hp) && near(g.atk / gob.atk, K.atk)))
              );
            }),
          foes:
            JSON.stringify(ROAD_TRIALS.emberwick.foes) === JSON.stringify(ROADS.goblins.foes[0]),
        };
      }, begin.toString());
      ok(here.foes, 'the table gives it the Fields’ strength');
      eq(
        here.named.join(),
        'true,true,true',
        'named: as strong as their kind, and larger to the eye',
      );
      await withGame(at('goblins'), async other => {
        await other.found(2);
        const fields = await other.evaluate(() => {
          roadSetOut();
          return [...new Set(R.gobs.filter(g => !g.named).map(g => [g.k, g.max, g.atk].join()))];
        });
        let n = 0;
        for (const one of fields)
          if (here.plain.some(o => o.split(',')[0] === one.split(',')[0]))
            ok(here.plain.includes(one), 'as in the Fields: ' + one + ' ' + ++n);
        ok(n >= 3, 'kinds that both have: ' + n);
      });
    }),
  'it joins nothing: no circle is kept, its way out leads home, and its finds are counted apart':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const a = await game.evaluate(begin => {
          const { m, run } = eval(begin)();
          const out = { trial: R.road.trial };
          R.gobs = [];
          m.camps.forEach(k => (k.freed = true));
          R.units.forEach(u => (u.calm = RAID.calm));
          const money = () => townMoney() + (S.portal?.held || 0),
            had = money(),
            purse = m.chests.find(c => c.find === 'purse');
          delveTap(purse.x, purse.y);
          for (let j = 0; j < 400 && !purse.open; j++) raidStep(0.05);
          out.got = money() - had > 0;
          out.kept = S.road.found.join();
          Object.assign(R.lead, m.circle);
          run(0.2);
          out.circle = [S.road.circles.length, S.road.reached === undefined];
          Object.assign(R.lead, m.exit);
          out.on = roadTravel(false);
          out.still = !!R?.road;
          out.home = roadTravel(true);
          out.after = [!R || R.over, !S.road.run, S.road.circles.length];
          return out;
        }, begin.toString());
        eq(a.trial, 'emberwick');
        ok(a.got, 'the purse pays');
        eq(a.kept, 'emberwick:purse', 'kept under the area’s name');
        eq(JSON.stringify(a.circle), '[0,true]', 'in the circle nothing is opened');
        ok(!a.on && a.still, 'nobody goes on from its way out');
        ok(a.home, 'they go home from it');
        eq(JSON.stringify(a.after), '[true,true,0]', 'home, and the road as unknown as before');
      }),
  'a powder goblin on the road lights its keg, runs, marks its circle and bursts': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { of, put, run } = eval(begin)();
        const g = of(0).find(o => o.k === 'powder_goblin'),
          friend = of(0).find(o => o !== g),
          F = RAID.fuse;
        R.units.forEach(u => Object.assign(u, { atk: 0.01, max: 1e6, hp: 1e6 }));
        friend.spd = 0;
        friend.atk = 0;
        put(g.x - 100, g.y + 100);
        const from = { x: g.x, y: g.y },
          before = R.units.map(u => u.hp);
        run(3, () => g.fuse);
        const lit = !!g.fuse,
          litAt = R.t,
          told = R.msg;
        run(F.run + 0.5, () => g.windup);
        const ran = rdist(g, from),
          mark = g.windup && [g.windup.radius, +(g.windup.end - g.windup.from).toFixed(2)],
          ranFor = +(R.t - litAt).toFixed(2),
          inIt = R.units.filter(u => rdist(u, g.windup || g) < F.r).length;
        // (Its friend is set down in the circle: what the keg does to its own is asked too.)
        if (g.windup) Object.assign(friend, { x: g.windup.x + 12, y: g.windup.y });
        const was = friend.hp;
        run(RAID.circle.time + 0.3, () => g.hp <= 0);
        return {
          lit,
          told,
          ran: Math.round(ran),
          ranFor,
          mark,
          inIt,
          gone: g.hp <= 0,
          hurt: R.units.map((u, i) => Math.round(before[i] - u.hp)),
          blow: Math.round(monsterBlow(g, F.blow)),
          friend: +(was - friend.hp).toFixed(2),
          own: +((g.max / (kindOf(g).hp || 1)) * F.own).toFixed(2),
          left: R.gobs.includes(g),
          numbers: [F.from, F.run, F.r, F.blow, RAID.circle.time],
        };
      }, begin.toString());
      ok(a.lit, 'with a champion near, it lights its keg: ' + JSON.stringify(a));
      ok(a.ran > 20, 'it runs at them: ' + a.ran + ' steps');
      ok(a.ranFor <= a.numbers[1] + 0.1, 'for no longer than in the goblin town: ' + a.ranFor);
      eq(JSON.stringify(a.mark), JSON.stringify([a.numbers[2], a.numbers[4]]), 'its circle');
      ok(a.inIt > 0, 'somebody stands in it');
      ok(a.gone, 'it bursts, and is gone with its keg');
      ok(
        a.hurt.some(h => h > 0) && a.hurt.every(h => h === 0 || h <= a.blow),
        'who stood in it is hurt, by no more than its blow (' + a.blow + '): ' + a.hurt,
      );
      ok(
        a.friend >= a.own && a.friend < a.own + 15,
        'and its friend: ' + a.friend + ' of ' + a.own,
      );
    }),
  'Old Sootwick, a powder goblin with a name, lights and bursts as the others do': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { of, put, run } = eval(begin)();
        const g = of(1).find(o => o.named === 'sootwick');
        R.units.forEach(u => Object.assign(u, { atk: 0.01, max: 1e6, hp: 1e6 }));
        of(1).forEach(o => o !== g && (o.spawnAt = 1e9));
        put(g.x - 80, g.y - 120);
        run(5, () => g.fuse);
        const lit = !!g.fuse;
        run(RAID.fuse.run + 0.5, () => g.windup);
        const mark = !!g.windup;
        run(RAID.circle.time + 0.3, () => g.hp <= 0);
        return { name: gobName(g), lit, mark, gone: g.hp <= 0 };
      }, begin.toString());
      eq(
        JSON.stringify(a),
        JSON.stringify({ name: 'Old Sootwick', lit: true, mark: true, gone: true }),
      );
    }),
  'who crosses the rag line finds Old Sootwick’s band ready; who comes round finds them off their guard':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const once = way =>
          game.evaluate(
            ([begin, way]) => {
              const { of, put, run } = eval(begin)();
              const band = of(1),
                before = band.every(g => g.unready);
              R.units.forEach(u => Object.assign(u, { atk: 0.01, max: 1e6, hp: 1e6 }));
              R.gobs.forEach(g => g.camp !== 1 && (g.spawnAt = 1e9));
              // The middle: over the rags at L19. Round: by the bends of a side way to K7, then down from the north.
              const line =
                way === 'middle'
                  ? [{ x: 1150, y: 1850 }]
                  : (way === 'west' ? R.map.eastRoad : R.map.sideRoad).concat(R.map.road[5]);
              for (const p of line) {
                put(p.x, p.y);
                raidStep(0.05);
              }
              const crossed = !!R.side.line,
                told = R.msg === t('field.road.line');
              put(band[0].x, band[0].y + (way === 'middle' ? 110 : -110));
              run(1, () => band[0].aggro);
              return {
                before,
                crossed,
                told,
                woke: band.every(g => g.aggro),
                dazed: band.every(g => g.daze > ROAD_SIDE.unready - 1.1),
                not: band.every(g => !(g.daze > 0)),
              };
            },
            [begin.toString(), way],
          );
        const middle = await once('middle'),
          west = await once('west'),
          east = await once('east');
        ok(middle.before, 'they begin off their guard');
        ok(middle.crossed && middle.told, 'over the rags: told of it');
        ok(middle.woke && middle.not, 'and the band is ready: ' + JSON.stringify(middle));
        for (const [name, a] of [
          ['the Rutted Hollow', west],
          ['the Ragged Ridge', east],
        ]) {
          ok(!a.crossed && !a.told, name + ': the rags are not crossed');
          ok(a.woke && a.dazed, name + ': the band is dazed: ' + JSON.stringify(a));
        }
      }),
  'the horn on the ridge puts Ironhat’s band on its guard, unless the lookout falls or it is broken first':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const once = how =>
          game.evaluate(
            ([begin, how]) => {
              const { of, put, run } = eval(begin)();
              const g = of(4).find(o => o.role === 'lookout'),
                cut = of(5);
              R.units.forEach(u => (u.atk = 0.01));
              of(4).forEach(o => o !== g && (o.spawnAt = 1e9));
              put(g.x - 20, g.y + RAID.aggroR * ROAD_SIDE.horn.sight - 20);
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
                said: R.msg === t('field.road.hornHeath'),
                ready: cut.every(o => o.ready),
                none: cut.every(o => !o.ready),
                asleep: cut.every(o => !o.aggro),
              };
            },
            [begin.toString(), how],
          );
        const blown = await once('blown'),
          broken = await once('broken'),
          felled = await once('felled');
        ok(blown.far && blown.lifts, 'he sees them and lifts his horn: ' + JSON.stringify(blown));
        ok(
          blown.ready && blown.asleep && blown.said,
          'blown: the cut is on its guard, and told of',
        );
        ok(broken.none && felled.none, 'broken or felled: it is not');
      }),
  'told to, the party walks the Fuse Road, the Rutted Hollow or the Ragged Ridge to the way out':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const walk = way =>
          game.evaluate(
            ([begin, way]) => {
              const { m } = eval(begin)();
              R.gobs.forEach(g => (g.spawnAt = 1e9)); // (an empty land: only the way is asked about)
              const line = way === 'side' ? m.sideRoad : way === 'east' ? m.eastRoad : m.road,
                passed = line.map(() => false),
                go = () => roadWalk(false, way === 'east', way === 'side');
              go();
              let j = 0;
              for (; j < 6000 && !roadNear(m.exit); j++) {
                raidStep(0.05);
                line.forEach((p, i) => rdist(R.lead, p) < 70 && (passed[i] = true));
                if (j % 700 === 699) {
                  R.dest = null;
                  go();
                }
              }
              return { passed, there: roadNear(m.exit), secs: Math.round(R.t) };
            },
            [begin.toString(), way],
          );
        for (const way of ['road', 'east', 'side']) {
          const a = await walk(way);
          ok(a.there, way + ': they reach the way out: ' + JSON.stringify(a));
          ok(a.passed.every(Boolean), way + ': by every bend of it: ' + JSON.stringify(a));
        }
      }),
  'a walk there is kept when the game is closed, and goes on where it was': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { m, run } = eval(begin)();
        R.gobs.forEach(g => (g.spawnAt = 1e9));
        Object.assign(R.lead, m.road[3]);
        run(0.2);
        save();
        const was = [R.road.seed, R.lead.x, R.lead.y, R.gobs.length].join();
        raidForget();
        RUN.busy = false;
        const back = roadSetOut();
        return {
          back,
          same: [R.road.seed, R.lead.x, R.lead.y, R.gobs.length].join() === was,
          trial: R.road.trial,
          name: R.msg,
        };
      }, begin.toString());
      ok(a.back && a.same, 'the same walk, where it was');
      eq(a.trial + ' ' + a.name, 'emberwick Emberwick Heath');
    }),
  'a party of the balance report fights its way through by each way and comes home': async () => {
    const { openGame } = require('./lib'),
      { person, party } = require('../../scripts/balanceplayer'),
      { trip } = require('../../scripts/road');
    const game = await openGame({ ...trial, seed: 'emberwick walk' });
    try {
      await game.evaluate(() => chooseMode('hardcore'));
      await game.found(2);
      await game.evaluate(person);
      const trips = [];
      for (const way of [
        [false, false],
        [true, false],
        [false, true],
      ]) {
        await game.evaluate(party, [1, 1, 'Assassin']);
        trips.push(await game.evaluate(trip, ['person', way[0], false, way[1]]));
      }
      for (const x of trips) ok(x.home && !x.late, 'home: ' + JSON.stringify(x));
    } finally {
      eq(await game.close(), [], 'no errors');
    }
  },
};
