// The notice board's jobs (js/contracts.js): what hangs there, what each choice costs and pays, and
// that only a job done by a party that comes home is paid.
const { withGame, eq, ok } = require('./lib');

/* global job, choose, asks */
// job(kind): a party out in the Mist with that job, standing at its place, with no monster near.
function setup() {
  Object.assign(globalThis, {
    job(kind, more = {}) {
      if (RUN.busy) raidFinish(false);
      raidForget();
      RUN.busy = false;
      delete S.trip;
      S.res.food = 90;
      for (const c of S.champs) {
        delete c.restUntil;
        c.rs = 90;
      }
      const turn = ['hunt', 'relic', 'trade', 'defend'].indexOf(kind);
      S.noticeRoll = Math.max(0, turn);
      fight(1, { region: 'woods', contract: kind });
      byItself(R, false); // (the player leads: the party stays where it is)
      const m = R.mist,
        c = m.contract;
      R.gobs = R.gobs.filter(g => g === c.target);
      R.speed = 1;
      Object.assign(m, { wood: 5, stone: 0, kits: 1, fatigue: 50, crystals: 0, ...more });
      for (const u of R.units) Object.assign(u, { x: c.x, y: c.y, target: null, order: null });
      return c;
    },
    // Takes answer i on the card, if they ask at all (js/finds.js); what it changed.
    choose(i) {
      const m = R.mist,
        look = () => [m.wood, m.stone, m.kits, m.fatigue, m.contract.reward, m.contract.done];
      tickFinds(R, 0.05);
      const a = asks()[i];
      if (a) askChoose(R, a.k);
      return look();
    },
    asks: () => (R.mist.ask?.kind === 'job' ? askView(R).answers : []),
  });
}
const inTown = fn => () =>
  withGame({ seed: 'jobs' }, async game => {
    await game.found(0);
    await game.evaluate(setup);
    await fn(game);
  });

