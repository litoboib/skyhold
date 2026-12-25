// The trial of a much bigger land (js/bigland.js) in 3D, from source only. Only what is round the
// party is drawn, and the graphics memory it takes is fixed from the start, however far they walk:
//   the ground   one picture that goes round and round. As the party walks, the strip falling
//                behind is painted over with the one coming up ahead (WIN.cols x WIN.rows pieces).
//   the rest     each kind of thing (tree, rock, wall) is one shape drawn many times over, from
//                lists made for each piece as it comes near and forgotten as it goes.
// One piece's ground or one piece's list is made in a picture, never more, unless the party has
// outrun them. Its wording is for developers, so it stays here rather than in js/text.js.
import { have } from './core.js';
import { T3S, byId, ctx2d } from './dom.js';
import { R, raidRng, rdist } from './raid.js';
import { DCELL, delveSeen, delveTap } from './delve.js';
import { T3, camDist, camSouth, CAM3 } from './town3d.js';
import { D3, LAND3D, d3Fogged, d3Tex } from './delve3d.js';
import { d3MakeFig } from './delve3dfig.js';
import { K, LAND, landPiece } from './bigland.js';
import { startBigLand } from './biglandway.js';

const SIDE = LAND.piece * DCELL, // a piece, in level units
  WIN = { cols: 8, rows: 4, px: 128 }, // pieces kept, and how many pixels each one's ground has
  FOG = 64; // squares of the fog kept, each way
// What the ground is made of, by country: [open ground, under trees, among rocks, bare].
const TINT = [
  ['#46563a', '#24392c', '#4c5146', '#5b4c36'],
  ['#2c4a3c', '#182e27', '#3a4a45', '#4a4230'],
  ['#51544c', '#2c3d34', '#484b4d', '#5d5343'],
  ['#4d463f', '#332f2a', '#434044', '#57493c'],
];
// How things are coloured there: trees, then stone.
const HUE = [
  [0xe8e6b8, 0xffffff],
  [0xa8d0b0, 0xc4d6cc],
  [0xd8d8b0, 0xf4ece0],
  [0x8a7460, 0xb0a298],
];
/** @typedef {{ x: number, y: number }} Spot */

