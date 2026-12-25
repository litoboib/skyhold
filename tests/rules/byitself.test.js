// What champions do when nobody steers them: which moment they keep a skill for, where they lay a
// snare, and, for a whole party left to itself in the Mist, which way is safe, where it camps and
// where it looks next. (What each skill does once used is in classskills, support and selfheal.)
/* global alone, put, own */
const { withGame, eq } = require('./lib'),
  { party } = require('../party');

// alone(cls): a champion of a class with every skill, on open ground on level 1, and four monsters far
// off who do nothing; put(g, dx, dy) stands one of them there, after the champion. own(id): whether
// they use that skill now, by themselves.
const stage = `(${party})(1, 1, [4]);
  globalThis.alone = cls => {
    const c = S.champs[0];
    Object.assign(c, { cls, dskills: Object.keys(DPS_SKILLS) });
    if (cls !== 'Mage') delete c.el;
    RUN.busy = false;
    startDungeon(1);
    R.map.grid.fill(1); // (open ground: no house stands in these scenes)
    if (R.raf) cancelAnimationFrame(R.raf);
    const u = R.units[0];
    Object.assign(u, { x: 450, y: 1800, home: { x: 450, y: 1800 }, cd: 99, scd: 0, mp: 1e4 });
    R.lead = u;
    R.gobs = R.gobs.filter(g => !g.boss).slice(0, 4);
    clear();
    return u;
  };
  const clear = () => R.gobs.forEach((g, i) => {
    Object.assign(g, { k: 'goblin', x: 60 + i * 260, y: 60, hp: 1e6, max: 1e6, atk: 10, def: 0, rng: 0 });
    Object.assign(g, { spawnAt: 0, aggro: true, dead: false, captain: false, windup: null, cd: 1e6 });
    Object.assign(g, { tgt: R.units[0], agi: -1e3, shove: null, pin: 0, slow: 0 });
  });
  // around: [dx, dy, more] for each monster that is near.
  globalThis.put = around => {
    clear();
    around.forEach(([x, y, more], i) =>
      Object.assign(R.gobs[i], { x: 450 + x, y: 1800 + y }, more));
  };
  globalThis.own = (u, id, around, hp = 1) => {
    Object.assign(u, { x: 450, y: 1800, hp: u.max * hp, rush: null, grit: 0, leech: null, spin: null });
    R.zones = [];
    put(around);
    return classSkill(u, DPS_SKILLS[id], R.gobs.filter(g => g.aggro && !g.dead), false);
  };`;
const onOpenGround = (seed, fn) => () =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

// A party of three in the Mist with no monster about: gob(name, dx, dy, pack) puts one there, asleep,
// that far from who leads.
const trekking = `(${party})(1, 1);
  S.res.food = 60;
  startDungeon(1, { fed: 7 });
  if (R.raf) cancelAnimationFrame(R.raf);
  const spare = R.gobs.filter(g => !g.boss);
  R.gobs = [];
  R.units.forEach(u => Object.assign(u, { x: 1500, y: 1500 }));
  R.mist.rollAt = 1e9;
  const gob = (n, dx, dy, pack) => {
    const at = { x: R.lead.x + dx, y: R.lead.y + dy };
    R.gobs.push(Object.assign(spare.pop(), { ...at, hx: at.x, hy: at.y, n, camp: 0, pack, aggro: false }));
  };`;

