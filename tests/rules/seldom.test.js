// Rules that seldom come into play, each found by `npm run coverage` to be reached by no other test:
// a phone that cannot read its backup, a note that is sealed but is no note, a promise or a marriage
// whose other half is gone, answers the party cannot afford, and what a few words promise.
/* global ready, meet, state */ // (findstage.js puts them in the game)
const { withGame, eq, ok } = require('./lib'),
  { setOut } = require('./findstage');

module.exports = {
  'a damaged save whose backup cannot be read now is not written over, and comes back later': () =>
    withGame({ seed: 'unread' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        save();
        const names = () => allC().map(c => c.name),
          was = names(),
          good = localStorage.getItem('skyhold'),
          bad = good.slice(0, good.length / 2),
          read = store.read,
          told = [];
        on('save:warning', why => told.push(why));
        localStorage.setItem('skyhold', bad);
        // The phone does not give the backup back, this once.
        store.read = k => (k === 'skyhold-good' ? undefined : read(k));
        const none = load();
        setS(none || fresh());
        finishLoad();
        const wrote = save(),
          kept = ['skyhold', 'skyhold-good'].map(k => localStorage.getItem(k));
        store.read = read;
        // Opened again, when it does.
        setS(load());
        finishLoad();
        return {
          first: [none, wrote, told.includes('read')],
          kept: [kept[0] === bad, kept[1] === good],
          later: [saveProblem, names().join() === was.join()],
          aside: localStorage.getItem('skyhold-broken') === bad,
          both: localStorage.getItem('skyhold') === localStorage.getItem('skyhold-good'),
        };
      });
      eq(r.first, [null, false, true], 'no town opened, nothing saved, and the player is told');
      eq(r.kept, [true, true], 'both copies are as they were');
      eq(r.later, ['restored', true], 'the town and everyone in it are back');
      ok(r.aside && r.both, 'the damaged save is kept aside, and both copies are good');
    }),

  'a backup that is damaged does not keep a good town from opening, and is made good again': () =>
    withGame({ seed: 'badback' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        save();
        const good = localStorage.getItem('skyhold'),
          n = allC().length;
        return ['{"v":', 'null', '7', ''].map(bad => {
          localStorage.setItem('skyhold', good);
          localStorage.setItem('skyhold-good', bad);
          const s = load();
          if (s) setS(s);
          finishLoad();
          const same = ['skyhold', 'skyhold-good'].map(k => localStorage.getItem(k) === good);
          return [!!s && allC().length === n, saveProblem, ...same];
        });
      });
      for (const one of r)
        eq(one, [true, null, true, true], 'the town, no trouble, both copies good');
    }),

  'a line that is sealed as a death note is, but does not say who died, kills nobody': () =>
    withGame({ seed: 'nonote' }, async game => {
      await game.found(3);
      const r = await game.evaluate(() => {
        save();
        const c = S.champs[1],
          n = allC().length,
          whole = { t: S.id, c: c.id, n: c.name, at: Date.now(), how: { L: 1 } },
          // The seal of js/deathnote.js: the line, then a sum of its letters.
          seal = text => {
            let h = 7;
            for (let i = 0; i < text.length; i++) h = (Math.imul(h, 31) + text.charCodeAt(i)) | 0;
            return text + '#' + h.toString(36);
          },
          without = k => JSON.stringify({ ...whole, [k]: undefined }),
          left = text => {
            localStorage.setItem('skyhold-deaths', seal(text));
            return [buryLeft().length, n - allC().length];
          },
          odd = [...['t', 'c', 'n', 'how'].map(without), '{}', '[]', '7', '"a"', 'no note', ''];
        return {
          odd: odd.map(left),
          whole: left(JSON.stringify(whole)),
          gone: !allC().includes(c),
        };
      });
      for (const one of r.odd) eq(one, [0, 0], 'nobody was buried');
      eq(
        [r.whole, r.gone],
        [[1, 1], true],
        'a whole note, sealed the same way, buries the one it names',
      );
    }),

  'a promise nobody can keep any more is let go; one that can be kept, or was, stays': () =>
    withGame({ seed: 'promise' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        const [a, b] = S.champs,
          after = q => {
            a.life.quest = { goal: 'a promise', ...q };
            const now = ambition(a);
            return [!!a.life.quest, now.goal === 'a promise'];
          };
        resident(a);
        S.fallen = [{ n: 'Old Bram' }];
        return {
          funeral: after({ kind: 'honor', who: 'Old Bram' }),
          nobody: after({ kind: 'honor', who: 'Nobody' }),
          kept: after({ kind: 'honor', who: 'Nobody', done: true }),
          meal: after({ kind: 'meal', who: b.name }),
          gone: after({ kind: 'meal', who: 'Nobody' }),
          own: after({ kind: 'train' }),
        };
      });
      const stays = [true, true],
        goes = [false, false];
      eq(
        r,
        { funeral: stays, nobody: goes, kept: stays, meal: stays, gone: goes, own: stays },
        'whether they still have it, and still speak of it',
      );
    }),

  'whoever was with someone the town no longer has is single; one away on a trip is waited for':
    () =>
      withGame({ seed: 'single' }, async game => {
        await game.found(2);
        const r = await game.evaluate(() => {
          const [a, b] = S.champs,
            hour = who => {
              Object.assign(resident(a), { partner: who, married: true });
              // (At night: nobody courts anybody.)
              socialHour(new Date(2026, 5, 1, 2).getTime());
              return [a.life.partner ?? null, !!a.life.married];
            };
          const home = hour(b.name).join() === [b.name, true].join(),
            gone = hour('Nobody');
          S.trip = { team: [b.name] };
          const out = [isOut(b.name), hour(b.name).join() === [b.name, true].join()];
          delete S.trip;
          return { home, gone, out };
        });
        eq(r, { home: true, gone: [null, false], out: [true, true] }, 'home, gone for good, away');
      }),

  'a job’s answer the party cannot pay for, or has no room for, is refused, says why and takes nothing':
    async () => {
      for (const [contract, k, set, gives] of [
        ['trade', 'barter', { wood: 2 }, { wood: -3, stone: 6 }],
        ['trade', 'guide', { full: 1 }, { kits: 1 }],
        ['rescue', 'salvage', { full: 3 }, { stone: 4 }],
      ])
        await withGame({ seed: 'cannot' }, async game => {
          await setOut(game);
          const r = await game.evaluate(
            ([contract, k, set]) => {
              // (Every kind of job is on the board at one roll or another.)
              S.noticeRoll = [0, 1, 2, 3].find(n =>
                board({ noticeRoll: n }, trip().mist.region).some(q => q.kind === contract),
              );
              startContract(S, trip(), contract);
              const r = ready(),
                m = r.mist,
                c = m.contract,
                has = () => ({ wood: m.wood, stone: m.stone, kits: m.kits, tired: m.fatigue });
              m.finds = [];
              for (const g of r.gobs) Object.assign(g, { dead: true, downAt: 1e9 });
              for (const u of r.units) Object.assign(u, { x: c.x, y: c.y });
              tickFinds(r, 0.05);
              const asked = m.ask?.kind,
                pay = c.reward,
                at = jobChoices(r).findIndex(q => q.k === k);
              m.wood = set.wood ?? 3;
              // (Stone fills the pack to this much room.)
              if (set.full) while (loadInfo(r).free > set.full) m.stone++;
              const was = has(),
                q = askView(r).answers[at],
                no = [askChoose(r, k), chooseEvent(r, at)],
                same = JSON.stringify(has()) === JSON.stringify(was),
                open = [!!m.ask, c.action ?? null, c.done, c.reward === pay];
              const said = !!q.sub && r.msg === q.sub;
              // With what it takes, the same answer is given.
              m.wood = 3;
              m.stone = 0;
              const before = has(),
                yes = askChoose(r, k),
                now = has(),
                got = {};
              for (const x in now) if (now[x] !== before[x]) got[x] = now[x] - before[x];
              return { asked, off: q.off, no, same, open, said, yes, got, done: c.action };
            },
            [contract, k, set],
          );
          eq([r.asked, r.off, r.no], ['job', true, [false, false]], k + ': cannot be chosen');
          eq(
            [r.same, r.open],
            [true, [true, null, false, true]],
            k + ': nothing taken, still asked',
          );
          ok(r.said, k + ': the card and the message say why');
          eq([r.yes, r.done, r.got], [true, k, gives], k + ': with enough, it is done');
        });
    },

  'a party with less than a day’s meals cannot share them with the traveler, and loses none': () =>
    withGame({ seed: 'meals' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const r = meet('traveler', 5),
          m = r.mist,
          day = r.units.filter(u => !u.dead).length * TRIP.ration,
          off = food => ((m.rations = food), askView(r).answers.find(a => a.k === 'share').off);
        const card = [off(day), off(day - 1), off(0)];
        m.rations = day - 1;
        const was = JSON.stringify(state()),
          said = askView(r).answers.find(a => a.k === 'share').sub === t('find.traveler.none'),
          no = askChoose(r, 'share');
        return {
          card,
          said,
          no,
          same: JSON.stringify(state()) === was,
          keep: askChoose(r, 'keep'),
        };
      });
      eq(r.card, [false, true, true], 'a day’s meals, one less, none');
      eq([r.said, r.no, r.same], [true, false, true], 'told so, refused, and nothing changed');
      ok(r.keep, 'they can still keep their food and walk on');
    }),

  'told to attack, a champion whose own skill fells the monster is done with the order': () =>
    withGame({ seed: 'orderdone' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        const c = { name: 'Wren', role: 'damage', cls: 'Brawler', star: 1, tier: 1, v: 1 };
        addCls(c);
        ensureInv(c);
        // (One that falls on everyone near at once, in the same step.)
        c.dskills = [Object.keys(DPS_SKILLS).find(k => DPS_SKILLS[k].type === 'cleave')];
        S.champs = [c];
        S.bench = [];
        window.skyAuto = true;
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const u = R.units[0],
          near = R.gobs.filter(g => !g.boss).slice(0, 3);
        R.gobs = near;
        near.forEach((g, i) =>
          Object.assign(
            g,
            { x: u.x + 18, y: u.y + 8 * i, hp: i ? 1e6 : 1, max: 1e6, def: 0 },
            {
              aggro: true,
              captain: false,
              k: 'goblin',
            },
          ),
        );
        // (Their blow is not ready: only the skill can fell it.)
        Object.assign(u, { cd: 1e9, scd: 0, mp: u.mmax, order: { k: 'attack', g: near[0] } });
        const did = raidOrder(u, near, [u], true, 0.05),
          first = { did, dead: !!near[0].dead, order: u.order, spent: u.mp < u.mmax };
        // Told to go for one that is dead already, they act on their own at once.
        u.order = { k: 'attack', g: near[0] };
        return { first, again: raidOrder(u, near, [u], true, 0.05), order: u.order };
      });
      eq(r.first, { did: true, dead: true, order: null, spent: true }, 'felled by the skill');
      eq([r.again, r.order], [false, null], 'an order to attack the dead');
    }),

  'a rune’s words are what it does: more damage to monsters weak to it, on a weapon only': () =>
    withGame({ seed: 'runewords' }, async game => {
      await game.found(0);
      const r = await game.evaluate(() => {
        fight(1);
        const u = R.units[0],
          g = R.gobs.find(g => !g.boss),
          weak = famOf(g.family || R.mon).weak,
          other = Object.keys(ENCHANT.rune).find(k => k !== weak),
          words = (k, r) => runeTxt({ k, r, p: 4 }),
          // What a blow of 100 takes off, with this rune on this piece alone.
          blow = (k, r) => {
            u.rune = runeFx({ eq: { it: { k, r, p: 4 } } });
            Object.assign(g, { hp: 1e6, max: 1e6, lastHit: null });
            const was = g.hp;
            raidHurtGob(g, 100, u, 'crit');
            return Math.round(was - g.hp);
          };
        const more = t('inv.runeWeak', { n: ENCHANT.weak * 100, el: ELS[weak].n.toLowerCase() });
        return {
          share: ENCHANT.weak,
          says: [words('weapon1h', weak), words('weapon2h', weak), words('chest', weak)].map(s =>
            s.endsWith(more),
          ),
          percent: more.includes('+' + ENCHANT.weak * 100 + '%'),
          none: runeTxt({ k: 'weapon1h', p: 4 }),
          does: [
            blow('weapon1h'),
            blow('weapon1h', weak),
            blow('weapon1h', other),
            blow('chest', weak),
          ],
        };
      });
      eq([r.says, r.percent, r.none], [[true, true, false], true, ''], 'what it says');
      const plain = r.does[0];
      ok(plain > 0, 'a plain blow: ' + plain);
      eq(r.does, [plain, Math.round(plain * (1 + r.share)), plain, plain], 'what it does');
    }),

  'with monsters at every turn a tired party makes no camp and keeps its kit; with room, it does':
    () =>
      withGame({ seed: 'nocamp' }, async game => {
        await setOut(game);
        const r = await game.evaluate(() => {
          const r = ready(),
            m = r.mist,
            all = r.gobs,
            one = all.find(g => !g.boss);
          m.finds = [];
          byItself(r, true);
          const think = gobs => {
            r.gobs = gobs;
            Object.assign(m, {
              fatigue: 100,
              kits: 1,
              site: null,
              camp: null,
              think: 0,
              goal: null,
            });
            Object.assign(m, { resting: false, sleepUntil: 0, contract: null });
            for (const u of r.units) Object.assign(u, { hp: u.max, mp: u.mmax });
            withBattle(r, () => tripMind(r, 0));
            return [m.doing === 'camp' || m.sleepUntil > 0, m.kits];
          };
          // One asleep at its post every 100 steps, all over the land.
          const crowd = [];
          for (let x = 0; x <= r.map.w; x += 100)
            for (let y = 0; y <= r.map.h; y += 100)
              crowd.push({ ...one, x, y, hx: x, hy: y, dead: false, aggro: false });
          const full = think(crowd),
            site = m.site;
          return { full, site, bare: think([])[0] };
        });
        eq([r.full, r.site], [[false, 1], null], 'nowhere quiet: they go on, the kit unused');
        ok(r.bare, 'with nobody about they go to make camp');
      }),
};
