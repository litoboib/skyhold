// The opening of a new town (js/opening.js, js/openingstreet.js): who the five are, what each step
// leaves in the save, and the fight in the street, played for each of them.
const fs = require('fs'),
  path = require('path');
const { withGame, ok, eq } = require('./lib');

// Runs inside the game: a new town, with number i of the five chosen.
const TAKE = `i => { openingStep(); openingChoose(); openingTake(i); return S; }`;
/**
 * Runs inside the game: plays the street to its end. how: 'plain' walks to the first goblin and then
 * strikes whatever is nearest, never uses a skill and never steps out of a red circle; 'idle'
 * walks there and does nothing at all.
 */
const PLAY = `how => {
  S.opening.step = 'street';
  startStreet();
  const you = R.units[0], seen = [], floor = [1];
  let least = 1;
  for (let i = 0; i < 40 * 60 * 10 && !R.over; i++) {
    if (seen.at(-1) !== R.street.k) seen.push(R.street.k);
    const near = raidNearestGob(you, R.gobs.filter(g => R.t >= g.spawnAt));
    if (i % 8 === 0) {
      if (R.street.k === 'walk') delveTap(R.gobs[0].x, R.gobs[0].y + 20);
      else if (how === 'plain' && near && aimsOwn(you)) {
        // Who shoots turns to the nearest and holds the button (js/freeshot.js), or walks nearer.
        if (rdist(you, near) < RAID.shootRange * 0.9)
          raidFire(true, Math.atan2(near.y - you.y, near.x - you.x));
        else delveTap(near.x, near.y);
      } else if (how === 'plain' && near) raidHitNearest(you);
    }
    raidStep(0.025);
    least = Math.min(least, you.hp / you.max);
  }
  return { over: R.over, won: R.won, seen, least, t: R.t, killed: R.killed, dead: you.dead };
}`;

