// The small growing things on Stonebridge's ground: grass tufts and wildflowers, mossy stones, and the
// damp at the foot of the walls. The town is looked after, so they keep to its edges. Where each is, worked out by rule from the town's own data (the houses'
// outlines, the lanes, the town wall, the lamps), so every street gets its share and a house that
// moves takes its grass with it. No pictures here (js/square3dclutter.js draws the grass and stones,
// js/square3dground.js the damp), and nothing here blocks walking.

import { PLACES } from './stonebridgeplaces.js';
import { SB, ROWS, CARTS, angle, at, bearing, curtain } from './stonebridge.js';
import { LANES, RING_ROAD, laneLine } from './stonebridgelanes.js';
import { DRAWN, STAIRS, heightAt, stairThere } from './stonebridgeground.js';
import { BANKS, GARDENS, SIGNPOSTS, bankWide } from './stonebridgetrim.js';
import { HUNG, SMALL, outline } from './stonebridgespots.js';

/**
 * Where people go in and out, or are served, along a model's front: from and to, as units from its
 * middle (to the right of it, seen from the street). Nothing grows there. The rest: in the middle.
 */
const DOORS = /** @type {Record<string, [number, number]>} */ ({
  'house-a': [-0.95, 0.65],
  'house-a-far': [-0.95, 0.65],
  'house-c': [-0.9, 2.4], // the shop's counter
  'house-e': [-0.65, 2.3], // the foot of its outside stair
  inn: [-1.3, 1.3],
  bank: [-2.2, 2.2],
  tavern: [-3.8, 1.5], // and the tables beside it
  blacksmith: [-3.5, 3.5],
  apothecary: [-1.3, 0.8],
  'budget-inn': [-3.4, 0.6],
  'explorers-guild': [-2.3, 0.6],
  'town-hall': [-2, 2],
});
const STEP = 1.75; // how far out from a door it stays clear

/** A box on the ground: its middle, the way its side (ux, uz) runs, half its width and its depth.
 * @typedef {{ name: string, x: number, z: number, ux: number, uz: number, hw: number, hd: number }} Plot
 */
const plot = (
  /** @type {string} */ name,
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ turn,
  /** @type {number} */ w,
  /** @type {number} */ d,
) => ({ name, x, z, ux: Math.cos(turn), uz: -Math.sin(turn), hw: w / 2, hd: d / 2 });
/** How far a point is outside a box (below 0: in it). @param {Plot} b */
function outside(b, /** @type {number} */ x, /** @type {number} */ z) {
  const dx = x - b.x,
    dz = z - b.z;
  // (nothing here is as wide as that: far away is all one needs to know)
  if (dx > 14 || dx < -14 || dz > 14 || dz < -14) return Infinity;
  return Math.max(Math.abs(dx * b.ux + dz * b.uz) - b.hw, Math.abs(dz * b.ux - dx * b.uz) - b.hd);
}

// The roads, by squares of the town 4 wide: each square lists the stretches within LOOK of it.
const LOOK = 3,
  cell = (/** @type {number} */ x, /** @type {number} */ z) =>
    Math.floor(x / 4) * 1000 + Math.floor(z / 4);
/** @typedef {{ x: number, z: number, dx: number, dz: number, half: number, lane: boolean }} Road */
function roadMap() {
  const out = /** @type {Map<number, Road[]>} */ (new Map()),
    lay = (/** @type {number[][]} */ line, /** @type {number} */ half, lane = false) => {
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1],
          [bx, bz] = line[i],
          road = { x: ax, z: az, dx: bx - ax, dz: bz - az, half, lane },
          far = LOOK + half;
        for (let x = Math.min(ax, bx) - far; x < Math.max(ax, bx) + far + 4; x += 4)
          for (let z = Math.min(az, bz) - far; z < Math.max(az, bz) + far + 4; z += 4) {
            const k = cell(x, z);
            if (!out.has(k)) out.set(k, []);
            out.get(k)?.push(road);
          }
      }
    };
  lay([...RING_ROAD, RING_ROAD[0]], SB.street / 2);
  for (const { deg } of SB.streets) lay([at(deg, 0), at(deg, DRAWN[0].r)], SB.street / 2);
  for (const l of LANES) lay(laneLine(l.points), l.width / 2, true);
  return out;
}

