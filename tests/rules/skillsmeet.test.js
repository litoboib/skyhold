// The classes' own skills (js/classskills.js), the enhancers' and sabotagers' (js/supportskills.js)
// and the goblins' tricks (js/goblintricks.js, js/raidcasts.js) on one and the same monster: each
// counts once, none ends another early, and what one holds stays held.
/* global A, T, foe, run, aids, uses, blow */ // (made in the game by fightstage.js and `more`)
const { ok, eq } = require('./lib'),
  { fight } = require('./fightstage');

// aids(role, k): the second champion uses skill k as an enhancer or a sabotager. uses(k, on): the
// third uses class skill k on these monsters (all, unless said). blow(g, pow): what one blow of
// theirs, pow times their attack, takes from monster g. Nobody walks or strikes by themselves.
const more = `() => {
  R.units.forEach((u, i) => {
    Object.assign(u, { x: 350 + i * 100, y: 1500, cd: 1e6, hp: 1e6, max: 1e6 });
    u.order = { k: 'hold', x: u.x, y: u.y, placed: true };
  });
  globalThis.aids = (role, k) => {
    Object.assign(H.c, { role, sskills: [k] });
    Object.assign(H, { scd: 0, mp: 1e3, mmax: 1e3, hcd: {} });
    const used = raidSupportCast(H, raidAggro(), k);
    H.scd = 1e6;
    return used;
  };
  globalThis.uses = (k, on = R.gobs) => classSkill(A, DPS_SKILLS[k], on, true);
  globalThis.blow = (g, pow) => {
    const hp = g.hp;
    g.lastHit = null;
    skillBlow(A, g, pow);
    return hp - g.hp;
  };
}`;
const meet = (seed, fn) =>
  fight('meet ' + seed, 3, async game => {
    await game.evaluate(more);
    await fn(game);
  });

