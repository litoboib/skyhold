// Reads Stonebridge from the grey box (tools/greybox/) with every model loaded, so the game
// follows the owner's layout and models: run it again after moving a building or changing a
// model. Writes two files:
// - js/stonebridgesolids.js: where a champion cannot stand, because a building, stall, tree,
//   lamp or other solid thing is there;
// - js/stonebridgeplaces.js: which model stands where in the Great Square district (the game's
//   preview of the town draws them, scripts/townpacks.mjs makes the game's copies of them).
//
//   node scripts/stonebridgedata.mjs
//
// Every surface between a champion's knees and head height (above the ground where it stands)
// is laid flat onto a grid of 25 cm squares. Squares a champion cannot reach from the square
// (inside a building) are filled in, and each solid square is widened by one, so a champion's
// body (about 30 cm round its middle) keeps clear. A lane up the middle of every stair is kept
// open (its sides stay solid); water (the canal) is a rule in js/stonebridgeground.js, not part of this grid.
// The grid holds everything in the grey box; the game leaves out what it does not draw (drawnSolids
// in js/stonebridgeblock.js, from the places file), so nobody bumps into something they cannot see.
import { createRequire } from 'module';
import { writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import path from 'path';

const require = createRequire(import.meta.url),
  serve = require('./serve.js'),
  { chromium } = require('playwright'),
  root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  port = 8131,
  server = serve(port, true),
  browser = await chromium.launch(),
  page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', e => {
  console.error('grey box error:', e.message);
  process.exitCode = 1;
});
await page.goto(`http://localhost:${port}/tools/greybox/index.html?geometry`);
await page.waitForFunction(() => window.GREYBOX && GREYBOX.loading === 0, null, {
  timeout: 240000,
});
const grid = await page.evaluate(async () => {
  const { SB } = await import('/js/stonebridge.js'),
    { STAIRS, heightAt, inTown } = await import('/js/stonebridgeground.js'),
    CELL = 0.25,
    N = Math.ceil((SB.wall * 2) / CELL),
    LOW = 0.35, // knee height: anything lower (a step, a kerb) is walked over
    HIGH = 1.5, // a little over a champion's head (1.3)
    solid = new Uint8Array(N * N),
    cell = v => Math.floor((v + SB.wall) / CELL),
    mark = (i, j) => {
      if (i >= 0 && j >= 0 && i < N && j < N) solid[j * N + i] = 1;
    };
  // A flat outline: its edges (so a thin wall counts) and everything inside.
  function fill(pts) {
    for (let k = 0; k < pts.length; k++) {
      const [x0, z0] = pts[k],
        [x1, z1] = pts[(k + 1) % pts.length],
        n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (CELL / 2)) + 1;
      for (let s = 0; s <= n; s++)
        mark(cell(x0 + ((x1 - x0) * s) / n), cell(z0 + ((z1 - z0) * s) / n));
    }
    let i0 = Infinity,
      i1 = -Infinity,
      j0 = Infinity,
      j1 = -Infinity;
    for (const [x, z] of pts) {
      i0 = Math.min(i0, cell(x));
      i1 = Math.max(i1, cell(x));
      j0 = Math.min(j0, cell(z));
      j1 = Math.max(j1, cell(z));
    }
    for (let j = Math.max(0, j0); j <= Math.min(N - 1, j1); j++)
      for (let i = Math.max(0, i0); i <= Math.min(N - 1, i1); i++) {
        const x = (i + 0.5) * CELL - SB.wall,
          z = (j + 0.5) * CELL - SB.wall;
        let inside = false;
        for (let k = 0, m = pts.length - 1; k < pts.length; m = k++) {
          const [xa, za] = pts[k],
            [xb, zb] = pts[m];
          if (za > z !== zb > z && x < ((xb - xa) * (z - za)) / (zb - za) + xa) inside = !inside;
        }
        if (inside) mark(i, j);
      }
  }
  // Cut a triangle to the slab between two heights (each point [x, y, z]).
  function slab(tri, lo, hi) {
    let poly = tri;
    for (const [h, keepBelow] of [
      [lo, false],
      [hi, true],
    ]) {
      const out = [];
      for (let k = 0; k < poly.length; k++) {
        const a = poly[k],
          b = poly[(k + 1) % poly.length],
          ina = keepBelow ? a[1] <= h : a[1] >= h,
          inb = keepBelow ? b[1] <= h : b[1] >= h;
        if (ina) out.push(a);
        if (ina !== inb) {
          const t = (h - a[1]) / (b[1] - a[1]);
          out.push([a[0] + (b[0] - a[0]) * t, h, a[2] + (b[2] - a[2]) * t]);
        }
      }
      poly = out;
      if (!poly.length) break;
    }
    return poly;
  }
  const { scene, walker, figures } = GREYBOX,
    v = new THREE.Vector3(),
    shown = o => {
      if (figures.includes(o)) return false;
      for (let p = o; p; p = p.parent) if (!p.visible || p === walker.fig) return false;
      return true;
    };
  scene.updateMatrixWorld(true);
  let meshes = 0;
  scene.traverse(o => {
    if (!o.isMesh || !shown(o) || o.material.isMeshBasicMaterial) return;
    const pos = o.geometry.attributes.position,
      idx = o.geometry.index,
      count = idx ? idx.count : pos.count,
      w = [];
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld);
      w.push([v.x, v.y, v.z]);
    }
    let used = false;
    for (let k = 0; k + 2 < count; k += 3) {
      const tri = [0, 1, 2].map(n => w[idx ? idx.getX(k + n) : k + n]),
        cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3,
        cz = (tri[0][2] + tri[1][2] + tri[2][2]) / 3;
      if (!inTown(cx, cz)) continue;
      const g = heightAt(cx, cz),
        poly = slab(tri, g + LOW, g + HIGH);
      if (poly.length < 2) continue;
      fill(poly.map(p => [p[0], p[2]]));
      used = true;
    }
    if (used) meshes++;
  });
  // A stair's model is a solid block with steps cut into it, not quite the even slope a
  // champion walks (heightAt): keep a lane up the middle of every stair open, its sides solid.
  for (const st of STAIRS)
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) * CELL - SB.wall,
          z = (j + 0.5) * CELL - SB.wall,
          px = x - st.x,
          pz = z - st.z,
          along = px * st.dx + pz * st.dz,
          across = px * -st.dz + pz * st.dx;
        if (along >= -0.5 && along <= st.len + 0.5 && Math.abs(across) <= st.width / 2 - 0.3)
          solid[j * N + i] = 0;
      }
  // Fill what cannot be reached from the square (the insides of buildings).
  const open = (i, j) =>
      !solid[j * N + i] && inTown((i + 0.5) * CELL - SB.wall, (j + 0.5) * CELL - SB.wall),
    seen = new Uint8Array(N * N),
    todo = [[cell(0), cell(10)]];
  seen[todo[0][1] * N + todo[0][0]] = 1;
  while (todo.length) {
    const [i, j] = todo.pop();
    for (const [a, b] of [
      [i + 1, j],
      [i - 1, j],
      [i, j + 1],
      [i, j - 1],
    ])
      if (a >= 0 && b >= 0 && a < N && b < N && !seen[b * N + a] && open(a, b)) {
        seen[b * N + a] = 1;
        todo.push([a, b]);
      }
  }
  const out = new Uint8Array(N * N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++)
      if (!seen[j * N + i])
        for (const [a, b] of [
          [i, j],
          [i + 1, j],
          [i - 1, j],
          [i, j + 1],
          [i, j - 1],
        ])
          if (a >= 0 && b >= 0 && a < N && b < N) out[b * N + a] = 1;
  // Runs along each row in turn, open first: lengths alternate open, solid, open...
  const runs = [];
  let cur = 0,
    len = 0;
  for (let k = 0; k < N * N; k++)
    if (out[k] === cur) len++;
    else {
      runs.push(len);
      cur = out[k];
      len = 1;
    }
  runs.push(len);
  let blocked = 0;
  for (const b of out) blocked += b;
  return { N, CELL, runs: runs.map(r => r.toString(36)).join(' '), meshes, blocked };
});
// Every model standing in the Great Square district: its name and where (the matrix from the
// model's own space to the town's, its last row left out).
const places = await page.evaluate(async R => {
  // The grey box also draws the future College rise. The playable streets beneath
  // that rise are still level. Keep the building's local foot offset in either view.
  const { LEVELS } = await import('/js/stonebridge.js');
  const { STAIRS, inLevel } = await import('/js/stonebridgeground.js');
  function lift(x, z) {
    const levels = LEVELS.filter(l => inLevel(l, x, z));
    return (levels.find(l => l.drawn)?.height ?? 0) - (levels[0]?.height ?? 0);
  }
  // Houses, lamps and trees stand a little further out than the named buildings: the last row of
  // houses closes the edge of the drawn ground (58), so the town does not end in bare cobbles.
  const EDGE =
    /^(house-|lamp|tree-|flower-b|trough|pennants|crystal-lamp|wall-lamp|picket|barrel$|cat-bench|baskets|potted-shrub|wood-shed|goods-cart|rowing-boat|rose-gate|sack|ladder|flat-rock|tall-rock|milestone|mooring-post)/;
  const keep = [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14],
    r4 = v => Math.round(v * 1e4) / 1e4,
    // A stair to a level the game does not draw is left out with it (stairThere).
    waits = STAIRS.filter(s => s.to && !s.to.drawn),
    onWaiting = m =>
      waits.some(
        s => Math.hypot(m[12] - s.x - (s.dx * s.len) / 2, m[14] - s.z - (s.dz * s.len) / 2) < 1,
      ),
    placed = GREYBOX.placed()
      .filter(([n, m]) => !(/^stair-/.test(n) && onWaiting(m)))
      .filter(([n, m]) => Math.hypot(m[12], m[14]) < (EDGE.test(n) ? R + 5 : R))
      .map(([n, m]) => {
        const dy = EDGE.test(n) || n === 'bench' ? lift(m[12], m[14]) : 0;
        return [n, ...keep.map(i => r4(m[i] + (i === 13 ? dy : 0)))];
      })
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[10] - b[10] || a[12] - b[12])),
    used = [...new Set(placed.map(p => p[0]))].sort(),
    models = Object.fromEntries(
      used.map(n => [n, { box: GREYBOX.models[n].box.map(r4), tint: r4(GREYBOX.models[n].tint) }]),
    );
  // The building lots, in plot order: middle (x, z), turn, width and depth.
  const lots = GREYBOX.lots.map(l => [l.x, l.z, l.turn, l.w, l.d].map(r4));
  return { models, placed, lots };
}, 52);
await browser.close();
server.close();
const prettier = await import('prettier'),
  placesFile = path.join(root, 'js/stonebridgeplaces.js');
