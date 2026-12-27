// Changing gear on a trip into the Mist (js/tripgear.js), and what it does to its condition.
/* global piece */ // (setOut puts it in the game)
const { withGame, eq, ok } = require('./lib');
// A trip with nobody after the party, and a strong and a weak sword to try on the first champion.
const setOut = async game => {
  await game.found(3);
  await game.evaluate(() => {
    S.res.food = 200;
    fight(1, {});
    R.gobs.forEach(g => (g.aggro = false));
    // In the built file the trip goes on by itself between two looks: it stands still here, or
    // on a slow machine a monster is after the party before the first change of gear.
    R.speed = 0;
    const u = R.units[0],
      k = u.c.eq.main;
    globalThis.piece = p => ({ k: k.k, b: k.b, p, n: 'Test ' + p });
  });
};
module.exports = {
  'gear changed on a trip counts at once, never heals, and coming back to it changes nothing': () =>
    withGame({ seed: 'tripgear' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const u = R.units[0],
          all = () => [u.max, u.hp, u.atk, u.def, u.spd].map(x => Math.round(x * 1000) / 1000),
          start = all(),
          said = [];
        for (let i = 0; i < 20; i++)
          for (const s of Object.keys(u.c.eq)) {
            const it = u.c.eq[s];
            said.push(tripUnequip(R, u, s));
            u.low = Math.min(u.low ?? u.hp, u.hp);
            said.push(tripEquip(R, u, u.c.inv.indexOf(it)));
          }
        const back = all();
        u.c.inv[0] = piece(50);
        said.push(tripEquip(R, u, 0));
        return {
          start,
          back,
          said: said.filter(Boolean),
          low: u.low,
          stronger: u.atk > back[2],
          worn: u.c.eq.main.p,
          hp: u.hp <= back[1],
        };
      });
      eq(r.said, [], 'every change was allowed');
      eq([r.back[0], ...r.back.slice(2)], [r.start[0], ...r.start.slice(2)], 'the same as before');
      eq(r.back[1], r.low, 'health does not come back with the gear');
      eq([r.stronger, r.worn, r.hp], [true, 50, true], 'a better weapon');
    }),
  'a set finished out there makes its wearer stronger at once, and no longer when it comes off':
    () =>
      withGame({ seed: 'set' }, async game => {
        await game.found(3);
        const r = await game.evaluate(() => {
          const c = S.champs.find(x => x.role === 'tank') || S.champs[0];
          ensureInv(c);
          const put = b => ({ k: BASES[b].k, b, p: 20, n: b });
          for (const b of ['ragged_boots', 'ragged_belt']) c.eq[GEAR[BASES[b].k].slots[0]] = put(b);
          fight(1, {});
          R.gobs.forEach(g => (g.aggro = false));
          const u = R.units.find(x => x.c === c),
            bond = u.max / stats(c).hp;
          delete c.eq.pants;
          delete c.eq.head;
          const bare = stats(c);
          c.inv[0] = put('ragged_hood');
          const alone = eqBonus({ ...c, eq: { head: c.inv[0] } }).hp;
          const max = u.max;
          const said = tripEquip(R, u, 0);
          const gain = u.max - max;
          tripUnequip(R, u, 'head');
          return {
            said,
            gain,
            plain: Math.round(alone * bond),
            back: u.max === max,
            bare: bare.hp,
          };
        });
        eq([r.said, r.back], ['', true], 'on and off again');
        // (3% of all their health on top of what the hood gives by itself.)
        ok(r.gain - r.plain >= Math.floor(r.bare * 0.03), JSON.stringify(r));
      }),

  'gear put on out there counts exactly like the same gear worn from home': async () => {
    // Everyone in the party puts on runed gear, and the archer a crossbow: at home, or out there.
    const wear = async out => {
      let units;
      await withGame({ seed: 'like home' }, async game => {
        await game.found(3);
        units = await game.evaluate(out => {
          S.res.food = 200;
          const archer = S.champs[1];
          Object.assign(archer, { cls: 'Archer', role: 'damage' });
          archer.eq = { ...archer.eq, main: { k: 'bow', b: 'bow', p: 4, n: 'Test bow' } };
          const put = c => {
              const g = (b, p, r) => ({ k: STARTER_CLOTHES.find(x => x[1] === b)[0], b, p, r });
              return [
                ...(c === archer ? [{ k: 'hcrossbow', p: 30, r: 'lightning' }] : []),
                g('cloth_shirt', 40, 'water'),
                g('cloth_pants', 20, 'earth'),
                g('basic_shoes', 30, 'wind'),
                g('basic_belt', 30, 'fire'),
              ].map(it => ({ ...it, n: 'Test ' + it.k }));
            },
            all = (c, on) =>
              put(c).map(it => {
                ensureInv(c);
                const i = c.inv.indexOf(null);
                c.inv[i] = it;
                return on(i);
              });
          const said = [];
          if (!out) for (const c of S.champs) said.push(...all(c, i => equip(c, i)));
          fight(1, {});
          R.gobs.forEach(g => (g.aggro = false));
          const first = R.units.map(u => u.spd);
          if (out) for (const u of R.units) said.push(...all(u.c, i => tripEquip(R, u, i)));
          // At full health, what gave some of it comes off again: it is gone with the gear.
          const over = () => {
            const u = R.units[0],
              with_ = (u.hp = u.max);
            tripUnequip(R, u, 'chest');
            const got = [u.max < with_, u.hp === u.max];
            tripEquip(
              R,
              u,
              u.c.inv.indexOf(u.c.inv.find(it => it?.b === 'cloth_shirt' && it.p === 40)),
            );
            return got;
          };
          return {
            off: over(),
            said: said.filter(Boolean),
            first,
            now: R.units.map(u => ({
              max: u.max,
              atk: +u.atk.toFixed(3),
              def: u.def,
              spd: +u.spd.toFixed(3),
              rune: u.rune,
              rw: u.rw,
            })),
          };
        }, out);
      });
      return units;
    };
    const [home, out] = [await wear(false), await wear(true)];
    eq([home.said, out.said], [[], []], 'everything could be put on');
    eq([home.off, out.off], Array(2).fill([true, true]), 'health never stands above its most');
    ok(out.now[0].spd > out.first[0], 'the wind rune makes them faster');
    eq([out.now[1].rw.pierce, out.now[1].rune.els], [1, ['lightning']], 'the crossbow shoots');
    home.now.forEach((h, i) => {
      const o = out.now[i];
      // (Health is a whole number, rounded once at home and piece by piece out there.)
      ok(Math.abs(h.max - o.max) <= 5, `health ${o.max}, ${h.max} from home`);
      eq({ ...o, max: 0 }, { ...h, max: 0 }, 'champion ' + i);
    });
  },
  'nobody changes gear while monsters are after the party, and the fallen keep theirs': () =>
    withGame({ seed: 'tripgear' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const u = R.units[0],
          v = R.units[1];
        u.c.inv[0] = piece(9);
        R.mist.gear = [piece(8)];
        const was = JSON.stringify([u.c.eq, u.c.inv, R.mist.gear]);
        R.gobs[0].aggro = true;
        const said = [
          tripEquip(R, u, 0),
          tripUnequip(R, u, 'main'),
          takeFound(R, u, 0, true),
          leaveFound(R, u, 0),
        ];
        const same = JSON.stringify([u.c.eq, u.c.inv, R.mist.gear]) === was;
        R.gobs[0].aggro = false;
        v.dead = true;
        return { said, same, fallen: takeFound(R, v, 0), left: R.mist.gear.length };
      });
      eq(r.said, Array(4).fill('Not while monsters are after you.'), 'in a fight');
      ok(r.same, 'nothing moved');
      ok(r.fallen.includes('has fallen'), 'the fallen: ' + r.fallen);
      eq(r.left, 1, 'what was found is still there');
    }),
  'a party walking by itself stands still while its pack is open, and goes on after': () =>
    withGame({ seed: 'tripgear' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        R.gobs = [];
        byItself(R, true);
        const walk = () => {
            const { x, y } = R.lead;
            for (let i = 0; i < 100; i++) raidStep(0.05);
            return Math.round(Math.hypot(R.lead.x - x, R.lead.y - y));
          },
          free = walk();
        packWait(R, true);
        const open = walk();
        packWait(R, false);
        return [free > 60, open < 5, walk() > 60];
      });
      eq(r, [true, true, true], 'walks, waits, walks on');
    }),
  'found gear is worn at once or passed on, weighs the same, and is never copied': () =>
    withGame({ seed: 'tripgear' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const [u, v] = R.units,
          pieces = () =>
            R.units.flatMap(x => [...Object.values(x.c.eq), ...x.c.inv]).filter(Boolean).length +
            R.mist.gear.length;
        R.mist.gear = [piece(8), piece(7)];
        const n = pieces(),
          w = loadInfo(R).weight,
          said = [
            takeFound(R, u, 0, true),
            takeFound(R, u, 0),
            leaveFound(
              R,
              u,
              u.c.inv.findIndex(it => it?.p === 7),
            ),
          ],
          same = n === pieces() && w === loadInfo(R).weight;
        const potion = v.c.inv.indexOf(null);
        v.c.inv[potion] = { k: 'potion', q: 1 };
        leaveFound(R, v, potion);
        const kept = v.c.inv[potion]?.k;
        v.c.inv[potion] = null;
        v.c.inv = v.c.inv.map(() => piece(1));
        const m = pieces(),
          full = takeFound(R, v, 0);
        return [said.join(''), u.c.eq.main.p, kept, same, m, full, pieces()];
      });
      eq(r.slice(0, 4), ['', 8, 'potion', true], 'worn, potions stay, as heavy as before');
      ok(r[5], 'a full bag says so');
      eq(r[6], r[4], 'nothing copied or lost');
    }),
  'gear wears for the time it was worn: taking it off before coming home saves nothing': () =>
    withGame({ seed: 'tripgear' }, async game => {
      await setOut(game);
      const r = await game.evaluate(() => {
        const [u, v] = R.units,
          own = u.c.eq.main;
        R.t = 100;
        tripUnequip(R, u, 'main'); // worn for 100 seconds: 10 points
        const off = durability(own);
        for (let i = 0; i < 40; i++) {
          tripEquip(R, u, u.c.inv.indexOf(own));
          R.t += 10;
          tripUnequip(R, u, 'main');
        }
        const most = durability(own);
        u.c.inv[9] = piece(9);
        tripEquip(R, u, 9);
        const late = u.c.eq.main;
        R.t += 50;
        wearParty(R);
        return [
          off,
          most,
          durability(late),
          durability(v.c.eq.main),
          JSON.stringify([u.c, v.c]).match(/"(on|lost)":/g),
        ];
      });
      eq(r, [90, 80, 95, 80, null], 'condition: off, at most, put on late, never touched; notes');
    }),
};
