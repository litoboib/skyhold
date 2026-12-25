// Steering by the stick in Stonebridge (steer(), js/stonebridgewalk.js): a champion slips round lamps,
// benches and carts instead of catching on them, without shaking; buildings stop them as before.
const { withGame, eq, ok } = require('./lib');

// Pushes the stick one way from each start for four seconds. Counted: those that end held still by
// something small, those that go back and forth, and those that end somewhere they may not be.
// (4.5 units a second: SQV.speed, js/square3d.js.) steered: by steer(), else by walk() alone, as it was before.
function pushes([fps, steered]) {
  const out = { pushes: 0, caught: 0, shaken: 0, wrong: 0 },
    pace = 4.5 / fps;
  const push = (x, z, turn) => {
    if (blocked(x, z)) return;
    out.pushes++;
    const ux = Math.sin(turn),
      uz = Math.cos(turn);
    let slip = null,
      last = null,
      back = 0,
      still = 0;
    for (let f = 0; f < 4 * fps; f++) {
      const p = steered
          ? steer(x, z, ux * pace, uz * pace, slip)
          : walk(x, z, ux * pace, uz * pace),
        dx = p.x - x,
        dz = p.z - z,
        d = Math.hypot(dx, dz);
      slip = p.slip;
      if (blocked(p.x, p.z) || d > pace + 1e-6) out.wrong++;
      still = d < 1e-3 ? still + 1 : 0;
      if (d > 1e-4) {
        if (last && (dx * last[0] + dz * last[1]) / d < -0.3) back++;
        last = [dx / d, dz / d];
      }
      x = p.x;
      z = p.z;
    }
    if (back > 1) out.shaken++;
    if (still < fps / 2) return;
    let on = 0;
    while (on < 0.4 && !blocked(x + ux * on, z + uz * on)) on += 0.05;
    if (on < 0.4 && smallAt(x + ux * on, z + uz * on)) out.caught++;
  };
  // Along each street out of the square, both ways, a little to either side and at a slant.
  for (const s of SB.streets)
    for (let r = 3; r < 57; r += 3)
      for (const aside of [-0.9, 0, 0.9])
        for (const turn of [0, Math.PI])
          for (const slant of [-0.35, 0, 0.35]) {
            const [x, z] = at(s.deg, r),
              way = Math.PI - (s.deg * Math.PI) / 180;
            push(x + Math.cos(way) * aside, z - Math.sin(way) * aside, way + turn + slant);
          }
  return out;
}

module.exports = {
  'the stick slips a champion round small things, without shaking, at any frame rate': () =>
    withGame(async g => {
      for (const fps of [20, 30, 60]) {
        const was = await g.evaluate(pushes, [fps, false]),
          now = await g.evaluate(pushes, [fps, true]);
        ok(was.caught > 50, `${fps} a second: walk() alone catches (${JSON.stringify(was)})`);
        ok(now.caught < was.caught * 0.65, `${fps}: ${now.caught} of ${was.caught} still catch`);
        eq([now.shaken, now.wrong], [0, 0], `${fps} a second: shaken, somewhere they may not be`);
      }
    }),
  'pushed straight at a building, a champion stops as before and does not run along it': () =>
    withGame(async g => {
      const out = await g.evaluate(() => {
        const moved = [];
        let faces = 0,
          lamps = 0;
        for (const [name, ...m] of PLACES.placed) {
          if (!/^(house|bank|inn|tavern|town-hall|terrace-wall|blacksmith)/.test(name)) continue;
          const { corners, mid } = outline(name, m);
          corners.forEach((a, i) => {
            const b = corners[(i + 1) % 4],
              face = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
              d = Math.hypot(face[0] - mid[0], face[1] - mid[1]),
              ux = (mid[0] - face[0]) / d,
              uz = (mid[1] - face[1]) / d,
              from = [face[0] - ux * 1.5, face[1] - uz * 1.5];
            if (blocked(...from)) return;
            // (A lamp or the like in between: they rightly go round that first, not straight on.)
            let on = 0;
            while (on < 1.5 && !blocked(from[0] + ux * on, from[1] + uz * on)) on += 0.05;
            if (smallAt(from[0] + ux * on, from[1] + uz * on)) return void lamps++;
            faces++;
            let s = { x: from[0], z: from[1], slip: null },
              w = s;
            for (let f = 0; f < 120; f++) {
              s = steer(s.x, s.z, ux * 0.075, uz * 0.075, s.slip);
              w = walk(w.x, w.z, ux * 0.075, uz * 0.075);
            }
            if (Math.hypot(s.x - w.x, s.z - w.z) > 0.01) moved.push([name, i, s.x, s.z]);
          });
        }
        return { faces: faces > 100, few: lamps < faces / 10, moved, n: [faces, lamps] };
      });
      const { n, ...rest } = out;
      eq(rest, { faces: true, few: true, moved: [] }, `where they stop (${n})`);
    }),
};
