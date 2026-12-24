// Stonebridge, the town (docs/proposals/TOWN_IN_GAME.md, section 7): the Great Square district in
// 3D, shown in the Town's street view (js/townwalk.js) whenever the 3D view can run, and walked by
// your champion with the town's own rules (js/stonebridge.js). Its places, lots and portal are in
// js/square3dplaces.js; a tap on one walks there and opens its panel. The owner's models
// (scripts/townpacks.mjs) are downloaded by the installable app behind a loading screen; the
// single-file game has none of them and shows grey shapes in their places.
import { wxNow } from './weather.js';
import { tfxOn } from './townfx.js';
import { t } from './text.js';
import { allC, have } from './core.js';
import { SET } from './settings.js';
import { PLACES } from './stonebridgeplaces.js';
import {
  LANES,
  laneLine,
  DRAWN,
  at,
  outline,
  SB,
  ROWS,
  CARTS,
  STAIRS,
  TERRACE,
  edgeLeft,
  heightAt,
  route,
  steer,
  walk,
} from './stonebridge.js';
import {
  GFX_VIEWS,
  T3,
  camAim,
  gfxLight,
  t3DrawnTex,
  t3Ensure,
  t3Free,
  t3Fit,
  t3Verify,
} from './town3d.js';
import { t3Man, t3Pace, t3Stale } from './town3dfig.js';
import { inSight, shadeBody, shadeFor, shadeSeen } from './shade3d.js';
import { TW, twPanel, twReach, twStop } from './townwalk.js';
import { homeDetails, sqWorks, streetCargo } from './square3dworks.js';
import { clearSigns, nightAdd, nightClear, sqNight } from './square3dnight.js';
import { folkStep } from './townsfolk.js';
import { sqFolk, sqFolkAt, sqOverlay } from './square3dfolk.js';
import { talkView } from './square3dtalk.js';
import { placeMatrix, sbPick, sbPlaces, sbPlacesStep } from './square3dplaces.js';

// How fast your champion runs (units a second), where they start: just south of the fountain; and
// how long the loading screen waits for the models at most (ms).
export const SQV = { speed: 4.5, start: [0, 11], wait: 20000 };
// The people who keep the shops: their model (assets/packs/town-<model>.glb), the building they
// stand in, where in it (across and along its open front, as parts of its half-width and
// half-depth: 0, 0 is its middle, 0, 1 its front edge), the animation they stand with and the one
// they greet with when your champion comes within greet units; their post (title), what they say
// when you talk to them (line) and what they call out as you pass (says), by their keys in
// js/text.js. name: a personal name's key, once the owner has chosen one.
/** @type {{ model: string, brightness?: number, at: string, spot: number[], idle: string,
 *   hello: string, greet: number, name?: string, title: string, line: string, says: string }[]} */
export const KEEPERS = [
  {
    model: 'npc-guild-master',
    title: 'sq.title.guild',
    line: 'sq.keeper.guild',
    says: 'sq.call.guild',
    brightness: 2.25,
    at: 'explorers-guild',
    spot: [-0.44, 1.13],
    idle: 'idle',
    hello: 'agree',
    greet: 4,
  },
  {
    model: 'npc-blacksmith',
    title: 'sq.title.smith',
    line: 'sq.keeper.smith',
    says: 'sq.call.smith',
    at: 'blacksmith',
    spot: [-0.3, 0.72],
    idle: 'idle',
    hello: 'agree',
    greet: 4,
  },
];
/**
 * Stonebridge's view. open: it is the town's view; host: the street view it draws in; dir: the
 * stick's or the arrow keys' direction (x, z), or null; path: corners to walk to after a tap;
 * arrive: a place was tapped, and its panel opens when your champion gets there; slip: the way
 * round something small they are on while steered (steer(), js/stonebridge.js).
 * @type {{ open: boolean, host: HTMLElement | null, arrive: boolean, dir: number[] | null,
 *   path: [number, number][], x: number, z: number,
 *   scene: any, cam: any, sun: any, fig: any, look: any, raf: number, last: number,
 *   loading: number, loaded: number, steps: any, standIns: Record<string, any>, yaw: number,
 *   mv: boolean, stuck: boolean, slip: import('./stonebridge.js').Slip | null, keepers: any[] }}
 */
export const SQ = {
  open: false,
  host: null,
  arrive: false,
  dir: null,
  path: [],
  x: SQV.start[0],
  z: SQV.start[1],
  scene: null,
  cam: null,
  sun: null,
  fig: null,
  look: null,
  raf: 0,
  last: 0,
  loading: 0,
  loaded: 0,
  steps: null,
  standIns: {},
  yaw: Math.PI,
  mv: false,
  stuck: false,
  slip: null,
  keepers: [],
};

// Where a town model is downloaded from: the installable app lists its copies (with the
// champions' models), the game run from source reads them from assets/packs/, the single file
// has none.
function townUrl(/** @type {string} */ name) {
  const w = /** @type {{ SKYHOLD_PACKS?: Record<string, string> }} */ (
    /** @type {unknown} */ (window)
  );
  if (w.SKYHOLD_PACKS) return w.SKYHOLD_PACKS['town-' + name] || null;
  if (typeof __BUILD__ !== 'undefined') return null;
  return 'assets/packs/town-' + name + '.glb';
}
const lambert = (/** @type {number} */ c, /** @type {any} */ map = null) =>
  new THREE.MeshLambertMaterial({ color: c, map });
