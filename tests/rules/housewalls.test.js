// What a house, a snare and an order keep champions and monsters from doing, and what they do not.
/* global T, H, A, W, E, put, as, foe, run -- made in the game by fightstage.js and town() */
const { withGame, ok, eq } = require('./lib'),
  { stage } = require('./fightstage');

// The town with its houses standing: W and E are the open ground on either side of one of them.
const town = fn => () =>
  withGame({ seed: 'house' }, async game => {
    await game.found(2);
    await game.evaluate(`() => { ${stage(2).replace('R.map.grid.fill(1);', '')}
      const h = R.map.houses.find(h => [-1, 1].every(s => [15, 50, 80, 120].every(d =>
        dWalk(h.x + s * (h.w / 2 + d), h.y, true))) && h.w < 110);
      globalThis.W = { x: h.x - h.w / 2 - 15, y: h.y };
      globalThis.E = { x: h.x + h.w / 2 + 15, y: h.y };
      R.units.forEach(u => Object.assign(u, { hp: 1e5, max: 1e5, mp: 150, mmax: 150, cd: 1e6 }));
      globalThis.put = (u, p, dx = 0, dy = 0) => Object.assign(u, { x: p.x + dx, y: p.y + dy, home: null });
      globalThis.as = (cls, skills, el) => { Object.assign(A.c, { cls, dskills: skills, el, lv: 60 }); A.scd = 0; R.lead = A; };
    }`);
    await fn(game);
  });

