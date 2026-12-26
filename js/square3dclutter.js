// The green tufts and wildflowers along Stonebridge's walls (js/stonebridgeclutter.js says where; the
// stones there are a model). Drawn here, not a model: each is three flat cards of blades leaning out
// from its middle, and all in view are drawn in two goes, the plain ones and those in flower. It takes the town's own light, so it darkens with the hour and in a house's shade; it throws
// none. Nothing here blocks walking.
import { have } from './core.js';
import { SET } from './settings.js';
import { blooms, weedSpots } from './stonebridgeclutter.js';
import { heightAt } from './stonebridgeground.js';
import { t3DrawnTex } from './town3dkit.js';
import { gfxAuto } from './town3dgfx.js';
import { inSight } from './shade3d.js';
import { lens } from './square3dview.js';

const CARDS = 3,
  LEAN = 0.5, // how far a card tips outwards (radians): the camera looks down on them
  WIDE = 0.78,
  TALL = 0.52,
  CELL = 5, // the town is looked at in squares this wide: those in view are drawn
  // Fresh greens, and one a little olive.
  GREENS = [0x657f42, 0x56713b, 0x748a4d, 0x7b7f4a],
  // White, yellow and a few blue: each colours its flowers and hardly shows in their dark leaves.
  FLOWERS = [0xffffff, 0xffffff, 0xffffff, 0xffd84f, 0xffd84f, 0xffd84f, 0x8aa8ff];

/** Whether the picture is drawn at Low: half the grass, half the stones. */
export const sparse = () => (SET.gfx || gfxAuto()) === 'low';

