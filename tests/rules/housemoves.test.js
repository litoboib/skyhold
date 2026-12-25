// Nothing that moves someone fast takes them into or through a house of the goblin town
// (js/townwalls.js): a dash, steered or not, a Shoulder Charge, a Blink, a push. (None of the town's
// goblins leaps or charges; the kobold's run with its powder is a walk, js/raidcasts.js.)
/* global scene, watch -- made in the game by `stage` below */
const { withGame, ok, eq } = require('./lib'),
  { party } = require('../party');

// scene(cls) starts the town with one champion of that class standing 26 west of a house that has
// open ground on both sides, and one sturdy, harmless goblin far away. It gives { u, g, h, west,
// east }: the champion, the goblin, the house and the spots 26 outside its west and east walls.
// watch(secs) steps the battle and counts the steps in which anyone stood in a house.
const stage = `(${party})(1, 6, [0, 1, 3]);
  globalThis.scene = cls => {
    const c = S.champs[2];
    Object.assign(c, { cls, dskills: Object.keys(DPS_SKILLS), lv: 100 });
    if (cls !== 'Mage') delete c.el;
    if (R) raidForget();
    RUN.busy = false;
    startDungeon(1);
    if (R.raf) cancelAnimationFrame(R.raf);
    const side = (o, s, d) => [-30, 0, 30].every(dy => dWalk(o.x + s * (o.w / 2 + d), o.y + dy)),
      h = R.map.houses.find(
        o => o.x > 250 && o.x < 650 && [-1, 1].every(s => [26, 56, 86, 116].every(d => side(o, s, d))),
      ),
      west = { x: h.x - h.w / 2 - 26, y: h.y },
      east = { x: h.x + h.w / 2 + 26, y: h.y },
      u = R.units.find(o => o.c === c),
      g = R.gobs.find(o => !o.boss);
    R.units = [u];
    R.lead = u;
    R.gobs = [g];
    R.speed = 1;
    Object.assign(u, west, { home: { ...west }, hp: 1e6, max: 1e6, cd: 99, scd: 0, mp: 1e4, face: 0 });
    Object.assign(g, { k: 'goblin', x: 40, y: 40, hx: 40, hy: 40, hp: 1e6, max: 1e6, atk: 0, def: 0 });
    Object.assign(g, { spawnAt: 0, aggro: true, tgt: u, rng: 0, cd: 1e6, spd: 0, windup: null, agi: -1e3 });
    return { u, g, h, west, east };
  };
  globalThis.watch = secs => {
    let inside = 0;
    for (let i = 0; i < Math.round(secs * 60); i++) {
      raidStep(1 / 60);
      if ([...R.units, ...R.gobs].some(o => !o.dead && !dWalk(o.x, o.y, !!o.c))) inside++;
    }
    return inside;
  };`;
const inTown = (seed, fn) =>
  withGame({ seed }, async game => {
    await game.evaluate(`() => { ${stage} }`);
    await fn(game);
  });

module.exports = {
  'a dash at a house, steered or to get away, stops before it or slips along it, never inside':
    () =>
      inTown('dashes', async game => {
        const r = await game.evaluate(() => {
          const out = {};
          for (const how of ['steered', 'away']) {
            const { u, g, west, east } = scene('Archer');
            // (To get away: the goblin stands on the champion's other side, so away is into the house.)
            if (how === 'away') Object.assign(g, { x: west.x - 30, y: west.y });
            const said = steerDash(u, how === 'steered' ? [1, 0] : null),
              to = u.dash && { x: u.dash.x, y: u.dash.y };
            // Until the dash is over (it takes DASH.time), and where they are then.
            let inside = 0;
            for (let i = 0; i < 60 && u.dash; i++) inside += watch(1 / 60);
            out[how] = {
              said,
              inside,
              clear: dClear(west, u),
              landed: !to || rdist(u, to) < 3,
              behind: dClear(u, east) && u.x > east.x - 1,
            };
          }
          return out;
        });
        for (const how of ['steered', 'away']) {
          const d = r[how];
          ok(['dash', 'room'].includes(d.said), `${how}: ${d.said}`);
          eq([d.inside, d.clear, d.landed, d.behind], [0, true, true, false], `${how}: never inside, a clear way, where it aimed, not behind the house`); // prettier-ignore
        }
      }),

  'a Shoulder Charge and a Blink do not go through a house, and a push does not send a monster into one':
    () =>
      inTown('skills', async game => {
        const r = await game.evaluate(() => {
          const out = {};
          // A charge at one behind the house is not begun; at one on this side it is.
          let s = scene('Brawler');
          Object.assign(s.g, s.east);
          const foes = () => R.gobs.filter(g => !g.dead);
          out.through = [!!classSkill(s.u, DPS_SKILLS.charge, foes(), true), !!s.u.rush, watch(1)];
          s = scene('Brawler');
          Object.assign(s.g, { x: s.west.x, y: s.west.y - 120 });
          out.beside = [!!classSkill(s.u, DPS_SKILLS.charge, foes(), true), watch(1.2)];
          out.reached = rdist(s.u, s.g) < 60;

          // A Blink aimed over the house lands on this side of it.
          s = scene('Mage');
          Object.assign(s.g, { x: s.west.x - 30, y: s.west.y });
          const why = raidCast(s.u, 'd:blink', undefined, undefined, {
            x: s.east.x + 60,
            y: s.east.y,
          });
          out.blink = [watch(0.1), !!why || dClear(s.west, s.u), s.u.x < s.h.x];
          // From further off there is room for a jump: it ends before the house.
          s = scene('Mage');
          Object.assign(s.u, { x: s.west.x - 60 });
          Object.assign(s.g, { x: s.u.x - 30, y: s.u.y });
          const from = { x: s.u.x, y: s.u.y };
          out.jump = [
            raidCast(s.u, 'd:blink', undefined, undefined, { x: s.east.x + 60, y: s.east.y }),
            watch(0.1),
            dClear(from, s.u),
            s.u.x > from.x + 20 && s.u.x < s.h.x - s.h.w / 2,
          ];

          // Repel with a goblin between the mage and the wall: it is pushed against the house, not in.
          s = scene('Mage');
          Object.assign(s.u, { x: s.west.x - 30 });
          Object.assign(s.g, { x: s.west.x - 6, y: s.west.y });
          const was = s.g.x;
          out.repel = [
            !!classSkill(s.u, DPS_SKILLS.repel, foes(), true),
            watch(1.5),
            s.g.x >= was,
            s.g.x < s.h.x,
          ];
          return out;
        });
        eq(r.through, [false, false, 0], 'a charge through the house: not begun');
        eq(
          [...r.beside, r.reached],
          [true, 0, true],
          'a charge along the house: there, never inside',
        );
        eq(
          r.blink,
          [0, true, true],
          'a Blink over the house from beside it: no room, or a clear way',
        );
        eq(r.jump, ['', 0, true, true], 'a Blink at the house from further off: up to the wall');
        eq(r.repel, [true, 0, true, true], 'a push at the house: never inside, stops at the wall');
      }),
};