writeFileSync(
  placesFile,
  await prettier.format(
    `// Which model stands where in Stonebridge's Great Square district (within 52 of the middle),
// made by scripts/stonebridgedata.mjs from the grey box: do not edit by hand, run that again.
// models: each model's box as loaded (min x, y, z, max x, y, z) and its tint (a colour scale);
// placed: [model, then the matrix from the model's own space to the town's, by columns, its
// last row (0, 0, 0, 1) left out]; lots: the building lots in plot order, each [x, z, turn,
// width, depth] (its front, +z before the turn, faces the square).
/** @type {{ models: Record<string, { box: number[], tint: number }>, placed: [string, ...number[]][], lots: number[][] }} */
export const PLACES = ${JSON.stringify(places)};
`,
    { ...(await prettier.resolveConfig(placesFile)), filepath: placesFile },
  ),
);
console.log(
  `${places.placed.length} models placed in the Great Square district (${Object.keys(places.models).length} kinds); wrote js/stonebridgeplaces.js`,
);
const file = path.join(root, 'js/stonebridgesolids.js');
writeFileSync(
  file,
  `// Where in Stonebridge a champion cannot stand (buildings, stalls, trees, lamps...), made by
// scripts/stonebridgedata.mjs from the grey box: do not edit by hand, run that again.
// A grid of ${grid.N} by ${grid.N} squares, ${grid.CELL} across, from the north-west corner of the
// town wall (-${88}, -${88}), row by row (north to south, each west to east), as run lengths in
// base 36 that alternate open, solid, open...
export const SOLIDS = {
  cell: ${grid.CELL},
  size: ${grid.N},
  runs: '${grid.runs}',
};
`,
);
console.log(
  `${grid.meshes} solid shapes, ${((grid.blocked / grid.N ** 2) * 100).toFixed(1)}% of the grid blocked; wrote js/stonebridgesolids.js (${(grid.runs.length / 1024).toFixed(0)} KB)`,
);