// ---------- the shapes ----------
// Every kind of thing: its parts (a shape and a material each), the most of them drawn at once, and
// whether it casts a shadow. Only what the game already has: its kit, and shapes made in code from
// its own pictures of stone and planks.
function kinds() {
  have(T3);
  const kit = (/** @type {string} */ n, /** @type {number | undefined} */ grow = 1) =>
      (T3?.kit[n] || []).map((/** @type {any} */ p) => ({
        geo: p.geo.clone().scale(grow, grow, grow),
        mat: d3Fogged(p.mat, true),
      })),
    stone = d3Fogged(new THREE.MeshLambertMaterial({ color: 0x8d938e }), true),
    brick = d3Fogged(
      new THREE.MeshLambertMaterial({ map: d3Tex('cobblestone'), color: 0xb8ae9f }),
      true,
    ),
    wood = d3Fogged(new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0xa08060 }), true),
    glow = d3Fogged(new THREE.MeshBasicMaterial({ color: 0xa0ffdd })),
    one = (/** @type {any} */ geo, /** @type {any} */ mat) => [{ geo, mat }],
    box = (
      /** @type {number[]} */ size,
      /** @type {number[]} */ at,
      /** @type {number[]} */ turn = [0, 0, 0],
    ) =>
      new THREE.BoxGeometry(size[0], size[1], size[2])
        .rotateX(turn[0])
        .rotateY(turn[1])
        .rotateZ(turn[2])
        .translate(at[0], at[1], at[2]),
    all = (/** @type {any[]} */ geos) => {
      const g = THREE.mergeGeometries(geos);
      geos.forEach(x => x.dispose());
      return g;
    };
  // A boulder: a ball of few faces, knocked about.
  const rock = new THREE.SphereGeometry(0.5, 7, 5).toNonIndexed(),
    p = rock.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
      k = 1 + 0.16 * Math.sin(x * 9 + z * 7) + 0.12 * Math.sin(y * 11 + x * 5);
    p.setXYZ(i, x * k, Math.max(-0.1, y * k * 0.85), z * k);
  }
  rock.computeVertexNormals();
  return /** @type {Record<string, { parts: any[], most: number, shadow?: boolean }>} */ ({
    tree: { parts: kit('tree-large'), most: 900, shadow: true },
    rock: { parts: one(rock, stone), most: 700, shadow: true },
    menhir: { parts: one(rock.clone().scale(0.8, 3.6, 0.6), stone), most: 24, shadow: true },
    pebble: { parts: one(rock.clone().scale(0.35, 0.3, 0.35), stone), most: 80 },
    wall: { parts: one(box([0.8, 1, 0.3], [0, 0.5, 0]), brick), most: 260, shadow: true },
    block: { parts: one(box([0.76, 1, 0.76], [0, 0.5, 0]), brick), most: 80, shadow: true },
    column: { parts: kit('column', 1.6), most: 40, shadow: true },
    broken: { parts: kit('column-damaged', 1.6), most: 40, shadow: true },
    rubble: { parts: kit('bricks'), most: 60 },
    city: { parts: kit('wall-fortified'), most: 60, shadow: true },
    crate: { parts: kit('p:Crate_Wooden', 0.75), most: 12, shadow: true },
    scarecrow: { parts: kit('p:Dummy', 0.8), most: 4, shadow: true },
    stake: {
      parts: one(new THREE.CylinderGeometry(0.02, 0.09, 1.25, 5).translate(0, 0.6, 0), wood),
      most: 200,
      shadow: true,
    },
    log: {
      parts: one(
        new THREE.CylinderGeometry(0.13, 0.15, 1.1, 7).rotateZ(Math.PI / 2).translate(0, 0.12, 0),
        wood,
      ),
      most: 30,
      shadow: true,
    },
    beam: { parts: one(box([1.7, 0.12, 0.14], [0, 0.2, 0], [0.1, 0, 0.2]), wood), most: 20 },
    fence: {
      parts: one(
        all([
          box([0.09, 0.62, 0.09], [-0.3, 0.3, 0]),
          box([0.8, 0.07, 0.05], [0, 0.45, 0.05], [0, 0, 0.05]),
          box([0.8, 0.07, 0.05], [0, 0.24, 0.05], [0, 0, -0.04]),
        ]),
        wood,
      ),
      most: 40,
      shadow: true,
    },
    // Two slopes of planks over a ridge.
    hut: {
      parts: one(
        all([
          box([1.5, 0.07, 1.9], [-0.46, 0.62, 0], [0, 0, 0.95]),
          box([1.5, 0.07, 1.9], [0.46, 0.62, 0], [0, 0, -0.95]),
          box([0.1, 0.1, 2.2], [0, 1.25, 0]),
        ]),
        wood,
      ),
      most: 12,
      shadow: true,
    },
    cache: {
      parts: one(
        all([
          box([0.5, 0.3, 0.36], [0, 0.15, 0]),
          box([0.36, 0.22, 0.3], [0.34, 0.11, 0.12], [0, 0.5, 0]),
        ]),
        wood,
      ),
      most: 12,
      shadow: true,
    },
    glow: { parts: one(new THREE.SphereGeometry(0.12, 4, 2).scale(1, 1.5, 1), glow), most: 12 },
  });
}
// How a thing of kind k is stretched, from its size s.
const stretch = (/** @type {string} */ k, /** @type {number} */ s) =>
  k === 'wall' || k === 'block' ? [1, s, 1] : k === 'city' ? [1, 0.9, 0.6] : [s, s, s];

