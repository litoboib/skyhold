// What the town has built and is celebrating, in Stonebridge's square (js/hold.js, the Town
// Journal): the flower beds, the paved lane, the small stone fountain and the pennants, bunting
// on a festival day and candles during a vigil. One mesh with painted corners, so the lot costs
// one draw; made again only when something changes.
import { S } from './core.js';
import { worldNow } from './clock.js';
import { dayId } from './hold.js';
import { PLACES } from './stonebridgeplaces.js';
import { at, ROWS } from './stonebridge.js';
import { t3Free } from './town3dfree.js';

const WORKS = { sig: '', mesh: /** @type {any} */ (null) };
const sigNow = () => {
  const j = S.journal,
    list = [...(j?.decor || [])].sort();
  if (j?.festival === dayId()) list.push('festival');
  if ((j?.vigilUntil || 0) > worldNow()) list.push('vigil');
  return list.join();
};
/** Keeps the square's improvements as the journal has them. */
export function sqWorks(/** @type {any} */ scene) {
  homeDetails(scene, ROWS);
  const sig = sigNow();
  if (sig === WORKS.sig) return;
  WORKS.sig = sig;
  if (WORKS.mesh) {
    WORKS.mesh.removeFromParent();
    t3Free(WORKS.mesh);
    WORKS.mesh = null;
  }
  const has = new Set(sig.split(',')),
    geos = /** @type {any[]} */ ([]),
    // Adds a shape at (x, y, z) in one colour.
    add = (
      /** @type {any} */ geo,
      /** @type {number} */ color,
      /** @type {number} */ x,
      /** @type {number} */ y,
      /** @type {number} */ z,
    ) => {
      const g = geo.index ? geo.toNonIndexed() : geo,
        c = new THREE.Color(color),
        n = g.attributes.position.count,
        rgb = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) rgb.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
      geos.push(g.translate(x, y, z));
    };
  // The paved lane: pale slabs from the fountain to the South Gate's street.
  if (has.has('road'))
    for (let i = 0; i < 13; i++)
      for (const side of [-1, 0, 1])
        add(
          new THREE.BoxGeometry(0.8, 0.05, 0.82),
          (i + side) % 3 ? 0xb9ab91 : 0xd8ccb0,
          side * 0.88 + (i % 2) * 0.1,
          0.03,
          9.9 + i * 0.9,
        );
  // Two beds of herbs in flower, north of the fountain.
  if (has.has('garden'))
    for (const deg of [340, 20]) {
      const [x, z] = at(deg, 10);
      add(new THREE.CylinderGeometry(1.25, 1.35, 0.22, 14), 0x6d5a48, x, 0.11, z);
      for (let i = 0; i < 26; i++) {
        const r = Math.sqrt(i / 26) * 1.05,
          px = x + r * Math.cos(i * 2.4),
          pz = z + r * Math.sin(i * 2.4);
        add(new THREE.ConeGeometry(0.17, 0.42, 5), i % 2 ? 0x4c7a3f : 0x6b9849, px, 0.4, pz);
        if (i % 2)
          add(
            new THREE.ConeGeometry(0.07, 0.1, 5),
            [0xffe269, 0xfff6d8, 0xff9184][i % 3],
            px,
            0.65,
            pz,
          );
      }
    }
  // A small stone fountain to drink from, on the south-west side.
  if (has.has('fountain')) {
    const [x, z] = at(225, 12);
    add(new THREE.CylinderGeometry(1, 1.1, 0.5, 12), 0xb3aa9a, x, 0.25, z);
    add(new THREE.CylinderGeometry(0.84, 0.84, 0.03, 12), 0x408ba1, x, 0.51, z);
    add(new THREE.CylinderGeometry(0.14, 0.2, 1.1, 8), 0xc5bdac, x, 0.8, z);
    add(new THREE.CylinderGeometry(0.42, 0.2, 0.16, 10), 0xc5bdac, x, 1.36, z);
    add(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 10), 0x6fc0cf, x, 1.45, z);
  }
  // Pennants (and a festival's bunting) on a line between two poles, over the south walk.
  for (const [on, r] of /** @type {[boolean, number][]} */ ([
    [has.has('banner'), 12],
    [has.has('festival'), 15],
  ])) {
    if (!on) continue;
    const [ax, az] = at(r === 15 ? 194 : 202, r),
      [bx, bz] = at(158, r);
    for (const [x, z] of [
      [ax, az],
      [bx, bz],
    ])
      add(new THREE.CylinderGeometry(0.06, 0.08, 3.6, 6), 0x5a4030, x, 1.8, z);
    for (let i = 1; i < 16; i++) {
      const k = i / 16,
        flag = new THREE.ConeGeometry(0.22, 0.5, 3);
      flag.scale(1, -1, 0.12);
      // (turned upside down, its faces point inwards: swapped back, so light falls right)
      flag.computeVertexNormals();
      add(
        flag,
        [0xc95344, 0xffce61, 0x278483][i % 3],
        ax + (bx - ax) * k,
        3.25 - 0.7 * Math.sin(Math.PI * k),
        az + (bz - az) * k,
      );
    }
  }
  // Candles round the fountain's south side during a vigil.
  if (has.has('vigil'))
    for (let i = 0; i < 9; i++) {
      const [x, z] = at(140 + i * 10, 3.2);
      add(new THREE.CylinderGeometry(0.06, 0.07, 0.26, 6), 0xfff2bd, x, 0.13, z);
      add(new THREE.ConeGeometry(0.05, 0.16, 5), 0xffad4c, x, 0.35, z);
    }
  if (!geos.length) return;
  WORKS.mesh = new THREE.Mesh(
    THREE.mergeGeometries(geos),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  WORKS.mesh.receiveShadow = true;
  geos.forEach(g => g.dispose());
  scene.add(WORKS.mesh);
}

