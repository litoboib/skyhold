// What the paths of those who cast from afar share (js/pathspells.js), on a
// made-up Mage's path: a fan for its shot, and a spell of each kind.
const { withGame, ok, eq } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, go, lost, cast -- put into the game by stand() */

const invent = () => {
  PATH_CLASSES.mage = {
    n: 'Mage',
    role: 'damage',
    cls: 'Mage',
    wants: {},
    turn: ['break', 'area'],
  };
  PATHS.ink_test = { ...PATHS.gravewarden, of: 'mage', masteries: {} };
  const spell = { mp: 10, cd: 8, lv: 1, bank: 'flex' };
  Object.assign(PATH_SKILLS, {
    ink_test_fan: {
      ...{ n: 'Fan', job: 'strike', bank: 'primary', lv: 1, slot: 1 },
      ...{ pow: 0.5, every: 1.5, most: 3, arc: 1 },
    },
    ink_test_stop: {
      ...spell,
      n: 'Stop',
      job: 'break',
      spell: 'one',
      breaks: true,
      pow: 1,
      slot: 3,
    },
    ink_test_pool: {
      ...{ ...spell, n: 'Pool', job: 'area', spell: 'area', r: 60, pow: 1, slot: 4 },
      ...{ slow: 0.3, last: 2, root: 1.5 },
      late: [
        [1, 0.5],
        [2, 0.5],
      ],
    },
    ink_test_brand: {
      ...{ ...spell, n: 'Brand', job: 'focus', spell: 'one', bank: 'signature', slot: 2 },
      ...{ r: 60, late: [[2, 2]], rides: true },
    },
    ink_test_ring: { ...spell, n: 'Ring', job: 'area', spell: 'self', r: 50, pow: 1, slot: 5 },
  });
};
const fight = (at, run) =>
  withGame({ seed: 'pathspells' }, async game => {
    await game.evaluate(invent);
    await game.evaluate(stand, { at, path: 'ink_test' });
    await run(f => game.evaluate(f));
  });

module.exports = {
  'a fan takes the nearest in it, up to its number, and a path’s shot does not splash': () =>
    fight(
      [
        [150, 0],
        [150, 30],
        [150, -20],
        [150, 60],
        [-60, 0],
      ],
      async run => {
        const r = await run(() => {
          const fan = lost(() => raidStrike(u, foes[0])),
            bells = u.bells;
          PATH_SKILLS.ink_test_fan.most = 1;
          const one = lost(() => raidStrike(u, foes[0]));
          delete u.c.path;
          return { fan, bells, one, plain: lost(() => raidStrike(u, foes[0])) };
        });
        eq(r.fan, [0.5, 0.5, 0.5, 0, 0], 'the three, through their armor');
        eq(r.bells, 1, 'one shot is one blow for the passive');
        eq(r.one, [0.5, 0, 0, 0, 0]);
        eq(r.plain, [1, 0.4, 0.4, 0, 0], 'a Mage on no path splashes as ever');
      },
    ),

  'an area strikes at once and again later where it lies, slows and holds; bosses walk on': () =>
    fight(
      [
        [150, 0],
        [170, 20],
        [20, 0],
      ],
      async run => {
        const r = await run(() => {
          foes[1].boss = true;
          const now = lost(() => cast('pool', { x: foes[0].x, y: foes[0].y })),
            held = foes.map(g => [g.pin > 0, g.drag > 0]),
            again = cast('pool'),
            later = lost(() => go(0.8));
          foes[0].x += 200; // (gone from the spot)
          return { now, held, again, later, rest: lost(() => go(1.5)), over: lost(() => go(3)) };
        });
        eq(r.now, [1, 1, 0]);
        eq(r.held, [
          [true, true],
          [false, false],
          [false, false],
        ]);
        ok(/not ready/i.test(r.again), r.again);
        eq(r.later, [0, 0, 0], 'nothing in between');
        eq(r.rest, [0, 1, 0], 'two more on the one that stayed');
        eq(r.over, [0, 0, 0], 'and it is over');
      },
    ),

  'a burst that waits goes with its monster, and strikes where that one fell': () =>
    fight(
      [
        [150, 0],
        [-150, 0],
      ],
      async run => {
        const r = await run(() => {
          const at = () => {
            u.scd = u.hcd.ink_test_brand = 0;
            Object.assign(foes[0], { x: u.x + 150, y: u.y, dead: false });
            u.order = { k: 'attack', g: foes[0] };
            const no = cast('brand');
            u.order = null;
            return no;
          };
          const no = at(),
            first = lost(() => go(1.5));
          foes[0].x = foes[1].x + 10;
          const both = lost(() => go(1));
          at();
          foes[0].x = foes[1].x + 10;
          go(1);
          foes[0].dead = true;
          return { no, first, both, fell: lost(() => go(1.5)) };
        });
        eq(r, { no: '', first: [0, 0], both: [2, 2], fell: [0, 2] });
      },
    ),

  'by themselves: no area for one monster, a cast broken only while one casts, a pause between two':
    () =>
      fight(
        [
          [100, 0],
          [0, -180],
        ],
        async run => {
          const r = await run(() => {
            const turn = () => {
              const was = u.mp;
              raidSkill(u, foes);
              return [was - u.mp, u.tag];
            };
            const alone = turn();
            foes[1].cast = { from: R.t - 2, end: R.t + 9 };
            const broke = [...turn(), !foes[1].cast];
            Object.assign(foes[1], { x: foes[0].x + 10, y: foes[0].y });
            const soon = turn()[0];
            u.scd = 0;
            return { alone: alone[0], broke, soon, two: turn() };
          });
          eq(r, { alone: 0, broke: [10, 'Stop', true], soon: 0, two: [10, 'Pool'] });
        },
      ),

  'a ward bursts when a blow breaks it, once; not when it runs out, nor when a stronger one takes its place':
    () =>
      fight([[20, 0]], async run => {
        const r = await run(() => {
          const ward = share => barrier(u, share, 2, 'x', { u, pow: 0.7, r: 60 }),
            hit = d => lost(() => (raidHurtUnit(u, d, foes[0]), go(0.1)));
          u.hp = u.max = 1e5;
          u.def = 0;
          ward(0.01);
          const out = { part: hit(100), broke: hit(5000), again: hit(100) };
          ward(0.01);
          out.ranOut = lost(() => go(2.5));
          out.after = hit(5000);
          ward(0.01);
          barrier(u, 0.02, 2, 'y');
          out.replaced = hit(9000);
          return out;
        });
        eq(r, {
          ...{ part: [0], broke: [0.7], again: [0] },
          ...{ ranOut: [0], after: [0], replaced: [0] },
        });
      }),
};