/** Everything the rules go by. Worked out once. @type {ReturnType<typeof survey> | null} */
let town = null;
const known = () => (town ||= survey());
function survey() {
  const walls = /** @type {Plot[]} */ ([]),
    keep = /** @type {Plot[]} */ ([]), // (nothing grows in these)
    feet = /** @type {[number, number, number][]} */ ([]); // lamps and trees: [x, z, how far out]
  for (const [name, ...m] of PLACES.placed) {
    const { corners, mid } = outline(name, m),
      [a, b, , d] = corners,
      w = Math.hypot(b[0] - a[0], b[1] - a[1]),
      box = plot(
        name,
        ...mid,
        Math.atan2(a[1] - b[1], b[0] - a[0]),
        w,
        Math.hypot(d[0] - a[0], d[1] - a[1]),
      );
    if (name === 'lamp') feet.push([m[9], m[11], 0.36]);
    else if (name === 'tree-cypress') feet.push([...mid, 0.5]);
    else if (name === 'tree-square') feet.push([...mid, 1.15]);
    else if (name === 'lantern-post')
      feet.push([mid[0] + 0.165 * m[0], mid[1] + 0.165 * m[2], 0.2]);
    else if (name === 'broken-fence')
      for (const s of [-1, 0.1, 0.9])
        feet.push([mid[0] + s * box.ux * box.hw, mid[1] + s * box.uz * box.hw, 0.18]);
    else if (/^(market-stall|bench|notice-board|fountain|stair)/.test(name)) {
      keep.push({ ...box, hw: box.hw + 0.3, hd: box.hd + (name === 'bench' ? 0.5 : 1.2) });
    } else if (name === 'pennants')
      for (const s of [-1, 1])
        feet.push([mid[0] + s * box.ux * box.hw, mid[1] + s * box.uz * box.hw, 0.25]);
    // (a crystal lamp's foot is at the left of its model, its lantern at the right)
    else if (name === 'crystal-lamp')
      feet.push([mid[0] - 0.5 * box.ux * box.hw, mid[1] - 0.5 * box.uz * box.hw, 0.5]);
    else if (HUNG.test(name) || /^(picket|rose-gate)$/.test(name)) continue;
    else if (SMALL.test(name)) keep.push({ ...box, hw: box.hw + 0.1, hd: box.hd + 0.25 });
    else if (name !== 'terrace-wall') walls.push(box);
  }
  for (const [x, z, turn, k] of ROWS) walls.push(plot('house-a', x, z, turn, 0.642 * k, 0.802 * k));
  for (const b of walls) {
    const [from, to] = DOORS[b.name] || [-0.7, 0.7],
      u = (from + to) / 2,
      v = b.hd + STEP / 2 - 0.2;
    keep.push({
      ...b,
      x: b.x + u * b.ux - v * b.uz,
      z: b.z + u * b.uz + v * b.ux,
      hw: (to - from) / 2,
      hd: STEP / 2 + 0.2,
    });
  }
  const lots = PLACES.lots.map(([x, z, turn, w, d]) => plot('lot', x, z, turn, w, d));
  for (const b of lots) keep.push({ ...b, hw: b.hw + 0.12, hd: b.hd + 0.12 });
  for (const [x, z, turn, w, d] of GARDENS) keep.push(plot('garden', x, z, turn, w + 0.2, d + 0.2));
  for (const [x, z, turn] of CARTS) keep.push(plot('cart', x, z, turn, 2, 3.4));
  for (const s of STAIRS)
    if (stairThere(s))
      keep.push({
        name: 'stair',
        x: s.x + (s.dx * s.len) / 2,
        z: s.z + (s.dz * s.len) / 2,
        ux: -s.dz,
        uz: s.dx,
        hw: s.width / 2 + 0.5,
        hd: s.len / 2 + 0.8,
      });
  for (const [x, z] of SIGNPOSTS) feet.push([x, z, 0.2]);
  return {
    walls,
    keep,
    feet,
    lots,
    lanes: LANES.map(l => ({ half: l.width / 2, line: laneLine(l.points) })),
    roads: roadMap(),
  };
}

