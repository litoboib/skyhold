// A battle's 3D scene: a town's defense, the field between the broken portal and the town wall.
// Called by d3Build (js/delve3d.js).
import { have } from './core.js';
import { T3S } from './dom.js';
import { raidRng } from './raid.js';
import { T3 } from './town3d.js';
import { t3Batch } from './town3dkit.js';
import { D3, d3FogAll, d3Fogged } from './delve3d.js';
import { d3GroundTex } from './delve3dtown.js';

// A town defense: the field between the broken dungeon portal and the town wall. The road
// winds down to the gate; the town's houses stand behind the wall; braziers burn at the gate.
export function d3Field() {
  have(D3);
  have(T3);
  const m = D3.R.map,
    rnd = raidRng(77),
    tex = d3GroundTex(() => {});
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S, m.h * T3S),
    d3Fogged(new THREE.MeshLambertMaterial({ map: tex })),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((m.w * T3S) / 2, 0, (m.h * T3S) / 2);
  ground.receiveShadow = true;
  // The same grass beyond the field's edge, under the same light: the view north of the portal
  // reaches past it. (0x3b4430: the defense's ground in raidGround, js/raiddraw.js.)
  const heath = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S * 4, m.h * T3S * 3),
    new THREE.MeshLambertMaterial({ color: 0x3b4430 }),
  );
  heath.rotation.x = -Math.PI / 2;
  heath.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  D3.scene.add(ground, heath);
  const b = t3Batch(),
    W = m.w * T3S,
    gt = m.gate,
    gx = gt.x * T3S,
    gz = gt.y * T3S;
  // The town wall, open at the gate, with stone posts either side of it.
  for (let x = 0.5; x < W; x += 1)
    if (Math.abs(x - gx) > 1.6) b.add('wall-fortified', x, 0, gz, 2, [1, 0.9, 0.6]);
  [-1, 1].forEach(sd => b.add('column', gx + sd * 1.6, 0, gz, 0, [1.3, 1.3, 1.3]));
  // The houses behind the wall, roofs in red or slate.
  m.town.forEach(h => {
    const n = Math.max(1, Math.round(h.w / 36)),
      bw = (h.w * T3S) / n,
      bd = (h.h * T3S) / 2,
      tint = h.c < 0.5 ? '#9b4a3a' : '#5c6a8a';
    for (let i = 0; i < n; i++)
      for (let z = 0; z < 2; z++) {
        const x = h.x * T3S + (i - (n - 1) / 2) * bw,
          zz = h.y * T3S + (z - 0.5) * bd;
        b.add(
          z && i === Math.floor(n / 2) ? 'wall-door' : z ? 'wall-window' : 'wall',
          x,
          0,
          zz,
          z ? 2 : 0,
          [bw, 1.1, bd],
        );
        b.add('roof-high-side', x, 1.1, zz, z ? 1 : 3, [bw, 1, bd], tint);
      }
  });
  // The broken portal: a ring of shattered columns round a pool of violet light.
  const p = m.portal,
    px = p.x * T3S,
    pz = p.y * T3S;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add(
      i % 2 ? 'column-damaged' : 'column',
      px + Math.cos(a) * 2.75,
      0,
      pz + Math.sin(a) * 1.75,
      i,
      [1, 0.7 + (i % 3) * 0.25, 1],
    );
  }
  // Trees along the edges of the field, clear of the road and the portal.
  for (let i = 0; i < 26; i++) {
    const x = rnd() < 0.5 ? 0.6 + rnd() * 3.2 : W - 0.6 - rnd() * 3.2,
      z = 2 + rnd() * (gz - 4);
    if (Math.hypot(x - px, z - pz) < 4.5) continue;
    b.add('tree-large', x, 0, z, Math.floor(rnd() * 4), 0.8 + rnd() * 0.5);
  }
  m.rubble.forEach(
    (r, i) => i % 3 || b.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.25 + r.s * 0.04),
  );
  D3.scene.add(d3FogAll(b.done()));
  const stone = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshLambertMaterial({ color: 0x2a2622 }),
  );
  stone.rotation.x = -Math.PI / 2;
  stone.scale.set(2.75, 1.75, 1);
  stone.position.set(px, 0.01, pz);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshBasicMaterial({
      color: 0xa860ff,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(2.2, 1.4, 1);
  pool.position.set(px, 0.02, pz);
  const swirl = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.9, 5, 1),
    new THREE.MeshBasicMaterial({
      color: 0xe0b0ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.set(px, 0.03, pz);
  const glow = new THREE.PointLight(0xb070ff, 14, 9, 1.4);
  glow.position.set(px, 1.2, pz);
  D3.scene.add(stone, pool, swirl, glow);
  D3.portal = { pool, swirl, glow };
  // Braziers at the gate and along the wall (they burn through the whole fight).
  D3.extraFires = [-1.2, 1.2, -6, 6].map((o, i) => ({
    x: gt.x + o * 40,
    y: gt.y - 34,
    p: i * 1.7,
    camp: -1,
  }));
}
