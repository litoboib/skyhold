// What stands on one of Stonebridge's eight building lots (placed by js/square3dplaces.js): its
// paved ground and survey board, and the house of a building that has no model of its own.
import { t3DrawnTex } from './town3dkit.js';
import { paneMat } from './square3dnight.js';
import { joined, painted, shade } from './square3dparts.js';

// The roof colour of each building on a lot.
const ROOF = /** @type {Record<string, string>} */ ({
  forge: '#8a4a3a',
  barracks: '#56636e',
  workshop: '#7a5a3a',
  farm: '#c4a256',
  garden: '#6f8f4a',
  quarry: '#7d7a74',
  smithy: '#4e4440',
  apoth: '#4f6b5a',
  watch: '#6a6058',
  memorial: '#5a5670',
  tower: '#4b4875',
});

// Below a front window, inside the 0.35 already blocked along the wall. The fittings
// join the walls, so they fade with the house and need no separate draw or light.
function tradeFront(
  /** @type {any[]} */ parts,
  /** @type {string} */ k,
  /** @type {number} */ x,
  /** @type {number} */ wall,
) {
  const timber = 0x714629,
    iron = 0x37373a,
    brass = 0xd5a253,
    add = (shape, color, dx, y, depth) =>
      parts.push(painted(shape.translate(x + dx, y, wall + depth), color)),
    plank = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  if (k === 'forge' || k === 'smithy') {
    // A blade cooling in a banded trough, with its hilt above the water.
    add(plank(0.92, 0.43, 0.3), timber, 0, 0.25, 0.18);
    for (const dx of [-0.33, 0.33]) add(plank(0.07, 0.44, 0.32), iron, dx, 0.25, 0.18);
    add(plank(0.81, 0.018, 0.21), 0x639398, 0, 0.473, 0.18);
    add(plank(0.1, 0.3, 0.05).rotateZ(-0.56), 0xc5caca, 0.06, 0.58, 0.18);
    add(plank(0.32, 0.055, 0.07).rotateZ(-0.56), brass, 0.14, 0.71, 0.18);
    add(plank(0.07, 0.2, 0.07).rotateZ(-0.56), iron, 0.19, 0.79, 0.18);
  } else if (k === 'apoth') {
    // Sage and flowering herbs in a terracotta box.
    add(plank(0.94, 0.42, 0.26), 0x975139, 0, 0.245, 0.18);
    add(plank(1, 0.085, 0.3), 0xc07b55, 0, 0.44, 0.18);
    for (let i = -2; i <= 2; i++) {
      const tall = i % 2 !== 0;
      add(
        new THREE.CylinderGeometry(0.04, 0.14, tall ? 0.4 : 0.29, 5).rotateZ(-i * 0.15),
        tall ? 0x496638 : 0x7f974a,
        i * 0.17,
        tall ? 0.65 : 0.57,
        0.19,
      );
      if (tall)
        add(new THREE.CylinderGeometry(0.04, 0.085, 0.15, 5), 0xbb85b8, i * 0.2, 0.88, 0.19);
    }
  } else if (k === 'workshop') {
    // Uneven lengths of sawn oak held together with two dark straps.
    for (let i = 0; i < 3; i++)
      add(
        plank(1.07 - i * 0.1, 0.15, 0.26),
        i === 1 ? 0x985829 : 0xc18a52,
        i * 0.035,
        0.11 + i * 0.16,
        0.19,
      );
    for (const dx of [-0.27, 0.27]) add(plank(0.07, 0.49, 0.28), iron, dx, 0.28, 0.19);
  } else if (k === 'barracks' || k === 'watch') {
    // A brass-rimmed shield propped against the stone footing.
    for (const [radius, depth, color] of [
      [0.41, 0.11, brass],
      [0.35, 0.15, k === 'watch' ? 0x843f35 : 0x3e5366],
      [0.12, 0.2, brass],
    ])
      add(
        new THREE.CylinderGeometry(radius, radius, 0.08, 10).rotateX(Math.PI / 2),
        color,
        0,
        0.45,
        depth,
      );
  }
}
export function barracks(
  /** @type {any} */ model,
  /** @type {number} */ w,
  /** @type {number} */ d,
) {
  const holder = new THREE.Group(),
    house = model.clone(),
    bounds = new THREE.Box3().setFromObject(house),
    size = bounds.getSize(new THREE.Vector3()),
    scale = Math.min(4.45 / size.x, (w + 0.7) / size.x, (d + 0.7) / size.z);
  holder.name = 'town-barracks';
  // Centre the whole building, including the lean-to, inside the existing solid.
  house.scale.setScalar(scale);
  house.position.set(
    -(bounds.min.x + size.x / 2) * scale,
    -bounds.min.y * scale,
    -(bounds.min.z + size.z / 2) * scale,
  );
  holder.userData.panes = [];
  house.traverse((/** @type {any} */ mesh) => {
    if (!mesh.isMesh) return;
    // Each lot fades independently and keeps its own window lights.
    mesh.material = mesh.material.clone();
    if (mesh.material.emissiveMap) holder.userData.panes.push(mesh.material);
  });
  holder.add(house);
  return holder;
}

