// The Red Doctor, a healer's path (js/reddoctor.js, js/pathtables3.js): what harm gives back to a friend and
// its limit, open veins, each skill, the masteries, and what they do by themselves.
const { eq, ok } = require('./lib'),
  { healing } = require('./magestand');
/* global u, foes, near, lost, cast, pal, one, gave -- put into the game by healing() and doctor() */
// (A monster with plenty of health, that nobody misses, and no lucky blows.)
const doctor = (o, run) =>
  healing({ path: 'red_doctor', ...o }, async f => {
    await f(() => {
      RAID.crit.chance = 0;
      for (const g of foes) Object.assign(g, { def: 0, hp: 1e6, max: 1e6 });
      window.gave = (o, run) => {
        const was = o.hp;
        run();
        return near((o.hp - was) / one);
      };
    });
    await run(f);
  });
const LATE = [
  ...['red_doctor_scarlet_fan', 'red_doctor_open_vein', 'red_doctor_cauterize'],
  ...['red_doctor_clean_cut', 'red_doctor_last_dose'],
];
const THREE = [
  [60, 0],
  [64, 10],
  [64, -10],
];

module.exports = {
  'a needle’s harm heals the most hurt friend, by part of it, more from level 20; nobody hurt, nobody healed':
    async () => {
      for (const [lv, want] of [
        [15, 0.23],
        [40, 0.27],
      ])
        await doctor({ lv }, async run => {
          const r = await run(() => {
            pal.hp = 500;
            u.hp = 800;
            const got = [gave(pal, () => raidStrike(u, foes[0])), u.hp];
            pal.hp = u.hp = 1000;
            R.healed = 0;
            raidStrike(u, foes[0]);
            return [...got, R.healed, u.drew];
          });
          eq(r, [want, 800, 0, null], 'level ' + lv);
        });
    },

  'only health a monster had counts: not what was beyond its last, and the whole of one cast has one limit':
    () =>
      doctor({ at: THREE }, async run => {
        const r = await run(() => {
          pal.hp = 500;
          foes[0].hp = u.atk * 0.1;
          const last = gave(pal, () => raidStrike(u, foes[0]));
          foes[1].hp = foes[2].hp = 1e6;
          const burst = gave(pal, () => cast('shardburst'));
          u.hcd = {};
          u.scd = 0;
          R.buff.Might = 9;
          const keep = u.atk;
          foes[1].hp = 1e6;
          const big = gave(pal, () => (raidHurtGob(foes[1], 9, u, 'bleed'), cast('heartseeker')));
          return { last, burst, big: big <= 0.45, same: keep === u.atk };
        });
        eq(r, { last: 0.02, burst: 0.45, big: true, same: true });
      }),

  'harm that comes later or from somebody else heals nobody': () =>
    doctor({}, async run => {
      const r = await run(() => {
        pal.hp = 500;
        return [
          gave(pal, () => raidHurtGob(foes[0], 100, u, '')),
          gave(pal, () => raidStrike(pal, foes[0])),
        ];
      });
      eq(r, [0, 0]);
    }),

  'Open Vein: each champion’s blow on that monster heals once a second, with a limit, for 6 seconds, one vein a doctor':
    () =>
      doctor({ at: THREE }, async run => {
        const r = await run(() => {
          u.hp = 1000;
          pal.hp = 500;
          cast('open_vein');
          const g = foes.find(x => x.vein),
            other = foes.find(x => x !== g),
            hit = on => gave(pal, () => raidStrike(pal, on));
          pal.atk = u.atk;
          const out = { first: hit(g), again: hit(g), other: hit(other) };
          R.t += 1;
          pal.atk = u.atk * 50;
          out.most = hit(g);
          u.hcd = {};
          u.scd = 0;
          u.order = { k: 'attack', g: other };
          cast('open_vein');
          out.moved = [!!g.vein, !!other.vein];
          redStep(6.1);
          out.over = !!other.vein;
          return out;
        });
        ok(r.first > 0 && r.first <= 0.1, 'the first blow: ' + r.first);
        eq([r.again, r.other, r.most, r.moved, r.over], [0, 0, 0.1, [false, true], false]);
      }),

  'Heartseeker heals twice as much below 40%; Last Dose needs no monster': () =>
    doctor({}, async run => {
      const r = await run(() => {
        pal.hp = 900;
        const well = gave(pal, () => cast('heartseeker'));
        u.hcd = {};
        u.scd = 0;
        pal.hp = 300;
        const ill = gave(pal, () => cast('heartseeker'));
        foes[0].dead = true;
        u.scd = 0;
        const no = cast('open_vein');
        return { well, ill, no: /monster/i.test(no), dose: gave(pal, () => cast('last_dose')) };
      });
      eq(r, { well: 0.38, ill: 0.45, no: true, dose: 0.9 });
    }),

  'Redline lets each blow on the vein give more; Spare Vial helps one near death': async () => {
    await doctor({ mastery: 'red_doctor_redline' }, async run => {
      const r = await run(() => {
        pal.hp = 500;
        cast('open_vein');
        pal.atk = u.atk * 50;
        return gave(pal, () => raidStrike(pal, foes[0]));
      });
      eq(r, 0.13);
    });
    await doctor({ mastery: 'red_doctor_spare_vial' }, async run => {
      const r = await run(() => {
        pal.hp = 240;
        const low = gave(pal, () => cast('last_dose'));
        u.hcd = {};
        u.hgcd = 0;
        pal.hp = 400;
        return [low, gave(pal, () => cast('last_dose'))];
      });
      eq(r, [1.2, 0.9]);
    });
  },

  'Cauterize breaks a cast, Clean Cut takes an ailment off whom it heals, Scarlet Fan heals once for three hits':
    () =>
      doctor({ slots: LATE, at: THREE }, async run => {
        const r = await run(() => {
          foes[0].cast = { from: R.t - 2, end: R.t + 9 };
          cast('cauterize');
          const broke = !foes[0].cast;
          u.scd = 0;
          pal.hp = 500;
          pal.ails = [{ id: 'chill', left: 9, next: 99, amt: 0 }];
          cast('clean_cut');
          const was = R.txt.length,
            fan = gave(pal, () => raidStrike(u, foes[0]));
          return {
            ...{ broke, ails: pal.ails.length, fan },
            heals: R.txt.slice(was).filter(x => x.s[0] === '+').length,
          };
        });
        eq(r, { broke: true, ails: 0, fan: 0.45, heals: 1 });
      }),

  'Glass Heart heals three times and beats five: near monsters are struck, a little for everybody; it stops with the healer':
    () =>
      doctor(
        {
          at: [
            [60, 0],
            [200, 0],
          ],
        },
        async run => {
          const r = await run(() => {
            foes[0].aggro = foes[1].aggro = true;
            u.hp = pal.hp = 300;
            cast('glass_heart');
            const step = n => {
                for (let i = 0; i < n; i++) {
                  R.t += 1.001;
                  mendStep(0.05);
                }
              },
              harm = lost(() => step(1)),
              beat = near((pal.hp - 300) / one);
            step(6);
            const all = near((pal.hp - 300) / one);
            u.hcd = {};
            u.hgcd = 0;
            cast('glass_heart');
            u.dead = true;
            const was = pal.hp;
            step(6);
            return { harm, beat, all, after: pal.hp - was };
          });
          eq(r, { harm: [0.4, 0], beat: 0.08, all: 1.39, after: 0 });
        },
      ),

  'by themselves: a vein first, the last dose kept for one near death, a cleansing cut only for one who ails':
    () =>
      doctor({ slots: LATE }, async run => {
        const r = await run(() => {
          const turn = () => {
              u.scd = u.hgcd = 0;
              u.tag = '';
              raidSkill(u, foes);
              return u.tag;
            },
            out = [turn(), turn()];
          pal.hp = 600;
          out.push(turn());
          pal.ails = [{ id: 'chill', left: 9, next: 99, amt: 0 }];
          out.push(turn());
          pal.hp = 300;
          out.push(turn());
          return out;
        });
        eq(r, ['Open Vein', '', '', 'Clean Cut', 'Last Dose']);
      }),

  'a trip put away and taken up again keeps its veins and the beating heart': () =>
    doctor({}, async run => {
      const r = await run(() => {
        pal.hp = 500;
        cast('open_vein');
        raidStrike(u, foes[0]);
        u.hgcd = 0;
        cast('glass_heart');
        const back = unpackTrip(JSON.parse(JSON.stringify(packTrip(R)))),
          V = back.gobs[0].vein;
        return [V.u === back.units[0], V.paid instanceof Map, back.hearts[0].u === back.units[0]];
      });
      eq(r, [true, true, true]);
    }),
};
