// A tank's plain attack is three swings, one after another (the owner, 1 January 2027), and on the move
// each takes them a short step that way: js/tankswings.js, the table TANK_SWINGS in js/skills.js.
/* global T, G, put, run, swing */ // (the field makes them, inside the game)
const { eq, ok } = require('./lib'),
  onField = require('./swingstage')('tankswings');

const CUTS = ['right', 'shield', 'over'];

module.exports = {
  'a cut, the shield, one from over the head, and again; after a pause from the first; at the air as at a monster':
    onField(async game => {
      const r = await game.evaluate(() => {
        const seen = [];
        on('fx', (k, u, at, cut) => k === 'lunge' && u === T && seen.push(cut));
        const take = () => seen.splice(0);
        raidFire(true);
        run(1.1 * 4 + 0.1);
        raidFire(false);
        const air = take();
        run(TANK_SWINGS.pause);
        swing();
        const rested = take();
        // The air, then a monster that steps in later: one pattern.
        put(G[0], 324, 900, { aggro: false });
        run(1);
        swing();
        const met = take(),
          marks = R.fx.filter(f => f.k === 'slash').map(f => f.cut);
        // A swing at the air that somebody walks into is one swing, not two.
        put(G[0], 1500, 300, { aggro: false, tgt: null });
        run(1);
        swing();
        put(G[0], 322, 900);
        const was = G[0].hp;
        raidStep(0.05);
        return [air, rested, met, marks, take(), G[0].hp < was, swingOf(T)];
      });
      eq(r[0], [...CUTS, 'right', 'shield'], 'held, at the air');
      eq(r[1], ['right'], 'after a pause');
      eq([r[2], r[3]], [['shield'], ['shield']], 'on a monster, and its mark');
      eq([r[4], r[5], r[6]], [['over'], true, 'over'], 'one that walks into the blade');
    }),

  'a tank the computer plays swings so too, and nobody else does': onField(async game => {
    const r = await game.evaluate(() => {
      const seen = {};
      on('fx', (k, u, at, cut) => k === 'lunge' && u.c && (seen[u.beh] ||= []).push(cut || ''));
      T.manual = false;
      R.auto = true;
      R.units.forEach(u => (u.order = null));
      put(T, 300, 900);
      R.units.filter(u => u !== T).forEach((u, i) => put(u, 240, 860 + i * 80, { cd: 0 }));
      G.forEach((g, i) => put(g, 330, 890 + i * 30, { aggro: true, tgt: T }));
      run(5);
      return [seen, !!T.step, R.units.filter(u => u !== T && u.blow).length];
    });
    eq(r[0].tank.slice(0, 4), [...CUTS, 'right']);
    ok(
      Object.entries(r[0]).every(([beh, l]) => beh === 'tank' || l.every(c => c === '')),
      JSON.stringify(r[0]),
    );
    eq(r.slice(1), [false, 0], 'no step, and no pattern kept for the others');
  }),

  'the three together do what three blows did, as fast, with the same attention, and the shield’s does no more':
    onField(async game => {
      const r = await game.evaluate(() => {
        const KEEP = TANK_SWINGS.swings,
          go = swings => {
            TANK_SWINGS.swings = swings;
            // (No lucky blows: no luck in it.)
            const crit = RAID.crit.chance;
            RAID.crit.chance = -1;
            delete T.blow;
            put(T, 300, 900, { cd: 0, face: 0, order: null, stand: 0 });
            put(G[0], 324, 900, { hp: 1e6, aggro: true, tgt: T, threat: new Map() });
            const hits = [];
            raidFire(true);
            for (let i = 0, hp = 1e6; hits.length < 6 && i < 400; i++) {
              raidStep(0.05);
              if (G[0].hp < hp) {
                const g = G[0];
                hits.push([i, +(hp - g.hp).toFixed(6), g.x, g.y, g.stun || 0, g.slow || 0]);
              }
              hp = G[0].hp;
            }
            raidFire(false);
            RAID.crit.chance = crit;
            run(0.5);
            return [hits, +G[0].threat.get(T).toFixed(3)];
          };
        const r = [go([{ k: 'right' }]), go(KEEP)];
        TANK_SWINGS.swings = KEEP;
        return r;
      });
      eq(r[0][0].length, 6, 'six blows');
      eq(r[1], r[0], 'as hard, at the same moments, as much attention; nobody pushed or stunned');
      eq(new Set(r[1][0].map(h => h[1])).size, 1, 'and each like the others');
    }),

  'without a shield the second is a cut back from the left': onField(async game => {
    const r = await game.evaluate(() => {
      const seen = [];
      on('fx', (k, u, at, cut) => k === 'lunge' && u === T && seen.push(cut));
      const had = hasShield(T);
      delete T.c.eq.off;
      raidFire(true);
      run(1.1 * 3 + 0.1);
      raidFire(false);
      return [had, seen];
    });
    eq(r, [true, ['right', 'left', 'over', 'right']]);
  }),

  'on the move a swing takes them a short step that way, looking where they strike; standing, none':
    onField(async game => {
      const r = await game.evaluate(() => {
        const go = (dest, foe) => {
          G.forEach(g => put(g, 1500, 300, { aggro: false, tgt: null }));
          if (foe) put(G[0], ...foe, { aggro: true, tgt: T });
          put(T, 300, 900, { face: 0, order: null, stand: 0, cd: 9 });
          // (A walk is called off as a fight begins: that is before it.)
          raidStep(0.05);
          put(T, 300, 900);
          R.dest = dest && { x: 300 + dest[0], y: 900 + dest[1] };
          swing(0);
          const begun = T.step && T.step.left < TANK_SWINGS.step.far;
          run(0.25);
          const at = [+(T.x - 300).toFixed(1), +(T.y - 900).toFixed(1), +T.face.toFixed(2)];
          R.dest = null;
          run(0.5);
          return [begun, at];
        };
        return [go(null), go([200, 0]), go([0, -200]), go([0, 200], [324, 900]), go([-200, 0])];
      });
      eq(r[0], [null, [0, 0, 0]], 'no stick: they stand');
      eq(r[1], [true, [10, 0, 0]], 'ahead');
      eq(r[2][1].slice(0, 2), [0, -10], 'north');
      eq(r[3][1].map(Math.abs), [0, 10, 0], 'sideways, striking the one before them');
      eq(r[4][1].slice(0, 2), [-10, 0], 'and back');
    }),

  'the step is the same on a slow phone and a quick one, and the walk goes on after it': onField(
    async game => {
      const r = await game.evaluate(() =>
        [5, 20, 60, 120].map(fps => {
          put(T, 300, 900, { face: 0, order: null, stand: 0, cd: 0 });
          R.dest = { x: 700, y: 900 };
          raidAttack(T, 0);
          const begun = R.t;
          while (R.t < begun + 0.34 - 1 / fps) raidStep(1 / fps);
          const x = T.x;
          for (let i = 0; i < fps; i++) raidStep(1 / fps);
          const on = T.x - x;
          R.dest = null;
          run(1.2);
          return [+(x - 300).toFixed(1), on > 40];
        }),
      );
      eq(r, Array(4).fill([10, true]));
    },
  ),

  'no step through a wall, into a monster, out of a snare, or for somebody else': onField(
    async game => {
      const r = await game.evaluate(() => {
        const go = (more = () => {}) => {
          put(T, 300, 900, { face: 0, order: null, stand: 0, snared: 0 });
          R.dest = { x: 500, y: 900 };
          more();
          swing(0);
          run(0.3);
          R.dest = null;
          const x = +(T.x - 300).toFixed(1);
          G.forEach(g => put(g, 1500, 300, { aggro: false, tgt: null }));
          T.snared = 0;
          run(0.5);
          return x;
        };
        const free = go(),
          near = go(() => put(G[0], 322, 900)),
          touching = go(() => put(G[0], 318, 900)),
          fallen = go(() => put(G[0], 318, 900, { dead: true }));
        G[0].dead = false;
        const held = go(() => (T.snared = 5));
        const m = R.map,
          col = Math.floor(310 / DCELL);
        for (let row = 0; row < m.rows; row++) m.grid[row * m.cols + col] = 0;
        const wall = go(() => put(T, col * DCELL - 6, 900)) + 300 - (col * DCELL - 6),
          within = T.x < col * DCELL;
        m.grid.fill(1);
        // (An Assassin who leads stands for a swing as before.)
        T.beh = 'melee';
        const other = go();
        T.beh = 'tank';
        return { free, near, touching, fallen, held, wall, within, other };
      });
      eq([r.free, r.fallen], [10, 10], 'free, and over one that has fallen');
      ok(r.near > 0 && r.near <= 4.1, 'up to a monster: ' + r.near);
      eq([r.touching, r.held, r.other], [0, 0, 0], 'touching one, in a snare, another class');
      ok(r.within && r.wall >= 0 && r.wall <= 6, 'before the wall: ' + r.wall);
    },
  ),
};
