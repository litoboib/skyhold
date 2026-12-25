// The dungeon portal on the Great Square (placed by js/square3dplaces.js; the opening shows it
// too, js/openingstage.js): its ring, its glow and the light it spills on the ground.
import { t3DrawnTex } from './town3dkit.js';
import { joined, painted, shade } from './square3dparts.js';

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
