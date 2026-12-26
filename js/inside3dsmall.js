// Building interiors in 3D, the furniture of the memorial and the tower, and the small things of
// any room: candles, plants, statues, the orb and the rune circle, the kitchen and lamps. How the
// lists work: js/inside3dpieces.js.
import { have } from './core.js';
import { I3 } from './inside3d.js';
import { i3Mat, i3Box, i3Cyl, i3Ball, i3Flame, i3Light } from './inside3dparts.js';

/** @type {import('./inside3dpieces.js').I3List} */
export const SMALL_THINGS = [
  [
    /candle/,
    ({ g, w }) => {
      for (let i = 0; i < 5; i++) {
        const x = (i - 2) * w * 0.18,
          h = 0.1 + (i % 3) * 0.06;
        i3Cyl(g, i3Mat(0xf0e8d0), x, 0, (i % 2) * 0.08, 0.035, 0.035, h, 8);
        i3Flame(g, x, h, (i % 2) * 0.08, 0.14);
      }
      i3Light(g.position.x, 0.5, g.position.z, 0xffc070, 2, 3);
    },
  ],
  [
    /flower|plant/,
    ({ g, has }) => {
      i3Cyl(g, i3Mat(0x9a5a3a), 0, 0, 0, 0.16, 0.12, 0.25);
      const leaf = i3Mat(0x4a8a3a);
      for (let i = 0; i < 4; i++)
        i3Ball(g, leaf, Math.cos(i * 1.6) * 0.1, 0.38 + i * 0.05, Math.sin(i * 1.6) * 0.1, 0.13);
      if (has(/flower/))
        [0xe86a8a, 0xf0d050, 0xe8e0f0].forEach((c, i) =>
          i3Ball(g, i3Mat(c), Math.cos(i * 2.1) * 0.12, 0.55, Math.sin(i * 2.1) * 0.12, 0.06),
        );
    },
  ],
  [
    /statue/,
    ({ g, w, d, stone }) => {
      i3Box(g, stone, 0, 0, 0, w * 0.6, 0.22, d * 0.6);
      const st = i3Mat(0xb0aca0);
      i3Cyl(g, st, 0, 0.22, 0, 0.12, 0.16, 0.6);
      i3Ball(g, st, 0, 0.94, 0, 0.11);
      i3Box(g, st, 0.16, 0.5, 0, 0.05, 0.5, 0.05).rotation.z = -0.3;
    },
  ],
  [
    /orb|scry/,
    ({ g, stone }) => {
      i3Cyl(g, stone, 0, 0, 0, 0.12, 0.18, 0.6, 8);
      have(I3);
      I3.orb = i3Ball(
        g,
        i3Mat(0x8ab0ff, {
          emissive: 0x4a70ff,
          emissiveIntensity: 0.9,
          transparent: true,
          opacity: 0.85,
        }),
        0,
        0.78,
        0,
        0.17,
      );
      i3Light(g.position.x, 1, g.position.z, 0x7a9aff, 3, 3.5);
    },
  ],
  [
    /rune/,
    ({ g, w, d }) => {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.75, 0.9, 6, 1),
        i3Mat(0x000000, {
          emissive: 0x9a7aff,
          emissiveIntensity: 1,
          transparent: true,
          opacity: 0.85,
        }),
      );
      r.rotation.x = -Math.PI / 2;
      r.scale.set(w * 0.55, d * 0.55, 1);
      r.position.y = 0.015;
      g.add(r);
      have(I3);
      I3.rune = r;
    },
  ],
  [
    /kitchen/,
    ({ g, w, d, wood, iron, stone }) => {
      i3Box(g, stone, 0, 0, 0, w, 0.5, d);
      i3Box(g, wood, 0, 0.5, 0, w + 0.04, 0.06, d + 0.04);
      i3Cyl(g, iron, 0, 0.56, -d * 0.2, 0.14, 0.12, 0.2);
      i3Box(g, i3Mat(0x8a5a2a), 0, 0.56, d * 0.22, 0.3, 0.03, 0.2);
      i3Flame(g, 0, 0.5, -d * 0.2, 0.22);
    },
  ],
  [
    /lantern|lamp/,
    ({ g, dark }) => {
      i3Box(g, dark, 0, 0, 0, 0.06, 1.0, 0.06);
      i3Box(
        g,
        i3Mat(0x000000, { emissive: 0xffb050, emissiveIntensity: 1.2 }),
        0,
        1.0,
        0,
        0.18,
        0.22,
        0.18,
      );
      i3Light(g.position.x, 1.1, g.position.z, 0xffb050, 2.5, 3.5);
    },
  ],
];
