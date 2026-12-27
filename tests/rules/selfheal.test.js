// Health of their own in a fight (js/selfheal.js): the tank's Second Wind, Blood Thirst and gear
// that regenerates. The other half of the owner's rule, that nobody without one gets anything
// back, is in rules.test.js.
const { withGame, ok, eq } = require('./lib');

// A battle on level 1 standing still, with one champion made to order and one monster beside them
// that neither strikes nor falls: what comes back is only what the case is about.
const alone = o => {
  const c = { name: 'Aria', role: o.role || 'tank', star: 1, tier: 1, v: 1, cls: o.cls };
  if (o.skills) c[c.role === 'tank' ? 'tskills' : 'dskills'] = o.skills;
  addCls(c);
  ensureInv(c);
  for (const [slot, b, p] of o.gear || []) c.eq[slot] = { k: BASES[b].k, b, p, n: BASES[b].n };
  S.champs = [c];
  S.bench = [];
  S.started = true;
  RUN.busy = false;
  window.skyAuto = false;
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  const u = R.units[0],
    g = R.gobs.find(g => !g.boss);
  R.gobs = [g];
  Object.assign(g, {
    x: u.x + 20,
    y: u.y,
    hp: 1e6,
    max: 1e6,
    def: 0,
    atk: 0,
    aggro: true,
    cd: 1e9,
  });
  // (A plain goblin, whichever kind the dice dealt: a powder goblin would burst beside them.)
  Object.assign(g, { k: 'goblin', captain: false, rng: 0, tgt: u });
  u.scd = 0;
  u.cd = 1e9;
  u.manual = true;
  u.hp = u.max / 2;
};
const still = { seed: 'selfheal' };

