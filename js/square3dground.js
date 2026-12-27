// Stonebridge's ground in 3D: its paving, the wear of the streets over it, the inlay in the middle of
// the Great Square.

import { PLACES } from './stonebridgeplaces.js';
import { at, SB, ROWS, CARTS, TERRACE } from './stonebridge.js';
import { RING_ROAD, COURTS, LANES, laneLine } from './stonebridgelanes.js';
import { outline } from './stonebridgespots.js';
import { wallFeet } from './stonebridgeclutter.js';
import { t3DrawnTex } from './town3dkit.js';
import { squeeze } from './squeeze3d.js';

export const lambert = (/** @type {number} */ c, /** @type {any} */ map = null) =>
  new THREE.MeshLambertMaterial({ color: c, map });
export function solid(geo, mat, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
// The paving of one ground, `across` wide: the same stones for all of them (one picture in the
// graphics chip's memory), laid at each ground's own size.
export function cobbles(across, tint, stones) {
  const tex = stones.used ? stones.map.clone() : stones.map;
  stones.used = true;
  // (a copy does not say it is packed: js/squeeze3d.js)
  if (stones.map.isCompressedTexture) tex.isCompressedTexture = true;
  tex.repeat.set(across / 6, across / 6);
  return lambert(tint, tex);
}
// Weathered slate courses. Build once, independently of gameplay randomness.
export function cobbleStones() {
  const tex = t3DrawnTex(
    512,
    512,
    g => {
      let seed = 42;
      const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.fillStyle = '#403d39';
      g.fillRect(0, 0, 512, 512);
      for (let row = 0; row < 16; row++) {
        let x = row % 2 ? -19 : 0;
        const end = x + 512;
        while (x < end) {
          let w = 36 + Math.floor(r() * 27);
          if (end - x - w < 31) w = end - x;
          const y = row * 32,
            v = Math.floor(102 + 32 * r()),
            warm = r() * 16;
          const grad = g.createLinearGradient(0, y, 0, y + 32);
          for (const [t, d] of [
            [0, 32],
            [0.12, 5],
            [0.88, -3],
            [1, -32],
          ])
            grad.addColorStop(
              t,
              'rgb(' + (v + d + warm) + ',' + (v + d + 3) + ',' + (v + d + 6 - warm * 0.5) + ')',
            );
          g.fillStyle = grad;
          const cut = 2 + 5 * r(),
            nick = r() * 3,
            lip = r() * 3;
          for (const left of [x, x + 512]) {
            g.beginPath();
            g.moveTo(left + cut, y + 1);
            g.lineTo(left + w - 4, y + 1 + nick);
            g.lineTo(left + w - 1, y + cut);
            g.lineTo(left + w - 1, y + 28);
            g.lineTo(left + w - cut, y + 31);
            g.lineTo(left + 4, y + 31 - lip);
            g.lineTo(left + 1, y + 27);
            g.lineTo(left + 1, y + cut);
            g.closePath();
            g.fill();
          }
          x += w;
        }
      }
      const pixels = g.getImageData(0, 0, 512, 512);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const d = (r() - 0.5) * 38;
        for (let k = 0; k < 3; k++) pixels.data[i + k] += d;
      }
      g.putImageData(pixels, 0, 0);
    },
    { sharp: true },
  );
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return { map: squeeze(tex), used: false };
}

