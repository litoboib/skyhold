// What gives the Great Square life: its flower tubs, lamplight and the fountain's water.

import { wxNow } from './weather.js';
import { tfxOn } from './townfx.js';
import { PLACES } from './stonebridgeplaces.js';
import { SB, at } from './stonebridge.js';
import { DRAWN, heightAt } from './stonebridgeground.js';
import { BANKS, bankAt, bankHigh, bankWide } from './stonebridgetrim.js';
import { t3DrawnTex } from './town3dkit.js';
import { inSight } from './shade3d.js';
import { SQ } from './square3d.js';
import { lambert, solid } from './square3dground.js';
import { edgeMist } from './square3dmist.js';
import { townFall } from './square3dfall.js';

// Where the lantern is on the wooden post's model: across and up (its middle is 0, 0).
export const LANTERN = [-0.135, 0.095];
// Where the crystal hangs in the crystal lamps, as parts of the model's width and height.
const CRYSTAL = /** @type {Record<string, number[]>} */ ({
  'crystal-lamp': [0.8, 0.54],
  'wall-lamp': [0.73, 0.31],
});
/** Where a placed crystal lamp's light is, [x, y, z] (null: it is no crystal lamp).
 * @param {string} name @param {number[]} m */
export function crystalAt(name, m) {
  if (!CRYSTAL[name]) return null;
  const [a, b] = CRYSTAL[name],
    box = PLACES.models[name].box,
    x = box[0] + a * (box[3] - box[0]),
    y = box[1] + b * (box[4] - box[1]),
    z = (box[2] + box[5]) / 2;
  return [0, 1, 2].map(i => m[i] * x + m[i + 3] * y + m[i + 6] * z + m[i + 9]);
}

