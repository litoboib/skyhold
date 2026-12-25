// The owner's rule "no healing in combat": who is in a fight, when it is over for them, and that
// nothing gives health or mana back in one but what the rule names. (What a champion's own skill
// or gear gives: selfheal.test.js. That nobody without any of it is healed: rules.test.js.)
/* global T, H, A, foe, run -- made in the game by `stage` below */
const fs = require('fs'),
  path = require('path');
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A tank (T), a healer (H) and an archer (A) at the entrance of level 1, half hurt and without mana,
// nobody acting by themselves. There are no monsters but those a case makes: foe(x, y, more) is an
// awake goblin that stands still, strikes nobody and is after nobody. run(secs) steps the battle.
const stage = `(${party})(1, 1, [0, 1, 3]);
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  if (R.raf) cancelAnimationFrame(R.raf);
  [globalThis.T, globalThis.H, globalThis.A] = R.units;
  const one = R.gobs.find(g => !g.boss && !g.rng);
  R.gobs = [{ ...one, x: 1e5, y: 1e5, hx: 1e5, hy: 1e5, aggro: false }];
  globalThis.foe = (x, y, more) => {
    const g = { ...one, k: 'goblin', x, y, hx: x, hy: y, spawnAt: 0, aggro: true, hp: 1e6, max: 1e6 };
    // (An ordinary goblin, whatever kind the dice put there: some have tricks of their own.)
    Object.assign(g, { atk: 0, def: 0, spd: 0, cd: 1e6, agi: 0, captain: false });
    Object.assign(g, { tgt: null, threat: new Map() }, more);
    R.gobs.push(g);
    return g;
  };
  globalThis.run = secs => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) raidStep(0.05);
  };
  R.units.forEach(u => {
    Object.assign(u, { manual: true, hp: u.max / 2, mp: 0, calm: 0, cd: 1e6 });
    Object.assign(u, { order: { k: 'hold', x: u.x, y: u.y } });
  });`;
