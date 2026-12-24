// Building interiors in 3D, the furniture: what each piece looks like, by its name.

import { have } from './core.js';
import { T3 } from './town3d.js';
import { d3Tex } from './delve3d.js';
import { I3, I3H } from './inside3d.js';
import { i3Mat, i3Box, i3Cyl, i3Ball, i3Flame, i3Light, i3Kit } from './inside3dparts.js';

// What each piece of furniture looks like, by its name: the first entry whose test fits builds
// it (a regular expression tests the lower-case name). A test that places a model piece
// (i3Kit) builds it as it tests; when the model is missing, the drawn version after it is used.
/** @type {[RegExp | ((p: I3P) => unknown), (p: I3P) => void][]} */
const I3PIECES = [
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
/**
 * What a piece's builder is given: its group g, the piece q (from IN.room.props), its footprint
 * w x d, its colour, ready materials, the back edge's z, has(re) to test its name, and helpers.
 * @typedef {import('three').MeshLambertMaterial} I3Mat
 * @typedef {{ g: import('three').Group, q: any, w: number, d: number, col: import('three').Color,
 *   wood: I3Mat, dark: I3Mat, iron: I3Mat, stone: I3Mat, cloth: I3Mat, back: number,
 *   has: (re: RegExp) => boolean, table: (h: number, top?: I3Mat) => number,
 *   clutter: (y: number, cols: string[], k?: number) => void }} I3P
 */
// One piece of furniture, built inside its group (centred on the piece, w × d its footprint).
export function i3Piece(g, q, w, d) {
  const n = q.n.toLowerCase(),
    col = new THREE.Color(q.c || '#8a6648'),
    wood = i3Mat(col.clone().lerp(new THREE.Color(0x8a6648), 0.4), { map: d3Tex('planks') }),
    dark = i3Mat(0x5a4030, { map: d3Tex('planks') }),
    iron = i3Mat(0x55585e),
    stone = i3Mat(0x8a847a, { map: d3Tex('cobblestone') }),
    cloth = i3Mat(col),
    back = -d / 2 + 0.08,
    has = re => re.test(n);
  // A table top on four legs, at height h.
  const table = (h, top = wood) => {
    if (
      top === wood &&
      i3Kit(g, has(/workbench|tinker/) ? 'p:Workbench' : 'p:Table_Large', w, d, { fill: true, h })
    )
      return h;
    i3Box(g, top, 0, h - 0.08, 0, w, 0.08, d);
    [-1, 1].forEach(sx =>
      [-1, 1].forEach(sz =>
        i3Box(g, dark, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.08, h - 0.08, 0.08),
      ),
    );
    return h;
  };
  // Things lying on a table or shelf: a few small coloured blocks.
  const clutter = (y, cols, k = 3) => {
    for (let i = 0; i < k; i++) {
      const x = (i / Math.max(1, k - 1) - 0.5) * w * 0.6;
      i3Box(
        g,
        i3Mat(cols[i % cols.length]),
        x,
        y,
        (i % 2 ? 0.08 : -0.06) * d,
        0.16,
        0.08 + (i % 3) * 0.04,
        0.14,
      );
    }
  };
  const p = { g, q, w, d, col, wood, dark, iron, stone, cloth, back, has, table, clutter };
  for (const [test, build] of I3PIECES)
    if (test instanceof RegExp ? has(test) : test(p)) return build(p);
  // Anything else: a solid block in its colour.
  i3Box(g, cloth, 0, 0, 0, w * 0.9, 0.45, d * 0.9);
}
