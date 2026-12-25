// Game rules, checked directly: healing, work, the lodge, grief, guards and breaks. Each case sets
// up a small seeded game and calls the game's own rules.
const { withGame, ok, eq } = require('./lib');

// A party of damage dealers only (no healer), fresh from the summoning circle.
const noHealers = () => {
  const mk = cls => {
    const c = { name: newName(), role: 'damage', star: 2, tier: 1, v: 1, cls };
    addCls(c);
    ensureInv(c);
    c.rs = 60;
    c.hap = 60;
    return c;
  };
  S.champs = [mk('Brawler'), mk('Assassin'), mk('Archer')];
  S.champs.forEach(c => (c.dskills = c.dskills.filter(id => DPS_SKILLS[id].type !== 'leech')));
  S.bench = [];
  S.unlocked = 1;
  S.started = true;
  RUN.busy = false;
};

module.exports = {
  // The owner's rule: no healing with time. Health comes back only from a healer's spells, a
  // potion, or a skill or gear of their own made for it (selfheal.test.js), which nobody here has.
  // Every battle starts at full health.
  'no healing during fights, and every battle starts at full health': () =>
    withGame({ seed: 'rules' }, async game => {
      const r = await game.evaluate(noHealers => {
        eval('(' + noHealers + ')')();
        window.skyAuto = true;
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        // Hurt, but above the share where a champion drinks a potion (and their bags are empty).
        R.units.forEach(u => (u.hp = Math.round(u.max * 0.6)));
        const healed = [];
        let last = R.units.map(u => u.hp);
        for (let i = 0; i < 400 && !R.over; i++) {
          // Only champions in combat count: out of combat (RAID.calm quiet seconds), health may
          // slowly come back (the next test).
          const inCombat = R.units.map(u => (u.calm || 0) + 0.05 < RAID.calm);
          raidStep(0.05);
          R.units.forEach((u, j) => {
            if (inCombat[j] && u.hp > last[j])
              healed.push(`${u.name} ${last[j]} → ${u.hp} at step ${i}`);
          });
          last = R.units.map(u => u.hp);
        }
        const hurt = R.units.filter(u => !u.dead && u.hp < u.max).length;
        raidFinish(false, true);
        raidForget();
        RUN.busy = false;
        // The next battle: everyone who came back starts at full health.
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const full = R.units.every(u => u.hp === u.max);
        raidForget();
        RUN.busy = false;
        return { healed: healed.slice(0, 3), hurt, full };
      }, noHealers.toString());
      eq(r.healed, [], 'nobody healed in a fight without a healer or a potion');
      ok(r.hurt > 0, 'the party was hurt when it left');
      ok(r.full, 'the next battle starts at full health');
    }),

  'a tank who has learned nothing, in ordinary gear, gets no health back in a fight': () =>
    withGame({ seed: 'rules' }, async game => {
      const r = await game.evaluate(noHealers => {
        eval('(' + noHealers + ')')();
        const tank = { name: 'Bram', role: 'tank', star: 2, tier: 1, v: 1, tskills: [] };
        addCls(tank);
        ensureInv(tank);
        // One of every kind of gear, none of it made to bring health back.
        for (const [slot] of SLOTS) {
          const b = Object.keys(BASES).find(
            id => GEAR[BASES[id].k].slots.includes(slot) && !BASES[id].stat?.regen,
          );
          if (b) tank.eq[slot] = { k: BASES[b].k, b, p: 5, n: BASES[b].n };
        }
        S.champs[0] = tank;
        window.skyAuto = true;
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        R.units.forEach(u => (u.hp = Math.round(u.max * 0.5)));
        let healed = 0,
          fought = 0;
        for (let i = 0; i < 1200 && !R.over; i++) {
          const was = R.units.map(u => [u.hp, (u.calm || 0) + 0.05 < RAID.calm]);
          raidStep(0.05);
          R.units.forEach((u, j) => {
            if (was[j][1]) fought++;
            if (was[j][1] && u.hp > was[j][0]) healed++;
          });
        }
        return { healed, fought, own: R.regained || 0, worn: Object.keys(tank.eq).length };
      }, noHealers.toString());
      ok(r.fought > 300 && r.worn > 10, 'they fought, in full gear: ' + JSON.stringify(r));
      eq([r.healed, r.own], [0, 0], 'times anyone got health back');
    }),

  'out of combat for 8 seconds, health and mana slowly come back': () =>
    withGame({ seed: 'rules' }, async game => {
      const r = await game.evaluate(noHealers => {
        eval('(' + noHealers + ')')();
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        // At the entrance, before any monster has woken: all are far away, or a camp close by on
        // some maps would wake while the party waits.
        for (const g of R.gobs) g.x = g.hx = g.y = g.hy = 1e5;
        const u = R.units[0],
          run = s => {
            for (let i = 0; i < s / 0.05; i++) raidStep(0.05);
            return [u.hp, u.mp];
          };
        u.hp = Math.round(u.max * 0.5);
        u.mp = 0;
        u.calm = 0;
        const quiet = raidAggro().length === 0,
          was = [u.hp, u.mp],
          early = run(RAID.calm - 1),
          later = run(3);
        // A monster close by puts them back in combat: nothing more comes back.
        const g = R.gobs.find(g => !g.dead);
        g.aggro = true;
        g.x = u.x + 10;
        g.y = u.y;
        g.tgt = R.units[1];
        u.hp = Math.round(u.max * 0.5);
        const near = [u.hp, run(0.5)[0]];
        raidForget();
        RUN.busy = false;
        return {
          quiet,
          early: early[0] === was[0] && early[1] === was[1],
          up: later[0] > was[0] && later[1] > was[1],
          full: later[0] <= u.max,
          near: near[1] <= near[0],
        };
      }, noHealers.toString());
      ok(r.quiet, 'no fight at the entrance');
      ok(r.early, 'nothing comes back in the first 8 seconds');
      ok(r.up, 'then health and mana come back');
      ok(r.full, 'never past the maximum');
      ok(r.near, 'a monster within reach stops it');
    }),

  'workers make things each hour, only from what is in store': () =>
    withGame({ seed: 'rules' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        WANDER.find = WANDER.item = 0; // (someone strolling could find some of what is counted here)
        // Two reserve champions: one farms, one works the smithy.
        while (S.bench.length < 2) summonOne();
        const [a, b] = S.bench;
        S.lodge.rooms = S.lodge.rooms.map(() => null);
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [a.name] };
        S.plots[1] = { k: 'smithy', l: 1, hp: 100, w: [b.name] };
        Object.assign(S.res, { food: 10, ore: 0, wood: 0 });
        const stash = S.stash.length;
        for (let h = 0; h < 6; h++) prodHour();
        const noOre = {
          food: S.res.food,
          made: S.stash.length - stash,
          ore: S.res.ore,
          wood: S.res.wood,
          farmSkill: (a.sk || {}).farm,
          smithSkill: (b.sk || {}).smith,
        };
        // With ore and wood in store the smithy works through what it saved up.
        Object.assign(S.res, { ore: 30, wood: 30 });
        prodHour();
        const made = S.stash.length - stash;
        // (Wood is not counted: champions wandering the town can find some in the same hour.)
        const used = 30 - S.res.ore;
        // A wrecked farm grows nothing.
        S.plots[0].hp = 0;
        const grown = S.plots[0].made;
        prodHour();
        return { noOre, made, used, wreckedFarm: S.plots[0].made - grown };
      });
      ok(r.noOre.food > 10, 'the farm grew food: ' + r.noOre.food);
      eq([r.noOre.made, r.noOre.ore], [0, 0], 'no ore, no gear, nothing owed');
      ok(r.noOre.wood >= 0, 'no wood owed');
      eq([r.noOre.farmSkill, r.noOre.smithSkill], [6, 6], 'workers learn their trade by the hour');
      ok(r.made >= 1, 'with ore the smithy makes gear');
      eq(r.used, 3 * r.made, 'each piece costs 3 ore');
      eq(r.wreckedFarm, 0, 'a wrecked farm grows nothing');
    }),

  'the lodge feeds its residents from the pantry, never below zero': () =>
    withGame({ seed: 'rules' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        WANDER.find = 0; // (someone strolling could find some of what is counted here)
        S.plots = S.plots.map(() => null);
        const names = allC().map(c => c.name);
        S.lodge.rooms = [names[1], names[2], names[3], null, null];
        S.lodge.chefs = [names[4]];
        S.res.food = 2;
        const noon = new Date(2026, 0, 2, 12).getTime(); // (their beds are paid for till evening)
        prodHour(noon);
        const short = [S.res.food, S.lodge.fedOK];
        S.res.food = 20;
        prodHour(noon + 36e5);
        return { short, fed: [S.res.food, S.lodge.fedOK] };
      });
      eq(r.short, [2, false], 'too little food: nobody eats, nothing goes below zero');
      eq(r.fed, [17, true], 'three residents eat three food');
    }),

  'grief fades by the hour, faster with a memorial': () =>
    withGame({ seed: 'rules' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const c = S.champs[0];
        S.b.memorial = 0;
        c.grief = { n: 'Someone', h: 24 };
        griefHour();
        const plain = c.grief.h;
        S.b.memorial = 1;
        c.grief.h = 24;
        griefHour();
        const memorial = c.grief.h;
        c.grief.h = 1;
        griefHour();
        return [plain, memorial, 'grief' in c];
      });
      eq(r, [23, 22, false], 'hours of grief left');
    }),

  'guards on patrol grow in skill and resolve': () =>
    withGame({ seed: 'rules' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        summonOne();
        const g = S.bench[S.bench.length - 1];
        g.rs = 50;
        S.def.guards = [{ n: g.name, pat: true }];
        prodHour();
        prodHour();
        return [g.sk.guard, g.rs];
      });
      eq(r, [2, 51], 'guard skill and resolve after two hours');
    }),

  'a dungeon break never leaves a building below zero health': () =>
    withGame({ seed: 'rules' }, async game => {
      await game.found(4);
      const r = await game.evaluate(() => {
        S.plots = S.plots.map((p, i) => (i < 3 ? { k: 'farm', l: 1, hp: 10 } : null));
        S.unlocked = 1;
        breakDamage(1);
        return [S.plots.filter(Boolean).every(p => p.hp >= 0), S.lodge.hp >= 0, S.pop >= 1];
      });
      eq(r, [true, true, true], 'buildings, lodge and people after a break');
    }),
};
