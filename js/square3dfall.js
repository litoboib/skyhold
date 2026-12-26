// Rain and snow falling over Stonebridge (the owner, 26 December 2026: "let rain and snow fall in the
// town too"). One mesh of points for each, moved by the graphics chip itself as the snow over the
// Frozen Reach is (js/delve3dpaint.js): a frame sends only the time and where the camera looks. They
// fill a box round there, and one that leaves it comes back in on the other side. Purely a look.
import { SET } from './settings.js';
import { gfxAuto } from './town3dgfx.js';

const BOX = [20, 9, 15];
// n flakes or drops (low: on the Low picture), how fast they fall, how far the wind carries them
// and how much they sway, their size and how see-through they are.
const KINDS = {
  snow: {
    n: 800,
    low: 320,
    fall: 1.1,
    wind: 0.3,
    sway: 0.35,
    size: 0.24,
    tall: 1,
    col: 0xf4fbff,
    a: 0.8,
  },
  rain: {
    n: 1000,
    low: 400,
    fall: 13,
    wind: 1.6,
    sway: 0,
    size: 0.9,
    tall: 0.1,
    col: 0xd9e8f6,
    a: 0.85,
  },
};
/** @param {import('three').Scene} scene @param {'snow' | 'rain'} kind */
function fallOf(scene, kind) {
  const K = KINDS[kind],
    geo = new THREE.BufferGeometry(),
    at = new Float32Array(K.n * 3),
    own = new Float32Array(K.n * 3); // size, speed, sway
  for (let i = 0; i < K.n; i++) {
    at.set(
      BOX.map(b => Math.random() * b),
      i * 3,
    );
    own.set([0.5 + Math.random() ** 2, 0.7 + Math.random() * 0.6, Math.random() * 7], i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('aOwn', new THREE.BufferAttribute(own, 3));
  const mat = new THREE.PointsMaterial({
      color: K.col,
      size: K.size,
      transparent: true,
      opacity: K.a,
      depthWrite: false,
      fog: false,
    }),
    time = { value: 0 },
    look = { value: new THREE.Vector3() };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: time, uLook: look });
    sh.vertexShader =
      'attribute vec3 aOwn;\nuniform float uT;\nuniform vec3 uLook;\nvarying float vShow;\n' +
      sh.vertexShader
        .replace(
          '#include <begin_vertex>',
          `vec3 box = vec3(${BOX.map(b => b.toFixed(1)).join(', ')});
        vec3 from = vec3(uLook.x - box.x * 0.5, uLook.y - 1.0, uLook.z - box.z * 0.6);
        vec3 transformed = position + uT * vec3(${K.wind.toFixed(2)}, -${K.fall.toFixed(2)} * aOwn.y, 0.05);
        transformed.x += sin(uT * 0.8 + aOwn.z) * ${K.sway.toFixed(2)};
        transformed = from + mod(transformed - from, box);
        vShow = smoothstep(0.0, 0.5, transformed.y - from.y)
          * (1.0 - smoothstep(box.y - 1.5, box.y, transformed.y - from.y));`,
        )
        .replace('gl_PointSize = size;', 'gl_PointSize = size * aOwn.x;');
    // A flake is a soft round dot; a drop is a thin streak down the middle of its point.
    sh.fragmentShader =
      'varying float vShow;\n' +
      sh.fragmentShader.replace(
        '#include <map_particle_fragment>',
        `vec2 q = gl_PointCoord - 0.5;
        q.x /= ${K.tall.toFixed(2)};
        diffuseColor.a *= vShow * (1.0 - smoothstep(0.2, 0.5, length(q)));`,
      );
  };
  mat.customProgramCacheKey = () => 'townfall-' + kind;
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  return { K, geo, mesh, time, look };
}
/** The town's falling weather. @param {import('three').Scene} scene */
export function townFall(scene) {
  const snow = fallOf(scene, 'snow'),
    rain = fallOf(scene, 'rain');
  /** Every frame. @param {string} k the weather @param {import('three').Vector3} to where the
   * camera looks @param {number} t seconds of falling so far @param {boolean} moving */
  return (k, to, t, moving) => {
    for (const f of [snow, rain]) {
      const on = moving && (f === snow ? k === 'snow' : k === 'rain' || k === 'storm');
      f.mesh.visible = on;
      if (!on) continue;
      f.time.value = t;
      f.look.value.copy(to);
      f.geo.setDrawRange(0, (SET.gfx || gfxAuto()) === 'low' ? f.K.low : f.K.n);
    }
  };
}
