// The two modes of a town (docs/proposals/MODES.md): in Hardcore the fallen never return, in Normal
// they wake at the inn, hurt for three days. Every way to fall, in both; and no way from a Hardcore
// loss back.
const { withGame, ok, eq } = require('./lib');

const MODES = ['hardcore', 'normal'];
// A town of this mode with a hero, their party and n more.
async function town(game, mode, n = 3) {
  await game.evaluate(m => {
    const now = Date.now();
    Date.now = () => now; // (the world's clock moves only as a test says)
    chooseMode(m);
  }, mode);
  await game.found(n);
  await game.evaluate(() => {
    window.skyAuto = true;
    // Whoever fell: whether they live, are in bed, and what is left of them in the town.
    window.after = (name, wore) => {
      const c = allC().find(c => c.name === name),
        all = allC()
          .flatMap(worn)
          .concat(S.stash)
          .filter(it => wore.includes(it.mark));
      return {
        lives: !!c,
        days: c && isHurt(c) ? Math.round((c.hurtUntil - S.wt) / 864e5) : 0,
        party: S.champs.some(c => c.name === name),
        graves: (S.fallen || []).filter(f => f.n === name).length,
        grief: allC().some(c => c.grief?.n === name),
        gear: c ? worn(c).length : -1,
        twice: all.length > wore.length,
        slain: 'slain' in S,
        rolls: allC().filter(c => c.name === name).length,
        notes: (localStorage.getItem('skyhold-deaths') || '').trim().length > 0,
      };
    };
    // (Each piece is marked, so that a second one of it would be seen.)
    window.wear = c => worn(c).map((it, i) => (it.mark = c.name + i));
    window.strike = u => {
      u.saved = 1;
      raidHurtUnit(u, 1e9, R.gobs[0], '');
      raidStep(0.05);
    };
  });
}
const DEAD = { lives: false, days: 0, party: false, graves: 1, gear: -1, rolls: 0 },
  HURT = { lives: true, days: 3, party: false, graves: 0, grief: false, rolls: 1, notes: false };
const same = (got, want, say) => {
  for (const k in want) eq(got[k], want[k], say + ': ' + k);
  eq([got.slain, got.twice], [false, false], say + ': nothing left over, no gear twice');
};

// Every way to fall. Each strikes the second of the party down and plays on to the end.
const FALLS = {
  'a battle that is won': () => {
    fight(1);
    for (let i = 0; i < 10; i++) raidStep(0.05);
    const u = R.units[1],
      wore = window.wear(u.c);
    relAdd(u.name, S.champs[0].name, 80);
    window.strike(u);
    raidFinish(true);
    return { name: u.name, wore, says: R.result };
  },
  'a battle that is lost': () => {
    fight(1);
    for (let i = 0; i < 10; i++) raidStep(0.05);
    const u = R.units[1],
      wore = window.wear(u.c);
    window.strike(u);
    raidFinish(false);
    return { name: u.name, wore, says: R.result };
  },
  'the town’s defence': () => {
    S.breakQ = 1;
    maybeDefend();
    for (let i = 0; i < 10; i++) raidStep(0.05);
    const u = R.units[1],
      wore = window.wear(u.c);
    window.strike(u);
    raidFinish(false);
    return { name: u.name, wore, says: R.result };
  },
  'a trip into the Mist': () => {
    S.res.food = S.res.wood = 60;
    fight(1, {});
    tripLeave();
    const r = trip(),
      u = r.units[1],
      wore = window.wear(u.c);
    withBattle(r, () => {
      window.strike(u);
      raidFinish(true);
    });
    return { name: u.name, wore, says: S.tripReport.notes.join(' '), report: S.tripReport };
  },
  'hunger in the Mist': () => {
    S.res.food = S.res.wood = 60;
    fight(1, {});
    tripLeave();
    const r = trip(),
      u = r.units[1],
      wore = window.wear(u.c);
    r.mist.crystals = 90;
    withBattle(r, () => {
      Object.assign(u, { unfed: true, hunger: 0.0001 });
      for (let i = 0; i < 40 && !u.dead; i++) raidStep(0.1);
      raidFinish(true);
    });
    return { name: u.name, wore, says: S.tripReport.notes.join(' '), report: S.tripReport };
  },
  'the promotion rite': () => {
    const c = S.champs[1],
      wore = window.wear(c);
    c.fl = 99;
    c.star = 1;
    delete c.legend;
    S.res.essence = S.manaCrystals = 1e5;
    PROMOTE[1].death = 100;
    const r = tryPromote(c);
    return { name: c.name, wore, says: r.msg, rite: [r.died, r.hurt, c.star] };
  },
};