function solid(geo, mat, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = shadow;
  m.receiveShadow = true;
  return m;
}
// Weathered slate courses. Build once, independently of gameplay randomness.
function cobbles(across, tint) {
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
  tex.repeat.set(across / 6, across / 6);
  return lambert(tint, tex);
}

// The same patch of paving is used all over town. The wash above it follows the
// actual streets and house foundations so a footprint never repeats with the tile.
// Both the upper terrace and the streets below use one batch, cut out in the middle.
function streetWash(scene, radius) {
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
        g.arc(0, 0, SB.ring, 0, 2 * Math.PI);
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
      if (Math.hypot(m[9], m[11]) < SB.square - 3 || /^(stair|terrace)/.test(name)) continue;
      const { mid, corners } = outline(name, m);
      const side = (i, j) =>
        Math.hypot(corners[i][0] - corners[j][0], corners[i][1] - corners[j][1]);
      g.save();
      g.translate(...mid);
      g.rotate(Math.atan2(m[2], m[0]));
      stain(0, 0, side(0, 1) * 0.8 + 0.6, side(0, 3) * 0.72 + 0.5, '#1d1a1890');
      g.restore();
    }
    for (const [x, z] of ROWS) stain(x, z, 2.9, 2.9, '#1d1a1890');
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
    new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }),
    false,
  );
  wash.name = 'Street wear';
  wash.renderOrder = -2;
  scene.add(wash);
}

// Fade the last few paving stones into the actual sky colour. The alpha strip
// wraps in the direction of the road around town, never across a doorway.
function edgeMist(scene, radius) {
  const map = t3DrawnTex(512, 96, g => {
    for (let x = 0; x < 512; x++) {
      const t = (x * Math.PI) / 256,
        u = 0.23 + 0.08 * Math.sin(3 * t) + 0.1 * Math.sin(7 * t + 1) + 0.04 * Math.sin(15 * t),
        fade = g.createLinearGradient(0, 96, 0, 0);
      fade.addColorStop(0, '#ffffff00');
      fade.addColorStop(u, '#ffffff12');
      fade.addColorStop(u + 0.28, '#ffffff63');
      fade.addColorStop(0.84, '#ffffffff');
      g.fillStyle = fade;
      g.fillRect(x, 0, 1, 96);
    }
  });
  map.wrapS = THREE.RepeatWrapping;
  const T = TERRACE,
    rad = Math.PI / 180;
  function veil(y, start, span) {
    const count = 128;
    const geo = new THREE.RingGeometry(radius - 5.5, radius + 0.6, count, 1, start, span);
    const uv = geo.attributes.uv;
    for (let i = 0; i <= count; i++) {
      const s = ((start + (span * i) / count) * 3) / Math.PI;
      uv.setXY(i, s, 0);
      uv.setXY(i + count + 1, s, 1);
    }
    return geo.rotateX(-Math.PI / 2).translate(0, y + 0.05, 0);
  }
  const ribbon = new THREE.Mesh(
    THREE.mergeGeometries([
      veil(0, 0, 2 * Math.PI),
      veil(T.height, (90 - T.to) * rad, ((T.to - T.from + 360) % 360) * rad),
    ]),
    new THREE.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    }),
  );
  ribbon.name = 'District mist';
  ribbon.renderOrder = -1;
  scene.add(ribbon);
  return time => {
    ribbon.visible = edgeLeft(SQ.x, SQ.z) < 24;
    if (!ribbon.visible) return;
    ribbon.material.color.copy(scene.background);
    map.offset.x = time * 0.007;
  };
}