// How far a point is from the nearest of a cell's stretches of road, less half its width.
function offRoad(/** @type {number} */ x, /** @type {number} */ z, /** @type {boolean} */ lane) {
  let least = LOOK;
  for (const r of known().roads.get(cell(x, z)) || []) {
    if (r.lane !== lane) continue;
    const px = x - r.x,
      pz = z - r.z,
      t = Math.max(0, Math.min(1, (px * r.dx + pz * r.dz) / (r.dx * r.dx + r.dz * r.dz || 1)));
    least = Math.min(least, Math.hypot(r.dx * t - px, r.dz * t - pz) - r.half);
  }
  return least;
}
/** How far a point is from the edge of the nearest street or the ring road (below 0: on it; LOOK:
 * that far or more). */
const offStreet = (/** @type {number} */ x, /** @type {number} */ z) => offRoad(x, z, false);
/** The same for the nearest back lane. */
const offLane = (/** @type {number} */ x, /** @type {number} */ z) => offRoad(x, z, true);
/** How far a point is outside the nearest building. */
const offWall = (/** @type {number} */ x, /** @type {number} */ z) =>
  known().walls.reduce((least, b) => Math.min(least, outside(b, x, z)), Infinity);
// The Great Square is swept; past the town wall's foot there is nothing.
const SWEPT = SB.square - 1.2,
  FOOT = DRAWN[0].r - 0.35;
/**
 * Whether something small may lie at a point: off every way, door, lot, stair, garden and stall,
 * not over the edge of a level, nor on the terrace's grass banks. room: how much of it lies round
 * the point.
 */
function free(/** @type {number} */ x, /** @type {number} */ z, room = 0.1) {
  const r = Math.hypot(x, z);
  if (r < SWEPT || r > FOOT) return false;
  if (known().keep.some(b => outside(b, x, z) < room)) return false;
  if (offStreet(x, z) < room || offLane(x, z) < room) return false;
  const y = heightAt(x, z);
  for (const [a, b] of [
    [0.3, 0],
    [-0.3, 0],
    [0, 0.3],
    [0, -0.3],
  ])
    if (Math.abs(heightAt(x + a, z + b) - y) > 0.05) return false;
  for (const b of BANKS) {
    const [ux, uz] = at(b.deg, 1),
      [nx, nz] = at(b.deg + 90 * b.side, 1),
      along = x * ux + z * uz,
      down = x * nx + z * nz;
    if (along > 0 && down > -0.4 && b.runs.some(q => down < bankWide(q, along) + 0.1)) return false;
  }
  return true;
}
// How thick things grow, 0 to about 1.2: swept round the square, trodden along the streets, wild in
// the back lanes and by the town wall.
function wild(/** @type {number} */ x, /** @type {number} */ z) {
  const r = Math.hypot(x, z);
  if (r < SB.square + 3) return 0.25;
  if (r > DRAWN[0].r - 6) return 1.2;
  const street = offStreet(x, z);
  if (street > 2.4) return 1;
  return offLane(x, z) < 1.2 ? 0.9 : 0.35;
}
// Patches: thick here, bare there (0 to 1), the same on both sides of a corner.
const patch = (/** @type {number} */ x, /** @type {number} */ z) =>
  0.5 + 0.27 * Math.sin(1.25 * x + 0.6 * z + 2) + 0.23 * Math.sin(1.55 * z - 0.7 * x);
