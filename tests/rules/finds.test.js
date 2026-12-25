// "They found something" (js/finds.js): what the party asks on a trip, what the answers do, how far
// out it goes, and the guild's warning. By the rules alone.
/* global ready, state, meet, KINDS */ // (setOut puts them in the game)
const { withGame, eq, ok } = require('./lib');

// A trip seen from the town, with the world standing still but for what a test adds, and helpers:
// meet(kind, seed) has the party come upon a find of its own; state() is all an answer may change.
const setOut = async (game, pack = {}) => {
  await game.found(2);
  await game.evaluate(pack => {
    const now = Date.now();
    Date.now = () => now;
    S.res.food = S.res.wood = 60;
    startDungeon(1, { fed: 7, ...pack });
    tripLeave();
    const on = (name, v) => (globalThis[name] = v);
    on('KINDS', ['vein', 'box', 'camp', 'pack']);
    on('ready', () => {
      const r = trip();
      for (const g of r.gobs) Object.assign(g, { aggro: false, hunting: false, returning: false });
      Object.assign(r.mist, {
        ask: null,
        last: null,
        askIn: 0,
        sleepUntil: 0,
        hunt: 1e9,
        rollAt: 1e9,
      });
      return r;
    });
    on('meet', (kind, seed) => {
      const r = ready(),
        m = r.mist;
      // (Tired, and with room in the pack: else they would not ask about a camp or a box.)
      Object.assign(m, { fatigue: 60, wood: 0, stone: 0, herbs: 0, ore: 0 });
      m.boxes = (m.boxes || []).slice(0, 1);
      m.camp = null;
      const f = { kind, x: r.lead.x, y: r.lead.y, day: 0, seed };
      if (kind === 'pack') {
        // Four of one camp, whole and at their posts, with the party just out of their sight.
        const four = r.gobs.filter(g => g.camp === 1 && !g.boss).slice(0, 4),
          k = r.map.camps[1];
        r.gobs.filter(g => g.camp === 1 && !four.includes(g)).forEach(g => (g.dead = true));
        four.forEach((g, i) => {
          Object.assign(g, { pack: 0, dead: false, hp: g.max, x: k.x + 20 * i, y: k.y });
          Object.assign(g, { hx: g.x, hy: g.y, crystals: 0 });
          g.threat.clear();
        });
        Object.assign(f, { camp: 1, x: k.x, y: k.y });
        m.finds = [f];
        for (const u of r.units) Object.assign(u, { x: k.x, y: k.y + 400 });
        const at = findsNow(r)[0];
        for (const u of r.units) Object.assign(u, { x: at.x, y: at.y });
      }
      m.finds = [f];
      tickFinds(r, 0.05);
      if (m.ask?.kind !== kind) throw Error('no question about ' + kind);
      return r;
    });
    on('state', () => {
      const r = trip(),
        m = r.mist;
      return {
        crystals: m.crystals,
        carried: Math.round(r.gobs.reduce((n, g) => n + (g.dead ? 0 : g.crystals || 0), 0)),
        goods: [m.wood, m.stone, m.herbs, m.ore, (m.boxes || []).length],
        after: r.gobs.filter(g => g.aggro && !g.dead).map(g => r.gobs.indexOf(g)),
        asleep: Math.round(m.sleepUntil),
        hunt: Math.round(m.hunt),
        step: m.ask?.step ?? null,
        said: m.log[0].text,
      };
    });
  }, pack);
};

