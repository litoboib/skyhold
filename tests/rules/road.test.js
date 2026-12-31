const { withGame, ok, eq } = require('./lib');
const trial = {
  seed: 'road',
  query: '?road=goblins',
  init: () => {
    if (!window.location) window.location = { search: '?road=goblins' };
  },
};
module.exports = {
  'Old Furrow Fields matches the designer’s patrol, clearings and farm approach': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(() => {
        roadSetOut();
        const m = R.map;
        const out = [
          m.blocks.length === 30,
          // (The road's own thirteen, as ever: what stands on the bank path comes after them.)
          R.gobs
            .slice(0, 13)
            .map(g => [g.x, g.y])
            .join(';') ===
            '950,2350;850,2250;1050,1450;950,1350;1150,1350;750,550;650,550;850,550;750,650;750,450;1750,1850;1850,1850;1750,1750',
        ];
        for (const [x, y] of [
          [700, 2100],
          [800, 1200],
          [500, 300],
          [1400, 1600],
        ]) {
          for (let a = x + 15; a < x + 500; a += 30)
            for (let b = y + 15; b < y + 500; b += 30) if (!dWalk(a, b, true)) out.push(false);
        }
        const scout = R.gobs[0];
        for (let j = 0; j < 200 && !scout.back; j++) raidStep(0.05);
        out.push(scout.back, rdist(scout, scout.patrol) < 2, !raidAggro().length);
        for (let j = 0; j < 200 && scout.back; j++) raidStep(0.05);
        out.push(!scout.back, Math.abs(scout.x - 950) < 2);
        out.push(
          !R.snares?.length,
          dClear({ x: 1450, y: 2050 }, { x: 1650, y: 1950 }),
          dWalk(1650, 2050, true),
          dWalk(1750, 2050, true),
        );
        Object.assign(R.lead, { x: 1650, y: 1950 });
        raidStep(0.02);
        out.push(!R.snares?.length, !(R.lead.held > R.t));
        return out;
      });
      ok(a.every(Boolean), JSON.stringify(a));
    }),
  'both full-width roads are clear, every reserved square is solid and J1 is reachable': () =>
    withGame(trial, async game => {
      await game.found(2);
      const result = await game.evaluate(() => {
        roadSetOut();
        const m = R.map,
          tab = ROAD_LAYOUTS.furrow2;
        const key = p => String.fromCharCode(65 + (p.x - 50) / 100) + (p.y + 50) / 100;
        const line = ps => ps.map(key).join(' ');
        if (
          m.width !== 200 ||
          line(m.road) !== 'I30 I27 J24 L21 L20 L18 K15 H12 G9 H6 J3 J1' ||
          line(m.eastRoad) !== 'L20 O21 Q20 R19'
        )
          return 'waypoints';
        if (
          line([m.entrance, m.circle, m.exit]) !== 'I30 I29 J1' ||
          !dPath(R.lead, m.exit.x, m.exit.y)?.length
        )
          return 'exit';
        if (
          R.gobs.filter(g => !m.camps[g.camp].side).length !== 13 ||
          R.gobs.slice(0, 13).some((g, i) => {
            const [kind, at] = tab.groups.flat()[i];
            return g.k !== kind || key(g) !== at || rdist(g, m.circle) < 400;
          }) ||
          key(R.gobs[0].patrol) !== 'K23' ||
          rdist(R.gobs[0].patrol, m.circle) < 400
        )
          return 'pack';
        if (
          line(m.chests.slice(0, 3)) !== 'J28 F4 S21' ||
          m.chests
            .slice(0, 3)
            .map(c => c.guard)
            .join() !== '-1,2,3'
        )
          return 'finds';
        for (const [i, b] of m.blocks.entries()) {
          const [kind, a, z] = tab.blocks[i];
          const left = b.x - b.w / 2,
            top = b.y - b.h / 2,
            right = left + b.w,
            bottom = top + b.h;
          if (
            b.kind !== kind ||
            key({ x: left + 50, y: top + 50 }) !== a ||
            key({ x: right - 50, y: bottom - 50 }) !== z
          )
            return a;
          for (let x = left + 12.5; x < right; x += 25)
            for (let y = top + 12.5; y < bottom; y += 25) if (dWalk(x, y, true)) return a;
          // Distance to a rectangle is minimized at an endpoint or a projected corner
          // for disjoint segments. Check the centre line too in case it crosses.
          for (const road of [m.road, m.eastRoad])
            for (let j = 1; j < road.length; j++) {
              const p = road[j - 1],
                q = road[j],
                dx = q.x - p.x,
                dy = q.y - p.y;
              if (!dClear(p, q)) return key(p);
              for (const x of [left, right])
                for (const y of [top, bottom]) {
                  const t = Math.max(
                    0,
                    Math.min(1, ((x - p.x) * dx + (y - p.y) * dy) / (dx * dx + dy * dy)),
                  );
                  const u = p.x + t * dx,
                    v = p.y + t * dy;
                  if (
                    Math.hypot(Math.max(left - u, 0, u - right), Math.max(top - v, 0, v - bottom)) <
                    100 - 1e-6
                  )
                    return a + ' near ' + key(p);
                }
            }
        }
        if (
          !m.daylight ||
          !['sack', 'baskets', 'trees', 'rocks', 'fence', 'bushes', 'cart'].every(k =>
            m.dressing.some(b => b.kind === k),
          )
        )
          return 'props';
        for (const b of m.dressing) {
          const r = Math.hypot(b.w, b.h) / 2;
          for (const [x, y] of [
            [700, 2100],
            [800, 1200],
            [500, 300],
            [1400, 1600],
          ]) {
            if (
              Math.hypot(Math.max(x - b.x, 0, b.x - x - 500), Math.max(y - b.y, 0, b.y - y - 500)) <
              r
            )
              return 'blocked clearing';
          }
          for (const road of [m.road, m.eastRoad])
            for (let j = 1; j < road.length; j++) {
              const p = road[j - 1],
                q = road[j],
                dx = q.x - p.x,
                dy = q.y - p.y;
              const t = Math.min(
                1,
                Math.max(0, ((b.x - p.x) * dx + (b.y - p.y) * dy) / (dx * dx + dy * dy)),
              );
              if (Math.hypot(b.x - p.x - t * dx, b.y - p.y - t * dy) < r + 100)
                return 'blocked verge';
            }
        }
        return 'clear';
      });
      eq(result, 'clear');
    }),
  'resuming an earlier Fields walk drops only the retired fixed trap': () =>
    withGame(trial, async game => {
      await game.found(2);
      ok(
        await game.evaluate(() => {
          roadSetOut();
          R.gobs[6].aggro = true;
          R.snares = [
            { x: 1650, y: 1950, placed: true, end: Number.MAX_SAFE_INTEGER },
            { x: 1750, y: 1850, from: 0, arm: 0.4, r: 24, end: 12 },
          ];
          save();
          RUN.busy = false;
          return (
            roadResume() &&
            R.snares.length === 1 &&
            R.snares[0].x === 1750 &&
            R.snares[0].end === 12
          );
        }),
      );
    }),
  'the purse pays once, and the two chests wait for their own packs': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(() => {
        roadSetOut();
        const out = [];
        for (const chest of R.map.chests) {
          Object.assign(R.lead, { x: chest.x, y: chest.y });
          raidStep(0.02);
          if (chest.guard >= 0) {
            out.push(!chest.open);
            for (const g of R.gobs.filter(o => o.camp === chest.guard))
              raidHurtGob(g, g.max * 10, R.lead, '');
            raidStep(0.02);
          }
          out.push(chest.open, S.road.found.includes(chest.find));
        }
        // (The road's three, and the bank path's harvest cart.)
        out.push(S.road.found.length === 4, S.road.found[3] === 'harvestCart');
        return out;
      });
      ok(a.every(Boolean), JSON.stringify(a));
    }),
  'returning through South Gate cannot pay the purse twice': () =>
    withGame(trial, async game => {
      await game.found(2);
      ok(
        await game.evaluate(() => {
          const total = () => townMoney() + portal().held;
          const visit = () => {
            roadSetOut();
            const c = R.map.chests.find(c => c.find === 'purse');
            Object.assign(R.lead, { x: c.x, y: c.y });
            raidStep(0.02);
            return c.open;
          };
          const start = total();
          if (!visit() || total() !== start + 10) return false;
          Object.assign(R.lead, R.map.circle);
          return roadTravel(true) && visit() && total() === start + 10;
        }),
      );
    }),
  'no new circle opens when an enemy follows the party onto it': () =>
    withGame(trial, async game => {
      await game.found(2);
      ok(
        await game.evaluate(() => {
          roadSetOut();
          R.gobs[0].aggro = true;
          Object.assign(R.lead, R.map.circle);
          raidStep(0.05);
          return !roadOpen(0) && !roadTravel(true);
        }),
      );
    }),

  'each area’s goblins are as much stronger than the town’s as the road’s table says': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(() => {
        const own = ROADS.goblins.foes,
          goblin = i => {
            S.road = { circles: [0, 1], version: 2 };
            roadSetOut(i);
            const { max, atk } = R.gobs.find(g => g.k === 'goblin' && R.road.i === i);
            raidForget();
            RUN.busy = false;
            return { max, atk };
          };
        const now = [0, 1].map(goblin);
        ROADS.goblins.foes = own.map(() => ({ hp: 1, atk: 1 }));
        const plain = [0, 1].map(goblin);
        ROADS.goblins.foes = own;
        return now.flatMap((g, i) => [
          g.max / plain[i].max / own[i].hp,
          g.atk / plain[i].atk / own[i].atk,
          own[i].hp > 1 && own[i].atk > 1 ? 1 : 0,
        ]);
      });
      ok(
        a.every(x => Math.abs(x - 1) < 0.03),
        JSON.stringify(a),
      );
    }),
  'only the trial opens the road': () =>
    withGame(async game => {
      await game.found(0);
      eq(await game.evaluate(() => roadSetOut()), false);
    }),
  'road grid, circle, combat lock, wounds and level one': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(() => {
        const out = [roadSetOut(1), roadSetOut()];
        const land = R.map;
        out.push(
          land.w,
          land.h,
          dWalk(1450, 1050, true),
          dWalk(1050, 1050, true),
          land.chests.filter(c => c.guard < 4).length,
          R.gobs.filter(g => !land.camps[g.camp].side).length,
        );
        const lead = R.lead;
        Object.assign(lead, land.circle);
        raidStep(0.02);
        out.push(roadOpen(0));
        R.gobs[0].aggro = true;
        out.push(roadTravel(true));
        Object.assign(lead, land.exit);
        out.push(roadTravel());
        R.gobs[0].aggro = false;
        lead.hp -= 11;
        lead.mp -= 2;
        const hp = lead.hp,
          mp = lead.mp;
        out.push(roadTravel(), R.road.i, R.lead.hp === hp, R.lead.mp === mp);
        out.push(R.map.finalCircle);
        Object.assign(R.lead, R.map.exit);
        roadStep();
        out.push(roadTravel());
        out.push(roadOpen(2), R.mode, R.LS, R.map.camps.length);
        return out;
      });
      eq(
        JSON.stringify(a),
        JSON.stringify([
          false,
          true,
          2000,
          3000,
          false,
          true,
          3,
          13,
          true,
          false,
          false,
          true,
          1,
          true,
          true,
          true,
          true,
          true,
          'raid',
          1,
          8,
        ]),
      );
    }),
  'a road death is written before the next step without packing the land': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(() => {
        roadSetOut();
        R.units[1].dead = true;
        raidStep(0.02);
        const raw = JSON.parse(localStorage.getItem('skyhold'));
        const r = unpackTrip(raw.road.run);
        return [
          raw.slain[0].n === R.units[1].name,
          r.units[1].dead,
          !r.map,
          !r.fog,
          r.road.seed === R.road.seed,
        ];
      });
      ok(a.every(Boolean), JSON.stringify(a));
    }),
};
