// A trip into the Mist on which the party comes upon what a case asks for, for the tests of what
// they find (finds.test.js, findanswers.test.js).
/* global ready -- one of the helpers it puts in the game */

// A trip seen from the town, with the world standing still but for what a test adds, and helpers:
// meet(kind, seed) has the party come upon a find of its own; state() is all an answer may change.
const setOut = async (game, pack = {}) => {
  await game.found(2);
  await game.evaluate(pack => {
    const now = Date.now();
    Date.now = () => now;
    S.res.food = S.res.wood = 60;
    startDungeon(1, { fed: 7, ...pack });
    tripLeave();
    const on = (name, v) => (globalThis[name] = v);
    on('KINDS', ['vein', 'box', 'camp', 'pack', 'traveler', 'stone', 'thick']);
    on('ready', () => {
      const r = trip();
      for (const g of r.gobs) Object.assign(g, { aggro: false, hunting: false, returning: false });
      Object.assign(r.mist, {
        ask: null,
        last: null,
        askIn: 0,
        sleepUntil: 0,
        hunt: 1e9,
        rollAt: 1e9,
      });
      return r;
    });
    on('meet', (kind, seed) => {
      const r = ready(),
        m = r.mist;
      // (Tired, and with room in the pack: else they would not ask about a camp or a box.)
      Object.assign(m, { fatigue: 60, wood: 0, stone: 0, herbs: 0, ore: 0 });
      m.boxes = (m.boxes || []).slice(0, 1);
      m.camp = null;
      // (Something for the traveler and the standing stone, and nothing left of an earlier find.)
      Object.assign(m, { crystals: 100, rations: 21, gift: 0, thick: 0, round: null });
      const f = { kind, x: r.lead.x, y: r.lead.y, day: 0, seed };
      if (kind === 'pack') {
        // Four of one camp, whole and at their posts, with the party just out of their sight.
        const four = r.gobs.filter(g => g.camp === 1 && !g.boss).slice(0, 4),
          k = r.map.camps[1];
        r.gobs.filter(g => g.camp === 1 && !four.includes(g)).forEach(g => (g.dead = true));
        four.forEach((g, i) => {
          Object.assign(g, { pack: 0, dead: false, hp: g.max, x: k.x + 20 * i, y: k.y });
          Object.assign(g, { hx: g.x, hy: g.y, crystals: 0 });
          g.threat.clear();
        });
        Object.assign(f, { camp: 1, x: k.x, y: k.y });
        m.finds = [f];
        for (const u of r.units) Object.assign(u, { x: k.x, y: k.y + 400 });
        const at = findsNow(r)[0];
        for (const u of r.units) Object.assign(u, { x: at.x, y: at.y });
      }
      m.finds = [f];
      tickFinds(r, 0.05);
      if (m.ask?.kind !== kind) throw Error('no question about ' + kind);
      return r;
    });
    on('state', () => {
      const r = trip(),
        m = r.mist;
      return {
        crystals: m.crystals,
        carried: Math.round(r.gobs.reduce((n, g) => n + (g.dead ? 0 : g.crystals || 0), 0)),
        goods: [m.wood, m.stone, m.herbs, m.ore, (m.boxes || []).length],
        after: r.gobs.filter(g => g.aggro && !g.dead).map(g => r.gobs.indexOf(g)),
        asleep: Math.round(m.sleepUntil),
        hunt: Math.round(m.hunt),
        food: m.rations,
        lasts: [m.gift, m.thick, m.round?.until].map(x => Math.round(x || 0)),
        step: m.ask?.step ?? null,
        said: m.log[0].text,
      };
    });
  }, pack);
};

module.exports = { setOut };
