// What each answer to a find brings (DO in js/finds.js), with the dice known beforehand: a find's
// own seed settles it all. When they ask, and that nothing changes it: finds.test.js. The job's
// answers: jobs.test.js.
/* global meet, state, dice */ // (setOut and `answers` put them in the game)
const { withGame, eq, ok } = require('./lib'),
  { setOut } = require('./findstage');

// A trip with the finds' dice laid open. dice(from, to, step): a find's seed whose number (0 to 1)
// for its answer number `step` lies between those two.
const answers = fn => () =>
  withGame({ seed: 'answers' }, async game => {
    await setOut(game);
    await game.evaluate(() => {
      globalThis.dice = (from, to, step = 0) => {
        for (let seed = 1; ; seed++) {
          const n = seededRng(seed + 7919 * (step + 1))();
          if (n >= from && n < to) return seed;
        }
      };
    });
    await fn(game);
  });

module.exports = {
  'a vein gives 20 crystals a blow, the first unheard, the others heard by their chance; five empty it':
    answers(async game => {
      const r = await game.evaluate(() => {
        const V = FINDS.vein,
          // The vein struck until blow number `step` (from 0), whose dice lie just under or just
          // over its chance; the blows before it are given dice nobody hears.
          blow = (step, heard) => {
            const p = V.heard[step],
              run = meet('vein', 1),
              a = run.mist.ask,
              was = state();
            Object.assign(a, { step, seed: heard ? dice(p - 0.02, p, step) : dice(p, p + 0.02, step) }); // prettier-ignore
            const { danger, odds } = askView(run).answers[0],
              took = askChoose(run, 'strike'),
              now = state();
            return {
              took,
              got: now.crystals - was.crystals,
              hunters: now.after.length,
              // The question is over once they are heard, and after the last blow.
              open: now.step,
              card: [danger, +odds.toFixed(2)],
            };
          },
          out = { quiet: blow(0, false), unheard: [], heard: [] };
        for (const step of [1, 2, 3, 4]) {
          out.unheard.push(blow(step, false));
          out.heard.push(blow(step, true));
        }
        // From end to end, with a seed that nobody hears.
        let seed = 1;
        while (V.heard.some((p, i) => seededRng(seed + 7919 * (i + 1))() < p)) seed++;
        const run = meet('vein', seed),
          from = run.mist.crystals;
        let blows = 0;
        while (run.mist.ask && blows < 9) blows += askChoose(run, 'strike') ? 1 : 9;
        out.all = [blows, run.mist.crystals - from, state().after.length, run.mist.log[0].text];
        return out;
      });
      const each = (open, hunters, odds) => ({ took: true, got: 20, hunters, open, card: [odds < 1, odds] }); // prettier-ignore
      eq(r.quiet, each(1, 0, 1), 'the first blow is never heard');
      eq(
        r.unheard,
        [each(2, 0, 0.8), each(3, 0, 0.65), each(4, 0, 0.5), each(null, 0, 0.35)],
        'dice just over the chance: nobody comes',
      );
      eq(
        r.heard,
        [0.8, 0.65, 0.5, 0.35].map(odds => each(null, 1, odds)),
        'just under it: one hunter, and what they struck is kept',
      );
      eq(r.all.slice(0, 3), [5, 100, 0], 'five blows, a hundred crystals');
      ok(r.all[3].includes('100'), 'and the trip’s page says so: ' + r.all[3]);
    }),

  'after each blow the party waits anew, and to stop costs nothing': answers(async game => {
    const r = await game.evaluate(() => {
      const run = meet('vein', dice(0.9, 1, 1)),
        m = run.mist,
        left = () => Math.round(askView(run).left),
        full = left();
      run.t += 100;
      const waited = left();
      askChoose(run, 'strike');
      const anew = left(),
        was = state();
      askChoose(run, 'stop');
      const now = state(),
        // Left alone without a blow.
        none = meet('vein', 5).mist.crystals;
      askChoose(trip(), 'stop');
      return {
        waits: [full, full - waited, anew],
        kept: [now.crystals - was.crystals, now.after, now.step, now.said.includes('20')],
        none: [m.crystals - none, state().after],
        rest: m.askIn >= ASK.rest * 60,
      };
    });
    eq(r.waits, [120, 100, 120], 'seconds they wait');
    eq(r.kept, [0, [], null, true], 'they walk on with what they have');
    eq(r.none, [0, []], 'or with nothing');
    eq(r.rest, true, 'and the next question is at least six minutes off');
  }),

  'a strongbox is carried, leaving stone first, then wood, ore and herbs, or broken for 20 crystals':
    answers(async game => {
      const r = await game.evaluate(() => {
        const LEFT = ['stone', 'wood', 'ore', 'herbs'],
          // A pack without room, with this much of each in it: what stays behind for the box?
          carry = (goods, last) => {
            const run = meet('box', 77),
              m = run.mist,
              food = m.rations;
            m.boxes = [];
            Object.assign(m, goods);
            const had = loadInfo(run),
              fits = had.weight <= had.capacity;
            m.rations += had.free;
            const took = fits && askChoose(run, 'carry'),
              left = LEFT.map(k => goods[k] - m[k]),
              boxes = m.boxes,
              over = () => loadInfo(run).weight > loadInfo(run).capacity,
              now = over();
            // Two more of the last kind left behind would have been too much again. (Two: herbs and
            // ore weigh 1 for every two.)
            m[last] += 2;
            const then = over();
            m.rations = food;
            return { took, left, boxes, now, then };
          },
          out = {
            stone: carry({ stone: 16, wood: 4, ore: 4, herbs: 4 }, 'stone'),
            wood: carry({ stone: 3, wood: 16, ore: 4, herbs: 4 }, 'wood'),
            herbs: carry({ stone: 2, wood: 2, ore: 4, herbs: 28 }, 'herbs'),
          };
        const run = meet('box', 78);
        run.mist.boxes = [];
        const was = state();
        askChoose(run, 'break');
        const now = state();
        return { ...out, broke: [now.crystals - was.crystals, now.goods, now.after] };
      });
      const carried = left => ({ took: true, left, boxes: [77], now: false, then: true });
      eq(r.stone, carried([12, 0, 0, 0]), 'stone alone, and no more than it takes');
      eq(r.wood, carried([3, 9, 0, 0]), 'all the stone, then wood');
      eq(r.herbs, carried([2, 2, 4, 12]), 'all of the first three, then herbs');
      eq(
        r.broke,
        [20, [0, 0, 0, 0, 0], []],
        'broken: twenty crystals at once, and nothing to carry',
      );
    }),

  'a cold camp: a night’s sleep without a kit, half of the time with hunters in it, or 6 of its wood':
    answers(async game => {
      const r = await game.evaluate(() => {
        const sleep = seed => {
            const run = meet('camp', seed),
              m = run.mist,
              kits = m.kits,
              t = run.t;
            const took = askChoose(run, 'sleep');
            const out = {
              took,
              kits: m.kits - kits,
              nap: Math.round((m.sleepUntil - t) / m.hour),
              bed: [m.camp.x === run.lead.x, m.camp.y === run.lead.y, m.camp.wake === m.sleepUntil],
              // When in the night they come (0 to 1), or null.
              hunt: m.hunt > 1e8 ? null : +((m.hunt - t) / m.nap).toFixed(2),
            };
            return out;
          },
          night = [sleep(dice(0, 0.01)), sleep(dice(0.49, 0.5)), sleep(dice(0.5, 0.51))];
        // Whoever would come sooner still comes sooner.
        const run = meet('camp', dice(0.49, 0.5));
        run.mist.hunt = run.t + 1;
        const soon = run.mist.hunt;
        askChoose(run, 'sleep');
        const sooner = run.mist.hunt === soon;
        // Its wood: all six, or as much as there is room for, for which only stone stays behind.
        const strip = (goods, full) => {
          const run = meet('camp', 9),
            m = run.mist,
            food = m.rations;
          Object.assign(m, goods);
          m.rations += loadInfo(run).free - full;
          const was = { ...m };
          const off = askView(run).answers[1].off,
            took = askChoose(run, 'strip'),
            out = [off, took, m.wood - was.wood, was.stone - m.stone, was.herbs - m.herbs, state().after.length]; // prettier-ignore
          m.rations = food;
          return out;
        };
        const wood = {
          room: strip({}, 20),
          stone: strip({ stone: 40, herbs: 5 }, 0),
          some: strip({ herbs: 5 }, 4),
          none: strip({ herbs: 5 }, 0),
        };
        // Too near the end of the trip there is no night left to sleep.
        const late = meet('camp', 9),
          t = late.t;
        late.t = late.mist.duration - late.mist.nap + 1;
        late.mist.ask.until = late.t + 100;
        const end = [askView(late).answers[0].off, askChoose(late, 'sleep')];
        late.t = t;
        return { night, sooner, wood, end };
      });
      const slept = hunt => ({ took: true, kits: 0, nap: 8, bed: [true, true, true], hunt });
      eq([r.night[0], r.night[2]], [slept(r.night[0].hunt), slept(null)], 'eight hours, no kit');
      ok(r.night[0].hunt >= 0.2 && r.night[0].hunt < 0.22, 'at the soonest a fifth into the night');
      ok(r.night[1].hunt > 0.78 && r.night[1].hunt <= 0.8, 'at the latest a fifth before its end');
      eq(r.sooner, true, 'hunters already on their way are not held up by it');
      eq(r.wood.room, [false, true, 6, 0, 0, 0], 'with room: six wood, and nobody comes');
      eq(r.wood.stone.slice(0, 3), [false, true, 6], 'a full pack leaves stone behind for it');
      ok(r.wood.stone[3] > 0 && r.wood.stone[4] === 0, 'stone, not herbs: ' + r.wood.stone);
      eq(r.wood.some.slice(0, 3), [false, true, 4], 'only what there is room for');
      eq(r.wood.none, [true, false, 0, 0, 0, 0], 'none: it cannot be answered so');
      eq(r.end, [true, false], 'no sleep that would last past the trip’s end');
    }),

  'a sleeping pack: the best creeper brings out 50 crystals, or wakes it and has it after them':
    answers(async game => {
      const r = await game.evaluate(() => {
        const creep = (cls, well) => {
          const run = meet('pack', 1),
            a = run.mist.ask,
            // The three of them as others of the same party would be: a tank, a healer and `cls`.
            u = run.units.find(u => u.beh !== 'tank' && u.beh !== 'healer'),
            real = [u.c.cls, u.beh];
          u.c.cls = cls;
          if (cls === 'Brawler') u.beh = 'melee';
          const card = askView(run).answers[0],
            odds = card.odds;
          a.seed = well ? dice(odds - 0.02, odds) : dice(odds, odds + 0.02);
          const was = state(),
            four = run.gobs.filter(g => g.asleep),
            took = askChoose(run, 'creep'),
            now = state();
          [u.c.cls, u.beh] = real;
          return {
            odds,
            named: card.label.includes(u.name),
            took,
            got: now.crystals - was.crystals,
            awake: four.filter(g => g.aggro).length,
            // Those who woke are after whoever crept in, and nobody sleeps under a spell any more.
            after: four.every(g => !g.aggro || (g.threat.get(u) === 5 && g.threat.size === 1)),
            asleep: four.some(g => 'asleep' in g),
            hurt: four.some(g => g.hp < g.max),
            said: now.said.includes(u.name),
          };
        };
        return {
          well: creep('Assassin', true),
          badly: creep('Assassin', false),
          archer: creep('Archer', true).odds,
          brawler: creep('Brawler', false).odds,
        };
      });
      const all = { odds: 0.9, named: true, took: true, got: 0, awake: 0, after: true, asleep: false, hurt: false, said: true }; // prettier-ignore
      eq(r.well, { ...all, got: 50, awake: 0 }, 'dice just under their chance');
      eq(r.badly, { ...all, got: 0, awake: 4 }, 'just over it');
      eq([r.archer, r.brawler], [0.7, 0.5], 'others creep less well');
    }),

  'or all strike first: each monster loses 3 tenths of its health, and the toughest lies on the 50 crystals':
    answers(async game => {
      const r = await game.evaluate(() => {
        const run = meet('pack', 3),
          four = run.gobs.filter(g => g.asleep);
        four[0].hp = 2; // (one nearly dead already: the first blow kills nobody)
        four[2].max = four[2].hp = four[1].max * 3;
        four[2].crystals = 7;
        const was = four.map(g => g.hp),
          before = state(),
          took = askChoose(run, 'strike'),
          now = state();
        return {
          took,
          lost: four.map((g, i) => +((was[i] - g.hp) / g.max).toFixed(3)),
          left: four[0].hp,
          awake: four.every(g => g.aggro && g.threat.get(run.lead) === 5 && !('asleep' in g)),
          crystals: four.map(g => g.crystals || 0),
          got: now.crystals - before.crystals,
          more: now.carried - before.carried,
          step: now.step,
        };
      });
      eq(r.lost.slice(1), [0.3, 0.3, 0.3], 'share of their health');
      eq(r.left, 1, 'nobody dies of it');
      eq([r.took, r.awake, r.step], [true, true, null], 'all are awake and after the leader');
      eq(r.crystals, [0, 0, 57, 0], 'on the one with the most health left, beside its own');
      eq([r.got, r.more], [0, 50], 'to be won, not given');
    }),

  'no question comes in a fight, in their sleep or at the trip’s very end, and none is answered in one':
    answers(async game => {
      const r = await game.evaluate(() => {
        const run = meet('vein', 5),
          m = run.mist,
          g = run.gobs.find(g => !g.dead && !g.boss),
          lie = () => {
            Object.assign(m, { ask: null, askIn: 0, last: null });
            m.finds = [{ kind: 'vein', x: run.lead.x, y: run.lead.y, day: 0, seed: 5 }];
          },
          comes = () => {
            lie();
            tickFinds(run, 0.05);
            return [!!m.ask, m.finds.length];
          },
          out = { calm: comes() };
        // Answers in a fight: refused, all of them, and nothing is lost by trying.
        g.aggro = true;
        const was = JSON.stringify([state(), m.answered]);
        out.refused = ['strike', 'stop', 'leave'].map(k => askChoose(run, k));
        out.same = JSON.stringify([state(), m.answered]) === was;
        // The question stays while they fight, though the leader is carried far from it.
        const at = run.lead.x;
        run.lead.x += ASK.leave + 50;
        m.auto = false;
        tickFinds(run, 0.05);
        out.stays = !!m.held;
        g.aggro = false;
        tickFinds(run, 0.05);
        out.back = !!m.ask;
        // Led that far from it with nobody after them, it is over.
        run.lead.x += ASK.leave + 50;
        tickFinds(run, 0.05);
        out.walks = !!m.ask;
        run.lead.x = at;
        g.aggro = true;
        out.fight = comes();
        g.aggro = false;
        m.sleepUntil = run.t + 100;
        out.asleep = comes();
        m.sleepUntil = 0;
        const t = run.t;
        run.t = m.duration - ASK.wait * m.hour + 1;
        out.end = comes();
        run.t = m.duration - ASK.wait * m.hour - 1;
        out.before = comes();
        run.t = t;
        // Nor before it is time for one.
        lie();
        m.askIn = 1;
        tickFinds(run, 0.05);
        out.early = !!m.ask;
        return out;
      });
      eq(r.calm, [true, 0], 'else it comes, and is used up');
      eq([r.refused, r.same], [[false, false, false], true], 'no answer in a fight');
      eq(
        [r.stays, r.back, r.walks],
        [true, true, false],
        'it waits for the end of the fight, however far they are',
      );
      eq([r.fight, r.asleep, r.end], Array(3).fill([false, 1]), 'none comes, and the find still lies there'); // prettier-ignore
      eq(
        [r.before, r.early],
        [[true, 0], false],
        'with just the time to wait for an answer one still can',
      );
    }),

  'every strongbox holds one graded piece worth carrying, its own, and opening it moves no other dice':
    answers(async game => {
      const r = await game.evaluate(() => {
        const run = trip(),
          boxes = Array.from({ length: 200 }, (_, i) => 1000 + 37 * i),
          m = run.mist;
        m.boxes = boxes;
        // The game's own dice go on as if no box had been opened.
        const second = open => withDice(5, () => (rand(), open(), rand())),
          same = second(() => openBoxes(run)) === second(() => 0),
          got = openBoxes(run),
          best = run.LS + QUALITY.length;
        // One alone, or in another order: the same piece from the same box.
        m.boxes = [...boxes].reverse();
        const back = openBoxes(run).reverse();
        m.boxes = [];
        const none = openBoxes(run);
        delete m.boxes;
        return {
          n: got.length,
          good: got.every(it => !!it.g && it.p >= best && !!GEAR[it.k] && !!it.n),
          same,
          order: JSON.stringify(back) === JSON.stringify(got),
          kinds: new Set(got.map(it => it.k)).size,
          most: Math.max(...got.map(it => it.p)) - run.LS,
          none: [none, openBoxes(run)],
        };
      });
      eq([r.n, r.good], [200, true], 'one good piece in each');
      eq([r.same, r.order], [true, true], 'settled by the box alone');
      ok(r.kinds > 5, 'of many kinds: ' + r.kinds);
      eq(r.none, [[], []], 'no box, nothing');
    }),
};
