// Covered bridges between Stonebridge's houses: House B's upper floor, cut off as the town loads and
// hung over a lane (docs/proposals/BRIDGES.md). It shares that house's picture, so it costs no
// memory. Nothing of it touches the ground: walking is as if it were not there.

import { t3Free } from './town3dfree.js';
import { lambert, solid } from './square3dground.js';
import { nightAdd } from './square3dnight.js';
import { obstacles } from './square3dsight.js';

/**
 * x, z: its middle. floor: the ground's height under it. turn: which way its length lies. long: how
 * long it is, so that each end is buried in its house.
 * Each is measured between two houses: move one of them and measure again.
 */
const BRIDGES = [
  // At the top of the Church Stair.
  { x: 15.1115, z: -16.5496, floor: 2.4, turn: -0.733, long: 5.36 },
  // Over the South Gate street, just inside the ring road.
  { x: -0.15, z: 37.5, floor: 0, turn: 0, long: 5.6 },
  // Over the forge lane, behind the tavern.
  { x: -32.9, z: -9.6, floor: 0, turn: 0, long: 5.1 },
];
const SIZE = { long: 5.36, tall: 3.3, deep: 2.6, under: 2.4 }, // under: the free height below
  CUT = 0.33, // how much of the house is cut away, from the ground up
  // A dark beam in House B's picture (0 to 1 across it), for the timber floor.
  WOOD = { u: 0.656, v: 0.281, w: 0.094, h: 0.031 },
  BEAMS = { long: 5.06, thick: 0.12, deep: 2.08 }; // the timber floor that closes the cut

const hung = (/** @type {any} */ mesh, /** @type {typeof BRIDGES[number]} */ b) => {
  mesh.position.set(b.x, b.floor + SIZE.under, b.z);
  mesh.rotation.y = b.turn;
  mesh.scale.x = b.long / SIZE.long;
  mesh.updateMatrix();
  mesh.updateMatrixWorld(true);
  return mesh;
};
// A few boxes along its length: one round all of a bridge that lies aslant would fade it while your
// champion is still well clear of it.
function sightBoxes(/** @type {any} */ mesh, parts = 4) {
  const w = SIZE.long / parts;
  return Array.from({ length: parts }, (_, i) => {
    const x = -SIZE.long / 2 + i * w;
    return new THREE.Box3(
      new THREE.Vector3(x, 0, -SIZE.deep / 2),
      new THREE.Vector3(x + w, SIZE.tall, SIZE.deep / 2),
    ).applyMatrix4(mesh.matrixWorld);
  });
}
/** @type {any[]} */
let standIns = [];
/** Plain grey shapes, until the house has come (or for good, where there are no town models). */
export function bridgeShapes(/** @type {any} */ scene) {
  standIns = BRIDGES.map(b => {
    const mesh = hung(
      solid(
        new THREE.BoxGeometry(SIZE.long, SIZE.tall, SIZE.deep).translate(0, SIZE.tall / 2, 0),
        lambert(0x9a9890),
      ),
      b,
    );
    scene.add(mesh);
    obstacles.push({
      boxes: sightBoxes(mesh),
      mats: [mesh.material],
      hidden: false,
      root: mesh,
    });
    return mesh;
  });
}

// Everything of the house above the cut, stretched to the bridge's size, its underside at 0. A
// triangle that crosses the cut is trimmed there.
function upperFloor(/** @type {any} */ house) {
  const src = house.geometry,
    { position, normal, uv } = src.attributes,
    v = new THREE.Vector3(),
    turn = new THREE.Matrix3().getNormalMatrix(house.matrixWorld),
    box = new THREE.Box3(),
    /** @type {number[][]} */
    all = [];
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).applyMatrix4(house.matrixWorld);
    box.expandByPoint(v);
    const p = [v.x, v.y, v.z];
    v.fromBufferAttribute(normal, i).applyMatrix3(turn);
    all.push([...p, v.x, v.y, v.z, uv.getX(i), uv.getY(i)]);
  }
  const { min, max } = box,
    cut = min.y + (max.y - min.y) * CUT,
    kx = SIZE.long / (max.x - min.x),
    ky = SIZE.tall / (max.y - cut),
    kz = SIZE.deep / (max.z - min.z),
    pos = /** @type {number[]} */ ([]),
    nor = /** @type {number[]} */ ([]),
    pic = /** @type {number[]} */ ([]),
    put = (/** @type {number[]} */ p) => {
      pos.push(
        (p[0] - (min.x + max.x) / 2) * kx,
        (p[1] - cut) * ky,
        (p[2] - (min.z + max.z) / 2) * kz,
      );
      v.set(p[3] / kx, p[4] / ky, p[5] / kz).normalize();
      nor.push(v.x, v.y, v.z);
      pic.push(p[6], p[7]);
    };
  for (let i = 0; i < src.index.count; i += 3) {
    const t = [0, 1, 2].map(k => all[src.index.getX(i + k)]),
      left = /** @type {number[][]} */ ([]);
    t.forEach((p, k) => {
      const q = t[(k + 1) % 3];
      if (p[1] >= cut) left.push(p);
      if (p[1] >= cut === q[1] >= cut) return;
      const f = (cut - p[1]) / (q[1] - p[1]);
      left.push(p.map((c, j) => c + (q[j] - c) * f));
    });
    for (let k = 1; k + 1 < left.length; k++) [left[0], left[k], left[k + 1]].forEach(put);
  }
  const floor = new THREE.BoxGeometry(BEAMS.long, BEAMS.thick, BEAMS.deep).toNonIndexed(),
    f = floor.attributes;
  pos.push(...f.position.array);
  nor.push(...f.normal.array);
  for (let i = 0; i < f.uv.count; i++)
    pic.push(WOOD.u + f.uv.getX(i) * WOOD.w, WOOD.v + f.uv.getY(i) * WOOD.h);
  floor.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(pic, 2));
  return g;
}

/** Hangs the bridges once House B's model has come. */
export function bridgesHang(/** @type {any} */ scene, /** @type {any} */ model) {
  model.updateMatrixWorld(true);
  /** @type {any} */
  let house = null;
  model.traverse((/** @type {any} */ o) => {
    if (o.isMesh) house ||= o;
  });
  if (!house) return;
  const shape = upperFloor(house);
  for (const b of BRIDGES) {
    const mesh = hung(solid(shape, house.material.clone()), b);
    mesh.name = 'bridge';
    scene.add(mesh);
    obstacles.push({
      boxes: sightBoxes(mesh),
      mats: [mesh.material],
      hidden: false,
      root: mesh,
    });
    nightAdd(mesh, 'house-b');
  }
  for (const s of standIns) {
    const k = obstacles.findIndex(o => o.root === s);
    if (k >= 0) obstacles.splice(k, 1);
    scene.remove(s);
    t3Free(s);
  }
  standIns = [];
}
