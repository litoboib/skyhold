// Game rules, checked directly: healing, death, work, the lodge, grief, guards, breaks and the
// store. Each case sets up a small seeded game and calls the game's own rules.
const { withPage, newGame, reloadWith, ok, eq } = require('./lib');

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
  S.bench = [];
  S.unlocked = 1;
  S.started = true;
  UI.busy = false;
};

module.exports = {
  'a building stops at level 10, however its upgrade is asked for': () =>
    withPage(async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.plots[0] = { k: 'farm', l: 9, hp: 1000, w: [] };
        Object.assign(S.res, { wood: 1e6, stone: 1e6, gold: 1e6, ore: 1e6, food: 1e6 });
        UI.msel = 0;
        act('up');
        const nine = S.plots[0].l;
        S.plots[0].hp = 1000;
        act('up');
        return [nine, S.plots[0].l];
      });
      eq(r, [10, 10], 'level after one upgrade, and after asking again');
    }),
  // The owner's rule: no healing with time. Health comes back only from a healer's spells or a
  // potion, and every battle starts at full health.
  'no healing during fights, and every battle starts at full health': () =>
    withPage({ seed: 'rules' }, async page => {
      const r = await page.evaluate(noHealers => {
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
        document.getElementById('raid').hidden = true;
        raidForget();
        UI.busy = false;
        // The next battle: everyone who came back starts at full health.
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const full = R.units.every(u => u.hp === u.max);
        raidForget();
        UI.busy = false;
        return { healed: healed.slice(0, 3), hurt, full };
      }, noHealers.toString());
      eq(r.healed, [], 'nobody healed in a fight without a healer or a potion');
      ok(r.hurt > 0, 'the party was hurt when it left');
      ok(r.full, 'the next battle starts at full health');
    }),
  'out of combat for 8 seconds, health and mana slowly come back': () =>
    withPage({ seed: 'rules' }, async page => {
      const r = await page.evaluate(noHealers => {
        eval('(' + noHealers + ')')();
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        // At the entrance, before any monster has woken.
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
        UI.busy = false;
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
  // Permadeath: the fallen leave the party for good, and a reload does not bring them back.
  'the fallen stay fallen, even after a reload': () =>
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 4);
      const who = await page.evaluate(() => {
        const team = S.champs.map((c, i) => ({ ...c, hp: i === 1 ? 0 : 10 }));
        runResult(false, team, 3);
        save();
        return team[1].name;
      });
      const raw = await page.evaluate(() => localStorage.getItem('skyhold'));
      await reloadWith(page, raw);
      const r = await page.evaluate(
        who => [
          allC().some(c => c.name === who),
          (S.fallen || []).some(f => f.n === who && f.L === 3),
        ],
        who,
      );
      eq(r, [false, true], who + ' is gone and remembered among the fallen');
    }),
  'workers make things each hour, only from what is in store': () =>
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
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
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.plots = S.plots.map(() => null);
        const names = S.champs.map(c => c.name);
        S.lodge.rooms = [names[1], names[2], names[3], null, null];
        S.lodge.chefs = [names[4]];
        S.res.food = 2;
        prodHour();
        const short = [S.res.food, S.lodge.fedOK];
        S.res.food = 20;
        prodHour();
        return { short, fed: [S.res.food, S.lodge.fedOK] };
      });
      eq(r.short, [2, false], 'too little food: nobody eats, nothing goes below zero');
      eq(r.fed, [17, true], 'three residents eat three food');
    }),
  'grief fades by the hour, faster with a memorial': () =>
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 1);
      const r = await page.evaluate(() => {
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
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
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
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 4);
      const r = await page.evaluate(() => {
        S.plots = S.plots.map((p, i) => (i < 3 ? { k: 'farm', l: 1, hp: 10 } : null));
        S.unlocked = 1;
        breakDamage(1);
        return [S.plots.filter(Boolean).every(p => p.hp >= 0), S.lodge.hp >= 0, S.pop >= 1];
      });
      eq(r, [true, true, true], 'buildings, lodge and people after a break');
    }),
  'a skin costs its price once, and only with enough gold': () =>
    withPage({ seed: 'rules' }, async page => {
      await newGame(page, 0);
      const k = await page.evaluate(() => {
        S.res.gold = 100;
        UI.tab = 'store';
        draw();
        return SKINS.find(s => s.p > 100).id;
      });
      ok(await page.locator(`[data-buy="${k}"]`).isDisabled(), 'too dear: the button is off');
      await page.evaluate(() => {
        S.res.gold = 1000;
        draw();
      });
      await page.click(`[data-buy="${k}"]`);
      eq(await page.evaluate(() => S.res.gold), 1000, 'the first tap only asks to confirm');
      await page.click(`[data-buy="${k}"]`);
      const r = await page.evaluate(
        k => [S.res.gold, S.skins.filter(s => s === k).length, SKINS.find(s => s.id === k).p],
        k,
      );
      eq([r[0], r[1]], [1000 - r[2], 1], 'bought once, for its price');
      ok((await page.locator(`[data-buy="${k}"]`).count()) === 0, 'then it shows as owned');
    }),
};