const quiet = fn => () =>
  withGame({ seed: 'calm' }, async game => {
    await game.found(2);
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

module.exports = {
  'after 8 calm seconds health comes back by 3 in 100 a second, mana by 5, a healer’s by 7': quiet(
    async game => {
      const r = await game.evaluate(() => {
        const look = () => R.units.map(u => [u.hp / u.max, u.mp]);
        run(RAID.calm - 0.1);
        const before = look();
        run(0.1); // (the eighth second ends in this step or the next: sums of 0.05 round either way)
        const at = look();
        run(4);
        const four = look();
        run(60);
        return { before, at, four, end: look(), full: R.units.map(u => [1, u.mmax]) };
      });
      eq(r.before, Array(3).fill([0.5, 0]), 'nothing before that');
      r.four.forEach(([hp, mp], i) => {
        const [was, had] = r.at[i];
        ok(Math.abs(hp - was - 0.12) < 0.0001, `health in four seconds: ${hp - was}`);
        ok(Math.abs(mp - had - [20, 28, 20][i]) < 0.001, `mana in four seconds: ${mp - had}`);
      });
      eq(r.end, r.full, 'until both are full, and never past it');
    },
  ),

  'each of the five things that make a fight begins the eight seconds anew: a monster’s target for all, the others for that champion':
    quiet(async game => {
      const r = await game.evaluate(() => {
        // What each thing does to those whose eight calm seconds are nearly over.
        const far = { x: T.x, y: T.y - 600 },
          out = {},
          once = (what, act) => {
            R.gobs = R.gobs.slice(0, 1);
            for (const u of R.units) Object.assign(u, { calm: RAID.calm - 0.5, mp: 100, ails: [] });
            run(0.05);
            act();
            run(0.05);
            out[what] = R.units.map(u => u.calm < 1);
          };
        once('nothing', () => {});
        // Attacking: a blow, and a shot that misses.
        once('a blow', () => raidHurtGob(foe(far.x, far.y), 5, T, ''));
        once('a miss', () => {
          const g = foe(far.x, far.y, { agi: 1e6 });
          let n = 0;
          while (raidShotLands(A, g) && n++ < 500);
        });
        // Casting a spell, though nobody is there to be hurt or healed by it.
        once('a spell', () => (H.mp -= 10));
        once('a bubble', () => raidBubble(H, H));
        once('a slash', () => raidSweep(T, 0));
        // Being hit, also by a wound that goes on bleeding and with the shield soaking all of it.
        once('hit', () => raidHurtUnit(A, 1, foe(far.x, far.y)));
        once('hit in a bubble', () => {
          Object.assign(A, { bub: 1e6, bubT: 5 });
          raidHurtUnit(A, 50, foe(far.x, far.y));
        });
        once('a bleed', () => {
          A.ails = [{ id: 'bleed', amt: 1, left: 5, next: 0.01, from: foe(far.x, far.y) }];
        });
        // Being a monster's target, however far away it is: then the whole party has a fight on.
        once('a target', () => foe(far.x, far.y, { tgt: H }));
        return out;
      });
      const [none, tank, healer, archer] = [
        [false, false, false],
        [true, false, false],
        [false, true, false],
        [false, false, true],
      ];
      eq(
        r,
        {
          nothing: none,
          'a blow': tank,
          'a miss': archer,
          'a spell': healer,
          'a bubble': healer,
          'a slash': tank,
          hit: archer,
          'hit in a bubble': archer,
          'a bleed': archer,
          'a target': [true, true, true],
        },
        'who is back in the fight',
      );
    }),

  'nor is it over within reach of an awake monster, near a shooter further off, but behind a wall it is':
    quiet(async game => {
      const r = await game.evaluate(() => {
        const calm = (off, more = {}, wall = false) => {
          R.gobs = R.gobs.slice(0, 1);
          A.calm = 100;
          foe(A.x, A.y - off, more); // (after nobody: else the whole party has a fight on)
          if (wall) {
            // (Open ground with a wall straight across it, between the archer and the monster.)
            const cols = Math.ceil(R.map.w / DCELL),
              rows = Math.ceil(R.map.h / DCELL),
              grid = new Uint8Array(cols * rows).fill(1),
              row = Math.floor((A.y - off / 2) / DCELL);
            grid.fill(0, row * cols, (row + 1) * cols);
            const dcell = new Int16Array(cols * rows).fill(-1);
            Object.assign(R.map, { cols, rows, grid, dcell, doors: [] });
          }
          run(0.05);
          return A.calm > 1;
        };
        const hand = 22 + RAID.calmReach;
        return {
          hand: [calm(hand - 2), calm(hand + 2)],
          dead: calm(20, { dead: true }),
          shooter: [calm(150 + 28, { rng: 150 }), calm(150 + 32, { rng: 150 })],
          wall: calm(120, { rng: 150 }, true),
        };
      });
      eq(r.hand, [false, true], 'beside one that fights hand to hand, and two steps further');
      eq(r.shooter, [false, true], 'in reach of one that shoots, and out of it');
      eq(r.dead, true, 'a dead one is no fight');
      eq(r.wall, true, 'nor one that cannot see them');
    }),

  'in a fight every bit of health and mana has one of the sources the rule names': () =>
    withGame({ seed: 'sources' }, async game => {
      await game.found(1);
      const r = await game.evaluate(`() => {
        // A tank with Second Wind and gear that regenerates, and potions in every bag, in one long
        // fight after another: with a healer, and (every other time) without one.
        const sum = { fought: 0, spells: 0, own: 0, sips: 0, odd: [], mana: [] };
        for (let n = 0; n < 6; n++) {
          (${party})(1, 1, n % 2 ? [0, 2, 3] : [0, 1, 2]);
          const tank = S.champs[0],
            ring = Object.keys(BASES).find(b => BASES[b].stat?.regen && canUse(tank, BASES[b].k));
          tank.tskills = ['wind'];
          tank.eq[GEAR[BASES[ring].k].slots[0]] = { k: BASES[ring].k, b: ring, p: 1, n: 'R' };
          for (const c of S.champs) c.inv = [{ k: 'potionS', q: 3 }, ...Array(9).fill(null)];
          startDungeon(1);
          if (R.raf) cancelAnimationFrame(R.raf);
          R.auto = true;
          const full = R.units.every(u => u.hp === u.max && u.mp === u.mmax);
          if (!full) sum.odd.push('battle ' + n + ' did not start at full health and mana');
          const sips = () => R.used.potionS || 0;
          for (let i = 0; i < 2400 && !R.over; i++) {
            const was = R.units.map(u => [u.hp, u.mp, (u.calm || 0) + 0.05 < RAID.calm - 1e-6]),
              [h, o, p] = [R.healed || 0, R.regained || 0, sips()],
              most = Math.max(...R.units.map(u => u.max));
            raidStep(0.05);
            const spells = (R.healed || 0) - h,
              own = (R.regained || 0) - o,
              drunk = (sips() - p) * Math.round(most * POTION.potionS.heal);
            let up = 0;
            R.units.forEach((u, j) => {
              if (!was[j][2]) return;
              sum.fought++;
              up += Math.max(0, u.hp - was[j][0]);
              if (u.mp > was[j][1]) sum.mana.push([n, i, u.name]);
            });
            if (up > spells + own + drunk + 1e-6) sum.odd.push([n, i, up, spells, own, drunk]);
          }
          sum.spells += R.healed || 0;
          sum.own += R.regained || 0;
          sum.sips += sips();
          raidForget();
          RUN.busy = false;
        }
        return sum;
      }`);
      ok(
        r.fought > 3000 && r.spells > 0 && r.own > 0 && r.sips > 0,
        'long fights with every kind of healing: ' + JSON.stringify(r).slice(0, 300),
      );
      eq(r.odd, [], 'health from nowhere');
      eq(r.mana, [], 'mana in a fight, with nobody drinking any');
    }),

  'a mana potion gives its mana in a fight, and nothing after it does': quiet(async game => {
    const r = await game.evaluate(() => {
      foe(T.x, T.y - 20, { tgt: T });
      const out = {};
      for (const k of ['tonicS', 'tonic', 'tonicL']) {
        T.c.inv[0] = { k, q: 1 };
        Object.assign(T, { mp: 5, bagCd: 0 });
        raidUseItem(T, 0);
        const drunk = T.mp - 5;
        run(20);
        out[k] = [drunk, T.mp - 5, T.c.inv[0]];
      }
      // Never past full, and not a drop for anyone else.
      T.c.inv[0] = { k: 'tonicL', q: 1 };
      Object.assign(T, { mp: T.mmax - 10, bagCd: 0 });
      raidUseItem(T, 0);
      return { ...out, full: T.mp === T.mmax };
    });
    eq(
      r,
      { tonicS: [30, 30, null], tonic: [60, 60, null], tonicL: [120, 120, null], full: true },
      'mana drunk, and twenty seconds of the fight later',
    );
  }),

  'no other line of the game gives a champion health or mana': () => {
    // Read from the source, so that a new way to heal cannot come in unseen: whoever adds one asks
    // the owner first, then writes it down here.
    const dir = path.join(__dirname, '../../js'),
      /** @type {Record<string, number>} */
      found = {};
    for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')))
      for (const line of fs.readFileSync(path.join(dir, f), 'utf8').split('\n')) {
        // (x.hp += ..., and x.hp = Math.min(its most, x.hp + ...); of mana the same.)
        const m = /\b(\w+)\.(hp|mp)\s*(\+=|=\s*Math\.min\([^,]+,\s*\1\.\2\s*\+)/.exec(line);
        if (m) found[`${f} ${m[1]}.${m[2]}`] = (found[`${f} ${m[1]}.${m[2]}`] || 0) + 1;
      }
    eq(
      Object.entries(found).sort(([a], [b]) => (a < b ? -1 : 1)),
      [
        ['lodge.js L.hp', 1], // (a better house: a building's health)
        ['raidorders.js u.hp', 1], // a potion
        ['raidorders.js u.mp', 1],
        ['raidrest.js u.hp', 1], // eight calm seconds
        ['raidrest.js u.mp', 1],
        ['raidskills.js t.hp', 1], // a healer's spell, also one that goes on (raidHealUnit)
        ['selfheal.js u.hp', 1], // a skill or gear of their own
      ],
      'where health and mana come from',
    );
  },
};
