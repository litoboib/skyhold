// The enhancers' and sabotagers' skills (js/supportskills.js): how many they learn, when they use one
// by themselves, and what each does. What the screen shows of it is in tests/support.test.js.
/* global help, used */ // (both are made by `stage`)
const { withGame, eq } = require('./lib'),
  { party } = require('../party');

// A battle on level 1 with an enhancer or a sabotager (`help`, who knows `skills`) in third place, on
// open ground, and `n` monsters that stand still and do nothing, in a tight ring 60 off.
const stage = `(${party})(1, 1);
  globalThis.help = (role, skills, n = 3) => {
    const c = S.champs[2];
    Object.assign(c, { role, sskills: skills });
    delete c.cls;
    delete c.dskills;
    RUN.busy = false;
    startDungeon(1);
    if (R.raf) cancelAnimationFrame(R.raf);
    R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 20, y: 1800, cd: 99, scd: 0 }));
    R.gobs = R.gobs.filter(g => !g.boss).slice(0, n);
    R.gobs.forEach((g, i) =>
      Object.assign(g, { k: 'goblin', x: 440 + i * 14, y: 1740, hp: 1e6, max: 1e6, def: 5 },
        { atk: 0, cd: 99, spd: 0, aggro: true, captain: false, warned: true }));
    R.lead = R.units[0];
    return R.units[2];
  };
  globalThis.used = u => { const was = u.mp; raidSupportCast(u, raidAggro()); return was > u.mp; };`;