module.exports = {
  'Second Wind brings back health every second for 8 seconds, then a tank waits': () =>
    withGame(still, async game => {
      await game.evaluate(alone, { skills: ['wind'] });
      const r = await game.evaluate(() => {
        const u = R.units[0],
          K = TANK_SKILLS.wind,
          was = u.hp,
          mp = u.mp,
          said = raidCast(u, 'r:wind'),
          run = s => {
            for (let i = 0; i < Math.round(s / 0.05); i++) raidStep(0.05);
            return (u.hp - was) / u.max;
          };
        const all = [said, mp - u.mp === K.mp, run(1.05), run(K.dur - 0.9), run(5)],
          again = raidCast(u, 'r:wind') !== '';
        run(K.cd);
        u.mp = 100;
        return { all, again, ready: raidCast(u, 'r:wind'), share: K.pow, dur: K.dur };
      });
      eq(r.all.slice(0, 2), ['', true], 'cast, for its mana');
      const near = (a, b) => Math.abs(a - b) < 1e-6;
      ok(near(r.all[2], r.share), 'one second: ' + r.all[2]);
      ok(near(r.all[3], r.share * r.dur), 'all of it: ' + r.all[3]);
      ok(near(r.all[4], r.share * r.dur), 'and no more: ' + r.all[4]);
      ok(r.again && r.ready === '', 'not again until the wait is over');
    }),

  'a tank who has not learned it has no such button, and one left alone uses it when hurt': () =>
    withGame(still, async game => {
      await game.evaluate(alone, { skills: [] });
      const none = await game.evaluate(() => [
        raidAbilities(R.units[0]).some(a => a.id[0] === 'r'),
        raidWind(R.units[0], raidAggro(), true),
      ]);
      eq(none, [false, false], 'nothing to tap, and nothing happens');
      await game.evaluate(() => (raidForget(), (RUN.busy = false)));
      await game.evaluate(alone, { skills: ['wind'] });
      const r = await game.evaluate(() => {
        const u = R.units[0],
          g = R.gobs[0],
          tries = [];
        const at = (hp, foe) => {
          Object.assign(u, { hp: u.max * hp, wind: null, rcd: 0, mp: 150 });
          g.hp = foe;
          tries.push(raidWind(u, raidAggro()));
        };
        at(0.95, 1e6);
        at(0.4, 1); // (one last goblin, nearly done)
        at(0.4, 1e6);
        return tries;
      });
      eq(r, [false, false, true], 'hale; hurt but nearly done; hurt in a real fight');
    }),

  'Blood Thirst gives a share of the damage done: never past full, nor for more than was left':
    () =>
      withGame(still, async game => {
        await game.evaluate(alone, { role: 'damage', cls: 'Brawler', skills: ['thirst'] });
        const r = await game.evaluate(() => {
          const u = R.units[0],
            g = R.gobs[0],
            K = DPS_SKILLS.thirst,
            got = (d, kind = '') => {
              const was = u.hp;
              raidHurtGob(g, d, u, kind);
              return +((u.hp - was) / K.pow).toFixed(6);
            };
          const before = got(20),
            said = raidCast(u, 'd:thirst');
          const all = [got(20), got(10, 'crit'), got(20, 'bleed')];
          u.hp = u.max - 1;
          got(1000);
          const full = u.hp === u.max;
          u.hp = u.max / 2;
          g.hp = 10;
          const last = got(1000);
          g.dead = false;
          g.hp = 1e6;
          g.aggro = true;
          for (let i = 0; i < K.dur / 0.05 + 2; i++) raidStep(0.05);
          return { before, said, all, full, last, after: got(20) };
        });
        eq([r.before, r.said, r.after], [0, '', 0], 'only while it lasts');
        eq(r.all, [20, 10, 0], 'blows, not wounds that bleed on');
        ok(r.full, 'never past full health');
        eq(r.last, 10, 'only what the monster had left');
      }),

  'by themselves they use it only once hurt, and only in a real fight close by; told to, at any time':
    () =>
      withGame(still, async game => {
        for (const [who, use, at] of [
          [{ skills: ['wind'] }, 'wind', 'TANK_SKILLS'],
          [{ role: 'damage', cls: 'Brawler', skills: ['thirst'] }, 'thirst', 'DPS_SKILLS'],
        ]) {
          await game.evaluate(() => (R && raidForget(), (RUN.busy = false)));
          await game.evaluate(alone, who);
          const r = await game.evaluate(
            ([use, at]) => {
              const u = R.units[0],
                g = R.gobs[0],
                K = window[at][use],
                few = u.atk * 5, // (what a few of their blows take)
                far = use === 'wind' ? 149 : 39,
                tries = (hp, foe, more, force) => {
                  Object.assign(u, { hp: u.max * hp, wind: null, leech: null, rcd: 0, mp: 150 });
                  Object.assign(g, { hp: foe, x: u.x + 20, boss: false, dead: false }, more);
                  R.gobs = [g];
                  const did = use === 'wind' ? raidWind(u, R.gobs, force) : startLeech(u, K, R.gobs, force); // prettier-ignore
                  return !!did && !!(u.wind || u.leech);
                };
              return {
                hurt: [tries(K.at - 0.01, 1e6), tries(K.at, 1e6), tries(1, 1e6)],
                worth: [tries(0.3, few + 1), tries(0.3, few - 1)],
                boss: tries(0.3, 1, { boss: true }),
                near: [tries(0.3, 1e6, { x: u.x + far }), tries(0.3, 1e6, { x: u.x + far + 2 })],
                // (A boss is wide: a blow reaches it from a little further off.)
                wide: [47, 49].map(d => tries(0.3, 1e6, { x: u.x + d, boss: true })),
                told: [tries(1, 1, {}, true), tries(0.3, 1, {}, true)],
              };
            },
            [use, at],
          );
          eq(r.hurt, [true, false, false], use + ': below their limit, at it, unhurt');
          eq(r.worth, [true, false], use + ': more than a few blows of work, or less');
          eq(r.boss, true, use + ': a boss always is');
          eq(r.near, [true, false], use + ': close enough, or too far off');
          eq(r.wide, [true, use === 'wind'], use + ': a boss 47 and 49 away');
          eq(r.told, [true, true], use + ': when the player asks for it');
        }
      }),

  'gear that regenerates gives its amount every 5 seconds, in a fight too': () =>
    withGame(still, async game => {
      await game.evaluate(alone, {
        skills: [],
        gear: [
          ['ring1', 'ring_renewal', 5],
          ['necklace', 'pendant_renewal', 9],
        ],
      });
      const r = await game.evaluate(() => {
        const u = R.units[0],
          was = u.hp,
          run = s => {
            for (let i = 0; i < Math.round(s / 0.05); i++) raidStep(0.05);
            return u.hp - was;
          },
          out = [run(4.9), run(0.2), run(5), eqBonus(u.c).regen, statTxt(u.c.eq.ring1)];
        u.hp = u.max - 0.5;
        run(10);
        u.dead = true;
        u.hp = 0;
        run(6);
        return { out, full: u.hp };
      });
      eq(r.out[4], '+5 health · +2 health every 5s', 'said plainly on the item');
      eq(
        r.out.slice(0, 4),
        [0, 3, 6, 3],
        'nothing early, then the stronger of the two pieces, and again',
      );
      eq(r.full, 0, 'the fallen stay fallen');
    }),

  'every kind of regenerating gear drops, grows with power and grade, and gives no attack': () =>
    withGame({ seed: 'renewal' }, async game => {
      const r = await game.evaluate(() => {
        const ids = Object.keys(BASES).filter(b => BASES[b].stat?.regen),
          at = (b, p, g) => itemStats({ k: BASES[b].k, b, p, g }).regen;
        return {
          ids,
          drop: ids.every(b => (BASES[b].drop ?? 1) > 0 && !BASES[b].wt),
          grows: ids.every(b => at(b, 5) === 2 && at(b, 20) > 4 && at(b, 20, 'epic') > at(b, 20)),
          plain: ids.every(b => !BASES[b].stat.atk && !BASES[b].stat.def),
        };
      });
      eq(r.ids.length, 3, 'a belt, a necklace and a ring');
      ok(r.drop && r.grows && r.plain, JSON.stringify(r));
    }),

  'who learns them: new champions; tanks from older towns with their next star': () =>
    withGame({ seed: 'learners' }, async game => {
      await game.found(1);
      const old = await game.evaluate(() => {
        const s = JSON.parse(JSON.stringify(S));
        s.v = 6;
        const mk = (role, name) => ({ name, role, star: 1, tier: 1, v: 1, lv: 1 });
        s.champs = [mk('tank', 'Bram'), { ...mk('damage', 'Cass'), cls: 'Brawler' }];
        s.champs[1].dskills = ['whirl'];
        s.bench = [];
        s.heroAsked = true;
        return JSON.stringify(s);
      });
      const fresh = await game.evaluate(() => {
        const learned = {};
        for (const cls of ['Brawler', 'Assassin', 'Archer', 'Mage', 'Necromancer'])
          for (let i = 0; i < 60; i++) {
            const c = { name: 'X' + i, role: 'damage', cls, star: 6, tier: 1, v: 1 };
            addCls(c);
            if (c.dskills.includes('thirst')) learned[cls] = 1;
          }
        const tank = star => {
          const c = { name: 'T', role: 'tank', star, tier: 1, v: 1 };
          addCls(c);
          return c.tskills;
        };
        return { who: Object.keys(learned), tanks: [1, 2].map(tank), from: TANK_SKILLS.wind.star };
      });
      eq(fresh.who, ['Brawler', 'Assassin'], 'only those who fight close by');
      eq(fresh.tanks, [fresh.from === 1 ? ['wind'] : [], ['wind']], 'a new tank');
      await withGame({ seed: 'learners', storage: { skyhold: old } }, async again => {
        const r = await again.evaluate(() => {
          const [tank, brawler] = S.champs,
            was = [tank.tskills, brawler.dskills];
          tank.fl = PROMOTE[1].at;
          for (const k in PROMOTE[1].cost) S.res[k] = 1e6;
          S.manaCrystals = 1e6;
          PROMOTE[1].fail = PROMOTE[1].death = 0;
          const said = tryPromote(tank);
          return { v: S.v === SAVE_V, was, star: tank.star, now: tank.tskills, said: !!said };
        });
        ok(r.v && r.said, 'the old town opened, and the rite ran');
        eq(r.was, [[], ['whirl']], 'they keep the skills they had');
        eq([r.star, r.now], [2, ['wind']], 'learned with the next star');
      });
    }),

  'the strongest of everything at once does not make a tank impossible to kill': () =>
    withGame({ seed: 'captain' }, async game => {
      // The warchief with his whole hall on one tank who has the skill, plate, a shield and the
      // best regenerating gear of level 1. (Alone and never stepping out of the red circles.)
      const r = await game.evaluate(() => {
        const c = { name: 'Bram', role: 'tank', star: 1, tier: 1, v: 1, tskills: ['wind'] };
        addCls(c);
        ensureInv(c);
        const best = ['ring_renewal', 'pendant_renewal', 'belt_renewal'],
          plate = ['great_helm', 'plate_pauldrons', 'plate_cuirass', 'plate_gauntlets'].concat([
            'plate_greaves',
            'plate_sabatons',
            'kite_shield',
          ]);
        for (const b of plate) c.eq[GEAR[BASES[b].k].slots[0]] = { k: BASES[b].k, b, p: 5, n: b };
        for (const b of best)
          for (const slot of GEAR[BASES[b].k].slots)
            c.eq[slot] = { k: BASES[b].k, b, p: 7, n: b, g: 'uncommon' };
        S.champs = [c];
        S.bench = [];
        S.started = true;
        window.skyAuto = true;
        let fell = 0,
          back = 0;
        // (Twelve fights with dice of their own: how many fall must not hang on what the game had
        // rolled before, which on a slow machine is more.)
        withDice(12, () => {
          for (let i = 0; i < 12; i++) {
            RUN.busy = false;
            startDungeon(1);
            if (R.raf) cancelAnimationFrame(R.raf);
            const u = R.units[0],
              boss = R.gobs.find(g => g.boss && !g.mini),
              hall = R.gobs.filter(g => g.camp === boss.camp);
            R.gobs = hall;
            R.map.camps.forEach(k => (k.freed = k.i !== boss.camp));
            Object.assign(u, { x: boss.x, y: boss.y + 40 });
            hall.forEach(g => ((g.aggro = true), g.threat.set(u, 50)));
            for (let s = 0; s < 12000 && !R.over && !u.dead; s++) raidStep(0.05);
            if (u.dead) fell++;
            back += R.regained;
            raidForget();
          }
        });
        return { fell, back };
      });
      ok(r.back > 0, 'health came back');
      ok(r.fell >= 6, 'and yet they mostly fall: ' + r.fell + ' of 12');
    }),
};