// A card's picture: soft blades fanning out from the foot, pale (each tuft has its own green) or, for
// those in flower, green with small pale flowers over them.
function blades(/** @type {boolean} */ flowers) {
  let seed = 811;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return t3DrawnTex(256, 128, g => {
    const heads = /** @type {[number, number][]} */ ([]);
    for (let i = 0; i < 52; i++) {
      // The tall ones first, in the middle; short ones over them, further out.
      const near = i / 51,
        x = 128 + (rand() - 0.5) * (56 + 50 * near),
        lean = (x - 128) * (0.8 + 0.8 * near) + (rand() - 0.5) * 44,
        top = 126 - (112 - 50 * near) * (0.62 + 0.38 * rand()),
        half = 1.9 + rand() * 1.4,
        shade = (150 + 105 * rand()) / 255;
      const [r, gr, b] = flowers ? [100, 126, 66] : [255, 255, 236];
      g.fillStyle = `rgb(${r * shade},${gr * shade},${b * shade})`;
      g.beginPath();
      g.moveTo(x - half, 128);
      g.quadraticCurveTo(x - half + lean * 0.2, (128 + top) / 2, x + lean, top);
      g.quadraticCurveTo(x + half + lean * 0.3, (128 + top) / 2, x + half, 128);
      g.fill();
      if (i % 7 === 2) heads.push([x + lean, Math.max(10, top)]);
    }
    if (!flowers) return;
    for (const [x, y] of heads) {
      g.fillStyle = '#ffffff';
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * 2 * Math.PI + x;
        g.beginPath();
        g.arc(x + 5 * Math.cos(a), y + 5 * Math.sin(a), 4.2, 0, 2 * Math.PI);
        g.fill();
      }
      g.fillStyle = '#d79a2c';
      g.beginPath();
      g.arc(x, y, 3, 0, 2 * Math.PI);
      g.fill();
    }
  });
}
// One clump, a unit in size.
function clump() {
  const at = /** @type {number[]} */ ([]),
    up = /** @type {number[]} */ ([]),
    uv = /** @type {number[]} */ ([]),
    shade = /** @type {number[]} */ ([]),
    index = /** @type {number[]} */ ([]);
  for (let c = 0; c < CARDS; c++) {
    const a = (c * 2 * Math.PI) / CARDS,
      [sin, cos] = [Math.sin(a), Math.cos(a)],
      h = TALL * [1, 0.8, 1.15][c];
    for (const [side, top] of [
      [-1, 0],
      [1, 0],
      [1, 1],
      [-1, 1],
    ]) {
      const out = top * h * Math.sin(LEAN) - 0.03,
        w = (side * WIDE) / 2;
      at.push(cos * w + sin * out, top * h * Math.cos(LEAN), cos * out - sin * w);
      up.push(0, 1, 0);
      uv.push((side + 1) / 2, top);
      // (darker at the foot, where little light reaches)
      const k = top ? 1 : 0.5;
      shade.push(k, k, k);
    }
    // Both sides, each lit from above as grass is (a material's own second side is lit from below).
    for (const i of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) index.push(4 * c + i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  geo.setIndex(index);
  return geo;
}

/** Adds the grass to the scene; call what it returns each frame. @param {any} scene */
export function streetGrass(scene) {
  const spots = weedSpots(),
    plain = tufts(
      scene,
      'street-grass',
      spots.filter(s => !blooms(s[4])),
    ),
    flowers = tufts(
      scene,
      'street-flowers',
      spots.filter(s => blooms(s[4])),
    );
  return () => {
    plain();
    flowers();
  };
}
function tufts(
  /** @type {any} */ scene,
  /** @type {string} */ name,
  /** @type {ReturnType<typeof weedSpots>} */ spots,
) {
  const flowers = name === 'street-flowers',
    tints = flowers ? FLOWERS : GREENS,
    /** @type {Map<string, { list: typeof spots, places: Float32Array, tints: Float32Array, ball: any }>} */
    cells = new Map();
  for (const s of spots) {
    const k = Math.floor(s[0] / CELL) + ',' + Math.floor(s[1] / CELL);
    let c = cells.get(k);
    if (!c) {
      const [i, j] = k.split(',').map(v => (+v + 0.5) * CELL),
        ball = new THREE.Sphere(new THREE.Vector3(i, heightAt(i, j) + 0.4, j), CELL * 0.71 + 1);
      cells.set(k, (c = { list: [], places: new Float32Array(), tints: new Float32Array(), ball }));
    }
    c.list.push(s);
  }
  const at = new THREE.Matrix4(),
    spin = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    color = new THREE.Color();
  for (const c of cells.values()) {
    // Every other one first: Low draws only those, spread as evenly as the whole.
    c.list = [...c.list.filter((_, i) => i % 2 === 0), ...c.list.filter((_, i) => i % 2)];
    c.places = new Float32Array(c.list.length * 16);
    c.tints = new Float32Array(c.list.length * 3);
    c.list.forEach(([x, z, size, turn, own], i) => {
      at.compose(
        new THREE.Vector3(x, heightAt(x, z) - 0.05, z),
        spin.setFromAxisAngle(up, turn),
        new THREE.Vector3(size, size * (0.85 + 0.3 * ((own * 13) % 1)), size),
      ).toArray(c.places, i * 16);
      color
        .set(tints[Math.floor(((own * 97) % 1) * tints.length)])
        .multiplyScalar(flowers ? 1 : 0.85 + 0.3 * ((own * 71) % 1))
        .toArray(c.tints, i * 3);
    });
  }
  const mesh = new THREE.InstancedMesh(
    clump(),
    new THREE.MeshLambertMaterial({ map: blades(flowers), vertexColors: true, alphaTest: 0.35 }),
    spots.length,
  );
  mesh.name = name;
  mesh.frustumCulled = false; // (only what is in view is given to it)
  mesh.receiveShadow = true;
  mesh.setColorAt(0, color); // (makes room for every clump's colour)
  const tint = mesh.instanceColor;
  have(tint);
  scene.add(mesh);
  let was = '';
  return () => {
    // Low draws half of it. So does the camera pulled right out, bit by bit: the clumps lie closer
    // together in the picture, and there are far more in it.
    const share = sparse() ? 0.5 : Math.ceil(8 * Math.min(1, (1.8 / lens.distance) ** 2)) / 8;
    let now = String(share),
      n = 0;
    const seen = [...cells].filter(([, c]) => inSight(c.ball));
    for (const [k] of seen) now += ' ' + k;
    if (now === was) return;
    was = now;
    for (const [, { list, places, tints: own }] of seen) {
      const some = Math.ceil(list.length * share);
      mesh.instanceMatrix.array.set(places.subarray(0, some * 16), n * 16);
      tint.array.set(own.subarray(0, some * 3), n * 3);
      n += some;
    }
    mesh.count = n;
    mesh.visible = !!n;
    for (const part of [mesh.instanceMatrix, tint]) {
      part.clearUpdateRanges();
      part.addUpdateRange(0, n * part.itemSize);
      part.needsUpdate = true;
    }
  };
}