// Curving cart tracks, masonry edging, fallen leaves and contact shadows.
function squareInlay(scene) {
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
        [14, 15, 18, 7, 14, -2, 2.55],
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
        const radius = tree ? 2.8 : name === 'fountain' ? 4.35 : name === 'lamp' ? 0.8 : 1.65;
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
  const mat = lambert(0xffffff, tex);
  mat.transparent = true;
  mat.depthWrite = false;
  const mosaic = solid(new THREE.CircleGeometry(20, 96), mat, false);
  mosaic.rotation.x = -Math.PI / 2;
  mosaic.position.y = 0.022;
  scene.add(mosaic);
}
// The square's flower tubs, lamplight and fountain water share geometry or textures.
function squareLife(scene, hemi, sun) {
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

let animateSquare;
// ---------- building the district ----------
function sqBuild() {
  have(T3);
  const scene = new THREE.Scene(),
    // How far out the ground reaches (the district's places are within 52 of the middle).
    R = DRAWN[0].r,
    sky = 0x798a98;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(sky, 19, 49);
  const hemi = new THREE.HemisphereLight(0xcbdfff, 0x665544, 1.65),
    sun = new THREE.DirectionalLight(0xffe0b3, 2.15);
  gfxLight(sun, 2048);
  Object.assign(sun.shadow.camera, {
    left: -18,
    right: 18,
    top: 18,
    bottom: -18,
    near: 1,
    far: 70,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);
  // The ground, the square's paving and the north terrace (its top, its front and its sides).
  const ground = solid(new THREE.CircleGeometry(R, 64), cobbles(R * 2, 0xbdbbb6), false);
  ground.rotation.x = -Math.PI / 2;
  const square = solid(new THREE.CircleGeometry(20, 64), cobbles(40, 0xdad9d6), false);
  square.rotation.x = -Math.PI / 2;
  square.position.y = 0.01;
  streetWash(scene, R);
  squareInlay(scene);
  animateSquare = squareLife(scene, hemi, sun);
  const T = TERRACE,
    span = (((T.to - T.from) % 360) + 360) % 360,
    deg = Math.PI / 180,
    top = solid(
      new THREE.RingGeometry(T.edge, R, 64, 1, (90 - T.to) * deg, span * deg),
      cobbles(R * 2, 0xbdbbb6),
      false,
    ),
    // As dark as the stone wall that stands before it: paler, it showed through every gap.
    stone = lambert(0x45433f);
  top.rotation.x = -Math.PI / 2;
  top.position.y = T.height + 0.01;
  stone.side = THREE.DoubleSide;
  const front = solid(
    new THREE.CylinderGeometry(
      T.edge,
      T.edge,
      T.height,
      64,
      1,
      true,
      (180 - T.to) * deg,
      span * deg,
    ),
    stone,
  );
  front.position.y = T.height / 2;
  scene.add(ground, square, top, front);
  for (const b of [T.from, T.to]) {
    const len = R - T.edge,
      side = solid(new THREE.BoxGeometry(0.3, T.height, len), stone),
      mid = T.edge + len / 2;
    side.position.set(Math.sin(b * deg) * mid, T.height / 2, -Math.cos(b * deg) * mid);
    side.rotation.y = -b * deg;
    scene.add(side);
  }
  // The stairs, as plain steps (hidden once the stair models have come).
  const steps = [];
  for (const s of STAIRS) {
    if (Math.hypot(s.x, s.z) > R) continue;
    const h = s.top - s.bottom,
      n = Math.round(Math.abs(h) / s.rise),
      run = s.len / n;
    for (let i = 0; i < n; i++) {
      const d = (i + 0.5) * run,
        tall = h - i * (h / n),
        g = new THREE.BoxGeometry(s.width, tall, run);
      g.applyMatrix4(
        new THREE.Matrix4().compose(
          new THREE.Vector3(s.x + s.dx * d, s.bottom + tall / 2, s.z + s.dz * d),
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(0, 1, 0),
            Math.atan2(-s.dx, -s.dz),
          ),
          new THREE.Vector3(1, 1, 1),
        ),
      );
      steps.push(g);
    }
  }
  SQ.steps = solid(THREE.mergeGeometries(steps), lambert(0xa29c90));
  scene.add(SQ.steps);
  // Every building, stall, tree and lamp: a grey shape the size of its model until the model
  // arrives (one shape a kind, so each can go when its model comes).
  SQ.standIns = {};
  const byKind = /** @type {Record<string, number[][]>} */ ({});
  for (const [name, ...m] of PLACES.placed) (byKind[name] = byKind[name] || []).push(m);
  streetCargo(scene, CARTS);
  homeDetails(scene, ROWS);
  for (const [x, z, yaw, k] of ROWS) {
    const c = Math.cos(yaw) * k,
      s = Math.sin(yaw) * k;
    byKind['house-a'].push([
      c,
      0,
      -s,
      0,
      k,
      0,
      s,
      0,
      c,
      x,
      -PLACES.models['house-a'].box[1] * k,
      z,
    ]);
  }
  for (const [name, list] of Object.entries(byKind)) {
    if (/^stair-/.test(name)) continue;
    const b = PLACES.models[name].box,
      geos = list.map(m => {
        const g = new THREE.BoxGeometry(b[3] - b[0], b[4] - b[1], b[5] - b[2]);
        g.translate((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2);
        return g.applyMatrix4(placeMatrix(m));
      });
    const o = solid(THREE.mergeGeometries(geos), lambert(0x9a9890));
    SQ.standIns[name] = o;
    scene.add(o);
    // The grey shapes of a kind fade together when any of them stands between the camera and
    // your champion (the single file has only these, so they must not hide you).
    if (!/^(bench|lamp)$/.test(name))
      obstacles.push({
        boxes: geos.map(g => {
          g.computeBoundingBox();
          const b = g.boundingBox;
          have(b);
          return b.clone();
        }),
        mats: [o.material],
        hidden: false,
        root: o,
      });
  }
  // A change of graphics quality reaches Stonebridge's sun and scene too (registered here, not
  // as the file loads: js/town3d.js and this file load each other).
  if (!GFX_VIEWS.some(v => v.id === 'sq'))
    GFX_VIEWS.push({ id: 'sq', light: () => SQ.sun, scene: () => SQ.scene });
  // The town's places, its building lots and the portal.
  nightClear();
  crowds.length = 0;
  sbPlaces(scene);
  SQ.scene = scene;
  sqFig();
  SQ.sun = sun;
  SQ.cam = new THREE.PerspectiveCamera(34, 1, 0.5, 120);
  SQ.look = new THREE.Vector3(SQ.x, heightAt(SQ.x, SQ.z), SQ.z);
  sqModels(byKind);
}
// Your champion: the one you walk as (js/townwalk.js), drawn again when you choose another.
function sqFig() {
  const c = (TW && TW.you && TW.you.c) || allC()[0];
  if (!c || (SQ.fig && !t3Stale(SQ.fig, c))) return;
  if (SQ.fig) {
    SQ.scene.remove(SQ.fig.g);
    t3Free(SQ.fig.g);
  }
  const f = t3Man({ c, x: 0, y: 0 }, SQ.scene);
  shadeBody(f.g);
  f.ring.material.color.set('#ffd34d');
  SQ.fig = f;
}
// Downloads the owner's models (where there are any) and puts each in all its places.
function sqModels(/** @type {Record<string, number[][]>} */ byKind) {
  const names = Object.keys(byKind).filter(n => townUrl(n)),
    fixtures = ['portal', 'barracks'].filter(n => townUrl(n)),
    keepers = KEEPERS.filter(k => townUrl(k.model) && byKind[k.at]);
  SQ.loading = names.length + keepers.length + fixtures.length;
  SQ.loaded = 0;
  sqLoadShow();
  if (!SQ.loading) return;
  const loader = new THREE.GLTFLoader();
  loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  // Pictures through image elements, as for the champions' models (js/town3d.js).
  loader.register(p => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'skyhold_image_textures' };
  });
  const scene = SQ.scene,
    stairs = { 'stair-grand': false, 'stair-small': false },
    done = () => {
      SQ.loaded++;
      sqLoadShow();
    };
  // The loading screen waits for each model, but not for ever: one that is late (a slow
  // connection) takes its grey shape's place whenever it comes.
  const fetchIn = (/** @type {string} */ name, /** @type {(g: any) => void} */ put) =>
    Promise.race([
      loader
        .loadAsync(/** @type {string} */ (townUrl(name)))
        .then((/** @type {any} */ g) => {
          if (SQ.scene === scene) put(g);
        })
        .catch((/** @type {any} */ e) =>
          console.warn('Town model ' + name + ' failed to load:', e),
        ),
      new Promise(ok => setTimeout(ok, SQV.wait)),
    ]).then(done);
  for (const name of [...names, ...fixtures])
    fetchIn(name, g => {
      const fixture = fixtures.includes(name);
      const tint = fixture ? 1 : PLACES.models[name].tint;
      g.scene.traverse(o => {
        if (!o.isMesh) return;
        const { map, emissiveMap } = o.material;
        o.material = new THREE.MeshLambertMaterial({ map });
        o.material.color.setScalar(tint);
        // Its lit windows, dark until dusk (js/square3dnight.js).
        if (emissiveMap) {
          o.material.emissiveMap = emissiveMap;
          o.material.emissive.set(0xffffff);
          o.material.emissiveIntensity = 0;
        }
        o.castShadow = o.receiveShadow = true;
      });
      // The portal and building lots are rebuilt together when a plot changes.
      if (fixture) {
        scene.userData[name] = g.scene;
        sbPlaces(scene);
        return;
      }
      const placed = [];
      for (const m of byKind[name]) {
        const o = g.scene.clone();
        o.matrixAutoUpdate = false;
        o.matrix.copy(placeMatrix(m));
        o.matrixWorldNeedsUpdate = true;
        scene.add(o);
        registerPlace(o, name);
        nightAdd(o, name);
        placed.push(o);
      }
      if (CROWD.test(name)) crowdAdd(scene, g.scene, placed);
      const s = SQ.standIns[name];
      if (s) {
        const k = obstacles.findIndex(o => o.root === s);
        if (k >= 0) obstacles.splice(k, 1);
        scene.remove(s);
        t3Free(s);
        delete SQ.standIns[name];
      }
      if (name in stairs) {
        stairs[name] = true;
        if (stairs['stair-grand'] && stairs['stair-small']) SQ.steps.visible = false;
      }
    });
  for (const k of keepers) fetchIn(k.model, g => sqKeeper(k, g, byKind[k.at][0]));
}
// A shopkeeper in their building, facing out of its front, as tall as your champion.
function sqKeeper(
  /** @type {typeof KEEPERS[number]} */ k,
  /** @type {any} */ g,
  /** @type {number[]} */ place,
) {
  const m = placeMatrix(place),
    box = PLACES.models[k.at].box,
    local = new THREE.Vector3(
      (box[0] + box[3]) / 2 + ((box[3] - box[0]) / 2) * k.spot[0],
      0,
      (box[2] + box[5]) / 2 + ((box[5] - box[2]) / 2) * k.spot[1],
    ).applyMatrix4(m),
    front = new THREE.Vector3(0, 0, 1).transformDirection(m),
    o = g.scene;
  o.traverse((/** @type {any} */ p) => {
    if (!p.isMesh) return;
    p.material = new THREE.MeshLambertMaterial({ map: p.material.map });
    p.material.color.setScalar(k.brightness ?? 1);
    p.castShadow = p.receiveShadow = true;
    p.frustumCulled = false;
  });
  o.updateMatrixWorld(true);
  const own = new THREE.Box3().setFromObject(o),
    tall = new THREE.Box3().setFromObject(SQ.fig ? SQ.fig.g : o),
    h = tall.isEmpty() ? 1.75 : tall.max.y - tall.min.y,
    holder = new THREE.Group();
  o.scale.setScalar(h / (own.max.y - own.min.y || 1));
  o.position.y = -own.min.y * o.scale.y;
  holder.add(o);
  holder.position.set(local.x, heightAt(local.x, local.z), local.z);
  holder.rotation.y = Math.atan2(front.x, front.z);
  SQ.scene.add(holder);
  shadeBody(holder);
  const mixer = new THREE.AnimationMixer(o),
    clip = (/** @type {string} */ n) =>
      g.animations.find((/** @type {any} */ a) => a.name === n) || g.animations[0],
    act = {
      idle: g.animations.length ? mixer.clipAction(clip(k.idle)) : null,
      hello: g.animations.length ? mixer.clipAction(clip(k.hello)) : null,
    };
  if (act.idle) act.idle.play();
  if (act.hello) {
    act.hello.setLoop(THREE.LoopOnce, 1);
    act.hello.clampWhenFinished = false;
    // Back to standing once the greeting is done.
    mixer.addEventListener('finished', () => {
      if (act.idle) act.idle.reset().fadeIn(0.3).play();
      if (act.hello) act.hello.fadeOut(0.3);
    });
  }
  SQ.keepers.push({ k, holder, mixer, act, near: false });
}
/** The shopkeeper who speaks for place q (js/townwalk.js): one standing in its building, if it is whole. */
export const keeperOf = (/** @type {any} */ q) =>
  (q?.model && !(q.p && q.p.hp <= 0) && SQ.keepers.find(p => p.k.at === q.model)) || null;
