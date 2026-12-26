// What the party sees (delveSee in js/delve.js): it is worked out again only when someone has moved
// or a door has opened, and must always be what a fresh look around would show.
const { withGame, ok, eq } = require('./lib');

// In the game: the cells the party sees now, worked out plainly, cell by cell, as dWalk says.
// They look around at the start of a step, before they move: from `at`, where they stood then.
const plainly = at => {
  const F = R.fog,
    m = R.map,
    rad = (m.rooms ? DELVE.sight : DELVE.sight * 1.3) * sightMul(R),
    clear = (a, b, short) => {
      const d = rdist(a, b);
      for (let i = 1; i <= Math.floor((d - short) / 12); i++) {
        const t = (i * 12) / d;
        if (!dWalk(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t)) return false;
      }
      return true;
    };
  return Array.from(F.vis, (_, i) => {
    const p = { x: ((i % F.cols) + 0.5) * DCELL, y: (Math.floor(i / F.cols) + 0.5) * DCELL };
    return +at.some(u => rdist(u, p) <= rad && clear(u, p, 20));
  });
};
const walk = where =>
  withGame({ seed: 'sight' }, async game => {
    await game.found(3);
    const r = await game.evaluate(
      ([where, plainly]) => {
        const fresh = (0, eval)('(' + plainly + ')');
        S.res.food = S.res.wood = 60;
        S.manaCrystals = 1000;
        if (where === 'mist') fight(1, { kits: 2, lantern: true });
        else startDungeon(1);
        R.speed = 1;
        let looks = 0,
          moved = 0,
          last = '';
        const wrong = [];
        for (let i = 0; i < 900 && R && !R.over; i++) {
          // Stands for a while, then walks on, again and again; and nobody dies of it.
          if (i % 150 === 60) delveTap(R.lead.x + 160, R.lead.y - (i % 300 === 60 ? 120 : -60));
          R.units.forEach(u => (u.hp = u.max));
          const at = raidAlive().map(u => ({ x: u.x, y: u.y }));
          raidStep(0.05);
          if (!R || R.fog.t < 0.2) continue; // (no look around in this step)
          looks++;
          const stood = JSON.stringify(at);
          if (stood !== last) moved++;
          last = stood;
          const now = fresh(at);
          if (now.some((v, k) => v !== R.fog.vis[k])) wrong.push(i);
          if (now.some((v, k) => v && !R.fog.seen[k])) wrong.push('seen ' + i);
        }
        return { looks, moved, wrong };
      },
      [where, plainly.toString()],
    );
    ok(r.looks > 50, 'looks around: ' + r.looks);
    ok(r.moved > 10 && r.moved < r.looks, `moved between ${r.moved} of ${r.looks} looks`);
    eq(r.wrong, [], 'steps at which what they see is not what a fresh look shows');
  });

module.exports = {
  'in the goblin town the party sees what a fresh look around would show': () => walk('town'),
  'and in the Mist': () => walk('mist'),
};
