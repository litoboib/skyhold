// Living in the Hold (js/hold.js): a fight's warnings, wounds and their cure, wages and furniture.
const { withGame, eq } = require('./lib');
const town = { seed: 'new-hold' };
function setup() {
  S.heroAsked = true;
  SET.t3d = false;
  SET.town = 'map';
  summon();
  S.manaCrystals = 200;
  Object.assign(S.res, { wood: 40, stone: 40, herbs: 10 });
  S.champs[0].pers = 'Stubborn';
}
module.exports = {
  'level one warnings lock on, dodges move, linked strikes cool down and wounds heal': () =>
    withGame(town, async game => {
      await game.evaluate(setup);
      const result = await game.evaluate(() => {
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        R.units.forEach((u, i) =>
          Object.assign(u, { x: 450 + i * 40, y: 1800, manual: true, cd: 9 }),
        );
        const [a, b] = R.units,
          g = R.gobs[0];
        // Isolate the captain so unrelated attacks cannot mask a successful dodge.
        R.gobs = [g];
        Object.assign(g, { x: 460, y: 1800, captain: true, rng: 0, aggro: true, cd: 0, hp: 9999 });
        R.sel = a;
        g.threat.set(a, 100);
        raidStep(0.05);
        const zone = g.windup,
          hp = a.hp;
        if (!zone) return ['no warning'];
        raidDodge();
        const dest = a.dash;
        raidDodge();
        const locked = !!dest && dest === a.dash;
        for (let i = 0; i < 26; i++) raidStep(0.05);
        const dodged = rdist(a, zone) > zone.radius && hp === a.hp && !g.windup;
        relAdd(a.name, b.name, 90);
        g.lastHit = null;
        g.comboAt = 0;
        raidHurtGob(g, 10, a, '');
        raidHurtGob(g, 10, b, '');
        const cd = g.comboAt;
        raidHurtGob(g, 10, a, '');
        const linked = cd > R.t && cd === g.comboAt;
        a.hp = 1;
        raidFinish(false, true);
        const injured = a.c.recoveringUntil > worldNow();
        townAction('treat', a.c);
        return [locked, dodged, linked, injured, !a.c.recoveringUntil];
      });
      eq(result, [true, true, true, true, true], 'combat');
    }),
};

module.exports['workers earn wages, buy furniture once, and illness pauses their shift'] = () =>
  withGame(town, async game => {
    await game.evaluate(setup);
    const counts = await game.evaluate(() => {
      const c = S.champs[0],
        at = h => new Date(2026, 0, 2, h).getTime();
      S.lodge ||= { rooms: [], chefs: [], hp: 10 };
      S.lodge.chefs = [c.name];
      socialHour(at(12));
      const a = resident(c);
      a.illUntil = at(18);
      socialHour(at(17));
      const wage = a.coin;
      S.lodge.chefs = [];
      a.illUntil = 0;
      a.coin = INN.night + 90; // (tonight's bed is not spent on furniture)
      socialHour(at(14));
      socialHour(at(14));
      return [wage, a.coin - INN.night, !!a.room, Object.values(S.furn).reduce((a, b) => a + b, 0)];
    });
    eq(counts, [30, 70, true, 1], 'wallet');
  });

module.exports['a service held while a friend is away keeps their promise too'] = () =>
  withGame(town, async game => {
    await game.evaluate(setup);
    const r = await game.evaluate(() => {
      const [a, b] = S.champs;
      S.fallen = [{ n: 'Doran', r: 'Tank', L: 1 }];
      for (const c of [a, b]) {
        resident(c).quest = { kind: 'honor', goal: 'Hold a remembrance for Doran', who: 'Doran' };
        c.grief = { n: 'Doran', h: 9 };
        c.rs = 50;
      }
      S.exp = { team: [b.name], z: 'sp1', start: worldNow(), end: worldNow() + 9e9 };
      townAction('honor', a, undefined, 'Doran');
      return [!!a.life.quest.done, !!b.life.quest.done, a.rs, b.rs];
    });
    eq(r, [true, true, 53, 50], 'both promises kept; only those there take heart');
  });
