// How the party walks behind its leader when nobody is fighting (js/follow.js), on the goblin
// town's own ground (level 1), with walls built on it where a case needs a narrow way.
const { withGame, eq, ok } = require('./lib');

const UP = [0, -1],
  DOWN = [0, 1],
  RIGHT = [1, 0],
  LEFT = [-1, 0],
  STAND = null;

// Walks the party as the stick does (a short way ahead, renewed five times a second) and gives
// back where everyone was after every step: [step][champion] = [x, y], the leader first.
// walk: [way, seconds] one after another. lead: the role that leads. walls: two halls joined by a
// passage two squares wide that turns twice. foes: sleeping monsters at these places. form: the
// formation chosen on the Party page.
function walkOut({ walk, dt = 1 / 60, lead = 'tank', walls = false, foes = [], form = 'ranks' }) {
  if (R) raidForget();
  RUN.busy = false;
  const mk = (name, role, cls) => {
    const c = { name, role, star: 1, tier: 1, v: 1 };
    if (cls) c.cls = cls;
    addCls(c);
    ensureInv(c);
    return c;
  };
  S.champs = [mk('Bran', 'tank'), mk('Ilse', 'healer'), mk('Wren', 'damage', 'Archer')];
  S.bench = [];
  S.formation = form;
  S.walker = S.champs.find(c => c.role === lead).name;
  startDungeon(1);
  R.map.grid.fill(1); // (open ground: no house stands in these scenes)
  const one = R.gobs[0];
  R.gobs = foes.map(([x, y], i) => ({ ...one, x, y, hx: x, hy: y, pack: i, threat: new Map() }));
  R.map.chests = [{ x: 20, y: 20 }]; // (something left to find: the battle goes on)
  if (walls) {
    const cols = Math.ceil(R.map.w / DCELL),
      rows = Math.ceil(R.map.h / DCELL),
      grid = new Uint8Array(cols * rows),
      open = (x0, y0, x1, y1) => {
        for (let r = y0 / DCELL; r < y1 / DCELL; r++)
          for (let c = x0 / DCELL; c < x1 / DCELL; c++) grid[r * cols + c] = 1;
      };
    open(270, 1200, 630, 1500);
    open(420, 1050, 480, 1200);
    open(420, 1050, 720, 1110);
    open(660, 900, 720, 1110);
    open(570, 600, 810, 900);
    Object.assign(R.map, {
      cols,
      rows,
      grid,
      doors: [],
      dcell: new Int16Array(cols * rows).fill(-1),
    });
  }
  const L = R.lead,
    all = [L, ...R.units.filter(u => u !== L)],
    seen = [],
    note = () => seen.push(all.map(u => [u.x, u.y]));
  for (const u of R.units) {
    u.x = 450 + u.slot.side - L.slot.side;
    u.y = 1400 + u.slot.depth - L.slot.depth;
  }
  let stuck = 0;
  note();
  for (const [way, secs] of walk) {
    let next = 0;
    for (let i = 0; i < Math.round(secs / dt); i++) {
      if (!way || way.chase) R.dest = null;
      else if (i * dt >= next - 1e-9) {
        next += 0.2;
        // (to: a place to walk to by itself, as a tap on the map does)
        if (way.to) !i && delveTap(...way.to);
        else delveTap(L.x + way[0] * 48, L.y + way[1] * 48);
      }
      if (way?.chase) L.y += way.chase * dt;
      raidStep(dt);
      if (R.units.some(u => !dWalk(u.x, u.y, true))) stuck++;
      note();
    }
  }
  return { seen, stuck, woke: R.gobs.filter(g => g.aggro).length };
}
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// How many times champion i set off from standing still.
const starts = (seen, i) => {
  const moved = seen.slice(1).map((p, k) => gap(p[i], seen[k][i]) > 0.02);
  return moved.filter((m, k) => m && !moved[k - 1]).length;
};
const run = (how, opts = {}) =>
  withGame({ seed: 'follow', ...opts }, async game => {
    await game.found(2);
    await how(o => game.evaluate(walkOut, o));
  });