// Each shopkeeper stands; one greets your champion as they come up to the shop.
function sqKeepers(/** @type {number} */ dt) {
  for (const p of SQ.keepers) {
    const near =
      Math.hypot(p.holder.position.x - SQ.x, p.holder.position.z - SQ.z) < p.k.greet + 0.5;
    if (near && !p.near && p.act.hello && p.act.idle) {
      p.act.hello.reset().fadeIn(0.3).play();
      p.act.idle.fadeOut(0.3);
    }
    p.near = near;
    if (SET.anim !== false) p.mixer.update(dt);
  }
}
// The loading screen: shown until every model has come (or given up on).
function sqLoadShow() {
  const box = SQ.host && SQ.host.querySelector('#sqload');
  if (!box) return;
  const waiting = SQ.loaded < SQ.loading;
  box.hidden = !waiting;
  if (!waiting) return;
  /** @type {HTMLElement} */ (box.querySelector('#sqloadn')).textContent = t('sq.loaded', {
    n: SQ.loaded,
    all: SQ.loading,
  });
  /** @type {HTMLElement} */ (box.querySelector('s')).style.width =
    Math.round((SQ.loaded / SQ.loading) * 100) + '%';
}
// ---------- open and close ----------
/**
 * Puts Stonebridge in the street view (host, js/townwalk.js): true when it can be shown there (the
 * 3D view runs), else false and the flat streets are drawn instead. Its scene is built once, when
 * the 3D art is ready, and kept while you are elsewhere in the game.
 */
