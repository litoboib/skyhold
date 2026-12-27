// The goblin town's ruined houses are solid (the owner, 25 December 2026): nobody walks through
// one, and no arrow or spell flies through. The town gets the same grid of open and closed cells a
// dungeon's halls have (js/delve.js), with every cell whose middle lies in a house closed; walking
// round them, lines of sight and where monsters may stand all follow from it. So are the town hall
// and the warchief's throne, banners and drums before it (the owner, 27 December 2026).
import { DCELL } from './delvewalk.js';

/** Whether the spot (x, y) lies in house h (a rectangle round its middle, turned by h.rot). */
export function inHouse(/** @type {any} */ h, /** @type {number} */ x, /** @type {number} */ y) {
  const dx = x - h.x,
    dy = y - h.y,
    c = Math.cos(h.rot || 0),
    s = Math.sin(h.rot || 0);
  return Math.abs(dx * c + dy * s) <= h.w / 2 && Math.abs(dy * c - dx * s) <= h.h / 2;
}
/** The town hall north of camp k (the last), and what stands before it, each with the ground it
 * takes. js/goblinprops.js, js/delve3dtown.js and js/raidscenery.js draw them there.
 * @param {{ x: number, y: number }} k */
export const townHall = k =>
  /** @type {[string, number, number, number, number][]} */ ([
    ['hall', 0, -175, 260, 110],
    ['throne', 0, -118, 92, 72],
    ['banner', -105, -128, 102, 36],
    ['banner', 105, -128, 102, 36],
    ['drum', -75, -86, 40, 40],
    ['drum', 75, -86, 40, 40],
  ]).map(([what, x, y, w, h]) => ({ what, x: k.x + x, y: k.y + y, w, h }));
const ROAD = 50; // how far from the middle of the road a house's nearest corner keeps
/** How far spot p is from the stretch a to b, and which way lies away from it. */
function off(/** @type {any} */ p, /** @type {any} */ a, /** @type {any} */ b) {
  const vx = b.x - a.x,
    vy = b.y - a.y,
    k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy || 1))),
    dx = p.x - (a.x + vx * k),
    dy = p.y - (a.y + vy * k),
    d = Math.hypot(dx, dy);
  // (Standing on the road itself: aside, to the right of its way.)
  return d > 0.01 ? { d, x: dx / d, y: dy / d } : { d, x: -vy / Math.hypot(vx, vy), y: 0 };
}
/** Moves the houses that stand on the road aside, with their fires, rubble and hoard: the road
 * from camp to camp stays free. @param {any} map */
export function clearRoad(map) {
  for (const h of map.houses)
    for (let i = 1; i < map.road.length; i++) {
      const o = off(h, map.road[i - 1], map.road[i]),
        need = Math.hypot(h.w, h.h) / 2 + ROAD - o.d;
      if (need <= 0) continue;
      // Sideways only, and never off the map: north and south is where the next camp is.
      const to = Math.max(60, Math.min(map.w - 60, h.x + Math.sign(o.x || 1) * need)),
        dx = to - h.x,
        by = (/** @type {any} */ p) =>
          Math.abs(p.x - h.x) <= h.w * 0.8 + 1 && Math.abs(p.y - h.y) <= h.h * 0.8 + 17;
      for (const p of [...map.fires, ...map.rubble, ...map.chests].filter(by)) p.x += dx;
      h.x = to;
    }
  return map;
}
/** Gives the open town `map` its walls: the grid, with the cells of its houses and its hall closed. A spot in `keep`
 * (the camps, the chests) stays open whatever stands there. @param {any} map */
export function townWalls(map) {
  clearRoad(map);
  const cols = Math.ceil(map.w / DCELL),
    rows = Math.ceil(map.h / DCELL),
    solid = townHall(map.camps.at(-1)),
    shut = [...map.houses, ...solid],
    grid = new Uint8Array(cols * rows).fill(1),
    cell = (/** @type {{x: number, y: number}} */ p) =>
      Math.floor(p.y / DCELL) * cols + Math.floor(p.x / DCELL);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      if (shut.some(h => inHouse(h, (c + 0.5) * DCELL, (r + 0.5) * DCELL))) grid[r * cols + c] = 0;
  for (const p of [...map.camps, ...map.chests, ...map.road])
    if (cell(p) in grid) grid[cell(p)] = 1;
  return Object.assign(map, {
    cols,
    rows,
    grid,
    solid,
    doors: [],
    dcell: new Int16Array(cols * rows).fill(-1),
  });
}
/** The same land with nothing standing on it to walk round (the Mist: js/delve.js takes the houses
 * away and puts trees there). @param {any} map */
export function noWalls(map) {
  for (const k of ['cols', 'rows', 'grid', 'solid', 'doors', 'dcell']) delete map[k];
  return map;
}
/** Where one of a pack stands: r from its pack's spot P towards a, or nearer to the spot if a wall
 * or a house is there (the spot itself is always open: packSpots in js/raid.js).
 * @param {any} map @param {{x: number, y: number}} P @param {number} a @param {number} r */
export function seatAt(map, P, a, r) {
  const open = (/** @type {number} */ x, /** @type {number} */ y) =>
    !map.grid || !!map.grid[Math.floor(y / DCELL) * map.cols + Math.floor(x / DCELL)];
  for (let d = r; d > 1; d -= 6) {
    const x = P.x + Math.cos(a) * d,
      y = P.y + Math.sin(a) * d;
    if (open(x, y)) return { x, y };
  }
  return { x: P.x, y: P.y };
}