// The same patch of paving is used all over town. The wash above it follows the
// actual streets and house foundations so a footprint never repeats with the tile.
// Both the upper terrace and the streets below use one batch, cut out in the middle.
export function streetWash(scene, radius) {
  const size = 1024;
  const map = t3DrawnTex(size, size, g => {
    let seed = 715;
    const pick = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    g.translate(size / 2, size / 2);
    const scale = size / (2 * radius);
    g.scale(scale, scale);
    function stain(x, z, width, depth, color) {
      g.save();
      g.translate(x, z);
      g.scale(width, depth);
      const s = g.createRadialGradient(0, 0, 0, 0, 0, 1);
      s.addColorStop(0, color);
      s.addColorStop(1, 'transparent');
      g.fillStyle = s;
      g.fillRect(-1, -1, 2, 2);
      g.restore();
    }
    // Dark damp yards between the roads, worn pale on the cart runs.
    for (let i = 0; i < 470; i++) {
      const a = pick() * 2 * Math.PI,
        r = 20 + pick() * (radius - 20);
      stain(
        r * Math.sin(a),
        r * Math.cos(a),
        2 + pick() * 6,
        2 + pick() * 6,
        ['#3a403838', '#7a624548', '#69734a4c', '#4a584448'][i % 4],
      );
    }
    // Lay the workshop floors and gardens under their paths, using the same
    // surveyed corners as the map. All of this paints the existing ground once.
    for (const { outline: corners, ground } of COURTS) {
      const xx = corners.map(p => p[0]),
        zz = corners.map(p => p[1]),
        x0 = Math.min(...xx),
        x1 = Math.max(...xx),
        z0 = Math.min(...zz),
        z1 = Math.max(...zz);
      g.save();
      g.beginPath();
      for (const p of corners) g.lineTo(...p);
      g.closePath();
      g.lineWidth = 0.48;
      g.strokeStyle = ground === 'grass' ? '#626f3977' : '#312d28b0';
      g.stroke();
      g.clip();
      g.fillStyle = ground === 'grass' ? '#525c32c2' : '#292120cc';
      g.fill();
      if (ground === 'grass') {
        for (let j = 0; j < 600; j++) {
          const x = x0 + pick() * (x1 - x0),
            z = z0 + pick() * (z1 - z0);
          if (j % 12 === 0) stain(x, z, 0.3 + pick(), 0.65 + pick(), '#91a74584');
          g.fillStyle = ['#8c9856b0', '#b7a5609d', '#344224c7', '#475122c0', '#ded79a7e'][j % 5];
          g.fillRect(x, z, 0.09 + pick() * 0.15, 0.18);
        }
      } else {
        const plank = ground === 'boards',
          step = plank ? 0.46 : 0.84;
        for (let z = z0; z < z1; z += step) {
          for (let x = x0 - pick(); x < x1;) {
            const w = plank ? 2.8 + pick() * 1.6 : 0.92 + pick() * 0.77;
            g.fillStyle = (
              plank ? ['#815634', '#765234', '#976c43'] : ['#605f5c', '#72716f', '#595b5d']
            )[Math.floor(pick() * 3)];
            g.fillRect(x, z, w - 0.1, step - 0.09);
            g.fillStyle = '#f3deaa4b';
            g.fillRect(x + 0.04, z, w - 0.22, 0.08);
            if (plank) {
              g.fillStyle = '#36302b';
              g.fillRect(x + 0.12, z + 0.18, 0.11, 0.11);
              g.fillRect(x + w - 0.35, z + 0.18, 0.11, 0.11);
            }
            x += w;
          }
        }
      }
      g.restore();
    }
    const half = SB.street / 2;
    // The back lanes: trodden earth with a ragged edge, under the paved streets they open onto.
    g.lineCap = g.lineJoin = 'round';
    for (const { width, points } of LANES) {
      const line = laneLine(points);
      for (const [w, color] of /** @type {[number, string][]} */ ([
        [width + 0.5, '#2b241d8c'],
        [width, '#a98a5e8f'],
        [width * 0.45, '#cbb07c5e'],
      ])) {
        g.beginPath();
        for (const p of line) g.lineTo(...p);
        g.lineWidth = w;
        g.strokeStyle = color;
        g.stroke();
      }
      for (let i = 1; i < line.length; i++) {
        const [ax, az] = line[i - 1],
          [bx, bz] = line[i],
          len = Math.hypot(bx - ax, bz - az);
        for (let q = 0; q < len; q += 0.3) {
          const off = (pick() < 0.5 ? -1 : 1) * (width / 2 - 0.1 + pick() * 0.5),
            x = ax + ((bx - ax) * q - (bz - az) * off) / len,
            z = az + ((bz - az) * q + (bx - ax) * off) / len;
          g.fillStyle = ['#5d6b34b0', '#2d2620a0', '#c9ad78a0'][Math.floor(pick() * 3)];
          g.fillRect(x, z, 0.12 + 0.2 * pick(), 0.12 + 0.2 * pick());
        }
      }
    }
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    // Paint the borders first so the passing road breaks the kerb at a crossing.
    for (const edge of [true, false]) {
      const path = () => {
        g.beginPath();
        for (const p of RING_ROAD) g.lineTo(...p);
        g.closePath();
        for (const { deg } of SB.streets) {
          g.moveTo(...at(deg, SB.square - 1));
          g.lineTo(...at(deg, radius + 1));
        }
      };
      path();
      g.lineWidth = SB.street + (edge ? 0.65 : 0);
      g.strokeStyle = edge ? '#241f1ccb' : '#9b835f68';
      if (!edge) {
        g.globalCompositeOperation = 'destination-out';
        g.strokeStyle = '#000';
        g.stroke();
        g.globalCompositeOperation = 'source-over';
        g.strokeStyle = '#bd975845';
      }
      g.stroke();
      if (edge) {
        g.setLineDash([0.55, 0.09]);
        g.lineWidth = SB.street + 0.46;
        g.strokeStyle = '#938670';
        g.stroke();
        g.setLineDash([]);
      }
    }
    // Irregular banks of moss and grit, with two ruts polished by cart wheels.
    for (const { deg } of SB.streets) {
      g.save();
      g.rotate((deg * Math.PI) / 180);
      for (const sign of [-1, 1]) {
        for (let r = SB.square; r < radius; r += 0.37) {
          const rut = sign * 0.57 + Math.sin(r * 0.53) * 0.08;
          g.fillStyle = pick() > 0.3 ? '#4835205c' : '#ecd7ac4a';
          g.fillRect(rut, -r, 0.14, 0.4);
          if (Math.abs(r - SB.ring) < half + 0.4) continue;
          const x = sign * (half + 0.5);
          if (pick() < 0.32) stain(x, -r, 0.7 + pick(), 1.1 + pick(), '#3a4925bd');
          for (let j = 0; j < 6; j++) {
            g.fillStyle = ['#c5aa73a8', '#251f1d9c', '#7d8238ab'][j % 3];
            g.fillRect(x + pick() - 0.5, -r + pick() * 0.4, 0.08 + 0.13 * pick(), 0.1);
          }
        }
      }
      g.restore();
    }
    for (const [name, ...m] of PLACES.placed) {
      if (
        Math.hypot(m[9], m[11]) < SB.square - 3 ||
        /^(stair|terrace|mossy-stone|pennants|picket|rose-gate|sign-|wall-lamp)/.test(name)
      )
        continue;
      const { mid, corners } = outline(name, m);
      const side = (i, j) =>
        Math.hypot(corners[i][0] - corners[j][0], corners[i][1] - corners[j][1]);
      g.save();
      g.translate(...mid);
      g.rotate(Math.atan2(m[2], m[0]));
      const w = side(0, 1),
        d = side(0, 3);
      stain(0, 0, w * 0.8 + 0.6, d * 0.72 + 0.5, '#1d1a1890');
      // A narrow band where stone meets soil keeps the foundation grounded
      // even at the quality setting without sun shadows.
      if (w > 1.7 && d > 1.7 && !name.startsWith('tree')) {
        for (const margin of [0.16, 0.52, 0.92]) {
          g.fillStyle = '#15111926';
          g.fillRect(-w / 2 - margin, -d / 2 - margin, w + 2 * margin, d + 2 * margin);
        }
      }
      g.restore();
    }
    for (const [x, z] of ROWS) stain(x, z, 2.9, 2.9, '#1d1a1890');
    streetWear(g, stain, radius);
    // The wear starts softly at the square's paving: cut off there, it drew a hard dark edge.
    const soft = SB.square + 3.5,
      fade = g.createRadialGradient(0, 0, SB.square, 0, 0, soft);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = fade;
    g.fillRect(-soft, -soft, 2 * soft, 2 * soft);
  });
  const T = TERRACE,
    rad = Math.PI / 180,
    lower = new THREE.RingGeometry(SB.square, radius, 96)
      .rotateX(-Math.PI / 2)
      .translate(0, 0.024, 0),
    upper = new THREE.RingGeometry(
      T.edge,
      radius,
      64,
      1,
      (90 - T.to) * rad,
      ((T.to - T.from + 360) % 360) * rad,
    )
      .rotateX(-Math.PI / 2)
      .translate(0, T.height + 0.025, 0);
  const wash = solid(
    THREE.mergeGeometries([lower, upper]),
    // (Not packed, js/squeeze3d.js: a dot of it is as wide as a hand, and packing smears its moss.)
    new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }),
    false,
  );
  wash.name = 'Street wear';
  wash.renderOrder = -2;
  scene.add(wash);
}

