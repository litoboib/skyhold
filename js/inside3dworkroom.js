// Building interiors in 3D, the furniture of the workrooms and the armoury: anvils, tables and
// desks, racks, shelves and boards, armor stands and training dummies. How the lists work:
// js/inside3dpieces.js.
import { i3Mat, i3Box, i3Cyl, i3Ball, i3Flame, i3Light, i3Kit } from './inside3dparts.js';

/** @type {import('./inside3dpieces.js').I3List} */
export const WORKROOM = [
  // (the smith's anvil, a little large so it reads from the high camera)
  [({ g, w, d, has }) => has(/anvil/) && i3Kit(g, 'p:Anvil', w, d, { s: 1.4 }), () => {}],
  [
    /anvil/,
    ({ g, w, d, dark, iron }) => {
      i3Box(g, dark, 0, 0, 0, w * 0.5, 0.25, d * 0.5);
      i3Box(g, iron, 0, 0.25, 0, w * 0.32, 0.14, d * 0.32);
      i3Box(g, iron, 0, 0.39, 0, w * 0.9, 0.12, d * 0.55);
      i3Cyl(g, iron, w * 0.45, 0.39, 0, 0.02, d * 0.25, 0.12, 4);
    },
  ],
  [
    /table|desk|workbench|tinker/,
    ({ g, w, d, wood, has, table, clutter }) => {
      const h = table(has(/desk/) ? 0.48 : 0.5, has(/enchant/) ? i3Mat(0x4a3a6a) : wood);
      if (has(/map|patrol/)) {
        const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, d * 0.7), i3Mat(0xd8c08a));
        p.rotation.x = -Math.PI / 2;
        p.position.y = h + 0.005;
        g.add(p);
      } else if (has(/dining|mess|table$/)) {
        for (let i = 0; i < 3; i++)
          i3Cyl(g, i3Mat(0xd8d0c0), (i - 1) * w * 0.28, h, 0, 0.1, 0.09, 0.03);
        i3Cyl(g, i3Mat(0x8a5a2a), w * 0.12, h, d * 0.2, 0.05, 0.04, 0.14);
      } else if (has(/enchant/)) {
        i3Ball(g, i3Mat(0x6a5aff, { emissive: 0x4a3aff }), 0, h + 0.12, 0, 0.1);
        i3Light(g.position.x, 0.9, g.position.z, 0x8a7aff, 2.5, 3);
      } else clutter(h, ['#8a6a4a', '#b0a080', '#6a7a8a', '#9a3a2a'], has(/herb|harvest/) ? 4 : 3);
      if (has(/herb|harvest/)) clutter(h, ['#4a8a3a', '#c8a030', '#7aa04a'], 4);
    },
  ],
  // (a stand of swords and spears)
  [
    ({ g, w, d, has }) => has(/weapon rack/) && i3Kit(g, 'p:WeaponStand', w, d, { turn: d > w }),
    () => {},
  ],
  [
    /rack|bow/,
    ({ g, w, d, wood, dark, iron, back, has }) => {
      // A rack on the wall: two posts, rails, and weapons leaning on it.
      const tall = Math.max(w, d) > 0.9,
        long = d > w ? 'z' : 'x',
        L = Math.max(w, d);
      for (let i = 0; i < 2; i++) {
        const o = (i - 0.5) * (L - 0.1);
        long === 'z'
          ? i3Box(g, dark, -w / 2 + 0.08, 0, o, 0.08, 1.1, 0.08)
          : i3Box(g, dark, o, 0, back, 0.08, 1.1, 0.08);
      }
      [0.35, 0.85].forEach(y =>
        long === 'z'
          ? i3Box(g, dark, -w / 2 + 0.08, y, 0, 0.06, 0.06, L)
          : i3Box(g, dark, 0, y, back, L, 0.06, 0.06),
      );
      const k = Math.max(2, Math.round(L / 0.28));
      for (let i = 0; i < k; i++) {
        const o = (i / (k - 1) - 0.5) * (L - 0.3),
          bl = i3Box(g, has(/bow/) ? wood : iron, 0, 0.1, 0, 0.04, tall ? 1.0 : 0.8, 0.06);
        if (long === 'z') bl.position.set(-w / 2 + 0.16, 0.55, o);
        else bl.position.set(o, 0.55, back + 0.08);
        bl.rotation[long === 'z' ? 'z' : 'x'] = 0.12;
      }
    },
  ],
  // (stretched along the wall it stands against)
  [
    ({ g, w, d, has }) =>
      has(/bookshel/) && i3Kit(g, 'p:Bookcase_2', w, d, { fill: 'x', h: 1.7, z: -d / 2 + 0.16 }),
    () => {},
  ],
  [
    /shel|bottles|books|gear|roster|fallen|map/,
    ({ g, w, d, dark, stone, back, has }) => {
      // A tall case against the back wall with full shelves, or a board on legs.
      if (has(/roster|fallen|map/)) {
        const st = has(/fallen/) ? stone : dark;
        i3Box(g, st, 0, 0, 0, w * 0.95, has(/fallen/) ? 1.1 : 1.0, 0.16);
        i3Box(
          g,
          has(/fallen/) ? i3Mat(0x6a665e) : i3Mat(0xd8c08a),
          0,
          has(/fallen/) ? 0.25 : 0.35,
          0.09,
          w * 0.75,
          0.6,
          0.02,
        );
        if (has(/fallen/)) {
          i3Box(g, stone, 0, 0, 0.2, w, 0.12, 0.4);
          i3Flame(g, -w * 0.3, 0.12, 0.26, 0.2);
          i3Flame(g, w * 0.3, 0.12, 0.26, 0.2);
        }
      } else {
        const H = has(/gear/) ? 1.0 : 1.6;
        i3Box(g, dark, 0, 0, back, w, H, 0.06);
        [-1, 1].forEach(s => i3Box(g, dark, s * (w / 2 - 0.03), 0, 0, 0.06, H, d * 0.8));
        const rows = Math.floor(H / 0.4),
          cols = has(/bottle/)
            ? ['#3a8a6a', '#8a3a6a', '#3a5a9a', '#c8a030']
            : has(/gear/)
              ? ['#7a7a82', '#9a9aa2', '#5b7fb8']
              : ['#8a2a2a', '#2a4a7a', '#3a6a3a', '#8a6a2a', '#5a3a6a'];
        // One material per colour, shared, so the shelf's items merge into a few meshes.
        const mats = cols.map(c => i3Mat(c));
        for (let r = 0; r <= rows; r++) {
          const y = 0.06 + r * (H / (rows + 0.2));
          i3Box(g, dark, 0, y - 0.04, 0, w - 0.1, 0.04, d * 0.78);
          if (r === rows) break;
          const k = Math.floor((w - 0.16) / 0.11);
          for (let i = 0; i < k; i++) {
            const bh = 0.18 + ((i * 7 + r * 3) % 5) * 0.03,
              m = mats[(i + r) % cols.length];
            if (has(/bottle/))
              i3Cyl(g, m, -w / 2 + 0.13 + i * 0.11, y, 0, 0.035, 0.045, bh * 0.8, 8);
            else i3Box(g, m, -w / 2 + 0.13 + i * 0.11, y, -0.02, 0.08, bh, d * 0.55);
          }
        }
      }
    },
  ],
  [
    /armor stand/,
    ({ g, w, d, dark, iron }) => {
      i3Box(g, dark, 0, 0, 0, w * 0.6, 0.06, d * 0.5);
      i3Box(g, dark, 0, 0, 0, 0.06, 1.0, 0.06);
      i3Box(g, iron, 0, 0.55, 0, 0.42, 0.42, 0.24);
      i3Ball(g, iron, 0, 1.08, 0, 0.13);
      [-1, 1].forEach(s => i3Ball(g, iron, s * 0.24, 0.92, 0, 0.09));
    },
  ],
  // (a straw dummy on its post)
  [({ g, w, d, has }) => has(/dummy/) && i3Kit(g, 'p:Dummy', w, d), () => {}],
  [
    /dummy/,
    ({ g, dark }) => {
      i3Cyl(g, dark, 0, 0, 0, 0.04, 0.05, 1.1);
      i3Box(g, dark, 0, 0.75, 0, 0.7, 0.06, 0.06);
      i3Cyl(g, i3Mat(0xc8a060), 0, 0.4, 0, 0.17, 0.15, 0.45);
      i3Ball(g, i3Mat(0xc8a060), 0, 1.1, 0, 0.14);
      i3Cyl(g, i3Mat(0x8a3a2a), 0, 0.55, 0.12, 0.08, 0.08, 0.02).rotation.x = Math.PI / 2;
    },
  ],
];
