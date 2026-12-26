// When and where the party asks about what it finds (js/finds.js): the first question, the time
// between two, the place they stop at, and the job's place. What the answers bring:
// findanswers.test.js; what else a find needs: finds.test.js.
/* global ready, meet, KINDS -- put in the game by findstage.js */
const { withGame, eq, ok } = require('./lib'),
  { setOut } = require('./findstage');

const out = fn => () =>
  withGame({ seed: 'times' }, async game => {
    await setOut(game);
    await fn(game);
  });

module.exports = {
  'the first question comes 4 to 8 minutes after they set out, the next 13 to 17 after the last':
    out(async game => {
      const r = await game.evaluate(() => {
        const run = trip(),
          m = run.mist,
          kept = [m.finds, m.askIn],
          first = [],
          again = [];
        for (let seed = 1; seed <= 200; seed++) {
          withDice(seed, () => dealFinds(run));
          first.push(m.askIn / 60);
        }
        [m.finds, m.askIn] = kept;
        for (let seed = 1; seed <= 200; seed++) {
          meet('vein', seed);
          const next = m.askIn / 60;
          // (Walking on at once does not bring the next one sooner.)
          askChoose(run, 'leave');
          again.push(m.askIn / 60 === next ? next : -1);
        }
        const span = l => [Math.min(...l), Math.max(...l)];
        // How many they have met, for the trip's own count.
        m.met = 0;
        meet('vein', 5);
        meet('box', 5);
        return { first: span(first), again: span(again), met: m.met };
      });
      const within = ([a, b], least, most, what) =>
        ok(a >= least && a < least + 0.3 && b <= most && b > most - 0.3, `${what}: ${a} to ${b}`);
      within(r.first, 4, 8, 'minutes to the first');
      within(r.again, 13, 17, 'minutes to the next');
      eq(r.met, 2, 'questions met');
    }),

  'they stop on their own side of a sleeping pack, 200 from the nearest of it, from wherever they come':
    out(async game => {
      const r = await game.evaluate(() => {
        const run = meet('pack', 5),
          m = run.mist,
          four = run.gobs.filter(g => g.asleep),
          mid = { x: four.reduce((n, g) => n + g.x, 0) / 4, y: four.reduce((n, g) => n + g.y, 0) / 4 }, // prettier-ignore
          at = [];
        // (In the middle of the land, so that every side of it is on the land.)
        const dx = run.map.w / 2 - mid.x,
          dy = run.map.h / 2 - mid.y;
        for (const g of four) Object.assign(g, { x: g.x + dx, y: g.y + dy, hx: g.x + dx, hy: g.y + dy }); // prettier-ignore
        const c = { x: run.map.w / 2, y: run.map.h / 2 };
        for (let a = 0; a < 6.28; a += 0.4) {
          Object.assign(m, { ask: null, last: null, askIn: 0 });
          m.finds = [{ kind: 'pack', camp: 1, ...c, day: 0, seed: 5 }];
          const side = Math.min(run.map.w / 2 - 60, 380);
          for (const u of run.units) Object.assign(u, { x: c.x + Math.cos(a) * side, y: c.y + Math.sin(a) * side }); // prettier-ignore
          const p = findsNow(run)[0];
          if (!p) continue;
          at.push([
            Math.min(...four.map(g => Math.hypot(g.x - p.x, g.y - p.y))),
            Math.atan2(Math.sin(Math.atan2(p.y - c.y, p.x - c.x) - a), Math.cos(Math.atan2(p.y - c.y, p.x - c.x) - a)), // prettier-ignore
          ]);
        }
        return { at, sight: RAID.aggroR };
      });
      ok(r.at.length > 8, 'places tried: ' + r.at.length);
      for (const [far, turn] of r.at) {
        ok(far >= 199.9 && far < 262, `${far.toFixed(0)} from the nearest`);
        ok(far > r.sight, 'out of its sight');
        ok(Math.abs(turn) < 0.01, `on the side they come from (${turn.toFixed(2)})`);
      }
    }),

  'a pack is no find while one of it is up, on its way back, hunting, or the monster of the job':
    out(async game => {
      const r = await game.evaluate(() => {
        const run = meet('pack', 5),
          m = run.mist,
          four = run.gobs.filter(g => g.asleep),
          f = { kind: 'pack', camp: 1, x: four[0].x, y: four[0].y, day: 0, seed: 5 },
          open = () => {
            Object.assign(m, { ask: null, last: null, askIn: 0, finds: [f] });
            return findsNow(run).length;
          },
          one = more => {
            const was = { aggro: false, hunting: false, returning: false, elite: undefined };
            Object.assign(four[2], was, more);
            const n = open();
            Object.assign(four[2], was);
            return n;
          };
        const out = {
          asleep: open(),
          up: one({ aggro: true }),
          back: one({ returning: true }),
          hunts: one({ hunting: true }),
          job: one({ elite: 'The one with the horn' }),
        };
        // Two are the least worth creeping up to; one alone is not.
        four[0].dead = four[1].dead = true;
        out.two = open();
        four[2].dead = true;
        out.one = open();
        return out;
      });
      eq(r, { asleep: 1, up: 0, back: 0, hunts: 0, job: 0, two: 1, one: 0 }, 'packs to ask about');
    }),

  'led away from the job’s place and back, they ask about it again at once; standing there, they do not':
    out(async game => {
      const r = await game.evaluate(() => {
        const run = ready(),
          m = run.mist,
          L = run.lead,
          at = { x: L.x, y: L.y },
          tick = () => {
            m.askIn = 1e4; // (no time for any other question)
            tickFinds(run, 0.05);
            return m.ask?.kind || '';
          };
        m.finds = [];
        m.auto = false; // (the player leads)
        m.contract = { ...board(S, 'woods')[0], ...at };
        const first = tick();
        askChoose(run, 'leave');
        const stands = [tick(), tick()];
        L.x = at.x + 120;
        const near = [tick(), ((L.x = at.x), tick())];
        L.x = at.x + 200;
        const far = tick();
        L.x = at.x;
        const back = tick();
        askChoose(run, 'escort');
        L.x = at.x + 200;
        tick();
        L.x = at.x;
        return { first, stands, near, far, back, done: tick() };
      });
      eq(r.first, 'job', 'there for the first time');
      eq([r.stands, r.near, r.far], [['', ''], ['', ''], ''], 'not again while they are near it');
      eq(r.back, 'job', 'back from further off');
      eq(r.done, '', 'and never once it is answered');
    }),

  'told how far to go, they say so once, think anew, and a trip that is over listens no more': out(
    async game => {
      const r = await game.evaluate(() => {
        const run = trip(),
          m = run.mist,
          tell = far => {
            Object.assign(m, { goal: { x: 1, y: 1 }, think: 9, auto: true });
            run.dest = { x: 1, y: 1 };
            const n = m.log.length;
            setFar(run, far);
            return [howFar(run), m.log.length - n, m.goal === null, run.dest === null];
          },
          out = { near: tell('near'), again: tell('near'), half: tell('half') };
        out.said = m.log[0].text === t('far.told.half');
        out.kept = JSON.parse(localStorage.getItem('skyhold')).mistRun ? 'kept' : 'not kept';
        // Led by the player, the way they walk now stays as it is.
        m.auto = false;
        run.dest = { x: 5, y: 5 };
        setFar(run, 'far');
        out.led = run.dest?.x;
        run.over = true;
        setFar(run, 'near');
        out.over = howFar(run);
        run.over = false;
        setFar(null, 'near');
        return out;
      });
      eq(
        r,
        {
          near: ['near', 1, true, true],
          again: ['near', 0, false, false],
          half: ['half', 1, true, true],
          said: true,
          kept: 'kept',
          led: 5,
          over: 'far',
        },
        'how far, lines on the trip’s page, a new goal, a new way',
      );
    },
  ),

  'a find of a later day is not met before that day has come': out(async game => {
    const r = await game.evaluate(() => {
      const run = ready(),
        m = run.mist,
        was = run.t,
        at = hours => {
          run.t = hours * m.hour;
          return findsNow(run).length;
        };
      m.finds = [{ kind: 'vein', x: run.lead.x, y: run.lead.y, day: 2, seed: 5 }];
      const n = [at(0), at(47.9), at(48.1)];
      run.t = was;
      return n;
    });
    eq(r, [0, 0, 1], 'at once, just before the third day, and on it');
  }),

  'the card says what they met, how long they wait, and the true chance of being heard': out(
    async game => {
      const r = await game.evaluate(() => {
        const seen = KINDS.map(kind => {
          const run = meet(kind, 5),
            v = askView(run);
          return {
            kind: v.kind === kind,
            line: run.mist.log[0].text === t('find.met.' + kind, { title: run.mist.contract?.title || '' }), // prettier-ignore
            title: v.title === t('find.title.' + kind),
            wait: v.left > 0 && Math.abs(v.left - v.wait) < 0.2,
          };
        });
        // The vein, blow after blow: the chance in words is the chance they are not heard by.
        const run = meet('vein', 5),
          said = [];
        for (let step = 1; step < FINDS.vein.heard.length; step++) {
          run.mist.ask.step = step;
          const a = askView(run).answers[0];
          said.push([a.sub.includes(t('find.odds', { n: Math.round(FINDS.vein.heard[step] * 10) })), +(1 - a.odds).toFixed(6) === FINDS.vein.heard[step], a.danger]); // prettier-ignore
        }
        run.mist.ask.step = 0;
        const first = askView(run).answers[0];
        return { seen, said, first: [first.odds, first.danger], hours: ASK.wait };
      });
      for (const x of r.seen)
        eq(x, { kind: true, line: true, title: true, wait: true }, 'the card and the trip’s page');
      ok(r.said.length > 2 && r.said.flat().every(Boolean), 'chances: ' + JSON.stringify(r.said));
      eq(r.first, [1, false], 'the first blow is never heard');
    },
  ),

  'the job’s question unanswered is asked again, and the last time they choose the careful way':
    out(async game => {
      const r = await game.evaluate(() => {
        const run = ready(),
          m = run.mist,
          L = run.lead,
          was = run.t,
          pass = left => {
            Object.assign(m, { finds: [], ask: null, auto: false, met: 0, askIn: 0 });
            m.contract = { ...board(S, 'woods')[0], x: L.x, y: L.y };
            run.t = m.duration - left * m.hour;
            tickFinds(run, 0.05);
            if (m.ask?.kind !== 'job') return 'not asked';
            run.t = m.ask.until;
            tickFinds(run, 0.05);
            if (m.contract.done) return m.contract.action;
            const line = m.log[0].text,
              title = m.contract.title;
            return ['last', 'job'].find(k => line === t('find.passed.' + k, { title })) || line;
          },
          // (Asked again after a while, they need the time to wait for an answer once more.)
          need = ASK.jobAgain + 2 * ASK.wait,
          out = [pass(need + 0.5), pass(need - 0.5)];
        run.t = was;
        return out;
      });
      eq(r, ['job', 'escort'], 'with time for another question, and without');
    }),

  'they can carry more than one strongbox home': out(async game => {
    const r = await game.evaluate(() => {
      trip().mist.boxes = [];
      for (const seed of [5, 6]) askChoose(meet('box', seed), 'carry');
      return { boxes: trip().mist.boxes, pieces: openBoxes(trip()).length };
    });
    eq(r, { boxes: [5, 6], pieces: 2 }, 'strongboxes');
  }),
};