// The streets worn a little paler down the middle, and moss and damp at the foot of the walls: the last
// strokes on the same picture, with their own dice so that nothing under them moves.
function streetWear(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {(x: number, z: number, width: number, depth: number, color: string) => void} */ stain,
  /** @type {number} */ radius,
) {
  let seed = 4421;
  const pick = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  g.strokeStyle = '#e6cda314';
  for (const wide of [2.3, 1.75, 1.2]) {
    g.lineWidth = wide;
    g.beginPath();
    for (const { deg } of SB.streets) {
      g.moveTo(...at(deg, SB.square));
      g.lineTo(...at(deg, radius));
    }
    g.stroke();
    g.beginPath();
    for (const p of RING_ROAD) g.lineTo(...p);
    g.closePath();
    g.stroke();
  }
  for (const [x0, z0, x1, z1] of wallFeet()) {
    const len = Math.hypot(x1 - x0, z1 - z0),
      ux = (x1 - x0) / len,
      uz = (z1 - z0) / len;
    for (let s = 0; s < len; s += 0.4 + pick() * 0.5) {
      const off = pick() * 0.3,
        size = 0.35 + pick() * 0.45;
      stain(
        x0 + ux * s - uz * off,
        z0 + uz * s + ux * off,
        size,
        size,
        ['#4a5a2c52', '#55642f48', '#2b2a2630'][Math.floor(pick() * 3)],
      );
    }
  }
}

