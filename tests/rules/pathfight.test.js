// What a Guardian's path does in a fight (js/pathfight.js, js/pathskills.js). The numbers wanted are
// written out here, not read from the tables, so that a slip in a table shows.
const { withGame, ok, eq } = require('./lib');
/* global u, ally, g, go, hurt, dealt, blow, cast -- put into the game by stand() */

// A battle on level 1 standing still: a Guardian on this path at this level, a friend, and monsters
// where the case wants them that neither strike nor fall. Leaves the helpers of the cases on window.
const stand = o => {
  const who = (name, role) => {
      const c = { name, role, star: 2, tier: 1, v: 1, lv: o.lv || 40, tskills: [] };
      addCls(c);
      ensureInv(c);
      return c;
    },
    c = who('Aria', 'tank');
  c.eq.off = o.bare ? undefined : { k: 'shield', b: 'buckler', p: 2, n: 'B' };
  if (o.path) {
    c.path = { id: o.path, slots: pathStart(o.path), mastery: o.mastery };
    for (const [n, id] of Object.entries(o.put || {})) c.path.slots[n - 1] = id;
  }
  S.champs = [c, who('Bram', 'healer')];
  S.bench = [];
  S.started = true;
  RUN.busy = false;
  window.skyAuto = false;
  startDungeon(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  const [u, ally] = R.units,
    all = R.gobs.filter(g => !g.boss);
  R.gobs = all.slice(0, (o.at || [[20, 0]]).length);
  R.gobs.forEach((g, i) => {
    const [x, y] = (o.at || [[20, 0]])[i];
    Object.assign(g, { x: u.x + x, y: u.y + y, hp: 1e6, max: 1e6, def: 0, atk: 0, aggro: true });
    Object.assign(g, { k: 'goblin', captain: false, rng: 0, tgt: u, cd: 1e9, spd: 0 });
  });
  for (const w of [u, ally]) Object.assign(w, { scd: 0, cd: 1e9, manual: true, def: 0, mp: 150 });
  Object.assign(ally, { x: u.x - 30, y: u.y });
  R.sel = null;
  u.face = 0;
  window.u = u;
  window.ally = ally;
  window.g = R.gobs[0];
  window.go = s => {
    for (let i = 0; i < Math.round(s / 0.05); i++) raidStep(0.05);
  };
  // What a blow of 1000 takes off somebody now.
  window.hurt = (w, d = 1000, from = g) => {
    w.hp = w.max = 1e5;
    raidHurtUnit(w, d, from);
    return Math.round(1e5 - w.hp);
  };
  window.dealt = (m, f) => {
    const was = m.hp;
    f();
    return +((was - m.hp) / (u.atk * RAID.heroDmg)).toFixed(3);
  };
  // A plain blow with no luck in it.
  window.blow = m =>
    dealt(m, () => {
      const c = RAID.crit.chance;
      RAID.crit.chance = -1;
      raidStrike(u, m);
      RAID.crit.chance = c;
    });
  window.cast = (id, dir) => raidCast(u, 'p:' + o.path + '_' + id, dir);
};
const still = { seed: 'paths' };
const fight = (o, run) =>
  withGame(still, async game => {
    await game.evaluate(stand, o);
    await run(f => game.evaluate(f));
  });

module.exports = {
  'Stand Fast: after three blows from the front the next is halved; not from behind, not at once':
    () =>
      fight({ path: 'vanguard', mastery: 'vanguard_reprisal' }, async run => {
        const r = await run(() => {
          const at = (x, y) => ({ ...g, x: u.x + x, y: u.y + y }),
            hit = from => (go(0.6), (u.face = 0), hurt(u, 1000, from)),
            front = at(20, 0),
            back = at(-20, 0);
          const plain = blow(g),
            a = [hit(front), hit(front), hit(front), hit(front), hit(front)],
            more = [blow(g), blow(g)];
          go(5);
          const b = [hit(back), hit(back), hit(back), hit(front)];
          go(5);
          u.face = 0;
          const c = [hurt(u), hurt(u), hurt(u), hurt(u)];
          c.push(hit(front));
          go(5);
          const slow = [hit(front), hit(front)];
          go(4.5);
          slow.push(hit(front), hit(front));
          return { plain, a, more, b, c, slow };
        });
        eq(r.plain, 0.9);
        eq(r.a, [900, 900, 900, 450, 900], 'the fourth, then from the beginning');
        eq(r.more, [2.1, 0.9], 'Reprisal: the next blow does 120% more of their attack, once');
        eq(r.b, [900, 900, 900, 900], 'from behind');
        eq(r.c, [900, 900, 900, 900, 900], 'four at one moment count as one');
        eq(r.slow, [900, 900, 900, 900], 'a quiet while starts it over');
      }),

  'Borrowed Time: a share lands 5 seconds later, never more than the blow; blows clear the oldest':
    () =>
      fight({ path: 'revenant' }, async run => {
        const r = await run(() => {
          const now = hurt(u),
            owed = debtOf(u),
            soon = (go(4.8), Math.round(1e5 - u.hp)),
            all = (go(0.4), Math.round(1e5 - u.hp));
          u.debt = [];
          hurt(u);
          hurt(u);
          u.max = 1e4; // (1.5% of it: 150)
          blow(g);
          const left = u.debt.map(x => +x.amt.toFixed(3));
          // A wound that goes on hurting is not put off, and what lands late is not put off again.
          u.debt = [];
          raidHurtUnit(u, 100, g, 'ail');
          raidHurtUnit(u, 100, g, 'debt');
          return { now, owed, soon, all, left, none: debtOf(u) };
        });
        // (1.025 times 1000; 30% of it later.)
        eq([r.now, r.soon, r.all], [718, 718, 1025]);
        ok(Math.abs(r.owed - 307.5) < 1e-6, 'owed: ' + r.owed);
        eq(r.left, [157.5, 307.5]);
        eq(r.none, 0);
      }),

  'wounds still to land can kill, and keep the Revenant from resting until they have': () =>
    fight({ path: 'revenant' }, async run => {
      const r = await run(() => {
        hurt(u);
        R.gobs = [];
        go(4.5);
        const calm = u.calm > 4;
        go(1);
        const again = u.calm < 1;
        u.debt = [{ amt: 50, left: 0.1, from: { k: 'goblin' } }];
        u.hp = 40;
        go(0.2);
        return [calm, again, u.dead, u.foe];
      });
      eq(r, [true, true, true, 'goblin']);
    }),

  'Refuse Death: for 4 seconds the first killing blow, of any kind, leaves them at 1 health; the next kills':
    async () => {
      const kinds = { blow: '', ail: 'ail', debt: 'debt' };
      for (const kind of Object.values(kinds))
        await fight({ path: 'revenant' }, async run =>
          eq(
            await run(`() => {
              u.hp = u.max * 0.4;
              u.debt = [{ amt: 5, left: 3 }];
              const said = cast('refuse_death'), owed = debtOf(u);
              go(3.8);
              raidHurtUnit(u, 1e6, g, '${kind}');
              const once = [u.dead, u.hp];
              u.debt = [];
              raidHurtUnit(u, 1e6, g, '${kind}');
              return [said, owed, once, u.dead, S.champs.length];
            }`),
            ['', 0, [false, 1], true, 2],
            kind,
          ),
        );
      // After its 4 seconds it saves nobody; nobody else has it; and it never gives health back.
      await fight({ path: 'revenant' }, async run =>
        eq(
          await run(() => {
            u.hp = u.max * 0.4;
            cast('refuse_death');
            u.hp = 0.5;
            raidHurtUnit(u, 1e6, g);
            const low = u.hp;
            raidHurtUnit(ally, 1e6, g);
            Object.assign(u, { hp: u.max * 0.4, mp: 150, debt: [] });
            u.hcd.revenant_refuse_death = 0;
            const again = cast('refuse_death');
            go(4.1);
            const over = u.refuse;
            raidHurtUnit(u, 1e6, g);
            return [low, ally.dead, again, over, u.dead];
          }),
          [0.5, true, '', null, true],
        ),
      );
    },

  'Long Fuse gives 7 seconds; Red Reckoning a harder blow after three that cleared a wound':
    async () => {
      await fight({ path: 'revenant', mastery: 'revenant_long_fuse' }, async run =>
        eq(await run(() => (hurt(u), u.debt[0].left)), 7),
      );
      await fight({ path: 'revenant', mastery: 'revenant_red_reckoning' }, async run =>
        eq(
          await run(() => {
            const none = [blow(g), blow(g), blow(g), blow(g)];
            u.debt = [{ amt: 1e6, left: 99 }];
            return [none, [blow(g), blow(g), blow(g), blow(g), blow(g)]];
          }),
          [
            [1.21, 1.21, 1.21, 1.21],
            [1.21, 1.21, 1.21, 2.11, 1.21],
          ],
        ),
      );
    },

  'bells: one for each blow, three at most; the Shroud spends them on a barrier, and Shelter shares it':
    () =>
      fight({ path: 'gravewarden', mastery: 'gravewarden_shelter' }, async run => {
        const r = await run(() => {
          const bells = [blow(g), blow(g), blow(g), blow(g)].map((_, i) => i && u.bells).slice(3);
          const said = cast('burial_shroud'),
            share = w => +(w.bar / w.max).toFixed(4),
            a = [said, u.bells, share(u), share(ally)];
          // A barrier takes blows first, and only the stronger of two stays.
          const was = u.bar;
          u.hp = u.max;
          raidHurtUnit(u, was / 0.975 / 2, g);
          const held = u.hp === u.max && u.bar < was * 0.6;
          barrier(u, 0.01, 9);
          const kept = u.bar > u.max * 0.01;
          barrier(u, 0.9, 9);
          const most = share(u);
          go(9.1);
          return { bells, a, held, kept, most, gone: [u.bar, ally.bar] };
        });
        eq(r.bells, [3]);
        eq(r.a, ['', 0, 0.17, 0.06]);
        eq([r.held, r.kept, r.most, r.gone], [true, true, 0.25, [0, 0]]);
      }),

  'what covers allies: Iron Fortress and Bulwark, Commanding Roar, and nothing ever below a fifth':
    async () => {
      const cover = () => {
        const a = [];
        cast('iron_fortress');
        ally.x = u.x - 100;
        a.push(hurt(u), hurt(ally));
        ally.x = u.x - 200;
        a.push(hurt(ally));
        go(5.1);
        a.push(hurt(ally));
        return a;
      };
      await fight({ path: 'vanguard' }, async run => {
        eq(await run(cover), [324, 800, 1000, 1000]);
        const r = await run(() => {
          const b = [cast('commanding_roar'), hurt(ally), hurt(u)];
          go(4.1);
          b.push(hurt(ally));
          // Everything at once, and Stand Fast on top.
          u.hcd = {};
          u.mp = 150;
          cast('iron_fortress');
          cast('unbreakable');
          u.face = 0;
          u.brace = { n: 3, at: R.t, primed: 5 };
          return [b, hurt(u), hurt(u)];
        });
        eq(r, [['', 850, 900, 1000], 200, 243]);
      });
      await fight({ path: 'vanguard', mastery: 'vanguard_bulwark' }, async run =>
        eq(await run(cover), [324, 750, 750, 1000]),
      );
    },

  'Death Grip drags three close, and takes on a share of allies’ blows only up to a tenth of its health':
    () =>
      fight(
        {
          path: 'revenant',
          at: [
            [60, 0],
            [70, 60],
            [70, -60],
            [110, 40],
          ],
        },
        async run => {
          const r = await run(() => {
            u.max = u.hp = 1000; // (it takes on up to 100)
            const far = () => R.gobs.map(m => rdist(m, u)),
              was = far(),
              said = cast('death_grip');
            go(0.4);
            const now = far(),
              moved = now.map((d, i) => was[i] - d > 20);
            const b = [hurt(ally, 200), hurt(ally, 200), hurt(ally, 200)];
            const owed = debtOf(u);
            go(4);
            return {
              said,
              moved,
              b,
              owed,
              after: hurt(ally, 200),
              tgt: R.gobs.every(m => m.tgt === u),
            };
          });
          eq(r, {
            ...{ said: '', moved: [true, true, true, false], b: [150, 150, 200], owed: 100 },
            ...{ after: 200, tgt: true },
          });
        },
      ),

  'every skill of every path does its blow, costs its mana and waits its time': async () => {
    const want = {
      vanguard: {
        ...{ crushing_bash: [1.4, 20, 8], whirlwind_slash: [0.96, 0, 1.5] },
        ...{ shield_rush: [1.1, 20, 10], hold_the_line: [0.78, 0, 2], unbreakable: [0, 30, 40] },
      },
      revenant: {
        ...{ blood_strike: [1.6, 20, 8], soul_cleave: [1.11, 0, 1.5], grave_step: [1.3, 20, 10] },
        ...{ reaping_wheel: [1.2, 0, 2], refuse_death: [0, 30, 40], bone_armor: [0, 0, 20] },
      },
      gravewarden: {
        ...{ coffin_slam: [1.3, 20, 8], soul_harvest: [0.87, 0, 1.5], grave_circle: [1.02, 0, 2] },
        ...{ pallbearers_hook: [1, 20, 10], open_the_coffin: [2, 30, 40] },
      },
    };
    for (const path in want)
      for (const [id, row] of Object.entries(want[path])) {
        const last = row[2] === 40,
          at = /shield_rush|grave_step|hook/.test(id) ? [[90, 0]] : [[30, 0]],
          // (Those that are not in the first bar.)
          put = {};
        if (!last) put[id === 'bone_armor' ? 5 : 3] = path + '_' + id;
        await withGame(still, async game => {
          // (A skill that is in the first bar already changes places instead.)
          if (/whirlwind|soul_cleave|soul_harvest/.test(id)) delete put[3];
          await game.evaluate(stand, { path, at, put });
          const r = await game.evaluate(id => {
            const mp = u.mp;
            let said;
            const d = dealt(g, () => {
                said = cast(id);
                go(0.5);
              }),
              again = cast(id);
            const wait = +(pathWait(u, u.c.path.id + '_' + id) + 0.5).toFixed(3);
            return [said, d, mp - u.mp, wait, again !== ''];
          }, id);
          eq(r, ['', ...row, true], path + ' ' + id);
        });
      }
  },

  'what the skills do besides: casts broken, dazes, slows, holds, pulls; bosses keep their feet':
    async () => {
      const after = o => withGameAt(o);
      const withGameAt = async ({ path, id, at = [[30, 0]], put, boss, cast: sings = true }) => {
        let out;
        await fight({ path, at, put: put && { [put]: path + '_' + id } }, async run => {
          out = await run(
            `() => {
            Object.assign(g, { boss: ${!!boss}, spd: 60 });
            ${sings ? 'g.cast = { from: R.t, end: R.t + 99 };' : ''}
            const was = rdist(g, u);
            const said = cast('${id}');
            go(0.45);
            const d = (g.daze || 0) > 0, pinned = (g.pin || 0) > 0;
            return { said, broken: !g.cast, daze: d, pinned, pace: pace(g), nearer: was - rdist(g, u) > 20 };
          }`,
          );
        });
        return out;
      };
      const base = { said: '', broken: false, daze: false, pinned: false, pace: 1, nearer: false };
      eq(await after({ path: 'vanguard', id: 'crushing_bash' }), {
        ...base,
        broken: true,
        daze: true,
      });
      eq(await after({ path: 'vanguard', id: 'shield_rush', put: 3, at: [[90, 0]] }), {
        ...base,
        broken: true,
        daze: true,
        nearer: true,
      });
      eq(await after({ path: 'gravewarden', id: 'coffin_slam' }), {
        ...base,
        broken: true,
        daze: true,
      });
      eq(await after({ path: 'gravewarden', id: 'coffin_slam', boss: true }), {
        ...base,
        broken: true,
      });
      eq(await after({ path: 'revenant', id: 'blood_strike' }), { ...base, broken: true });
      eq(await after({ path: 'gravewarden', id: 'pallbearers_hook', put: 3, at: [[110, 0]] }), {
        ...base,
        broken: true,
        nearer: true,
      });
      const line = { path: 'vanguard', id: 'hold_the_line', put: 3 };
      eq(await after(line), { ...base, pace: 0.55 });
      eq(await after({ ...line, boss: true }), base);
      const ring = { path: 'gravewarden', id: 'grave_circle', put: 3 };
      eq(await after(ring), { ...base, pinned: true, pace: 0 });
      eq(await after({ ...ring, boss: true }), base);
      eq(await after({ path: 'gravewarden', id: 'funeral_bell' }), { ...base, pace: 0.7 });
    },

  'an area skill does what it does besides only once in its longer wait, its blow every time': () =>
    fight({ path: 'gravewarden' }, async run => {
      const r = await run(() => {
        const out = [];
        for (let i = 0; i < 5; i++) {
          u.bells = 0;
          out.push([dealt(g, () => cast('soul_harvest')), u.bells]);
          Object.assign(g, { x: u.x + 30, y: u.y, shove: null });
          go(1.55);
        }
        return out;
      });
      eq(r, [
        [0.87, 1],
        [0.87, 0],
        [0.87, 0],
        [0.87, 0],
        [0.87, 1],
      ]);
    }),

  'Open the Coffin grows by its bells, spends them, and Last Toll strikes the same place again':
    () =>
      fight({ path: 'gravewarden', mastery: 'gravewarden_last_toll' }, async run => {
        const r = await run(() => {
          u.bells = 3;
          const first = dealt(g, () => cast('open_the_coffin')),
            bells = u.bells,
            then = dealt(g, () => go(1.1)),
            more = dealt(g, () => go(1.5));
          return [first, bells, then, more, !!u.wind];
        });
        eq(r, [3.8, 0, 1.2, 0, true]);
      }),

  'the ultimates breathe back no more than Second Wind does, and take its place': async () => {
    for (const [path, id] of [
      ['vanguard', 'unbreakable'],
      ['revenant', 'refuse_death'],
      ['gravewarden', 'open_the_coffin'],
    ])
      await fight({ path }, async run => {
        const r = await run(
          `() => {
            u.c.tskills = ['wind'];
            const ids = raidAbilities(u).map(a => a.id.split(':')[0]);
            u.hp = u.max / 2;
            u.debt = [{ amt: 5, left: 3 }];
            const said = cast('${id}'), owed = u.debt.length;
            go(10);
            return [ids, said, +(u.hp / u.max + (owed ? 5 / u.max : 0)).toFixed(3), owed];
          }`,
        );
        eq(r, [['p', 'p', 'p', 'p', 'p'], '', 0.66, path === 'revenant' ? 0 : 1], path);
      });
  },

  'no path’s skill, passive or mastery ever gives health back to an ally, nor to its own guardian but by the ultimate':
    async () => {
      for (const path of ['vanguard', 'revenant', 'gravewarden'])
        for (const n of [0, 1])
          await withGame(still, async game => {
            const r = await game.evaluate(
              `() => {
                (${stand})({ path: '${path}' });
                u.c.path.mastery = Object.keys(PATHS['${path}'].masteries)[${n}];
                const bad = [];
                for (const id of pathSkills('${path}')) {
                  const K = PATH_SKILLS[id];
                  if (K.bank === 'ultimate') continue;
                  const n = K.bank === 'primary' ? 0 : K.bank === 'signature' ? 1 : 2;
                  if (n !== 1) u.c.path.slots = pathStart('${path}');
                  if (!u.c.path.slots.includes(id)) u.c.path.slots[n] = id;
                  Object.assign(u, { hcd: {}, scd: 0, mp: 150, bells: 3, hp: u.max / 2, order: null });
                  u.debt = [{ amt: 1, left: 99 }];
                  ally.hp = ally.max / 2;
                  const was = [u.hp, ally.hp];
                  if (n) raidCast(u, 'p:' + id);
                  else for (let i = 0; i < 4; i++) blow(g);
                  go(2);
                  if (u.hp > was[0] || ally.hp > was[1]) bad.push(id);
                }
                return [bad, R.regained || 0];
              }`,
            );
            eq(r, [[], 0], path);
          });
    },

  'without a shield three of the skills say so and cannot be used; the rest can': () =>
    fight({ path: 'vanguard', bare: true }, async run => {
      const r = await run(() => {
        const mp = u.mp;
        return [
          ...[cast('crushing_bash'), castPath(u, 'vanguard_crushing_bash', true), mp - u.mp],
          cast('whirlwind_slash'),
          Object.values(PATH_SKILLS)
            .filter(k => k.shield)
            .map(k => k.n),
        ];
      });
      eq(r, [
        ...['Crushing Bash needs a shield in the off hand', false, 0, ''],
        ['Crushing Bash', 'Shield Rush', 'Coffin Slam'],
      ]);
    }),

  'by themselves they guard when hurt, break a cast once it is under way, taunt what has slipped, and keep the area skills for the player':
    () =>
      fight({ path: 'gravewarden' }, async run => {
        const r = await run(() => {
          const turn = f => {
            Object.assign(u, { hcd: {}, scd: 0, mp: 150, hp: u.max });
            Object.assign(g, { cast: null, tgt: u, daze: 0 });
            R.casts = {};
            f();
            pathTurn(u, raidAggro());
            return Object.keys(R.casts).map(k => k.replace('path:gravewarden_', ''));
          };
          return [
            turn(() => {}),
            turn(() => (g.cast = { from: R.t, end: R.t + 9 })),
            turn(() => (g.cast = { from: R.t - 5, end: R.t + 9 })),
            turn(() => (g.tgt = ally)),
            turn(() => (u.hp = u.max * 0.5)),
            turn(() => (u.hp = u.max * 0.3)),
          ];
        });
        eq(r, [[], [], ['coffin_slam'], ['funeral_bell'], ['open_the_coffin'], ['burial_shroud']]);
      }),

  'a tap on a skill that breaks casts sends them up to a caster out of reach, and it breaks there':
    () =>
      fight({ path: 'vanguard', at: [[150, 0]] }, async run => {
        const r = await run(() => {
          g.cast = { from: R.t, end: R.t + 99 };
          const said = cast('crushing_bash'),
            sent = u.order?.bash;
          go(2);
          return [said, sent, g.cast, u.hcd.vanguard_crushing_bash > 0];
        });
        eq(r, ['', 'vanguard_crushing_bash', null, true]);
      }),

  'a battle kept and opened again goes on with wounds to land, bells, barrier and waits': () =>
    fight({ path: 'revenant' }, async run => {
      const r = await run(() => {
        hurt(u);
        Object.assign(u, { bells: 2, bar: 30, barT: 4, hcd: { revenant_blood_strike: 5 } });
        cast('death_grip');
        cast('bone_armor');
        u.refuse = { id: 'revenant_refuse_death', left: 2 };
        // (Through text, as the save goes: js/mistpack.js.)
        const kept = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
          w = kept.units[0],
          of = o =>
            JSON.stringify([o.debt, o.bells, o.bar, o.barT, o.hcd, o.pact, o.fort, o.refuse]);
        return [of(w) === of(u), w.debt.length, w.pact.share, w.fort.takes, w !== u];
      });
      eq(r, [true, 1, 0.25, 0.57, true]);
    }),
};
