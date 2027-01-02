// The Briarsage, a healer's path (js/buds.js, js/pathheals.js, js/pathtables3.js): buds that sleep until a
// wound, what the skills do with them, the masteries, and what they do by themselves.
const { eq, ok } = require('./lib'),
  { healing } = require('./magestand');
/* global u, foes, near, go, lost, cast, pal, one -- put into the game by healing() */
const grow = (o, run) => healing({ path: 'briarsage', ...o }, run);
const LATE = [
  ...['briarsage_split_cane', 'briarsage_green_stitch', 'briarsage_orchard_row'],
  ...['briarsage_wild_graft', 'briarsage_seedburst'],
];

module.exports = {
  'every third plain hit plants a bud on the friend most monsters are on; with one on each, the oldest starts anew':
    () =>
      grow({}, async run => {
        const r = await run(() => {
          const shot = () => blowLanded(u, foes[0]),
            out = [];
          Object.assign(foes[0], { tgt: pal, x: pal.x + 10, y: pal.y });
          shot();
          shot();
          out.push(!!pal.bud);
          shot();
          out.push(!!pal.bud, !!u.bud);
          for (let i = 0; i < 3; i++) shot();
          out.push(!!u.bud);
          pal.bud.left = 2;
          for (let i = 0; i < 3; i++) shot();
          return [...out, pal.bud.left];
        });
        eq(r, [false, true, false, true, 12]);
      }),

  'a bud opens at the next wound and heals in four parts, a second apart; unhurt it is gone after 12 seconds':
    () =>
      grow({}, async run => {
        const r = await run(() => {
          plant(u, pal);
          pal.bar = 500;
          pal.barT = 9;
          raidHurtUnit(pal, 100, foes[0]);
          const kept = !!pal.bud;
          pal.bar = 0;
          pal.hp = 500;
          raidHurtUnit(pal, 100, foes[0]);
          const from = pal.hp,
            gave = [],
            again = plant(u, pal);
          for (let i = 0; i < 5; i++) {
            go(1.02);
            gave.push(near((pal.hp - from) / one));
          }
          plant(u, u);
          go(11.8);
          const still = !!u.bud;
          go(0.3);
          return { kept, again, gave, over: pal.bloom, still, gone: u.bud };
        });
        eq(r, {
          ...{ kept: true, again: false, gave: [0.13, 0.25, 0.38, 0.5, 0.5], over: null },
          ...{ still: true, gone: null },
        });
      }),

  'below level 20 a bud heals less, and with whoever falls it is gone': () =>
    grow({ lv: 15 }, async run => {
      const r = await run(() => {
        plant(u, pal);
        pal.hp = 500;
        raidHurtUnit(pal, 1, foes[0]);
        const was = pal.hp;
        go(4.1);
        const gave = near((pal.hp - was) / one);
        plant(u, pal);
        Object.assign(pal, { hp: 0, dead: true });
        go(0.1);
        return [gave, pal.bud, pal.hp];
      });
      eq(r, [0.4, null, 0]);
    }),

  'Green Stitch heals, and the open bud gives the rest at once': () =>
    grow({}, async run => {
      const r = await run(() => {
        plant(u, pal);
        pal.hp = 400;
        raidHurtUnit(pal, 1, foes[0]);
        go(1.02);
        const was = pal.hp;
        cast('green_stitch');
        const got = near((pal.hp - was) / one);
        go(3);
        return [got, near((pal.hp - was) / one)];
      });
      eq(r, [1.27, 1.27]);
    }),

  'Orchard Row heals the healer and whoever stands in the line, each once': () =>
    grow({}, async run => {
      const r = await run(() => {
        u.hp = pal.hp = 500;
        const no = cast('orchard_row'),
          in1 = [near((u.hp - 500) / one), near((pal.hp - 500) / one)];
        u.hcd = {};
        u.hgcd = 0;
        pal.dead = true;
        u.hp = 500;
        cast('orchard_row');
        return [no, ...in1, near((u.hp - 500) / one)];
      });
      eq(r, ['', 0.6, 0.6, 0.6]);
    }),

  'Briar Snare holds them for 2 seconds, never a boss; Bitter Sap cleanses and plants': () =>
    grow(
      {
        at: [
          [60, 0],
          [70, 5],
        ],
      },
      async run => {
        const r = await run(() => {
          foes[1].boss = true;
          foes[1].def = 0;
          const hit = lost(() => cast('briar_snare')),
            pins = foes.map(g => g.pin || 0),
            no = cast('bitter_sap');
          pal.ails = [{ id: 'chill', left: 9, next: 99, amt: 0 }];
          pal.hp = 500;
          const yes = cast('bitter_sap');
          return { hit, pins, no, yes, ails: pal.ails.length, bud: !!pal.bud, hp: pal.hp };
        });
        eq([r.hit, r.pins, r.yes, r.ails, r.bud, r.hp], [[1.1, 1.1], [2, 0], '', 0, true, 500]);
        ok(r.no && !/monster/i.test(r.no), 'says so: ' + r.no);
      },
    ),

  'Wild Graft seeds everybody who has none; Seedburst hits harder for each open bud': () =>
    grow({ slots: LATE }, async run => {
      const r = await run(() => {
        cast('wild_graft');
        const buds = [!!u.bud, !!pal.bud],
          plain = lost(() => cast('seedburst'))[0];
        for (const w of [u, pal]) raidHurtUnit(w, 5, foes[0]);
        u.hcd = {};
        u.scd = 0;
        const more = lost(() => cast('seedburst'))[0];
        return { buds, plain, more };
      });
      eq(r, { buds: [true, true], plain: 1, more: 1.5 });
    }),

  'Split Cane hits three, and a whole fan counts once for the buds': () =>
    grow(
      {
        slots: LATE,
        at: [
          [60, 0],
          [64, 10],
          [64, -10],
          [75, 4],
        ],
      },
      async run => {
        const r = await run(() => {
          foes.forEach(g => (g.def = 0));
          const hit = lost(() => raidStrike(u, foes[0])).filter(x => x > 0).length;
          return [hit, u.growth];
        });
        eq(r, [3, 1]);
      },
    ),

  'Spring Unburied heals everybody three times, and its thorns strike what stands ahead': () =>
    grow(
      {
        at: [
          [60, 0],
          [-60, 0],
        ],
      },
      async run => {
        const r = await run(() => {
          foes.forEach(g => Object.assign(g, { def: 0, pin: 99, state: 'x' }));
          u.hp = pal.hp = 300;
          foes[0].x = u.x + 50;
          const tick = () => {
            R.t += 2.01;
            mendStep(0.05);
          };
          cast('spring_unburied');
          const first = lost(tick),
            heal = near((pal.hp - 300) / one);
          tick();
          tick();
          tick();
          return { first, heal, all: near((pal.hp - 300) / one) };
        });
        eq(r, { first: [0.6, 0], heal: 0.33, all: 0.99 });
      },
    ),

  'Winter Stock: a bud sleeps 24 seconds': () =>
    grow({ mastery: 'briarsage_winter_stock' }, async run => {
      eq(await run(() => (plant(u, pal), pal.bud.left)), 24);
    }),

  'Fruitfall: a bud that has healed its last heals the other friends near, once': () =>
    grow({ mastery: 'briarsage_fruitfall' }, async run => {
      const r = await run(() => {
        u.hp = 300;
        plant(u, pal);
        pal.hp = 400;
        raidHurtUnit(pal, 1, foes[0]);
        // (Nobody walks meanwhile: the buds alone.)
        const secs = n => {
          for (let i = 0; i < n * 10; i++) {
            R.t += 0.1;
            budStep(0.1);
          }
        };
        secs(3.5);
        const before = near((u.hp - 300) / one);
        secs(3);
        return [before, near((u.hp - 300) / one)];
      });
      eq(r, [0, 0.2]);
    }),

  'by themselves: seeds as a fight begins, no heal for the unhurt, a row for two hurt': () =>
    grow({ slots: LATE, at: [[200, 0]] }, async run => {
      const r = await run(() => {
        const turn = () => {
            u.scd = u.hgcd = 0;
            u.hcd = {};
            u.tag = '';
            raidSkill(u, foes);
            return u.tag;
          },
          out = [turn(), turn()];
        u.hp = pal.hp = 650;
        out.push(turn());
        pal.hp = 300;
        out.push(turn());
        return out;
      });
      eq(r, ['Wild Graft', '', 'Orchard Row', 'Green Stitch']);
    }),

  'a trip put away and taken up again keeps its buds and flowers': () =>
    grow({}, async run => {
      const r = await run(() => {
        plant(u, pal);
        plant(u, u);
        raidHurtUnit(u, 5, foes[0]);
        const back = unpackTrip(JSON.parse(JSON.stringify(packTrip(R))));
        return [back.units[1].bud.u === back.units[0], back.units[0].bloom.ticks];
      });
      eq(r, [true, 4]);
    }),
};
