const { withGame, eq } = require('./lib');
const woods = check =>
  withGame(
    {
      seed: 'road',
      query: '?road=goblins',
      init: () => {
        if (!window.location) window.location = { search: '?road=goblins' };
      },
    },
    async game => {
      await game.found(2);
      await game.evaluate(() => {
        roadSetOut();
        Object.assign(R.lead, R.map.exit);
        roadTravel();
      });
      eq(await game.evaluate(check), 'ok');
    },
  );
module.exports = {
  'Briarhook matches the table, with two clear trails and no gaps through the guard lines': () =>
    woods(() => {
      const m = R.map,
        tab = ROAD_LAYOUTS.briarhook;
      const key = p => String.fromCharCode(65 + (p.x - 50) / 100) + (p.y + 50) / 100;
      if (
        !m.fork ||
        m.width !== 200 ||
        [m.entrance, m.circle, m.exit].map(key).join() !== 'J30,J29,J1'
      )
        return 'travel';
      // (Nine pieces of thicket more than before the Briar Walk wound through the south-west; its own six
      // monsters are tests/rules/roadside.test.js's to judge.)
      const own = R.gobs.filter(g => !m.camps[g.camp].side);
      if (
        m.blocks.length !== 43 ||
        own.length !== 18 ||
        own.some(
          (g, i) =>
            key(g) !== tab.groups.flat()[i][1] ||
            g.k !== tab.groups.flat()[i][0] ||
            g.boss ||
            rdist(m.circle, g) < 600,
        )
      )
        return 'spawns';
      for (const [i, b] of m.blocks.entries()) {
        const [kind, start, end] = tab.blocks[i];
        if (
          b.kind !== kind ||
          key({ x: b.x - b.w / 2 + 50, y: b.y - b.h / 2 + 50 }) !== start ||
          key({ x: b.x + b.w / 2 - 50, y: b.y + b.h / 2 - 50 }) !== end
        )
          return start;
        for (let x = b.x - b.w / 2 + 12.5; x < b.x + b.w / 2; x += 25)
          for (let y = b.y - b.h / 2 + 12.5; y < b.y + b.h / 2; y += 25)
            if (dWalk(x, y, true)) return start + ' gap';
      }
      for (const [x, y] of [
        [700, 2000],
        [300, 1100],
        [1200, 1100],
        [700, 100],
      ])
        for (let a = x + 12.5; a < x + 500; a += 25)
          for (let b = y + 12.5; b < y + 500; b += 25) if (!dWalk(a, b, true)) return 'clearing';
      for (const y of [2250, 350])
        for (let x = 0; x < 2000; x++) {
          // (The Briar Walk goes by the first guard line three squares to the west, behind thicket.)
          const walk = y === 2250 && x >= 200 && x < 500;
          if (dWalk(x, y, true) !== ((x >= 700 && x < 1200) || walk)) return 'opening';
          if (
            dWalk(x, y, true) &&
            !walk &&
            !R.gobs.some(
              g => !g.denSleeper && rdist(g, { x, y }) < RAID.aggroR && dClear(g, { x, y }),
            )
          )
            return 'unguarded';
        }
      for (const [i, line] of [m.road, m.eastRoad].entries()) {
        if (line.map(key).join(' ') !== tab.roads[i]) return 'bends';
        for (let j = 1; j < line.length; j++) {
          const p = line[j - 1],
            q = line[j],
            dx = q.x - p.x,
            dy = q.y - p.y;
          if (!dClear(p, q)) return 'line';
          for (const b of m.blocks)
            for (const x of [b.x - b.w / 2, b.x + b.w / 2])
              for (const y of [b.y - b.h / 2, b.y + b.h / 2]) {
                const t = Math.min(
                  1,
                  Math.max(0, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy)),
                );
                const d = Math.hypot(
                  Math.max(0, Math.abs(p.x + dx * t - b.x) - b.w / 2),
                  Math.max(0, Math.abs(p.y + dy * t - b.y) - b.h / 2),
                );
                if (d < 100 - 1e-6) return key(p) + ' blocked by ' + b.kind;
              }
        }
      }
      return dPath(R.lead, m.exit.x, m.exit.y)?.length ? 'ok' : 'exit';
    }),
  'G16 reveals the scout before combat and the lookout alone alerts the den': () =>
    woods(() => {
      const step = (x, y) => {
        for (const u of R.units) Object.assign(u, { x, y });
        R.fog.t = 0;
        raidStep(0.02);
      };
      step(950, 2850);
      if (!roadOpen(1) || raidAggro().length) return 'circle';
      step(650, 1550);
      if (!delveShown(R.gobs[4]) || raidAggro().length || R.snares?.length) return 'scout';
      step(1640, 1350);
      if (raidAggro().length || ![9, 10, 11].every(i => R.gobs[i].denSleeper)) return 'sleep';
      step(1450, 1450);
      return raidAggro().length === 4 &&
        raidAggro().every(g => g.camp === 2 && !g.denSleeper) &&
        !roadTravel(true)
        ? 'ok'
        : 'lookout';
    }),
  'Briarhook finds open only with their own guards gone': () =>
    woods(() => {
      const chests = R.map.chests;
      if (
        chests.map(c => [c.x, c.y, c.guard].join()).join(';') !==
        '1050,2650,-1;350,1150,1;1650,1550,2;750,150,3'
      )
        return 'finds';
      for (const c of chests) {
        Object.assign(R.lead, { x: c.x, y: c.y });
        raidStep(0.02);
        if (c.guard >= 0) {
          if (c.open) return 'unguarded';
          for (const g of R.gobs.filter(g => g.camp === c.guard))
            raidHurtGob(g, g.max * 10, R.lead, '');
          raidStep(0.02);
        }
        if (!c.open || !S.road.found.includes(c.find)) return c.find;
      }
      return 'ok';
    }),
};
