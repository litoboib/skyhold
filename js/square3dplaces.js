// The town's places in Stonebridge (docs/proposals/TOWN_IN_GAME.md, section 7): where each of the
// island town's places stands now, the eight building lots and what is built on them, the dungeon
// portal on the Great Square, the names over them, and which of them a tap is on. The places keep
// their island keys (plot numbers, 'lodge', 'portal', ...), so their panels, rooms and screens
// are the same as before (js/townwalk.js); only where they stand moved.
import { tfxOn } from './townfx.js';
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { PLACES } from './stonebridgeplaces.js';
import { BUILT, STAKED } from './stonebridgeblock.js';
import { PORTAL, placeDoor, placeSpots } from './stonebridgespots.js';
import { heightAt } from './stonebridgeground.js';
import { t3DrawnTex } from './town3dkit.js';
import { t3Free } from './town3dfree.js';
import { headsPlace } from './square3dtalk.js';
import { TPROPS, twPlaces } from './townwalk.js';
import { nightAdd, nightDrop, paneMat } from './square3dnight.js';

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

// What a tap on the square's other things opens (as the island's props did).
const PROP_OF = {
  fountain: 'fountain',
  'notice-board': 'board',
  'market-stall': 'fruit',
  'market-stall-herbs': 'herbs',
  'market-stall-cloth': 'cloth',
};
// Names show over places this near your champion.
const NAME_NEAR = 17;

/**
 * A place in Stonebridge: its island place (q) or prop (pr), the box a tap finds it by, the spot
 * in front of it where your champion stands to use it, and its name tag.
 * @typedef {{ q?: any, pr?: any, box: any, door: [number, number], tag: any }} SbPlace
 */