const roller = (/** @type {number} */ seed) => () =>
  (seed = (seed * 16807) % 2147483647) / 2147483647;

/**
 * The feet of the walls, as stretches [x, z, x, z, bare] with the open ground on the right hand seen
 * from above: every building's four sides, and the town wall between its gates. bare: how far the
 * wall itself stands back from there, under its eaves.
 * @returns {[number, number, number, number, number][]}
 */
export function wallFeet() {
  const out = /** @type {[number, number, number, number, number][]} */ ([]);
  for (const b of known().walls) {
    const bare = /^house-[ace]/.test(b.name) ? 0.35 : 0.15,
      c = [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [1, -1],
      ].map(([u, v]) => [
        b.x + u * b.hw * b.ux - v * b.hd * b.uz,
        b.z + u * b.hw * b.uz + v * b.hd * b.ux,
      ]);
    c.forEach(([x, z], i) => {
      const [x1, z1] = c[(i + 1) % 4];
      out.push([x, z, x1, z1, bare]);
    });
  }
  for (const s of curtain())
    if (!s.gate) out.push([...at(s.deg - s.span / 2, FOOT), ...at(s.deg + s.span / 2, FOOT), 0]);
  return out;
}

/** Whether a tuft is in flower, by its own number. */
export const blooms = (/** @type {number} */ own) => own < 1 / 8;
/**
 * Every tuft of grass, one in eight in flower (blooms): [x, z, size, turn, a number of its own from 0 to 1].
 * @returns {[number, number, number, number, number][]}
 */
export function weedSpots() {
  const rand = roller(5209),
    out = /** @type {[number, number, number, number, number][]} */ ([]),
    grow = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ size) => {
      const turn = rand() * 2 * Math.PI,
        own = rand();
      if (offWall(x, z) > -0.36 && free(x, z)) out.push([x, z, size, turn, own]);
    };
  for (const [x0, z0, x1, z1, bare] of wallFeet()) {
    const len = Math.hypot(x1 - x0, z1 - z0),
      ux = (x1 - x0) / len,
      uz = (z1 - z0) / len;
    for (let s = -0.1; s < len + 0.1; s += 0.1 + rand() * 0.12) {
      const x = x0 + ux * s,
        z = z0 + uz * s,
        thick = patch(x, z) * wild(x, z);
      if (rand() > 0.12 + 1.05 * thick) continue;
      // Right at the wall, a thick patch reaching out a little.
      const off = 0.05 - bare + (0.15 + 0.5 * thick) * rand() ** 2;
      grow(x - uz * off, z + ux * off, 0.55 + 0.4 * thick + 0.35 * rand());
    }
  }
  const { feet, lots, lanes } = known();
  for (const [x, z, r] of feet) {
    const n = Math.round((2 + 7 * r) * (0.6 + 0.5 * wild(x, z)));
    for (let i = 0; i < n; i++) {
      const a = ((i + rand() * 0.8) / n) * 2 * Math.PI,
        far = r * (0.9 + 0.35 * rand());
      grow(x + Math.sin(a) * far, z + Math.cos(a) * far, 0.5 + 0.35 * rand());
    }
  }
  // Tufts outside the lots' edges and along the lanes.
  for (const b of lots)
    for (let i = 0; i < 46; i++) {
      const long = rand() < 0.5,
        u = long ? rand() * 2 - 1 : rand() < 0.5 ? -1 : 1,
        v = long ? (rand() < 0.5 ? -1 : 1) : rand() * 2 - 1,
        far = 0.25 + 0.3 * rand(),
        a = u * (b.hw + far),
        c = v * (b.hd + far),
        x = b.x + a * b.ux - c * b.uz,
        z = b.z + a * b.uz + c * b.ux;
      if (rand() < 1.3 * patch(x, z)) grow(x, z, 0.5 + 0.4 * rand());
    }
  for (const { half, line } of lanes)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        len = Math.hypot(line[i][0] - ax, line[i][1] - az),
        ux = (line[i][0] - ax) / len,
        uz = (line[i][1] - az) / len;
      for (let s = rand() * 0.2; s < len; s += 0.2 + rand() * 0.2)
        for (const side of [-1, 1]) {
          const x = ax + ux * s,
            z = az + uz * s,
            off = side * (half + 0.12 + 0.4 * rand() ** 2);
          if (rand() < 0.8 * patch(x - side, z + side) - 0.3)
            grow(x - uz * off, z + ux * off, 0.5 + 0.45 * rand());
        }
    }
  return out;
}