module.exports = {
  'a sleeping pack is asked about only from out of its sight, and never from off the land': () =>
    withGame({ seed: 'edge' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const r = meet('pack', 5),
          m = r.mist,
          four = r.gobs.filter(g => g.asleep),
          // The question again, with the party below the pack, the pack this far from the land's edge.
          ask = (edge, off, ahead = 0) => {
            Object.assign(m, { ask: null, last: null, askIn: 0 });
            const y = r.map.h - edge;
            for (const g of four) Object.assign(g, { y, hy: y, aggro: false });
            const c = { x: four[0].x + 30, y };
            m.finds = [{ kind: 'pack', camp: 1, ...c, day: 0, seed: 5 }];
            for (const u of r.units) Object.assign(u, { x: c.x, y: y + off });
            const there = findsNow(r).length;
            r.units.find(u => u !== r.lead).y -= ahead;
            tickFinds(r, 0.05);
            return [there, !!m.ask];
          };
        return {
          clear: ask(700, 230),
          near: ask(700, 165),
          ahead: ask(700, 230, 110),
          edge: ask(180, 170),
        };
      });
      eq(r.clear, [1, true], 'from where they should stand');
      eq(r.near, [1, true], 'a little nearer, still out of sight');
      eq(r.ahead, [1, false], 'one of them has run ahead into its sight');
      eq(r.edge, [0, false], 'the place to ask from lies off the land');
    }),

  'the finds are dealt as they set out: some for every day and every part of the land': () =>
    withGame({ seed: 'dealt' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const { finds } = trip().mist,
          { h, w } = trip().map,
          zones = {};
        for (const f of finds) {
          const k = f.day + ':' + Math.min(3, Math.floor((h - f.y) / (h / 4)));
          zones[k] = (zones[k] || 0) + 1;
        }
        return {
          all: finds.length === TRIP.days * 4 * ASK.each,
          zones: Object.keys(zones).length,
          kinds: KINDS.every(k => finds.some(f => f.kind === k)),
          inside: finds.every(f => f.x > 0 && f.x < w && f.y > 0 && f.y < h),
          // Nobody waits for an answer within sight of a monster's post.
          clear: finds.every(
            f =>
              f.kind === 'pack' ||
              trip().gobs.every(g => Math.hypot(g.hx - f.x, g.hy - f.y) > RAID.aggroR + 50),
          ),
        };
      });
      eq(r, { all: true, zones: 28, kinds: true, inside: true, clear: true }, 'dealt');
      // And so with any dice: where a part of the land is crowded, the freest spot tried is taken.
      // (The last one tried used to be, at times a few steps from a post.)
      const near = await game.evaluate(() => {
        const r = trip(),
          near = [];
        for (let i = 1; i <= 400; i++) {
          withDice(i, () => dealFinds(r));
          for (const f of r.mist.finds)
            if (f.kind !== 'pack')
              for (const g of r.gobs) {
                const d = Math.hypot(g.hx - f.x, g.hy - f.y);
                if (d <= RAID.aggroR + 50) near.push([i, f.kind, f.day, Math.round(d)]);
              }
        }
        return near.slice(0, 5);
      });
      eq(near, [], 'dealt 400 times over, none within sight of a post');
    }),

  'a party left alone asks a few times a day, never twice within five minutes, and walks on': () =>
    withGame({ seed: 'alone' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        // (Nobody can fall: this is about the questions.)
        const run = trip(),
          m = run.mist,
          asked = [];
        let play = 0,
          was = null;
        for (const u of run.units) u.max = u.hp = 1e6;
        while (play < 1.2 * 3600 && trip()) {
          S.wt += 5000 * CLOCK.speed;
          play += 5;
          do tripTick();
          while (trip() && m.owed > 0.1);
          if (m.ask && m.ask !== was) asked.push({ from: play, to: play });
          if (m.ask) asked.at(-1).to = play;
          was = m.ask;
        }
        return { asked, days: hoursOut(run) / 24, answered: m.answered || 0, over: !trip() };
      });
      const apart = r.asked.slice(1).map((a, i) => a.from - r.asked[i].from),
        a_day = r.asked.length / r.days,
        waits = r.asked.slice(0, -1).map(a => a.to - a.from);
      ok(!r.over && r.answered === 0, 'they are out, and nobody answered');
      ok(a_day > 2 && a_day < 5, 'times a day: ' + a_day);
      ok(Math.min(...apart) >= 300, 'seconds apart: ' + apart);
      ok(
        waits.every(w => w <= 310),
        'they wait five minutes at most: ' + waits,
      );
    }),

  'what the card and the guild promise is what happens': () =>
    withGame({ seed: 'promise' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const out = {};
        // The strongbox names everything that has to stay behind, and nothing else does.
        const r = meet('box', 5),
          m = r.mist,
          goods = () => LEFT.map(k => m[k]);
        const LEFT = ['stone', 'wood', 'ore', 'herbs'];
        Object.assign(m, { stone: 2, wood: 1, ore: 0, herbs: 0 });
        while (loadInfo(r).free > 0) m.herbs++;
        const was = goods(),
          said = askView(r).answers[0].sub;
        askChoose(r, 'carry');
        out.box = LEFT.map((k, i) => {
          const n = was[i] - m[k];
          return n > 0 ? said.includes(`${n} ${k}`) : !said.includes(k);
        });
        out.herbs = was[3] > m.herbs;
        // The job: "again tomorrow" only when there is one, and never sooner by themselves.
        const L = r.lead,
          job = () => {
            m.contract = { ...board(S, 'woods')[0], x: L.x, y: L.y };
            Object.assign(m, { ask: null, askIn: 0, finds: [], auto: true });
            tickFinds(r, 0.05);
            askChoose(r, 'leave');
            return m.log[0].text;
          };
        out.again = /tomorrow/.test(job());
        Object.assign(m, { askIn: 0 });
        m.contract.asked = false;
        tickFinds(r, 0.05);
        out.soon = !!m.ask;
        const t = r.t;
        r.t = m.duration - 5 * m.hour;
        out.last = /tomorrow/.test(job());
        r.t = t;
        // Nobody left alive to ask.
        meet('pack', 5);
        for (const u of r.units) u.dead = true;
        out.nobody = askView(r);
        // Without food for the whole trip it is never "Safe", however strong they are.
        const strong = S.champs.map(c => ({ ...c, star: 6 }));
        out.food = [7, 6, 5, 1].map(fed => tripOdds(strong, 'near', fed).k);
        return out;
      });
      eq(
        r,
        {
          box: [true, true, true, true],
          herbs: true,
          again: true,
          soon: false,
          last: false,
          nobody: null,
          food: ['safe', 'risky', 'doomed', 'doomed'],
        },
        'the words',
      );
    }),

  'closing the game over an open card brings back the same card with the same outcome': () =>
    withGame({ seed: 'same' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const out = [],
          drawn = new Set();
        for (const kind of KINDS)
          for (let seed = 1; seed <= 12; seed++) {
            const answers = askView(meet(kind, seed))
              .answers.filter(a => !a.off)
              .map(a => a.k);
            save();
            const kept = localStorage.getItem('skyhold'),
              card = JSON.stringify(askView(trip()));
            for (const k of answers) {
              const ends = [1, 2].map(() => {
                setS(JSON.parse(kept));
                recoverMist();
                rand(); // (the game's own dice have moved on)
                const back = JSON.stringify(askView(trip())) === card;
                // A vein is struck to its end.
                for (let i = 0; i < 9 && trip().mist.ask; i++)
                  if (!askChoose(trip(), k)) return [back, 'no answer'];
                return [back, state()];
              });
              if (!ends[0][0] || JSON.stringify(ends[0]) !== JSON.stringify(ends[1]))
                out.push([kind, seed, k, ends]);
              drawn.add(kind + k + ends[0][1].after.length);
            }
          }
        return { out, drawn: [...drawn] };
      });
      eq(r.out, [], 'a card or an outcome that changed');
      // (And there was something to change: a creeper is lucky with one seed and not with another.)
      ok(
        r.drawn.includes('packcreep0') && r.drawn.includes('packcreep4'),
        'both outcomes seen: ' + r.drawn,
      );
    }),

  'they ask only where there is a choice, and not about the same thing twice running': () =>
    withGame({ seed: 'choice' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const run = ready(),
          m = run.mist,
          lie = kind => (m.finds = [{ kind, x: run.lead.x, y: run.lead.y, day: 0, seed: 5 }]),
          near = () => findsNow(run).length,
          out = {};
        Object.assign(m, { fatigue: 60, wood: 0, stone: 0, herbs: 0, ore: 0, boxes: [] });
        lie('box');
        out.box = near();
        m.boxes = Array(9).fill(1);
        out.boxFull = near();
        m.boxes = [];
        m.herbs = 500;
        lie('camp');
        out.campFull = near();
        m.herbs = 0;
        out.camp = near();
        m.fatigue = 10;
        out.rested = near();
        lie('vein');
        m.last = 'vein';
        out.again = near();
        m.askIn = -ASK.same * 60;
        out.later = near();
        return out;
      });
      eq(
        r,
        { box: 1, boxFull: 0, campFull: 0, camp: 1, rested: 0, again: 0, later: 1 },
        'finds they could ask about',
      );
    }),

  'only an answer the card calls dangerous can bring a fight': () =>
    withGame({ seed: 'danger' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const wrong = [],
          fought = new Set();
        for (const kind of KINDS)
          for (let seed = 1; seed <= 25; seed++)
            for (const k of [...askView(meet(kind, seed)).answers.map(a => a.k), 'leave']) {
              const run = meet(kind, seed);
              for (let i = 0; i < 9 && run.mist.ask; i++) {
                const { danger } = askView(run).answers.find(a => a.k === k) || {};
                askChoose(run, k);
                const s = state(),
                  fight = s.after.length > 0 || s.hunt < 1e8;
                if (fight && !danger) wrong.push([kind, seed, k]);
                if (fight) fought.add(kind + ' ' + k);
              }
            }
        // And the job's.
        for (const kind of ['rescue', 'relic', 'trade', 'defend']) {
          const all = kind === 'defend' ? 1 : 2;
          for (let i = 0; i < all; i++) {
            const run = ready(),
              m = run.mist;
            Object.assign(m, { wood: 3, stone: 0, herbs: 0, ore: 0, boxes: [], finds: [] });
            m.contract = { kind, title: 'x', x: run.lead.x, y: run.lead.y, reward: 100 };
            tickFinds(run, 0.05);
            const q = askView(run).answers[i];
            if (!askChoose(run, q.k)) wrong.push([kind, q.k, 'not taken']);
            if (state().after.length && !q.danger) wrong.push([kind, q.k]);
            if (state().after.length) fought.add(kind + ' ' + q.k);
          }
        }
        return [wrong, [...fought].sort()];
      });
      eq(r[0], [], 'a safe answer that was not');
      eq(
        r[1],
        ['camp sleep', 'defend stand', 'pack creep', 'pack strike', 'relic recover', 'vein strike'],
        'the dangerous ones',
      );
    }),

  'a strongbox weighs on them and opens only at home, with one good piece': () =>
    withGame({ seed: 'box' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const run = meet('box', 77),
          m = run.mist,
          out = {};
        // A full pack: stone stays behind for it, and the food does not.
        const food = m.rations;
        m.stone += loadInfo(run).free;
        const full = loadInfo(run).weight;
        out.took = askChoose(run, 'carry');
        out.weight = loadInfo(run).weight - full;
        out.food = m.rations === food;
        out.carries = m.boxes.length;
        const [it] = openBoxes(run);
        out.good = !!it.g && it.p >= run.LS + QUALITY.length;
        out.same = JSON.stringify(openBoxes(run)) === JSON.stringify([it]);
        // With nothing left to put down, it cannot be carried.
        meet('box', 78);
        Object.assign(m, { stone: 0, wood: 0, herbs: 0, ore: 0 });
        m.rations += loadInfo(run).free;
        out.off = askView(run).answers[0].off;
        out.refused = askChoose(run, 'carry');
        askChoose(run, 'leave');
        m.rations = food;
        const had = (S.stash || []).length;
        run.t = m.duration;
        S.wt += 1e5;
        tripTick();
        out.home = S.tripReport.win;
        out.stash = S.stash.slice(had).some(x => JSON.stringify(x) === JSON.stringify(it));
        return out;
      });
      const want = { took: true, weight: 0, food: true, carries: 1, good: true, same: true };
      eq(r, { ...want, off: true, refused: false, home: true, stash: true }, 'the box');
    }),

  'told to stay near, they pick nothing further out, and walk back if they are': () =>
    withGame({ seed: 'near' }, async game => {
      await setOut(game, { far: 'near' });
      const r = await game.evaluate(() => {
        const run = trip(),
          edge = run.map.h * (1 - HOWFAR.near),
          goals = [];
        // Everywhere they could be, whatever there is to do.
        for (let i = 0; i < 60; i++) {
          ready();
          for (const u of run.units) Object.assign(u, { x: 200 + 25 * i, y: 300 + 30 * i });
          const o = nextGoal(run);
          if (o) goals.push(o.y);
        }
        const near = [goals.length > 20, goals.every(y => y >= edge)];
        const was = [howFar(run)];
        setFar(run, 'far');
        was.push(howFar(run), nextGoal(run) !== null);
        setFar(run, 'nonsense');
        was.push(howFar(run));
        return [...near, ...was];
      });
      eq(r, [true, true, 'near', 'far', true, 'far'], 'how far out');
    }),

  'a trip from before the finds goes on as it was: to the far edge, and nobody asks': () =>
    withGame({ seed: 'before' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const m = trip().mist;
        for (const k of ['finds', 'far', 'askIn', 'boxes', 'met', 'ask']) delete m[k];
        save();
        const s = JSON.parse(localStorage.getItem('skyhold'));
        s.v = 6;
        localStorage.setItem('skyhold', JSON.stringify(s));
        setS(load());
        recoverMist();
        const run = trip();
        for (const u of run.units) u.max = u.hp = 1e6;
        for (let i = 0; i < 30; i++) {
          S.wt += 60000 * CLOCK.speed;
          do tripTick();
          while (trip() && run.mist.owed > 0.1);
        }
        return [S.v === SAVE_V, howFar(run), run.mist.met || 0, run.t > 1700, run.killed > 5];
      });
      eq(r, [true, 'far', 0, true, true], 'an older trip');
    }),

  'the job’s question waits a day when nobody answers, and is answered without going back': () =>
    withGame({ seed: 'job' }, async game => {
      await setOut(game, { contract: 'rescue' });
      const r = await game.evaluate(() => {
        const run = ready(),
          m = run.mist,
          c = m.contract,
          out = [jobWaits(run)];
        m.finds = [];
        for (const g of run.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
        for (const u of run.units) Object.assign(u, { x: c.x, y: c.y });
        tickFinds(run, 0.05);
        out.push(m.ask.kind, askView(run).title === c.title);
        run.t = m.ask.until;
        tickFinds(run, 0.05);
        // Not again at once; tomorrow, yes.
        m.askIn = 0;
        out.push(m.ask, jobWaits(run), c.done);
        run.t += 24 * m.hour;
        out.push(jobWaits(run));
        c.asked = false;
        tickFinds(run, 0.05);
        out.push(askChoose(run, 'escort'), c.done, c.action, jobWaits(run));
        return out;
      });
      eq(
        r,
        [true, 'job', true, null, false, false, true, true, true, 'escort', false],
        'the job’s question',
      );
    }),

  'a night’s wake-ups are one line of the trip’s page, and the next night has its own': () =>
    withGame({ seed: 'woken' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const run = trip(),
          m = run.mist,
          lines = () => m.log.filter(x => x.woke).map(x => x.woke);
        m.log = [];
        for (const h of [14, 15, 18]) {
          run.t = h * m.hour;
          noteWoken(run);
          note(run, 'x' + h);
        }
        const first = lines();
        run.t = 39 * m.hour;
        noteWoken(run);
        return [first, lines(), m.log.length, m.log.at(-1).text.includes('3')];
      });
      eq(r, [[3], [1, 3], 5, true], 'lines');
    }),

  'the guild’s warning: weak parties fare worse, and the nearer the safer': () =>
    withGame({ seed: 'odds' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const team = (star, n = 3) =>
            [['tank'], ['healer'], ['damage', 'Assassin']].slice(0, n).map(([role, cls]) => {
              const c = { name: newName(), role, star, tier: 1, v: 1 };
              if (cls) c.cls = cls;
              addCls(c);
              ensureInv(c);
              return c;
            }),
          k = (t, far) => tripOdds(t, far).k,
          p = (t, far) => tripOdds(t, far).p,
          [one, two, three] = [team(1), team(2), team(3)];
        return {
          pair: k(team(1, 2), 'far'),
          weak: k(one, 'far'),
          strong: k(three, 'far'),
          stars: p(one, 'far') > p(two, 'far') && p(two, 'far') > p(three, 'far'),
          nearer: p(one, 'near') < p(one, 'half') && p(one, 'half') < p(one, 'far'),
        };
      });
      eq(
        r,
        { pair: 'doomed', weak: 'doomed', strong: 'safe', stars: true, nearer: true },
        'the warning',
      );
    }),

  'a first trip and a party of only 1 star start halfway out, others at the far edge': () =>
    withGame({ seed: 'start' }, async game => {
      const r = await game.evaluate(() => {
        const go = (stars, tripsHome) => {
          const f = farStart({ champs: stars.map(star => ({ star })), tripsHome });
          return f.far + ' ' + f.why;
        };
        return [go([4, 1, 1]), go([3, 3, 3], 0), go([1, 1, 1], 5), go([2, 1, 1], 1), go([], 1)];
      });
      eq(r, ['half first', 'half first', 'half weak', 'far ', 'far '], 'where they start');
    }),
};
