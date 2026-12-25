// The trial of a much bigger land (js/bigland.js, js/biglandway.js): the same seed makes the same
// land, every place in it can be walked to, the way across is found without looking everywhere, and
// what is far away sleeps. (The built game has no such land.)
const { withGame, ok, eq } = require('./lib');
const land = (seed, fn, arg) =>
  process.env.TEST_DIST
    ? undefined
    : withGame({ seed }, async game => {
        await game.evaluate(() => {
          /** What the land looks like, in one number. */
          globalThis.sumOf = m => {
            let h = 7;
            const add = v => (h = (Math.imul(h, 31) + Math.round(v * 100)) | 0);
            m.land.kind.forEach(add);
            m.camps.forEach(k => (add(k.x), add(k.y), add(k.n)));
            for (let r = 0; r < m.land.pieces.rows; r++)
              for (let c = 0; c < m.land.pieces.cols; c++)
                for (const p of landPiece(m, c, r)) (add(p.x), add(p.y), add(p.a), add(p.s));
            return h;
          };
        });
        await fn(game, arg);
      });

module.exports = {
  'the same seed makes the same land, and another seed another': () =>
    land('same', async game => {
      const [a, b, c] = await game.evaluate(() => {
        const one = globalThis.sumOf(makeLand(5));
        for (let i = 0; i < 9; i++) rand(); // (the game's own dice have no part in it)
        return [one, globalThis.sumOf(makeLand(5)), globalThis.sumOf(makeLand(6))];
      });
      eq(b, a, 'seed 5 again');
      ok(c !== a, 'seed 6 is another land');
    }),
  'every place can be walked to from the gate, whatever the seed': () =>
    land('reach', async game => {
      const bad = await game.evaluate(() => {
        const out = [];
        for (let seed = 1; seed <= 12; seed++) {
          const m = makeLand(seed),
            at = p => Math.floor(p.y / DCELL) * m.cols + Math.floor(p.x / DCELL),
            met = flood(m.grid, m.cols, at(m.start));
          for (let i = 0; i < m.grid.length; i++)
            if (m.grid[i] && !met[i]) {
              out.push(`${seed}: open ground nobody can reach`);
              break;
            }
          for (const s of [...m.land.sites, ...m.camps])
            if (s.k !== 'ring' && !met[at(s)]) out.push(`${seed}: ${s.name}`);
          for (const s of m.land.sites) {
            const c = chestAt(s);
            if (c && !met[at(c)]) out.push(`${seed}: the chest at ${s.name}, a ${s.k}`);
            if (s.k === 'stag' && !s.goal) out.push(`${seed}: ${s.name} leads nowhere`);
          }
          if (m.camps.length < 30) out.push(`${seed}: only ${m.camps.length} camps`);
        }
        return out;
      });
      eq(bad, [], 'out of reach');
    }),
  'there are many kinds of place, and none lies beside another of its own': () =>
    land('kinds', async game => {
      const bad = await game.evaluate(() => {
        const out = [];
        for (let seed = 1; seed <= 12; seed++) {
          const { sites } = makeLand(seed).land,
            kinds = new Set(sites.map(s => s.k));
          for (const k in LANDPLACES) if (!kinds.has(k)) out.push(`${seed}: no ${k}`);
          for (const a of sites)
            for (const b of sites)
              if (a.i < b.i && a.k === b.k && sideBySide(a, b)) out.push(`${seed}: two of ${a.k}`);
        }
        return out;
      });
      eq(bad, [], 'kinds');
    }),
  'a way is found to every place, and no search looks at the whole land': () =>
    land('way', async game => {
      const r = await game.evaluate(() => {
        const r = startBigLand(1),
          m = r.map,
          bad = [];
        let most = 0;
        for (const s of [...m.land.sites.filter(s => s.k !== 'ring'), ...m.camps]) {
          // Asked again and again, as whoever walks it does.
          let at = { ...m.start },
            n = 0;
          while (rdist(at, s) > 1 && n++ < 200) {
            const pts = m.land.way(at, s);
            if (!pts?.length) break;
            let was = at;
            for (const p of pts) {
              if (!dWalk(p.x, p.y, true)) bad.push(`${s.name}: through a wall`);
              if (rdist(p, was) > 65) bad.push(`${s.name}: a leap of ${Math.round(rdist(p, was))}`);
              was = p;
            }
            at = was;
          }
          if (rdist(at, s) > 1) bad.push(`${s.name}: not reached`);
          most = Math.max(most, m.land.look.most);
        }
        return { bad: bad.slice(0, 5), most, all: m.grid.length };
      });
      eq(r.bad, [], 'ways');
      ok(r.most < r.all / 6, `one search looked at ${r.most} of ${r.all} squares`);
    }),
  'a party walks from the gate to the far end, and only what is near is awake': () =>
    land('walk', async game => {
      const r = await game.evaluate(() => {
        const r = startBigLand(1),
          { asleep, hidden } = r.map.land,
          // (a thief may get away, and a stag that is hurt)
          here = () =>
            [...r.gobs, ...[asleep, hidden].flatMap(m => [...m.values()].flat())].filter(
              g => !g.thief && !g.elite,
            ).length,
          all = here();
        for (const u of r.units) Object.assign(u, { hp: 1e7, max: 1e7, atk: 1e5 });
        const goal = r.map.camps.find(k => k.boss);
        let most = 0,
          i = 0,
          lost = 0,
          walled = 0;
        for (; i < 12000 && rdist(r.lead, goal) > 90; i++) {
          if (!r.dest) delveTap(goal.x, goal.y + 40);
          for (const u of r.units) ((u.hunger = 100), (u.unfed = false));
          raidStep(0.05);
          walled += r.gobs.filter(g => !g.dead && !dWalk(g.x, g.y)).length;
          most = Math.max(most, r.gobs.length);
          lost = Math.max(lost, Math.abs(all - here()));
        }
        return { there: rdist(r.lead, goal), most, all, lost, walled, secs: i * 0.05 };
      });
      ok(r.there <= 90, `still ${Math.round(r.there)} away after ${r.secs} s`);
      ok(r.most < r.all / 2, `${r.most} of ${r.all} monsters awake at once`);
      eq(r.walled, 0, 'monsters seen standing in a wall');
      eq(r.lost, 0, 'monsters lost on the way');
    }),
  'no monster there is stronger than the strongest of the Mist today': () =>
    land('strong', async game => {
      await game.found(2);
      const [mist, big] = await game.evaluate(() => {
        // The strongest there may be: the most health and attack of any kind, by boss or not.
        const top = gobs =>
          [true, false].map(b => {
            const list = gobs.filter(g => !!g.boss === b);
            return [Math.max(...list.map(g => g.max)), Math.max(...list.map(g => g.atk))];
          });
        S.res.food = S.res.wood = 60;
        startDungeon(1, { fed: 1 });
        const mist = top(R.gobs);
        startBigLand(1);
        const all = [R.map.land.asleep, R.map.land.hidden].flatMap(m => [...m.values()].flat());
        // (a sleeper, one alone at its place, is held against the chiefs)
        return [mist, top([...R.gobs, ...all].map(g => ({ ...g, boss: g.boss || g.elite })))];
      });
      big.forEach((kind, i) =>
        kind.forEach((n, j) => ok(n <= mist[i][j] * 1.0001, `${n} is over ${mist[i][j]}`)),
      );
    }),
  'each kind of place plays its own way': () =>
    land('play', async game => {
      const r = await game.evaluate(() => {
        // A party nobody can hurt, set down near a place of one kind; then the time it is given.
        const go = (kind, far, fn, night = false) => {
            const r = startBigLand(1),
              m = r.map,
              i = m.camps.findIndex(k => m.land.sites[k.site].k === kind),
              s = m.land.sites[m.camps[i].site];
            if (night) r.t = r.mist.hour * 13;
            r.mist.rollAt = 1e9; // (no hunters of the Mist's own)
            const to = (p, d) =>
              r.units.forEach((u, n) => {
                const q = dSnap(p.x + n * 12, p.y + d);
                Object.assign(u, { ...q, home: null, hp: 1e7, max: 1e7, hunger: 100 });
              });
            const run = secs => {
              for (let t = 0; t < secs; t += 0.05) raidStep(0.05);
            };
            to(s, far);
            landRest(r);
            run(0.3);
            return fn({
              r,
              m,
              s,
              to,
              run,
              all: () => r.gobs.filter(g => g.camp === i && !g.dead),
              said: () => r.mist.log.map(l => l.text).join(' | '),
            });
          },
          out = {};
        go('ambush', 260, ({ r, s, to, run, all }) => {
          out.unseen = all().filter(g => r.t >= g.spawnAt).length;
          to(s, 60);
          run(0.3);
          out.sprung = all().filter(g => g.aggro).length;
        });
        go('sleeper', 150, ({ r, m, s, to, run, all }) => {
          run(3);
          out.asleep = !all()[0].aggro;
          to(s, 20);
          run(0.3);
          out.woken = all()[0].aggro;
        });
        for (const night of [false, true])
          go(
            'den',
            500,
            ({ run, all }) => (run(0.3), (out[night ? 'dark' : 'day'] = all().length)),
            night,
          );
        go('shrine', 40, ({ r }) => (out.shown = r.fog.seen.filter(Boolean).length));
        go('chant', 40, ({ r, run, all }) => {
          for (const g of r.gobs) g.hp = g.max = 1e7;
          // Within reach of others, whom it makes hit harder.
          out.sung = 0;
          for (let i = 0; i < 80; i++) {
            run(0.1);
            out.sung = Math.max(
              out.sung,
              all().filter(g => g.k !== 'goblin_shaman' && g.fury > 0).length,
            );
          }
        });
        go('cart', 120, ({ r, run, all }) => {
          for (const g of r.gobs) g.hp = g.max = 1e7;
          const thief = all().find(g => g.thief),
            at = { x: thief.x, y: thief.y };
          run(5);
          out.ran = rdist(thief, at);
        });
        go('stag', 200, ({ r, s, to, run, all, said }) => {
          const stag = all()[0];
          for (let i = 0; i < 40 && all().length; i++) {
            to(stag, 80);
            run(1.5);
          }
          out.led = rdist(stag, s.goal);
          out.words = said();
        });
        return out;
      });
      eq([r.unseen, r.sprung], [0, 6], 'an ambush: seen before, and sprung');
      eq([r.asleep, r.woken], [true, true], 'the sleeper sleeps, and wakes');
      eq([r.day, r.dark], [1, 6], 'wolves at the den by day, by night');
      ok(r.shown > 2000, `the stones showed ${r.shown} squares`);
      ok(r.sung > 0, 'a chant from the pen');
      ok(r.ran > 200, `the thief ran ${Math.round(r.ran)}`);
      ok(r.led < 45, `the stag stopped ${Math.round(r.led)} from the chest: ${r.words}`);
    }),
  'nothing done there is written to the phone': () =>
    land('unsaved', async game => {
      await game.found(2);
      const [was, now] = await game.evaluate(() => {
        save();
        const kept = () => ['skyhold', 'skyhold-good', 'skyhold-deaths'].map(k => store.get(k)),
          was = kept();
        const r = startBigLand(1);
        raidFall(r.units[0]);
        for (let i = 0; i < 40; i++) raidStep(0.05);
        save();
        return [was, kept()];
      });
      ok(was[0], 'the town was saved');
      eq(now, was, 'what the phone keeps');
    }),
};
