// The Sun Cantor, a healer's path (js/pathheals.js, js/pathtables.js): what each skill does for friends,
// Held Note and its masteries, the limits on what they heal, and what they do by themselves.
const { withGame, eq, ok } = require('./lib'),
  { stand } = require('./magestand');
/* global u, foes, near, go, lost, cast, pal, one -- put into the game by stand() and sing() */

// The healer u, and Bram the tank beside them (pal), with 1,000 health each and no armor. one: what a plain
// heal of theirs gives.
const sing = (o, run) =>
  withGame({ seed: 'suncantor' }, async game => {
    await game.evaluate(stand, { at: [[60, 0]], path: 'sun_cantor', healer: true, ...o });
    await game.evaluate(() => {
      window.pal = R.units[1];
      for (const w of R.units) Object.assign(w, { hp: 1000, max: 1000, def: 0 });
      Object.assign(pal, { x: u.x + 30, y: u.y });
      window.one = RAID.healBase + u.atk * RAID.healAtk;
      foes[0].def = 0;
    });
    await run(f => game.evaluate(f));
  });
const ALL = [
  ...['sun_cantor_choir_bell', 'sun_cantor_mercy_verse', 'sun_cantor_clear_voice'],
  ...['sun_cantor_high_noon', 'sun_cantor_silence_break'],
];