// How big the fountain stands, against the size its water was first drawn for (two thirds: the
// owner's choice, 26 December 2026; its stone follows from the grey box, FOUNTAIN).
const BASIN = 0.65;
// The square's flower tubs, lamplight and fountain water share geometry or textures.
export function squareLife(scene, hemi, sun) {
  const mist = edgeMist(scene, DRAWN[0].r),
    fall = townFall(scene);
  let seed = 4241,
    time = 0;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tau = 2 * Math.PI;
  const leaf = t3DrawnTex(128, 128, g => {
    for (let i = 0; i < 125; i++) {
      const a = rand() * tau,
        r = rand() * 53;
      g.fillStyle = ['#253e30', '#3c5632', '#536632', '#76843f', '#97a04d'][Math.floor(i / 25)];
      g.beginPath();
      g.ellipse(64 + r * Math.cos(a), 64 + r * Math.sin(a), 4 + rand() * 8, 3, a + rand(), 0, 7);
      g.fill();
    }
  });
  const bloom = t3DrawnTex(64, 64, g => {
    for (let i = 0; i < 6; i++) {
      g.fillStyle = '#f2d7ae';
      g.beginPath();
      g.ellipse(
        32 + 16 * Math.cos((i * tau) / 6),
        32 + 16 * Math.sin((i * tau) / 6),
        13,
        10,
        (i * tau) / 6,
        0,
        7,
      );
      g.fill();
    }
    g.fillStyle = '#d99039';
    g.beginPath();
    g.arc(32, 32, 10, 0, 7);
    g.fill();
  });
  const dots = (positions, map, size, color) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const points = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ map, size, color, alphaTest: 0.4 }),
    );
    scene.add(points);
    return points;
  };
  const bushes = [],
    flowers = [],
    pots = [],
    bands = [],
    lamps = [],
    crystals = [];
  function plant(x, z, h, r) {
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        d = Math.sqrt(rand()) * r;
      const px = x + d * Math.cos(a),
        pz = z + d * Math.sin(a),
        y = h + 0.2 * (1 - d / r) + rand() * 0.12;
      bushes.push(px, y, pz);
      if (i % 2) flowers.push(px, y + 0.16, pz);
    }
  }
  for (const [name, ...m] of PLACES.placed) {
    const x = m[9],
      z = m[11];
    if (name === 'lamp') {
      // The lantern hangs off the post towards local -X. The model is centred
      // between its foot and its arm (LAMP in tools/greybox/).
      const bounds = PLACES.models.lamp.box;
      const h = bounds[4] - bounds[1];
      lamps.push([x - m[0] * 0.07 * h, m[10] + m[4] * (bounds[1] + 0.72 * h), z - m[2] * 0.07 * h]);
    }
    const crystal = crystalAt(name, m);
    if (crystal) crystals.push(crystal);
    // (the wooden post hangs its lantern from an arm, in the model's own space)
    if (name === 'lantern-post') {
      const [lx, ly] = LANTERN;
      lamps.push([
        m[0] * lx + m[3] * ly + x,
        m[1] * lx + m[4] * ly + m[10],
        m[2] * lx + m[5] * ly + z,
      ]);
    }
    if (name === 'bench') {
      for (const side of [-0.68, 0.68]) {
        const base = heightAt(x, z),
          px = x + m[0] * side,
          pz = z + m[2] * side;
        pots.push(new THREE.CylinderGeometry(0.34, 0.23, 0.46, 10).translate(px, base + 0.25, pz));
        for (const y of [0.13, 0.43])
          bands.push(
            new THREE.CylinderGeometry(
              y > 0.3 ? 0.35 : 0.28,
              y > 0.3 ? 0.35 : 0.28,
              0.055,
              10,
            ).translate(px, base + y, pz),
          );
        plant(px, pz, base + 0.53, 0.31);
      }
    }
  }
  // Leaves and a few flowers all over the grass banks (js/square3dtrim.js draws the ground of them).
  for (const b of BANKS)
    for (const run of b.runs)
      for (let r = run[0]; r < run[run.length - 2]; r += 0.13) {
        const w = bankWide(run, r),
          part = 0.04 + rand() * 0.92;
        if (rand() > w / 1.7) continue;
        const [x, z] = bankAt(b, r, 0.2 + part * w),
          y = bankHigh(part, w) + 0.1;
        bushes.push(x, y, z);
        if (rand() < 0.16) flowers.push(x, y + 0.17, z);
      }
  for (const list of [pots, bands]) {
    const mesh = solid(THREE.mergeGeometries(list), lambert(list === pots ? 0x79442a : 0xc2995b));
    scene.add(mesh);
    list.forEach(g => g.dispose());
  }
  dots(bushes, leaf, 0.49, 0xffffff);
  dots(flowers, bloom, 0.145, 0xffcfbd);
  const glowing = (/** @type {string[]} */ ...hues) =>
      t3DrawnTex(64, 64, g => {
        const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        [0, 0.22, 1].forEach((far, i) => gradient.addColorStop(far, hues[i]));
        g.fillStyle = gradient;
        g.fillRect(0, 0, 64, 64);
      }),
    glow = glowing('#fffdea', '#ffc26499', '#ff742300');
  // The sconces share the same two nearby lights as the rest of town.
  for (const { deg } of SB.streets) {
    const [x, z] = at(deg, DRAWN[0].r - 1.02),
      [u, v] = at(deg + 90, 1.87);
    for (const side of [-1, 1]) lamps.push([x + side * u, heightAt(x, z) + 2.52, z + side * v]);
  }
  const halos = [
    dots(lamps.flat(), glow, 2.2, 0xffffff),
    dots(crystals.flat(), glowing('#eafcff', '#64c2ff99', '#2374ff00'), 1.8, 0xffffff),
  ];
  for (const h of halos)
    Object.assign(h.material, {
      transparent: true,
      depthWrite: false,
      alphaTest: 0,
      blending: THREE.AdditiveBlending,
    });
  const lights = [new THREE.PointLight(0xffa451, 4, 6.5), new THREE.PointLight(0xffa451, 4, 6.5)];
  scene.add(...lights);
  // (its numbers are those of the fountain at its first, larger size)
  // Falling beads follow eight parabolic streams from the middle bowl to the pool.
  const water = solid(
    new THREE.CircleGeometry(2.93, 72),
    new THREE.MeshBasicMaterial({ color: 0x39878e, transparent: true, opacity: 0.79 }),
    false,
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 2.17 * BASIN;
  water.scale.setScalar(BASIN);
  scene.add(water);
  const drops = dots(new Float32Array(8 * 58 * 3), glow, 0.13 * BASIN, 0xc3faff);
  drops.scale.setScalar(BASIN);
  drops.frustumCulled = false;
  Object.assign(drops.material, {
    transparent: true,
    depthWrite: false,
    alphaTest: 0.03,
    blending: THREE.AdditiveBlending,
  });
  // Eight rings that widen and fade where the streams land: one mesh, so one thing to draw.
  const ring = new THREE.RingGeometry(0.93, 1, 32).rotateX(-Math.PI / 2),
    ringAt = ring.attributes.position,
    waves = new THREE.Mesh(
      THREE.mergeGeometries(Array(8).fill(ring)),
      new THREE.MeshBasicMaterial({
        color: 0xb9ffff,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
      }),
    ),
    waveAt = waves.geometry.attributes.position,
    waveFade = new THREE.Float32BufferAttribute(new Float32Array(waveAt.count * 4).fill(1), 4);
  waves.geometry.setAttribute('color', waveFade);
  waves.scale.setScalar(BASIN);
  waves.position.y = 2.19 * BASIN;
  waves.frustumCulled = false;
  scene.add(waves);
  const basin = new THREE.Sphere(new THREE.Vector3(0, 4 * BASIN, 0), 4 * BASIN);
  // Leaves, flowers and water take no light of their own accord: they darken with the hour here.
  const unlit = scene.children
    .filter(o => (o.isPoints && !halos.includes(o)) || o === water || o === waves)
    .map(o => ({ color: o.material.color, day: o.material.color.clone() }));
  let phase = '',
    hazeStart = 0,
    hazeDepth = 0;
  return dt => {
    const moving = tfxOn();
    if (moving) time += dt;
    const weather = wxNow(),
      night = weather.phase === 'night',
      twilight = ['dawn', 'dusk'].includes(weather.phase);
    if (phase !== weather.phase + weather.k) {
      phase = weather.phase + weather.k;
      const wet = ['rain', 'storm', 'snow', 'fog'].includes(weather.k),
        misty = weather.k === 'fog';
      // The sky and the paving bounce much cooler light than the fires at night.
      hemi.color.set(night ? 0xa5c5ff : twilight ? 0xb2c7ef : 0xcbdfff);
      // (by day the shade is lifted: roofs and lanes at noon were nearly black)
      hemi.groundColor.set(night ? 0x435277 : twilight ? 0x6e5248 : 0x8c7a66);
      sun.color.set(night ? 0xa1bcff : twilight ? 0xffa463 : 0xffe0b3);
      sun.intensity = night ? 0.95 : twilight ? 1.8 : 2.15;
      hemi.intensity = night ? 1.24 : twilight ? 1.4 : 2.25;
      for (const u of unlit) {
        u.color.copy(u.day).multiplyScalar(night ? 0.2 : twilight ? 0.7 : 1);
        if (night) u.color.b *= 1.35;
      }
      scene.background.set(night ? 0x213251 : twilight ? 0x9e7670 : 0x8199a8);
      // Bad weather: a grey sky and a weaker sun, and fog closes in.
      if (wet) {
        sun.intensity *= 0.55;
        scene.background.lerp(new THREE.Color(0x7a8088), night ? 0.15 : 0.55);
      }
      hazeStart = misty ? -2.8 : wet ? -1.3 : -0.35;
      hazeDepth = misty ? 12 : wet ? 16 : night || twilight ? 18 : 23;
      scene.fog.color.copy(scene.background);
      for (const h of halos) h.material.opacity = night ? 1 : twilight ? 0.8 : 0.42;
    }
    // Keep the player and the near paving legible at any zoom. In the rain,
    // the far roofs fade sooner than on a clear day.
    scene.fog.near = SQ.cam.position.distanceTo(SQ.look) + hazeStart;
    scene.fog.far = scene.fog.near + hazeDepth;
    mist(time);
    fall(weather.k, SQ.look, time, moving);
    const distance = p => (p[0] - SQ.x) ** 2 + (p[2] - SQ.z) ** 2;
    lamps.sort((a, b) => distance(a) - distance(b));
    lights.forEach((l, i) => {
      const p = lamps[i];
      // Key each flame to its position so passing it never swaps its rhythm.
      const offset = p[0] * 1.7 + p[2] * 0.83;
      const flicker = moving
        ? 0.045 * Math.sin(time * 6.3 + offset) +
          0.026 * Math.sin(time * 11.7 - offset) +
          0.013 * Math.sin(time * 17.1 + offset * 2)
        : 0;
      l.position.set(p[0], p[1] + flicker * 0.38, p[2]);
      l.intensity =
        (night ? 18 : twilight ? 12 : 4) * (1 + flicker) * Math.max(0, 1 - distance(p) / 144);
    });
    // The water moves by the clock alone, so out of view it can wait.
    drops.visible = waves.visible = inSight(basin);
    if (!drops.visible) return;
    const attr = drops.geometry.attributes.position;
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8,
        f = (time * 1.5 + i * 0.36) % 1;
      for (let j = 0, k = i * ringAt.count; j < ringAt.count; j++, k++) {
        waveAt.setX(k, 2.38 * Math.cos(a) + ringAt.getX(j) * (0.08 + f * 0.45));
        waveAt.setZ(k, 2.38 * Math.sin(a) + ringAt.getZ(j) * (0.08 + f * 0.45));
        waveFade.setW(k, 0.9 * (1 - f));
      }
      for (let j = 0; j < 58; j++) {
        const u = (j / 58 + time * 1.14) % 1,
          r = 1.21 + 1.17 * u,
          angle = a + 0.028 * u * Math.sin(j * 13 + i);
        attr.setXYZ(
          i * 58 + j,
          r * Math.cos(angle),
          5.32 + 0.52 * u - 3.66 * u * u,
          r * Math.sin(angle),
        );
      }
    }
    attr.needsUpdate = waveAt.needsUpdate = waveFade.needsUpdate = true;
  };
}
