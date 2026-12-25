// What each class can do that no other can (js/classskills.js; docs/proposals/FIGHTS_NEXT.md,
// section 3), and the one time an older save's champions trade a skill that left their class
// (js/relearn.js). How the skills look is in tests/classskills.test.js.
/* global as, put, use, run, lost -- made in the game by `stage` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// A battle on level 1 with one champion of a class (`u`) and the first four monsters (`gobs`),
// standing where a case puts them: put(g, dx, dy) from the champion. Nobody else is near, no blow
// misses, and the monsters do nothing. use(id) casts as if the player had tapped it.
const stage = `(${party})(1, 1, [4]);
  globalThis.as = cls => {
    const c = S.champs[0];
    Object.assign(c, { cls, dskills: Object.keys(DPS_SKILLS), lv: 100 });
    if (cls !== 'Mage') delete c.el;
    startDungeon(1);
    R.map.grid.fill(1); // (open ground: no house stands in these scenes)
    if (R.raf) cancelAnimationFrame(R.raf);
    const u = R.units[0];
    Object.assign(u, { x: 450, y: 1800, home: { x: 450, y: 1800 }, cd: 99, scd: 0, mp: 1e4 });
    R.lead = u;
    R.gobs = R.gobs.filter(g => !g.boss).slice(0, 4);
    R.gobs.forEach((g, i) => {
      // (Plain goblins: the dice also make knights, whom a push moves half as far.)
      Object.assign(g, { k: 'goblin', x: 60, y: 60 + i * 30, hp: 1e6, max: 1e6, atk: 0, def: 0 });
      Object.assign(g, { spawnAt: 0, aggro: true, tgt: u, rng: 0, cd: 1e6, windup: null, agi: -1e3 });
    });
    return u;
  };
  globalThis.put = (g, dx, dy, more) =>
    Object.assign(g, { x: 450 + dx, y: 1800 + dy, dead: false, hp: 1e6 }, more);
  globalThis.use = (u, id) => classSkill(u, DPS_SKILLS[id], R.gobs.filter(g => !g.dead), true);
  globalThis.run = secs => {
    for (let i = 0; i < Math.round(secs / 0.05); i++) raidStep(0.05);
  };
  globalThis.lost = () => R.gobs.map(g => Math.round((g.max - g.hp) * 10) / 10);`;
const inBattle = (seed, fn) =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

module.exports = {
  'each class has skills no other has, and Bleed is the Assassin’s alone': () =>
    withGame({ seed: 'whose' }, async game => {
      const r = await game.evaluate(() => {
        const cls = ['Brawler', 'Assassin', 'Archer', 'Mage', 'Necromancer'],
          has = Object.fromEntries(cls.map(c => [c, skillsOf(c)]));
        return {
          few: cls.filter(c => has[c].length < (c === 'Mage' ? 2 : 4)),
          own: cls.map(c => has[c].some(id => cls.every(o => o === c || !has[o].includes(id)))),
          bleed: cls.filter(c => has[c].includes('bleed')),
          mage: has.Mage.sort(),
        };
      });
      eq(r.few, [], 'classes with fewer than 4 skills (a mage has spells as well)');
      eq(r.own, [true, true, true, true, true], 'one of its own');
      eq(r.bleed, ['Assassin'], 'who can Bleed');
      eq(r.mage, ['blink', 'repel'], 'the mage');
    }),

  'the Brawler charges, spins on the move and grits their teeth': () =>
    inBattle('brawler', async game => {
      const r = await game.evaluate(() => {
        const u = as('Brawler'),
          [a, b] = R.gobs,
          out = {};
        put(a, 150, 0, { pin: 9 });
        use(u, 'charge');
        run(0.1);
        const hp = u.hp;
        raidHurtUnit(u, 50, b);
        out.open = u.hp < hp; // (a charge is no dash: blows land on them)
        run(0.9);
        out.ran = u.x - 450 > 90;
        out.hit = a.hp < a.max;
        out.pushed = a.x > 450 + 150 + 30;
        out.others = b.hp === b.max;
        Object.assign(u, { x: 450, y: 1800, home: { x: 450, y: 1800 }, dash: null });
        put(a, 30, 0, { pin: 9 });
        put(b, 300, 0, { pin: 9 });
        use(u, 'whirl');
        run(1);
        const first = lost();
        Object.assign(u, { x: 700, home: { x: 700, y: 1800 } });
        run(3);
        out.spun = first[0] > 0 && first[1] === 0 && lost()[1] > 0 && !u.spin;
        const struck = () => {
          u.hp = u.max = 1e6;
          raidHurtUnit(u, 1000, a);
          return 1e6 - u.hp;
        };
        const bare = struck();
        use(u, 'grit');
        out.grit = Math.round((struck() / bare) * 100);
        run(4.1);
        out.later = Math.round((struck() / bare) * 100);
        return out;
      });
      eq(
        r,
        {
          ...{ open: true, ran: true, hit: true, pushed: true, others: true, spun: true },
          ...{ grit: 60, later: 100 },
        },
        'charge, whirlwind, grit',
      );
    }),

  'Finish hits far harder below 30% health, and an open Bleed makes the next blow a sure one': () =>
    inBattle('assassin', async game => {
      const r = await game.evaluate(() => {
        const u = as('Assassin'),
          [a] = R.gobs;
        const cut = hp => {
          put(a, 20, 0, { hp });
          R.combo = null;
          use(u, 'finish');
          return hp - a.hp;
        };
        const whole = cut(1e6),
          weak = cut(2e5);
        put(a, 20, 0);
        raidDps(u, [a], 'bleed');
        const mine = a.gash === u;
        return {
          more: weak / whole > 2.2,
          bleeds: a.dots.some(d => d.id === 'bleed'),
          sure: [mine, openWound(u, a), openWound(u, a)],
        };
      });
      eq(r, { more: true, bleeds: true, sure: [true, true, false] }, 'finish and bleed');
    }),

  'the Archer pins one, shoots through a row and rains arrows on a spot': () =>
    inBattle('archer', async game => {
      const r = await game.evaluate(() => {
        const u = as('Archer'),
          [a, b, c, d] = R.gobs,
          out = {};
        put(a, 100, 0);
        use(u, 'pin');
        const x = a.x;
        run(1);
        out.held = a.x === x && a.hp < a.max;
        run(2.5);
        out.loose = !a.pin && a.x !== x;
        R.gobs.forEach(g => (g.hp = g.max));
        Object.assign(u, { x: 450, y: 1800, home: { x: 450, y: 1800 } });
        put(a, 60, 0);
        put(b, 110, 5);
        put(c, 160, -5);
        put(d, 100, 80);
        use(u, 'longshot');
        out.row = lost().map(n => n > 0);
        put(a, 120, 0, { pin: 9 });
        put(b, 140, 20, { pin: 9 });
        put(c, 130, -20, { pin: 9 });
        put(d, -150, 0, { pin: 9 });
        use(u, 'barrage');
        run(1);
        const early = lost();
        run(4);
        out.rain = early.map(n => n > 0);
        out.on = lost()[0] > early[0] * 2.5;
        out.over = !R.zones.length;
        a.boss = true;
        a.pin = 0;
        use(u, 'pin');
        out.boss = !a.pin;
        return out;
      });
      eq(
        r,
        {
          ...{ held: true, loose: true, row: [true, true, true, false] },
          ...{ rain: [true, true, true, false], on: true, over: true, boss: true },
        },
        'pinned, the row, the rain, and a boss tears free',
      );
    }),

  'the Mage jumps out of reach and pushes everyone away': () =>
    inBattle('mage', async game => {
      const r = await game.evaluate(() => {
        const u = as('Mage'),
          [a, b, c] = R.gobs;
        put(a, 20, 0);
        put(b, 30, 25);
        const used = use(u, 'blink'),
          far = Math.min(rdist(u, a), rdist(u, b));
        Object.assign(u, { x: 450, y: 1800, home: { x: 450, y: 1800 } });
        put(a, 30, 0, { pin: 9 });
        put(b, -30, 0, { pin: 9 });
        put(c, 0, 200, { pin: 9 });
        use(u, 'repel');
        run(0.5);
        return [used, far > 80, a.x > 450 + 60, b.x < 450 - 60, lost().map(n => n > 0)];
      });
      eq(r, [true, true, true, true, [true, true, false, false]], 'blink and repel');
    }),

  'each element does one thing no other does': () =>
    inBattle('elements', async game => {
      const r = await game.evaluate(() => {
        const u = as('Mage'),
          of = name =>
            Object.values(MAGE_SPELLS)
              .flat()
              .find(s => s.n === name),
          [a, boss] = R.gobs;
        const hit = (name, g = a) => {
          put(g, 100, 0, { daze: 0, shove: null, windup: { radius: 1, t: 1 } });
          spellTouch(u, of(name), g, { x: 500, y: 1800 });
          return g;
        };
        boss.boss = true;
        const spike = hit('Stone Spike'),
          dazed = spike.daze > 0 && !spike.windup,
          gale = hit('Gale Blade').shove.x > 0,
          drawn = hit('Cyclone').shove.x < 0,
          still = hit('Stone Spike', boss);
        put(a, 100, 0, { pin: 9 });
        spellGround(u, of('Fireball'), a);
        const before = lost()[0];
        run(2.2);
        return [dazed, gale, drawn, !(still.daze > 0), lost()[0] > before, R.zones.length];
      });
      eq(r, [true, true, true, true, true, 1], 'dazed, pushed, drawn, a boss is not, it burns');
    }),

  'a cast spell does its element’s own thing as it lands, not before': () =>
    inBattle('landing', async game => {
      const r = await game.evaluate(() => {
        const cast = (el, name) => {
          const u = as('Mage'),
            [a] = R.gobs;
          u.c.el = el;
          put(a, 100, 0, { pin: 9, daze: 0, shove: null });
          raidMage(u, [a], name);
          const now = [!!a.daze, !!a.shove, (R.zones || []).length];
          run(0.25);
          return [now, [a.daze > 0, !!a.shove, (R.zones || []).length]];
        };
        return [cast('earth', 'Stone Spike'), cast('wind', 'Gale Blade'), cast('fire', 'Fireball')];
      });
      const none = [false, false, 0];
      eq(
        r,
        [
          [none, [true, false, 0]],
          [none, [false, true, 0]],
          [none, [false, false, 1]],
        ],
        'earth dazes, wind pushes, fire stays on the ground',
      );
    }),

  'the Necromancer raises the dead, bursts them, slows a crowd and weakens the strongest': () =>
    inBattle('necromancer', async game => {
      const r = await game.evaluate(() => {
        const u = as('Necromancer'),
          [a, b, c, d] = R.gobs,
          dead = () => R.clones.filter(k => k.minion && !k.dead).length,
          out = {};
        out.none = use(u, 'raise') || use(u, 'boneburst');
        put(a, 80, 0, { dead: true });
        out.up = use(u, 'raise') && dead();
        out.once = use(u, 'raise');
        put(b, 100, 0);
        put(c, 80, 30);
        put(d, 80, 200);
        out.burst = use(u, 'boneburst') && dead();
        out.hurt = lost()
          .slice(1)
          .map(n => n > 0);
        for (const g of R.gobs) {
          Object.assign(g, { risen: false, max: 50 });
          put(g, 80, 0, { dead: true });
          use(u, 'raise');
        }
        out.most = dead();
        R.clones = [];
        R.gobs.forEach(g => (g.max = 1e6));
        const walk = () => {
          put(b, 160, 0);
          const from = b.x;
          run(0.5);
          return from - b.x;
        };
        put(c, 60, 60 - 2000);
        const free = walk();
        put(b, 160, 0);
        use(u, 'gravehands');
        run(0.1); // (they take hold)
        out.slow = walk() / free < 0.6;
        c.atk = 50;
        put(c, 80, 0);
        use(u, 'withertouch');
        out.weak = [feeble(c), feeble(b)];
        run(6.1);
        out.gone = feeble(c);
        return out;
      });
      eq(
        r,
        {
          ...{ none: false, up: 1, once: false, burst: 0, hurt: [true, true, false], most: 3 },
          ...{ slow: true, weak: [0.75, 1], gone: 1 },
        },
        'raise, bone burst, grave hands, wither touch',
      );
    }),

  'a skill hits for its power times the attack, more under Fury, less the armor unless Pierced':
    () =>
      inBattle('amounts', async game => {
        const r = await game.evaluate(() => {
          const u = as('Archer'),
            [a] = R.gobs,
            round = n => Math.round(n * 100) / 100;
          delete u.c.el;
          u.atk = 50;
          const blow = (id, buff) => {
            put(a, 0, -120, { def: 20, pin: 0, dots: [] });
            R.buff = buff ? { [buff]: 9 } : {};
            use(u, id);
            return round(1e6 - a.hp);
          };
          const plain = 50 * RAID.heroDmg,
            wants = (id, more, armor) => round(DPS_SKILLS[id].pow * plain * more - armor);
          const out = [];
          for (const id of ['pin', 'longshot'])
            out.push(
              [blow(id), wants(id, 1, 20)],
              [blow(id, 'Fury'), wants(id, SUPPORT.Fury, 20)],
              [blow(id, 'Pierce'), wants(id, SUPPORT.Pierce, 0)],
            );
          R.buff = {};
          // An arrow that misses pins nobody, though it was shot.
          put(a, 0, -120, { agi: 1e4 });
          let shots = 0,
            odd = 0;
          for (let i = 0; i < 60; i++) {
            const was = R.missed || 0;
            Object.assign(a, { pin: 0, hp: 1e6 });
            if (use(u, 'pin')) shots++;
            const missed = R.missed > was;
            if (missed !== !(a.pin > 0) || missed !== (a.hp === 1e6)) odd++;
          }
          return { out, shots, odd, missed: R.missed > 0 };
        });
        eq(
          r.out.map(o => o[0]),
          r.out.map(o => o[1]),
          'what each took off',
        );
        eq([r.shots, r.odd, r.missed], [60, 0, true], 'shots, odd ones, some missed');
      }),

  'a push sends a monster straight away from it, a big one half as far, a boss nowhere': () =>
    inBattle('push', async game => {
      const r = await game.evaluate(() => {
        const u = as('Brawler'),
          [a, b] = R.gobs;
        const push = (far, dx, dy, more) => {
          put(a, dx, dy, { k: 'goblin', boss: false, shove: null, ...more });
          put(b, 400, -1000);
          Object.assign(u, { x: 450, y: 1800, manual: true, order: null });
          shove(a, u, far);
          run(0.4);
          return [Math.round(a.x - 450 - dx), Math.round(a.y - 1800 - dy)].map(n => n + 0);
        };
        a.spd = 0;
        return {
          right: push(40, 60, 0),
          up: push(40, 0, -60),
          slant: push(50, 30, 40),
          big: push(40, 60, 0, { k: 'goblin_knight', guard: 0 }),
          boss: push(40, 60, 0, { boss: true }),
          // Drawn together they stop side by side.
          drawn: push(-200, 60, 0),
        };
      });
      eq([r.right, r.up, r.slant], [[40, 0], [0, -40], [30, 40]], 'right, up, slanting'); // prettier-ignore
      eq([r.big, r.boss], [[20, 0], [0, 0]], 'a knight, a boss'); // prettier-ignore
      ok(
        r.drawn[0] <= -35 && r.drawn[0] >= -46 && !r.drawn[1],
        'drawn close, not past: ' + r.drawn,
      );
    }),

  'Cleanse takes one ailment away, and the healer keeps it for when there is one': () =>
    withGame({ seed: 'cleanse' }, async game => {
      const r = await game.evaluate(party => {
        eval(`(${party})(1, 1)`);
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const h = R.units.find(u => u.beh === 'healer'),
          [o] = R.units;
        h.c.heals = ['cleanse'];
        const cast = () => {
          Object.assign(h, { mp: 300, cd: 0, hcd: {} });
          return raidHeal(h, R.units, []);
        };
        Object.assign(h, { x: o.x + 20, y: o.y });
        const idle = cast(),
          [x, y] = Object.keys(AILMENTS);
        o.ails = [
          { id: x, left: 2, next: 1, amt: 1 },
          { id: y, left: 6, next: 1, amt: 1 },
        ];
        const hp = o.hp;
        return [idle, cast(), o.ails.map(a => a.id === x), o.hp === hp];
      }, party.toString());
      eq(r, [false, true, [true], true], 'nothing to do; then the longest one goes, no healing');
    }),

  'a charge can be hit and gives way to a dash; a Blink leaves a snare behind': () =>
    inBattle('meets', async game => {
      const r = await game.evaluate(() => {
        const out = {};
        let u = as('Brawler');
        const foe = R.gobs[0];
        put(foe, 200, 0, { pin: 9 });
        u.hp = u.max = 1e6;
        use(u, 'charge');
        run(0.1);
        raidHurtUnit(u, 1000, foe);
        out.hit = u.hp < 1e6;
        raidDash(u, [{ x: u.x, y: u.y + 60 }], true);
        const hp = u.hp;
        raidHurtUnit(u, 1000, foe);
        out.missed = u.hp === hp;
        run(0.2);
        out.dashed = !u.rush && Math.abs(u.y - 1860) < 12 && foe.hp === foe.max;
        u = as('Mage');
        put(R.gobs[0], 20, 0, { pin: 9 });
        u.held = R.t + 2;
        const x = u.x;
        use(u, 'blink');
        out.free = !heldFast(u) && Math.hypot(u.x - x, u.y - 1800) > 60;
        return out;
      });
      eq(r, { hit: true, missed: true, dashed: true, free: true }, 'charge, dash and snare');
    }),

  'arrows and grave hands can be put on any ground, empty or not': () =>
    inBattle('placed', async game => {
      const r = await game.evaluate(() =>
        [
          ['Archer', 'barrage'],
          ['Necromancer', 'gravehands'],
        ].map(([cls, id]) => {
          const u = as(cls);
          R.zones = [];
          const a = raidAbilities(u).find(a => a.id === 'd:' + id),
            why = raidCast(u, 'd:' + id, undefined, undefined, { x: 510, y: 1830 }),
            [z] = R.zones || [];
          return [a.ring.spot, a.ring.area > 0, why, z?.x, z?.y, R.zones?.length, u.hcd[id] > 0];
        }),
      );
      eq(
        r,
        [
          ['ground', true, '', 510, 1830, 1, true],
          ['ground', true, '', 510, 1830, 1, true],
        ],
        'where they lie',
      );
    }),

  'no two skills share a name': () =>
    withGame({ seed: 'names' }, async game => {
      const twice = await game.evaluate(() => {
        const all = [
          ...Object.values(DPS_SKILLS).map(k => k.n),
          ...Object.values(HEAL_SKILLS).map(k => k.n),
          ...Object.values(MAGE_SPELLS)
            .flat()
            .map(k => k.n),
          ...Object.values(SKILLS)
            .flat()
            .map(k => (typeof k === 'string' ? k : k.n || k[0])),
        ];
        return [all.length > 40, all.filter((n, i) => all.indexOf(n) !== i)];
      });
      eq(twice, [true, []], 'names used twice');
    }),

  'champions playing by themselves use every skill of their class': () =>
    withGame({ seed: 'selfcast' }, async game => {
      const r = await game.evaluate(party => {
        const unused = [];
        for (const cls of ['Brawler', 'Assassin', 'Archer', 'Mage', 'Necromancer'])
          for (const id of skillsOf(cls).filter(
            k => CLASS_SKILLS[k] || k === 'whirl' || k === 'barrage',
          )) {
            let used = false;
            // (From the seventh battle on they never lack mana: a mage's spells leave none for Repel
            // in nine battles of ten, which would make this a matter of luck.)
            for (let go = 0; go < 14 && !used; go++) {
              eval(`(${party})(1, 1, [0, 1, 4])`);
              const c = S.champs[2];
              Object.assign(c, { cls, dskills: [id] });
              if (cls !== 'Mage') delete c.el;
              startDungeon(1);
              if (R.raf) cancelAnimationFrame(R.raf);
              R.auto = true;
              const u = R.units[2];
              for (let n = 0; n < 6000 && !R.over && !used; n++) {
                if (go > 5) u.mp = u.mmax;
                raidStep(0.05);
                used = !!u.hcd?.[id];
              }
            }
            if (!used) {
              // One who keeps the monsters off (js/fightstand.js) may never need a way out in an
              // open battle: then with one of them at their heels, wherever they turn.
              startDungeon(1);
              if (R.raf) cancelAnimationFrame(R.raf);
              R.auto = true;
              const u = R.units[2],
                g = R.gobs.find(o => !o.boss && !o.rng);
              Object.assign(g, { spawnAt: 0, aggro: true, tgt: u, hp: 1e6, max: 1e6, atk: 0 });
              g.threat = new Map([[u, 5]]);
              u.scd = 0;
              for (let n = 0; n < 60 && !used; n++) {
                Object.assign(g, { x: u.x + 30, y: u.y });
                raidStep(0.05);
                used = !!u.hcd?.[id];
              }
            }
            if (!used) unused.push(cls + ' ' + id);
          }
        return unused;
      }, party.toString());
      eq(r, [], 'skills never used in 14 battles');
    }),

  'a battle kept halfway (a trip) goes on with what the skills left going': () =>
    inBattle('kept', async game => {
      const r = await game.evaluate(() => {
        const u = as('Brawler'),
          [a] = R.gobs;
        put(a, 30, 0, { gash: u, pin: 9 });
        use(u, 'whirl');
        spellGround(u, { ground: { pow: 0.3, dur: 3 }, range: 60 }, a);
        const back = unpackTrip(JSON.parse(JSON.stringify(packTrip(R))));
        const z = back.zones[0];
        return [z.u === back.units[0], back.gobs[0].gash === back.units[0], !!back.units[0].spin];
      });
      eq(r, [true, true, true], 'the same champion behind the fire, the wound and the spin');
    }),

  'an older save: a skill that left its class is traded once, always the same way, and told': () =>
    withGame({ seed: 'trade' }, async game => {
      const r = await game.evaluate(() => {
        const old = () => ({
          champs: [
            { name: 'Ann', role: 'damage', cls: 'Brawler', dskills: ['bleed', 'whirl'] },
            { name: 'Bo', role: 'damage', cls: 'Assassin', dskills: ['bleed', 'cleave'] },
            { name: 'Cy', role: 'damage', cls: 'Mage', dskills: ['volley', 'soul', 'barrage'] },
            { name: 'Di', role: 'tank', skills: ['taunt'] },
          ],
          bench: [{ name: 'Ed', role: 'damage', cls: 'Necromancer', dskills: ['volley'] }],
        });
        const s = relearn(old()),
          left = s.champs[2].dskills.filter(id => !skillsOf('Mage').includes(id)),
          again = relearn(old()),
          all = [...s.champs, ...s.bench],
          [ann, bo, cy] = s.champs,
          told = s.relearned;
        delete s.relearned;
        const kept = JSON.stringify(s);
        relearn(s);
        return {
          left,
          own: all
            .filter(c => c.dskills && c !== cy)
            .every(c => c.dskills.every(id => skillsOf(c.cls).includes(id))),
          twice: all.some(c => c.dskills && new Set(c.dskills).size < c.dskills.length),
          kept: [ann.dskills.includes('whirl'), bo.dskills.includes('bleed')],
          many: [ann, bo, cy].map(c => c.dskills.length),
          same: JSON.stringify(again.champs) === JSON.stringify(s.champs),
          told: told.map(x => [x.n, x.was, !!x.now]),
          once: JSON.stringify(s) === kept && !s.relearned,
        };
      });
      eq(
        [r.own, r.twice, r.kept, r.same, r.once],
        [true, false, [true, true], true, true],
        'only their class’s own, none twice, what stays stays, the same dice, never again',
      );
      eq(r.many, [2, 2, 3], 'nobody ends with fewer');
      eq(
        r.left,
        ['barrage'],
        'a mage has two of their own to learn: with those, they keep the third',
      );
      ok(
        r.told.length === 5 && r.told.every(x => x[2]),
        'every trade told: ' + JSON.stringify(r.told),
      );
    }),

  'what the held button shows is what a tap takes, and a slide chooses for yourself': () =>
    inBattle('look', async game => {
      const r = await game.evaluate(() => {
        const out = { same: [], aimed: {} },
          cast = (u, id, at) => {
            Object.assign(u, { scd: 0, hcd: {}, rush: null });
            return raidCast(u, 'd:' + id, undefined, undefined, at);
          },
          look = (u, id, at = null) => raidDpsRing(u, DPS_SKILLS[id]).look(at),
          who = list =>
            list
              .map(g => R.gobs.indexOf(g))
              .sort()
              .join();
        // One close by, two far off in a row, one alone the other way.
        const scene = cls => {
          const u = as(cls);
          run(0.05); // (what lies in the dark cannot be aimed at)
          [
            [28, 18], // (within a hand’s reach whether or not they have taken their first step)
            [150, 0],
            [190, 0],
            [-150, 0],
          ].forEach(([x, y], i) => put(R.gobs[i], x, y, { dots: [], feeble: 0 }));
          return u;
        };
        for (const [cls, id] of [
          ['Archer', 'longshot'],
          ['Archer', 'pin'],
          ['Mage', 'repel'],
          ['Assassin', 'finish'],
          ['Assassin', 'bleed'],
          ['Assassin', 'shadowstep'],
        ]) {
          const u = scene(cls),
            shown = who(look(u, id).hit);
          cast(u, id);
          out.same.push([id, shown === who(R.gobs.filter(g => g.hp < g.max)), !!shown]);
        }
        // Slid to the one on the left, whom none of these would pick.
        const left = { x: 310, y: 1810 };
        for (const [cls, id] of [
          ['Archer', 'pin'],
          ['Archer', 'longshot'],
          ['Brawler', 'charge'],
          ['Assassin', 'shadowstep'],
          ['Necromancer', 'withertouch'],
        ]) {
          const u = scene(cls),
            g = R.gobs[3];
          g.aggro = false;
          const shown = who(look(u, id, left).hit),
            why = cast(u, id, left);
          run(0.8);
          out.aimed[id] = [shown, why, g.hp < g.max || g.feeble > 0, !!g.aggro];
          if (R.gobs.slice(0, 3).some(o => o.hp < o.max || o.feeble > 0))
            (out.others ||= []).push([id, lost(), u.tag]);
        }
        // At nobody: nothing spent.
        const u = scene('Archer'),
          mp = u.mp;
        out.none = ['pin', 'longshot'].map(id => cast(u, id, { x: 450, y: 1600 }));
        out.kept = u.mp === mp;
        // Blink goes where the thumb says, and never into a wall.
        const m = scene('Mage');
        cast(m, 'blink', { x: 450, y: 1740 });
        out.blink = [Math.round(m.x), Math.round(m.y)];
        for (let i = 0; i < 12; i++) cast(m, 'blink', { x: m.x - 200, y: m.y });
        out.open = [m.x < 450, dWalk(m.x, m.y, true)];
        return out;
      });
      eq(
        r.same,
        [
          ['longshot', true, true],
          ['pin', true, true],
          ['repel', true, true],
          ['finish', true, true],
          ['bleed', true, true],
          ['shadowstep', true, true],
        ],
        'shown is struck',
      );
      const mine = ['3', '', true, true];
      eq(
        r.aimed,
        { pin: mine, longshot: mine, charge: mine, shadowstep: mine, withertouch: mine },
        'the one on the left',
      );
      eq(r.others, undefined, 'and nobody else');
      const nobody = await game.evaluate(() => t('raid.aim.none'));
      eq(r.none, [nobody, nobody], 'at nobody it says so');
      ok(r.kept, 'and nothing is spent');
      eq(r.blink, [450, 1740], 'the spot chosen');
      eq(r.open, [true, true], 'on open ground still');
    }),

  'with one monster to an arrow, a tap takes the boss, then the nearest': () =>
    inBattle('boss-first', async game => {
      const r = await game.evaluate(() => {
        const u = as('Archer'),
          [a, b, c] = R.gobs,
          at = id => R.gobs.indexOf(raidDpsRing(u, DPS_SKILLS[id]).look(null).hit[0]);
        put(a, 0, 180);
        put(b, 0, -80);
        put(c, 170, -20);
        const near = ['longshot', 'barrage'].map(at);
        c.boss = true;
        return [near, ['longshot', 'barrage'].map(at)];
      });
      eq(
        r,
        [
          [1, 1],
          [2, 2],
        ],
        'the nearest, and the boss once there is one',
      );
    }),

  'a button rests while its skill has nothing to do, and Finish shines for the weak': () =>
    inBattle('idle', async game => {
      const r = await game.evaluate(() => {
        const u = as('Necromancer'),
          [a, b] = R.gobs,
          ring = id => raidDpsRing(u, DPS_SKILLS[id]),
          idle = () => ['raise', 'boneburst', 'gravehands'].map(id => ring(id).idle()),
          out = [];
        put(a, 60, 0, { dead: true });
        a.dead = false;
        out.push(idle());
        a.dead = true;
        out.push(idle());
        put(b, 70, 0);
        raiseDead(u, a);
        out.push(idle());
        const k = as('Assassin'),
          f = () => raidDpsRing(k, DPS_SKILLS.finish).ripe();
        put(R.gobs[0], 20, 0);
        const ripe = [f()];
        R.gobs[0].hp = 1e5;
        ripe.push(f());
        return [out, ripe];
      });
      eq(
        r[0],
        [
          [true, true, false],
          [false, true, false],
          [true, false, false],
        ],
        'Raise wants a fallen monster, Bone Burst one of the dead beside a monster',
      );
      eq(r[1], [false, true], 'Finish');
    }),

  'Long Shot and Pinning Arrow stop at a wall, and their marks end there': () =>
    inBattle('walls', async game => {
      const r = await game.evaluate(() => {
        const u = as('Archer'),
          [a, b] = R.gobs,
          cast = (id, at) => {
            Object.assign(u, { scd: 0, hcd: {}, mp: 1e4 });
            R.gobs.forEach(g => (g.hp = g.max));
            const why = raidCast(u, 'd:' + id, undefined, undefined, at);
            return [why, lost().map(n => n > 0), u.mp < 1e4];
          },
          look = id => raidDpsRing(u, DPS_SKILLS[id]).look(null);
        run(0.05);
        R.gobs.slice(2).forEach(g => (g.dead = true));
        // The goblin town has no walls of its own (its ruins stop nothing), so one is built here as
        // a dungeon's are: a grid of open cells, and one closed column 90 to the archer's right.
        const m = R.map,
          cols = Math.ceil(m.w / DCELL),
          rows = Math.ceil(m.h / DCELL);
        Object.assign(m, { cols, rows, doors: [], dcell: new Int16Array(cols * rows).fill(-1) });
        m.grid = new Uint8Array(cols * rows).fill(1);
        for (let r = 0; r < rows; r++) m.grid[r * cols + 18] = 0;
        const far = 84, // (the wall begins at 540: the last step of 6 before it)
          near = 60,
          behind = 150,
          ok = !dWalk(545, 1800) && dWalk(600, 1800) && !dClear(u, { x: 600, y: 1800 });
        put(a, near, 0);
        put(b, behind, 0);
        const mark = look('longshot'),
          out = {
            ok,
            mark: [Math.abs(mark.at.x - 450 - far) <= 6, mark.hit.length],
            longshot: cast('longshot'),
            pin: cast('pin'),
            aimed: cast('pin', { x: b.x, y: b.y }),
          };
        // Only the one behind the wall is left.
        a.dead = true;
        out.alone = ['longshot', 'pin'].map(id => [!look(id)?.hit.length, cast(id)]);
        out.why = t('skill.no.sight');
        out.none = t('raid.aim.none');
        return out;
      });
      ok(r.ok, 'a wall stands between the archer and the second goblin');
      eq(r.mark, [true, 1], 'the mark ends at the wall and rings one');
      eq(r.longshot, ['', [true, false, false, false], true], 'Long Shot');
      eq(r.pin, ['', [true, false, false, false], true], 'Pinning Arrow');
      eq(r.aimed, [r.none, [false, false, false, false], false], 'aimed behind the wall');
      const no = [true, [r.why, [false, false, false, false], false]];
      eq(r.alone, [no, no], 'nobody in sight: it says why, and nothing is spent');
    }),
};