module.exports = {
  'followers keep up with the leader in one easy walk, without stopping and starting': () =>
    run(async walk => {
      for (const lead of ['tank', 'healer']) {
        const { seen } = await walk({ lead, walk: [[UP, 5], [STAND, 3]] }); // prettier-ignore
        for (const i of [1, 2]) {
          eq(starts(seen, i), 1, `times follower ${i} set off behind a ${lead}`);
          const far = Math.max(...seen.map(p => gap(p[0], p[i])));
          // (Each lets the leader get a little way off before they follow.)
          ok(far < 135, `follower ${i} is never left behind (${far.toFixed(0)})`);
        }
      }
    }),

  'they do not all set off in the same instant, nor reach full speed at once': () =>
    run(async walk => {
      const { seen } = await walk({ walk: [[UP, 2]] }),
        off = i => seen.findIndex(p => gap(p[i], seen[0][i]) > 0.02),
        first = i => gap(seen[off(i)][i], seen[off(i) - 1][i]) * 60;
      ok(off(1) !== off(2) && off(1) > off(0) && off(2) > off(0), `steps: ${[0, 1, 2].map(off)}`);
      for (const i of [1, 2]) ok(first(i) < 30, `speed of the first step ${first(i).toFixed(0)}`);
    }),

  'nobody moves for a small step of the leader, and nobody fidgets once settled': () =>
    run(async walk => {
      const { seen } = await walk({
          walk: [[STAND, 1], [RIGHT, 0.15], [STAND, 2], [LEFT, 0.15], [STAND, 2]], // prettier-ignore
        }),
        end = seen[seen.length - 1];
      for (const i of [1, 2]) eq(end[i], seen[0][i], `follower ${i} stood still`);
      for (const lead of ['tank', 'healer']) {
        const { seen } = await walk({
            lead,
            walk: [[UP, 2], [RIGHT, 1], [DOWN, 1.5], [LEFT, 0.7], [STAND, 9]], // prettier-ignore
          }),
          calm = seen.slice(-5 * 60);
        for (const i of [0, 1, 2])
          ok(calm.every(p => gap(p[i], calm[0][i]) === 0), `${i} is still behind a ${lead}`); // prettier-ignore
      }
    }),

  'when the leader turns back they step out of the way, and let them through': () =>
    run(async walk => {
      for (const dt of [1 / 60, 0.05]) {
        const { seen } = await walk({ dt, walk: [[UP, 3], [DOWN, 4], [STAND, 3]] }); // prettier-ignore
        const close = Math.min(...seen.flatMap(p => [gap(p[0], p[1]), gap(p[0], p[2])]));
        ok(close > 15, `nobody is walked through at ${Math.round(1 / dt)} a second (${close.toFixed(1)})`); // prettier-ignore
        // Afterwards the healer is behind the leader again (who came down).
        const [L, H] = seen[seen.length - 1];
        ok(L[1] - H[1] > 25, `the healer is behind again (${(L[1] - H[1]).toFixed(0)})`);
      }
    }),

  'the steps a leader takes in a fight do not turn the formation round': () =>
    run(async walk => {
      const { seen } = await walk({ walk: [[UP, 3], [STAND, 2], [{ chase: 200 }, 0.6], [STAND, 6]] }), // prettier-ignore
        [L, H, A] = seen[seen.length - 1];
      ok(H[1] - L[1] > 20 && A[1] - L[1] > 20, `still behind the tank: ${[L, H, A].join(' ')}`);
    }),

  'they all come through a narrow, winding passage, never into a wall, at any frame rate': () =>
    run(async walk => {
      for (const lead of ['tank', 'healer'])
        for (const dt of [1 / 60, 0.05]) {
          const { seen, stuck } = await walk({
              lead,
              dt,
              walls: true,
              walk: [[{ to: [690, 700] }, 15], [STAND, 5]], // prettier-ignore
            }),
            at = `behind a ${lead} at ${Math.round(1 / dt)} a second`,
            end = seen[seen.length - 1];
          eq(stuck, 0, 'steps inside a wall ' + at);
          ok(end[0][1] < 710, 'the leader arrived');
          for (const i of [1, 2]) {
            ok(end[i][1] < 850 && gap(end[0], end[i]) < 100, `${i} came through ${at}: ${end[i]}`);
            const far = Math.max(...seen.map(p => gap(p[0], p[i])));
            ok(far < 150, `${i} kept up ${at} (${far.toFixed(0)})`);
          }
        }
    }),

  'they keep to the way the leader went, and wake nothing the formation would not': () =>
    run(async walk => {
      // Asleep outside each corner, and beside the way: out of sight of the leader and of a place
      // in the formation beside them (22 to each side), with a little to spare.
      const foes = [
          [450 - 162, 1300],
          [450 - 115, 1160 - 115],
          [570, 1160 - 162],
          [690 + 115, 1160 - 115],
          [690 + 162, 1240],
        ],
        way = [[UP, 3], [RIGHT, 3], [DOWN, 2], [STAND, 3]]; // prettier-ignore
      for (const dt of [1 / 60, 0.05]) {
        const { seen, woke } = await walk({ dt, foes, walk: way });
        eq(woke, 0, 'monsters woken');
        const path = seen.map(p => p[0]);
        for (const i of [1, 2]) {
          const out = Math.max(
            ...seen.slice(60).map(p => Math.min(...path.map(q => gap(p[i], q)))),
          );
          ok(out < 62, `${i} strays ${out.toFixed(0)} from the way`);
        }
      }
    }),

  'nobody is ever inside another, whatever the formation, the leader or the way': () =>
    run(async walk => {
      const way = [[UP, 2], [RIGHT, 1.5], [STAND, 1], [DOWN, 2], [LEFT, 0.4], [STAND, 2], [UP, 1], [RIGHT, 2], [STAND, 3]]; // prettier-ignore
      for (const form of ['ranks', 'wedge', 'arc'])
        for (const lead of ['tank', 'healer']) {
          const { seen } = await walk({ form, lead, walk: way }),
            close = Math.min(...seen.flatMap(p => [gap(p[0], p[1]), gap(p[0], p[2]), gap(p[1], p[2])])); // prettier-ignore
          ok(close > 14, `closest two in ${form} behind a ${lead}: ${close.toFixed(1)}`);
        }
    }),

  'when the leader stops, each comes to rest where they are, in their own time, and stays': () =>
    run(async walk => {
      for (const form of ['ranks', 'wedge', 'arc'])
        for (const lead of ['tank', 'healer']) {
          const { seen } = await walk({ form, lead, walk: [[UP, 3], [RIGHT, 2], [STAND, 8]] }), // prettier-ignore
            at = 5 * 60,
            moves = i => seen.slice(1).map((p, k) => gap(p[i], seen[k][i]) > 0.02),
            last = i => moves(i).lastIndexOf(true) + 1,
            said = `in ${form} behind a ${lead}`;
          for (const i of [1, 2]) {
            // No walking to a place in a formation: a step or two on, and that is all.
            const on = gap(seen[at][i], seen[seen.length - 1][i]);
            ok(on < 60, `follower ${i} went ${on.toFixed(0)} further ${said}`);
            ok(last(i) < at + 2.5 * 60, `follower ${i} stood after ${((last(i) - at) / 60).toFixed(2)}s ${said}`); // prettier-ignore
            // Once still they stay still. (Still walking as the leader stops counts as once.)
            eq(starts(seen.slice(at), i), 1, `times follower ${i} moved after the stop ${said}`);
          }
          ok(last(1) !== last(2), `they do not stop in the same step: ${last(1) - at} and ${last(2) - at} steps ${said}`); // prettier-ignore
        }
    }),

  'a leader who steps a little way has nobody walk further than they did': () =>
    run(async walk => {
      const { seen } = await walk({
          walk: [
            [UP, 3],
            [STAND, 3],
            [[0.7, -0.7], 0.5],
            [STAND, 4],
          ],
        }),
        from = seen[6 * 60],
        end = seen[seen.length - 1],
        led = gap(from[0], end[0]);
      for (const i of [1, 2])
        ok(gap(from[i], end[i]) <= led + 8, `follower ${i}: ${gap(from[i], end[i]).toFixed(0)} of ${led.toFixed(0)}`); // prettier-ignore
    }),

  'on a turn they keep to the side they are on, and find their own again on a straight': () =>
    run(async walk => {
      // The healer and the archer stand right and left behind the tank, who sets off to the right:
      // both are on the same side of that way, and neither crosses in front of the other.
      const { seen } = await walk({
          walk: [
            [STAND, 0.5],
            [RIGHT, 1.5],
            [RIGHT, 5],
          ],
        }),
        side = (p, i) => p[i][1] - p[0][1],
        soon = seen[2 * 60],
        end = seen[seen.length - 1];
      ok(side(soon, 1) > 5 && side(soon, 2) > 5, `both still below the way: ${side(soon, 1).toFixed(0)}, ${side(soon, 2).toFixed(0)}`); // prettier-ignore
      ok(side(end, 1) * side(end, 2) < 0, `one each side again: ${side(end, 1).toFixed(0)}, ${side(end, 2).toFixed(0)}`); // prettier-ignore
      for (const i of [1, 2]) ok(end[i][0] < end[0][0] - 25, `${i} is behind the tank`);
    }),

  // (The owner, 25 December 2026: "Followers should not move in the direction at the same exact
  // time as the main player.")
  'nobody copies the leader’s thumb: each sets off, and comes round to a turn, in their own time':
    () =>
      run(async walk => {
        const { seen } = await walk({ walk: [[STAND, 1], [UP, 3], [RIGHT, 3], [STAND, 2]] }), // prettier-ignore
          // Which way champion i goes at step k (over a twentieth of a second), or null: nowhere.
          way = (k, i) => {
            const [a, b] = [seen[k - 3][i], seen[k][i]];
            return gap(a, b) > 0.15 ? Math.atan2(b[1] - a[1], b[0] - a[0]) : null;
          },
          off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))),
          // Seconds after step `from` until `is` holds for champion i.
          after = (from, i, is) => {
            for (let k = from; k < seen.length; k++) if (is(k, i)) return (k - from) / 60;
            return Infinity;
          },
          go = 60,
          turn = 4 * 60,
          set = [1, 2].map(i => after(go, i, (k, j) => way(k, j) !== null)),
          // (Up is a quarter turn to the left of right: turned a sixth of the way is 15 degrees.)
          bent = [1, 2].map(i => after(turn, i, (k, j) => off(way(k, j) ?? -Math.PI / 2, -Math.PI / 2) > 0.26)), // prettier-ignore
          round = [1, 2].map(i => after(turn, i, (k, j) => off(way(k, j) ?? -Math.PI / 2, 0) < 0.26)); // prettier-ignore
        ok(after(go, 0, (k, j) => way(k, j) !== null) < 0.1, 'the leader goes at once');
        ok(Math.min(...set) > 0.3, `nobody else in the first moment: ${set.map(t => t.toFixed(2))} s`); // prettier-ignore
        ok(Math.abs(set[0] - set[1]) > 0.1, `nor the two of them together: ${set.map(t => t.toFixed(2))} s`); // prettier-ignore
        ok(Math.max(...set) < 1.2, 'and nobody dawdles');
        ok(Math.min(...bent) > 0.15, `a turn reaches nobody at once: ${bent.map(t => t.toFixed(2))} s`); // prettier-ignore
        ok(Math.abs(bent[0] - bent[1]) > 0.1, `nor the two of them together: ${bent.map(t => t.toFixed(2))} s`); // prettier-ignore
        // Each comes round in a curve of their own, not on the spot.
        ok(
          round.every((t, i) => t - bent[i] > 0.4 && t < 2.5),
          `seconds from beginning to turn to going the new way: ${round.map((t, i) => (t - bent[i]).toFixed(2))}`,
        );
      }),

  'they walk the same at 20 and at 60 pictures a second': () =>
    run(async walk => {
      for (const lead of ['tank', 'healer']) {
        const way = [[UP, 2], [RIGHT, 2], [UP, 1], [LEFT, 2], [STAND, 4]], // prettier-ignore
          slow = (await walk({ lead, dt: 0.05, walk: way })).seen,
          fast = (await walk({ lead, dt: 1 / 60, walk: way })).seen;
        for (let k = 0; k < slow.length; k += 5)
          for (const i of [0, 1, 2]) {
            const d = gap(slow[k][i], fast[k * 3][i]);
            // (At a turn a follower chooses a side, at one moment or another: for a second or so
            // the two walks are then a side's width apart, and close again.)
            ok(d < 40, `${i} behind a ${lead} is ${d.toFixed(1)} apart after ${k / 20}s`);
          }
      }
    }),
};
