// Building interiors in 3D, the furniture of the common room and the sleeping rooms: rugs,
// hearths and braziers, beds, couches, benches and chairs. How the lists work: js/inside3dpieces.js.
import { I3H } from './inside3d.js';
import { i3Mat, i3Box, i3Cyl, i3Flame, i3Light, i3Kit } from './inside3dparts.js';

/** @type {import('./inside3dpieces.js').I3List} */
export const COMMON_ROOM = [
  [
    ({ q, has }) => q.solid === false && !has(/rune/),
    ({ g, w, d, cloth }) => {
      // A rug, with a woven border.
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(w, d), cloth);
      rug.rotation.x = -Math.PI / 2;
      rug.position.y = 0.012;
      rug.receiveShadow = true;
      g.add(rug);
      const b = new THREE.Mesh(
        new THREE.RingGeometry(0.86, 0.9, 4, 1, Math.PI / 4),
        i3Mat(0xf0d8a8),
      );
      b.rotation.x = -Math.PI / 2;
      b.scale.set(w * 0.72, d * 0.72, 1);
      b.position.y = 0.016;
      g.add(b);
    },
  ],
  [
    /hearth|fireplace|forge fire/,
    ({ g, w, d, dark, stone, has }) => {
      // A stone hearth against the wall with a fire in its mouth.
      const h = has(/forge/) ? 0.7 : 1.3;
      i3Box(g, stone, 0, 0, 0, w, h, d * 0.9);
      i3Box(g, i3Mat(0x1a120e), 0, 0.12, d * 0.3, w * 0.6, h * 0.5, d * 0.32);
      if (!has(/forge/)) i3Box(g, stone, 0, h, -d * 0.15, w * 0.5, I3H - h, d * 0.5);
      i3Box(g, dark, 0, h - 0.02, 0, w + 0.1, 0.1, d * 0.95);
      i3Flame(g, 0, has(/forge/) ? h : 0.12, has(/forge/) ? 0 : d * 0.32, has(/forge/) ? 0.7 : 0.6);
      i3Light(g.position.x, 0.8, g.position.z + d * 0.5, 0xff9a40, 7, 6);
    },
  ],
  [
    /brazier/,
    ({ g, w, iron }) => {
      [-1, 0, 1].forEach(i =>
        i3Box(g, iron, i * 0.12, 0, Math.abs(i) * 0.08 - 0.04, 0.05, 0.5, 0.05),
      );
      i3Cyl(g, iron, 0, 0.45, 0, w * 0.45, w * 0.25, 0.18);
      i3Flame(g, 0, 0.6, 0, 0.55);
      i3Light(g.position.x, 0.9, g.position.z, 0xff9a40, 5, 5);
    },
  ],
  [
    /bunk|cots|rooms|bed/,
    ({ g, w, d, dark, cloth, has }) => {
      // Beds along their long side; the "rooms" of the lodge are a row of them.
      const k = has(/rooms/) ? 2 : 1;
      for (let i = 0; i < k; i++) {
        const bz = (i + 0.5) * (d / k) - d / 2,
          bd = d / k - 0.12;
        if (i3Kit(g, 'p:Bed_Twin1', w, bd, { z: bz })) continue;
        i3Box(g, dark, 0, 0, bz, w, 0.28, bd);
        i3Box(g, i3Mat(0xe8dcc4), 0, 0.28, bz, w - 0.1, 0.1, bd - 0.1);
        i3Box(g, cloth, 0, 0.36, bz + bd * 0.12, w - 0.06, 0.06, bd * 0.7);
        i3Box(g, i3Mat(0xf4ecd8), 0, 0.36, bz - bd / 2 + 0.2, w * 0.6, 0.1, 0.24);
        i3Box(g, dark, 0, 0, bz - bd / 2 + 0.03, w, 0.55, 0.06);
      }
      if (has(/bunk/) && i3Kit(g, 'p:Bed_Twin1', w, d, { y0: 0.78 }))
        [-1, 1].forEach(sx =>
          [-1, 1].forEach(sz =>
            i3Box(g, dark, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05), 0.07, 0.82, 0.07),
          ),
        );
      else if (has(/bunk/)) {
        [-1, 1].forEach(s => i3Box(g, dark, s * (w / 2 - 0.04), 0, d / 2 - 0.04, 0.06, 1.1, 0.06));
        i3Box(g, dark, 0, 0.85, 0, w, 0.1, d);
        i3Box(g, i3Mat(0xe8dcc4), 0, 0.95, 0, w - 0.1, 0.08, d - 0.1);
        i3Box(g, cloth, 0, 1.03, d * 0.12, w - 0.06, 0.05, d * 0.7);
      }
    },
  ],
  [
    ({ has }) => has(/couch|bench/) && !has(/workbench|tinker/),
    ({ g, w, d, wood, cloth, back, has }) => {
      const soft = has(/couch/) ? cloth : wood;
      if (!has(/couch/) && i3Kit(g, 'p:Bench', w, d, { fill: true, h: 0.4 })) return;
      i3Box(g, soft, 0, 0, 0.04, w, 0.3, d * 0.8);
      i3Box(g, soft, 0, 0, back + 0.02, w, has(/couch/) ? 0.62 : 0.5, 0.14);
      if (has(/couch/))
        [-1, 1].forEach(s => i3Box(g, soft, s * (w / 2 - 0.07), 0, 0.04, 0.14, 0.42, d * 0.8));
    },
  ],
  // (a turned chair would face the wall; the drawn one stands in when the piece is missing)
  [({ g, w, d, has }) => has(/chair/) && i3Kit(g, 'p:Chair_1', w, d), () => {}],
  [
    /chair/,
    ({ g, w, d, wood, dark }) => {
      const cw = w * 0.5,
        cd = d * 0.5;
      i3Box(g, wood, 0, 0.26, 0, cw, 0.06, cd);
      [-1, 1].forEach(sx =>
        [-1, 1].forEach(sz =>
          i3Box(g, dark, sx * (cw / 2 - 0.04), 0, sz * (cd / 2 - 0.04), 0.06, 0.26, 0.06),
        ),
      );
      i3Box(g, wood, 0, 0.32, -cd / 2 + 0.03, cw, 0.42, 0.06);
    },
  ],
];
