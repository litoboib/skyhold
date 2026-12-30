// Moves in a fight that had no test of their own: who can be hit before they have come, the flask that
// is thrown and the draught that hardens, a hurt fighter falling back, the healer's Shield Bubble, the
// assassin's tricks, orders, and what a party on its own does at a job.
/* global U, H, A, put, step, lost -- made in the game by `field` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A dungeon break on level 1 (open ground), fought by a tank (U), a healer (H) and an assassin (A), with
// four plain goblins who do nothing and cannot be missed. Two of them come with the next wave. Everyone
// stands where a case puts them, in combat, so nobody's health or mana comes back by itself.
const field = `(${party})(1, 1, [0, 1, 2]);
  S.breakQ = 1;
  startDefense();
  if (R.raf) cancelAnimationFrame(R.raf);
  [globalThis.U, globalThis.H, globalThis.A] = ['tank', 'healer', 'damage'].map(r =>
    R.units.find(u => u.c.role === r));
  R.units.forEach((u, i) => Object.assign(u, { x: 200 + i * 60, y: 1200, cd: 99, scd: 0, mp: 1e4, mmax: 1e4 }));
  R.gobs.forEach((g, i) =>
    Object.assign(g, { k: 'goblin', x: 60 + i * 200, y: 60, hp: 1e6, max: 1e6, atk: 0, def: 0, rng: 0, cd: 1e6, agi: -1e3 }));
  globalThis.put = (o, x, y, more) => Object.assign(o, { x, y }, more);
  globalThis.step = secs => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) {
      R.units.forEach(u => (u.calm = 0));
      raidStep(0.05);
    }
  };
  globalThis.lost = () => R.gobs.map(g => Math.round((g.max - g.hp) * 10) / 10);`;
const onField = (seed, fn) => () =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${field} }`);
    await fn(game);
  });

module.exports = {
  'a goblin of the next wave cannot be hit, chased or aimed at before it has come': onField(
    'wave',
    async game => {
      const r = await game.evaluate(() => {
        const next = R.gobs.filter(g => g.spawnAt > R.t),
          all = () => {
            const was = lost();
            next.forEach((g, i) => put(g, 200 + i * 10, 1160));
            put(U, 200, 1200, { ccd: 0, bagCd: 0, order: null });
            U.c.inv[0] = { k: 'firebomb', q: 2 };
            const said = raidUseItem(U, 0);
            raidCast(U, 'c:sweep', -Math.PI / 2);
            const hit = lost().filter((x, i) => x > was[i]).length;
            return [
              said,
              U.c.inv[0].q,
              hit,
              !!U.order,
              next.some(g => g.aggro),
              next.some(delveShown),
            ];
          },
          before = all();
        R.t = next[0].spawnAt;
        return [next.length, before, all(), t('raid.noMonster')];
      });
      const none = r[3];
      eq(r[0], 2, 'goblins in the next wave');
      eq(r[1], [none, 2, 0, false, false, false], 'before they come: the flask is kept');
      eq(r[2], ['', 1, 2, false, true, true], 'once they are there');
    },
  ),

  'a Sweeping Slash knocks the monsters it hits back a little, a boss not at all': onField(
    'knock',
    async game => {
      const r = await game.evaluate(() => {
        const [a, b, far] = R.gobs;
        // (They stand rooted, so that only the push moves them.)
        R.gobs.forEach(g => Object.assign(g, { spawnAt: 0, spd: 0 }));
        put(U, 200, 1200, { ccd: 0, order: { k: 'hold', x: 200, y: 1200 } });
        put(a, 200, 1160);
        put(b, 230, 1170, { boss: true });
        put(far, 200, 1000);
        const was = [a, b, far].map(g => Math.hypot(g.x - U.x, g.y - U.y));
        raidCast(U, 'c:sweep', -Math.PI / 2);
        step(0.5);
        const now = [a, b, far].map(g => Math.hypot(g.x - U.x, g.y - U.y));
        return [now.map((d, i) => Math.round(d - was[i])), RAID.sweep.push, lost()[0] > 0];
      });
      eq(
        r[0],
        [r[1], 0, 0],
        'the one hit goes back by push; the boss and the one out of reach stay',
      );
      ok(r[1] > 0 && r[1] <= 25, 'a small push');
      ok(r[2], 'and it was hurt');
    },
  ),

  'a Fire flask burns every monster close to the nearest one, three times the thrower’s attack':
    onField('flask', async game => {
      const r = await game.evaluate(() => {
        R.gobs.forEach(g => (g.spawnAt = 0));
        const [a, b, c, d] = R.gobs;
        put(U, 400, 1200, { c: { ...U.c, el: undefined }, rune: null });
        U.c.inv = [{ k: 'firebomb', q: 2 }, ...Array(9).fill(null)];
        put(a, 400, 1100); // the nearest
        put(b, 400, 1035); // 65 from it
        put(c, 400, 1025); // 75 from it
        put(d, 400, 1310); // near the thrower, not near the nearest
        const said = [raidUseItem(U, 0)],
          burnt = lost(),
          full = Math.round(U.atk * 3 * RAID.heroDmg * 10) / 10;
        said.push(raidUseItem(U, 0)); // at once
        const left = U.c.inv[0].q;
        step(BAG.cd + 0.05);
        R.gobs.forEach(g => put(g, 400, 400)); // all out of reach
        said.push(raidUseItem(U, 0));
        const kept = U.c.inv[0].q;
        put(a, 400, 1100);
        said.push(raidUseItem(U, 0));
        return {
          said,
          burnt: burnt.map(x => x / full),
          left,
          kept,
          gone: U.c.inv[0],
          used: R.used,
          want: ['', t('raid.moment', { name: U.name }), t('raid.noMonster'), ''],
        };
      });
      eq(r.said, r.want, 'one item a second, and only with a monster in reach');
      eq(r.burnt, [1, 1, 0, 0], 'who burns');
      eq(
        [r.left, r.kept, r.gone],
        [1, 1, null],
        'a flask refused is kept, the last leaves the slot free',
      );
      eq(r.used, { firebomb: 2 }, 'counted for the end of the battle');
    }),

  'a Stoneskin draught halves every blow for 8 seconds, and never shortens a Shield Wall': onField(
    'stone',
    async game => {
      const r = await game.evaluate(() => {
        Object.assign(U, { def: 0, hp: 1e5, max: 1e5, sh: 0, bub: 0 });
        U.c.inv = [{ k: 'stoneskin', q: 2 }, ...Array(9).fill(null)];
        const blow = () => {
          const hp = U.hp;
          raidHurtUnit(U, 100, R.gobs[0]);
          return hp - U.hp;
        };
        const got = [blow()];
        raidUseItem(U, 0);
        got.push(blow());
        step(7.9);
        got.push(blow());
        step(0.2);
        got.push(blow());
        U.wall = 20;
        raidUseItem(U, 0);
        return [got, U.wall];
      });
      eq(r[0], [100, 50, 50, 100], 'before, at once, at 7.9 seconds, at 8.1');
      eq(r[1], 20, 'a longer wall stays');
    },
  ),

  'a fighter below 45% health falls back to the healer and returns at 70%, or when no healer lives':
    onField('back', async game => {
      const r = await game.evaluate(() => {
        R.gobs.forEach(g => (g.spawnAt = 1e9));
        const g = put(R.gobs[0], 600, 700, { spawnAt: 0, aggro: true, tgt: U, spd: 0 });
        put(U, 600, 730);
        put(H, 600, 1000, { c: { ...H.c, heals: [] } });
        const seen = hp => {
          put(A, 600, 760, { hp: hp * A.max, order: null });
          const was = [rdist(A, g), rdist(A, H)];
          step(0.5);
          return [!!A.retreat, rdist(A, g) > was[0] + 5 && rdist(A, H) < was[1] - 5];
        };
        const got = [seen(0.46), seen(0.44), seen(0.69), seen(0.71), seen(0.3)];
        H.dead = true;
        got.push(seen(0.3));
        return got;
      });
      eq(
        r,
        [
          [false, false], // 46%: fights on
          [true, true], // 44%: off to the healer
          [true, true], // 69%: not yet
          [false, false], // 71%: back in
          [true, true],
          [false, false], // the healer is dead: nowhere to go
        ],
        'falling back, and going away from the goblin to the healer',
      );
    }),

  'Shield Bubble goes to the most hurt in reach, soaks before health does, and fades in 5 seconds':
    onField('bubble', async game => {
      const r = await game.evaluate(() => {
        Object.assign(H, { mp: 100, hp: H.max });
        const stand = () => {
          put(H, 400, 1200);
          put(A, 400, 1100);
          put(U, 400, 1000); // more hurt, 200 away
        };
        Object.assign(A, { def: 0, max: 200, hp: 100, sh: 0 });
        Object.assign(U, { max: 200, hp: 20 });
        stand();
        const said = [raidCast(H, 'b:bubble')],
          bub = [A.bub, !!U.bub, H.mp];
        raidHurtUnit(A, 50, R.gobs[0]);
        const told = [R.txt.at(-1).s];
        raidHurtUnit(A, 50, R.gobs[0]);
        told.push(R.txt.at(-1).s);
        const soaked = [A.bub, A.hp];
        said.push(raidCast(H, 'b:bubble')); // again at once
        step(RAID.bubble.cd + 0.05);
        stand();
        said.push(raidCast(H, 'b:bubble', undefined, U)); // someone out of reach
        said.push(raidCast(H, 'b:bubble', undefined, A));
        step(4.9);
        const late = A.bub;
        step(0.2);
        const over = A.bub;
        step(5);
        stand();
        H.mp = 24;
        said.push(raidCast(H, 'b:bubble'));
        const nm = t('raid.ab.bubble');
        return {
          said,
          want: ['', t('raid.notReady', { skill: nm }), t('raid.noAlly'), '', t('raid.noMana')],
          bub,
          soaked,
          told,
          late,
          over,
        };
      });
      eq(r.said, r.want, 'what the button answers');
      eq(r.bub, [60, false, 75], '30% of 200 health on the one in reach, for 25 mana');
      eq(r.soaked, [0, 60], 'the first 60 of 100 damage, then health');
      eq(r.told, ['Blocked', '-40'], 'a blow soaked whole says so, not "-0"');
      eq([r.late, r.over], [60, 0], 'after 4.9 and 5.1 seconds');
    }),

  'Cleave hits all in reach; Vanish loses the hunters and doubles the next blow only': onField(
    'tricks',
    async game => {
      const r = await game.evaluate(() => {
        const [a, b, c] = R.gobs;
        R.gobs.forEach(g => Object.assign(g, { spawnAt: 0, aggro: true, spd: 0 }));
        put(A, 400, 1000);
        put(a, 430, 1000);
        put(b, 400, 960);
        put(c, 400, 950);
        A.c.dskills = ['cleave', 'vanish'];
        raidCast(A, 'd:cleave');
        const cleft = lost().map(x => x > 0);
        step(1);
        put(A, 400, 1000);
        put(U, 400, 1200);
        // Hunted by two of them. The tank stands further off.
        const hunted = () => [a, b].map(g => g.tgt === A);
        [a, b].forEach(g => {
          g.tgt = A;
          g.threat.set(A, 50);
        });
        Object.assign(A, { hcd: {}, scd: 0, hid: 0 });
        const free = [hunted(), raidCast(A, 'd:vanish'), hunted()];
        step(0.1);
        const still = R.gobs.some(g => g.tgt === A);
        const hid = A.hid;
        // The least of 40 blows, so that no critical one is among those compared.
        const least = sly => {
          const all = [];
          for (let i = 0; i < 40; i++) {
            const was = lost()[2];
            Object.assign(A, { hcd: {}, scd: 0, mp: 1e4 });
            if (sly) raidCast(A, 'd:vanish');
            raidStrike(A, c);
            all.push(lost()[2] - was);
          }
          return Math.min(...all);
        };
        return { cleft, free, still, hid, times: least(true) / least(false) };
      });
      eq(r.cleft, [true, true, false, false], 'within 45: those at 30 and 40, not the one at 50');
      eq(r.free, [[true, true], '', [false, false]], 'hunted before, and not after');
      ok(!r.still, 'nobody finds the hidden again at once');
      ok(r.hid > 2.8 && r.hid <= 3, `hidden for 3 seconds: ${r.hid} left`);
      ok(Math.abs(r.times - 2) < 0.03, `the blow out of hiding is worth ${r.times} others`);
    },
  ),

  'an order to attack is followed across the field and ends with the monster; one to hold stays put':
    onField('orders', async game => {
      const r = await game.evaluate(() => {
        R.gobs.forEach(g => Object.assign(g, { spawnAt: 0, spd: 0 }));
        R.units = [U]; // (nobody else's blows are counted)
        const [a, b] = R.gobs;
        put(U, 400, 1200, { cd: 0 });
        put(a, 400, 900);
        put(b, 430, 1200, { aggro: true, tgt: U }); // beside the tank, and left alone
        U.order = { k: 'attack', g: a };
        step(1);
        const off = [rdist(U, a) < 250, lost()[1]];
        step(4);
        const there = [rdist(U, a) < 30, lost()[0] > 0, lost()[1]];
        a.dead = true;
        step(0.05);
        const done = U.order;
        // Holding a spot: what comes in reach is fought, what stands further off is not gone after.
        put(U, 400, 1200, { cd: 0, order: { k: 'hold', x: 400, y: 1200 } });
        put(b, 420, 1200);
        step(2);
        const near = lost()[1];
        put(b, 480, 1200);
        step(3);
        return {
          off,
          there,
          done,
          near: near > 0,
          far: lost()[1] - near,
          at: rdist(U, { x: 400, y: 1200 }),
        };
      });
      eq(r.off, [true, 0], 'on the way after one second, past the one beside them');
      eq(r.there, [true, true, 0], 'there, and striking that one only');
      eq(r.done, null, 'the order ends with the monster');
      eq([r.near, r.far], [true, 0], 'holding: strikes 20 away, not 80');
      ok(r.at < 13, `still at the spot: ${r.at} away`);
    }),

  'a held spot is let go after 3 quiet seconds, but not one chosen before a defense begins':
    onField('quiet', async game => {
      const r = await game.evaluate(() => {
        R.gobs.forEach(g => (g.spawnAt = 1e9));
        R.gobs[0].spawnAt = 0; // (one is there, asleep: the next wave does not come early)
        put(U, 300, 1300, { order: { k: 'hold', x: 300, y: 1300 } });
        put(A, 600, 1300, { order: { k: 'hold', x: 600, y: 1300, placed: true } });
        step(2.9);
        const at = [!!U.order, !!A.order];
        step(0.2);
        return [at, [!!U.order, !!A.order]];
      });
      eq(
        r,
        [
          [true, true],
          [false, true],
        ],
        'at 2.9 and 3.1 seconds',
      );
    }),

  'a town that let nobody in reads that the line was held, and which items were used': onField(
    'held',
    async game => {
      const r = await game.evaluate(() => {
        const food = S.res.food,
          pop = S.pop;
        R.used = { potion: 2, firebomb: 1 };
        R.gobs.forEach(g => (g.dead = true));
        raidFinish(true);
        const has = i => `${CONSUMABLE[i].e} ${CONSUMABLE[i].n}`,
          held = t('raid.held', { n: 4, mon: R.mon.toLowerCase() });
        return {
          said: R.result,
          want: [
            held,
            t('raid.used', { items: `${has('potion')} ×2, ${has('firebomb')} ×1` }),
          ].join(' '),
          report: S.report === t('raid.brokeOpen', { head: held }),
          same: [S.res.food === food, S.pop === pop],
          waves: S.breakQ,
          busy: RUN.busy,
        };
      });
      eq(r.said, r.want, 'the end of the battle');
      ok(r.report, 'the town’s news says the same');
      eq(
        [r.same, r.waves, r.busy],
        [[true, true], 0, false],
        'nothing lost, and the break is over',
      );
    },
  ),

  'a skill that finds nothing to do says what is missing, and costs nothing': () =>
    withGame({ seed: 'why' }, async game => {
      const r = await game.evaluate(`() => {
        (${party})(1, 1, [1, 2]);
        const [heal, dps] = S.champs;
        heal.heals = ['cleanse'];
        Object.assign(dps, { cls: 'Necromancer', dskills: ['raise', 'boneburst'] });
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const [h, n] = [heal, dps].map(c => R.units.find(u => u.c === c));
        R.lead = n;
        R.units.forEach((u, i) => Object.assign(u, { x: 440 + i * 20, y: 1800, mp: 200, mmax: 200, scd: 0, hgcd: 0 }));
        R.gobs = R.gobs.slice(0, 2);
        R.gobs.forEach((g, i) => Object.assign(g, { x: 60 + i * 30, y: 60, boss: false }));
        const say = [[h, 'h:cleanse'], [n, 'd:raise'], [n, 'd:boneburst']].map(([u, id]) => {
          const why = raidCast(u, id);
          return [why, u.mp, (u.hcd[id.slice(2)] || 0) > 0];
        });
        // Three of the dead already up: a fourth is refused, unless one of them was left far behind.
        Object.assign(R.gobs[0], { x: 480, y: 1800, dead: true });
        for (let i = 0; i < 3; i++)
          R.clones.push({ clone: true, minion: true, c: n.c, x: 460, y: 1780, hp: 9, max: 9 });
        say.push([raidCast(n, 'd:raise'), n.mp, false]);
        const first = R.clones[0];
        first.y = 60;
        const far = [raidCast(n, 'd:raise'), !!first.dead, R.clones.filter(k => !k.dead).length];
        return [say, far, ['ailing', 'fallen', 'risen', 'more'].map(k => t('skill.no.' + k))];
      }`);
      eq(
        r[0],
        r[2].map(why => [why, 200, false]),
        'the reason, the mana left, and no wait begun',
      );
      eq(r[1], ['', true, 3], 'the one left behind crumbles for the new one');
    }),
};