function paintAt(
  /** @type {any[]} */ parts,
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ yaw,
) {
  // Dark lower edges and varied boards give the wood depth without a texture.
  return (geo, tint, px, py, pz) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (geo !== g) geo.dispose();
    const c = new THREE.Color(tint),
      pos = g.attributes.position,
      rgb = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const k = pos.getY(i) < 0 ? 0.73 : 1;
      rgb[i * 3] = c.r * k;
      rgb[i * 3 + 1] = c.g * k;
      rgb[i * 3 + 2] = c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    parts.push(g.translate(px, py, pz).rotateY(yaw).translate(x, 0, z));
  };
}
const wood = () => new THREE.MeshLambertMaterial({ vertexColors: true });
function addBatch(scene, parts, name, material = wood()) {
  const batch = new THREE.Mesh(THREE.mergeGeometries(parts), material);
  batch.name = name;
  batch.receiveShadow = batch.castShadow = true;
  scene.add(batch);
  parts.forEach((/** @type {any} */ g) => g.dispose());
  return batch;
}

// Market deliveries. Each cart faces local +Z and fits, together with its packing
// cases, inside the same footprint that keeps walkers clear of the shafts.
export function streetCargo(/** @type {any} */ scene, /** @type {number[][]} */ spots) {
  if (!spots.length) return;
  const paint = wood(),
    oak = 0x845031,
    edge = 0xba8451,
    iron = 0x453d39,
    brass = 0xc4944d;
  // The carts round the square, each near the next, are seen a few at a time: one mesh, drawn at
  // once. One that stands apart has its own, so that it costs nothing out of view.
  const loads = /** @type {{at: number[][], parts: any[]}[]} */ ([]);
  spots.forEach(([x, z, yaw], index) => {
    let load = loads.find(l => l.at.some(([a, b]) => Math.hypot(a - x, b - z) < 16));
    if (!load) loads.push((load = { at: [], parts: [] }));
    load.at.push([x, z]);
    const add = paintAt(load.parts, x, z, yaw);
    const box = (w, h, d, c, a, b, f) => add(new THREE.BoxGeometry(w, h, d), c, a, b, f);
    const axle = (r, len, c, a, b, f) =>
      add(new THREE.CylinderGeometry(r, r, len, 6).rotateZ(Math.PI / 2), c, a, b, f);
    axle(0.065, 1.54, iron, 0, 0.415, -0.12);
    box(1.12, 0.09, 1.35, oak, 0, 0.54, -0.12);
    for (const side of [-1, 1]) {
      const wx = side * 0.7;
      // Eight spokes, an iron tyre over the felloe and a brass axle cap.
      for (let i = 0; i < 4; i++)
        add(
          new THREE.BoxGeometry(0.045, 0.735, 0.044).rotateX((i * Math.PI) / 4),
          edge,
          wx,
          0.415,
          -0.12,
        );
      add(new THREE.TorusGeometry(0.364, 0.045, 4, 12).rotateY(Math.PI / 2), oak, wx, 0.415, -0.12);
      add(new THREE.TorusGeometry(0.39, 0.025, 3, 12).rotateY(Math.PI / 2), iron, wx, 0.415, -0.12);
      axle(0.105, 0.185, oak, wx, 0.415, -0.12);
      axle(0.064, 0.03, brass, side * 0.8, 0.415, -0.12);
      box(0.077, 0.08, 1.97, oak, side * 0.39, 0.475, 0.5);
      box(0.09, 0.095, 0.26, iron, side * 0.39, 0.475, 1.365);
      box(0.075, 0.46, 0.09, oak, side * 0.39, 0.23, 0.49);
      for (let i = 0; i < 3; i++) {
        const tint = [oak, 0x9f6941, edge][i];
        box(0.055, 0.105, 1.33, tint, side * 0.53, 0.635 + i * 0.13, -0.12);
        box(1.02, 0.105, 0.06, tint, 0, 0.635 + i * 0.13, -0.12 + side * 0.64);
      }
      for (const end of [-1, 1]) {
        box(0.077, 0.49, 0.08, iron, side * 0.566, 0.765, -0.12 + end * 0.57);
        axle(0.025, 0.025, brass, side * 0.61, 0.895, -0.12 + end * 0.57);
      }
    }
    // Bales of dyed cloth, strapped for the road, alternate with orchard loads.
    if (index % 2 === 0) {
      for (let i = 0; i < 5; i++) {
        const px = i < 3 ? (i - 1) * 0.31 : (i - 3.5) * 0.31,
          py = i < 3 ? 0.76 : 1.03;
        const roll = (r, len, tint, pz) =>
          add(new THREE.CylinderGeometry(r, r, len, 6).rotateX(Math.PI / 2), tint, px, py, pz);
        roll(0.162, 1.16, [0x366769, 0xb35a38, 0xd19a40, 0x8e3939, 0x397982][i], -0.12);
        for (const end of [-1, 1]) {
          roll(0.167, 0.052, 0xdab788, -0.12 + end * 0.42);
          roll(0.055, 0.025, oak, -0.12 + end * 0.58);
        }
      }
    } else {
      box(0.98, 0.25, 1.19, 0x645127, 0, 0.7, -0.12);
      const fruit = [0xac3823, 0xd86624, 0xe7ad42, 0x89953d];
      for (let layer = 0; layer < 2; layer++)
        for (let i = 0; i < 4 - layer; i++)
          for (let j = 0; j < 5 - layer; j++) {
            const k = i * 5 + j + layer;
            add(
              new THREE.SphereGeometry(0.126, 4, 3),
              fruit[(i + (j % 2) + index) % 4],
              (i - 1.5 + layer / 2) * 0.24,
              0.91 + layer * 0.175 + 0.016 * Math.sin(k),
              (j - 2 + layer / 2) * 0.235 - 0.12,
            );
          }
    }
    // Hoop-bound cask and the nailed shipping crate beside it.
    const bx = index % 2 ? 0.43 : -0.43,
      bz = -1.17;
    for (const s of [-1, 1]) {
      add(
        new THREE.CylinderGeometry(0.307 - s * 0.026, 0.307 + s * 0.026, 0.39, 8),
        oak,
        bx,
        0.39 + s * 0.195,
        bz,
      );
      add(new THREE.CylinderGeometry(0.31, 0.31, 0.065, 8), iron, bx, 0.39 + s * 0.23, bz);
      add(new THREE.CylinderGeometry(0.293, 0.293, 0.04, 8), iron, bx, 0.39 + s * 0.36, bz);
    }
    add(new THREE.CylinderGeometry(0.259, 0.259, 0.02, 8), edge, bx, 0.785, bz);
    add(new THREE.CylinderGeometry(0.04, 0.04, 0.02, 5), oak, bx + 0.11, 0.8, bz);
    box(0.62, 0.54, 0.56, 0x8a5d38, -bx, 0.27, bz);
    for (const s of [-1, 1]) {
      box(0.68, 0.065, 0.59, edge, -bx, 0.27 + s * 0.235, bz);
      box(0.069, 0.54, 0.59, edge, -bx + s * 0.28, 0.27, bz);
    }
    add(new THREE.BoxGeometry(0.71, 0.062, 0.035).rotateZ(0.67), edge, -bx, 0.27, bz - 0.3);
    add(new THREE.BoxGeometry(0.71, 0.032, 0.065).rotateY(-0.72), edge, -bx, 0.555, bz);
  });
  for (const { parts } of loads) addBatch(scene, parts, 'Market handcarts', paint);
}