// ---------- the ground ----------
// The whole land at one pixel for each square: drawn large, the countries run into each other. And
// the same for the map (chart), in a mapmaker's colours.
/** @param {any} m @param {(k: number, country: number) => string} colour */
function sheetOf(m, colour) {
  const cv = document.createElement('canvas'),
    { kind, country } = m.land,
    /** @type {Record<string, number[]>} */
    known = {};
  cv.width = m.cols;
  cv.height = m.rows;
  const g = ctx2d(cv),
    img = g.createImageData(m.cols, m.rows);
  for (let i = 0; i < kind.length; i++) {
    const c = colour(kind[i], country[i]),
      rgb = (known[c] ||= [1, 3, 5].map(n => parseInt(c.slice(n, n + 2), 16)));
    img.data.set(rgb, i * 4);
    img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return cv;
}
const groundOf = (/** @type {number} */ k, /** @type {number} */ c) =>
  TINT[c][k === K.wood ? 1 : k === K.rock ? 2 : k === K.bare || k === K.field ? 3 : 0];
// The roads that touch each piece.
/** @param {any} m @returns {Map<number, any[]>} */
function roadsBy(m) {
  const out = new Map();
  for (const p of m.land.paths) {
    const met = new Set();
    for (const { x, y } of p.pts)
      for (const dx of [-60, 0, 60])
        for (const dy of [-60, 0, 60])
          met.add(Math.floor((y + dy) / SIDE) * m.land.pieces.cols + Math.floor((x + dx) / SIDE));
    for (const i of met) out.set(i, [...(out.get(i) || []), p]);
  }
  return out;
}
const WAYS = {
  main: [
    ['#3a4634', 97],
    ['#5b5a41', 76],
    ['#7d6d4d', 52],
  ],
  trail: [
    ['#3c4836', 58],
    ['#5a583f', 42],
    ['#6d6146', 26],
  ],
};
/** Paints piece (pc, pr) on g, a canvas WIN.px square. @param {any} on */
function paintPiece(g, on, pc, pr) {
  const { m, tint, roads } = on,
    s = WIN.px / SIDE,
    x0 = pc * SIDE,
    y0 = pr * SIDE;
  g.setTransform(s, 0, 0, s, -x0 * s, -y0 * s);
  g.imageSmoothingEnabled = true;
  g.fillStyle = '#1c2a24';
  g.fillRect(x0, y0, SIDE, SIDE);
  g.drawImage(tint, 0, 0, m.cols * DCELL, m.rows * DCELL);
  // Blotches of light and dark and fallen leaves; those of the pieces beside it reach over.
  const over = (/** @type {(rnd: () => number, x: number, y: number) => void} */ fn, salt = 0) => {
    for (let r = pr - 1; r <= pr + 1; r++)
      for (let c = pc - 1; c <= pc + 1; c++)
        fn(raidRng(m.land.seed * 77 + r * 613 + c + salt), c * SIDE, r * SIDE);
  };
  over((rnd, x, y) => {
    for (let i = 0; i < 4; i++) {
      const [a, b, far] = [x + rnd() * SIDE, y + rnd() * SIDE, 30 + rnd() * 60];
      g.fillStyle = rnd() < 0.5 ? 'rgba(16,18,14,.2)' : 'rgba(140,132,90,.12)';
      g.beginPath();
      g.ellipse(a, b, far, far * 0.6, rnd(), 0, 7);
      g.fill();
    }
  });
  const near = roads.get(pr * m.land.pieces.cols + pc) || [];
  g.lineCap = g.lineJoin = 'round';
  for (let i = 0; i < 3; i++)
    for (const p of near) {
      const [col, wide] = WAYS[p.main ? 'main' : 'trail'][i];
      g.strokeStyle = /** @type {string} */ (col);
      g.lineWidth = /** @type {number} */ (wide);
      g.beginPath();
      p.pts.forEach((/** @type {Spot} */ q) => g.lineTo(q.x, q.y));
      g.stroke();
    }
  // Flagstones where people built, furrows where they ploughed.
  const flags = /** @type {HTMLImageElement} */ (d3Tex('cobblestoneAlternative').image);
  for (let r = pr * LAND.piece; r < (pr + 1) * LAND.piece; r++)
    for (let c = pc * LAND.piece; c < (pc + 1) * LAND.piece; c++) {
      const k = r < m.rows && c < m.cols ? m.land.kind[r * m.cols + c] : -1,
        x = c * DCELL,
        y = r * DCELL;
      if (k === K.paved || k === K.ruin) {
        const worn = ((c * 7 + r * 13) % 11) / 11;
        g.globalAlpha = 0.45 + worn * 0.3;
        if (flags?.width) g.drawImage(flags, x, y, DCELL, DCELL);
        g.globalAlpha = 1;
        g.fillStyle = 'rgba(34,30,26,.42)';
        g.fillRect(x, y, DCELL, DCELL);
      } else if (k === K.field) {
        g.fillStyle = '#4a3a26';
        g.fillRect(x, y, DCELL, DCELL);
        g.fillStyle = '#6b5636';
        for (let i = 0; i < 3; i++) g.fillRect(x, y + 2 + i * 10, DCELL, 4);
      }
    }
  over((rnd, x, y) => {
    for (let i = 0; i < 16; i++) {
      const [a, b, long, turn] = [x + rnd() * SIDE, y + rnd() * SIDE, 1.6 + rnd() * 2.4, rnd() * 7];
      g.fillStyle = i % 3 ? '#81935155' : '#c49a5555';
      g.beginPath();
      g.ellipse(a, b, long, long * 0.4, turn, 0, 7);
      g.fill();
    }
  }, 5);
}

// ---------- the camera ----------
/** Draws back while nobody fights, so that more of the land is seen, and comes in again as a fight
 * begins. Off unless switched on (&far=1 in the address, or the button), to compare the two.
 * by: how much further. out, in: seconds each way takes. calm: seconds without a fight first. */
export const FAR = { on: false, by: 0.28, out: 2.4, in: 0.7, calm: 2.5 };
let part = 0, // how far out it is, 0 to 1
  quiet = 0,
  last = 0;
function drawBack() {
  const now = performance.now() / 1000,
    dt = Math.min(0.05, now - last),
    L = R.lead || R.units[0],
    fight = R.gobs.some(
      (/** @type {any} */ g) => g.aggro && !g.dead && !g.thief && rdist(g, L) < 420,
    );
  last = now;
  quiet = fight ? 0 : quiet + dt;
  if (!FAR.on || fight) part = Math.max(0, part - dt / FAR.in);
  else if (quiet > FAR.calm) part = Math.min(1, part + dt / FAR.out);
  CAM3.back = 1 + FAR.by * part * part * (3 - 2 * part);
}
/** The button that switches it, under the map's (beside it, messages would cover it). */
function farButton() {
  byId('landfar')?.remove();
  const b = document.createElement('button'),
    say = () => {
      b.textContent = FAR.on ? 'View: far' : 'View: near';
      b.setAttribute('aria-pressed', String(FAR.on));
    };
  b.id = 'landfar';
  b.className = 'rmapb';
  b.style.cssText =
    'top:calc(var(--runder) + 48px);width:auto;height:34px;padding:0 10px;border-radius:17px;' +
    'color:#f3e6c4;font:700 12px Nunito,system-ui,sans-serif;white-space:nowrap';
  b.onclick = () => {
    FAR.on = !FAR.on;
    quiet = FAR.calm;
    say();
  };
  say();
  byId('rmapb').after(b);
}

// ---------- what is round the party ----------
/** How far the ground on the screen reaches from where the camera looks, in level units.
 * @param {number} W @param {number} H */
function reach(W, H) {
  const half = (CAM3.fov * Math.PI) / 360,
    up = H > W ? Math.atan(Math.tan(half) / (W / H)) : half,
    d = camDist(),
    high = d * Math.sin(CAM3.pitch),
    north = high / Math.tan(CAM3.pitch - up) - d * Math.cos(CAM3.pitch),
    far = high / Math.sin(CAM3.pitch - up);
  return {
    north: north / T3S,
    south: camSouth(W, H) / T3S,
    side: (far * Math.cos(up) * Math.tan(up) * (W / H)) / T3S,
  };
}
function build() {
  have(D3);
  have(T3);
  const view = D3,
    { ren } = T3,
    m = R.map,
    { pieces, sites } = m.land,
    scene = view.scene,
    shapes = kinds(),
    on = { m, tint: sheetOf(m, groundOf), roads: roadsBy(m) },
    wide = WIN.cols * SIDE * T3S,
    deep = WIN.rows * SIDE * T3S;

  // The one ground picture. (Its empty beginning is let go as soon as the chip has made room.)
  const tex = new THREE.DataTexture(
    new Uint8Array(WIN.cols * WIN.rows * WIN.px * WIN.px * 4),
    WIN.cols * WIN.px,
    WIN.rows * WIN.px,
    THREE.RGBAFormat,
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  ren.initTexture(tex);
  /** @type {any} */ (tex.image).data = null;
  const cv = document.createElement('canvas');
  cv.width = cv.height = WIN.px;
  const g = ctx2d(cv),
    brush = new THREE.CanvasTexture(cv),
    spot = new THREE.Vector2(),
    ground = new THREE.Mesh(
      new THREE.PlaneGeometry(wide, deep).rotateX(-Math.PI / 2).translate(wide / 2, 0, deep / 2),
      d3Fogged(new THREE.MeshLambertMaterial({ map: tex })),
    ),
    uv = ground.geometry.attributes.uv,
    beyond = new THREE.Mesh(
      new THREE.PlaneGeometry(m.w * T3S * 2, m.h * T3S * 2),
      new THREE.MeshBasicMaterial({ color: 0x0b1613 }),
    );
  brush.flipY = false;
  // (north is up on the picture: its first row is the northern edge)
  for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
  ground.receiveShadow = true;
  ground.frustumCulled = false;
  beyond.rotation.x = -Math.PI / 2;
  beyond.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  scene.add(ground, beyond);
  view.hemi?.color.set(0x9db8ac);
  view.rim?.color.set(0x87ddc7);

  // Everything that stands: for each kind its places (and colours), which all its parts share.
  // (three.js' own list type, which the game's cut-down copy of it does not name)
  const Copies = /** @type {any} */ (
      new THREE.InstancedMesh(ground.geometry, ground.material, 1).instanceMatrix.constructor
    ),
    drawn = Object.entries(shapes).map(([k, { parts, most, shadow }]) => {
      const at = new Copies(new Float32Array(most * 16), 16),
        hue = new Copies(new Float32Array(most * 3), 3),
        list = parts.map(p => {
          const o = new THREE.InstancedMesh(p.geo, p.mat, 0);
          o.instanceMatrix = at;
          o.instanceColor = hue;
          o.frustumCulled = false; // (the lists hold only what is near the screen)
          o.castShadow = !!shadow;
          o.receiveShadow = true;
          o.visible = false;
          scene.add(o);
          return o;
        });
      return { k, most, at, hue, list };
    });

  // The pieces kept, each in the place its ground has in the picture.
  /** @typedef {{ id: number, painted: boolean, things: Record<string, number[]> | null }} Kept */
  const kept = /** @type {Kept[]} */ (
      Array.from({ length: WIN.cols * WIN.rows }, () => ({ id: -1, painted: false, things: null }))
    ),
    slot = (/** @type {number} */ pc, /** @type {number} */ pr) =>
      kept[
        (((pr % WIN.rows) + WIN.rows) % WIN.rows) * WIN.cols +
          (((pc % WIN.cols) + WIN.cols) % WIN.cols)
      ],
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    [pos, size] = [new THREE.Vector3(), new THREE.Vector3()],
    col = new THREE.Color(),
    stats = { painted: 0, stood: 0, late: 0, worst: 0 };
  const paint = (/** @type {number} */ pc, /** @type {number} */ pr) => {
    paintPiece(g, on, pc, pr);
    spot.set(
      (((pc % WIN.cols) + WIN.cols) % WIN.cols) * WIN.px,
      (((pr % WIN.rows) + WIN.rows) % WIN.rows) * WIN.px,
    );
    ren.copyTextureToTexture(brush, tex, null, spot);
    slot(pc, pr).painted = true;
    stats.painted++;
  };
  // What stands on a piece, as numbers ready for the chip: 16 for the place, 3 for the colour.
  const stand = (/** @type {number} */ pc, /** @type {number} */ pr) => {
    /** @type {Record<string, number[]>} */
    const out = {},
      inside = pc >= 0 && pr >= 0 && pc < pieces.cols && pr < pieces.rows,
      list = inside ? landPiece(m, pc, pr) : [];
    // The town's wall along the southern edge, open at the gate.
    if (inside && pr === Math.floor((m.h - 1) / SIDE))
      for (let x = Math.ceil((pc * SIDE) / 40) * 40 + 20; x < (pc + 1) * SIDE + 20; x += 40)
        if (Math.abs(x - m.w / 2) > 60) list.push({ k: 'city', x, y: m.h + 14, a: Math.PI, s: 1 });
    for (const p of list) {
      const c = Math.min(m.cols - 1, Math.floor(p.x / DCELL)),
        r = Math.min(m.rows - 1, Math.floor(p.y / DCELL)),
        shade = 0.86 + (((p.x * 7 + p.y * 3) % 10) / 10) * 0.28,
        [a, b, d] = stretch(p.k, p.s);
      m4.compose(pos.set(p.x * T3S, 0, p.y * T3S), q.setFromAxisAngle(up, p.a), size.set(a, b, d));
      col.set(HUE[m.land.country[r * m.cols + c]][p.k === 'tree' ? 0 : 1]).multiplyScalar(shade);
      (out[p.k] ||= []).push(...m4.elements, col.r, col.g, col.b);
    }
    slot(pc, pr).things = out;
    stats.stood++;
  };

  let shown = '',
    open = -1;
  const range = (/** @type {number} */ a, /** @type {number} */ b) => {
    const out = [];
    for (let i = Math.floor(a / SIDE); i <= Math.floor(b / SIDE); i++) out.push(i);
    return out;
  };
  /** Each picture: what is coming up is made ready, and what is near the screen is drawn.
   * @param {Vec3} look @param {number} W @param {number} H */
  const step = (look, W, H) => {
    drawBack();
    const t0 = performance.now(),
      x = look.x / T3S,
      y = look.z / T3S,
      see = reach(W, H),
      // The pieces kept lie evenly round what is seen.
      c0 = Math.round(x / SIDE - WIN.cols / 2),
      r0 = Math.round((y + (see.south - see.north) / 2) / SIDE - WIN.rows / 2);
    let fresh = false;
    // On the screen first; if the party outran the work, all of it at once.
    // (things taller than a champion lean into view from just south of it)
    const cs = range(x - see.side - 50, x + see.side + 50),
      rs = range(y - see.north - 40, y + see.south + 70);
    const claim = (/** @type {number} */ pc, /** @type {number} */ pr) => {
      const k = slot(pc, pr),
        id = (pr + 50) * 1000 + pc + 50;
      if (k.id !== id) Object.assign(k, { id, painted: false, things: null });
      return k;
    };
    for (const pr of rs)
      for (const pc of cs) {
        const k = claim(pc, pr);
        if (k.painted && k.things) continue;
        if (shown) stats.late++;
        if (!k.painted) paint(pc, pr);
        if (!k.things) stand(pc, pr);
        fresh = true;
      }
    // Then the nearest piece that is not ready: its ground now, what stands on it next time.
    if (!fresh) {
      let best = /** @type {number[] | null} */ (null),
        least = Infinity;
      for (let pr = r0; pr < r0 + WIN.rows; pr++)
        for (let pc = c0; pc < c0 + WIN.cols; pc++) {
          const k = claim(pc, pr);
          if (k.painted && k.things) continue;
          const d = Math.hypot((pc + 0.5) * SIDE - x, (pr + 0.5) * SIDE - y);
          if (d < least) [best, least] = [[pc, pr], d];
        }
      if (best) (slot(best[0], best[1]).painted ? stand : paint)(best[0], best[1]);
    }
    ground.position.set(c0 * SIDE * T3S, 0, r0 * SIDE * T3S);
    tex.offset.set(
      (((c0 % WIN.cols) + WIN.cols) % WIN.cols) / WIN.cols,
      (((r0 % WIN.rows) + WIN.rows) % WIN.rows) / WIN.rows,
    );
    // The lists of what is near the screen, put together only when that changes.
    const caches = m.chests.filter(
        (/** @type {any} */ c) =>
          !c.open && Math.abs(c.x - x) < see.side + 60 && Math.abs(c.y - y) < 400,
      ),
      now = [cs[0], cs.length, rs[0], rs.length, caches.length].join();
    if (fresh || now !== shown || open !== caches.length) {
      shown = now;
      open = caches.length;
      for (const o of drawn) {
        let n = 0;
        const add = (/** @type {number[]} */ list) => {
          for (let i = 0; i < list.length && n < o.most; i += 19, n++) {
            for (let j = 0; j < 16; j++) o.at.array[n * 16 + j] = list[i + j];
            for (let j = 0; j < 3; j++) o.hue.array[n * 3 + j] = list[i + 16 + j];
          }
        };
        for (const pr of rs) for (const pc of cs) add(slot(pc, pr).things?.[o.k] || []);
        if (o.k === 'cache' || o.k === 'glow')
          for (const c of caches) {
            m4.makeTranslation(
              c.x * T3S,
              o.k === 'glow' ? 0.75 : 0,
              c.y * T3S + (o.k === 'glow' ? -0.1 : 0),
            );
            add([...m4.elements, 1, 1, 1]);
          }
        o.list.forEach(mesh => {
          mesh.count = n;
          mesh.visible = n > 0;
        });
        if (!n) continue;
        for (const [a, each] of /** @type {[import('three').BufferAttribute, number][]} */ ([
          [o.at, 16],
          [o.hue, 3],
        ])) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, n * each);
          a.needsUpdate = true;
        }
      }
    }
    stats.worst = Math.max(stats.worst, performance.now() - t0);
  };

  // ---------- the fog ----------
  // Only the squares round the party, in a picture that goes round and round like the ground's.
  const fog = (/** @type {boolean | undefined} */ force) => {
    const F = R.fog,
      f = view.fog,
      L = R.lead || R.units[0];
    if (!force && f.at === F.t) return;
    f.at = F.t;
    const un = Math.round(f.unseen * 255),
      c0 = Math.floor(L.x / DCELL) - FOG / 2,
      r0 = Math.floor(L.y / DCELL) - FOG / 2;
    for (let r = r0; r < r0 + FOG; r++)
      for (let c = c0; c < c0 + FOG; c++) {
        // (what lies past the edge is as clear as the edge itself)
        const i =
            Math.max(0, Math.min(F.rows - 1, r)) * F.cols + Math.max(0, Math.min(F.cols - 1, c)),
          at = ((r & (FOG - 1)) * FOG + (c & (FOG - 1))) * 4;
        f.data[at] = F.seen[i] ? 255 : un;
        f.data[at + 1] = F.vis[i] ? 255 : 0;
        f.data[at + 3] = 255;
      }
    f.tex.needsUpdate = true;
  };

  // ---------- the far places ----------
  // The camera looks down so steeply that nothing further than six steps north is ever on the
  // screen, however tall. So the places to be known from far off are told of by an arrow: the
  // nearest not yet found.
  /** @param {CanvasRenderingContext2D} g2 @param {number} W @param {number} H */
  const marks = (g2, W, H) => {
    const L = R.lead || R.units[0];
    sites
      .filter((/** @type {any} */ s) => s.far && !delveSeen(s))
      .map((/** @type {any} */ s) => ({ s, d: rdist(s, L) }))
      .sort((/** @type {any} */ a, /** @type {any} */ b) => a.d - b.d)
      .slice(0, 1)
      .forEach((/** @type {any} */ { s, d }) => {
        const a = Math.atan2(s.y - L.y, s.x - L.x),
          // (clear of the stick, the buttons, the portraits and the words at the top)
          px = W / 2 + Math.cos(a) * W * 0.22,
          py = H * 0.43 + Math.sin(a) * H * 0.17;
        g2.save();
        g2.globalAlpha = 0.9;
        g2.translate(px, py);
        g2.font = '600 12px Nunito, system-ui, sans-serif';
        g2.textAlign = 'center';
        g2.lineWidth = 3;
        g2.strokeStyle = 'rgba(8,8,10,.8)';
        g2.fillStyle = '#ffe9a8';
        const words = `${s.name} · ${Math.round(d / 85)} s`;
        g2.strokeText(words, 0, 20);
        g2.fillText(words, 0, 20);
        g2.rotate(a);
        g2.beginPath();
        g2.moveTo(11, 0);
        g2.lineTo(-6, -7);
        g2.lineTo(-2, 0);
        g2.lineTo(-6, 7);
        g2.closePath();
        g2.stroke();
        g2.fill();
        g2.restore();
      });
  };
  // (InstancedMesh keeps its lists until told; js/town3d.js frees the shapes and pictures)
  const free = () => {
    drawn.forEach(o => o.list.forEach(mesh => mesh.dispose()));
    brush.dispose();
    CAM3.back = 1; // (every other view keeps the game's own)
  };
  view.land = { step, fog, marks, free, stats };
  // Most of the land's monsters sleep or hide, unknown to js/delve3dfig.js, which has one of each kind
  // ready before the first picture. So one of each kind of these stands by here, never shown.
  const kindOf = (/** @type {any} */ g) => [g.family, g.k, !!g.boss].join(),
    known = new Set(R.gobs.map(kindOf));
  for (const g of [...m.land.asleep.values(), ...m.land.hidden.values()].flat()) {
    if (known.has(kindOf(g))) continue;
    known.add(kindOf(g));
    d3MakeFig(g, true).g.visible = false;
  }
}

