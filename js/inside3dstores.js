// Building interiors in 3D, the furniture of the stores, the farm and the lookout: cauldrons,
// barrels and bins, coal, crates, hay, sacks, the cow's stall and the ladder. How the lists work:
// js/inside3dpieces.js.
import { T3 } from './town3d.js';
import { I3H } from './inside3d.js';
import { i3Mat, i3Box, i3Cyl, i3Ball, i3Flame, i3Light, i3Kit } from './inside3dparts.js';

/** @type {import('./inside3dpieces.js').I3List} */
export const STORES = [
  [
    /cauldron/,
    ({ g, w, d, iron }) => {
      const top = i3Kit(g, 'p:Cauldron', w, d, { s: 1.2 });
      if (!top) i3Cyl(g, iron, 0, 0.04, 0, w * 0.4, w * 0.3, 0.42, 16);
      const brew = new THREE.Mesh(
        new THREE.CircleGeometry(w * 0.36, 16),
        i3Mat(0x2a8a4a, { emissive: 0x2a8a4a, emissiveIntensity: 0.7 }),
      );
      if (top) brew.scale.setScalar((top * 0.5) / (w * 0.36));
      brew.rotation.x = -Math.PI / 2;
      brew.position.y = top ? top * 0.85 : 0.44;
      g.add(brew);
      i3Flame(g, 0, -0.02, 0, 0.3);
      i3Light(g.position.x, 0.8, g.position.z, 0x6aff8a, 2.5, 3);
    },
  ],
  // (a closed barrel; the smith's quench barrel stays open, with water in it)
  [({ g, w, d, has }) => has(/barrel/) && !has(/quench/) && i3Kit(g, 'p:Barrel', w, d), () => {}],
  [
    /barrel|bin/,
    ({ g, w, d, wood, iron, has }) => {
      i3Cyl(g, wood, 0, 0, 0, Math.min(w, d) * 0.42, Math.min(w, d) * 0.4, 0.55, 14);
      [0.1, 0.42].forEach(y =>
        i3Cyl(g, iron, 0, y, 0, Math.min(w, d) * 0.43, Math.min(w, d) * 0.43, 0.04, 14),
      );
      const top = new THREE.Mesh(
        new THREE.CircleGeometry(Math.min(w, d) * 0.38, 14),
        has(/quench/) ? i3Mat(0x3a5a7a) : has(/ore/) ? i3Mat(0x6a6a72) : wood,
      );
      top.rotation.x = -Math.PI / 2;
      top.position.y = 0.53;
      g.add(top);
      if (has(/ore/))
        for (let i = 0; i < 4; i++)
          i3Ball(
            g,
            i3Mat(i % 2 ? 0x8a6a4a : 0x5a5a62),
            (i - 1.5) * 0.12,
            0.55,
            (i % 2) * 0.1 - 0.05,
            0.08,
          );
    },
  ],
  [
    /coal/,
    ({ g, w, d }) => {
      const c = i3Mat(0x2a2624);
      for (let i = 0; i < 7; i++)
        i3Ball(g, c, ((i % 3) - 1) * w * 0.25, 0.1, (Math.floor(i / 3) - 1) * d * 0.22, 0.17, 0.7);
      i3Ball(g, c, 0, 0.25, 0, 0.2, 0.8);
    },
  ],
  [
    ({ has }) => has(/crate/) && T3 && T3.kit['p:Crate_Wooden'],
    ({ g, w, d }) => {
      // A few crates, one stacked on another.
      const c = Math.min(w, d) * 0.5;
      i3Kit(g, 'p:Crate_Wooden', c, c, { x: -w * 0.22, z: -d * 0.18 });
      i3Kit(g, 'p:Crate_Wooden', c * 0.9, c * 0.9, { x: w * 0.24, z: -d * 0.14 });
      i3Kit(g, 'p:Crate_Wooden', c * 0.8, c * 0.8, { x: w * 0.1, z: d * 0.24 });
      i3Kit(g, 'p:Crate_Wooden', c * 0.75, c * 0.75, { x: -w * 0.2, z: -d * 0.18, y0: c * 0.9 });
    },
  ],
  [
    /crate/,
    ({ g, w, d, wood, dark }) => {
      [
        [-0.22, 0, -0.2, 0.42],
        [0.22, 0, -0.15, 0.38],
        [0, 0.38, -0.18, 0.34],
        [0.05, 0, 0.25, 0.34],
      ].forEach(([x, y, z, s]) => {
        i3Box(g, wood, x * w * 1.5, y, z * d * 1.5, s, s, s);
        i3Box(g, dark, x * w * 1.5, y + s * 0.42, z * d * 1.5 + s / 2 + 0.005, s, 0.05, 0.01);
      });
    },
  ],
  [
    /hay/,
    ({ g, w, d }) => {
      const hay = i3Mat(0xd8b050);
      i3Box(g, hay, -w * 0.22, 0, 0, w * 0.45, 0.4, d * 0.8);
      i3Box(g, hay, w * 0.24, 0, 0.05, w * 0.42, 0.4, d * 0.7);
      i3Box(g, hay, 0, 0.4, 0, w * 0.45, 0.36, d * 0.7);
    },
  ],
  [
    /sack/,
    ({ g, w }) => {
      const sk = i3Mat(0xc8b08a);
      for (let i = 0; i < 5; i++)
        i3Ball(
          g,
          sk,
          ((i % 3) - 1) * w * 0.3,
          0.22 + (i > 2 ? 0.3 : 0),
          i > 2 ? 0 : (i % 2) * 0.1,
          0.2,
          1.3,
        );
    },
  ],
  [
    /stall/,
    ({ g, w, d, wood, dark }) => {
      // A pen of rails with a cow in it, shown as a few rounded shapes.
      const rails = [
        [0, -d / 2, w, 0],
        [-w / 2, 0, d, 1],
        [w / 2, 0, d, 1],
      ];
      rails.forEach(([x, z, L, r]) =>
        [0.25, 0.55].forEach(y =>
          r ? i3Box(g, wood, x, y, z, 0.06, 0.06, L) : i3Box(g, wood, x, y, z, L, 0.06, 0.06),
        ),
      );
      [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [-w / 2, d / 2],
        [w / 2, d / 2],
      ].forEach(([x, z]) => i3Box(g, dark, x, 0, z, 0.08, 0.7, 0.08));
      const cow = i3Mat(0xf0ece4),
        spot = i3Mat(0x2a2624);
      i3Ball(g, cow, 0, 0.55, 0, 0.32, 0.65).scale.set(1.5, 0.65, 0.9);
      i3Ball(g, spot, 0.12, 0.66, 0.08, 0.12, 0.5);
      i3Ball(g, cow, -0.55, 0.62, 0, 0.14);
      [
        [-0.3, -0.12],
        [-0.3, 0.12],
        [0.3, -0.12],
        [0.3, 0.12],
      ].forEach(([x, z]) => i3Box(g, cow, x, 0, z, 0.07, 0.4, 0.07));
    },
  ],
  [
    /ladder/,
    ({ g, wood, dark, back }) => {
      [-1, 1].forEach(
        s => (i3Box(g, dark, s * 0.16, 0, back + 0.1, 0.05, I3H, 0.05).rotation.x = -0.1),
      );
      for (let y = 0.25; y < I3H; y += 0.3)
        i3Box(g, wood, 0, y, back + 0.1 + y * 0.1, 0.32, 0.04, 0.04);
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), i3Mat(0x0a0806));
      hole.position.set(0, I3H - 0.2, back + 0.02);
      g.add(hole);
    },
  ],
];
