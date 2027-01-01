// Greywatch Rise, an area on trial (ROAD_TRIALS in js/roadtable.js, docs/proposals/GREYWATCH_RISE.md): a ridge of
// the goblin road's kind that joins nothing yet. Here: that it is the land of its table, that it leaves the road
// and the map as they were, and that its two named goblins do what Sackfingers and the lookout do.
const { withGame, ok, eq } = require('./lib');
const at = road => ({
  seed: 'greywatch',
  query: '?road=' + road,
  init: `() => {
    if (!window.location) window.location = { search: '?road=${road}' };
  }`,
});
const trial = at('greywatch');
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
  'Greywatch Rise is the land of its table: three ways, ten bands, five finds': () =>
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
          sleeps: R.gobs.filter(g => g.denSleeper).length,
          finds: m.chests.map(c => c.find + ' ' + c.guard),
          reach: m.chests.every(c => dWalk(c.x, c.y, true)),
          bare: m.chests
            .flatMap(c => ['near.road.' + c.find, 'field.road.' + c.find])
            .concat(['field.road.' + m.words.east, 'field.road.side.' + m.zone.name])
            .concat(['field.road.sideHint.' + m.zone.name, 'field.road.' + m.words.horn])
            .filter(k => !TEXT[k]),
          day: m.daylight,
          level: [R.mode, R.LS],
        };
      }, begin.toString());
      ok(a.set, 'they set out');
      eq(a.name, 'Greywatch Rise');
      eq(a.ways[0], 'K30 K27 I25 I22 F20 E17 E14 G11 I9 K8 L6 L4 J2 J1', 'the road by the tower');
      eq(a.ways[1], 'I22 M22 P20 P16 M14 L11 K8', 'the cart ruts');
      eq(a.ways[2], 'P16 R15 R12 R9', 'the dig end');
      eq(a.long.join(), '3533,2154,824', 'how long each is');
      ok(a.walk, 'every stretch of each can be walked');
      eq(a.points, 'K30 K29 J1', 'the way in, the circle, the way out');
      ok(a.stand, 'every goblin stands on open ground');
      eq(
        a.bands.join(),
        'Scouts 4,The watch at the tower 4,Scouts 4,Cart looters 4,The band on the ridge 5,' +
          'Scouts 3,Scouts 3,Scouts 3,The dig end 3 side,Asleep in the cut 1 side',
        'the bands',
      );
      eq(
        JSON.stringify(a.who),
        JSON.stringify({ goblin: 16, goblin_archer: 8, kobold: 7, hobgoblin: 1, goblin_shaman: 2 }),
        '34 goblins',
      );
      eq(a.named.join(), 'Longeye:goblin_archerlookout,Deepnose:kobold', 'the two with names');
      eq(a.sleeps, 1, 'one asleep');
      eq(
        a.finds.join(),
        'purse -1,watchSupply 1,harvestCart 3,supply 4,stolenPouch 8',
        'the finds',
      );
      ok(a.reach, 'each can be walked to');
      eq(a.bare, [], 'every find and way has its words');
      ok(a.day, 'by day');
      eq(a.level.join(), 'road,1', 'level 1');
    }),
  'its goblins are as strong as the Fields’, and Longeye and Deepnose as a hobgoblin': () =>
    withGame(trial, async game => {
      await game.found(2);
      const here = await game.evaluate(begin => {
        const { of } = eval(begin)();
        const one = g => [g.k, g.max, g.atk].join(),
          longeye = of(1).find(g => g.named),
          deepnose = of(8).find(g => g.named),
          archer = of(0).find(g => g.k === 'goblin_archer'),
          kobold = of(8).find(g => g.k === 'kobold' && !g.named);
        return {
          plain: [...new Set(R.gobs.filter(g => !g.named).map(one))].sort(),
          longeye: [longeye.max / archer.max, longeye.atk / archer.atk, gobSize(longeye)],
          deepnose: [deepnose.max / kobold.max, deepnose.atk / kobold.atk, gobSize(deepnose)],
          hob: [R.gobs.find(g => g.k === 'hobgoblin').max, R.gobs.find(g => g.k === 'goblin').max],
          foes:
            JSON.stringify(ROAD_TRIALS.greywatch.foes) === JSON.stringify(ROADS.goblins.foes[0]),
        };
      }, begin.toString());
      ok(here.foes, 'the table gives it the Fields’ strength');
      await withGame(at('goblins'), async other => {
        await other.found(2);
        const fields = await other.evaluate(() => {
          roadSetOut();
          return [...new Set(R.gobs.filter(g => !g.named).map(g => [g.k, g.max, g.atk].join()))];
        });
        for (const one of fields)
          if (here.plain.some(o => o.split(',')[0] === one.split(',')[0]))
            ok(here.plain.includes(one), 'as in the Fields: ' + one);
      });
      const near = (x, y) => Math.abs(x - y) < 1e-9;
      // (A hobgoblin has 1.4 times a goblin's health; an archer 0.65 of it, a kobold 0.6.)
      ok(near(here.longeye[0], 1.4 / 0.65) && near(here.longeye[1], 1), 'Longeye: ' + here.longeye);
      ok(
        near(here.deepnose[0], 1.4 / 0.6) && near(here.deepnose[1], 1 / 0.7),
        'Deepnose: ' + here.deepnose,
      );
      ok(here.longeye[2] > 1 && here.deepnose[2] > 1, 'both larger than their kind');
    }),
  'it joins nothing: no circle is kept, nobody goes on from it, and its way out leads home': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { m, run } = eval(begin)();
        const out = { gate: roadGate(trail.gate), trial: R.road.trial };
        R.gobs = [];
        R.units.forEach(u => (u.calm = RAID.calm));
        // In its circle, nothing is linked to the gate.
        Object.assign(R.lead, m.circle);
        run(0.2);
        out.circle = [S.road.circles.length, S.road.reached === undefined, R.msg];
        out.shown = roadOpen(0) || roadOpen(1) || roadOpen(2);
        // At its way out nobody goes on; they go home, with what they carry.
        Object.assign(R.lead, m.exit);
        R.haul = 8;
        const had = townMoney() + (S.portal?.held || 0);
        out.on = roadTravel(false);
        out.still = !!R?.road;
        out.home = roadTravel(true);
        out.after = [
          !R || R.over,
          townMoney() + (S.portal?.held || 0) - had,
          !S.road.run,
          RUN.busy,
        ];
        out.kept = [S.road.circles.length, S.road.reached === undefined];
        return out;
      }, begin.toString());
      ok(a.gate, 'the South Gate leads out');
      eq(a.trial, 'greywatch');
      eq(JSON.stringify(a.circle), JSON.stringify([0, true, 'Greywatch Rise']), 'in the circle');
      ok(!a.shown, 'no stop of the road is opened by it');
      ok(!a.on && a.still, 'nobody goes on from its way out');
      ok(a.home, 'they go home from it');
      eq(JSON.stringify(a.after), JSON.stringify([true, 8, true, false]), 'home with the haul');
      eq(JSON.stringify(a.kept), '[0,true]', 'and the road is as unknown as before');
    }),
  'what is found there is counted apart from the road’s finds': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { m } = eval(begin)();
        R.gobs = [];
        m.camps.forEach(k => (k.freed = true));
        const money = () => townMoney() + (S.portal?.held || 0),
          had = money(),
          purse = m.chests.find(c => c.find === 'purse');
        delveTap(purse.x, purse.y);
        for (let j = 0; j < 400 && !purse.open; j++) raidStep(0.05);
        const got = money() - had;
        // A second walk there: it lies open. The Fields' purse is still to be found.
        raidForget();
        RUN.busy = false;
        delete S.road.run;
        roadSetOut();
        return {
          got,
          kept: S.road.found,
          open: R.map.chests.find(c => c.find === 'purse').open,
          others: R.map.chests.filter(c => c.open).length,
        };
      }, begin.toString());
      ok(a.got > 0, 'the purse pays once');
      eq(a.kept.join(), 'greywatch:purse', 'kept under the area’s name');
      ok(a.open && a.others === 1, 'and lies open the next time, alone');
    }),
  'the goblin road is as it was: the gate leads to the Fields, and no trial is reached from it':
    () =>
      withGame(at('goblins'), async game => {
        await game.found(2);
        const a = await game.evaluate(() => {
          const out = [roadTrial(), roadTry('nowhere'), !!R];
          roadSetOut();
          out.push(R.road.layout, R.road.trial === undefined, R.msg, ROADS.goblins.areas.join());
          out.push(ROADS.goblins.points.join());
          return out;
        });
        eq(
          JSON.stringify(a),
          JSON.stringify([
            '',
            false,
            false,
            'furrow2',
            true,
            'Old Furrow Fields',
            'furrow2,briarhook',
            'fields,woods,town',
          ]),
        );
      }),
  'without the road in the address there is no way to it': () =>
    withGame({ seed: 'greywatch' }, async game => {
      await game.found(2);
      eq(
        await game.evaluate(() => [roadEnabled(), roadGate(trail.gate), roadSetOut()].join()),
        'false,false,false',
      );
    }),
  'Longeye’s horn puts the band on the ridge on its guard, unless he falls or it is broken first':
    () =>
      withGame(trial, async game => {
        await game.found(2);
        const once = how =>
          game.evaluate(
            ([begin, how]) => {
              const { of, put, run } = eval(begin)();
              const g = of(1).find(o => o.named === 'longeye'),
                ridge = of(4);
              R.units.forEach(u => (u.atk = 0.01));
              // (His own band looks away: only he is asked about.)
              of(1).forEach(o => o !== g && (o.spawnAt = 1e9));
              put(g.x - RAID.aggroR * ROAD_SIDE.horn.sight + 20, g.y + 10);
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
                said: R.msg === t('field.road.hornRise'),
                ready: ridge.every(o => o.ready),
                none: ridge.every(o => !o.ready),
                asleep: ridge.every(o => !o.aggro),
              };
            },
            [begin.toString(), how],
          );
        const blown = await once('blown'),
          broken = await once('broken'),
          felled = await once('felled');
        ok(blown.far && blown.lifts, 'he sees them from afar and lifts his horn');
        ok(
          blown.ready && blown.asleep && blown.said,
          'blown: the ridge is on its guard, and told of',
        );
        ok(broken.none && felled.none, 'broken or felled: it is not');
      }),
  'Deepnose, hurt, runs to the goblin asleep in the cut, who is up when he gets there': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(begin => {
        const { of, put, run } = eval(begin)();
        const g = of(8).find(o => o.named === 'deepnose'),
          sleeper = of(9)[0];
        R.units.forEach(u => (u.atk = 0.01));
        put(g.x - 60, g.y + 40);
        run(1, () => g.aggro);
        const woke = g.aggro && !sleeper.aggro;
        g.hp = g.max * 0.39;
        raidStep(0.05);
        const runs = g.flee === true,
          from = rdist(g, sleeper);
        run(60, () => !g.flee);
        return { woke, runs, nearer: rdist(g, sleeper) < from, there: !g.flee && sleeper.aggro };
      }, begin.toString());
      ok(a.woke, 'the sleeper sleeps on while they fight');
      ok(a.runs && a.nearer, 'hurt, he runs');
      ok(a.there, 'and the sleeper is up when he gets there');
    }),
  'told to, the party walks the road, the cart ruts or the dig end, bend by bend, to the way out':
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
                // Now and then they stop and are told again: they go on from where they are.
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
          side: !!R.map.sideRoad,
        };
      }, begin.toString());
      ok(a.back && a.same, 'the same walk, where it was');
      eq(a.trial + ' ' + a.name, 'greywatch Greywatch Rise');
      ok(a.side, 'on its own land');
    }),
  'a party of the balance report fights its way through and comes home': async () => {
    const { openGame } = require('./lib'),
      { person, party } = require('../../scripts/balanceplayer'),
      { trip } = require('../../scripts/road');
    const game = await openGame({ ...trial, seed: 'greywatch walk' });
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
      ok(trips[2].killed[0] > trips[0].killed[0], 'more goblins by the dig end');
    } finally {
      eq(await game.close(), [], 'no errors');
    }
  },
};
