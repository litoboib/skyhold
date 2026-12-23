// What the town has built and is celebrating, in Stonebridge's square (js/hold.js, the Town
// Journal): the flower beds, the paved lane, the small stone fountain and the pennants, bunting
// on a festival day and candles during a vigil. One mesh with painted corners, so the lot costs
// one draw; made again only when something changes.
import { S } from './core.js';
import { worldNow } from './clock.js';
import { dayId } from './hold.js';
import { at } from './stonebridge.js';
import { t3Free } from './town3d.js';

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
    const [ax, az] = at(202, r),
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
      const [x, z] = at(140 + i * 10, 5);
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
