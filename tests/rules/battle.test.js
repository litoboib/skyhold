// Battles, run with no screen and the party playing itself (window.skyAuto). What a battle shows is
// in tests/battle.test.js.
const { withGame, ok, eq } = require('./lib'),
  { party, runOut } = require('../party');

module.exports = {
  "a champion placed before a town's defense stays there; one sent later goes back by themselves":
    () =>
      withGame({ seed: 'placed' }, async game => {
        await game.found(3);
        const r = await game.evaluate(() => {
          S.breakQ = 1;
          startDefense();
          R.gobs.forEach(g => (g.spawnAt = 1e6));
          R.map.camps.forEach(k => (k.at = 1e6));
          const [a, b] = R.units,
            spot = { x: a.x - 150, y: a.y };
          raidOrderMove(a, spot.x, spot.y);
          R.brief = '';
          R.speed = 1;
          raidOrderMove(b, b.x + 100, b.y);
          for (let i = 0; i < 500; i++) {
            R.gobs.forEach(g => (g.spawnAt = 1e6)); // (nobody comes)
            raidStep(0.02);
          }
          return [rdist(a, spot) < 15, a.order?.k, b.order];
        });
        eq(r, [true, 'hold', null], 'placed, and sent later');
      }),
  'a long heal begun with no monster awake takes its full time, then heals': () =>
    withGame({ seed: 'calm-heal' }, async game => {
      const r = await game.evaluate(() => {
        S.heroAsked = true;
        summon();
        fight(1);
        R.gobs.forEach(g => (g.spawnAt = Infinity));
        const u = R.units.find(u => u.beh === 'healer'),
          hurt = R.units.find(o => o !== u),
          k = HEAL_SKILLS.grace;
        u.c.heals = ['grace'];
        u.mp = u.mmax = 200;
        hurt.hp = 1;
        const no = raidCast(u, 'h:grace'),
          paid = 200 - u.mp;
        let n = 0;
        while (u.cast && n < 1000) {
          raidStep(0.02);
          n++;
        }
        return [no, paid === k.mp, Math.abs(n * 0.02 - k.cast) < 0.05, R.healed > 0];
      });
      eq(r, ['', true, true, true], 'the heal');
    }),
  'the goblin town (level 1) can be won': () =>
    // Seeded: the same fight every run (unseeded, a rare unlucky one can be lost).
    withGame({ seed: 'goblin-town' }, async game => {
      await game.found(0);
      const r = await game.evaluate(runOut => {
        window.skyAuto = true;
        fight(1);
        eval('(' + runOut + ')')();
        return [R.killed === R.gobs.length, S.unlocked, S.last];
      }, runOut.toString());
      eq(r, [true, 2, 'win'], 'town cleared');
    }),

  'a dungeon level mixes monster kinds and can be won': () =>
    // Seeded: the same fight every run (unseeded, a rare unlucky one is lost).
    withGame({ seed: 'goblin-kinds' }, async game => {
      const r = await game.evaluate(
        ([party, runOut]) => {
          eval('(' + party + ')')(1, 2);
          window.skyAuto = true;
          startDungeon(1);
          const kinds = new Set(R.gobs.map(g => g.k)),
            ranged = R.gobs.filter(g => g.rng).length;
          eval('(' + runOut + ')')();
          return {
            kinds: kinds.size,
            allGoblins: [...kinds].every(
              k => FAMILY.Goblins.roster.some(r => r[0] === k) || k === FAMILY.Goblins.boss,
            ),
            ranged,
            won: R.won,
            gear: /Gear found/.test(R.result),
          };
        },
        [party.toString(), runOut.toString()],
      );
      ok(r.kinds >= 3, 'only ' + r.kinds + ' monster kinds');
      ok(r.allGoblins, 'a non-goblin on a goblin level');
      ok(r.ranged > 0, 'no archers or shamans');
      ok(r.won && r.gear, 'level 1 not won, or no gear reported');
    }),

  'chill slows a champion, weakness softens their hits, and both wear off without hurting': () =>
    withGame(async game => {
      await game.found();
      const r = await game.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        const u = R.units[0],
          g = R.gobs[0],
          grid = R.map.grid;
        R.map.grid = null; // measure on open ground, with no walls in the way
        u.x = 0;
        u.y = 0;
        raidMoveTo(u, 1000, 0, 100, 0.1);
        const free = u.x;
        raidAfflict(u, g, 'chill');
        raidAfflict(u, g, 'weakness');
        u.x = 0;
        raidMoveTo(u, 1000, 0, 100, 0.1);
        R.map.grid = grid;
        const slowed = u.x / free,
          hp0 = g.hp;
        raidHurtGob(g, 100, u, '');
        const dealt = hp0 - g.hp,
          uhp = u.hp,
          left = u.ails.length;
        for (let i = 0; i < 140; i++) raidStep(0.05); // past both
        return [
          Math.abs(slowed - (1 - AILMENTS.chill.pow)) < 0.01,
          Math.abs(dealt - 100 * (1 - AILMENTS.weakness.pow)) < 0.5,
          left,
          u.hp >= uhp,
          u.ails.length,
        ];
      });
      eq(r, [true, true, 2, true, 0], 'slower, weaker, both on, no health lost, both gone');
    }),

  'monsters stand in packs, and one pack can be pulled without the whole room': () =>
    withGame(async game => {
      await game.found();
      const r = await game.evaluate(() => {
        startDungeon(1);
        R.speed = 0;
        // Pack sizes are random (1 to 6): count each pack, then take the room with the most.
        const size = {};
        R.gobs
          .filter(g => !g.boss)
          .forEach(g => {
            const id = g.camp + ':' + g.pack;
            size[id] = (size[id] || 0) + 1;
          });
        const packsIn = k => Object.keys(size).filter(id => id.startsWith(k.i + ':')).length,
          k = R.map.camps.slice().sort((a, b) => packsIn(b) - packsIn(a))[0],
          room = R.gobs.filter(g => g.camp === k.i && !g.boss);
        // A champion shoots the first monster from afar: its pack wakes, the room sleeps on.
        raidHurtGob(room[0], 1, R.units[0]);
        return {
          packs: packsIn(k),
          woke: room.filter(g => g.aggro).length,
          n: room.length,
          sizes: Object.values(size),
        };
      });
      ok(r.packs >= 2, `the room's monsters stand in ${r.packs} packs`);
      ok(r.woke >= 1 && r.woke < r.n, `${r.woke} of ${r.n} woke`);
      ok(new Set(r.sizes).size >= 2, `pack sizes across the level: ${r.sizes}`);
    }),

  'the healer saves mana for allies who are really hurt': () =>
    withGame(async game => {
      const r = await game.evaluate(party => {
        eval('(' + party + ')')(1, 2);
        startDungeon(1);
        R.speed = 0;
        const h = R.units.find(u => u.beh === 'healer'),
          ally = R.units.find(u => u.beh === 'tank'),
          alive = R.units.filter(u => !u.dead),
          tryAt = share => {
            alive.forEach(u => {
              u.hp = u.max;
              u.hots = [];
            });
            ally.x = h.x + 40;
            ally.y = h.y;
            ally.hp = ally.max * share;
            h.mp = h.mmax || 300;
            h.cd = 0;
            h.hcd = {};
            return raidHeal(h, alive, []);
          };
        return [tryAt(0.95), tryAt(0.85), tryAt(0.45)];
      }, party.toString());
      eq(r, [false, false, true], 'no spell on 95% or 85% health; a heal at 45%');
    }),

  'ranged shots and spells can miss nimble monsters; melee blows always land': () =>
    // Seeded: the same dice every run (unseeded, about one run in 500 is simply unlucky).
    withGame({ seed: 'nimble' }, async game => {
      const r = await game.evaluate(party => {
        eval('(' + party + ')')(1, 2, [0, 3, 4]); // a tank, an archer and a mage
        startDungeon(1);
        R.speed = 0;
        const by = cls => R.units.find(u => u.c.cls === cls),
          archer = by('Archer'),
          mage = by('Mage'),
          tank = R.units.find(u => u.beh === 'tank'),
          g = R.gobs.find(g => !g.boss),
          rate = (u, n = 400) => {
            let hits = 0;
            for (let i = 0; i < n; i++) hits += raidShotLands(u, g) ? 1 : 0;
            return hits / n;
          },
          hard = () => {
            g.hp = g.max = 1e9;
          };
        hard();
        g.agi = 0;
        const sure = rate(archer); // archers: 100 accuracy
        g.agi = 40;
        const mageRate = rate(mage), // 90 - 40: about half
          missText = R.txt.some(x => x.s === t('raid.miss'));
        g.agi = 200;
        const floor = rate(mage); // never below RAID.hitMin
        // Spells dodge the same way: 200 casts at the very nimble monster.
        const sp = magePath(mage.c).find(x => x.known),
          before = R.missed || 0;
        let spellHurt = 0;
        g.aggro = true;
        g.x = mage.x + 60;
        g.y = mage.y;
        for (let i = 0; i < 200; i++) {
          mage.mp = 999;
          mage.hcd = {};
          mage.scd = 0;
          const hp0 = g.hp;
          raidMage(mage, [g], sp.n);
          R.t += 0.3;
          raidLand(); // (it hurts as its bolt gets there)
          if (g.hp < hp0) spellHurt++;
        }
        const spellMissed = (R.missed || 0) - before;
        // Melee: a tank's blows never miss, however nimble.
        const was = R.missed || 0,
          hp = g.hp;
        for (let i = 0; i < 50; i++) raidStrike(tank, g);
        return {
          sure,
          mageRate,
          floor,
          missText,
          spellMissed,
          spellHurt,
          meleeMissed: (R.missed || 0) - was,
          meleeHurt: g.hp < hp,
          hitMin: RAID.hitMin / 100,
          agis: new Set(R.gobs.map(g => g.agi)).size,
        };
      }, party.toString());
      eq(r.sure, 1, 'an archer never misses a monster with no agility');
      ok(r.mageRate > 0.38 && r.mageRate < 0.62, `90 accuracy against 40 agility: ${r.mageRate}`);
      ok(Math.abs(r.floor - r.hitMin) < 0.08, `never below the minimum: ${r.floor}`);
      ok(r.missText, 'a miss shows "Miss"');
      ok(r.meleeMissed === 0 && r.meleeHurt, 'melee blows always land');
      ok(
        r.spellMissed > 100 && r.spellHurt > 30,
        `spells: ${r.spellHurt} hit, ${r.spellMissed} missed`,
      );
    }),

  'a mage’s spell hurts as its bolt arrives, not as it is cast, and is no critical hit': () =>
    withGame({ seed: 'landing' }, async game => {
      const r = await game.evaluate(party => {
        eval('(' + party + ')')(1, 2);
        startDungeon(1);
        const u = R.units[0],
          g = R.gobs[0];
        Object.assign(u.c, { role: 'damage', cls: 'Mage', el: 'fire' });
        Object.assign(u, { mp: 999, scd: 0, hcd: {} });
        Object.assign(g, { x: u.x + 60, y: u.y, hp: 1e6, max: 1e6, agi: -1000 });
        R.txt = [];
        const sp = magePath(u.c).find(x => x.known),
          cast = raidMage(u, [g], sp.n),
          atOnce = [g.hp, (g.dots || []).length],
          from = R.t;
        R.t = from + 0.15;
        raidLand();
        const flying = g.hp;
        R.t = from + 0.25; // the bolt is there
        raidLand();
        const hurt = g.hp,
          said = R.txt.map(x => !!x.big);
        raidLand();
        return { cast, atOnce, flying, hurt, said, burns: g.dots.length, again: g.hp };
      }, party.toString());
      ok(r.cast, 'cast');
      eq(r.atOnce, [1e6, 0], 'nothing as it is cast');
      eq(r.flying, 1e6, 'nor on its way');
      ok(r.hurt < 1e6, 'hurt as it lands');
      eq(
        [r.said, r.burns, r.again],
        [[false], 1, r.hurt],
        'once, as an ordinary hit, and it burns',
      );
    }),

  // A boss is wider than other monsters: with one reach for all, it and those who fought it hand to
  // hand were pushed out of each other's reach, and stood there for ever (Aria, Yarar and Fennen,
  // by the goblin warchief). At 60 pictures a second most champions never hit it at all.
  'nobody stands by a boss without a blow: both sides reach, at any speed of the picture': () =>
    withGame({ seed: 'warchief' }, async game => {
      await game.found(0);
      for (const dt of [0.05, 1 / 30, 1 / 60])
        for (const order of [false, true]) {
          const r = await game.evaluate(
            ([dt, order]) => {
              const mk = (role, cls) => {
                const c = { name: newName(), role, star: 1, tier: 1, v: 1, cls };
                addCls(c);
                ensureInv(c);
                return Object.assign(c, { inv: [], rs: 60, hap: 60 });
              };
              S.bench = [];
              S.champs = [mk('tank'), mk('damage', 'Assassin'), mk('damage', 'Assassin')];
              window.skyAuto = true;
              fight(1);
              R.map.grid.fill(1); // (open ground: no house stands in these scenes)
              const boss = R.gobs.find(g => g.boss),
                spots = [
                  [292, 467],
                  [304, 480],
                  [304, 499],
                ];
              for (const g of R.gobs) if (g !== boss) Object.assign(g, { dead: true, hp: 0 });
              R.map.camps.forEach(k => (k.freed = k.i !== boss.camp));
              Object.assign(boss, { x: 279, y: 491 });
              // (Skills reach further, but by then their mana is long spent.)
              R.units.forEach((u, i) => {
                Object.assign(u, { x: spots[i][0], y: spots[i][1], mp: 0, hp: 1e5, max: 1e5 });
                if (order) u.order = { k: 'attack', g: boss };
              });
              raidHurtGob(boss, 1, R.units[0], '');
              boss.hp = boss.max = 1e6;
              const hits = R.units.map(() => 0),
                cds = R.units.map(u => u.cd);
              // (They may step out of its circles in time: it is its blows that count, not the hurt.)
              let blows = 0,
                circle = null;
              for (let t = 0; t < 30; t += dt) {
                raidStep(dt);
                if (circle && !boss.windup) blows++;
                circle = boss.windup;
                R.units.forEach((u, i) => {
                  if (u.cd > cds[i]) hits[i]++;
                  cds[i] = u.cd;
                });
              }
              boss.hp = 200;
              for (let t = 0; t < 60 && !R.over; t += dt) raidStep(dt);
              const over = R.over;
              raidForget();
              RUN.busy = false;
              return { hits, blows, over };
            },
            [dt, order],
          );
          const say = `${Math.round(1 / dt)} a second${order ? ', ordered' : ''}: ${JSON.stringify(r)}`;
          ok(Math.min(...r.hits) >= 20, 'everyone hits it about once a second, at ' + say);
          ok(r.blows >= 10, 'it hits back, at ' + say);
          ok(r.over, 'the battle ends, at ' + say);
        }
    }),

  "a heavy blow lands like two and a half ordinary ones, a boss's in proportion": () =>
    withGame({ seed: 'heavy' }, async game => {
      await game.found(0);
      const r = await game.evaluate(party => {
        eval('(' + party + ')')(1, 1);
        window.skyAuto = true;
        startDungeon(1);
        const boss = R.gobs.find(g => g.boss),
          u = R.units[0];
        for (const g of R.gobs) if (g !== boss) Object.assign(g, { dead: true, hp: 0 });
        raidHurtGob(boss, 1, u, '');
        const blow = isBoss => {
          R.units.forEach(o => Object.assign(o, { hp: 1e6, max: 1e6, def: 0, cd: 99, mp: 0 }));
          Object.assign(boss, { x: u.x + 30, y: u.y, atk: 1000, boss: isBoss, weak: 0 });
          boss.windup = { target: u, x: u.x, y: u.y, radius: 40, end: R.t };
          raidStep(0.05);
          return 1e6 - u.hp;
        };
        // (One ordinary blow in five hits double, so they average 1.2 times the attack.)
        return [blow(false) / 1200, blow(true) / blow(false) === RAID.bossBlow];
      }, party.toString());
      eq(r, [2.5, true], 'the blow of a captain in ordinary ones, and of a boss');
    }),

  "a boss's heavy blow leaves its bleed or chill as often as its card says, and only on those it hits":
    () =>
      withGame({ seed: 'ail' }, async game => {
        await game.found(0);
        const r = await game.evaluate(party => {
          eval('(' + party + ')')(1, 3);
          window.skyAuto = true;
          startDungeon(1);
          const boss = R.gobs.find(g => g.boss),
            [u, , far] = R.units;
          for (const g of R.gobs) if (g !== boss) Object.assign(g, { dead: true, hp: 0 });
          raidHurtGob(boss, 1, u, '');
          const K = kindOf(boss),
            was = K.inflict;
          const blows = (inflict, isBoss) => {
            K.inflict = inflict;
            let hit = 0,
              missed = 0;
            for (let i = 0; i < 400; i++) {
              R.units.forEach(o =>
                Object.assign(o, {
                  hp: 1e6,
                  max: 1e6,
                  cd: 99,
                  mp: 0,
                  ails: [],
                  x: boss.x - 400,
                  y: boss.y,
                }),
              );
              u.x = boss.x - 30;
              boss.boss = isBoss;
              boss.windup = { target: u, x: u.x, y: u.y, radius: 40, end: R.t };
              raidStep(0.01);
              if (u.ails.some(a => a.id === 'bleed')) hit++;
              if (far.ails.length) missed++;
            }
            return [hit / 400, missed];
          };
          const out = { some: blows(['bleed', 0.35], true), none: blows(undefined, true) };
          K.inflict = was;
          return out;
        }, party.toString());
        ok(Math.abs(r.some[0] - 0.35) < 0.08, `${r.some[0]} of its blows make them bleed`);
        eq(
          [r.some[1], r.none[0]],
          [0, 0],
          'nobody outside the circle, and nobody from a boss without one',
        );
      }),

  'the wall blocks both sides and only an uninterrupted attack on the doors counts': () =>
    withGame({ seed: 'closed-gate' }, async game => {
      await game.found(0);
      const result = await game.evaluate(party => {
        eval('(' + party + ')')(1, 1, [0]);
        window.skyAuto = true;
        S.breakQ = 1;
        maybeDefend();
        const gate = R.map.gate,
          u = R.units[0],
          g = R.gobs[0];
        R.gobs = [g];
        g.spawnAt = 0;
        g.y = gate.y + 40;
        g.x = 60;
        u.x = R.map.w - 60;
        raidOrderMove(u, u.x, gate.y + 100);
        const advance = n => {
          for (let i = 0; i < n; i++) raidStep(0.05);
        };
        advance(60);
        const blocked = g.y < gate.y && u.y < gate.y && !g.gateT && u.order?.k === 'hold';
        g.x = gate.x;
        advance(80);
        const battering = g.gateT > 3 && !R.breached;
        g.snared = 0.2;
        advance(1);
        const stopped = g.gateT === 0;
        advance(80);
        const restarted = g.gateT > 3 && !R.breached;
        raidWake(g);
        g.y = gate.y + 40;
        advance(1);
        return [blocked, battering, stopped, restarted, g.y < gate.y && !g.gateT && !R.breached];
      }, party.toString());
      eq(
        result,
        [true, true, true, true, true],
        'stone, doors, snare, renewed attack and engagement',
      );
    }),

  'every invader that marches to the gate gets in, at any speed of the pictures': () =>
    // A sliding target used to outrun slow invaders on some phones, stalling the fight forever.
    withGame({ seed: 'gate' }, async game => {
      await game.found(0);
      for (const dt of [1 / 60, 1 / 30, 0.05]) {
        const r = await game.evaluate(
          ([party, dt]) => {
            eval('(' + party + ')')(1, 1, [0]);
            window.skyAuto = true;
            S.breakQ = 1;
            maybeDefend();
            // Goblins of many speeds, walking from many places; the tank holds too far up the road to see them.
            const one = R.gobs[0];
            R.gobs = [];
            for (let i = 0; i < 20; i++)
              for (let j = 0; j < 12; j++)
                R.gobs.push({
                  ...one,
                  threat: new Map(),
                  spawnAt: 0,
                  y: R.map.gate.y + 10,
                  spd: 60 + i * 2,
                  wob: j * 0.95,
                });
            const n = R.gobs.length;
            while (!R.over && R.t < 30) raidStep(dt);
            const r = { n, in: R.breached, killed: R.killed, over: R.over };
            raidForget();
            RUN.busy = false;
            return r;
          },
          [party.toString(), dt],
        );
        eq(r, { n: 240, in: 240, killed: 0, over: true }, `${Math.round(1 / dt)} a second`);
      }
    }),

  "a monster that broke into town is still in when the game is closed in the middle of the town's defense":
    async () => {
      const KEYS = ['skyhold', 'skyhold-good'],
        closed = game =>
          game.evaluate(
            keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])),
            KEYS,
          ),
        // The town's defense, begun again if need be; then `more` monsters break in.
        fought = more => {
          if (!R) maybeDefend();
          const out = R.gobs.filter(g => !g.dead),
            now = [out.length, R.breached];
          for (let i = 0; i < more; i++) raidBreach(out[i]);
          return now;
        };
      let storage, all, pop;
      await withGame({ seed: 'inside' }, async game => {
        await game.found(3);
        await game.evaluate(() => {
          S.breakQ = 1;
          S.pop = 200;
        });
        [all] = await game.evaluate(fought, 1);
        ok(all > 2, 'several come: ' + all);
        storage = await closed(game);
        // What they do to the town in the end is counted from all who came.
        pop = await game.evaluate(() => {
          raidFinish(true);
          return S.pop;
        });
        eq(await game.evaluate(() => [S.breakQ, S.brokeIn]), [0, undefined], 'over and done with');
      });
      ok(pop < 200, 'they did harm');
      await withGame({ storage }, async game => {
        eq(await game.evaluate(fought, 1), [all - 1, 1], 'the second time');
        storage = await closed(game);
        eq(
          await game.evaluate(() => {
            raidFinish(true);
            return S.pop;
          }),
          pop,
          'the same harm as in one go',
        );
      });
      await withGame({ storage }, async game => {
        eq(await game.evaluate(fought, all - 2), [all - 2, 2], 'the third time');
        storage = await closed(game);
      });
      // The last one is in, and the game was closed before the battle ended: nobody is left to stop.
      await withGame({ storage }, async game => {
        const r = await game.evaluate(() => {
          if (!R) maybeDefend();
          return [R.over, S.breakQ, S.brokeIn, S.pop];
        });
        eq(r, [true, 0, undefined, pop], 'all in: over at once, with the same harm');
      });
    },
};
