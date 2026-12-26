// Moods, grief, friendships and rivalries (js/lodge.js, js/relationships.js, js/combat.js): what
// makes a champion happy or afraid, and what it does to them.
const { withGame, eq, ok } = require('./lib');

/* global quiet, toward */
// A town in which nothing but the case itself touches a mood, and toward(c): what c's mood moves
// toward, found from what one hour of the town does to it.
function still() {
  const now = Date.now();
  Date.now = () => now;
  WANDER.find = WANDER.item = WANDER.cheer = WANDER.meet = 0;
  LEISURE.spots.lodge.cheer = LEISURE.spots.lodge.bond = 0;
  TAX.due = 0;
  for (const w of Object.values(WX)) delete w.hap;
  Object.assign(globalThis, {
    // Noon, everyone calm, with no wishes; the first n of the reserve have beds, fed by a cook.
    quiet(n) {
      setWorld(new Date(2026, 2, 3, 12).getTime());
      S.hapT = worldNow();
      S.res.food = 5000;
      S.rel = {};
      const guests = S.bench.slice(0, n),
        cook = S.champs[0];
      for (const c of allC()) {
        Object.assign(c, { hap: 50, rs: 50, soc: 50, wish: [], pers: 'Kind' });
        c.life = { coin: 0, trust: 0, training: 0, room: 'Fern', night: nightOf(worldNow()) };
        delete c.grief;
        if (!guests.includes(c) && c !== cook) c.life.stable = { nights: 1, why: 'poor' };
      }
      S.lodge.rooms = guests.map(c => c.name);
      lodgeFix();
      S.lodge.chefs[0] = cook.name;
      return guests;
    },
    toward(c) {
      c.hap = 50;
      S.hapT = worldNow() - 36e5;
      hapTick();
      // (Each hour goes 15 in 100 of the way.)
      return Math.round((50 + (c.hap - 50) / 0.15) * 10) / 10;
    },
  });
}
const calm = (n, fn) =>
  withGame({ seed: 'moods' }, async game => {
    await game.found(n);
    await game.evaluate(still);
    await fn(game);
  });

