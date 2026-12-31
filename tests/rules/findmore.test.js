// The hungry traveler, the standing stone and the bank of thick mist (js/findmore.js): what their cards
// promise is what the trip then does. By the rules alone.
/* global ready, meet, goOn, alone */ // (findstage.js puts the first two in the game, out() the others)
const { withGame, eq, ok } = require('./lib'),
  { setOut } = require('./findstage');

const out = (seed, run) => () =>
  withGame({ seed }, async game => {
    await setOut(game);
    // goOn(hours): the trip goes on that long, with no monster left to meet, and nobody asking.
    await game.evaluate(() => {
      globalThis.goOn = hours => {
        const r = trip(),
          to = r.t + hours * r.mist.hour;
        while (trip() && r.t < to) {
          Object.assign(r.mist, { finds: [], contract: null, hunt: 1e9, rollAt: 1e9 });
          S.wt += 2000 * CLOCK.speed;
          tripTick();
        }
        return r;
      };
      globalThis.alone = () => {
        for (const g of trip().gobs) Object.assign(g, { dead: true, downAt: 1e9 });
      };
    });
    await run(game);
  });

module.exports = {
  'the traveler takes a day’s meals, and the card tells truly who goes hungry and who dies': out(
    'traveler',
    async game => {
      const r = await game.evaluate(() => {
        save();
        const kept = localStorage.getItem('skyhold'),
          tell = [];
        // From a pack of this much food: what the card says, and what the days then bring.
        for (const food of [24, 21, 18, 15, 12, 3]) {
          setS(JSON.parse(kept));
          recoverMist();
          alone();
          const r = meet('traveler', 5),
            m = r.mist;
          m.rations = food;
          const [a, b] = askView(r).answers,
            n = m.crystals;
          askChoose(r, 'share');
          const paid = m.crystals - n,
            left = m.rations;
          let hungry = 0,
            died = 0,
            lived = 0;
          // (Only the days and their meals, with nothing else going on.)
          while (r.t < m.duration - 5) {
            r.t += 5;
            withBattle(r, () => mistMeals(r, 5));
            const day = Math.floor((r.t - 0.1) / m.hour / 24) + 1;
            if (!hungry && r.units.some(u => u.unfed)) hungry = day;
            if (!died && r.units.some(u => u.dead)) died = day;
            lived = r.units.filter(u => !u.dead).length;
          }
          const want = died
            ? t(lived ? 'find.traveler.starve' : 'find.traveler.starveAll', { day: died })
            : hungry
              ? t('find.traveler.hungry', { day: hungry })
              : t('find.traveler.enough');
          tell.push([food, a.sub === want || a.sub + ' / ' + want, a.danger === !!died, paid, food - left, b.sub]); // prettier-ignore
        }
        return tell;
      });
      eq(
        r,
        [
          [24, true, true, 75, 3, 'Safe'],
          [21, true, true, 75, 3, 'Safe'],
          [18, true, true, 75, 3, 'Safe'],
          [15, true, true, 75, 3, 'They have too little even so'],
          [12, true, true, 75, 3, 'They have too little even so'],
          [3, true, true, 75, 3, 'They have too little even so'],
        ],
        'the card and the days after it',
      );
    },
  ),

  'the stone asks only with crystals to give and hours to go, and its gift ends at dawn': out(
    'stone',
    async game => {
      const r = await game.evaluate(() => {
        const r = meet('stone', 5),
          m = r.mist,
          hp = r.units.map(u => (u.hp = u.max / 2)),
          mul = () => {
            let k = 0;
            withBattle(r, () => (k = raidBuffMul()));
            return k;
          },
          was = mul(),
          res = {};
        askChoose(r, 'give');
        res.paid = 100 - m.crystals;
        res.harder = +(mul() / was).toFixed(3);
        res.healed = r.units.some((u, i) => u.hp !== hp[i]);
        res.dawn = Math.abs((m.gift / m.hour) % 24) < 0.01 || (m.gift / m.hour) % 24 > 23.99;
        r.t = m.gift - 1;
        res.last = mul() > was;
        r.t = m.gift;
        tickMore(r);
        res.over = [mul() === was, m.log[0].text === t('find.stone.over')];
        // Too poor, or too near dawn: they do not ask.
        const near = (crystals, hour) => {
          ready();
          Object.assign(m, { crystals, finds: [{ kind: 'stone', x: r.lead.x, y: r.lead.y, day: 0, seed: 1 }] }); // prettier-ignore
          r.t = hour * m.hour;
          return findsNow(r).length;
        };
        res.asks = [near(49, 30), near(50, 30), near(50, 40), near(50, 41)];
        return res;
      });
      eq(
        r,
        {
          paid: 50,
          harder: 1.1,
          healed: false,
          dawn: true,
          last: true,
          over: [true, true],
          asks: [0, 1, 1, 0],
        },
        'the stone',
      );
    },
  ),

  'straight through: paid at once, half the sight and twice the hunters for six hours': out(
    'through',
    async game => {
      const r = await game.evaluate(() => {
        const seen = () => {
            r.fog.t = 0;
            withBattle(r, () => delveStep(0.05));
            // How far off the farthest ground they see lies, in shares of an open day's sight
            // (the ground seen is no measure: walls and trees hide more of it in some places).
            const F = r.fog,
              us = r.units.filter(u => !u.dead);
            let far = 0;
            F.vis.forEach((v, i) => {
              if (!v) return;
              const x = ((i % F.cols) + 0.5) * DCELL,
                y = (Math.floor(i / F.cols) + 0.5) * DCELL;
              far = Math.max(far, Math.min(...us.map(u => Math.hypot(u.x - x, u.y - y))));
            });
            return far / (DELVE.sight * 1.3);
          },
          // How often hunters are sent for, over many hours alike.
          hunts = () => {
            let n = 0;
            for (let i = 0; i < 4000; i++) {
              Object.assign(m, { rollAt: r.t, hunt: 1e9 });
              tripAmbush(r, []);
              if (m.hunt < 1e9) n++;
            }
            m.hunt = 1e9;
            return n;
          },
          r = meet('thick', 5),
          m = r.mist,
          far = seen(),
          often = hunts();
        askChoose(r, 'through');
        const res = { paid: m.crystals - 100, hours: (m.thick - r.t) / m.hour };
        res.far = far;
        res.sight = seen();
        res.hunted = hunts() / often;
        r.t = m.thick;
        tickMore(r);
        res.after = [seen() === far, m.thick, m.log[0].text === t('find.thick.over')];
        return res;
      });
      eq([r.paid, r.hours, r.after], [60, 6, [true, 0, true]], 'paid, how long, and after it');
      ok(r.far > 0.9 && r.far <= 1, 'before it they see as far as ever: ' + r.far);
      ok(r.sight > 0.4 && r.sight <= 0.5, 'in it, half as far: ' + r.sight);
      ok(r.hunted > 1.7 && r.hunted < 2.4, 'hunters, times as often: ' + r.hunted);
    },
  ),

  'round it: two hours of the trip, which go by faster, on the move; and paid at the end': out(
    'round',
    async game => {
      const r = await game.evaluate(() => {
        alone();
        const r = meet('thick', 5),
          m = r.mist,
          from = r.t,
          wall = S.wt,
          spots = new Set();
        askChoose(r, 'round');
        const res = { first: m.crystals - 100 };
        while (m.round) {
          goOn(0.05);
          spots.add(Math.round(r.lead.x / 40) + '|' + Math.round(r.lead.y / 40));
          if (m.ask) throw Error('asked on the way');
        }
        res.hours = Math.round(((r.t - from) / m.hour) * 10) / 10;
        res.faster = Math.round((r.t - from) / ((S.wt - wall) / 1000 / CLOCK.speed));
        res.paid = m.crystals - 100;
        res.moved = spots.size > 5;
        res.said = m.log[0].text === t('find.thick.reached', { n: 60 });
        // Kept in the save while they are on it, and given up when they are led elsewhere.
        meet('thick', 6);
        askChoose(r, 'round');
        goOn(0.5);
        save();
        setS(JSON.parse(localStorage.getItem('skyhold')));
        recoverMist();
        const back = trip();
        res.kept = !!back.mist.round;
        const had = back.mist.crystals;
        withBattle(back, () => delveTap(back.lead.x, back.lead.y - 90));
        tickMore(back);
        res.led = [back.mist.round, back.mist.crystals - had];
        return res;
      });
      eq(
        r,
        { first: 0, hours: 2, faster: 4, paid: 60, moved: true, said: true, kept: true, led: [null, 0] }, // prettier-ignore
        'the way round',
      );
    },
  ),
  'round it pays also after they had gone to bed, or were led far off; and they wait while the pack is open':
    out('roundagain', async game => {
      const r = await game.evaluate(() => {
        alone();
        const res = [],
          go = () => {
            const m = trip().mist,
              had = m.crystals;
            askChoose(trip(), 'round');
            for (let i = 0; m.round && i < 90; i++) goOn(0.05);
            return m.crystals - had;
          };
        const r = meet('thick', 5),
          m = r.mist;
        m.camp = { x: r.lead.x, y: r.lead.y, wake: r.t + m.nap };
        m.sleepUntil = m.camp.wake;
        res.push(go(), !!m.sleepUntil);
        meet('thick', 6);
        askChoose(r, 'round');
        goOn(0.1);
        packWait(r, true);
        goOn(0.02);
        const at = { x: r.lead.x, y: r.lead.y };
        goOn(0.3);
        res.push(Math.round(rdist(at, r.lead)));
        packWait(r, false);
        goOn(0.05);
        res.push(rdist(at, r.lead) > 20);
        meet('thick', 7);
        const by = r.lead.x > r.map.w / 2 ? -770 : 770;
        for (const u of r.units) u.x += by;
        res.push(go());
        return res;
      });
      eq(r, [60, false, 0, true, 60]);
    }),
  'a fight on the way round is fought at the pace of any other: only the walk goes by faster': out(
    'roundfight',
    async game => {
      const r = await game.evaluate(() => {
        const r = meet('thick', 5),
          m = r.mist;
        askChoose(r, 'round');
        // (Nobody is hurt and nobody falls: only how fast the trip's time goes by is measured.)
        for (const g of r.gobs) Object.assign(g, { hp: 1e6, max: 1e6, atk: 0 });
        m.round.until = 1e9;
        const after = () => r.gobs.some(g => g.aggro && !g.dead),
          // How many seconds of the trip go by in one of the player's, with the player in town.
          pace = (secs, fight) => {
            let trip = 0,
              ours = 0;
            for (let i = 0; i < secs * 10; i++) {
              const from = r.t,
                was = after();
              S.wt += 100 * CLOCK.speed;
              tripTick();
              if (was !== fight || after() !== fight) continue;
              trip += r.t - from;
              ours += 0.1;
            }
            return [Math.round((trip / ours) * 10) / 10, ours > 5];
          };
        // (Nobody to meet on the walk, wherever the dice put them; then they are all back.)
        const living = r.gobs.filter(g => !g.dead);
        for (const g of living) g.dead = true;
        const walk = pace(20, false);
        for (const g of living) g.dead = false;
        m.hunt = r.t + 1;
        return { walk, fight: pace(60, true), still: !!m.round };
      });
      eq(r, { walk: [4, true], fight: [1, true], still: true }, 'their time');
    },
  ),
  'led somewhere else when the card came, they still take the way round they were then told': out(
    'roundhand',
    async game => {
      const r = await game.evaluate(() => {
        alone();
        const r = ready(),
          m = r.mist;
        // By hand, a long step north; on the way they come upon the bank.
        withBattle(r, () => delveTap(r.lead.x, r.lead.y - 300));
        const led = !m.auto && !!r.dest;
        meet('thick', 5);
        askChoose(r, 'round');
        for (let i = 0; i < 20; i++) withBattle(r, () => raidStep(0.05));
        const on = !!m.round && m.log[0].text === t('find.thick.going', { left: 2 });
        // Led elsewhere after that, they give it up as before.
        withBattle(r, () => delveTap(r.lead.x, r.lead.y - 90));
        withBattle(r, () => raidStep(0.05));
        return { led, on, after: [m.round, m.log[0].text === t('find.thick.gaveUp')] };
      });
      eq(r, { led: true, on: true, after: [null, true] }, 'the way round, by hand');
    },
  ),
  'a second stone on the same day is no question: its gift is on them already': out(
    'twostones',
    async game => {
      const r = await game.evaluate(() => {
        const r = meet('stone', 5),
          m = r.mist,
          // Another stone where they stand, an hour later: whether they would ask about it.
          another = () => {
            ready();
            m.finds = [{ kind: 'stone', x: r.lead.x, y: r.lead.y, day: 0, seed: 1 }];
            return findsNow(r).length;
          };
        askChoose(r, 'give');
        r.t += m.hour;
        const res = { paid: 100 - m.crystals, on: another() };
        // After dawn, with the gift gone, a stone is worth asking about again.
        r.t = m.gift;
        tickMore(r);
        r.t += m.hour;
        res.after = another();
        return res;
      });
      eq(r, { paid: 50, on: 0, after: 1 }, 'two stones');
    },
  ),
};