module.exports = {
  'a Brawler charges only while healthy, and grits their teeth when hurt or beset by three':
    onOpenGround('brawler', async game => {
      const r = await game.evaluate(() => {
        const u = alone('Brawler'),
          far = [[150, 0]],
          one = [[25, 0]],
          other = [[25, 0, { tgt: { x: 900, y: 1800 } }]],
          three = [[25, 0], [-25, 0], [0, 25]]; // prettier-ignore
        return {
          charge: [1, 0.55, 0.45].map(hp => own(u, 'charge', far, hp)),
          close: own(u, 'charge', one),
          grit: [1, 0.7, 0.6].map(hp => own(u, 'grit', one, hp)),
          notMine: own(u, 'grit', other, 0.3),
          beset: own(u, 'grit', three),
        };
      });
      eq(r.charge, [true, true, false], 'a charge: whole, at 55% and at 45% of their health');
      eq(r.close, false, 'nor at one they already stand beside');
      eq(r.grit, [false, false, true], 'grit against one: whole, at 70% and at 60%');
      eq([r.notMine, r.beset], [false, true], 'one who is after another; three, though unhurt');
    }),

  'rain is kept for three together, and grave hands for two who still have a way to go':
    onOpenGround('areas', async game => {
      const r = await game.evaluate(() => {
        const crowd = (n, dy) => [0, 1, 2].slice(0, n).map(i => [i * 15, dy]);
        let u = alone('Archer');
        const rain = [1, 2, 3].map(n => own(u, 'barrage', crowd(n, -120)));
        // (Two and one who stands elsewhere are no crowd.)
        const apart = own(u, 'barrage', [...crowd(2, -120), [-130, 60]]);
        u = alone('Necromancer');
        return {
          rain,
          apart,
          hands: [1, 2].map(n => own(u, 'gravehands', crowd(n, -120))),
          there: own(u, 'gravehands', crowd(2, -35)),
          shoot: own(
            u,
            'gravehands',
            crowd(2, -120).map(p => [...p, { rng: 150 }]),
          ),
        };
      });
      eq(
        [r.rain, r.apart],
        [[false, false, true], false],
        'rain on one, two, three; on two and one',
      );
      eq(r.hands, [false, true], 'hands for one, for two');
      eq([r.there, r.shoot], [false, false], 'not for those who have arrived, or who shoot');
    }),

  'a Mage blinks away from one who has come close or a blow about to land, and never into another blow':
    onOpenGround('blink', async game => {
      const r = await game.evaluate(() => {
        const u = alone('Mage'),
          ring = (x, y, radius) => ({
            windup: { x: 450 + x, y: 1800 + y, radius, from: R.t, end: R.t + 1 },
          }),
          out = {
            calm: own(u, 'blink', [[120, 0]]),
            close: own(u, 'blink', [[35, 0]]),
            shooter: own(u, 'blink', [[35, 0, { rng: 150 }]]),
            other: own(u, 'blink', [[35, 0, { tgt: { x: 0, y: 0 } }]]),
            under: own(u, 'blink', [[120, 0, { ...ring(0, 0, 45) }]]),
          };
        // One at their throat, and a mark right where they would run from it: they go elsewhere.
        const reach = DPS_SKILLS.blink.reach;
        out.clear = [0, 90, 180, 270].map(from => {
          const [x, y] = [Math.cos((from * Math.PI) / 180), Math.sin((from * Math.PI) / 180)],
            used = own(u, 'blink', [
              [x * 30, y * 30],
              [x * 400, y * 400, ring(-x * reach, -y * reach, 60)],
            ]);
          return used && dangerSpots().every(z => rdist(u, z) >= z.radius);
        });
        return out;
      });
      eq([r.calm, r.shooter, r.other], [false, false, false], 'nobody at their throat');
      eq([r.close, r.under], [true, true], 'one who is; a red circle');
      eq(r.clear, [true, true, true, true], 'clear of the mark, whichever way they run');
    }),

  'nobody spends a skill on what is not there, or a second time while the first still works':
    onOpenGround('twice', async game => {
      const r = await game.evaluate(() => {
        const u = alone('Brawler'),
          foes = () => R.gobs.filter(g => g.aggro && !g.dead),
          thirst = hp => {
            own(u, 'grit', [[25, 0]], hp);
            return !!startLeech(u, { id: 'thirst', ...DPS_SKILLS.thirst }, foes(), false);
          },
          out = { thirst: [1, 0.3].map(thirst) };
        // (A goblin a few blows will fell is not worth it.)
        put([[25, 0, { hp: 5 }]]);
        R.gobs.slice(1).forEach(g => (g.dead = true));
        u.hp = u.max * 0.3;
        out.weak = !!startLeech(u, { id: 'thirst', ...DPS_SKILLS.thirst }, foes(), false);
        // A tank's Second Wind, asked for twice.
        Object.assign(u.c, { role: 'tank', tskills: ['wind'] });
        put([[25, 0]]);
        u.rcd = 0;
        out.wind = [raidWind(u, foes(), true), u.mp > 1000 && raidWind(u, foes(), true)];
        u.rcd = 0;
        u.mp = TANK_SKILLS.wind.mp - 1;
        out.poor = raidWind(u, foes(), true);
        // What works on the whole party, or on every monster, is not cast again until it is over.
        const cast = (role, k) => {
          Object.assign(u.c, { role, sskills: [k] });
          Object.assign(u, { mp: 1e4, scd: 0, hcd: {} });
          return raidSupportCast(u, foes());
        };
        put([[25, 0], [40, 0], [0, 40]]); // prettier-ignore
        for (const [role, k, on] of [
          ['enhancer', 'Fury', R.buff],
          ['sabotager', 'Slow', R.debuff],
        ]) {
          const first = cast(role, k),
            again = cast(role, k);
          on[k] = 0;
          out[k] = [first, again, cast(role, k)];
        }
        return out;
      });
      eq(r.thirst, [false, true], 'Blood Thirst: unhurt, and at 30%');
      eq(r.weak, false, 'not for one that is about to fall');
      eq([r.wind, r.poor], [[true, false], false], 'Second Wind: twice; without the mana');
      eq(
        [r.Fury, r.Slow],
        [
          [true, false, true],
          [true, false, true],
        ],
        'first, again, once over',
      );
    }),

  'a Snare goes under whoever has the most others round them, and of two such the nearer':
    onOpenGround('snare', async game => {
      const r = await game.evaluate(() => {
        const u = alone('Brawler');
        Object.assign(u.c, { role: 'sabotager', sskills: ['Snare'] });
        const lay = around => {
          put(around);
          R.laid = [];
          Object.assign(u, { mp: 1e4, scd: 0, hcd: {} });
          if (!raidSupportCast(u, R.gobs)) return null;
          return [Math.round(R.laid[0].x - 450), Math.round(R.laid[0].y - 1800)];
        };
        const by = SUPPORT_USE.Snare.r * 0.7;
        return {
          // One close by, and three further off in a row: the middle one has both others round it.
          crowd: lay([[60, 0], [-by, -140], [0, -140], [by, -140]]), // prettier-ignore
          by,
          // Two pairs: the nearer of all four.
          pairs: lay([[0, -150], [10, -150], [0, 100], [10, 100]]), // prettier-ignore
        };
      });
      eq(r.crowd, [0, -140], 'the one in the middle');
      eq(r.pairs, [0, 100], 'the nearer pair');
    }),

  'a party left to itself knows whom it would meet on the way, with the rest of their pack': () =>
    withGame({ seed: 'way' }, async game => {
      const r = await game.evaluate(`() => { ${trekking}
          const L = R.lead, to = (dx, dy) => ({ x: L.x + dx, y: L.y + dy }),
            met = (dx, dy) => onTheWay(R, to(dx, dy)).map(g => g.n).join('');
          // a stands beside the middle of the way right, b is of the same pack but far off; c is of
          // another, behind them; d stands half way up.
          gob('a', 300, 40, 1); gob('b', 300, 700, 1); gob('c', -400, 0, 2); gob('d', 30, -300, 3);
          return { right: met(600, 0), up: met(0, -600), slant: met(600, -600), here: met(1, 0),
            risk: [risk(R, []), risk(R, R.gobs.slice(0, 1)) < risk(R, R.gobs.slice(0, 2))] };
        }`);
      eq([r.right, r.up, r.slant, r.here], ['ab', 'd', '', ''], 'right, up, between them, nowhere');
      eq(r.risk, [0, true], 'nobody is no risk; two are more than one');
    }),

  'it looks where it has not been yet, inside the map, and camps well away from every monster':
    () =>
      withGame({ seed: 'camp' }, async game => {
        const r = await game.evaluate(`() => { ${trekking}
          const m = R.mist, F = R.fog, cell = R.map.w / F.cols, W = R.map.w, H = R.map.h, out = {};
          // Nothing to do, and one half of the map seen.
          R.map.chests.forEach(c => (c.open = true));
          m.contract = null;
          const inside = p => p.x > 0 && p.y > 0 && p.x < W && p.y < H,
            unseen = p => p.x > W / 2;
          F.seen.fill(1);
          for (let y = 0; y < F.rows; y++) for (let x = Math.ceil(F.cols / 2); x < F.cols; x++)
            F.seen[y * F.cols + x] = 0;
          const goals = Array.from({ length: 20 }, () => nextGoal(R));
          out.scout = [goals.every(g => g.k === 'scout'), goals.every(inside), goals.every(unseen),
            new Set(goals.map(g => Math.round(g.y / cell))).size > 2];
          // Tired, at the very edge of the map, with a monster asleep close by.
          const bed = (x, y, gx, gy) => {
            R.units.forEach(u => Object.assign(u, { x, y, hp: u.max, mp: u.mmax, dead: false }));
            R.gobs = [];
            gob('a', gx - R.lead.x, gy - R.lead.y, 1);
            Object.assign(m, { fatigue: 95, kits: 1, site: null, camp: null, think: 0, resting: false, auto: true });
            tripMind(R, 1);
            const s = m.site;
            return s && [m.doing, s.x >= 40 && s.y >= 40 && s.x <= W - 40 && s.y <= H - 40,
              Math.hypot(s.x - gx, s.y - gy) >= TRIP.mind.camp, Math.hypot(s.x - x, s.y - y) < 700];
          };
          out.camp = [bed(5, 900, 60, 900), bed(W - 5, 900, W - 60, 900), bed(900, 5, 900, 60),
            bed(900, H - 5, 900, H - 60)];
          return out;
        }`);
        eq(
          r.scout,
          [true, true, true, true],
          'scouting, inside, where it has not been, not one spot',
        );
        eq(r.camp, Array(4).fill(['camp', true, true, true]), 'to bed at each edge of the map');
      }),
};
