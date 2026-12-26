// What becomes of a party's question while nobody answers it (js/findwait.js): the careful answer
// they take by themselves, and a fight that puts the question away until it is over.
/* global meet, state, KINDS -- put in the game by findstage.js */
const { withGame, eq, ok } = require('./lib'),
  { setOut } = require('./findstage');

const out = fn => () =>
  withGame({ seed: 'waits' }, async game => {
    await setOut(game);
    await fn(game);
  });

module.exports = {
  'unanswered, they take the careful answer of every find by themselves, and give nothing away':
    out(async game => {
      const r = await game.evaluate(() =>
        Object.fromEntries(
          KINDS.map(kind => {
            const run = meet(kind, 5),
              m = run.mist,
              was = state();
            m.answered = 0;
            m.log = [];
            run.t = m.ask.until - 1;
            tickFinds(run, 0.05);
            const early = !m.ask;
            run.t = m.ask.until;
            tickFinds(run, 0.05);
            const now = state();
            return [
              kind,
              {
                early,
                open: !!(m.ask || m.held),
                counted: m.answered,
                after: now.after.length,
                crystals: now.crystals - was.crystals,
                food: now.food - was.food,
                wood: now.goods[0] - was.goods[0],
                boxes: now.goods[4] - was.goods[4],
                thick: m.thick > run.t,
                round: !!m.round,
                told: m.log.some(x => x.text === t('find.own')),
              },
            ];
          }),
        ),
      );
      const usual = {
          early: false,
          open: false,
          counted: 0,
          after: 0,
          crystals: 0,
          food: 0,
          wood: 0,
          boxes: 0,
          thick: false,
          round: false,
          told: true,
        },
        want = {
          vein: { crystals: 20 }, // the one blow that is never heard
          box: { boxes: 1 },
          camp: { wood: 6 },
          pack: { told: false }, // both answers are dangerous: they walk on
          traveler: {},
          stone: {},
          thick: { round: true },
        };
      for (const kind in want) eq(r[kind], { ...usual, ...want[kind] }, kind);
      eq(Object.keys(r).sort(), Object.keys(want).sort(), 'every kind of find');
    }),

  'what cannot be done or is dangerous they never choose, and a vein already begun they leave': out(
    async game => {
      const r = await game.evaluate(() => {
        // No room for the strongbox: they break it open.
        const run = meet('box', 5),
          m = run.mist,
          went = () => {
            run.t = m.ask.until;
            tickFinds(run, 0.05);
          };
        m.boxes = Array.from({ length: 40 }, (_, i) => i);
        const had = m.crystals;
        went();
        const box = [m.boxes.length, m.crystals - had];
        // The player struck once and was called away: they do not strike again.
        meet('vein', 5);
        askChoose(run, 'strike');
        const struck = m.crystals;
        went();
        return { box, vein: [m.crystals - struck, state().after.length, !!m.ask] };
      });
      eq(r, { box: [40, 20], vein: [0, 0, false] }, 'their own choice');
    },
  ),

  'a fight puts the question away, and the same one is back after it with the whole wait anew': out(
    async game => {
      const r = await game.evaluate(() => {
        const run = meet('vein', 5),
          m = run.mist,
          g = run.gobs.find(g => !g.dead && !g.boss),
          tick = () => tickFinds(run, 0.05);
        askChoose(run, 'strike');
        const card = v => JSON.stringify([v.kind, v.title, v.text, v.answers, v.step]),
          was = [card(askView(run)), m.crystals, m.log.length, m.met];
        run.t += 100;
        g.aggro = true;
        tick();
        const out = { away: [m.ask, askView(run), askChoose(run, 'strike')] };
        // A long fight, with another find at their feet: nothing is chosen, paid or asked in it.
        m.finds = [{ kind: 'box', x: run.lead.x, y: run.lead.y, day: 0, seed: 6 }];
        m.askIn = 0;
        for (let i = 0; i < 50; i++) {
          run.t += 20;
          tick();
        }
        out.during = [m.ask, m.crystals === was[1], m.log.length === was[2]];
        out.free = [findsNow(run).length, jobWaits(run)];
        // The game is closed in the middle of it, and opened again.
        save();
        setS(JSON.parse(localStorage.getItem('skyhold')));
        recoverMist();
        const now = trip();
        out.kept = [now.mist.ask ?? null, now.mist.held?.kind, now.mist.held?.step];
        for (const x of now.gobs) x.aggro = false;
        tickFinds(now, 0.05);
        const v = askView(now);
        out.same = card(v) === was[0];
        out.back = [v.left === v.wait, now.mist.held, now.mist.met === was[3]];
        out.answered = askChoose(now, 'stop');
        return out;
      });
      eq(r.away, [null, null, false], 'gone while they fight');
      eq(r.during, [null, true, true], 'nothing happens to it meanwhile');
      eq(r.free, [0, false], 'and they look for no other');
      eq(r.kept, [null, 'vein', 1], 'kept in the save');
      ok(r.same, 'the same card');
      eq(r.back, [true, null, true], 'back, with the whole wait, and not counted twice');
      ok(r.answered, 'and it can be answered');
    },
  ),

  'the party’s own mind fights first and then stands by the question; a pack that woke is none':
    out(async game => {
      const r = await game.evaluate(() => {
        const run = meet('box', 5),
          m = run.mist,
          g = run.gobs.find(g => !g.dead && !g.boss),
          doing = () => {
            m.think = 0;
            tickFinds(run, 0.05);
            tripMind(run, 0.05);
            return m.doing;
          };
        m.auto = true;
        const out = [doing()];
        g.aggro = true;
        out.push(doing());
        g.aggro = false;
        out.push(doing(), m.ask?.kind);
        // One of the sleepers is up and after them: there is nothing left to creep past.
        meet('pack', 5);
        const four = run.gobs.filter(x => x.asleep);
        for (const x of four) Object.assign(x, { aggro: true, asleep: false });
        tickFinds(run, 0.05);
        for (const x of four) x.aggro = false;
        tickFinds(run, 0.05);
        out.push(m.ask, m.held ?? null);
        return out;
      });
      eq(r, ['ask', 'fight', 'ask', 'box', null, null], 'what they do');
    }),
};