module.exports = {
  'Mercy Verse heals the most hurt at once, by the healer’s strength, and waits; never the dead':
    () =>
      sing({}, async run => {
        const r = await run(() => {
          u.hp = 700;
          pal.hp = 500;
          const no = cast('mercy_verse'),
            gave = near((pal.hp - 500) / one),
            again = cast('mercy_verse');
          go(3.1);
          pal.hp = 990;
          u.hp = 1000;
          cast('mercy_verse');
          const full = pal.hp;
          go(3.1);
          Object.assign(pal, { hp: 0, dead: true });
          u.hp = 500;
          cast('mercy_verse');
          return { no, gave, again, full, dead: pal.hp, self: near((u.hp - 500) / one) };
        });
        eq([r.no, r.gave, r.full, r.dead, r.self], ['', 0.8, 1000, 0, 0.8]);
        ok(/not ready/i.test(r.again), r.again);
      }),

  'Held Note: a barrier of the heal’s size for 2 seconds; a blow that breaks it strikes those near, time does not':
    () =>
      sing({ lv: 15 }, async run => {
        const r = await run(() => {
          pal.hp = 500;
          cast('mercy_verse');
          const held = near(pal.bar / one),
            gone = lost(() => go(2.1))[0],
            left = pal.bar;
          go(1);
          cast('mercy_verse');
          const part = lost(() => (raidHurtUnit(pal, 1, foes[0]), go(0.1)))[0],
            broke = lost(() => (raidHurtUnit(pal, 400, foes[0]), go(0.1)))[0];
          return { held, gone, left, part, broke };
        });
        eq(r, { held: 0.27, gone: 0, left: 0, part: 0, broke: 0.7 });
      }),

  'the note grows at level 20; Long Measure holds it 3 seconds': () =>
    sing({ mastery: 'sun_cantor_long_measure' }, async run => {
      const r = await run(() => {
        pal.hp = 500;
        cast('mercy_verse');
        const held = near(pal.bar / one);
        go(2.5);
        const still = pal.bar > 0;
        go(0.6);
        return [held, still, pal.bar];
      });
      eq(r, [0.4, true, 0]);
    }),

  'Answering Choir heals the most hurt when a note breaks, once for each casting, the Great Peal’s too':
    () =>
      sing({ mastery: 'sun_cantor_answering_choir' }, async run => {
        const r = await run(() => {
          const broken = o => {
            u.hp = 300;
            raidHurtUnit(o, 600, foes[0]);
            return near((u.hp - 300) / one);
          };
          pal.hp = 1000;
          cast('mercy_verse');
          const heal = broken(pal);
          u.hgcd = 0;
          cast('the_great_peal');
          pal.hp = 1000;
          go(2.05);
          const both = [u.bar > 0, pal.bar > 0],
            first = broken(pal);
          u.hp = 999;
          pal.hp = 300;
          raidHurtUnit(u, 300, foes[0]);
          return { heal, both, first, second: near(pal.hp - 300) };
        });
        eq(r, { heal: 0.3, both: [true, true], first: 0.3, second: 0 });
      }),

  'The Great Peal heals everybody three times, two seconds apart, and stops with the one who rang it':
    () =>
      sing({}, async run => {
        const r = await run(() => {
          u.hp = pal.hp = 300;
          const no = cast('the_great_peal'),
            at = [],
            look = () => at.push(near((pal.hp - 300) / one));
          go(1.9);
          look();
          for (let i = 0; i < 4; i++) {
            go(2);
            look();
          }
          const mine = near((u.hp - 300) / one);
          u.hcd = {};
          u.hgcd = 0;
          cast('the_great_peal');
          const was = pal.hp;
          u.dead = true;
          go(7);
          return { no, at, mine, after: pal.hp - was };
        });
        eq(r, { no: '', at: [0, 0.33, 0.66, 0.99, 0.99], mine: 0.99, after: 0 });
      }),

  'Candle Circle: 15% less from every blow inside it, for 4 seconds, two circles no more than one':
    () =>
      sing({}, async run => {
        const r = await run(() => {
          const blow = o => {
            const was = o.hp;
            raidHurtUnit(o, 100, foes[0]);
            return was - o.hp;
          };
          const bare = [blow(pal), blow(u)];
          cast('candle_circle', { x: pal.x + 70, y: pal.y });
          const inside = [blow(pal), blow(u)];
          R.candles.push({ ...R.candles[0] });
          const two = blow(pal);
          go(4.1);
          return { bare, inside, two, over: blow(pal), left: R.candles.length };
        });
        eq(r.inside[0] / r.bare[0], 0.85, 'inside');
        eq(r.inside[1], r.bare[1], 'outside');
        eq([r.two, r.over, r.left], [r.inside[0], r.bare[0], 0]);
      }),

  'Procession: everybody a quarter faster for 4 seconds, and a chill slows them half as much': () =>
    sing({}, async run => {
      const r = await run(() => {
        const walk = () => {
          const x = pal.x;
          raidMoveTo(pal, pal.x - 200, pal.y, 50, 0.1);
          const d = x - pal.x;
          pal.x = x;
          return near(d / 5);
        };
        const ails = [{ id: 'chill', left: 99, next: 99, amt: 0 }],
          out = { plain: walk() };
        pal.ails = ails;
        const cold = (out.cold = walk());
        cast('procession');
        out.half = near(walk() - 1.25 * (1 - (1 - cold) / 2));
        pal.ails = [];
        out.fast = walk();
        go(4.1);
        out.over = walk();
        return out;
      });
      ok(r.cold < 1, 'a chill slows');
      eq([r.plain, r.half, r.fast, r.over], [1, 0, 1.25, 1]);
    }),

  'Clear Voice takes an ailment off and heals for it; with nobody ailing nothing is spent': () =>
    sing({ slots: ALL }, async run => {
      const r = await run(() => {
        pal.hp = 500;
        const no = cast('clear_voice'),
          unspent = u.hcd.sun_cantor_clear_voice || 0;
        pal.ails = [{ id: 'chill', left: 9, next: 99, amt: 0 }];
        const yes = cast('clear_voice');
        return { no, unspent, yes, ails: pal.ails.length, gave: near((pal.hp - 500) / one) };
      });
      ok(r.no && !/monster/i.test(r.no), 'says so: ' + r.no);
      eq([r.unspent, r.yes, r.ails, r.gave], [0, '', 0, 0.53]);
    }),

  'High Noon sweeps what stands before them, and not behind; Choir Bell goes through a line of four':
    () =>
      sing(
        {
          slots: ALL,
          at: [
            [60, 0],
            [90, 10],
            [110, -8],
            [150, 0],
            [170, 4],
            [-60, 0],
          ],
        },
        async run => {
          const r = await run(() => {
            foes.forEach(g => (g.def = 0));
            const sun = lost(() => cast('high_noon')),
              bell = lost(() => raidStrike(u, foes[0]));
            return { sun, bell, turned: near(u.face) };
          });
          eq(r.sun, [1.2, 1.2, 1.2, 0, 0, 0]);
          eq(r.bell.filter(x => x > 0).length, 4, 'four: ' + r.bell);
          eq(r.bell[5], 0);
        },
      ),

  'by themselves: no heal for the unhurt, the one under a great blow sheltered even at full health, a cast broken':
    () =>
      sing({ at: [[200, 0]] }, async run => {
        const r = await run(() => {
          const turn = () => {
              u.scd = u.hgcd = 0;
              u.hcd = {};
              u.tag = '';
              raidSkill(u, foes);
              return u.tag;
            },
            out = { idle: turn() };
          foes[0].windup = { x: pal.x, y: pal.y, radius: 20, from: R.t, end: R.t + 0.8 };
          out.struck = [turn(), pal.bar > 0];
          foes[0].windup = null;
          pal.bar = 0;
          pal.hp = 600;
          out.hurt = [turn(), pal.hp > 600];
          u.hp = pal.hp = 1000;
          foes[0].cast = { from: R.t - 2, end: R.t + 9 };
          out.cast = [turn(), !foes[0].cast];
          return out;
        });
        eq(r, {
          idle: '',
          struck: ['Mercy Verse', true],
          hurt: ['Mercy Verse', true],
          cast: ['Silence Break', true],
        });
      }),

  'on the path their own spells and the bubble give way; Choir of Dawn stays until the ultimate':
    () =>
      sing({ lv: 29 }, async run => {
        const r = await run(() => {
          const names = () => raidAbilities(u).map(a => a.n),
            at29 = names();
          pal.hp = u.hp = 300;
          const no = raidCast(u, 'h:chorus'),
            gave = near((pal.hp - 300) / one);
          u.c.lv = 30;
          return { at29, no, gave, at30: names() };
        });
        const four = ['Mercy Verse', 'Silence Break', 'Procession', 'Candle Circle'];
        eq(r, {
          ...{ at29: [...four, 'Choir of Dawn'], no: '', gave: 1 },
          at30: [...four, 'The Great Peal'],
        });
      }),

  'a trip put away and taken up again keeps its candles and its bells': () =>
    sing({}, async run => {
      const r = await run(() => {
        u.hp = pal.hp = 300;
        cast('candle_circle');
        u.hgcd = 0;
        cast('the_great_peal');
        const back = unpackTrip(JSON.parse(JSON.stringify(packTrip(R))));
        return [back.candles[0].takes, back.peals[0].left, back.peals[0].u === back.units[0]];
      });
      eq(r, [0.85, 3, true]);
    }),
};
