const { withGame, eq, ok } = require('./lib');
const trial = async check => {
  let value;
  await withGame(
    {
      seed: 'roadloot',
      query: '?road=goblins',
      init: () => {
        if (!window.location) window.location = { search: '?road=goblins' };
      },
    },
    async game => {
      await game.found(2);
      await game.evaluate(() => roadSetOut());
      value = await game.evaluate(check);
    },
  );
  return value;
};
module.exports = {
  'independent road gear rolls and crystal chances across trips and days': async () => {
    const data = await trial(() => {
      const n = 40000;
      const rows = [];
      for (let j = 0; j < 5; j++) {
        const g = R.gobs.find(o => o.k === 'goblin_archer');
        let ordinary = 0,
          bows = 0,
          crystals = 0,
          double = 0;
        for (let i = 0; i < n; i++) {
          const d = rollMonsterLoot(g);
          crystals += d.crystals;
          for (const it of d.gear)
            if (it.b === 'goblin_bow') bows++;
            else ordinary++;
          if (d.gear.length === 2) double++;
        }
        rows.push([R.road.chance, crystals / n, ordinary / n, bows / n, double]);
        if (!roadTravel(true)) throw Error('home');
        if (j === 3) S.road.trips.day--;
        if (!roadSetOut()) throw Error('gate');
      }
      return rows;
    });
    data.forEach(([chance, paid, ordinary, bows, both], j) => {
      eq(chance, [1, 0.5, 0.25, 0.125, 1][j]);
      ok(
        Math.abs(paid - chance) < 0.014 &&
          Math.abs(ordinary - 0.06) < 0.005 &&
          Math.abs(bows - 0.015) < 0.003 &&
          both > 0,
        JSON.stringify(data),
      );
    });
  },
  'every find of the road has a name to tap and words for what is in it': async () => {
    const bare = await trial(() =>
      R.map.chests
        .filter(c => c.find)
        .flatMap(c => ['near.road.' + c.find, 'field.road.' + c.find])
        .filter(k => !TEXT[k]),
    );
    eq(bare, []);
  },
  'kills persist before reload and a dead monster cannot drop twice': async () => {
    const result = await trial(() => {
      const killed = () => [R.killed, R.haul, R.gear || [], R.road.chance, S.road.trips.n];
      raidHurtGob(R.gobs[0], 999999, R.lead, '');
      const before = JSON.stringify(killed());
      const state = JSON.parse(localStorage.getItem('skyhold'));
      if (!unpackTrip(state.road.run).gobs[0].dead) return false;
      S.road.run = state.road.run;
      RUN.busy = false;
      if (!roadResume() || !R.gobs[0].dead || R.haul !== 1) return false;
      raidHurtGob(R.gobs[0], 999999, R.lead, '');
      return JSON.stringify(killed()) === before;
    });
    ok(result);
  },
  'road haul goes to town once on safe arrival and is lost on a wipe': async () => {
    const result = await trial(() => {
      const money = () => townMoney() + portal().held;
      const start = money(),
        stock = S.stash?.length || 0;
      const load = () => {
        R.haul = 6;
        R.gear = [newItem(1)];
      };
      load();
      if (!roadTravel(true) || money() !== start + 6 || S.stash.length !== stock + 1 || S.road.run)
        return 'home';
      roadSetOut();
      load();
      Object.assign(R.lead, R.map.exit);
      if (
        !roadTravel() ||
        R.road.chance !== 0.5 ||
        R.haul !== 6 ||
        R.gear.length !== 1 ||
        money() !== start + 6
      )
        return 'between';
      Object.assign(R.lead, R.map.circle);
      roadStep();
      if (!roadTravel(true) || money() !== start + 12 || S.stash.length !== stock + 2)
        return 'woods';
      roadSetOut(1);
      load();
      for (const u of R.units) u.dead = true;
      roadStep();
      return money() === start + 12 && S.stash.length === stock + 2 && !S.road.run ? 'ok' : 'wipe';
    });
    eq(result, 'ok');
  },
  'the Woods exit opens the last circle and banks loot before level one': async () => {
    ok(
      await trial(() => {
        const start = townMoney() + portal().held,
          stock = S.stash?.length || 0;
        Object.assign(R.lead, R.map.exit);
        roadTravel();
        R.haul = 4;
        R.gear = [newItem(1)];
        Object.assign(R.lead, R.map.exit);
        roadStep();
        return (
          roadOpen(2) &&
          roadTravel() &&
          R.roadTown &&
          R.LS === 1 &&
          !R.haul &&
          !R.gear?.length &&
          S.stash.length === stock + 1 &&
          townMoney() + portal().held === start + 4
        );
      }),
    );
  },
  'who falls on the road is mourned, and one time in four some of their gear is found':
    async () => {
      const [grieving, found, times] = await trial(() => {
        const times = 60;
        let grieving = 0,
          found = 0;
        for (let j = 0; j < times; j++) {
          const [a, b] = S.champs,
            left = R.units.find(u => u.name === a.name),
            dead = R.units.find(u => u.name === b.name);
          S.rel = { [[a.name, b.name].sort().join('|')]: 40 };
          if (relV(a.name, b.name) < 30) throw Error('not friends');
          delete a.grief;
          const stock = S.stash?.length || 0;
          dead.hp = 0;
          dead.dead = true;
          R.lead = left;
          Object.assign(left, R.map.circle);
          if (!roadTravel(true)) throw Error('home');
          if (allC().includes(b)) throw Error('not buried');
          if (a.grief?.n === b.name) grieving++;
          if ((S.stash?.length || 0) > stock) found++;
          // (Another in their place, with the same clothes.)
          S.champs = [a, Object.assign(structuredClone(b), { name: 'Walker' + j })];
          if (!roadSetOut()) throw Error('gate');
        }
        return [grieving, found, times];
      });
      eq(grieving, times);
      ok(found > 5 && found < 27, 'gear found ' + found + ' times of ' + times);
    },
};