export function sqMount(/** @type {HTMLElement} */ host) {
  if (!t3Ensure()) return (SQ.open = false);
  have(T3);
  SQ.open = true;
  SQ.host = host;
  const cv = T3.ren.domElement;
  if (cv.parentNode !== host) host.prepend(cv);
  if (controls.parentNode !== host) host.append(controls);
  if (!SQ.scene && !T3.ready) {
    SQ.loading = 1;
    SQ.loaded = 0;
  }
  sqLoadShow();
  return true;
}
// ---------- every frame (from the street view's loop) ----------
export function sqFrame(/** @type {number} */ dt) {
  have(T3);
  if (!SQ.scene) {
    if (!T3.ready) return;
    sqBuild();
  }
  sqStep(dt);
  // Your champion as the rest of the town sees them (js/townsfolk.js).
  Object.assign(TW.you, { x: SQ.x, z: SQ.z, mv: SQ.mv });
  folkStep(dt);
  sqDraw(dt);
}
/** Stands your champion at a spot at once (walking as someone else, who is already there). */
export function sqStand(/** @type {number} */ x, /** @type {number} */ z) {
  Object.assign(SQ, { x, z, path: [], arrive: false, stuck: false, slip: null });
}
/**
 * Goes to a place (a tap on it, its button when near, the Enter key): walks to its front, where
 * its panel opens.
 * @param {import('./square3dplaces.js').SbPlace} place
 */