// The six frontages mirror the Inn Quarter in house order. Each household has
// zero, one or two people. Before the quarter opens only the end doors are shut.
export function homeFronts() {
  if (!S.quarter) return '';
  let fronts = '';
  for (let i = 0; i < ROWS.length; i++) fronts += Math.min(2, S.quarter.homes[i]?.who.length || 0);
  return fronts;
}
export const boarded = (i, fronts) => (i === 0 || i === 5) && (!fronts || fronts[i] === '0');
const doorsteps = new WeakMap();

// Keep one batch per scene. Only a change in household size needs new geometry.
export function homeDetails(/** @type {any} */ scene, /** @type {number[][]} */ rows) {
  if (!rows.length) return;
  const fronts = homeFronts(),
    old = doorsteps.get(scene);
  if (old?.fronts === fronts) return;
  if (old) {
    scene.remove(old.mesh);
    t3Free(old.mesh);
  }
  const parts = /** @type {any[]} */ ([]),
    bounds = PLACES.models['house-a'].box;
  rows.forEach(([x, z, yaw, scale], i) => {
    const add = paintAt(parts, x, z, yaw),
      front = bounds[5] * scale + 0.151,
      side = (i % 2 ? 1 : -1) * (bounds[3] * scale - 0.305),
      trim = [0x963e30, 0x3e6661, 0x855d28][i % 3],
      bloom = [0xf2ae3d, 0xffe6aa, 0xc95166, 0xab8ad9][i % 4];
    const box = (w, h, d, c, a, b) => add(new THREE.BoxGeometry(w, h, d), c, a, b, front);
    // The lower wall sits behind the eaves, so return the sides of the boards to it.
    if (boarded(i, fronts)) {
      const lean = i === 0 ? 0.55 : -0.55;
      for (const s of [-1, 1]) {
        add(new THREE.BoxGeometry(0.1, 1.24, 1.06), 0x483629, s * 0.44, 0.62, front - 0.53);
        add(new THREE.BoxGeometry(1.06, 0.12, 0.06), 0x795739, 0, 0.61 + s * 0.4, front + 0.037);
      }
      for (let j = 0; j < 5; j++) {
        const h = [1.18, 1.21, 1.17, 1.2, 1.15][j];
        box(0.166, h, 0.05, [0x625346, 0x75654e, 0x57463a][(i + j) % 3], (j - 2) * 0.17, h / 2);
      }
      add(new THREE.BoxGeometry(1.2, 0.14, 0.055).rotateZ(lean), 0xb08756, 0, 0.61, front + 0.093);
      return;
    }

    // At the other doors a woven rush mat picks up the household colours.
    box(0.81, 0.03, 0.27, 0xc3975c, 0, 0.015);
    for (const s of [-1, 1]) {
      box(0.041, 0.008, 0.27, trim, s * 0.345, 0.034);
      box(0.018, 0.008, 0.27, trim, s * 0.298, 0.034);
    }

    // Vacancies have a bare mat. Residents leave their boots at its edges.
    if (fronts[i] === '0') return;
    const count = Number(fronts[i] || 0);
    for (let pair = 0; pair < count; pair++) {
      const leather = pair ? 0x9c5633 : 0x53311e;
      for (const foot of [-1, 1]) {
        const a = (pair ? -0.26 : 0.26) + foot * 0.064;
        add(new THREE.BoxGeometry(0.107, 0.082, 0.214), leather, a, 0.079, front);
        add(new THREE.BoxGeometry(0.102, 0.16, 0.115), leather, a, 0.181, front - 0.05);
        add(new THREE.BoxGeometry(0.116, 0.04, 0.13), 0xca985b, a, 0.246, front - 0.05);
      }
    }

    // Clay pot with a raised lip, soil and a fan of blossoms.
    add(new THREE.CylinderGeometry(0.125, 0.085, 0.235, 6), 0x9c492f, side, 0.1175, front);
    add(new THREE.CylinderGeometry(0.139, 0.139, 0.045, 6), 0xd98354, side, 0.221, front);
    add(new THREE.CylinderGeometry(0.114, 0.114, 0.012, 6), 0x443323, side, 0.244, front);
    for (let j = -2; j <= 2; j++) {
      const h = 0.19 + 0.088 * Math.sin(j * 2.4 + i),
        dx = j * 0.074,
        dz = (j % 2) * 0.057;
      const leaf = new THREE.SphereGeometry(1, 4, 3)
        .scale(0.052, Math.hypot(h, dx) * 0.56, 0.05)
        .rotateZ(-Math.atan2(dx, h));
      add(leaf, j % 2 ? 0x477544 : 0x81a34f, side + dx / 2, 0.247 + h / 2, front + dz);
      add(
        new THREE.SphereGeometry(0.058, 4, 3),
        j === 0 ? 0xffe8b0 : bloom,
        side + dx,
        0.247 + h,
        front + dz,
      );
    }

    if (count === 2 || i === 1 || i === 3) {
      // Shared homes hang a second washing beside the first.
      for (const s of [-1, 1]) {
        const a = -side + s * 0.32;
        box(0.06, 0.83, 0.06, 0x69452e, a, 0.415);
        box(0.08, 0.06, 0.26, 0x92653f, a, 0.03);
      }
      box(0.82, 0.055, 0.055, 0xa77d4f, -side, 0.8);
      for (const s of [-1, 1]) {
        if (s > 0 && count === 1) continue;
        const a = -side + s * 0.135,
          h = s > 0 ? 0.37 : 0.53;
        box(0.238, h, 0.085, s > 0 ? 0xe1cb9d : trim, a, 0.84 - h / 2);
        box(0.238, 0.046, 0.09, s > 0 ? trim : 0xe1cb9d, a, 0.92 - h);
      }
    } else if (i % 3 === 1) {
      // Small ale firkin with iron hoops and a wooden bung.
      for (const s of [-1, 1]) {
        add(
          new THREE.CylinderGeometry(0.123 - s * 0.012, 0.123 + s * 0.012, 0.188, 6),
          0x965c33,
          -side,
          0.188 + s * 0.094,
          front,
        );
        add(
          new THREE.CylinderGeometry(0.128, 0.128, 0.026, 6),
          0x423d36,
          -side,
          0.188 + s * 0.127,
          front,
        );
      }
      add(
        new THREE.CylinderGeometry(0.027, 0.027, 0.016, 7),
        0xc79058,
        -side + 0.048,
        0.384,
        front,
      );
    } else {
      // Logs sit crosswise in a raised rack with their pale cut ends to the lane.
      box(0.63, 0.062, 0.26, 0x623e29, -side, 0.031);
      for (const s of [-1, 1]) box(0.038, 0.35, 0.22, 0x835333, -side + s * 0.297, 0.175);
      for (let tier = 0; tier < 3; tier++)
        for (let j = 0; j < 4 - tier; j++) {
          const a = -side + (j - 1.5 + tier / 2) * 0.138,
            b = 0.131 + tier * 0.119,
            len = (tier + j + i) % 2 ? 0.26 : 0.239;
          add(
            new THREE.CylinderGeometry(0.069, 0.069, len, 5).rotateX(Math.PI / 2),
            0x5a3827,
            a,
            b,
            front,
          );
          add(
            new THREE.CylinderGeometry(0.054, 0.054, 0.009, 5).rotateX(Math.PI / 2),
            j % 2 ? 0xd5a261 : 0xb98247,
            a,
            b,
            front + len / 2,
          );
        }
    }
  });
  doorsteps.set(scene, { fronts, mesh: addBatch(scene, parts, 'Stonebridge doorsteps') });
}