module.exports = {
  'a better inn, patrols, company, fair weather and what they wished for make guests happier': () =>
    calm(6, async game => {
      const r = await game.evaluate(() => {
        const [a] = quiet(2),
          out = { plain: toward(a) };
        S.def.guards = [{ n: S.bench[5].name, pat: false }];
        out.watch = toward(a);
        S.def.guards[0].pat = true;
        out.patrol = toward(a);
        S.def.guards = [];
        a.soc = 90;
        out.two = toward(a); // (two guests are no company)
        const third = S.bench[2];
        S.lodge.rooms[2] = third.name;
        delete third.life.stable;
        out.lively = toward(a);
        a.soc = 10;
        out.shy = toward(a);
        a.soc = 50;
        for (const w of Object.values(WX)) w.hap = -5;
        out.heat = toward(a);
        for (const w of Object.values(WX)) delete w.hap;
        a.wish = ['lamp', 'rug'];
        out.wishing = toward(a);
        S.decor = { lodge: [{ f: 'lamp' }] };
        out.one = toward(a);
        S.decor.lodge.push({ f: 'rug' });
        out.both = toward(a);
        a.wish = [];
        a.grief = { n: 'x', h: 50 };
        out.grief = toward(a);
        delete a.grief;
        out.stable = toward(S.bench[4]);
        out.cook = toward(S.champs[0]);
        S.lodge.lv = 4;
        lodgeFix();
        out.better = toward(a);
        S.lodge.lv = 5;
        S.def.guards = [{ n: S.bench[5].name, pat: true }];
        out.best = toward(a);
        S.res.food = 0;
        out.hungry = (toward(a), toward(a));
        S.lodge.hp = 0;
        out.wrecked = toward(a);
        return out;
      });
      eq(r, {
        plain: 70, // 60, and 10 for each level of the inn
        watch: 70,
        patrol: 75,
        two: 70,
        lively: 74,
        shy: 66,
        heat: 65,
        wishing: 70,
        one: 76,
        both: 82,
        grief: 55,
        stable: 40,
        cook: 60,
        better: 100,
        best: 100, // (never more)
        hungry: 35,
        wrecked: 40,
      });
    }),
  'a mood above 80 lends a tenth of strength, a low one costs some, and resolve drifts back to 50':
    () =>
      calm(1, async game => {
        const r = await game.evaluate(() => {
          const [a] = quiet(1),
            at = h => {
              a.hap = h;
              return mood(a).m;
            };
          a.eq = {};
          a.hap = 50;
          a.rs = 69;
          const plain = stats(a);
          a.rs = 70;
          const brave = stats(a);
          const moods = [100, 80, 79, 50, 49, 25, 24, 0].map(at);
          a.rs = 100;
          const low = S.champs[1];
          low.rs = 0;
          toward(a);
          return {
            moods,
            // (Health shows a twentieth in whole numbers; a weak champion's attack may not.)
            brave: [brave.hp / plain.hp, brave.atk - plain.atk],
            rs: [a.rs, low.rs].map(x => Math.round(x * 10)),
          };
        });
        eq(r.moods, [1.1, 1.1, 1, 1, 0.95, 0.95, 0.85, 0.85], 'health and attack');
        ok(
          Math.abs(r.brave[0] - 1.05) < 0.02 && r.brave[1] >= 0,
          'a twentieth stronger from 70 resolve: ' + r.brave,
        );
        eq(r.rs, [985, 15], 'three in 100 of the way back, up or down');
      }),
  'a friend’s death costs mood and resolve and is mourned a day, a best friend’s twice as long':
    () =>
      calm(6, async game => {
        const r = await game.evaluate(() => {
          quiet(0);
          const [best, friend, known, rival, self] = S.bench;
          for (const [c, v] of [
            [best, 60],
            [friend, 30],
            [known, 29],
            [rival, -80],
          ])
            relAdd(self.name, c.name, v);
          const look = c => [c.hap, c.rs, c.grief?.h || 0, c.grief?.n === self.name],
            lines = die(self, { L: 0, by: 'rite' });
          const after = [best, friend, known, rival].map(look);
          // Another friend dies soon after: the longer grief stays, and nothing falls below 0.
          relAdd(best.name, known.name, 40);
          best.grief.h = 40;
          Object.assign(best, { hap: 4, rs: 3 });
          die(known, { L: 0, by: 'rite' });
          return {
            after,
            lines: lines.length,
            again: [best.hap, best.rs, best.grief.h],
            who: best.memories.map(m => m.kind + (m.who === self.name || m.who === known.name)),
          };
        });
        eq(
          r.after,
          [
            [30, 35, 48, true],
            [40, 42, 24, true],
            [50, 50, 0, false],
            [50, 50, 0, false],
          ],
          'mood, resolve and hours of grief: best friend, friend, acquaintance, rival',
        );
        eq(r.lines, 2, 'the player is told of both');
        eq(r.again, [0, 0, 40], 'the second loss');
        eq(r.who, ['grieftrue', 'grieftrue'], 'they remember both');
      }),
  'nobody out in the Mist is dissolved, even asked about before they left; one at home still is':
    () =>
      calm(4, async game => {
        const r = await game.evaluate(() => {
          const [away, home] = S.bench,
            here = c => allC().includes(c),
            had = S.res.essence || 0;
          S.trip = { team: [away.name] };
          const alone = [synth([away.name]), here(away), (S.res.essence || 0) - had],
            gain = essOf(home),
            said = synth([away.name, home.name]);
          return {
            alone,
            why: t('trip.isOut', { name: away.name }),
            told: said.includes(t('trip.isOut', { name: away.name })),
            both: [here(away), here(home), S.res.essence - had === gain],
          };
        });
        eq(r.alone, [r.why, true, 0], 'refused, and the player is told why');
        eq([r.told, r.both], [true, [true, false, true]], 'asked with another');
      }),
  'someone dissolved is mourned half as much, and the town keeps their essence and gear': () =>
    calm(4, async game => {
      const r = await game.evaluate(() => {
        quiet(0);
        const [gone, friend] = S.bench;
        Object.assign(gone, { star: 3, tier: 2, fl: 4 });
        relAdd(gone.name, friend.name, 70);
        gone.inv[0] = { k: 'firebomb', q: 2 };
        const gear = Object.values(gone.eq).length,
          stash = S.stash.length,
          text = synth([gone.name, 'Nobody']);
        return {
          essence: S.res.essence,
          gone: !allC().includes(gone),
          fallen: (S.fallen || []).length,
          friend: [friend.hap, friend.rs],
          gear: S.stash.length - stash - gear,
          told: text.includes('290') && text.includes(friend.name),
          again: synth([gone.name]),
          still: S.res.essence,
        };
      });
      eq(r, {
        essence: 290, // 20 × 3 × 3, half as much again for two tiers, 5 for each of 4 levels
        gone: true,
        fallen: 0,
        friend: [40, 42.5],
        gear: 1,
        told: true,
        again: '',
        still: 290,
      });
    }),
  'dissolving pays by stars, tier and climb, never for the party or in a battle, and in no other coin':
    () =>
      calm(6, async game => {
        const r = await game.evaluate(() => {
          const of = (star, tier, fl) => essOf({ star, tier, fl }),
            pays = [of(1, 0, 0), of(1, 1, 0), of(2, 1, 0), of(3, 2, 4), of(6, 4, 0)],
            all = () => JSON.stringify([allC().map(c => c.name), S.res, townMoney(), portal()]),
            [party, one, two] = [S.champs[0], S.bench[0], S.bench[1]],
            was = all(),
            no = [synth([party.name])];
          RUN.busy = true;
          no.push(synth([one.name]));
          RUN.busy = false;
          const same = all() === was;
          // With savings and a debt: neither reaches the town.
          Object.assign(resident(one), { coin: 700 });
          two.owes = 400;
          const money = [townMoney(), portal().held],
            want = essOf(one) + essOf(two),
            res = { ...S.res };
          synth([one.name, two.name, one.name]);
          const more = Object.keys(S.res).filter(k => S.res[k] !== (res[k] || 0));
          return {
            pays,
            no,
            same,
            gone: [one, two].filter(c => allC().includes(c)).length,
            essence: S.res.essence - (res.essence || 0) === want,
            more,
            money: [townMoney(), portal().held].join() === money.join(),
          };
        });
        eq(r.pays, [20, 25, 100, 290, 1440], 'star essence');
        eq([r.no, r.same], [['', ''], true], 'the party, and anyone during a battle, stay');
        eq([r.gone, r.essence, r.more], [0, true, ['essence']], 'each once, for essence alone');
        ok(r.money, 'no crystals: not their savings, nor what they owed');
      }),
  'friends side by side are stronger, rivals weaker, by 15 in 100 at most': () =>
    calm(6, async game => {
      const r = await game.evaluate(() => {
        quiet(0);
        const [a, ...o] = allC(),
          mul = (...v) => {
            S.rel = {};
            v.forEach((x, i) => relAdd(a.name, o[i].name, x));
            return Math.round(bondMul(a, [a, ...o.slice(0, v.length)]) * 100);
          };
        return [
          mul(0),
          mul(29),
          mul(30),
          mul(59),
          mul(60),
          mul(60, 30),
          mul(-29),
          mul(-30),
          mul(60, -30),
          mul(90, 90, 90, 90),
          mul(-90, -90, -90, -90, -90, -90),
        ];
      });
      eq(r, [100, 100, 103, 103, 105, 108, 100, 97, 102, 115, 85]);
    }),
  'living and working together brings people closer, and those who clash further apart': () =>
    calm(6, async game => {
      const r = await game.evaluate(() => {
        const guests = quiet(2),
          [a, b] = guests,
          [, , c, d, e, f] = S.bench,
          v = (x, y) => Math.round(relV(x.name, y.name) * 100) / 100;
        S.plots[0] = { k: 'farm', l: 3, hp: 180, w: [c.name, d.name] };
        S.def.guards = [e, f].map(x => ({ n: x.name }));
        relHour();
        const out = { room: v(a, b), farm: v(c, d), guard: v(e, f), apart: v(a, c) };
        // The sociable make friends sooner.
        S.rel = {};
        a.soc = b.soc = 90;
        relHour();
        out.sociable = v(a, b);
        c.pers = 'Hot-headed';
        d.pers = 'Proud';
        c.soc = d.soc = 90;
        S.rel = {};
        relHour();
        out.clash = v(c, d);
        relAdd(a.name, b.name, 500);
        relAdd(c.name, d.name, -500);
        relAdd(a.name, a.name, 50);
        out.most = [v(a, b), v(c, d), v(a, a)];
        return out;
      });
      eq(r, {
        room: 0.4,
        farm: 0.4,
        guard: 0.4,
        apart: 0,
        sociable: 0.72,
        clash: -0.24,
        most: [100, -100, 0],
      });
    }),
  'a won battle lifts those who fought, a lost one and every death weigh on them and on the town':
    () =>
      calm(5, async game => {
        const r = await game.evaluate(() => {
          const after = (win, dead) => {
            quiet(0);
            S.bench.push(...S.champs.splice(3));
            for (const c of S.champs) c.inv = [];
            const team = S.champs.map((c, i) => ({ ...c, hp: i < dead ? 0 : 10 })),
              fought = S.champs[2],
              stayed = S.bench[0];
            Object.assign(stayed, { star: 1, lv: 1 });
            Object.assign(S.bench[1], { star: 3, lv: 11 });
            runResult(win, team, 1);
            const out = [
              [fought.hap, fought.rs],
              [stayed.hap, stayed.rs],
              Math.round(S.bench[1].rs * 10) / 10,
            ];
            S.champs = S.champs.concat(S.bench.splice(2, dead));
            return out;
          };
          return { won: after(true, 0), lost: after(false, 0), dear: after(true, 1) };
        });
        eq(r.won, [[55, 56], [50, 52], 52], 'won, nobody died');
        eq(r.lost, [[42, 46], [50, 50], 50], 'lost, nobody died');
        // (The experienced take a death in the town less hard: 0.7 of it.)
        eq(r.dear, [[51, 47], [50, 42], 44.4], 'won, but someone died');
      }),
};
