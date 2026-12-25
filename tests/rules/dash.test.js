// Dashing (js/dash.js): sliding down on the big attack button sends the champion you play the way the
// stick is pushed. Which way, how far with something in the way, how often, and what still hits them.
/* global U, wall, dashed */ // (field() makes them, inside the game)
const { withGame, eq, ok } = require('./lib');

// A battle on open ground (a grid of 30 unit cells) with one monster, asleep and far off. The leader,
// U in the cases, stands in the middle of a cell.
function field() {
  S.heroAsked = true;
  SET.t3d = false;
  SET.town = 'map';
  summon();
  fight(1);
  if (R.raf) cancelAnimationFrame(R.raf);
  const m = R.map;
  m.cols = Math.ceil(m.w / DCELL);
  m.rows = Math.ceil(m.h / DCELL);
  m.grid = new Uint8Array(m.cols * m.rows).fill(1);
  m.dcell = new Int16Array(m.cols * m.rows).fill(-1);
  m.doors = [];
  R.speed = 1;
  R.gobs = [R.gobs[0]];
  // (A plain goblin, whichever kind the dice dealt: an archer's or a powder goblin's blow is no
  // circle at a champion's feet.)
  Object.assign(R.gobs[0], { k: 'goblin', rng: 0 });
  Object.assign(R.gobs[0], { x: 40, y: 40, aggro: false, spawnAt: 1e9, hp: 9999, max: 9999 });
  R.units.forEach((u, i) => Object.assign(u, { x: 255 + i * 90, y: 1005, manual: true, cd: 99 }));
  globalThis.U = R.lead = R.units[0];
  // Walls (or closed door d) in the cells this many to the right of and below U's own.
  globalThis.wall = (cells, d) =>
    cells.forEach(([dx, dy]) => {
      const at = (33 + dy) * m.cols + 8 + dx;
      if (d === undefined) m.grid[at] = 0;
      else m.dcell[at] = d;
    });
  // How far U comes from here once a dash is over.
  globalThis.dashed = dir => {
    const from = [U.x, U.y],
      did = steerDash(U, dir);
    while (U.dash) raidStep(0.05);
    return [did, Math.round(U.x - from[0]), Math.round(U.y - from[1])];
  };
}
const onField = fn => () =>
  withGame({ seed: 'dash' }, async game => {
    await game.evaluate(field);
    await fn(game);
  });