module.exports = {
  'a rescue and two of the four other jobs hang on the board, and pay what the owner set': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const list = (s, region) => board(s, region).map(q => q.kind + ' ' + q.reward);
        const out = [0, 1, 2, 3].map(noticeRoll => list({ noticeRoll }, 'woods').join(', '));
        return {
          woods: out,
          // The other region's board is two further on.
          frost: list({ noticeRoll: 0 }, 'frost').join(', ') === out[2],
          first: list({}, 'woods').join(', ') === out[0],
          // Each scout rescued makes every job pay 25 more, the first two of them.
          scouts: [1, 2, 3].map(scoutsSaved => list({ scoutsSaved }, 'woods')[0]),
          titles: ['woods', 'frost'].map(x => board({}, x)[0].title),
        };
      });
      eq(r, {
        woods: [
          'rescue 100, hunt 150, relic 125',
          'rescue 100, relic 125, trade 100',
          'rescue 100, trade 100, defend 175',
          'rescue 100, defend 175, hunt 150',
        ],
        frost: true,
        first: true,
        scouts: ['rescue 125', 'rescue 150', 'rescue 150'],
        titles: ['The Lost Ranger', 'The Frozen Bell'],
      });
    },
  ),
  'the board changes as a party sets out, never by looking at it': inTown(async game => {
    const r = await game.evaluate(() => {
      const looks = new Set(),
        after = new Set();
      S.noticeRoll = 1;
      for (let i = 0; i < 50; i++) looks.add(JSON.stringify(board(S, 'woods')));
      for (let i = 0; i < 20; i++) {
        job('rescue');
        after.add(S.noticeRoll);
      }
      return [looks.size, after.has(0), [...after].sort()];
    });
    eq(r, [1, false, [1, 2, 3]], 'one look like another; always another board next time');
  }),
  'each choice at a job’s place costs and gives what its button says': inTown(async game => {
    const r = await game.evaluate(() => {
      const out = {},
        names = { rescue: 2, relic: 2, trade: 2, defend: 1 };
      for (const kind in names)
        for (let i = 0; i < names[kind]; i++) {
          job(kind);
          const { label, sub } = jobChoices(R)[i];
          out[label + ' | ' + sub] = choose(i);
        }
      job('hunt');
      choose(0);
      out.hunt = asks().length;
      return out;
    });
    // Wood, stone, camp kits, fatigue, the pay, and whether it is done.
    eq(r, {
      'Bring the scout home | ◆ 100. Everyone tires: +15% fatigue': [5, 0, 1, 65, 100, true],
      'Leave them, take the stone | 4 stone, and only ◆ 25': [5, 4, 1, 50, 25, true],
      'Take the relic | ◆ 125. Two hunters come: hold out for 6s': [5, 0, 1, 50, 125, false],
      'Release its power | Rests everyone: −40% fatigue. Only ◆ 25': [5, 0, 1, 10, 25, true],
      'Trade 3 wood for 6 stone | ◆ 100': [2, 6, 1, 50, 100, true],
      'Show them the way | A camp kit, and only ◆ 25': [5, 0, 2, 50, 25, true],
      'Light the beacon | ◆ 175. Two hunters come: hold out for 12s': [5, 0, 1, 50, 175, false],
      hunt: 0,
    });
  }),
  'a choice is made once, at the place itself, awake, and with room and wood for it': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const out = {},
          // (Asked, and then answered: how many answers there were, and what came of it.)
          none = () => (tickFinds(R, 0.05), asks().length);
        const c = job('rescue');
        for (const u of R.units) u.x = c.x + 81;
        out.far = [none(), ...choose(0)];
        for (const u of R.units) u.x = c.x + 80;
        R.mist.sleepUntil = R.t + 9;
        out.asleep = [none(), ...choose(0)];
        R.mist.sleepUntil = 0;
        out.near = [none(), ...choose(0)];
        out.twice = [none(), ...choose(1)];
        job('trade', { wood: 2 });
        out.poor = [...choose(0), asks()[0].off];
        job('trade', { wood: 5, rations: 999 }); // (a pack with no room left)
        out.full = [...choose(0), ...choose(1)];
        // Nobody grows more tired than tired, or more rested than rested.
        job('rescue', { fatigue: 95 });
        out.most = choose(0)[3];
        job('relic', { fatigue: 30 });
        out.least = choose(1)[3];
        return out;
      });
      const as = [5, 0, 1, 50, 100, false];
      eq(r, {
        far: [0, ...as],
        asleep: [0, ...as],
        near: [2, 5, 0, 1, 65, 100, true],
        twice: [0, 5, 0, 1, 65, 100, true],
        poor: [2, 0, 1, 50, 100, false, true],
        full: [...as, ...as],
        most: 100,
        least: 0,
      });
    },
  ),
  'a relic or beacon must be held, 6 and 12 seconds, by a party that is there and awake': inTown(
    async game => {
      const r = await game.evaluate(() => {
        const out = {};
        for (const kind of ['relic', 'defend']) {
          const c = job(kind);
          choose(0);
          R.gobs = [];
          const whole = c.hold,
            left = (dx, more = {}) => {
              const h = c.hold;
              Object.assign(R.lead, { x: c.x + dx, y: c.y, stance: 'free', home: null, ...more });
              R.dest = more.dest || null;
              R.mist.sleepUntil = more.sleep ? R.t + 9 : 0;
              tickContract(R, 0.5);
              return h - c.hold;
            };
          const anchor = { stance: 'hold', home: { x: c.x + 105, y: c.y } };
          out[kind] = {
            whole,
            near: left(105),
            far: left(106),
            // Whoever was told to hold it may chase someone a little way, until told to go.
            chase: left(225, anchor),
            tooFar: left(226, anchor),
            other: left(150, { stance: 'hold', home: { x: c.x + 106, y: c.y } }),
            leaving: left(150, { ...anchor, dest: { x: 0, y: 0 } }),
            asleep: left(0, { sleep: true }),
          };
          let ticks = 0;
          while (!c.done && ticks < 99) (left(0), ticks++);
          out[kind].ticks = ticks;
        }
        return out;
      });
      const held = { near: 0.5, far: 0, chase: 0.5, tooFar: 0, other: 0, leaving: 0, asleep: 0 };
      eq(r, {
        relic: { whole: 6, ...held, ticks: 10 },
        defend: { whole: 12, ...held, ticks: 22 },
      });
    },
  ),
  'the hunted monster has 1.6 times its health and hits harder, and the job is done when it falls':
    inTown(async game => {
      const r = await game.evaluate(() => {
        S.res.food = 90;
        fight(1, { region: 'woods' });
        const before = new Map(R.gobs.map(g => [g, [g.max, g.atk]]));
        S.noticeRoll = 0;
        startContract(S, R, 'hunt', 'woods');
        const c = R.mist.contract,
          g = c.target,
          [max, atk] = before.get(g),
          others = R.gobs.filter(o => o !== g).every(o => o.max === before.get(o)[0]);
        const stronger = [g.max === Math.ceil(max * 1.6), g.hp === g.max, g.atk / atk, others];
        R.gobs = [g];
        g.x += 40;
        tickContract(R, 0.05);
        const follows = [c.x === g.x, c.done];
        g.dead = true;
        tickContract(R, 0.05);
        return [g.elite, stronger, g.boss || false, follows, c.done];
      });
      eq(r, ['Briarjaw', [true, true, 1.15, true], false, [true, false], true]);
    }),
  'only a job that is done pays, and only a party that comes home': inTown(async game => {
    const r = await game.evaluate(() => {
      const out = {};
      const end = (kind, i, win, done = true) => {
        Object.assign(S, { contractsDone: 0, scoutsSaved: 0, mistRelics: 0 });
        const c = job(kind);
        if (i >= 0) choose(i);
        c.done = done;
        const s = settleContract(S, R, win);
        return [R.mist.crystals, S.contractsDone, S.scoutsSaved, S.mistRelics, !!s];
      };
      out.rescue = end('rescue', 0, true);
      out.salvage = end('rescue', 1, true);
      out.relic = end('relic', 0, true);
      out.release = end('relic', 1, true);
      out.stand = end('defend', 0, true);
      out.hunt = end('hunt', -1, true);
      out.lost = end('rescue', 0, false);
      out.undone = end('defend', 0, true, false);
      delete R.mist.contract;
      out.none = settleContract(S, R, true);
      return out;
    });
    // Crystals; jobs done; scouts rescued; relics; and whether the player is told.
    eq(r, {
      rescue: [100, 1, 1, 0, true],
      salvage: [25, 1, 0, 0, true],
      relic: [125, 1, 0, 1, true],
      release: [25, 1, 0, 0, true],
      stand: [175, 1, 0, 0, true],
      hunt: [150, 1, 0, 0, true],
      lost: [0, 0, 0, 0, true],
      undone: [0, 0, 0, 0, true],
      none: '',
    });
  }),

  'a party on its own goes to its job and leaves the choice to you; a stand once chosen, it keeps':
    inTown(async game => {
      const r = await game.evaluate(() => {
        const c = job('defend', { fatigue: 0 }),
          m = R.mist,
          gap = () => Math.hypot(R.lead.x - c.x, R.lead.y - c.y),
          away = () => {
            const to = { x: c.x, y: c.y + 300 };
            for (const u of R.units)
              Object.assign(u, { ...to, home: { ...to }, hp: u.max, mp: u.mmax });
            R.dest = null;
          },
          walk = secs => {
            for (let i = 0; i < secs * 20; i++) raidStep(0.05);
          };
        R.gobs = [];
        away();
        byItself(R, true);
        m.goal = null;
        for (let i = 0; i < 400 && !c.seen; i++) walk(0.1);
        // (They ask as soon as they see it: js/finds.js.)
        const there = [m.ask?.kind, gap() <= 80, c.done, c.hold || 0];
        // The player chooses to make the stand, and the party is led off: it comes back by itself.
        askChoose(R, asks()[0].k);
        const long = c.hold;
        away();
        for (let i = 0; i < 1200 && !c.done; i++) walk(0.1);
        return { there, long, done: c.done, back: gap() < 105 };
      });
      eq(r.there, ['job', true, false, 0], 'there, and nothing chosen for the player');
      ok(r.long > 0 && r.done && r.back, `the stand is made: ${JSON.stringify(r)}`);
    }),
};