/**
 * Every mossy stone, low enough to step over: [x, z, turn, lean, size]. In ones and twos at the
 * corners of buildings and along the town wall, more on the river's side. A stone never lies
 * more than a hand into the outline of a building (its eaves reach out further than its wall).
 * @returns {[number, number, number, number, number][]}
 */
export function stoneSpots() {
  const rand = roller(90137),
    out = /** @type {[number, number, number, number, number][]} */ ([]),
    lay = (/** @type {number} */ x, /** @type {number} */ z, /** @type {number} */ size) => {
      const turn = rand() * 2 * Math.PI,
        lean = (rand() - 0.5) * 0.7;
      if (offWall(x, z) < 0.62 * size - 0.2 || !free(x, z, size / 2)) return;
      if (known().feet.some(([a, b, r]) => Math.hypot(a - x, b - z) < size / 2 + r)) return;
      if (out.some(o => Math.hypot(o[0] - x, o[1] - z) < 0.42 * (o[4] + size))) return;
      out.push([x, z, turn, lean, size]);
    };
  for (const [x0, z0, x1, z1] of wallFeet()) {
    const len = Math.hypot(x1 - x0, z1 - z0),
      ux = (x1 - x0) / len,
      uz = (z1 - z0) / len,
      some = (/** @type {number} */ s, /** @type {number} */ n) => {
        for (let i = 0; i < n; i++) {
          const size = i ? 0.17 + 0.15 * rand() : 0.32 + 0.22 * rand(),
            along = s + (i ? (i % 2 ? 1 : -1) * (0.3 + 0.12 * rand()) : 0),
            off = Math.max(0.02, 0.63 * size - 0.18) + (i ? 0.12 * rand() : 0);
          lay(x0 + ux * along - uz * off, z0 + uz * along + ux * off, size);
        }
      };
    // (the River Gate's side: by its bearing)
    const river = angle(bearing(x0, z0), 88) < 24 && Math.hypot(x0, z0) > SB.ring ? 2 : 1;
    if (Math.hypot(x0, z0) > FOOT - 0.01) {
      // The town wall has no corners.
      for (let s = 0.5 + rand() * 2; s < len - 0.3; s += 1.6 + rand() * 2.6)
        if (rand() < 0.4 * river) some(s, 1 + Math.floor(rand() * 2));
    } else if (rand() < 0.2 * river * wild(x0, z0))
      some(0.1 + 0.25 * rand(), 1 + Math.floor(rand() * 2.4));
  }
  return out;
}
/** A stone's place as the town's models have theirs (PLACES): sunk a quarter into the ground.
 * @param {number[]} spot */
export function stonePlace([x, z, turn, lean, size]) {
  const b = PLACES.models['mossy-stone'].box,
    k = size / (b[3] - b[0]),
    [c, s, p, q] = [Math.cos(turn), Math.sin(turn), Math.cos(lean), Math.sin(lean)],
    m = [c * p * k, q * k, -s * p * k, -c * q * k, p * k, s * q * k, s * k, 0, c * k],
    [mx, my, mz] = [(b[0] + b[3]) / 2, b[1], (b[2] + b[5]) / 2];
  return [
    ...m,
    x - m[0] * mx - m[3] * my - m[6] * mz,
    heightAt(x, z) - size / 4 - m[1] * mx - m[4] * my - m[7] * mz,
    z - m[2] * mx - m[5] * my - m[8] * mz,
  ];
}
