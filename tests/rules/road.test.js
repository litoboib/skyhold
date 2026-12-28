const { withGame, ok, eq } = require('./lib');
const trial = {
  seed: 'road',
  query: '?road=goblins',
  init: () => {
    if (!window.location) window.location = { search: '?road=goblins' };
  },
};
module.exports = {
  'Old Furrow Fields matches the designer’s patrol, clearings and bypass': () =>
    withGame(trial, async game => {
      await game.found(2);
      const a = await game.evaluate(() => {
        roadSetOut();
        const m = R.map;
        const out = [
          m.blocks.length === 30,
          R.gobs.map(g => [g.x, g.y]).join(';') ===
            '950,2350;1050,1450;950,1350;750,550;650,550;850,550;1750,1850;1850,1850',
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
        const s = R.snares[0];
        out.push(
          s.x === 1650 && s.y === 1950,
          dClear({ x: 1450, y: 2050 }, s),
          dWalk(1650, 2050, true),
          dWalk(1750, 2050, true),
        );
        Object.assign(R.lead, { x: s.x, y: s.y });
        raidStep(0.02);
        out.push(!R.snares.length, R.lead.held > R.t);
        return out;
      });
      ok(a.every(Boolean), JSON.stringify(a));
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
        out.push(S.road.found.length === 3);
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
          land.chests.length,
          R.gobs.length,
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
        for (let j = 1; j <= 3; j++) {
          Object.assign(R.lead, R.map.exit);
          roadStep();
          if (!roadTravel()) break;
        }
        out.push(roadOpen(4), R.mode, R.LS, R.map.camps.length);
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
          8,
          true,
          false,
          false,
          true,
          1,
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
