// The owner's rules (CLAUDE.md), said once more from the outside, by the rules alone: every battle
// starts at full health; a healer stays worth more than all a champion can give
// themselves; a dungeon battle and a town's defense are fought to the end; and a town kept by a
// newer version of the game, which may know of deaths this one does not, is left as it is.
const fs = require('fs'),
  path = require('path'),
  { withGame, eq, ok, ROOT } = require('./lib'),
  { party } = require('../party');

module.exports = {
  'every battle starts at full health: below the town, at its gate and out in the Mist': () =>
    withGame({ seed: 'full' }, async game => {
      await game.found(5);
      const r = await game.evaluate(() => {
        // Whatever state they are in: still recovering from the last fight, hungry and low.
        for (const c of allC())
          Object.assign(c, { recoveringUntil: worldNow() + 864e5, hunger: 5, hap: 30, rs: 60 });
        S.champs = S.champs.slice(0, 3);
        S.res.food = S.res.wood = 500;
        const town = allC().length,
          full = () => R.units.every(u => u.hp === u.max && u.max >= stats(u.c).hp),
          leave = () => {
            // Everyone is hurt when it ends.
            for (const u of R.units) u.hp = 1;
            raidForget();
            RUN.busy = false;
          },
          res = {};
        for (const n of [1, 2]) {
          startDungeon(1);
          res['dungeon ' + n] = [R.units.length, full()];
          leave();
        }
        S.breakQ = 2;
        for (const n of [1, 2]) {
          startDefense();
          res['defense ' + n] = [R.units.length === town, full()];
          leave();
        }
        for (const n of [1, 2]) {
          startDungeon(1, { fed: 7 });
          res['trip ' + n] = [R.units.length, !!R.mist, full()];
          leave();
          delete S.trip;
        }
        return res;
      });
      eq(
        r,
        {
          'dungeon 1': [3, true],
          'dungeon 2': [3, true],
          'defense 1': [true, true],
          'defense 2': [true, true],
          'trip 1': [3, true, true],
          'trip 2': [3, true, true],
        },
        'who fights (at the gate: the whole town), and whether all of them are whole',
      );
    }),

  'whatever spells a healer was dealt, their healing is more than Second Wind, Blood Thirst and renewing gear give two champions together':
    () =>
      withGame({ seed: 'worth' }, async game => {
        const r = await game.evaluate(() => {
          const mk = (name, role, cls, more) => {
            const c = { name, role, star: 1, tier: 1, v: 1, cls, ...more };
            addCls(c);
            ensureInv(c);
            return c;
          };
          // Every pair of spells the dice can deal a 1★ healer: always a quick one among them
          // (pickHeals in js/units.js).
          const ids = Object.keys(HEAL_SKILLS),
            quick = id => ['instant', 'cast'].includes(HEAL_SKILLS[id].type),
            pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b])),
            dealt = pairs.filter(p => p.some(quick)),
            ring = Object.keys(BASES).find(b => BASES[b].stat?.regen && BASES[b].k === 'ring'),
            out = { dealt: dealt.length, regen: 0, unused: [], rows: [] };
          for (const heals of dealt) {
            // A tank and a brawler with their own healing learned, each wearing the best renewing
            // piece the goblin town can drop, and a healer of the same star.
            const T = mk('Bram', 'tank', undefined, { tskills: ['wind'] }),
              D = mk('Wren', 'damage', 'Brawler', { dskills: ['thirst'] }),
              H = mk('Ilse', 'healer', undefined, { heals });
            for (const c of [T, D])
              c.eq.ring1 = { k: 'ring', b: ring, p: 1 + QUALITY.length, n: BASES[ring].n };
            out.regen = eqBonus(T).regen;
            S.champs = [T, D, H];
            S.bench = [];
            S.started = true;
            startDungeon(1);
            R.map.grid.fill(1);
            const [t, d] = R.units,
              g = R.gobs.find(g => !g.boss && !g.rng);
            // One goblin beside them that neither strikes nor falls; the two are kept hurt, so that
            // every bit of healing has somewhere to go.
            R.gobs = [g];
            Object.assign(g, { k: 'goblin', captain: false, x: t.x + 20, y: t.y - 10, spd: 0 });
            Object.assign(g, { hx: g.x, hy: g.y, hp: 1e7, max: 1e7, def: 0, atk: 0, cd: 1e9 });
            Object.assign(g, { aggro: true, tgt: t, threat: new Map([[t, 5]]) });
            Object.assign(d, { x: g.x + 20, y: g.y });
            const at = [],
              used = [0, 0],
              waits = [0, 0];
            for (let i = 1; i <= 180 * 20; i++) {
              // (The brawler not so badly that they fall back to the healer: RAID.retreatAt.)
              if (i % 20 === 0) {
                t.hp = Math.min(t.hp, t.max * 0.3);
                d.hp = Math.min(d.hp, d.max * 0.5);
              }
              // The player uses both skills the moment they are ready: the most they can give.
              raidCast(t, 'r:wind');
              raidCast(d, 'd:thirst');
              raidStep(0.05);
              // (Used by them or by the player: the wait has begun anew.)
              [t.rcd || 0, d.hcd?.thirst || 0].forEach((s, j) => {
                if (s > waits[j]) used[j]++;
                waits[j] = s;
              });
              if (i % 1200 === 0) at.push([Math.round(R.healed || 0), Math.round(R.regained || 0)]);
            }
            // (In three minutes the one is ready 5 times, the other 12.)
            if (used[0] < 4 || used[1] < 10) out.unused.push(heals);
            out.rows.push([heals.join('+'), at[0], at[2]]);
            raidForget();
            RUN.busy = false;
          }
          return out;
        });
        ok(r.dealt > 20 && r.regen > 0, 'many healers, and gear that renews');
        eq(r.unused, [], 'Second Wind and Blood Thirst were used every time');
        const less = r.rows.filter(([, one, three]) => !(one[0] > one[1] && three[0] > three[1]));
        eq(less, [], 'healers who gave less than the two gave themselves, in 1 minute or in 3');
      }),

  'a dungeon battle is fought to the end: over only when won, or when everyone has fallen': () =>
    withGame({ seed: 'to-the-end' }, async game => {
      const r = await game.evaluate(`() => {
        const begin = () => {
            (${party})(1, 1);
            window.skyAuto = true;
            S.last = '';
            startDungeon(1);
            if (R.raf) cancelAnimationFrame(R.raf);
          },
          // Steps until it is over; early: whether it was ever over with someone standing and a
          // camp on the way not freed.
          play = each => {
            let n = 0;
            while (!R.over && n++ < 40000) {
              each?.();
              raidStep(0.05);
            }
            const out = {
              over: R.over,
              last: S.last,
              standing: R.units.filter(u => !u.dead).length,
              freed: R.map.camps.every(k => k.freed || k.side),
              town: allC().length,
              fallen: (S.fallen || []).length,
            };
            raidForget();
            RUN.busy = false;
            return out;
          };
        const res = {};
        // Champions nothing can kill: it ends in a win, with every camp on the way freed.
        begin();
        res.win = play(() => R.units.forEach(u => (u.hp = u.max)));
        // Goblins nothing can kill, who hit hard: two fallen of three is not the end, three is.
        begin();
        let two = null;
        res.loss = play(() => {
          R.gobs.forEach(g => Object.assign(g, { hp: g.max, aggro: true }));
          const up = R.units.filter(u => !u.dead);
          if (up.length === 1 && !two) two = { over: R.over, last: S.last };
          // (One falls at a time.)
          up.forEach((u, i) => (u.hp = i ? u.max : Math.min(u.hp, 1)));
        });
        res.two = two;
        return res;
      }`);
      eq(
        r.win,
        { over: true, last: 'win', standing: 3, freed: true, town: 3, fallen: 0 },
        'won: all three stand in a freed town',
      );
      eq(r.two, { over: false, last: '' }, 'with two of three fallen the last one fights on');
      eq(
        r.loss,
        { over: true, last: 'loss', standing: 0, freed: false, town: 0, fallen: 3 },
        'lost: nobody left, and nobody comes home',
      );
    }),

  'a town’s defense is fought to the end: until every invader is dead or in, or no defender stands':
    () =>
      withGame({ seed: 'gate-end' }, async game => {
        await game.found(4);
        const r = await game.evaluate(() => {
          const begin = () => {
              S.breakQ = 1;
              window.skyAuto = true;
              startDefense();
              R.speed = 1;
              R.brief = '';
              return R.units.length;
            },
            play = each => {
              let n = 0,
                early = 0;
              while (!R.over && n++ < 60000) {
                each();
                raidStep(0.05);
                const left = R.gobs.some(g => !g.dead),
                  up = R.units.some(u => !u.dead);
                if (R.over && left && up) early++;
              }
              const out = {
                over: R.over,
                early,
                left: R.gobs.filter(g => !g.dead).length,
                in: R.breached,
                standing: R.units.filter(u => !u.dead).length,
                waiting: S.breakQ,
              };
              raidForget();
              RUN.busy = false;
              return out;
            };
          const res = {};
          res.town = allC().length;
          res.n = begin();
          res.held = play(() => R.units.forEach(u => (u.hp = u.max)));
          res.living = allC().length;
          begin();
          res.fell = play(() => {
            // (The defenders stand at the invaders' side, and nobody slips past to the gate meanwhile:
            // whether all the invaders got in first, which ends it too, would be up to the dice.)
            const line = R.map.gate.y - 60;
            for (const g of R.gobs)
              if (!g.dead)
                Object.assign(g, { hp: 1e7, max: 1e7, gateT: 0, y: Math.min(g.y, line) });
            const near = R.gobs.find(g => !g.dead);
            for (const u of R.units) if (!u.dead) Object.assign(u, { x: near.x + 15, y: near.y });
            R.units.forEach(u => !u.dead && (u.hp = Math.min(u.hp, 1)));
          });
          res.after = [allC().length, (S.fallen || []).length];
          return res;
        });
        const n = r.town;
        ok(n >= 5, 'a town of ' + n);
        eq(r.n, n, 'the whole town defends');
        eq(
          r.held,
          { over: true, early: 0, left: 0, in: 0, standing: n, waiting: 0 },
          'held: every invader dead, nobody in',
        );
        eq(r.living, n, 'all of them live');
        eq(
          r.fell,
          { over: true, early: 0, left: 0, in: r.fell.in, standing: r.fell.standing, waiting: 0 },
          'overrun: it ended only with every invader in the town or dead',
        );
        // (Invaders that cannot be killed either cut the defenders down or walk past them into the
        // town: which, depends on where each stands, and the built file places them as the screen
        // does. Either way it ended as the rule says, and whoever fell stays dead.)
        ok(r.fell.standing === 0 || r.fell.in > 0, 'nobody stands, or the invaders got in');
        eq(r.after, [r.fell.standing, n - r.fell.standing], 'whoever fell is dead, for good');
      }),

  'no rule ends a battle as a retreat: nothing in the game asks for one': () => {
    const dir = path.join(ROOT, 'js'),
      asks = [];
    let ends = 0;
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      // A battle ends won or not: raidFinish(win), dungeonFinish(win) and defenseFinish() take nothing
      // else, where they are written and where they are called.
      for (const m of src.matchAll(/\b(raidFinish|dungeonFinish|defenseFinish)\(([^()]*)\)/g)) {
        const given = m[2].split(',').filter(a => a.trim()).length;
        ends++;
        if (given !== (m[1] === 'defenseFinish' ? 0 : 1)) asks.push(`${f}: ${m[0]}`);
      }
      // Nor has it words for one. (A wounded brawler falling back to the healer goes on fighting.)
      if (f === 'text.js')
        for (const m of src.matchAll(/^ {2}'raid\.[^\n]*(?:\n {4}[^\n]*)*/gm))
          if (
            /retreat|f[ae]ll(?:ing|s)? back/i.test(m[0]) &&
            !m[0].includes("'raid.state.retreat'")
          )
            asks.push(`${f}: ${m[0].trim()}`);
    }
    ok(ends >= 8, 'the ends of battles were found: ' + ends);
    eq(asks, [], 'calls that end a battle as a retreat');
  },

  'a town kept by a newer version of the game is not opened, and never written over': () =>
    withGame({ seed: 'newer' }, async game => {
      await game.found(2);
      const r = await game.evaluate(() => {
        save();
        const newer = JSON.stringify({
          ...JSON.parse(localStorage.getItem('skyhold')),
          v: SAVE_V + 1,
        });
        localStorage.setItem('skyhold', newer);
        localStorage.removeItem('skyhold-good');
        // The game opens on it, as it does when the app starts.
        setS(load() || fresh());
        finishLoad();
        const res = { problem: saveProblem, town: allC().length };
        // Whatever is then done in this older game, nothing of it is kept.
        foundPlain('Aria');
        res.saved = save();
        res.same = localStorage.getItem('skyhold') === newer;
        res.copy = localStorage.getItem('skyhold-good');
        return res;
      });
      eq(
        r,
        { problem: 'newer', town: 0, saved: false, same: true, copy: null },
        'the newer town is as it was',
      );
    }),
};
