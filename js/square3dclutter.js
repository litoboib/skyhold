// The dry grass that hugs the walls of a dressed street (WEEDS in js/stonebridgetrim.js says where;
// the lantern post, broken fence and stones there are models, js/stonebridgedress.js). Drawn here, not
// a model: each clump is three flat cards of blades leaning out from its middle, and every clump is
// in one mesh, so one thing to draw. It takes the town's own light, so it darkens with the hour and
// in a house's shade; it throws none. Nothing here blocks walking.
import { SET } from './settings.js';
import { weedSpots } from './stonebridgetrim.js';
import { heightAt } from './stonebridgeground.js';
import { t3DrawnTex } from './town3dkit.js';
import { gfxAuto } from './town3dgfx.js';

const CARDS = 3,
  LEAN = 0.5, // how far a card tips outwards (radians): the camera looks down on them
  WIDE = 0.72,
  TALL = 0.56,
  // Rust, straw, olive and grey-brown (the owner's dried grass models, 26 December 2026).
  TINTS = [0x7d5438, 0xb0986a, 0x77754c, 0x8d7f68, 0xa3875a, 0x7f7350];

// A card's picture: pale blades fanning out from the foot, tinted by each clump's own colour.
function blades() {
  let seed = 811;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return t3DrawnTex(256, 128, g => {
    for (let i = 0; i < 62; i++) {
      // The tall ones first, in the middle; short ones over them, further out.
      const near = i / 61,
        x = 128 + (rand() - 0.5) * (60 + 110 * near),
        lean = (x - 128) * 0.35 + (rand() - 0.5) * 50,
        top = 126 - (118 - 62 * near) * (0.62 + 0.38 * rand()),
        half = 1.7 + rand() * 1.3,
        shade = Math.round(135 + 120 * rand());
      g.fillStyle = `rgb(${shade},${shade},${Math.round(shade * 0.94)})`;
      g.beginPath();
      g.moveTo(x - half, 128);
      g.quadraticCurveTo(x - half + lean * 0.2, (128 + top) / 2, x + lean, top);
      g.quadraticCurveTo(x + half + lean * 0.3, (128 + top) / 2, x + half, 128);
      g.fill();
    }
  });
}

/** Adds the grass to the scene; call what it returns each frame. @param {any} scene */
export function streetGrass(scene) {
  const spots = weedSpots(),
    at = /** @type {number[]} */ ([]),
    up = /** @type {number[]} */ ([]),
    uv = /** @type {number[]} */ ([]),
    tint = /** @type {number[]} */ ([]),
    index = /** @type {number[]} */ ([]),
    color = new THREE.Color();
  for (const [x, z, size, turn, own] of spots) {
    const y = heightAt(x, z) - 0.02,
      bright = 0.85 + 0.35 * ((own * 7) % 1);
    color.set(TINTS[Math.floor(own * TINTS.length)]);
    for (let c = 0; c < CARDS; c++) {
      const a = turn + (c * 2 * Math.PI) / CARDS,
        [sin, cos] = [Math.sin(a), Math.cos(a)],
        first = at.length / 3,
        w = (WIDE * size) / 2,
        h = TALL * size * (0.8 + 0.4 * ((own * 13 + c * 0.37) % 1));
      for (const [side, top] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        const out = top * h * Math.sin(LEAN) - 0.03,
          // (darker at the foot, where little light reaches)
          k = bright * (top ? 1 : 0.42);
        at.push(
          x + cos * side * w + sin * out,
          y + top * h * Math.cos(LEAN),
          z - sin * side * w + cos * out,
        );
        up.push(0, 1, 0);
        uv.push((side + 1) / 2, top);
        tint.push(color.r * k, color.g * k, color.b * k);
      }
      // Both sides, each lit from above as grass is (a material's own second side is lit from below).
      for (const i of [0, 1, 2, 0, 2, 3, 2, 1, 0, 3, 2, 0]) index.push(first + i);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  geo.setIndex(index);
  const mesh = new THREE.Mesh(
    geo,
    new THREE.MeshLambertMaterial({ map: blades(), vertexColors: true, alphaTest: 0.35 }),
  );
  mesh.name = 'street-grass';
  mesh.receiveShadow = true;
  scene.add(mesh);
  const each = index.length / spots.length,
    few = Math.ceil(spots.length / 2) * each;
  return () => geo.setDrawRange(0, (SET.gfx || gfxAuto()) === 'low' ? few : index.length);
}