export function sqGo(place, guided = false) {
  if (TW) {
    TW.sel = place.q ? { q: place.q } : { pr: place.pr };
    TW.sel.door = place.door;
    const { min, max } = place.box;
    TW.sel.mid = [(min.x + max.x) / 2, (min.z + max.z) / 2];
    TW.guide = false;
    TW.pickWho = false;
    const name = place.q?.n || place.pr?.n;
    TW.msg = guided
      ? `<span class="sqWalking"><span>${t('walk.heading', { name })}<small id="sqTime"></small></span><button class="cta" data-ta="stop">${t('walk.stop')}</button></span>`
      : '';
    twPanel();
  }
  SQ.stuck = false;
  SQ.arrive = true;
  SQ.path = route(SQ.x, SQ.z, place.door[0], place.door[1]);
  if (!SQ.path.length) sqArrive();
  else if (guided) updateWalkTime();
}
// Count the actual route around walls, including every remaining corner.
function updateWalkTime() {
  const label = document.getElementById('sqTime');
  if (!label) return;
  let x = SQ.x,
    z = SQ.z,
    total = 0;
  for (const [tx, tz] of SQ.path) {
    total += Math.hypot(tx - x, tz - z);
    x = tx;
    z = tz;
  }
  const seconds = Math.max(1, Math.ceil(total / SQV.speed));
  if (label.dataset.seconds !== String(seconds)) {
    label.dataset.seconds = String(seconds);
    label.textContent = t('walk.time', { seconds });
  }
}
/**
 * Goes to someone in town: they stop and wait, and the talk panel opens beside them.
 * @param {import('./townsfolk.js').Folk} m
 */