// Curving cart tracks, masonry edging, fallen leaves and contact shadows.
export function squareInlay(scene) {
  const tex = t3DrawnTex(
    2048,
    2048,
    g => {
      g.translate(1024, 1024);
      g.scale(51.2, 51.2);
      const circle = (r, width, color) => {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.arc(0, 0, r, 0, 2 * Math.PI);
        g.stroke();
      };
      for (const r of [4.4]) {
        circle(r, 0.62, '#28282b');
        circle(r, 0.54, '#afa184');
        circle(r, 0.42, '#4c5054');
        g.setLineDash([0.027, 0.38]);
        circle(r, 0.56, '#191d21');
        g.setLineDash([]);
        circle(r, 0.05, '#d2a960');
      }
      let seed = 125;
      const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      // Curved lanes join the square from each gate. Edge stones, wheel ruts and
      // loose grit are baked into the existing paving texture, never per-frame.
      for (const [x0, z0, x1, z1, x2, z2, w] of [
        [0, 21, -1.7, 13, -3.6, 4.3, 2.65],
        [-21, -0.8, -10, -2, -4, 3, 3.1],
        [21, -0.7, 13, -2, 5, 1, 2.8],
        [-16, 14, -11, 8, -3, 4, 2.6],
        [14, 17, 9, 17, 0, 12, 2.35],
        [0, -21, 2.8, -11, 3.3, -4, 2.8],
        [14, -16, 9, -7, 0, -6, 2.5],
        [13, 15, 11, 9, 13, -1, 1.95],
        [4, 5.8, 9, 6.6, 13, 6.2, 1.3],
      ]) {
        const n = Math.ceil(Math.hypot(x2 - x0, z2 - z0) * 3.4);
        for (let j = 0; j < n; j++) {
          const t = j / n,
            u = 1 - t,
            x = x0 * u * u + 2 * x1 * u * t + x2 * t * t,
            z = z0 * u * u + 2 * z1 * u * t + z2 * t * t;
          if (Math.hypot(x, z) < 5) continue;
          g.save();
          g.translate(x, z);
          g.rotate(Math.atan2((z1 - z0) * u + (z2 - z1) * t, (x1 - x0) * u + (x2 - x1) * t));
          g.globalAlpha = Math.min(1, t * 12, u * 8);
          for (const side of [-1, 1]) {
            const edge = side * (w * 0.5 + Math.sin(t * 8) * 0.09 + rand() * 0.06);
            g.fillStyle = '#211b1744';
            g.fillRect(-0.2, edge - 0.12, 0.4, 0.26);
            g.fillStyle = ['#a29074ac', '#746651bf', '#baab90a6'][j % 3];
            g.fillRect(-0.12, edge - 0.08, 0.25, 0.16);
            for (let k = 0; k < 26; k++) {
              g.fillStyle = k % 3 ? '#422f2038' : '#e5bb754d';
              g.fillRect(
                rand() * 0.4 - 0.2,
                edge + (rand() - rand()) * 0.55,
                0.015 + rand() * 0.06,
                0.03,
              );
            }
            g.fillStyle = '#c69b6430';
            g.fillRect(-0.19, side * 0.53 - 0.12, 0.39, 0.24);
            g.fillStyle = '#39241738';
            g.fillRect(-0.2, side * 0.53 - 0.04, 0.4, 0.07);
          }
          g.restore();
        }
      }
      for (const [x, z, yaw] of CARTS) {
        g.save();
        g.translate(x, z);
        g.rotate(-yaw);
        g.scale(1.4, 2);
        const shade = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        shade.addColorStop(0, '#100f0ee6');
        shade.addColorStop(1, '#100f0e00');
        g.fillStyle = shade;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
      }
      for (const [name, ...m] of PLACES.placed) {
        const x = m[9],
          z = m[11];
        if (Math.hypot(x, z) > 21) continue;
        g.save();
        g.translate(x, z);
        const tree = name.startsWith('tree');
        const radius = tree ? 2.8 : name === 'fountain' ? 2.85 : name === 'lamp' ? 0.8 : 1.65;
        if (name === 'bench') {
          g.rotate(Math.atan2(m[2], m[0]));
          g.scale(1, 0.45);
        }
        const shade = g.createRadialGradient(0, 0, 0, 0, 0, radius);
        shade.addColorStop(0, '#101318df');
        shade.addColorStop(1, '#10131800');
        g.fillStyle = shade;
        g.fillRect(-radius, -radius, radius * 2, radius * 2);
        if (tree)
          for (let j = 0; j < 135; j++) {
            g.fillStyle = ['#82502b', '#c88943', '#ad7637', '#b79b60'][j % 4];
            g.beginPath();
            g.ellipse(
              (rand() - rand()) * 5,
              (rand() - rand()) * 5,
              0.065,
              0.028,
              rand() * Math.PI,
              0,
              7,
            );
            g.fill();
          }
        g.restore();
      }
    },
    { sharp: true },
  );
  const mat = lambert(0xffffff, squeeze(tex, { through: true, once: true }));
  mat.transparent = true;
  mat.depthWrite = false;
  const mosaic = solid(new THREE.CircleGeometry(20, 96), mat, false);
  mosaic.rotation.x = -Math.PI / 2;
  mosaic.position.y = 0.022;
  scene.add(mosaic);
}
