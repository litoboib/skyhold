// The support skills when the computer plays them: healers, enhancers, sabotagers and the other
// casters, left to themselves on level 1 (window.skyAuto, as in `npm run balance`). Whole battles
// are played and every step is looked at: nothing is cast on the dead, no heal on someone unhurt, no
// cleanse where nothing ails, nothing on a monster out of reach; a heal goes to the one most hurt,
// the tank first of equals; and no caster walks into a monster's reach by their own step. What each
// skill does once used is in support, supportpick and casts; how often, and what it brings:
// docs/proposals/SUPPORT_USE.md.
const { withGame, ok, eq } = require('./lib'),
  { party: fresh } = require('../party'),
  { party } = require('../../scripts/balanceplayer');

// One battle from start to end, nobody steering. Gives back what was cast (casts), everything that
// should never happen (faults: none), and what was cast in the last second of each fight (late).
const watch = open => {
  const STEP = 0.05,
    out = { casts: [], faults: [], late: [], fights: 0, steps: 0 },
    wrong = (what, rec) => out.faults.push(what + ': ' + JSON.stringify(rec)),
    far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  // Who each heal went to, as the game tells its screens.
  const told = (globalThis.told ||= []);
  if (!told.on) {
    told.on = true;
    on('fx', (kind, u, t) => kind === 'restore' && told.push([u, t]));
  }
  window.skyAuto = true;
  startDungeon(1);
  if (open) R.map.grid.fill(1); // (no houses)
  if (R.raf) cancelAnimationFrame(R.raf);
  let recent = [];
  while (!R.over && out.steps < 36000) {
    // Everyone as they stood before the step.
    const U = R.units,
      was = U.map(u => ({
        ...{ hp: u.hp, dead: u.dead, x: u.x, y: u.y, cast: u.cast },
        ...{ ails: (u.ails || []).length, hcd: { ...u.hcd } },
      })),
      foes = R.gobs.map(g => ({ x: g.x, y: g.y, dead: g.dead })),
      awake = new Set(raidAggro()),
      landing = (R.landing || []).slice(),
      laid = R.laid.slice(),
      share = j => was[j].hp / U[j].max;
    told.length = 0;
    raidStep(STEP);
    out.steps++;
    if (R.over) break;
    U.forEach((u, i) => {
      const p = was[i];
      if (p.dead) return;
      // A skill whose wait has just begun was used in this step.
      for (const k in u.hcd) {
        if (!((u.hcd[k] || 0) > (p.hcd[k] || 0))) continue;
        const heal = HEAL_SKILLS[k],
          rec = { t: +R.t.toFixed(2), who: u.c.cls || u.c.role, k, foes: awake.size };
        out.casts.push(rec);
        recent.push(rec);
        if (heal && heal.type !== 'group') {
          const near = U.map((o, j) => j).filter(
              j => !was[j].dead && far(was[j], p) < healReach(heal),
            ),
            least = Math.min(...near.map(share)),
            to =
              heal.type === 'cast'
                ? u.cast?.tgt
                : heal.type === 'cleanse'
                  ? U.find((o, j) => (o.ails || []).length < was[j].ails)
                  : told.find(h => h[0] === u)?.[1],
            j = U.indexOf(to);
          if (j < 0) wrong('nobody got it', rec);
          else if (was[j].dead) wrong('on the dead', rec);
          else if (heal.type === 'cleanse') was[j].ails || wrong('a cleanse with no ailment', rec);
          else if (share(j) >= 1) wrong('a heal on someone unhurt', rec);
          // (Healing over time goes on a hurt tank before anyone: js/raidskills.js.)
          else if (share(j) > least && !(heal.type === 'hot' && to.beh === 'tank'))
            wrong(`not the most hurt (${share(j).toFixed(2)}, another ${least.toFixed(2)})`, rec);
          else if (
            to.beh !== 'tank' &&
            near.some(n => U[n].beh === 'tank' && share(n) === share(j))
          )
            wrong('not the tank, who was as hurt', rec);
        } else if (SUPPORT_USE[k]) {
          rec.support = true;
          rec.left = [...awake].map(
            g => (g.boss || g.captain ? 'chief ' : '') + Math.round((100 * g.hp) / g.max) + '%',
          );
          if (!awake.size) wrong('no monster awake', rec);
          const trap = k === 'Snare' && R.laid.find(l => !laid.includes(l));
          if (trap && far(trap, p) > RAID.shootRange + 1) wrong('a snare out of reach', rec);
        }
      }
    });
    // Spells on their way: at a living monster, the first of them within reach.
    for (const l of R.landing || []) {
      if (landing.includes(l)) continue;
      const g = foes[R.gobs.indexOf(l.g)],
        from = was[U.indexOf(l.u)];
      if (g?.dead) wrong('a spell on the dead', l.u.c.cls);
      if (g && l.ground && far(g, from) > RAID.shootRange + 1)
        wrong('a spell out of reach', [l.u.c.cls, Math.round(far(g, from))]);
    }
    // Nobody who shoots, casts or heals steps into the reach of a monster that fights hand to hand,
    // unless they are giving ground to another (kite) or leaving a red circle (move).
    U.forEach((u, i) => {
      if (u.dead || was[i].dead || !['healer', 'ranged'].includes(u.beh)) return;
      if (u.state === 'kite' || u.state === 'move') return;
      R.gobs.forEach((g, j) => {
        const reach = 22 + RAID.calmReach;
        // (One struck down in this very step, before they moved, has no reach any more.)
        if (!awake.has(g) || g.dead || g.rng) return;
        if (!(far(foes[j], was[i]) > reach && far(foes[j], u) <= reach)) return;
        wrong('walked into reach', [u.c.cls || u.c.role, u.state, g.k]);
      });
    });
    // The fight is over: what was used in its last second.
    recent = recent.filter(r => R.t - r.t <= 1);
    if (awake.size && !raidAggro().length) {
      out.fights++;
      out.late.push(...recent.filter(r => r.support).map(r => `${r.k}, with ${r.left} left`));
    }
  }
  out.won = !!R.won;
  raidForget();
  return out;
};

