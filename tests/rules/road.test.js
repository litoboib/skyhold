const { withGame, ok, eq } = require('./lib');
const trial = {
  seed: 'road',
  query: '?road=goblins',
  init: () => {
    if (!window.location) window.location = { search: '?road=goblins' };
  },
};
module.exports = {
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
          dWalk(850, 1050, true),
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
          1,
          2,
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