module.exports = {
  'held in a sabotager’s Snare a goblin begins no trick; one it was at already goes on': meet(
    'tricks',
    async game => {
      const r = await game.evaluate(() => {
        // What each is doing: aiming, laying a snare, chanting, or its fuse is lit.
        const at = g => ['aim', 'lay', 'cast', 'fuse'].filter(k => g[k]).join(),
          out = {};
        for (const k in MONSTER) {
          // (A knight's shield is no trick to begin; the troll and the warchief are bosses, whom a Snare only roots.)
          if (!MONSTER[k].trick || ['shield', 'troll', 'chief'].includes(MONSTER[k].trick))
            continue;
          for (const early of [false, true]) {
            Object.assign(R, { gobs: [], snares: [], laid: [] });
            // Close enough for each trick, with another goblin beside it to chant for.
            const soon = { aimAt: 0, layAt: 0, lurk: 0, chantAt: 0 },
              g = foe(T.x, T.y - 100, { k, rng: MONSTER[k].rng || 0, ...soon });
            foe(T.x + 60, T.y - 110);
            if (early) run(0.1);
            const was = at(g);
            R.laid.push({ k: 'Snare', x: g.x, y: g.y, r: 45, left: 1, from: R.t, end: R.t + 8 });
            run(0.1);
            const held = g.snared > 0,
              then = at(g);
            // Until just before it is loose, then half a second more.
            let any = then;
            while (g.snared > 0.06) {
              run(0.05);
              any ||= at(g);
            }
            if (!early) {
              run(0.5);
              out[k] = { held, any, loose: at(g) };
            } else Object.assign(out[k], { was, goesOn: held && then === was });
          }
        }
        return out;
      });
      eq(Object.keys(r).length, 4, 'four kinds with a trick of this sort');
      for (const [k, o] of Object.entries(r)) {
        eq([o.held, o.any], [true, ''], `${k}: held, and what it began meanwhile`);
        ok(o.loose, `${k}: once loose it is up to its trick again`);
        ok(o.was && o.goesOn, `${k}: at its trick (${o.was}) when the Snare took it, it goes on`);
      }
    },
  ),

  'a blow on one monster counts each skill once: the party’s, the monster’s, armor, a shield': meet(
    'blow',
    async game => {
      const r = await game.evaluate(() => {
        const g = foe(A.x, A.y - 100, { def: 7, tgt: A, threat: new Map([[A, 1e9]]) }),
          full = A.atk * 2 * RAID.heroDmg,
          near = (is, should) => Math.abs(is - should) < 0.01 || `${is}, not ${should}`,
          out = { plain: near(blow(g, 2), full - 7) };
        run(0.05);
        aids('sabotager', 'Wither');
        out.wither = near(blow(g, 2), (full - 7) * SUPPORT.Wither);
        aids('enhancer', 'Fury');
        out.fury = near(blow(g, 2), (full * SUPPORT.Fury - 7) * SUPPORT.Wither);
        aids('enhancer', 'Pierce');
        const all = full * SUPPORT.Fury * SUPPORT.Pierce * SUPPORT.Wither;
        out.pierce = near(blow(g, 2), all);
        // A knight that has its shield up to them, then with its back to them.
        g.guard = Math.PI / 2;
        out.shield = near(blow(g, 2), all * (1 - TRICK.shield.stops));
        g.guard = -Math.PI / 2;
        out.back = near(blow(g, 2), all);
        // (The same skill once more only starts its time over.)
        aids('enhancer', 'Fury');
        out.again = near(blow(g, 2), all);
        run(SUPPORT_USE.Fury.time + 0.1);
        out.over = near(blow(g, 2), full - 7);
        return out;
      });
      for (const [k, is] of Object.entries(r)) eq(is, true, k);
    },
  ),

  'Finish counts a monster’s health as it is, whatever it was weakened with': meet(
    'finish',
    async game => {
      const r = await game.evaluate(() => {
        const F = DPS_SKILLS.finish,
          full = A.atk * RAID.heroDmg,
          took = share => {
            R.gobs = [];
            const g = foe(A.x, A.y - 20, { hp: share * 1e6 });
            run(0.05);
            const hp = g.hp;
            g.lastHit = null;
            uses('finish', [g]);
            return (hp - g.hp) / full;
          },
          near = (a, b) => Math.abs(a - b) < 0.001,
          out = [near(took(0.31), F.pow), near(took(0.29), F.big)];
        foe(A.x, A.y - 20);
        aids('sabotager', 'Wither');
        // (Not sooner under a Wither: that only makes each blow harder.)
        out.push(
          near(took(0.31), F.pow * SUPPORT.Wither),
          near(took(0.29), F.big * SUPPORT.Wither),
        );
        return out;
      });
      eq(r, [true, true, true, true], 'above and below 30%, without and with a Wither');
    },
  ),

  'Hex, a Wither Touch and a shaman’s chant change one blow each for its own time': meet(
    'weak',
    async game => {
      const r = await game.evaluate(() => {
        const g = foe(A.x, A.y - 100, { atk: 100 }),
          near = is => Math.abs(monsterBlow(g) - 100 * is) < 0.01 || monsterBlow(g),
          less = 1 - DPS_SKILLS.withertouch.less,
          chant = 1 + RAID.chant.more,
          out = [near(1)];
        run(0.05);
        uses('withertouch', [g]);
        out.push(near(less));
        run(DPS_SKILLS.withertouch.dur - 1);
        aids('sabotager', 'Hex');
        out.push(near(less * SUPPORT.Hex));
        g.fury = 3;
        out.push(near(less * SUPPORT.Hex * chant));
        run(1.1); // (the touch is over, the other two are not)
        out.push(near(SUPPORT.Hex * chant));
        run(2);
        out.push(near(SUPPORT.Hex));
        run(SUPPORT_USE.Hex.time);
        out.push(near(1));
        return out;
      });
      eq(r, Array(7).fill(true), 'plain, touch, hex, chant, no touch, no chant, plain');
    },
  ),

  'Slow, grave hands, a pin and a Snare on one monster: each has its share, the longest holds':
    meet('walk', async game => {
      const r = await game.evaluate(() => {
        // How fast it walks at the tank from far off, of its full speed.
        const g = foe(T.x, 900, { spd: 60 }),
          pace = (secs = 0.5) => {
            const y = g.y;
            run(secs);
            return +((g.y - y) / secs / 60).toFixed(2);
          },
          out = { free: pace() };
        aids('sabotager', 'Slow');
        out.slow = pace();
        A.y = A.order.y = 1000; // (the hands reach no further)
        run(0.1); // (they see it)
        const laid = uses('gravehands', [g]);
        run(0.1);
        out.hands = laid && pace();
        g.pin = 1;
        out.pinned = pace(0.9);
        // Snared while pinned, and pinned again shorter than the Snare holds.
        g.snared = SUPPORT.Snare;
        g.pin = 1;
        out.both = pace(SUPPORT.Snare - 0.1);
        run(0.15);
        out.loose = pace(0.3) > 0;
        return out;
      });
      const { free, slow } = r;
      ok(Math.abs(free - 1) < 0.02, 'at its own speed: ' + free);
      ok(Math.abs(slow - 0.55) < 0.02, 'under a Slow: ' + slow);
      ok(Math.abs(r.hands - 0.275) < 0.02, 'among grave hands too: ' + r.hands);
      eq([r.pinned, r.both, r.loose], [0, 0, true], 'pinned; snared and pinned; then loose');
    }),

  'a push takes a held goblin out of the Snare’s ring, but not loose, and the Snare takes it once':
    meet('push', async game => {
      const r = await game.evaluate(() => {
        const g = foe(A.x, A.y - 60, { spd: 60, tgt: A, threat: new Map([[A, 1e9]]) });
        run(0.05);
        const laid = aids('sabotager', 'Snare') && { ...R.laid[0] };
        // (Two of its three places are left: the trap still lies there.)
        run(0.1);
        const held = g.snared;
        uses('repel', [g]);
        run(0.4);
        const off = Math.round(rdist(g, laid)),
          still = g.snared > 0,
          y = g.y;
        run(g.snared - 0.1);
        const stood = g.y === y;
        // Loose, it walks back through the ring and is not caught again.
        run(1.5);
        return {
          held,
          off,
          still,
          stood,
          lies: R.laid.length,
          past: g.y > laid.y,
          again: g.snared > 0,
        };
      });
      ok(r.held > 2.3, 'held: ' + r.held);
      ok(r.off > 45, `pushed ${r.off} away, out of the ring of 45`);
      eq(
        [r.still, r.stood, r.lies, r.past, r.again],
        [true, true, 1, true, false],
        'still held there, for the whole time; the trap lies on; it walks through, not held again',
      );
    }),
};