// A building on a lot until it has a model of its own: walls, a pitched roof in its colour, a
// door and windows that light up at dusk (js/square3dnight.js). A wrecked one stands low and dark.
export function lotHouse(/** @type {string} */ k, /** @type {number} */ w, d, wrecked = false) {
  const g = new THREE.Group(),
    h = wrecked ? 1.4 : 3.4,
    rr = (d + 0.5) / Math.sqrt(3),
    box = (
      /** @type {[number, number, number]} */ size,
      /** @type {[number, number, number]} */ at,
    ) => new THREE.BoxGeometry(...size).translate(...at),
    parts = [
      painted(box([w, h, d], [0, h / 2, 0]), wrecked ? 0x5a554d : 0xb9ab92),
      painted(box([1, 1.75, 0.08], [0, 0.875, d / 2 + 0.04]), 0x4a3826),
    ];
  if (!wrecked) {
    const roof = new THREE.CylinderGeometry(rr, rr, w + 0.4, 3);
    roof.rotateZ(Math.PI / 2);
    roof.rotateX(-Math.PI / 2);
    roof.scale(1, 0.75, 1);
    roof.translate(0, h + (rr / 2) * 0.75, 0);
    parts.push(painted(roof, ROOF[k] || '#6a6058'));
  }
  const timber = 0x583a2a;
  // Stone footings remain visible after a raid.
  parts.push(painted(box([w + 0.14, 0.35, d + 0.15], [0, 0.19, 0]), 0x655e56));
  if (!wrecked) {
    const tile = ROOF[k] || '#6a6058';
    // Overlapping tile courses and the timber ridge follow the roof pitch.
    const rise = rr * 1.125,
      run = (d + 0.5) / 2;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const u = i / 7;
        const edge = box([w + 0.45, 0.074, 0.08], [0, h + rise * u + 0.027, s * run * (1 - u)]);
        parts.push(painted(edge, new THREE.Color(tile).multiplyScalar(0.56 + i * 0.04).getHex()));
      }
      parts.push(
        painted(box([0.15, h, 0.15], [(s * w) / 2, h / 2, d / 2]), timber),
        painted(box([0.15, h, 0.15], [(s * w) / 2, h / 2, -d / 2]), timber),
        painted(box([0.13, 1.92, 0.15], [s * 0.54, 0.96, d / 2 + 0.065]), timber),
      );
      for (const y of [2.13, h - 0.08])
        parts.push(painted(box([0.12, 0.14, d + 0.1], [(s * w) / 2, y, 0]), timber));
      // Cross braces on the gables.
      parts.push(painted(box([0.13, rise - 0.12, 0.14], [(s * w) / 2, h + rise / 2, 0]), timber));
      for (const end of [-1, 1]) {
        const brace = new THREE.BoxGeometry(0.12, Math.hypot(run, rise), 0.115)
          .rotateX(-end * Math.atan2(run, rise))
          .translate(s * (w / 2 + 0.045), h + rise / 2, (end * run) / 2);
        parts.push(painted(brace, timber));
      }
    }
    parts.push(painted(box([w + 0.54, 0.15, 0.2], [0, h + rise, 0]), timber));
    for (const z of [-d / 2, d / 2]) {
      for (const y of [2.13, h - 0.08])
        parts.push(painted(box([w + 0.14, 0.15, 0.12], [0, y, z]), timber));
    }
    parts.push(
      painted(box([1.48, 0.13, 0.48], [0, 1.97, d / 2 + 0.1]), 0x654530),
      painted(box([1.24, 0.13, 0.33], [0, 0.11, d / 2 + 0.16]), 0x988870),
      painted(box([0.11, 0.11, 0.09], [0.33, 0.88, d / 2 + 0.11]), 0xe9ac49),
    );
    for (const y of [0.4, 1.47])
      parts.push(painted(box([0.95, 0.09, 0.045], [0, y, d / 2 + 0.093]), 0x2e2b2b));
    tradeFront(parts, k, (k === 'apoth' || k === 'workshop' ? -1 : 1) * w * 0.32, d / 2);
    // Farmhouses have golden sheaves beside the door. Craftspeople have brick flues.
    if (k === 'farm') {
      for (const side of [-1, 1]) {
        const x = side * w * 0.335,
          z = d / 2 + 0.16;
        for (let j = -2; j <= 2; j++) {
          parts.push(
            painted(
              new THREE.CylinderGeometry(0.07, 0.038, 0.8, 6)
                .rotateZ(j * 0.11)
                .translate(x + j * 0.097, 0.48, z),
              j % 2 ? 0xe2b354 : 0xb38038,
            ),
          );
        }
        parts.push(painted(box([0.58, 0.08, 0.22], [x, 0.43, z]), timber));
      }
    } else if (['forge', 'smithy', 'workshop', 'apoth'].includes(k)) {
      for (let j = 0; j < 6; j++)
        parts.push(
          painted(
            box([0.49, 0.24, 0.52], [-w * 0.3, h + rise - 0.88 + j * 0.25, -0.8]),
            j % 2 ? 0x854c3d : 0x9a6049,
          ),
        );
      parts.push(painted(box([0.64, 0.16, 0.66], [-w * 0.3, h + rise + 0.38, -0.8]), 0x493f3b));
    }
  }
  // Either side of the door, above it, and on both ends: a dark frame with the pane in it.
  const panes = /** @type {any[]} */ ([]);
  if (!wrecked)
    for (const [x, y, z] of /** @type {[number, number, number][]} */ ([
      [-w * 0.32, 1.5, d / 2],
      [w * 0.32, 1.5, d / 2],
      [0, 2.65, d / 2],
      [-w / 2, 1.8, 0],
      [w / 2, 1.8, 0],
    ])) {
      const add = (/** @type {number} */ wide, /** @type {number} */ tall, deep = 0.1) =>
        box(z ? [wide, tall, deep] : [deep, tall, wide], [x, y, z]);
      parts.push(painted(add(0.86, 0.96), 0x4a3826));
      panes.push(add(0.66, 0.76, 0.14));
      parts.push(
        painted(add(0.056, 0.82, 0.177), timber),
        painted(add(0.73, 0.054, 0.175), timber),
        painted(add(0.93, 0.08, 0.21).translate(0, -0.46, 0), timber),
      );
    }
  g.add(
    shade(joined(parts, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))),
  );
  if (panes.length) {
    const glass = joined(panes, paneMat());
    glass.receiveShadow = true;
    g.add(glass);
    g.userData.panes = [glass.material];
  }
  return g;
}
// One paving texture shared across the eight lots until the next rebuild.
export function pavingTexture() {
  return t3DrawnTex(256, 256, ctx => {
    let seed = 5891;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    ctx.fillStyle = '#51473d';
    ctx.fillRect(0, 0, 256, 256);
    for (let j = 0; j < 16; j++)
      for (let i = -1; i < 12; i++) {
        const x = i * 23 + (j % 2) * 11,
          y = j * 16;
        const edge = j === 0 || j === 15 || i === 0 || i === 10;
        ctx.fillStyle = edge
          ? '#a9a28a'
          : ['#807769', '#8e816e', '#7c796b', '#7c7167'][Math.floor(rnd() * 4)];
        ctx.beginPath();
        ctx.roundRect(x, y, 21 + rnd(), 14 + rnd(), 2);
        ctx.fill();
        ctx.fillStyle = '#ffebbd3d';
        ctx.fillRect(x + 2, y, 17, 1);
      }
    // Encroaching moss is thickest in the corners.
    for (let j = 0; j < 1500; j++) {
      const x = rnd() * 256,
        y = rnd() * 256;
      if (Math.min(x, 256 - x) + Math.min(y, 256 - y) > rnd() * 142) continue;
      ctx.fillStyle = ['#48543690', '#5c672fa6', '#9c92366e'][j % 3];
      ctx.beginPath();
      ctx.arc(x, y, rnd() * 7, 0, 7);
      ctx.fill();
    }
    for (let j = 0; j < 3500; j++) {
      ctx.fillStyle = j % 2 ? '#211d1c33' : '#f7dda638';
      ctx.fillRect(rnd() * 256, rnd() * 256, 1.5, 1.5);
    }
  });
}
// Builders leave a worn, mossy stone footing and a pegged survey board.
export function lotGround(
  /** @type {number} */ w,
  /** @type {number} */ d,
  /** @type {any} */ soil,
  empty = true,
) {
  const g = new THREE.Group(),
    parts = [];
  const foot = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ map: soil }),
  );
  foot.position.y = 0.035;
  foot.receiveShadow = true;
  g.add(foot);
  if (empty) {
    const timber = 0x69442b;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const x = sx * (w / 2 - 0.1),
          z = sz * (d / 2 - 0.1);
        parts.push(
          painted(new THREE.BoxGeometry(0.15, 0.45, 0.15).translate(x, 0.225, z), timber),
          painted(new THREE.BoxGeometry(0.17, 0.075, 0.17).translate(x, 0.38, z), 0xc89c59),
        );
      }
    const x = w / 2 - 0.6,
      z = d / 2 - 0.3;
    parts.push(painted(new THREE.BoxGeometry(0.13, 1.12, 0.13).translate(x, 0.57, z), timber));
    for (const y of [0.81, 1.08])
      parts.push(painted(new THREE.BoxGeometry(1, 0.25, 0.11).translate(x, y, z), 0x92623b));
    // Pick and hammer on both sides of the board.
    for (const side of [-1, 1])
      for (const s of [-1, 1]) {
        for (const [a, b, h, c] of [
          [0.045, 0.48, 0, 0],
          [0.21, 0.075, 0.19, 1],
        ]) {
          parts.push(
            painted(
              new THREE.BoxGeometry(a, b, 0.02)
                .translate(0, h, 0)
                .rotateZ(s * 0.74)
                .translate(x, 0.94, z + 0.066 * side),
              c ? 0xffe39d : 0xe6c18a,
            ),
          );
        }
      }
    g.add(shade(joined(parts, new THREE.MeshLambertMaterial({ vertexColors: true }))));
  }
  return g;
}
