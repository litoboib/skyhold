// What gives the Great Square life: its flower tubs, lamplight and the fountain's water.

import { wxNow } from './weather.js';
import { tfxOn } from './townfx.js';
import { PLACES } from './stonebridgeplaces.js';
import { DRAWN } from './stonebridgeground.js';
import { t3DrawnTex } from './town3dkit.js';
import { inSight } from './shade3d.js';
import { SQ } from './square3d.js';
import { lambert, solid, edgeMist } from './square3dground.js';

// The square's flower tubs, lamplight and fountain water share geometry or textures.
export function squareLife(scene, hemi, sun) {
  const mist = edgeMist(scene, DRAWN[0].r);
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
    lamps = [];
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
    if (name === 'lamp') lamps.push([x, m[10] + 1.16, z]);
    if (name === 'bench') {
      for (const side of [-0.68, 0.68]) {
        const px = x + m[0] * side,
          pz = z + m[2] * side;
        pots.push(new THREE.CylinderGeometry(0.34, 0.23, 0.46, 10).translate(px, 0.25, pz));
        for (const y of [0.13, 0.43])
          bands.push(
            new THREE.CylinderGeometry(
              y > 0.3 ? 0.35 : 0.28,
              y > 0.3 ? 0.35 : 0.28,
              0.055,
              10,
            ).translate(px, y, pz),
          );
        plant(px, pz, 0.53, 0.31);
      }
    }
  }
  for (const list of [pots, bands]) {
    const mesh = solid(THREE.mergeGeometries(list), lambert(list === pots ? 0x79442a : 0xc2995b));
    scene.add(mesh);
    list.forEach(g => g.dispose());
  }
  dots(bushes, leaf, 0.49, 0xffffff);
  dots(flowers, bloom, 0.145, 0xffcfbd);
  const glow = t3DrawnTex(64, 64, g => {
    const gradient = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, '#fffdea');
    gradient.addColorStop(0.22, '#ffc26499');
    gradient.addColorStop(1, '#ff742300');
    g.fillStyle = gradient;
    g.fillRect(0, 0, 64, 64);
  });
  const halos = dots(lamps.flat(), glow, 2.2, 0xffffff);
  Object.assign(halos.material, {
    transparent: true,
    depthWrite: false,
    alphaTest: 0,
    blending: THREE.AdditiveBlending,
  });
  const lights = [new THREE.PointLight(0xffad55, 4, 6), new THREE.PointLight(0xffad55, 4, 6)];
  scene.add(...lights);
  // Falling beads follow eight parabolic streams from the middle bowl to the pool.
  const water = solid(
    new THREE.CircleGeometry(2.93, 72),
    new THREE.MeshBasicMaterial({ color: 0x39878e, transparent: true, opacity: 0.79 }),
    false,
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 2.17;
  scene.add(water);
  const drops = dots(new Float32Array(8 * 58 * 3), glow, 0.13, 0xc3faff);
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
  waves.position.y = 2.19;
  waves.frustumCulled = false;
  scene.add(waves);
  const basin = new THREE.Sphere(new THREE.Vector3(0, 4, 0), 4);
  // Leaves, flowers and water take no light of their own accord: they darken with the hour here.
  const unlit = scene.children
    .filter(o => (o.isPoints && o !== halos) || o === water || o === waves)
    .map(o => ({ color: o.material.color, day: o.material.color.clone() }));
  let phase = '';
  return dt => {
    if (tfxOn()) time += dt;
    const weather = wxNow(),
      night = weather.phase === 'night',
      twilight = ['dawn', 'dusk'].includes(weather.phase);
    if (phase !== weather.phase + weather.k) {
      phase = weather.phase + weather.k;
      const wet = ['rain', 'storm', 'snow', 'fog'].includes(weather.k),
        misty = weather.k === 'fog';
      sun.color.set(night ? 0x9fbaff : twilight ? 0xffa463 : 0xffe0b3);
      sun.intensity = night ? 0.95 : twilight ? 1.8 : 2.15;
      hemi.intensity = night ? 1.15 : twilight ? 1.28 : 1.65;
      for (const u of unlit) {
        u.color.copy(u.day).multiplyScalar(night ? 0.2 : twilight ? 0.7 : 1);
        if (night) u.color.b *= 1.35;
      }
      scene.background.set(night ? 0x182139 : twilight ? 0xa07d77 : 0x798a98);
      // Bad weather: a grey sky and a weaker sun, and fog closes in.
      if (wet) {
        sun.intensity *= 0.55;
        scene.background.lerp(new THREE.Color(0x7a8088), night ? 0.15 : 0.55);
      }
      scene.fog.near = misty ? 9 : 19;
      scene.fog.far = misty ? 27 : 49;
      scene.fog.color.copy(scene.background);
      halos.material.opacity = night ? 1 : twilight ? 0.8 : 0.42;
    }
    mist(time);
    const distance = p => (p[0] - SQ.x) ** 2 + (p[2] - SQ.z) ** 2;
    lamps.sort((a, b) => distance(a) - distance(b));
    lights.forEach((l, i) => {
      const p = lamps[i];
      l.position.set(p[0], p[1], p[2]);
      l.intensity =
        (night ? 19 : twilight ? 12 : 4) *
        (1 + 0.05 * Math.sin(time * 6 + i)) *
        Math.max(0, 1 - distance(p) / 144);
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