export function sqMeet(m) {
  TW.sel = { m };
  TW.guide = false;
  TW.pickWho = false;
  TW.msg = '';
  twPanel();
  const d = Math.hypot(SQ.x - m.x, SQ.z - m.z),
    k = 0.95 / (d || 1);
  SQ.stuck = false;
  SQ.arrive = true;
  SQ.path = d < 1.3 ? [] : route(SQ.x, SQ.z, m.x + (SQ.x - m.x) * k, m.z + (SQ.z - m.z) * k);
  if (!SQ.path.length) sqArrive();
}
// At a tapped place: its panel opens (js/townwalk.js).
function sqArrive() {
  if (!SQ.arrive) return;
  SQ.arrive = false;
  // An empty route can mean either arrival or failure. Never open a
  // destination remotely when the approach was blocked.
  const door = TW?.sel?.door;
  if (door && Math.hypot(SQ.x - door[0], SQ.z - door[1]) > 1.3) {
    TW.sel = null;
    TW.msg = t('walk.noPath');
    return twPanel();
  }
  // Turned to whoever you came to talk to, or to the place you came to.
  const m = TW?.sel?.m,
    [mx, mz] = m ? [m.x, m.z] : TW?.sel?.mid || [];
  if (mx !== undefined) SQ.yaw = Math.atan2(mx - SQ.x, mz - SQ.z);
  twReach();
}
// Your champion walks: the stick or the keys steer, else they follow the corners of a tap's way.
export function sqStep(/** @type {number} */ dt) {
  const x0 = SQ.x,
    z0 = SQ.z,
    sp = SQV.speed * dt;
  if (!SQ.dir) SQ.slip = null;
  if (SQ.dir) {
    SQ.path = [];
    // Steering also dismisses Walk as when no destination is selected.
    if (TW && (TW.sel || TW.pickWho || TW.guide)) {
      SQ.arrive = false;
      TW.sel = null;
      TW.guide = false;
      TW.pickWho = false;
      TW.msg = '';
      twPanel();
    }
    const [dx, dz] = SQ.dir,
      c = Math.cos(lens.angle),
      s = Math.sin(lens.angle);
    const p = steer(SQ.x, SQ.z, (dx * c + dz * s) * sp, (dz * c - dx * s) * sp, SQ.slip);
    SQ.slip = p.slip;
    SQ.x = p.x;
    SQ.z = p.z;
  } else if (SQ.path.length) {
    const left = () => Math.hypot(SQ.path[0][0] - SQ.x, SQ.path[0][1] - SQ.z);
    // At a corner: on towards the next one in this same step, never standing still for it.
    while (SQ.path.length && left() < 0.12) SQ.path.shift();
    if (!SQ.path.length) sqArrive();
    else {
      const [tx, tz] = SQ.path[0],
        d = left();
      const k = Math.min(d, sp) / d,
        p = walk(SQ.x, SQ.z, (tx - SQ.x) * k, (tz - SQ.z) * k);
      // Stopped short (nudged off the way): look for a way again from here, once.
      if (Math.hypot(p.x - SQ.x, p.z - SQ.z) < 1e-4) {
        const goal = SQ.path[SQ.path.length - 1];
        SQ.path = SQ.stuck ? [] : route(SQ.x, SQ.z, goal[0], goal[1]);
        SQ.stuck = true;
        if (!SQ.path.length) sqArrive();
      } else SQ.stuck = false;
      SQ.x = p.x;
      SQ.z = p.z;
    }
  }
  if (SQ.arrive && SQ.path.length && TW?.sel?.door) updateWalkTime();
  const dx = SQ.x - x0,
    dz = SQ.z - z0;
  SQ.mv = Math.hypot(dx, dz) > 1e-4;
  if (SQ.mv) SQ.yaw = Math.atan2(dx, dz);
}
function sqDraw(/** @type {number} */ dt) {
  have(T3);
  const host = SQ.host;
  if (!host || !host.isConnected) return;
  // Back from a room or a battle, which drew in the same 3D view: take it back.
  if (T3.ren.domElement.parentNode !== host) host.prepend(T3.ren.domElement);
  sqFig();
  sbPlaces(SQ.scene);
  sqWorks(SQ.scene);
  sqNight(SQ.scene, dt);
  const W = host.clientWidth,
    H = host.clientHeight,
    f = SQ.fig;
  if (!W || !H || !f) return;
  t3Fit(W, H);
  const y = heightAt(SQ.x, SQ.z);
  f.g.position.set(SQ.x, y, SQ.z);
  let turn = SQ.yaw - f.o.rotation.y;
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  f.o.rotation.y += turn * Math.min(1, dt * 12);
  t3Pace(f, SQ.mv ? 'run' : 'idle');
  if (SET.anim !== false) f.mixer.update(dt);
  sqKeepers(dt);
  sqFolk(SQ.scene, dt);
  // The camera eases after your champion, up and down the stairs too.
  const look = SQ.look,
    k = Math.min(1, dt * 5);
  look.x += (SQ.x - look.x) * k;
  look.y += (y - look.y) * k;
  look.z += (SQ.z - look.z) * k;
  camAim(SQ.cam, W, H, look);
  // Pull back only in Stonebridge. Tap rays use this same camera.
  const offset = SQ.cam.position.sub(look).multiplyScalar(lens.distance);
  offset.x = offset.z * Math.sin(lens.angle);
  offset.z *= Math.cos(lens.angle);
  offset.add(look);
  SQ.cam.lookAt(look);
  // (it may move the camera, so before what is in view is worked out)
  talkView(SQ.cam, W, H, dt);
  SQ.cam.updateMatrixWorld();
  SQ.sun.position.set(look.x - 9, look.y + 22, look.z + 12);
  SQ.sun.target.position.copy(look);
  shadeFor(SQ.sun, SQ.cam);
  clearSight(SQ.cam, y);
  crowdDraw();
  sbPlacesStep(dt, SQ.x, y, SQ.z, SQ.cam);
  animateSquare?.(dt);
  T3.ren.render(SQ.scene, SQ.cam);
  sqOverlay(SQ.cam, W, H, SQ.arrive && TW?.sel?.door ? SQ.path : []);
  // The Mist closes in at the edge of the district.
  host.classList.toggle('mistEdge', edgeLeft(SQ.x, SQ.z) < 1);
  // A picture that stays blank turns 3D off (js/town3d.js).
  t3Verify();
}
// A tap on the view: on someone or on a place, walk to them.
export function sqTap(/** @type {number} */ px, /** @type {number} */ py) {
  if (!SQ.open || !SQ.cam) return;
  const r = /** @type {HTMLElement} */ (SQ.host).getBoundingClientRect(),
    ray = new THREE.Raycaster();
  const who = sqFolkAt(px - r.left, py - r.top);
  if (who) return sqMeet(who);
  ray.setFromCamera(
    new THREE.Vector2(((px - r.left) / r.width) * 2 - 1, -((py - r.top) / r.height) * 2 + 1),
    SQ.cam,
  );
  // A place (a building, a lot, the portal, a stall): walk to its front, and open its panel there.
  const place = sbPick(ray.ray);
  if (place) return sqGo(place);
  // Open ground: nothing to go to (the stick walks, js/stick.js), as in the town before; an open
  // panel closes.
  twStop();
}
// Stonebridge has its own camera. World navigation stays in the square's original coordinates.
const lens = { angle: 0, distance: 1.62 },
  fingers = new Map();
let pinch = 0;
const scaleView = value => {
  lens.distance = Math.max(1.04, Math.min(2.5, value));
};
const controls = document.createElement('div');
controls.className = 'sqLens';
for (const [label, icon, action] of /** @type {[string,string,()=>void][]} */ ([
  [t('sq.turnLeft'), '↶', () => (lens.angle -= Math.PI / 6)],
  [t('sq.zoomOut'), '−', () => scaleView(lens.distance + 0.22)],
  [
    t('sq.resetView'),
    '⌂',
    () => {
      lens.angle = 0;
      lens.distance = 1.62;
    },
  ],
  [t('sq.zoomIn'), '+', () => scaleView(lens.distance - 0.22)],
  [t('sq.turnRight'), '↷', () => (lens.angle += Math.PI / 6)],
])) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = icon;
  b.title = label;
  b.setAttribute('aria-label', label);
  b.onclick = action;
  controls.append(b);
}
// The view's gestures: on Stonebridge's canvas in the street view only.
const onView = (/** @type {Event} */ e) =>
  SQ.open && !!SQ.host && e.target instanceof HTMLCanvasElement && e.target.parentNode === SQ.host;