// A battle on level 1 with everyone where a case wants them (as in casts.test.js).
const stage = `(${fresh})(1, 1);
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  R.units.forEach((u, i) => Object.assign(u, { x: 450 + i * 30, y: 1800, cd: 99, scd: 0 }));`;

// Three battles of a party: a tank, a healer (or `second`) and `third`, all of one star.
const battles =
  (star, third, second = 'healer', open = false) =>
  () =>
    withGame({ seed: `support ai ${star} ${third} ${second}` }, async game => {
      const all = { casts: 0, fights: 0, faults: [] };
      for (let i = 0; i < 3; i++) {
        await game.evaluate(
          ([party, who]) => eval(`(${party})`)(who),
          [party.toString(), [1, star, third, second]],
        );
        const r = await game.evaluate(watch, open);
        all.casts += r.casts.length;
        all.fights += r.fights;
        all.faults.push(...r.faults);
      }
      ok(all.fights >= 9 && all.casts >= 9, `${all.fights} fights, ${all.casts} skills used`);
      eq(all.faults.slice(0, 5), [], 'what should never happen');
    });

module.exports = {
  'a healer and an enhancer of one star, left to themselves': battles(1, 'enhancer'),
  // (Here the way back to their place led past a goblin at the land's edge.)
  'the two of them on open ground': battles(1, 'enhancer', 'healer', true),
  'a healer and a sabotager of one star': battles(1, 'sabotager'),
  'a healer and a mage of one star': battles(1, 'Mage'),
  'a healer and an enhancer of three stars, who know more': battles(3, 'enhancer'),
  'a healer and a sabotager of three stars': battles(3, 'sabotager'),
  'a healer and a mage of three stars': battles(3, 'Mage'),
  'a healer and a necromancer of three stars': battles(3, 'Necromancer'),
  'an enhancer and a sabotager with no healer': battles(2, 'sabotager', 'enhancer'),

  'of two as hurt the tank is healed first, wherever they stand in the party': () =>
    withGame({ seed: 'equals' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const h = R.units.find(u => u.beh === 'healer'),
          tank = R.units.find(u => u.beh === 'tank'),
          other = R.units.find(u => u !== h && u !== tank),
          out = [];
        for (const order of [
          [tank, h, other],
          [other, h, tank],
          [h, other, tank],
        ])
          for (const spell of ['mend', 'grace', 'renew']) {
            h.c.heals = [spell];
            Object.assign(h, { mp: 300, cd: 0, hcd: {}, cast: null });
            R.units.forEach(u => Object.assign(u, { hp: u.max, hots: [] }));
            tank.hp = tank.max * 0.3;
            other.hp = other.max * 0.3;
            // (The button's mark shows the same one: js/supportpick.js.)
            R.units = order;
            out.push(healTakes(h, HEAL_SKILLS[spell]).g === tank);
            raidHeal(h, order, []);
            out.push(
              h.cast ? h.cast.tgt === tank : tank.hp > tank.max * 0.3 || tank.hots.length > 0,
            );
          }
        return out;
      }, stage);
      eq(r, Array(18).fill(true), 'the tank, for each order of the party and each kind of heal');
    }),

  'by themselves: no heal for the unhurt or the dead, no cleanse where nothing ails': () =>
    withGame({ seed: 'unhurt' }, async game => {
      const r = await game.evaluate(stage => {
        eval(stage);
        const h = R.units.find(u => u.beh === 'healer'),
          [tank, other] = R.units.filter(u => u !== h),
          g = R.gobs[0];
        Object.assign(g, { x: h.x + 400, y: h.y, aggro: true, spawnAt: 0 });
        const tried = () =>
          Object.keys(HEAL_SKILLS).filter(spell => {
            h.c.heals = [spell];
            Object.assign(h, { mp: 300, cd: 0, hcd: {}, cast: null });
            return raidHeal(h, raidAlive(), [g]);
          });
        const whole = tried();
        // One has fallen: the heal is for nobody, though their health reads nothing.
        Object.assign(other, { hp: 0, dead: true });
        const fallen = tried();
        // One ails, unhurt: the cleanse and nothing else.
        tank.ails = [{ id: Object.keys(AILMENTS)[0], left: 5 }];
        const ailing = tried();
        return { whole, fallen, ailing, cured: !tank.ails.length };
      }, stage);
      eq(r, { whole: [], fallen: [], ailing: ['cleanse'], cured: true }, 'what was cast');
    }),

  'by themselves: no spell and no snare for a monster out of reach': () =>
    withGame({ seed: 'reach' }, async game => {
      const r = await game.evaluate(party => {
        const far = third => {
          eval(`(${party})`)([1, 3, third]);
          startDungeon(1);
          if (R.raf) cancelAnimationFrame(R.raf);
          const u = R.units[2],
            foes = R.gobs.filter(g => !g.boss).slice(0, 3);
          Object.assign(u, { x: 450, y: 1800, cd: 99, scd: 0, mp: 300, hcd: {} });
          // Three awake, a little further than a shot carries; then one step nearer than that.
          const at = d =>
            foes.forEach((g, i) =>
              Object.assign(g, {
                x: 450 + i * 20,
                y: 1800 - d,
                aggro: true,
                spawnAt: 0,
                dead: false,
              }),
            );
          at(RAID.shootRange + 60);
          const out = raidSkill(u, foes);
          at(RAID.shootRange - 30);
          return [!!out, !!raidSkill(u, foes)];
        };
        return { mage: far('Mage'), snare: far('Snare') };
      }, party.toString());
      eq(r, { mage: [false, true], snare: [false, true] }, 'out of reach, then within it');
    }),

  // For the owner (docs/proposals/SUPPORT_USE.md): a captain or a boss makes any fight one worth a
  // skill, however little health they have left. About one fight in a hundred ends within a second
  // of such a cast. When the owner has decided, this case changes with the rule.
  'today a lone captain about to fall still draws an enhancer’s skill': () =>
    withGame({ seed: 'last second' }, async game => {
      const r = await game.evaluate(party => {
        eval(`(${party})`)([1, 1, 'Fury']);
        startDungeon(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        const u = R.units[2],
          g = R.gobs.find(g => !g.boss);
        Object.assign(u, { x: 450, y: 1800, scd: 0, mp: 300, hcd: {} });
        Object.assign(g, {
          x: 450,
          y: 1700,
          aggro: true,
          spawnAt: 0,
          captain: true,
          hp: g.max * 0.03,
        });
        return [raidSkill(u, [g]), R.buff.Fury > 0];
      }, party.toString());
      eq(r, [true, true], 'Fury on a captain with 3% of its health left');
    }),
};