module.exports = {};
for (const how in FALLS)
  for (const mode of MODES)
    module.exports[
      `${mode}: whoever falls in ${how} ${mode === 'normal' ? 'wakes hurt' : 'is dead'}`
    ] = () =>
      withGame({ seed: 'falls ' + how }, async game => {
        await town(game, mode);
        const got = await game.evaluate(FALLS[how]),
          r = await game.evaluate(({ name, wore }) => window.after(name, wore), got);
        same(r, mode === 'normal' ? HURT : DEAD, how);
        if (mode === 'normal') {
          eq(r.gear, got.wore.length, 'they keep all they wore');
          ok(!/will not return|Fallen|has starved/.test(got.says), 'not told as dead: ' + got.says);
        }
        if (got.report) {
          const { home, fallen, hurt } = got.report;
          eq(
            [home.length, fallen.length, (hurt || []).length],
            [2, +(mode !== 'normal'), +(mode === 'normal')],
          );
        }
        if (got.rite) eq(got.rite, [mode !== 'normal', mode === 'normal', 1], 'and no star');
      });

Object.assign(module.exports, {
  'the app closed in the middle of a battle: dead in Hardcore, hurt once in Normal': async () => {
    for (const mode of MODES)
      for (const kind of ['town', 'defence', 'trip']) {
        let kept, name, wore;
        await withGame({ seed: 'cut ' + kind }, async game => {
          await town(game, mode);
          ({ name, wore } = await game.evaluate(kind => {
            if (kind === 'defence') {
              S.breakQ = 1;
              maybeDefend();
            } else if (kind === 'trip') {
              S.res.food = S.res.wood = 60;
              fight(1, {});
            } else fight(1);
            const u = R.units[1],
              wore = window.wear(u.c);
            window.strike(u);
            return { name: u.name, wore };
          }, kind));
          kept = await game.evaluate(() =>
            Object.fromEntries(
              ['skyhold', 'skyhold-good', 'skyhold-deaths'].map(k => [k, localStorage.getItem(k)]),
            ),
          );
        });
        const until = [];
        for (let n = 0; n < 2; n++)
          await withGame({ seed: 'again', storage: kept }, async game => {
            const r = await game.evaluate(
              ({ name, wore }) => {
                window.isOne = c => c.name === name;
                const c = allC().find(window.isOne);
                return {
                  lives: !!c,
                  graves: (S.fallen || []).length,
                  hurt: c?.hurtUntil,
                  gear: c && worn(c).length === wore.length,
                  slain: 'slain' in S,
                  party: S.champs.some(window.isOne),
                };
              },
              { name, wore },
            );
            const say = `${mode}, ${kind}, time ${n + 1}`;
            eq([r.lives, r.graves], mode === 'normal' ? [true, 0] : [false, 1], say);
            eq([r.slain, r.party], [false, false], say + ': out of the party, nothing waits');
            if (mode === 'normal') {
              ok(r.gear, say + ': their gear');
              until.push(r.hurt);
            }
            kept = await game.evaluate(() => {
              save();
              return Object.fromEntries(
                ['skyhold', 'skyhold-good', 'skyhold-deaths'].map(k => [
                  k,
                  localStorage.getItem(k),
                ]),
              );
            });
          });
        if (mode === 'normal') eq(until[0], until[1], kind + ': opening again adds no days');
      }
  },

  'the whole party down: in Normal all three are in bed, and nobody comes early for it': () =>
    withGame({ seed: 'wipe' }, async game => {
      await town(game, 'normal', 0);
      const r = await game.evaluate(() => {
        S.portal = { held: 0 };
        fight(1);
        for (const u of R.units) window.strike(u);
        while (!R.over) raidStep(0.05);
        const won = R.won;
        raidForget();
        portalHour();
        checkBreak();
        S.breakQ = 1;
        S.pop = 40;
        S.plots[0] = { k: 'farm', l: 1, hp: 1 };
        const whole = S.lodge.hp + S.plots[0].hp;
        maybeDefend();
        const taken = [S.pop < 40, S.pop > 0, S.lodge.hp + S.plots[0].hp < whole];
        return {
          won,
          taken,
          lost: townLost(),
          hurt: allC().filter(isHurt).length,
          all: allC().length,
          party: S.champs.length,
          held: S.portal.held,
          defence: [S.breakQ, !!R, S.report.length > 0],
          empty: townEmpty(),
          enter: (fight(1), !!R),
        };
      });
      eq([!!r.won, r.hurt, r.all, r.party], [false, 3, 3, 0], 'all in bed');
      eq(r.held, 0, 'the portal does not hurry');
      eq(r.defence, [0, false, true], 'a break comes as always, and finds nobody');
      eq(r.taken, [true, true, true], 'it takes residents and damages buildings');
      eq(
        [r.empty, r.lost, r.enter],
        [false, false, false],
        'the town is not empty, and nobody can go out',
      );
    }),

  'the inn full of the hurt: with enough crystals the portal still brings someone, in Normal only':
    () =>
      withGame({ seed: 'crowd' }, async game => {
        // Five beds, five champions; the third of them down. What the portal does with and without crystals.
        const look = mode =>
          game.evaluate(mode => {
            const hour = held => {
                S.portal = { held };
                const was = allC().length;
                portalHour();
                return [allC().length - was, portalWaits().bed];
              },
              price = () => portalPrice(),
              out = { full: hour(price()) };
            const c = S.bench[0];
            if (mode === 'normal') c.hurtUntil = worldNow() + 3 * 864e5;
            out.poor = hour(price() - 1);
            const was = price();
            out.rich = hour(was);
            out.left = S.portal.held;
            out.again = hour(price() * 2); // (one of them hurt: room for one more, not for two)
            out.price = [was, price()];
            delete c.hurtUntil;
            out.well = hour(price());
            S.lodge.hp = 0;
            c.hurtUntil = mode === 'normal' ? worldNow() + 864e5 : undefined;
            S.bench.pop();
            out.wrecked = hour(price());
            return out;
          }, mode);
        await town(game, 'normal', 2);
        const n = await look('normal');
        eq(n.full, [0, 'full'], 'nobody hurt: no bed, nobody comes');
        eq(n.poor[0], 0, 'too few crystals: nobody comes');
        eq(n.rich, [1, 'full'], 'enough crystals: someone comes');
        eq(n.left, 0, 'and they are spent');
        ok(n.price[1] >= n.price[0], 'the next costs no less');
        eq(n.again, [0, 'full'], 'one hurt makes room for one');
        eq(n.well, [0, 'full'], 'nobody more once they are well');
        eq(n.wrecked, [0, 'wrecked'], 'a wrecked inn takes nobody in');
      }),
  'a Hardcore inn that is full stays full for the portal': () =>
    withGame({ seed: 'crowd' }, async game => {
      await town(game, 'hardcore', 2);
      const r = await game.evaluate(() => {
        S.portal = { held: portalPrice() * 2 };
        portalHour();
        return [allC().length, portalWaits().bed];
      });
      eq(r, [5, 'full']);
    }),

  'in bed nobody can call on them; after three days they are well, and back at their work': () =>
    withGame({ seed: 'bed' }, async game => {
      await town(game, 'normal', 4);
      const r = await game.evaluate(() => {
        const c = S.champs[1],
          out = {};
        S.plots[0] = { k: 'farm', l: 1, hp: 100, w: [c.name] };
        c.tax = { at: worldNow() + 864e5 };
        c.life = { coin: 0, trust: 0, training: 0 };
        S.res.food = 500;
        S.clearedAt = worldNow() + 1e10; // (no break meanwhile)
        const coin = S.manaCrystals || 0;
        c.fl = 99;
        die(c, { L: 0, by: 'rite' });
        S.res.essence = S.manaCrystals = 1e5;
        const day = n => {
          setWorld(worldNow() + n * 864e5);
          hapTick();
        };
        out.bed = [
          isOut(c.name),
          !!noParty(c),
          defenders().includes(c),
          jobEligible().includes(c),
          !!tryPromote(c),
          hasJob(c.name),
          elsewhere(c),
          freeReserve().includes(c),
        ];
        out.gone = synth([c.name]) && allC().includes(c);
        day(1);
        day(1.5);
        out.tax = [taxAsk().some(x => x.c === c || x === c), !!c.jail, c.life.coin];
        out.still = isHurt(c);
        day(0.6);
        out.well = [isHurt(c), 'hurtUntil' in c, S.plots[0].w.includes(c.name), noParty(c)];
        out.news = S.journal.news.filter(n => n.line.includes(c.name + ' is well again')).length;
        out.coin = coin;
        return out;
      });
      eq(r.bed, [true, true, false, false, false, false, 'sick', false], 'in bed');
      eq(r.gone, true, 'and is not dissolved there');
      eq(r.tax, [false, false, 0], 'no tax is asked, and the bed is free');
      eq(r.still, true, 'after two and a half days');
      eq(r.well, [false, false, true, ''], 'after three');
      eq(r.news, 1, 'the town says so once');
    }),

  'a fight with someone down: in Normal they share in a win, and a loss leaves them as they were':
    () =>
      withGame({ seed: 'climb' }, async game => {
        await town(game, 'normal', 3);
        const r = await game.evaluate(() => {
          const out = {};
          for (const win of [false, true]) {
            for (const c of allC()) Object.assign(c, { rs: 50, hap: 50 });
            S.rel = {};
            fight(1);
            const [, u, w] = R.units;
            window.strike(u);
            raidFinish(win);
            const of = n => allC().find(c => c.name === n),
              is = n => [of(n).fl || 0, of(n).wins || 0, of(n).rs, of(n).hap];
            out[win] = {
              down: is(u.name),
              stood: is(w.name),
              hurt: isHurt(of(u.name)),
              bond: relV(u.name, w.name) > 0,
              rest: S.bench.filter(c => c.name !== u.name).every(c => c.rs >= 50),
            };
            raidForget();
            // (Up again, and back in the party for the next fight.)
            const c = of(u.name);
            delete c.hurtUntil;
            S.bench = S.bench.filter(x => x !== c);
            S.champs.splice(1, 0, c);
          }
          return out;
        });
        const lost = r.false,
          won = r.true;
        eq(lost.down, [0, 0, 50, 50], 'a lost fight changes nothing for them');
        eq([lost.hurt, lost.bond], [true, false], 'but the bed');
        eq(won.stood.slice(0, 2), [1, 1], 'who stood climbs, and the win counts');
        eq(won.down, won.stood, 'who fell gets all of the same');
        eq(
          [won.hurt, won.bond, won.rest],
          [true, true, true],
          'hurt, closer, and nobody is afraid',
        );
      }),

  'a Hardcore win: who fell is gone, and only those who stood climb': () =>
    withGame({ seed: 'climb' }, async game => {
      await town(game, 'hardcore', 3);
      const r = await game.evaluate(() => {
        fight(1);
        const [, u, w] = R.units,
          c = u.c;
        window.strike(u);
        raidFinish(true);
        return [allC().some(x => x.name === u.name), c.fl || 0, c.wins || 0, w.c.fl, w.c.wins];
      });
      eq(r, [false, 0, 0, 1, 1]);
    }),

  'a trip that comes home: in Normal who was struck down is paid like the others, who starved is not':
    async () => {
      const pays = async (mode, how) => {
        let out;
        await withGame({ seed: 'paid' }, async game => {
          await town(game, mode, 3);
          out = await game.evaluate(how => {
            S.res.food = S.res.wood = 60;
            fight(1, {});
            tripLeave();
            const r = trip(),
              names = r.units.map(u => u.name),
              purseOf = n => allC().find(c => c.name === n)?.life?.coin ?? null;
            r.mist.contract = null;
            r.mist.crystals = 900;
            for (const c of allC()) if (c.life) c.life.coin = 0;
            const was = S.manaCrystals + portal().held;
            withBattle(r, () => {
              if (how === 'hunger') Object.assign(r.units[1], { unfed: true, hunger: 0 });
              if (how) window.strike(r.units[1]);
              raidFinish(true);
            });
            return {
              purses: names.map(purseOf),
              town: Math.round(S.manaCrystals + portal().held - was),
              shares: S.tripReport.shares ?? 0,
            };
          }, how);
        });
        return out;
      };
      const all = await pays('normal', ''),
        struck = await pays('normal', 'blow'),
        starved = await pays('normal', 'hunger'),
        hard = await pays('hardcore', 'blow');
      eq([all.purses, all.town], [[100, 100, 100], 600], 'nobody down');
      eq([struck.purses, struck.town], [[100, 100, 100], 600], 'struck down');
      eq([all.shares, struck.shares], [0, 3], 'the report counts who was paid');
      eq([starved.purses, starved.town], [[150, 0, 150], 600], 'starved');
      eq([hard.purses, hard.town], [[150, null, 150], 600], 'Hardcore');
      eq([starved.shares, hard.shares], [0, 0], 'and is as it was otherwise');
    },

  'on the goblin road in Normal whoever falls is home hurt, and the others walk on': () =>
    withGame(
      {
        seed: 'roadfall',
        query: '?road=goblins',
        init: () => {
          if (!window.location) window.location = { search: '?road=goblins' };
        },
      },
      async game => {
        await town(game, 'normal');
        const r = await game.evaluate(() => {
          delete S.opening;
          roadSetOut();
          const u = R.units[1];
          window.strike(u);
          R.gobs = [];
          for (const o of R.units) if (!o.dead) Object.assign(o, { ...R.map.exit, calm: 99 });
          Object.assign(R.lead, R.map.exit);
          const went = roadTravel(false),
            c = allC().find(c => c.name === u.name);
          return {
            went,
            hurt: isHurt(c),
            party: S.champs.length,
            units: R.units.length,
            fallen: (S.fallen || []).length,
            said: R.msg,
          };
        });
        eq([r.went, r.hurt, r.party, r.units, r.fallen], [true, true, 2, 2, 0], 'on they go');
        ok(/alive/.test(r.said), 'and are told: ' + r.said);
      },
    ),

  'the opening’s street in Normal: a main character who falls lies in bed, and the town goes on':
    () =>
      withGame({ seed: 'street' }, async game => {
        const r = await game.evaluate(() => {
          chooseMode('normal');
          openingStep();
          openingTake(2);
          openingGift();
          openingOn();
          startStreet();
          const name = S.heroName;
          raidStep(0.05);
          raidHurtUnit(R.units[0], 1e6, R.gobs[0]);
          raidStep(0.05);
          raidForget();
          const c = allC().find(c => c.name === name);
          return {
            mode: S.mode,
            step: openingStep(),
            hurt: isHurt(c),
            party: S.champs.length,
            inIt: S.champs.includes(c),
            all: allC().length,
          };
        });
        eq(r, { mode: 'normal', step: '', hurt: true, party: 3, inIt: false, all: 5 });
      }),

  'a fight is the same in both modes, step for step, whoever falls in it': async () => {
    let fell = 0;
    for (const [seed, kind] of [
      ['one', 'town'],
      ['two', 'town'],
      ['three', 'defence'],
      ['four', 'trip'],
    ]) {
      const got = [];
      for (const mode of MODES)
        await withGame({ seed: 'twin ' + seed }, async game => {
          await town(game, mode, 1);
          got.push(
            await game.evaluate(kind => {
              S.res.food = S.res.wood = 60;
              if (kind === 'defence') {
                S.breakQ = 1;
                maybeDefend();
                R.speed = 1;
              } else fight(1, kind === 'trip' ? {} : false);
              const r = R,
                seen = [];
              for (const u of r.units) u.hp = u.max = 15; // (so that somebody falls)
              for (let i = 0; i < 4000 && !r.over; i++) {
                raidStep(0.05);
                if (i % 100 === 0)
                  seen.push([r.units.map(u => [u.hp, u.x, u.y]), r.gobs.map(g => g.hp)]);
              }
              return {
                seen: JSON.stringify(seen),
                end: [r.t, r.killed, !!r.won],
                down: r.units.filter(u => u.dead).length,
              };
            }, kind),
          );
        });
      eq(got[1].end, got[0].end, seed + ', ' + kind + ': how it ends');
      ok(got[1].seen === got[0].seen, seed + ': another fight');
      fell += got[0].down;
    }
    ok(fell > 2, 'too few fell for this to say anything: ' + fell);
  },

  // ---------- which mode a town has ----------
  'a mode is chosen only before anybody lives there; without a choice, or with a strange one, it is Hardcore':
    () =>
      withGame({ seed: 'choose' }, async game => {
        const before = await game.evaluate(() => [S.mode, isNormal(), modeOpen()]);
        await game.found(1);
        const r = await game.evaluate(() => {
          const out = [S.mode, chooseMode('normal'), S.mode, harden(), canHarden()];
          S.mode = 'easy';
          out.push(isNormal());
          delete S.mode;
          out.push(isNormal());
          die(S.champs[1], { L: 0 });
          return [...out, S.fallen.length];
        });
        eq(before, [undefined, false, true], 'nothing chosen yet');
        eq(r, ['hardcore', false, 'hardcore', false, false, false, false, 1]);
      }),

  'a Normal town may become Hardcore, for good, but not while a party is out or somebody is down':
    () =>
      withGame({ seed: 'harden' }, async game => {
        await town(game, 'normal');
        const r = await game.evaluate(() => {
          S.res.food = S.res.wood = 60;
          const out = [];
          fight(1);
          out.push(harden());
          raidForget();
          RUN.busy = false;
          fight(1, {});
          tripLeave();
          raidForget();
          out.push(harden(), S.mode);
          withBattle(trip(), () => raidFinish(true));
          die(S.champs[2], { L: 0 }); // (hurt: the last time that is all)
          const c = allC().find(isHurt);
          out.push(harden(), S.mode, S.hardened > 0, isHurt(c), chooseMode('normal'), S.mode);
          die(S.champs[1], { L: 0 });
          return [...out, S.fallen.length, foundTown(), S.towns.at(-1).mode, S.mode].map(
            x => x ?? '-',
          );
        });
        eq(r, [
          ...[false, false, 'normal', true, 'hardcore', true, true, false, 'hardcore', 1],
          ...['-', 'hardcore', '-'],
        ]);
      }),

  // ---------- no way back from a Hardcore loss ----------
  'an older copy from when the town was Normal is Hardcore too, and the dead stay dead in it':
    async () => {
      const all = async game =>
        game.evaluate(async () => [
          Object.fromEntries(
            ['skyhold', 'skyhold-good', 'skyhold-deaths'].map(k => [k, localStorage.getItem(k)]),
          ),
          await second.lines(),
        ]);
      for (const slain of [false, true]) {
        let old, now, lines, name;
        await withGame({ seed: 'older' }, async game => {
          await town(game, 'normal');
          name = await game.evaluate(() => S.champs[1].name);
          // (In the copy they may just have fallen, as a Normal town knows it: hurt, not dead.)
          await game.evaluate(slain => {
            if (slain) S.slain = [{ n: S.champs[1].name, L: 1, soft: 1 }];
            save();
          }, slain);
          [old] = await all(game);
          await game.evaluate(() => {
            delete S.slain;
            if (!harden()) throw new Error('not Hardcore');
          });
          // Only the change is known so far...
          [now, lines] = await all(game);
        });
        for (const notes of [{ 'skyhold-deaths': now['skyhold-deaths'] }, {}])
          await withGame({ storage: { ...old, ...notes } }, async game => {
            // (The second place answers a moment after the start.)
            const mode = await game.evaluate(async lines => {
              for (const [i, l] of lines.entries()) await second.set('x' + i, l);
              await buryLater();
              return [S.mode, S.slain || 0, JSON.parse(localStorage.getItem('skyhold')).mode];
            }, lines);
            eq(mode, ['hardcore', 0, 'hardcore'], 'the older copy is Hardcore');
          });
        // ...and then somebody dies.
        let note;
        await withGame({ storage: now }, async game => {
          note = await game.evaluate(async name => {
            die(
              allC().find(c => c.name === name),
              { L: 0, by: 'rite' },
            );
            return localStorage.getItem('skyhold-deaths');
          }, name);
        });
        await withGame({ storage: { ...old, 'skyhold-deaths': note } }, async game => {
          const r = await game.evaluate(
            name => [S.mode, allC().some(c => c.name === name), S.fallen?.map(f => f.n)],
            name,
          );
          eq(r, ['hardcore', false, [name]], 'and they are dead there');
        });
      }
    },
  'a sound backup from Normal days takes the mode and the dead of a town whose trip is damaged':
    () =>
      withGame({ seed: 'backup' }, async game => {
        await town(game, 'normal');
        const r = await game.evaluate(() => {
          save();
          const older = JSON.parse(JSON.stringify(S)),
            name = S.champs[1].name;
          older.slain = [{ n: name, L: 1, soft: 1 }];
          harden();
          die(S.champs[1], { L: 0 });
          keepDead(JSON.parse(JSON.stringify(S)), older);
          return [older.mode, older.slain.length, older.slain[0].n === name, older.slain[0].soft];
        });
        eq(r, ['hardcore', 1, true, undefined]);
      }),
  'and whoever is in bed in the newer copy is in bed in the backup': () =>
    withGame({ seed: 'backup2' }, async game => {
      await town(game, 'normal');
      const r = await game.evaluate(() => {
        const older = JSON.parse(JSON.stringify(S)),
          c = S.champs[1];
        die(c, { L: 0 });
        keepDead(JSON.parse(JSON.stringify(S)), older);
        const o = older.bench.find(x => x.name === c.name);
        return [o?.hurtUntil === c.hurtUntil, older.mode, older.champs.length, validIsland(older)];
      });
      eq(r, [true, 'normal', 2, true]);
    }),
  'a save with a mode nobody knows is not read as Normal': () =>
    withGame({ seed: 'forged' }, async game => {
      await game.found(1);
      const r = await game.evaluate(() => {
        const s = JSON.parse(JSON.stringify(S));
        s.v = 12;
        s.mode = 'normal'; // (a founded town of an older version: there was no such thing)
        localStorage.setItem('skyhold', JSON.stringify(s));
        const up = load().mode;
        s.v = SAVE_V;
        s.mode = 'soft';
        return [up, validIsland(s)];
      });
      eq(r, ['hardcore', false]);
    }),
});
