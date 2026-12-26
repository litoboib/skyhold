// The streets that slope between Stonebridge's levels (the stairs of kind 'ramp' in
// js/stonebridgeground.js): each a cobbled road climbing evenly, with a dark stone wall down each
// side. Walking on them is the stairs' own rule (heightAt); this file only draws them.

import { STAIRS } from './stonebridgeground.js';
import { cobbles, solid } from './square3dground.js';

// The road's stones lie this far above the ground they join, so neither shows through the other.
const LIFT = 0.03;
// A flat stretch at the top, onto the level above (the stairs' landing).
const LANDING = 0.5;

/**
 * Adds every sloping street within r of the middle to the scene. Returns the walls under their
 * sides as shapes for the caller to draw with its own dark stone (seen from both sides), so the
 * town's walls stay one drawing.
 * @param {any} scene @param {number} r @param {any} stones the paving (cobbleStones)
 * @returns {any[]}
 */
export function sqRamps(scene, r, stones) {
  const road = /** @type {number[]} */ ([]),
    uv = /** @type {number[]} */ ([]),
    wall = /** @type {number[]} */ ([]);
  for (const s of STAIRS) {
    if (s.kind !== 'ramp' || Math.hypot(s.x, s.z) > r) continue;
    const h = s.width / 2,
      // across the street, to the left of the way down
      ax = -s.dz,
      az = s.dx,
      /** A point `along` the way down from the top edge and `across` it, at height y. */
      at = (/** @type {number} */ along, /** @type {number} */ across, /** @type {number} */ y) => [
        s.x + s.dx * along + ax * across,
        y,
        s.z + s.dz * along + az * across,
      ],
      quad = (
        /** @type {number[]} */ list,
        /** @type {number[][]} */ [a, b, c, d],
        /** @type {boolean} */ paved,
      ) => {
        for (const p of [a, b, c, a, c, d]) {
          list.push(...p);
          if (paved) uv.push(p[0] / 6, p[2] / 6);
        }
      },
      top = s.top + LIFT,
      foot = s.bottom + LIFT;
    // The landing and the slope, seen from above.
    quad(road, [at(-LANDING, -h, top), at(0, -h, top), at(0, h, top), at(-LANDING, h, top)], true);
    quad(road, [at(0, -h, top), at(s.len, -h, foot), at(s.len, h, foot), at(0, h, top)], true);
    // A wall under each side, from the slope down to the lower ground.
    for (const k of [-h, h])
      wall.push(...at(0, k, top), ...at(s.len, k, foot), ...at(0, k, s.bottom));
  }
  if (!road.length) return [];
  const paved = new THREE.BufferGeometry(),
    sides = new THREE.BufferGeometry();
  paved.setAttribute('position', new THREE.Float32BufferAttribute(road, 3));
  paved.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  paved.computeVertexNormals();
  sides.setAttribute('position', new THREE.Float32BufferAttribute(wall, 3));
  sides.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(new Float32Array((wall.length / 3) * 2), 2),
  );
  sides.computeVertexNormals();
  const street = cobbles(6, 0xfff0d2, stones);
  street.side = THREE.DoubleSide;
  scene.add(solid(paved, street, false));
  return [sides];
}