module.exports = {
  'a new town calls five: a tank, a healer, an assassin, an archer and a mage, each with one star':
    () =>
      withGame({ seed: 'five' }, async game => {
        const r = await game.evaluate(() => {
          const step = openingStep(),
            five = S.opening.five;
          return {
            step,
            kinds: five.map(c => c.cls || c.role),
            stars: five.map(c => c.star),
            names: new Set(five.map(c => c.name)).size,
            started: !!S.started,
            kept: JSON.parse(localStorage.getItem('skyhold'))
              .opening.five.map(c => c.name)
              .join(),
            now: five.map(c => c.name).join(),
          };
        });
        eq(r.step, 'bells', 'the first step');
        eq(r.kinds, ['tank', 'healer', 'Assassin', 'Archer', 'Mage'], 'the five');
        eq(r.stars, [1, 1, 1, 1, 1], 'their stars');
        eq(r.names, 5, 'five names');
        ok(!r.started, 'the town is not founded before one is chosen');
        eq(r.kept, r.now, 'they are saved, so opening the game again brings the same five');
      }),
  'the page with thirty names waits in a new town, through a reload, until it is heard to the end':
    () =>
      withGame({ seed: 'thirty' }, async game => {
        const r = await game.evaluate(take => {
          const before = thirtyLines('Mira');
          eval('(' + take + ')')(0);
          const lines = thirtyLines('Mira'),
            kept = () => JSON.parse(localStorage.getItem('skyhold')).thirty;
          const waits = kept();
          openingEnd();
          const after = kept();
          thirtyTold();
          return { before, lines, waits, after, told: thirtyLines('Mira'), gone: kept() ?? null };
        }, TAKE);
        eq([r.before, r.told, r.gone], [null, null, null], 'not before there is a town, and once');
        eq([r.waits, r.after], [true, true], 'saved until then');
        eq(r.lines.length, 3, 'three lines');
        ok(r.lines[2].includes('Mira'), 'the last one names you');
      }),
  'a town from before the opening never sees the thirty names, the bowl or the baker, and loads as it was':
    () =>
      withGame(async game => {
        const raw = fs.readFileSync(
          path.join(__dirname, '../saves/2026-12-23-d9f7c88.json'),
          'utf8',
        );
        const r = await game.evaluate(raw => {
          localStorage.removeItem('skyhold-good');
          localStorage.setItem('skyhold', raw);
          setS(load());
          const names = allC()
            .map(c => c.name)
            .join();
          thirtyTold();
          die(allC()[1], { L: 1, by: 'fight' });
          const d = new Date(worldNow());
          d.setHours(19, 0, 0, 0);
          S.wt = +d;
          const evening = bowlLines('Aria');
          d.setHours(8, 0, 0, 0);
          S.wt = +d;
          return [
            thirtyLines('Aria'),
            evening,
            doorstopLines(),
            'thirty' in S || 'bowl' in S || 'loaf' in S,
            names ===
              JSON.parse(raw)
                .champs.concat(JSON.parse(raw).bench)
                .map(c => c.name)
                .join(),
          ];
        }, raw);
        eq(r, [null, null, null, false, true]);
      }),
  'the innkeeper sets a bowl for the first to fall in a new town: in the evening, once, and it changes nothing':
    () =>
      withGame({ seed: 'bowl' }, async game => {
        const r = await game.evaluate(take => {
          const hour = h => {
            const d = new Date(worldNow());
            d.setHours(h, 0, 0, 0);
            S.wt = +d;
          };
          eval('(' + take + ')')(0);
          openingEnd();
          hour(19);
          const none = bowlLines('Mira');
          const [a, b] = S.bench;
          die(a, { L: 1, by: 'fight' });
          die(b, { L: 1, by: 'fight' });
          hour(12);
          const day = bowlLines('Mira');
          hour(19);
          const lines = bowlLines('Mira'),
            kept = () => JSON.parse(localStorage.getItem('skyhold')).bowl ?? null,
            rest = () => JSON.stringify([S.res, S.champs, S.bench, S.fallen]);
          save();
          const before = [kept(), rest()];
          bowlTold();
          const after = [kept(), rest()];
          return { none, day, lines, first: a.name, before, after, told: bowlLines('Mira') };
        }, TAKE);
        eq([r.none, r.day, r.told], [null, null, null], 'not before a death, by day, or twice');
        eq(r.lines.length, 3, 'three lines');
        ok(r.lines[0].includes(r.first) && r.lines[2].includes('Mira'), 'for the first to fall');
        eq([r.before[0], r.after[0]], [0, null], 'kept in the save until it is heard');
        eq(r.after[1], r.before[1], 'and nothing else changes');
      }),
  'the baker tells of the loaf on a morning once the opening is over: once, and it changes nothing':
    () =>
      withGame({ seed: 'loaf' }, async game => {
        const r = await game.evaluate(take => {
          const hour = h => {
            const d = new Date(worldNow());
            d.setHours(h, 0, 0, 0);
            S.wt = +d;
          };
          eval('(' + take + ')')(0);
          hour(8);
          const early = doorstopLines();
          openingEnd();
          const lines = doorstopLines();
          hour(14);
          const noon = doorstopLines();
          hour(8);
          const kept = () => JSON.parse(localStorage.getItem('skyhold')).loaf ?? null,
            rest = () => JSON.stringify([S.res, S.champs, S.bench, S.inv]);
          save();
          const before = [kept(), rest()];
          doorstopTold();
          const after = [kept(), rest()];
          return { early, noon, lines, before, after, told: doorstopLines() };
        }, TAKE);
        eq(
          [r.early, r.noon, r.told],
          [null, null, null],
          'not in the opening, after noon, or twice',
        );
        eq(r.lines.length, 3, 'three lines');
        eq([r.before[0], r.after[0]], [true, null], 'kept in the save until it is heard');
        eq(r.after[1], r.before[1], 'and nothing else changes');
      }),
  'two new games call different people': async () => {
    const faces = [];
    for (const seed of ['a', 'b'])
      await withGame({ seed }, async game => {
        faces.push(
          await game.evaluate(() => {
            openingStep();
            return S.opening.five.map(c => [c.name, c.look]);
          }),
        );
      });
    ok(JSON.stringify(faces[0]) !== JSON.stringify(faces[1]), 'the same five twice');
  },
  'the chosen one has four stars and leads; the other four have one and wait': () =>
    withGame({ seed: 'choice' }, async game => {
      for (let i = 0; i < 5; i++) {
        await game.evaluate(() => setS(fresh()));
        await game.evaluate(TAKE, i);
        const r = await game.evaluate(() => {
          const c = S.champs[0],
            had = c.eq.main,
            gift = openingGift();
          return {
            party: S.champs.map(o => [o.star, !!o.hero]),
            bench: S.bench.map(o => [o.star, !!o.hero, !!o.eq.main]),
            tier: c.tier,
            hero: S.heroName === c.name && S.walker === c.name,
            had: !!had,
            has: c.eq.main === gift && !!gift,
            again: openingGift(),
            // (A tank's come with their stars and not by chance: js/skills.js, TANK_SKILLS.)
            skills: c.tskills
              ? Object.keys(TANK_SKILLS).every(
                  id => c.tskills.includes(id) === TANK_SKILLS[id].star <= 4,
                )
              : (c.heals || c.dskills).length >= 2,
          };
        });
        eq(r.party, [[4, true]], i + ': the party');
        eq(r.bench, Array(4).fill([1, false, true]), i + ': the others, each with a weapon');
        eq(r.tier, 2, i + ': their potential');
        ok(r.hero, i + ': they are the main character');
        ok(!r.had && r.has, i + ': their weapon is handed over');
        eq(r.again, null, i + ': once');
        ok(r.skills, i + ': the skills of four stars');
      }
    }),
  'a name and a look of the player’s own are kept': () =>
    withGame({ seed: 'own' }, async game => {
      const r = await game.evaluate(() => {
        openingStep();
        openingChoose();
        openingTake(3, { name: 'Łucja', look: { hair: 3 } });
        return [S.heroName, S.champs[0].look, S.used.includes('Łucja')];
      });
      eq(r, ['Łucja', { hair: 3 }, true], 'the main character');
    }),
  'two are taken along, the goblin town opens, and a word after it ends the opening': () =>
    withGame({ seed: 'out' }, async game => {
      await game.evaluate(TAKE, 0);
      const r = await game.evaluate(() => {
        openingOn(true);
        const [a, b, c] = S.bench.map(x => x.name),
          few = openingSetOut([a]),
          went = openingSetOut([b, c]);
        const out = {
          few,
          went,
          party: S.champs.map(x => x.name).join() === [S.heroName, b, c].join(),
          bench: S.bench.length,
          level: R.LS,
          mode: R.mode,
          step: S.opening.step,
        };
        raidFinish(false, true);
        raidForget();
        out.after = openingStep();
        openingEnd();
        return { ...out, over: openingStep(), gone: !('opening' in S), played: playedBefore() };
      });
      ok(!r.few && r.went, 'two, not one');
      ok(r.party, 'the party');
      eq([r.bench, r.level, r.mode, r.step], [2, 1, 'raid', 'fight'], 'the first journey');
      eq([r.after, r.over, r.gone], ['after', '', true], 'what comes after it');
      ok(r.played, 'this phone has played before');
    }),
  'closed at any step, the game goes on from there': () =>
    withGame({ seed: 'closed' }, async game => {
      const steps = await game.evaluate(async () => {
        const seen = [],
          back = async () => {
            raidForget();
            RUN.busy = false;
            setS(load() || fresh()); // the app closed and opened again
            buryLeft();
            finishLoad();
            seen.push(openingStep());
          };
        openingStep();
        await back();
        openingChoose();
        await back();
        openingTake(4);
        await back();
        openingOn();
        await back();
        startStreet();
        for (let i = 0; i < 100; i++) raidStep(0.05);
        await back(); // (in the middle of the fight: it starts over)
        startStreet();
        raidFinish(true);
        await back();
        openingSetOut(S.bench.slice(0, 2).map(c => c.name));
        await back(); // (in the goblin town: that battle never happened)
        openingSetOut(
          openingFriends()
            .slice(0, 2)
            .map(c => c.name),
        );
        raidFinish(false, true);
        await back();
        openingEnd();
        await back();
        return [...seen, allC().length, !!S.champs[0].eq.main];
      });
      const want = ['bells', 'choose', 'arrive', 'street', 'street', 'out', 'out', 'after', ''];
      eq(steps, [...want, 5, true], 'the steps, everyone alive and armed');
    }),
  'the guard can ask for more wins first, and then speaks of the Mist by himself': () =>
    withGame({ seed: 'later' }, async game => {
      const r = await game.evaluate(() => {
        OPENING.mistAfter = 2; // (0 in js/openingdata.js: he speaks of it at once)
        openingStep();
        openingChoose();
        openingTake(0);
        openingOn(true);
        const seen = [],
          fight = won => {
            if (!R) startDungeon(1);
            raidFinish(won, !won);
            raidForget();
            RUN.busy = false;
            seen.push(openingStep());
          };
        openingSetOut(
          openingFriends()
            .slice(0, 2)
            .map(c => c.name),
        );
        fight(true);
        openingWait();
        seen.push(openingStep());
        fight(true);
        fight(false);
        fight(true);
        return seen;
      });
      eq(r, ['more', '', '', '', 'after'], 'two more wins, and a loss does not count');
    }),
  'the street uses up none of the hints that are given once': () =>
    withGame({ seed: 'hints' }, async game => {
      await game.evaluate(TAKE, 0);
      const r = await game.evaluate(() => {
        openingOn();
        startStreet();
        R.units[0].hp = R.units[0].max * 0.3;
        for (const id of ['fuse', 'chant', 'rest']) teach('raid.teach.' + id);
        for (let i = 0; i < 40; i++) raidStep(0.05);
        return [Object.keys(SET.taught || {}), canRest()];
      });
      eq(r, [[], false], 'none told, and no Rest button');
    }),
  'the main character can fall in the street: buried for good, and the other four carry on': () =>
    withGame({ seed: 'falls' }, async game => {
      await game.evaluate(TAKE, 2);
      const r = await game.evaluate(async () => {
        openingOn();
        startStreet();
        const name = S.heroName;
        raidStep(0.05);
        raidHurtUnit(R.units[0], 1e6, R.gobs[0]);
        raidStep(0.05);
        const over = [R.over, R.won];
        raidForget();
        RUN.busy = false;
        setS(load() || fresh()); // the app closed and opened again
        buryLeft();
        finishLoad();
        return {
          over,
          name,
          step: openingStep(),
          alive: allC()
            .map(c => c.name)
            .includes(name),
          party: S.champs.length,
          bench: S.bench.length,
          fallen: S.fallen.map(f => [f.n === name, f.by, f.town]),
        };
      });
      eq(r.over, [true, false], 'the fight is lost');
      eq([r.step, r.alive, r.party, r.bench], ['', false, 3, 1], 'the town goes on');
      eq(r.fallen, [[true, 'defence', 1]], 'the memorial');
    }),
  'a fall in the street is written down at once: closing the game does not undo it': () =>
    withGame({ seed: 'cut' }, async game => {
      await game.evaluate(TAKE, 1);
      const r = await game.evaluate(async () => {
        openingOn();
        startStreet();
        // The step in which they fall, cut short before the end is told.
        raidHurtUnit(R.units[0], 1e6, R.gobs[0]);
        fellInBattle(R);
        raidForget();
        RUN.busy = false;
        setS(load() || fresh()); // the app closed and opened again
        buryLeft();
        finishLoad();
        return [allC().length, S.fallen.length, openingStep()];
      });
      eq(r, [4, 1, ''], 'four left, one buried, no second try');
    }),
  'the street teaches one thing at a time, and pays nothing': () =>
    withGame({ seed: 'street' }, async game => {
      const least = [];
      for (let i = 0; i < 5; i++) {
        await game.evaluate(() => (setS(fresh()), (RUN.busy = false), raidForget()));
        await game.evaluate(TAKE, i);
        const before = await game.evaluate(() => {
          openingGift();
          return JSON.stringify([S.res, S.manaCrystals, S.stash, S.unlocked, S.champs[0].lv]);
        });
        const r = await game.evaluate(PLAY, 'plain');
        eq(r.seen, ['walk', 'strike', 'skill', 'dash', 'done'], i + ': the lessons');
        eq([r.over, r.won, r.killed], [true, true, 5], i + ': five goblins, and held');
        // (Over 400 such plays the closest call was 27%, a mage's.)
        ok(r.least > 0.15, `${i}: down to ${r.least} of their health, playing plainly`);
        least.push(r.least);
        const after = await game.evaluate(() =>
          JSON.stringify([S.res, S.manaCrystals, S.stash, S.unlocked, S.champs[0].lv]),
        );
        eq(after, before, i + ': nothing gained');
        eq(await game.evaluate(() => S.opening.step), 'out', i + ': then the way out');
      }
      const mean = least.reduce((a, b) => a + b, 0) / least.length;
      ok(mean > 0.5, 'the five together: down to ' + mean);
    }),
  'the street’s guards go for whoever comes near, leave the last blow to the player, and go back':
    () =>
      withGame({ seed: 'guards' }, async game => {
        await game.evaluate(TAKE, 1);
        const r = await game.evaluate(() => {
          openingOn();
          startStreet();
          const [k] = R.clones,
            g = R.gobs[0],
            post = { x: k.home.x, y: k.home.y },
            run = secs => {
              for (let i = 0; i < secs * 20; i++) raidStep(0.05);
            };
          // The player stands far off and does nothing; a goblin fights the first guard.
          Object.assign(g, { x: post.x + 90, y: post.y, tgt: k });
          const whole = g.hp;
          run(3);
          const hit = g.hp < whole;
          run(60);
          const left = g.hp / g.max;
          // It is gone: back to where the guard belongs.
          const walked = rdist(k, post);
          g.dead = true;
          k.x += 60;
          run(4);
          return {
            hit,
            left,
            walked,
            back: rdist(k, post) < 6,
            alive: !k.dead && !g.captain,
            stands: Math.round(k.max / g.atk),
            over: R.over,
          };
        });
        eq([r.hit, r.alive, r.over], [true, true, false], 'the guard fights, and stands');
        ok(r.left >= 0.34 && r.left < 0.45, 'worn down, never felled: ' + r.left);
        eq([r.back, r.stands], [true, 90], 'back at their post; blows a guard can take');
      }),
  'the captain draws a red circle again until the player has stepped out of one, three at the most':
    () =>
      withGame({ seed: 'circles' }, async game => {
        await game.evaluate(TAKE, 1);
        const r = await game.evaluate(() => {
          openingOn();
          const drawn = step => {
            startStreet();
            const you = R.units[0],
              cap = R.gobs.find(g => g.captain);
            Object.assign(you, { hp: 1e6, max: 1e6, manual: true });
            // Straight to the last wave, with the captain beside the player.
            R.gobs.filter(g => g !== cap).forEach(g => (g.dead = true));
            Object.assign(R.street, { wave: cap.wave, k: 'dash' });
            Object.assign(cap, {
              spawnAt: 0,
              aggro: true,
              hp: 1e6,
              max: 1e6,
              x: you.x,
              y: you.y - 30,
            });
            cap.threat.set(you, 1e6);
            let n = 0,
              was = null;
            const at = { x: you.x, y: you.y };
            for (let i = 0; i < 60 * 20; i++) {
              raidStep(0.05);
              Object.assign(you, at); // (they go nowhere by themselves)
              if (cap.windup && cap.windup !== was) n++;
              was = cap.windup;
              // Out of the first one, and back once it has struck.
              if (step && was && n === 1) at.x = was.x + was.radius + 20;
            }
            const got = [n, R.street.dodged];
            raidForget();
            RUN.busy = false;
            return got;
          };
          return { stays: drawn(false), steps: drawn(true), most: STREET.circles };
        });
        eq(r.stays, [r.most, false], 'one who never steps out');
        eq(r.steps, [1, true], 'one who does');
      }),
  'a town that exists already has no opening, and starting over does not hide the way past it':
    () =>
      withGame({ seed: 'old' }, async game => {
        await game.found(0);
        const r = await game.evaluate(() => {
          const was = [openingStep(), 'opening' in S, S.champs[0].star];
          markPlayed();
          foundTown();
          return [...was, openingStep(), playedBefore()];
        });
        eq(r, ['', false, 2, 'bells', true], 'the old town, then the new one');
      }),
};