document.addEventListener(
  'wheel',
  e => {
    if (!onView(e) || e.ctrlKey) return;
    e.preventDefault();
    scaleView(lens.distance * Math.exp(Math.sign(e.deltaY) * 0.11));
  },
  { passive: false },
);
function gap() {
  const [a, b] = fingers.values();
  return Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
}
document.addEventListener('pointerdown', e => {
  if (!onView(e) || e.button !== 0) return;
  /** @type {HTMLCanvasElement} */ (e.target).setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, tap: true });
  if (fingers.size > 1) {
    for (const f of fingers.values()) f.tap = false;
    pinch = gap();
  }
});
window.addEventListener(
  'pointermove',
  e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (Math.hypot(e.clientX - f.x, e.clientY - f.y) > 10) f.tap = false;
    if (fingers.size < 2) return;
    f.x = e.clientX;
    f.y = e.clientY;
    const next = gap();
    scaleView((lens.distance * pinch) / next);
    pinch = next;
  },
  true,
);
function lift(/** @type {PointerEvent} */ e) {
  const f = fingers.get(e.pointerId);
  if (!f) return;
  fingers.delete(e.pointerId);
  if (fingers.size >= 2) pinch = gap();
  if (f.tap && e.type === 'pointerup' && SQ.open) sqTap(e.clientX, e.clientY);
}
window.addEventListener('pointerup', lift, true);
window.addEventListener('pointercancel', lift, true);
window.addEventListener('blur', () => fingers.clear());

// ---------- many of a kind ----------
// The small things that stand all over town. The graphics chip draws every one of a kind in one go
// (the number of separate things to draw is the main cost on phones); a copy that must fade is
// drawn on its own meanwhile.
const CROWD = /^(bench|lamp|tree-|market-stall|terrace-wall)/;
/** seen: how many of the copies drawn (now, by number) are in view; the rest only cast shadows.
 * @type {{ meshes: any[], copies: { o: any, at: any, ball: any }[], now: number[], seen: number }[]} */
const crowds = [];
let crowdAt = /** @type {any} */ (null);
function crowdAdd(scene, model, placed) {
  model.updateMatrixWorld(true);
  const parts = [];
  model.traverse(p => {
    if (p.isMesh) parts.push(p);
  });
  const c = /** @type {typeof crowds[number]} */ ({
    meshes: parts.map(p => {
      const m = new THREE.InstancedMesh(p.geometry, p.material, placed.length);
      m.userData.part = p.matrixWorld.clone();
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false; // (crowdDraw picks which copies are in view)
      m.onBeforeShadow = () => (m.count = c.now.length);
      m.onBeforeRender = () => (m.count = c.seen);
      scene.add(m);
      return m;
    }),
    copies: placed.map(o => ({
      o,
      at: o.matrix.clone(),
      ball: new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere()),
    })),
    now: [],
    seen: -1,
  });
  crowds.push(c);
}
// Which copies are drawn now: those in view, then those whose shadow alone may fall into it.
function crowdDraw() {
  crowdAt ||= new THREE.Matrix4();
  const alone = new Set(obstacles.filter(o => o.hidden).map(o => o.root));
  for (const c of crowds) {
    const now = /** @type {number[]} */ ([]),
      shade = /** @type {number[]} */ ([]);
    c.copies.forEach((p, i) => {
      p.o.visible = alone.has(p.o);
      if (p.o.visible) return;
      if (inSight(p.ball)) now.push(i);
      else if (shadeSeen(p.ball)) shade.push(i);
    });
    const seen = now.length;
    now.push(...shade);
    if (seen === c.seen && now.length === c.now.length && now.every((k, i) => k === c.now[i]))
      continue;
    Object.assign(c, { now, seen });
    for (const m of c.meshes) {
      now.forEach((k, i) =>
        m.setMatrixAt(i, crowdAt.multiplyMatrices(c.copies[k].at, m.userData.part)),
      );
      m.visible = !!now.length;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}

// Each placement needs its own materials so a single obstructing roof can fade.
const obstacles = [];
function registerPlace(o, name) {
  if (name.startsWith('stair') || name === 'bench' || name === 'lamp') return;
  const mats = [];
  o.traverse(p => {
    if (p.isMesh) {
      p.material = p.material.clone();
      mats.push(p.material);
    }
  });
  obstacles.push({ box: new THREE.Box3().setFromObject(o), mats, hidden: false, root: o });
}
function clearSight(cam, y) {
  const eye = new THREE.Vector3(SQ.x, y + 1, SQ.z),
    dir = cam.position.clone().sub(eye);
  const limit = dir.lengthSq(),
    ray = new THREE.Raycaster(eye, dir.normalize()).ray,
    hit = new THREE.Vector3();
  clearSigns(ray);
  for (const obj of obstacles) {
    const hide = (obj.boxes || [obj.box]).some(
      (/** @type {any} */ b) => !!ray.intersectBox(b, hit) && hit.distanceToSquared(eye) < limit,
    );
    if (obj.hidden === hide) continue;
    obj.hidden = hide;
    for (const mat of obj.mats) {
      mat.transparent = hide;
      mat.opacity = hide ? 0.18 : 1;
      mat.depthWrite = !hide;
      mat.needsUpdate = true;
    }
  }
}