module.exports = {
  'a dash goes the way the stick is pushed, 65 far': onField(async game => {
    const r = await game.evaluate(() =>
      [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
        [0.6, -0.8],
      ].map(dir => {
        Object.assign(U, { x: 255, y: 1005, readyStep: 0 });
        return dashed(dir);
      }),
    );
    eq(
      r,
      [
        ['dash', 0, -65],
        ['dash', 0, 65],
        ['dash', -65, 0],
        ['dash', 65, 0],
        ['dash', 39, -52],
      ],
      'up, down, left, right, aslant',
    );
  }),
  'with no stick held it leaves the nearest threat, or goes the way they face': onField(
    async game => {
      const r = await game.evaluate(() => {
        U.face = Math.PI / 2;
        const faced = dashed(null);
        Object.assign(U, { x: 255, y: 1005, readyStep: 0, face: 0 });
        Object.assign(R.gobs[0], { x: 315, y: 1005, aggro: true });
        return [faced, dashed(null)];
      });
      eq(
        r,
        [
          ['dash', 0, 65],
          ['dash', -65, 0],
        ],
        'faced, away',
      );
    },
  ),
  'blocked, it goes as far as is free or slips along the wall, never through a wall or a door':
    onField(async game => {
      const r = await game.evaluate(() => {
        const again = () => Object.assign(U, { x: 255, y: 1005, readyStep: 0 });
        // A wall two cells to the right, across the whole way: up to it.
        wall([-2, -1, 0, 1, 2].map(y => [2, y]));
        const upTo = dashed([1, 0]);
        // Pushed aslant at it from close by: along it.
        Object.assign(U, { x: 295, y: 1005, readyStep: 0 });
        const along = dashed([Math.SQRT1_2, -Math.SQRT1_2]);
        const inWall = U.x >= 300;
        // Right against it: no room, and the wait does not start.
        Object.assign(U, { x: 295, y: 1005, readyStep: 0 });
        const none = [...dashed([1, 0]), U.readyStep];
        // A closed door to the left, and the edge of the map.
        again();
        R.map.doors = [{ open: false }];
        wall([[-1, 0]], 0);
        wall([
          [-1, -1],
          [-1, 1],
        ]);
        const door = dashed([-1, 0]);
        Object.assign(U, { x: 40, y: 505, readyStep: 0 });
        const edge = dashed([-1, 0]);
        return { upTo, along, inWall, none, door, edge, x: U.x };
      });
      eq(r.upTo[0], 'dash', 'up to the wall');
      ok(r.upTo[1] > 30 && r.upTo[1] < 45 && Math.abs(r.upTo[2]) < 1, `up to it: ${r.upTo}`);
      ok(r.along[0] === 'dash' && r.along[2] < -40 && !r.inWall, `along it: ${r.along}`);
      eq(r.none, ['room', 0, 0, 0], 'against it');
      ok(r.door[1] >= -15, `not through the door: ${r.door}`);
      ok(r.x >= 18, `on the map: ${r.x}`);
    }),
  'one dash in four seconds, steered or not; it breaks off their own spell alone': onField(
    async game => {
      const r = await game.evaluate(() => {
        const cast = () => ({ id: 'grace', left: 9, full: 9 }),
          other = R.units[1];
        Object.assign(R.gobs[0], { x: 255, y: 1100, aggro: true });
        U.cast = cast();
        other.cast = cast();
        const t = R.t,
          first = steerDash(U, [0, -1]);
        const spells = [!!U.cast, !!other.cast, !!other.dash],
          waits = +(U.readyStep - t).toFixed(3),
          lasts = +(U.dash.end - t).toFixed(3);
        const second = steerDash(U, [1, 0]);
        U.dash = null;
        const away = steerDash(U, null);
        R.t = t + 3.99;
        const early = steerDash(U, [1, 0]);
        R.t = t + 4;
        const next = [steerDash(U, null), steerDash(U, [1, 0])];
        return { first, spells, waits, lasts, second, away, early, next };
      });
      eq(
        r,
        {
          first: 'dash',
          spells: [false, true, false],
          waits: 4,
          lasts: 0.23,
          second: 'wait',
          away: 'wait',
          early: 'wait',
          next: ['dash', 'wait'],
        },
        'the wait',
      );
    },
  ),
  'nobody dashes asleep, with the pack open, in a paused or a finished battle': onField(
    async game => {
      const r = await game.evaluate(() => {
        const no = [];
        R.packing = true;
        no.push(steerDash(U, [0, 1]));
        R.packing = false;
        R.speed = 0;
        no.push(steerDash(U, [0, 1]));
        R.speed = 1;
        R.mist = { sleepUntil: 9 };
        no.push(steerDash(U, [0, 1]));
        R.mist = null;
        R.over = true;
        no.push(steerDash(U, [0, 1]));
        R.over = false;
        return [...no, !!U.dash, steerDash(U, [0, 1])];
      });
      eq(r, ['no', 'no', 'no', 'no', false, 'dash'], 'when');
    },
  ),
  'a red circle left behind misses, one landed in hits, and no other blow lands meanwhile': onField(
    async game => {
      const r = await game.evaluate(() => {
        const g = R.gobs[0];
        // A circle round (x, 1005) that goes off while the dash (to the right) still lasts.
        const hurt = x => {
          Object.assign(U, { x: 255, y: 1005, readyStep: 0, hp: U.max, dash: null });
          Object.assign(g, { x: 255, y: 1040, aggro: true, spawnAt: 0, spd: 0, cd: 99 });
          g.windup = { target: U, x, y: 1005, radius: 29, end: R.t + 0.08 };
          steerDash(U, [1, 0]);
          raidStep(0.05);
          raidStep(0.05);
          const during = !!U.dash && !g.windup;
          while (U.dash) raidStep(0.05);
          return [during, U.hp < U.max];
        };
        const left = hurt(255),
          through = hurt(287),
          landed = hurt(325);
        // An ordinary blow while they dash, and one after.
        Object.assign(U, { readyStep: 0, hp: U.max });
        steerDash(U, [0, -1]);
        raidHurtUnit(U, 1000, g);
        const during = U.hp === U.max;
        while (U.dash) raidStep(0.05);
        U.saved = 1;
        raidHurtUnit(U, U.def + 1, g);
        return { left, through, landed, during, after: U.hp < U.max };
      });
      eq(
        r,
        {
          left: [true, false],
          through: [true, false],
          landed: [true, true],
          during: true,
          after: true,
        },
        'hurt',
      );
    },
  ),
  'a party that plays by itself never dashes': () =>
    withGame({ seed: 'dash-alone' }, async game => {
      const r = await game.evaluate(() => {
        S.heroAsked = true;
        SET.t3d = false;
        SET.town = 'map';
        summon();
        fight(1);
        if (R.raf) cancelAnimationFrame(R.raf);
        R.auto = true;
        let dashes = 0,
          n = 0;
        while (!R.over && n++ < 40000) {
          raidStep(0.05);
          dashes += R.units.some(u => u.dash || u.readyStep) ? 1 : 0;
        }
        return [R.over, dashes];
      });
      eq(r, [true, 0], 'fought to its end, dashes');
    }),
};