// A place's matrix (js/stonebridgeplaces.js keeps 12 numbers, the last row left out).
export function placeMatrix(/** @type {number[]} */ m) {
  return new THREE.Matrix4().fromArray([
    m[0],
    m[1],
    m[2],
    0,
    m[3],
    m[4],
    m[5],
    0,
    m[6],
    m[7],
    m[8],
    0,
    m[9],
    m[10],
    m[11],
    1,
  ]);
}
// Where a placed model stands: its box in the town, and the spot a step in front of its front.
function modelSpot(/** @type {string} */ name, /** @type {number[]} */ m) {
  const mat = placeMatrix(m),
    b = PLACES.models[name].box,
    d = placeDoor({ model: name, m, at: [0, 0] });
  return {
    box: new THREE.Box3().setFromPoints(
      [0, 1, 2, 3, 4, 5, 6, 7].map(i =>
        new THREE.Vector3(
          i & 1 ? b[3] : b[0],
          i & 2 ? b[4] : b[1],
          i & 4 ? b[5] : b[2],
        ).applyMatrix4(mat),
      ),
    ),
    door: /** @type {[number, number]} */ ([d.x, d.z]),
  };
}
// A name tag: words on a small dark card that always faces the camera.
function tag(/** @type {string} */ text) {
  let card = 0;
  const W = 512,
    H = 72,
    tex = t3DrawnTex(W, H, g => {
      g.font = 'bold 34px system-ui, sans-serif';
      const w = Math.min(W - 8, g.measureText(text).width + 36);
      card = w + 3; // Include the border, leave out the clear ends of the texture.
      g.fillStyle = 'rgba(18, 22, 26, 0.82)';
      g.beginPath();
      g.roundRect((W - w) / 2, 6, w, H - 12, 14);
      g.fill();
      g.strokeStyle = '#937746';
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = '#f6e6c8';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, H / 2 + 1, W - 40);
    }),
    s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false }),
    );
  s.userData.card = card;
  s.visible = false;
  s.renderOrder = 10;
  return s;
}
function shade(/** @type {any} */ o) {
  o.traverse((/** @type {any} */ p) => {
    if (p.isMesh) p.castShadow = p.receiveShadow = true;
  });
  return o;
}
// A shape in one flat colour, to be joined with others into one thing to draw.
function painted(/** @type {any} */ g, /** @type {number | string} */ c) {
  const color = new THREE.Color(c),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([color.r, color.g, color.b], i * 3);
  g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3));
  return g;
}
function joined(/** @type {any[]} */ parts, /** @type {any} */ material) {
  const o = new THREE.Mesh(THREE.mergeGeometries(parts), material);
  parts.forEach(g => g.dispose());
  return o;
}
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
function barracks(/** @type {any} */ model, /** @type {number} */ w, /** @type {number} */ d) {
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
function lotHouse(/** @type {string} */ k, /** @type {number} */ w, d, wrecked = false) {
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
function pavingTexture() {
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
function lotGround(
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
// The ring leans back so travellers can see through it from the high street camera.
// Its stone, bronze and luminous inlays share geometry by material.
function drawnRing(/** @type {any} */ frame) {
  const stone = [],
    sigils = [];
  const bronze = 0xb5874a,
    basalt = 0x393642;
  for (const [r, h, y, c] of [
    [1.6, 0.13, 0.07, basalt],
    [1.46, 0.07, 0.17, bronze],
    [1.42, 0.12, 0.26, 0x4b4559],
  ])
    stone.push(
      painted(
        new THREE.CylinderGeometry(r, r + 0.035, h, 16).translate(0, y - 1.53, 0).rotateX(0.5),
        c,
      ),
    );
  for (const r of [1.03, 1.31])
    stone.push(painted(new THREE.TorusGeometry(r, 0.048, 6, 48), bronze));
  for (let i = 0; i < 20; i++) {
    const a = (i * Math.PI) / 10,
      major = i % 5 === 0;
    const block = new THREE.BoxGeometry(0.35, major ? 0.52 : 0.29, major ? 0.51 : 0.39);
    stone.push(
      painted(block.translate(0, 1.17, 0).rotateZ(a), [0x574f67, 0x403952, 0x665e70][i % 3]),
    );
    for (const side of [-1, 1]) {
      const z = side * (major ? 0.264 : 0.2);
      sigils.push(
        painted(
          new THREE.BoxGeometry(major ? 0.16 : 0.073, major ? 0.16 : 0.073, 0.026)
            .rotateZ(Math.PI / 4)
            .translate(0, 1.17, z)
            .rotateZ(a),
          major ? 0xffe6ae : 0x96eeff,
        ),
      );
    }
  }
  for (const side of [-1, 1]) {
    for (const [y, w, h, color] of [
      [0.53, 0.49, 0.46, basalt],
      [0.77, 0.5, 0.08, bronze],
      [1.02, 0.32, 0.44, basalt],
      [1.25, 0.37, 0.075, bronze],
    ]) {
      stone.push(
        painted(
          new THREE.BoxGeometry(w, h, w).translate(side * 1.36, y - 1.53, 0).rotateX(0.5),
          color,
        ),
      );
    }
    sigils.push(
      painted(
        new THREE.ConeGeometry(0.14, 0.45, 5).translate(side * 1.36, -0.02, 0).rotateX(0.5),
        0xa097ff,
      ),
    );
  }
  frame.add(
    shade(joined(stone, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))),
    joined(sigils, new THREE.MeshBasicMaterial({ vertexColors: true })),
  );
  frame.rotation.x = -0.5;
  frame.position.y = 1.53;
}

export function portal(/** @type {any} */ model) {
  const gate = new THREE.Group(),
    frame = new THREE.Group();
  if (model) {
    // The baked ring opens along +X. The gate itself is turned (PORTAL.turn).
    const ring = model.clone();
    ring.name = 'town-portal';
    ring.rotation.y = -Math.PI / 2;
    ring.scale.setScalar(3.2);
    ring.position.y = 0.44575 * 3.2;
    gate.add(ring);
    frame.position.set(0, (0.44575 + 0.035) * 3.2, -0.014 * 3.2);
  } else drawnRing(frame);
  gate.add(frame);
  // Bake spiral filaments once per gate, keeping their motion independent of play.
  const vortex = t3DrawnTex(256, 256, g => {
    g.translate(128, 128);
    const ink = g.createRadialGradient(0, 0, 0, 0, 0, 128);
    for (const [r, color] of /** @type {[number,string][]} */ ([
      [0, '#060417'],
      [0.24, '#180d38'],
      [0.65, '#4832ac'],
      [0.89, '#8e62eb'],
      [1, '#b4faff'],
    ]))
      ink.addColorStop(r, color);
    g.fillStyle = ink;
    g.fillRect(-128, -128, 256, 256);
    for (let i = 0; i < 84; i++) {
      g.rotate(2.4);
      const r = 25 + ((i * 53) % 101);
      g.strokeStyle = ['#ad87ffac', '#73d8ff8c', '#e6d8ff91'][i % 3];
      g.lineWidth = 0.55 + (i % 4);
      g.beginPath();
      g.moveTo(r, 0);
      g.bezierCurveTo(r, r * 0.65, -0.44 * r, r, -r * 0.54, 0.21 * r);
      g.stroke();
      g.fillStyle = '#efffff';
      g.fillRect(r, 0, 2, 2);
    }
  });
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(model ? 0.267 * 3.2 : 1.04, 48),
    new THREE.MeshBasicMaterial({ map: vortex, side: THREE.DoubleSide, transparent: true }),
  );
  frame.add(glow);
  const spill = t3DrawnTex(64, 64, g => {
    const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    fade.addColorStop(0, '#c9aaff');
    fade.addColorStop(0.55, '#7936de91');
    fade.addColorStop(1, '#592aca00');
    g.fillStyle = fade;
    g.fillRect(0, 0, 64, 64);
  });
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(6, 6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({
      map: spill,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  pool.position.y = 0.055;
  gate.add(pool);
  gate.userData.glow = glow;
  return gate;
}
// A short name for a place, with its level where it has one.
function nameOf(/** @type {any} */ q) {
  if (q.empty) return t('sq.lot');
  if (q.p) return `${BLD[q.p.k].e} ${BLD[q.p.k].n} · ${q.p.l}`;
  return t('sq.place.' + q.key);
}

// Keep the panel name unchanged. Its repair message already says what happened.
function buildingTag(/** @type {any} */ q) {
  const building = q.key === 'lodge' ? S.lodge : q.p;
  if (building && building.hp <= 0) {
    const name = q.p ? BLD[q.p.k].n : t('map.lodge');
    return tag(t('sq.wrecked', { name }));
  }
  return tag(nameOf(q));
}

/** The places as built now, the group that draws the lots and the portal, and what they show. */
export const SBP = {
  /** @type {SbPlace[]} */
  list: [],
  /** @type {any} */
  group: null,
  /** @type {any} */
  glow: null,
  sig: '',
  /** The buildings on lots, which fade when they stand between the camera and your champion.
   * @type {{ box: any, inverse: any, mats: any[], hidden: boolean }[]} */
  fade: [],
};
// What the lots and places show now: a new building, a level up or a wreck draws them again.
const sigNow = () =>
  JSON.stringify([
    S.plots.map(p => (p ? [p.k, p.l, p.hp <= 0] : 0)),
    S.lodge ? S.lodge.hp <= 0 : 0,
  ]);
/**
 * Builds the places in the scene, or again when what is built has changed (cheap to ask each
 * frame). Fills BUILT (js/stonebridgeblock.js) with what stands on the lots, for walking.
 */
export function sbPlaces(/** @type {any} */ scene) {
  const sig = sigNow() + Number(!!scene.userData.portal) + Number(!!scene.userData.barracks);
  if (SBP.group && SBP.sig === sig && SBP.group.parent === scene) return;
  if (SBP.group) {
    SBP.group.parent?.remove(SBP.group);
    t3Free(SBP.group);
  }
  SBP.sig = sig;
  const g = new THREE.Group(),
    list = /** @type {SbPlace[]} */ ([]);
  BUILT.length = 0;
  SBP.fade = [];
  nightDrop();
  const add = (/** @type {SbPlace} */ p, /** @type {number} */ y) => {
    p.tag.position.set((p.box.min.x + p.box.max.x) / 2, y, (p.box.min.z + p.box.max.z) / 2);
    g.add(p.tag);
    list.push(p);
  };
  const spots = placeSpots(S.plots),
    paving = pavingTexture();
  for (const q0 of twPlaces()) {
    const q = { ...q0, n: q0.p ? q0.n : nameOf(q0) },
      spot = spots[q.key];
    if (!spot) continue;
    const door = placeDoor(q.p && spot.lot ? { lot: spot.lot, at: spot.at } : spot);
    // A fixed place, in the building it moved into.
    if (typeof q.key === 'string' && spot.model && spot.m) {
      const s = modelSpot(spot.model, spot.m);
      q.model = spot.model;
      add({ q, ...s, tag: buildingTag(q) }, s.box.max.y + 0.9);
      continue;
    }
    if (q.key === 'portal') {
      const [x, z] = spot.at,
        turn = Math.atan2(-x, -z) + PORTAL.turn,
        o = portal(scene.userData.portal),
        y = heightAt(x, z);
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      SBP.glow = o.userData.glow;
      BUILT.push({ x, z, turn, hw: 1.9, hd: 0.9 });
      const box = new THREE.Box3(
        new THREE.Vector3(x - 1.5, y, z - 1.5),
        new THREE.Vector3(x + 1.5, y + 3, z + 1.5),
      );
      add(
        {
          q,
          box,
          door: [door.x, door.z],
          tag: tag(t('sq.place.portal')),
        },
        y + 3.5,
      );
      continue;
    }
    if (typeof q.key !== 'number') continue;
    // A plot: in its own Stonebridge building (the first of its kind), else on its lot.
    if (q.p && spot.model && spot.m) {
      const s = modelSpot(spot.model, spot.m);
      add({ q, ...s, tag: buildingTag(q) }, s.box.max.y + 0.9);
      q.inLot = false;
      q.model = spot.model;
    }
    const lot = spot.lot;
    if (!lot) continue;
    const [x, z, turn, w, d] = lot,
      y = heightAt(x, z),
      onLot = q.p && q.inLot !== false;
    STAKED[q.key] = !q.p;
    const ground = lotGround(w, d, paving, !q.p);
    ground.position.set(x, y, z);
    ground.rotation.y = turn;
    g.add(ground);
    // A plot whose building stands in its own Stonebridge building leaves its lot bare.
    if (q.p && !onLot) continue;
    let top = y + 1.6;
    if (onLot) {
      const wrecked = q.p.hp <= 0,
        hw = w - 1.4,
        hd = d - 1.4,
        model = !wrecked && q.p.k === 'barracks' && scene.userData.barracks,
        o = model ? barracks(model, hw, hd) : lotHouse(q.p.k, hw, hd, wrecked);
      o.position.set(x, y, z);
      o.rotation.y = turn;
      g.add(o);
      BUILT.push({ x, z, turn, hw: hw / 2 + 0.35, hd: hd / 2 + 0.35 });
      o.updateMatrixWorld(true);
      const mats = /** @type {any[]} */ ([]);
      o.traverse((/** @type {any} */ p) => p.isMesh && mats.push(p.material));
      // A world-aligned box on a diagonal plot can contain its own front
      // door. Test the camera in the house's local coordinates instead.
      SBP.fade.push({
        box: new THREE.Box3(
          new THREE.Vector3(-hw / 2 - 0.1, 0, -hd / 2 - 0.1),
          new THREE.Vector3(hw / 2 + 0.1, wrecked ? 1.4 : 5.65, hd / 2 + 0.1),
        ),
        inverse: o.matrixWorld.clone().invert(),
        mats,
        hidden: false,
      });
      nightAdd(o, null, o.userData.panes);
      top = y + (wrecked ? 2.2 : 6);
    }
    const box = new THREE.Box3().setFromObject(ground);
    box.max.y = top;
    add(
      {
        q,
        box,
        door: [door.x, door.z],
        tag: buildingTag(q),
      },
      top + 0.6,
    );
  }
  // The square's things to look at and trade at: the fountain, the notice board and the stalls.
  for (const [name, ...m] of PLACES.placed) {
    const pr = TPROPS.find(p => p.k === /** @type {any} */ (PROP_OF)[name]);
    if (!pr) continue;
    const s = modelSpot(name, m);
    list.push({ pr, ...s, tag: null });
  }
  scene.add(g);
  SBP.group = g;
  SBP.list = list;
}
// Each frame: the portal's glow turns and breathes, names show only near your champion, and a
// building on a lot between the camera and your champion (standing at x, y, z) fades.
export function sbPlacesStep(
  /** @type {number} */ dt,
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ z,
  /** @type {any} */ cam,
) {
  const eye = new THREE.Vector3(x, y + 1, z),
    dir = cam.position.clone().sub(eye),
    far = dir.lengthSq(),
    ray = new THREE.Raycaster(eye, dir.normalize()).ray,
    hit = new THREE.Vector3();
  for (const f of SBP.fade) {
    const local = ray.clone().applyMatrix4(f.inverse);
    const hide = !!local.intersectBox(f.box, hit) && hit.distanceToSquared(local.origin) < far;
    if (f.hidden === hide) continue;
    f.hidden = hide;
    for (const m of f.mats) {
      m.transparent = hide;
      m.opacity = hide ? 0.18 : 1;
      m.depthWrite = !hide;
      m.needsUpdate = true;
    }
  }
  if (SBP.glow && tfxOn()) {
    SBP.glow.rotation.z += dt * 0.42;
    SBP.glow.material.opacity = 0.92 + Math.sin(SBP.glow.rotation.z * 4) * 0.08;
  }
  if (cam.isPerspectiveCamera) placeNames(cam, eye);
}

// Share the space left by the controls, the champion and the roof signs with the door label.
const occupied = /** @type {DOMRect[]} */ ([]);
/** Keeps a spot on the view for something drawn this frame. */
export const claim = (/** @type {DOMRect} */ box) => occupied.push(box);
export function fits(/** @type {DOMRect} */ box) {
  return !occupied.some(
    r =>
      box.right + 4 > r.left &&
      box.left - 4 < r.right &&
      box.bottom + 4 > r.top &&
      box.top - 4 < r.bottom,
  );
}
function placeNames(/** @type {any} */ cam, /** @type {any} */ eye) {
  const view = document.getElementById('tcv')?.getBoundingClientRect();
  if (!view?.height) return;
  const { width: W, height: H } = view;
  occupied.length = 0;
  for (const el of document.querySelectorAll(
    '#fsay, #tbar, #townwalk .sqLens, #tpan:not(.tk), .tk-box, .tk-acts, .callbox:not(.off), #townwalk .nbub, #townwalk .stick-home',
  )) {
    const r = el.getBoundingClientRect();
    if (r.width && r.height)
      occupied.push(new DOMRect(r.left - view.left, r.top - view.top, r.width, r.height));
  }
  // (The stores: one row of small chips.)
  const chips = document.querySelector('#thud .hud'),
    first = chips?.firstElementChild?.getBoundingClientRect(),
    last = chips?.lastElementChild?.getBoundingClientRect();
  if (first && last)
    occupied.push(
      new DOMRect(
        first.left - view.left,
        first.top - view.top,
        last.right - first.left,
        last.height,
      ),
    );
  cam.updateMatrixWorld();
  const head = new THREE.Vector3(eye.x, eye.y + 0.5, eye.z).project(cam),
    foot = new THREE.Vector3(eye.x, eye.y - 1, eye.z).project(cam);
  occupied.push(
    new DOMRect(
      ((head.x + 1) * W) / 2 - 44,
      ((1 - head.y) * H) / 2 - 18,
      88,
      ((head.y - foot.y) * H) / 2 + 30,
    ),
  );
  headsPlace(cam, W, H);
  // Let the closest door win when two signs would overlap.
  const distance = p => Math.hypot(p.door[0] - eye.x, p.door[1] - eye.z);
  const near = SBP.list.filter(({ tag }) => {
    if (!tag) return false;
    tag.visible = false;
    return Math.hypot(tag.position.x - eye.x, tag.position.z - eye.z) < NAME_NEAR;
  });
  for (const { tag } of near.sort((a, b) => distance(a) - distance(b))) {
    const v = tag.position.clone().applyMatrix4(cam.matrixWorldInverse),
      depth = -v.z;
    if (depth <= cam.near || depth >= cam.far) continue;
    v.applyMatrix4(cam.projectionMatrix);
    // Keep the painted letters at 12–15 screen pixels even under a close roof.
    const px = Math.min(15, Math.max(12, H / 30)) / 34,
      w = tag.userData.card * px,
      h = tag.material.map.image.height * px,
      box = new DOMRect(((1 + v.x) * W) / 2 - w / 2, ((1 - v.y) * H) / 2 - h / 2, w, h);
    if (box.left < 6 || box.right > W - 6 || box.top < 36 || box.bottom > H - 54 || !fits(box))
      continue;
    const scale = (px * 2 * depth) / (H * cam.projectionMatrix.elements[5]),
      image = tag.material.map.image;
    tag.scale.set(image.width * scale, image.height * scale, 1);
    tag.visible = true;
    occupied.push(box);
  }
}
// Use the door first, then step beside it if the name would hide the champion or another sign.
export function sbDoorName(x, y, w, W, H) {
  const clampX = a => Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, a)),
    clampY = b => Math.max(45, Math.min(H - 63, b));
  for (const dy of [0, -24, 24, -48, 48, -72, 72]) {
    for (const dx of [0, w / 2 + 52, -w / 2 - 52]) {
      const cx = clampX(x + dx),
        cy = clampY(y + dy);
      if (fits(new DOMRect(cx - w / 2, cy - 9, w, 18))) return [cx, cy];
    }
  }
  return [clampX(x), clampY(y)];
}
// The place a tap's ray meets first, or null.
export function sbPick(/** @type {any} */ ray) {
  let best = /** @type {SbPlace | null} */ (null),
    near = Infinity;
  const hit = new THREE.Vector3();
  for (const p of SBP.list)
    if (ray.intersectBox(p.box, hit)) {
      const d = hit.distanceTo(ray.origin);
      // Buildings before the square's small things, when a tap meets both.
      const k = d + (p.pr ? 3 : 0);
      if (k < near) {
        near = k;
        best = p;
      }
    }
  return best;
}