module.exports = {
  'no goblin shoots through a house: they walk round it first': town(async game => {
    const r = await game.evaluate(() => {
      put(T, W);
      put(H, W, -400);
      put(A, W, -430);
      R.lead = T;
      T.spd = 0;
      const g = foe(E.x, E.y, { rng: 190, atk: 20, cd: 0, mcd: 1, spd: 60, aimAt: 1e9 }),
        from = { x: g.x, y: g.y };
      let through = 0,
        hits = 0,
        last = T.hp;
      run(12, () => {
        put(T, W);
        if (T.hp < last) {
          hits++;
          if (!dClear(g, T)) through++;
        }
        last = T.hp;
      });
      return { through, hits, walked: rdist(g, from) };
    });
    eq(r.through, 0);
    ok(r.walked > 20 && r.hits > 0, JSON.stringify(r));
  }),
  'a boss with the corner of a house between them walks round it, and the fight goes on': town(
    async game => {
      const r = await game.evaluate(() => {
        // Spots on two sides of a corner, near enough to strike, with no clear way between.
        const spots = [];
        for (const h of R.map.houses)
          for (const a of [-1, 1])
            for (const b of [-1, 1]) {
              const x = h.x + (a * h.w) / 2,
                y = h.y + (b * h.h) / 2;
              for (const i of [4, 8, 12])
                for (const j of [4, 8, 12]) {
                  const p = { x: x + a * i, y: y - b * j },
                    q = { x: x - a * j, y: y + b * i };
                  if (dWalk(p.x, p.y, true) && dWalk(q.x, q.y, true) && !dClear(p, q))
                    spots.push([p, q]);
                }
            }
        const still = [];
        for (const [p, q] of spots.slice(0, 12)) {
          R.gobs = [];
          put(H, p, 900);
          put(T, p, 900);
          put(A, p);
          R.lead = A;
          A.spd = 0;
          const g = foe(q.x, q.y, { boss: true, atk: 20, cd: 0, mcd: 1, spd: 60, tgt: A });
          g.threat = new Map([[A, 99]]);
          run(8, () => put(A, p));
          if (!dClear(g, A)) still.push([p, q]);
        }
        return [spots.length > 0, still.length];
      });
      eq(r, [true, 0]);
    },
  ),
  'no champion’s shot or spell goes through a house by itself or by a tap': town(async game => {
    const r = await game.evaluate(() => {
      const out = {};
      for (const [id, el] of [
        ['m:Ember Bolt', 'fire'],
        ['m:Fireball', 'fire'],
        ['m:Spark', 'lightning'],
        ['m:Stone Spike', 'earth'],
        ['d:volley', null],
      ]) {
        R.gobs = [];
        as(el ? 'Mage' : 'Archer', el ? [] : ['volley'], el);
        A.beh = 'ranged';
        put(A, W);
        put(T, W, -60);
        put(H, W, -80);
        A.mp = 150;
        A.hcd = {};
        const g = foe(E.x, E.y),
          said = raidCast(A, id);
        run(0.5);
        out[id] = [said !== '', g.max - g.hp, A.mp];
      }
      // The healer who follows, and one told to attack.
      R.gobs = [];
      R.lead = T;
      put(H, W);
      const g = foe(E.x, E.y);
      Object.assign(H, { cd: 0, order: { k: 'hold', x: W.x, y: W.y, placed: true } });
      run(1);
      out.hold = g.max - g.hp;
      H.order = { k: 'attack', g };
      raidStep(0.05);
      out.first = g.max - g.hp;
      return out;
    });
    for (const id of ['m:Ember Bolt', 'm:Fireball', 'm:Spark', 'm:Stone Spike', 'd:volley'])
      eq([id, ...r[id]], [id, true, 0, 150]);
    eq([r.hold, r.first], [0, 0]);
  }),
  'a Shadow Step never ends in a house, nor goes through one': town(async game => {
    const r = await game.evaluate(() => {
      as('Assassin', ['shadowstep']);
      put(A, E, 100, 60);
      put(T, E, 120);
      put(H, E, 150, 20);
      let g = foe(E.x - 6, E.y);
      const said = raidCast(A, 'd:shadowstep'),
        at = [dWalk(A.x, A.y, true), rdist(A, g) < 20];
      R.gobs = [];
      as('Assassin', ['shadowstep']);
      A.hcd = {};
      put(A, W);
      put(T, W, -100);
      put(H, W, -120, 20);
      g = foe(E.x + 20, E.y);
      const no = raidCast(A, 'd:shadowstep');
      return { said, at, no, x: A.x - W.x };
    });
    eq([r.said, r.at], ['', [true, true]]);
    ok(r.no !== '' && r.x === 0, JSON.stringify(r));
  }),
  'a hurt Assassin on the way back does not step in among the monsters alone': town(async game => {
    const r = await game.evaluate(() => {
      as('Assassin', ['shadowstep']);
      put(A, E, 20);
      put(T, E, 120);
      put(H, E, 150, 20);
      foe(E.x + 120, E.y + 10);
      A.retreat = true;
      const alone = raidDps(A, raidAggro());
      return [alone, raidCast(A, 'd:shadowstep')];
    });
    eq(r, [false, '']);
  }),
  'nobody caught in a snare pays for a Shoulder Charge': town(async game => {
    const r = await game.evaluate(() => {
      as('Brawler', ['charge']);
      put(A, E, 20);
      put(T, E, 160, 60);
      put(H, E, 180, 60);
      foe(E.x + 140, E.y);
      A.held = R.t + 2;
      const said = raidCast(A, 'd:charge'),
        mana = A.mp;
      A.held = 0;
      return { no: said !== '', mana, then: raidCast(A, 'd:charge') };
    });
    eq(r, { no: true, mana: 150, then: '' });
  }),
  'a healer told to attack goes on healing': town(async game => {
    const r = await game.evaluate(() => {
      R.lead = T;
      put(T, E, 40);
      put(H, E, 100);
      put(A, E, 90, 40);
      const g = foe(E.x + 20, E.y);
      Object.assign(H, { cd: 0, hcd: {}, hgcd: 0, scd: 0, mp: 300, mmax: 300 });
      H.c.heals = ['mend', 'renew'];
      T.hp = 1e4;
      H.order = { k: 'attack', g };
      run(4);
      return { healed: T.hp > 1e4, shot: g.hp < g.max, still: H.order?.k };
    });
    eq(r, { healed: true, shot: true, still: 'attack' });
  }),
};