module.exports = {
  'stars say how many skills they know, all different; a hero begins with their own choice': () =>
    withGame({ seed: 'learn' }, async game => {
      const r = await game.evaluate(() => {
        const out = [];
        for (const role of ['enhancer', 'sabotager'])
          for (const star of [1, 2, 3, 4, 5, 6]) {
            const c = { name: 'x', role, star, tier: 1, skill: SKILLS[role][2] };
            addCls(c);
            out.push([
              c.sskills.length === SUPPORT_LEARN[star] && new Set(c.sskills).size,
              c.sskills.every(k => SKILLS[role].includes(k)) && c.sskills[0] === SKILLS[role][2],
              'skill' in c,
            ]);
          }
        return out;
      });
      const each = [1, 2, 2, 3, 3, 4].map(n => [n, true, false]);
      eq(r, [...each, ...each], 'how many, theirs and the first as chosen, nothing left over');
    }),

  'a star earned teaches one more, never more than one, and nothing past what the star allows':
    () =>
      withGame({ seed: 'promoted' }, async game => {
        await game.found(1);
        const r = await game.evaluate(() => {
          const earn = (star, skills) => {
            const c = S.champs[0];
            Object.assign(c, { role: 'enhancer', star, sskills: skills, fl: 90 });
            delete c.cls;
            for (let i = 0; i < 60; i++) {
              Object.assign(S.res, { essence: 1e6 });
              S.manaCrystals = 1e6;
              // (The rite can fail, or kill: only a success is asked for here.)
              const real = PROMOTE[star].fail;
              PROMOTE[star].fail = 0;
              const death = PROMOTE[star].death;
              PROMOTE[star].death = 0;
              const { msg } = tryPromote(c);
              Object.assign(PROMOTE[star], { fail: real, death });
              return [c.star, c.sskills.length, new Set(c.sskills).size, /learned/.test(msg)];
            }
          };
          return [
            earn(1, ['Fury']),
            earn(2, ['Fury', 'Haste']),
            earn(3, ['Fury']),
            earn(5, ['Fury']),
          ];
        });
        eq(
          r,
          [
            [2, 2, 2, true],
            [3, 2, 2, false],
            [4, 2, 2, true],
            [6, 2, 2, true],
          ],
          'stars, skills, all different, said so',
        );
      }),

  'by themselves they wait for a real fight; a tap does not': () =>
    withGame({ seed: 'real' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const two = used(help('enhancer', ['Fury'], 2));
        const three = used(help('enhancer', ['Fury'], 3));
        let u = help('sabotager', ['Hex'], 1);
        R.gobs[0].captain = true;
        const captain = used(u);
        u = help('sabotager', ['Hex'], 1);
        R.gobs[0].boss = true;
        const boss = used(u);
        u = help('enhancer', ['Fury'], 1);
        const tap = raidCast(u, 's:Fury');
        const again = raidCast(u, 's:Fury') !== '';
        const lit = R.buff.Fury > 0;
        u = help('enhancer', ['Fury'], 3);
        R.buff.Fury = 3;
        return { two, three, captain, boss, tap, again, lit, already: used(u) };
      }, stage);
      eq(
        r,
        {
          two: false,
          three: true,
          captain: true,
          boss: true,
          tap: '',
          again: true,
          lit: true,
          already: false,
        },
        'when they spend mana',
      );
    }),

  'four skills each have their own wait and cost, and none heals or gives mana': () =>
    withGame({ seed: 'waits' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const bad = [];
        for (const role of ['enhancer', 'sabotager']) {
          const u = help(role, SKILLS[role]);
          R.units.forEach(o => Object.assign(o, { hp: o.max * 0.5, mp: 1000, mmax: 2000 }));
          R.lead = u; // (so that nothing is used but what is tapped)
          R.units[0].wcd = R.units[0].kcd = 999;
          R.units[1].c.heals = [];
          for (const k of SKILLS[role]) {
            const hp = R.units.map(o => o.hp),
              mp = R.units.map(o => o.mp);
            R.units.forEach(o => Object.assign(o, { calm: 0, scd: o === u ? 0 : 99 }));
            if (raidCast(u, 's:' + k) !== '') bad.push(k + ' was not used');
            if (u.hcd[k] !== SUPPORT_USE[k].cd) bad.push(k + ' waits ' + u.hcd[k]);
            for (let i = 0; i < 60; i++) raidStep(0.05);
            if (R.units.some((o, i) => o.hp > hp[i])) bad.push(k + ' heals');
            const spent = R.units.map((o, i) => Math.round(mp[i] - o.mp));
            if (spent[2] !== SUPPORT_USE[k].mp || spent[0] || spent[1]) bad.push(k + ' ' + spent);
          }
        }
        return bad;
      }, stage);
      eq(r, [], 'slips');
    }),

  'Focus never misses and Pierce passes armor, each with more damage; Slow slows a boss': () =>
    withGame({ seed: 'three' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        help('enhancer', []);
        const [tank, healer] = R.units,
          g = R.gobs[0];
        g.agi = 60;
        const lands = () => Array.from({ length: 200 }, () => raidShotLands(healer, g));
        const plain = lands().every(Boolean);
        R.buff.Focus = 5;
        const focus = [lands().every(Boolean), raidBuffMul()];
        R.buff.Focus = 0;
        raidStep(0.01); // (so that the fog lifts round them)
        // The tank's slash: armor counts, then it does not.
        const slash = () => {
          g.hp = 1e6;
          tank.ccd = 0;
          raidSweep(tank, -Math.PI / 2);
          return 1e6 - g.hp;
        };
        const blow = tank.atk * RAID.sweep.pow,
          near = (a, b) => Math.abs(a - b) < 0.01;
        const without = near(slash(), Math.max(1, blow - 5));
        R.buff.Pierce = 5;
        const pierce = near(slash(), blow * 1.1);
        // A boss's heavy blow lands; how long until its next?
        const after = slow => {
          help('sabotager', [], 1);
          const b = R.gobs[0];
          Object.assign(b, { boss: true, mcd: 2, windup: { x: 0, y: 0, radius: 1, end: 0 } });
          R.debuff.Slow = slow;
          raidStep(0.001);
          return b.cd;
        };
        return {
          plain,
          focus,
          without,
          pierce,
          slow: [after(0), after(5)].map(v => +v.toFixed(2)),
        };
      }, stage);
      eq(
        r,
        { plain: false, focus: [true, 1.2], without: true, pierce: true, slow: [2, 3.64] },
        'what they do',
      );
    }),

  'Silence breaks every chant, keeps new ones from starting for 3 seconds, and is kept for one':
    () =>
      withGame({ seed: 'hush' }, async game => {
        const r = await game.evaluate(stage => {
          eval(stage);
          const u = help('sabotager', ['Silence'], 4),
            [a, b] = R.gobs;
          for (const g of [a, b]) Object.assign(g, { k: 'goblin_shaman', chantAt: 0 });
          const kept = used(u);
          R.lead = u;
          // (one step to find a foe, one to begin)
          for (let i = 0; i < 3; i++) raidStep(0.01);
          const sing = [a, b].map(g => !!g.cast);
          // (By themselves: only once it has gone on for a while.)
          const early = used(u);
          a.cast.from = R.t - RAID.breakLate;
          const broke = [used(u), a.cast, b.cast];
          a.chantAt = b.chantAt = 0;
          const from = R.t;
          while (!a.cast && R.t < from + 20) raidStep(0.05);
          return { kept, sing, early, broke, hush: Math.abs(R.t - from - SUPPORT.Silence) < 0.11 };
        }, stage);
        eq(
          r,
          {
            kept: false,
            sing: [true, true],
            early: false,
            broke: [true, null, null],
            hush: true,
          },
          'the chants',
        );
      }),

  'the War Banner speeds up only those beside it, and falls after 10 seconds': () =>
    withGame({ seed: 'banner' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const u = help('enhancer', ['War Banner']),
          [tank, healer] = R.units;
        const why = raidCast(u, 's:War Banner'),
          l = R.laid[0],
          mid = Math.abs(l.x - (tank.x + healer.x + u.x) / 3) < 0.01;
        healer.x = l.x + l.r + 200;
        const pace = [tank, healer].map(o => {
          o.cd = 99;
          return o;
        });
        raidStep(0.05);
        const speeds = pace.map(o => +((99 - o.cd) / 0.05).toFixed(2));
        for (let i = 0; i < 198; i++) raidStep(0.05);
        const still = R.laid.length;
        for (let i = 0; i < 4; i++) raidStep(0.05);
        return { why, mid, speeds, still, gone: !R.laid.length };
      }, stage);
      eq(r, { why: '', mid: true, speeds: [1.3, 1], still: 1, gone: true }, 'the banner');
    }),

  'the Snare holds the first three; a boss in one still strikes but cannot walk': () =>
    withGame({ seed: 'snare' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        let u = help('sabotager', ['Snare'], 4);
        const why = raidCast(u, 's:Snare');
        raidStep(0.05);
        const held = R.gobs.filter(g => g.snared > 0).length,
          spent = !R.laid.length;
        // One that is held neither walks nor strikes, and is free again after its time.
        const g = R.gobs.find(g => g.snared > 0);
        Object.assign(g, { spd: 80, cd: 0, atk: 5, x: 450, y: 1700, tgt: R.units[0] });
        g.threat.set(R.units[0], 1e9);
        const at = [g.x, g.y].map(Math.round);
        let hits = 0;
        while (g.snared > 0.05) raidStep(0.05);
        const stood = rdist(g, { x: at[0], y: at[1] }) < 14;
        hits = R.units[0].hits || 0;
        for (let i = 0; i < 40; i++) raidStep(0.05);
        const free = rdist(g, { x: at[0], y: at[1] }) > 20;
        // A boss.
        u = help('sabotager', ['Snare'], 1);
        const b = R.gobs[0];
        Object.assign(b, { boss: true, spd: 80, y: 1600, cd: 0, snared: 2, tgt: R.units[0] });
        const from = b.y;
        raidStep(0.05);
        const pinned = b.y === from;
        Object.assign(b, { y: R.units[0].y - 24, x: R.units[0].x, snared: 2 });
        b.threat.set(R.units[0], 1e9);
        raidStep(0.05);
        return { why, held, spent, stood, hits, free, pinned, strikes: !!b.windup };
      }, stage);
      eq(
        r,
        {
          why: '',
          held: 3,
          spent: true,
          stood: true,
          hits: 0,
          free: true,
          pinned: true,
          strikes: true,
        },
        'the snare',
      );
    }),

  'champions of older saves keep the one skill they had and are given no more': () =>
    withGame({ seed: 'older' }, async game => {
      const r = await game.evaluate(() => {
        const mk = (name, role, star, more) => ({ name, role, star, tier: 1, inv: [], ...more });
        const old = {
          ...fresh(),
          v: 6,
          started: true,
          champs: [mk('A', 'enhancer', 3, { skill: 'Fury' }), mk('B', 'tank', 1)],
          bench: [mk('C', 'sabotager', 2, { skill: 'Hex' })],
        };
        localStorage.removeItem('skyhold-good');
        localStorage.setItem('skyhold', JSON.stringify(old));
        const s = load();
        if (!s) return 'did not load';
        setS(s);
        allC().forEach(addCls);
        return allC().map(c => [c.name, c.sskills, 'skill' in c]);
      });
      eq(
        r,
        [
          ['A', ['Fury'], false],
          ['B', undefined, false],
          ['C', ['Hex'], false],
        ].map(x => x),
        'kept',
      );
    }),
};