// ---------- the map ----------
// The whole land on the map's sheet (js/minimap.js), cut to what the party has seen. Of what has
// been seen, only the squares near the party can have changed since the last time.
const INK = (/** @type {number} */ k, /** @type {number} */ c) =>
  k === K.wood
    ? '#8f8f5e'
    : k === K.rock
      ? '#a39a88'
      : k === K.ruin || k === K.stone || k === K.stake
        ? '#5a4a35'
        : k === K.paved
          ? '#b8a37c'
          : ['#cbbb91', '#bdb688', '#c9bfa4', '#bfa98a'][c];
/** @param {any} m */
function charter(m) {
  const land = sheetOf(m, INK),
    seen = document.createElement('canvas');
  seen.width = m.cols;
  seen.height = m.rows;
  const g = ctx2d(seen);
  let first = true;
  const at = { ox: 0, oy: 0, sc: 1 };
  /** @param {CanvasRenderingContext2D} s @param {number} ox @param {number} oy @param {number} sc */
  const chart = (s, ox, oy, sc) => {
    Object.assign(at, { ox, oy, sc });
    const F = R.fog,
      L = R.lead || R.units[0],
      near = first ? 1e9 : 16,
      c0 = Math.max(0, Math.floor(L.x / DCELL) - near),
      r0 = Math.max(0, Math.floor(L.y / DCELL) - near),
      w = Math.min(m.cols, Math.floor(L.x / DCELL) + near) - c0,
      h = Math.min(m.rows, Math.floor(L.y / DCELL) + near) - r0,
      img = g.createImageData(w, h);
    first = false;
    for (let r = 0; r < h; r++)
      for (let c = 0; c < w; c++)
        img.data[(r * w + c) * 4 + 3] = F.seen[(r0 + r) * m.cols + c0 + c] ? 255 : 0;
    g.putImageData(img, c0, r0);
    s.imageSmoothingEnabled = true;
    s.drawImage(land, ox, oy, m.w * sc, m.h * sc);
    s.lineCap = s.lineJoin = 'round';
    s.strokeStyle = '#efe4c3';
    for (const p of m.land.paths) {
      s.lineWidth = Math.max(1, (p.main ? 46 : 26) * sc);
      s.beginPath();
      p.pts.forEach((/** @type {Spot} */ q) => s.lineTo(ox + q.x * sc, oy + q.y * sc));
      s.stroke();
    }
    s.globalCompositeOperation = 'destination-in';
    s.drawImage(seen, ox, oy, m.w * sc, m.h * sc);
    s.globalCompositeOperation = 'source-over';
  };
  // (after a pause off the screen the party may have gone further than the squares looked at)
  return { chart, at, again: () => (first = true) };
}

/** Opens the trial: ?land=big in the address, and &seed=2 for another land. */
export function openBigLand(seed = 1) {
  LAND3D.build = build;
  const r = startBigLand(seed),
    map = charter(r.map);
  r.map.land.chart = map.chart;
  byId('rmapb').addEventListener('click', map.again, true);
  FAR.on = /[?&]far=1\b/.test(location.search);
  farButton();
  // A tap on the map (not a drag) sends the party there, along the way js/biglandway.js finds.
  const cv = byId('rmcv');
  let from = /** @type {Spot | null} */ (null);
  cv.addEventListener('pointerdown', e => (from = { x: e.offsetX, y: e.offsetY }));
  cv.addEventListener('pointerup', e => {
    if (!from || R !== r || Math.hypot(e.offsetX - from.x, e.offsetY - from.y) > 8) return;
    delveTap((e.offsetX - map.at.ox) / map.at.sc, (e.offsetY - map.at.oy) / map.at.sc);
  });
  return r;
}
