// What the road pays, in today's game and in Godot, deed by deed, and against the rules' own numbers:
//   GODOT=/path/to/godot node tools/godot-check/road/loot.js
// Four trips in a day and one on the next: a crystal for each monster on the first, half as many on each later one; gear at
// three quarters of the goblin town's chance; paid once, at home or in the goblin town; lost with the party.
const { PARTS, project, godot, put, get, parted, cutMath, game, run } = require('./lib');

/** Inside today's game: one town's day and a half. loot.gd does the same. */
const deeds = seed => {
  const out = [],
    money = () => townMoney() + portal().held,
    note = (what, more = {}) =>
      out.push({
        what,
        money: money(),
        stash: (S.stash || []).filter(Boolean).map(it => it.n),
        found: (S.road?.found || []).slice(),
        trips: S.road?.trips ? { ...S.road.trips } : null,
        circles: (S.road?.circles || []).slice(),
        run: !!S.road?.run,
        haul: R?.haul || 0,
        gear: (R?.gear || []).map(it => it.n),
        chance: R?.road?.chance ?? null,
        ...more,
      }),
    at = p => Object.assign(R.lead, { x: p.x, y: p.y }),
    // Every monster of the area falls, and the finds are opened.
    clear = () => {
      for (const g of R.gobs) if (!g.dead) raidHurtGob(g, 999999, R.lead, '');
      note('cleared', { killed: R.killed });
      for (const c of R.map.chests) {
        at(c);
        raidStep(0.02);
      }
      for (const u of R.units) u.calm = 99; // (they have waited)
      note('finds');
    };
  setS(fresh());
  setWorld(1.7e12);
  S.wt = 1.7e12;
  S.started = 1;
  for (let i = 0; i < 1 + (seed % 3); i++) {
    const c = {
      name: newName(),
      role: ['tank', 'healer', 'damage'][i],
      star: 3,
      tier: tierRoll(),
      v: vr(),
    };
    addCls(c);
    ensureInv(c);
    S.champs.push(c);
  }
  S.manaCrystals = 100;
  lodgeFix();
  defFix();
  calcB();
  const before = JSON.parse(JSON.stringify(S));
  withDice(seed + 1000, () => {
    note('before');
    for (let trip = 0; trip < 5; trip++) {
      if (trip === 4) S.wt += 86400000;
      roadSetOut();
      note('out');
      clear();
      if ((trip + seed) % 2) {
        at(R.map.exit);
        roadTravel();
        note('in the Wood');
        clear();
        at(R.map.exit);
        if (trip === 3) {
          // On into the goblin town: paid as they enter; what falls there is the town's own.
          roadTravel();
          note('in the goblin town', { town: !!R.roadTown });
          raidForget();
          RUN.busy = false;
          delete S.road.run;
          backToWork();
          continue;
        }
      } else at(R.map.circle);
      const went = roadTravel(true);
      note('home', { went, again: roadTravel(true) });
    }
    // Every line of every monster's table, many times: which gear, and how many crystals.
    roadSetOut();
    for (const chance of [1, 0.5, 0.25, 0.125]) {
      R.road.chance = chance;
      for (const k of ['goblin_archer', 'goblin_mage', 'goblin_captain', 'goblin']) {
        const g = R.gobs[0],
          n = 1500,
          got = {};
        let crystals = 0;
        g.k = k;
        for (let j = 0; j < n; j++) {
          const d = rollMonsterLoot(g);
          crystals += d.crystals;
          for (const it of d.gear) got[it.b || it.k] = (got[it.b || it.k] || 0) + 1;
        }
        out.push({ what: 'dice', k, chance, n, crystals, got });
      }
    }
    // The party falls: what it carried is lost, what the finds paid is not.
    R.haul = 6;
    R.gear = [Object.assign(newItem(1), { n: 'Carried' })];
    note('laden', { worn: S.champs.flatMap(worn).map(it => it.n) });
    for (const u of R.units) u.dead = true;
    raidStep(0.02);
    note('lost', { over: R.over, result: R.result, left: S.champs.length });
    raidForget();
    RUN.busy = false;
    out.push({ what: 'the dice after', at: rand() });
  });
  return JSON.parse(JSON.stringify({ seed, before, out }));
};
const ask = `({ seeds }) => {
  (${cutMath})();
  Date.now = () => 1.7e12;
  return seeds.map(${deeds});
}`;
run(async () => {
  project();
  const N = 24,
    say = (why, bad) => (
      console.log(`${bad ? 'BAD ' : 'good'} ${why}`),
      bad && (process.exitCode = 1)
    ),
    all = (
      await Promise.all(
        Array.from({ length: PARTS }, async (_, k) => {
          const seeds = Array.from({ length: N }, (_, i) => i + 1).filter(i => i % PARTS === k),
            one = await game(),
            js = await one.evaluate({ toString: () => ask }, { seeds }),
            errors = await one.close();
          if (errors.length) throw new Error(errors[0]);
          put(
            `loot-${k}.json`,
            js.map(({ seed, before }) => ({ seed, before })),
          );
          await godot('loot', k);
          return js.map((a, i) => ({ a, gd: get(`loot-gd-${k}.json`)[i] }));
        }),
      )
    ).flat(),
    apart = all.map(({ a, gd }) => [a.seed, parted(a.out, gd, 0)]).filter(x => x[1]);
  say(
    `${N - apart.length} of ${N} towns are paid the same in both, deed by deed`,
    apart.length > 0,
  );
  for (const [seed, why] of apart.slice(0, 5)) console.log(`  town ${seed}: ${why}`.slice(0, 300));
  // The rules' own numbers, asked of Godot's side alone.
  const gd = all.map(x => x.gd),
    of = what => gd.flatMap(o => o.filter(x => x.what === what)),
    wrong = (list, f) => list.filter(x => !f(x)).length;
  const outs = gd.map(o =>
    o
      .filter(x => x.what === 'out')
      .map(x => x.chance)
      .join(),
  );
  say(
    'the chance of a crystal, trip by trip: 1, 1/2, 1/4, 1/8, and 1 on the next day',
    wrong(outs, s => s === '1,0.5,0.25,0.125,1'),
  );
  say(
    'on the first trip a crystal for each monster',
    wrong(gd, o => {
      const x = o.find(q => q.what === 'cleared');
      return x.haul === x.killed && x.killed === 19; // (with the side paths' bands)
    }),
  );
  say(
    'coming home pays the haul, once',
    wrong(gd, o =>
      o.every(
        (x, i) =>
          x.what !== 'home' ||
          (x.went &&
            !x.again &&
            !x.run &&
            x.money === o[i - 1].money + o[i - 1].haul &&
            x.stash.length === o[i - 1].stash.length + o[i - 1].gear.length),
      ),
    ),
  );
  say(
    'so does entering the goblin town',
    wrong(gd, o =>
      o.every(
        (x, i) =>
          x.what !== 'in the goblin town' ||
          (x.town && !x.haul && !x.gear.length && x.money === o[i - 1].money + o[i - 1].haul),
      ),
    ),
  );
  say(
    'nothing is paid on the way from the Fields into the Wood',
    wrong(gd, o =>
      o.every(
        (x, i) =>
          x.what !== 'in the Wood' ||
          (x.money === o[i - 1].money &&
            x.haul === o[i - 1].haul &&
            x.gear.length === o[i - 1].gear.length),
      ),
    ),
  );
  say(
    'a lost party brings nothing home',
    wrong(gd, o => {
      const i = o.findIndex(x => x.what === 'lost');
      return (
        o[i].over &&
        o[i].left === 0 &&
        !o[i].run &&
        o[i].money === o[i - 1].money &&
        // (Some of what they wore may be found, as after a dungeon; nothing of what they carried.)
        !o[i].stash.includes('Carried') &&
        o[i].stash.slice(o[i - 1].stash.length).every(n => o[i - 1].worn.includes(n))
      );
    }),
  );
  say(
    'each find pays once in a town: ' + gd.map(o => o.at(-2).found.length).join(' '),
    wrong(gd, o => {
      const f = o.at(-2).found;
      return new Set(f).size === f.length && f.length === 8; // (the side paths brought one more)
    }),
  );
  for (const chance of [1, 0.5, 0.25, 0.125]) {
    const rows = of('dice').filter(x => x.chance === chance),
      n = rows.reduce((a, x) => a + x.n, 0),
      share = rows.reduce((a, x) => a + x.crystals, 0) / n;
    say(
      `${n} monsters at ${chance}: ${share.toFixed(3)} crystals each`,
      Math.abs(share - chance) > 0.01,
    );
  }
  const bows = of('dice').filter(x => x.k === 'goblin_archer'),
    n = bows.reduce((a, x) => a + x.n, 0),
    bow = bows.reduce((a, x) => a + (x.got.goblin_bow || 0), 0) / n,
    plain =
      bows.reduce(
        (a, x) =>
          a + Object.entries(x.got).reduce((b, [k, v]) => b + (k === 'goblin_bow' ? 0 : v), 0),
        0,
      ) / n;
  say(
    `${n} archers: ${plain.toFixed(4)} ordinary pieces each (3/4 of 0.08) and ${bow.toFixed(4)} bows (3/4 of 0.02)`,
    Math.abs(plain - 0.06) > 0.004 || Math.abs(bow - 0.015) > 0.002,
  );
});
