// Dungeons in 3D, what is drawn together. How many separate things the graphics chip is asked to
// draw is the main cost of a battle on a phone, so the small coloured pieces of a figure are
// joined into one: what a champion wears, a wolf, and the rings, bands and stones of the party.
import { have } from './core.js';
import { lookIndex } from './atelier.js';
import { FALL } from './fx.js';
import { SET } from './settings.js';
import { T3, gfxAuto, t3Merge } from './town3d.js';
import { tfxOn } from './townfx.js';

// ---------- paint ----------
// Pieces of many colours can only be drawn as one if they share a material, so each takes its
// colour from one small picture, a palette: a dot for every colour used so far. (The figures'
// skins are pictures too, so this needs no shader of its own.)
const DOTS = 32; // across and down
/** @type {Map<number, number>} */
const dots = new Map();
let dabs = new Uint8Array(0);
/** The palette. */
function paint() {
  have(T3);
  T3.dtex = T3.dtex || {};
  if (T3.dtex.paint) return /** @type {import('three').DataTexture} */ (T3.dtex.paint);
  const tex = new THREE.DataTexture(
    (dabs = new Uint8Array(DOTS * DOTS * 4).fill(255)),
    DOTS,
    DOTS,
    THREE.RGBAFormat,
  );
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  dots.clear();
  return (T3.dtex.paint = tex);
}
/** Where a colour is on the palette. @param {import('three').Color} col @returns {[number, number]} */
function dot(col) {
  const tex = paint(),
    hex = col.getHex();
  let i = dots.get(hex);
  if (i === undefined) {
    i = dots.size % (DOTS * DOTS);
    dots.set(hex, i);
    dabs.set([hex >> 16, (hex >> 8) & 255, hex & 255], i * 4);
    tex.needsUpdate = true;
  }
  return [((i % DOTS) + 0.5) / DOTS, (Math.floor(i / DOTS) + 0.5) / DOTS];
}
/** Colours a whole shape. @param {import('three').BufferGeometry} geo @param {any} col */
function dip(geo, col) {
  const uv = geo.attributes.uv,
    [u, v] = dot(new THREE.Color(col));
  for (let i = 0; i < uv.count; i++) uv.setXY(i, u, v);
  return geo;
}
/** Fixes a whole shape to one bone of a skeleton. @param {import('three').BufferGeometry} geo */
function pin(geo, /** @type {number} */ bone) {
  const n = geo.attributes.position.count,
    at = new Uint16Array(n * 4),
    how = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) ((at[i * 4] = bone), (how[i * 4] = 1));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(at, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(how, 4));
  return geo;
}

// ---------- what a champion wears ----------
/**
 * Joins the fittings a champion wears (js/regalia.js: mantle, boots, gloves, helmet...), each on a
 * bone of its own, into one that follows the same bones. What they hold stays apart: it is put
 * down to sleep.
 * @param {import('three').Object3D} o @param {Champion} c
 */
export function d3Suit(o, c) {
  // (a changed build stretches the bones, and joined pieces would be shaded a little differently)
  if (lookIndex(c, 'build')) return;
  /** @type {import('three').SkinnedMesh | null} */
  let body = null;
  /** @type {import('three').Mesh<import('three').BufferGeometry, any>[]} */
  const worn = [];
  o.traverse(x => {
    const m = /** @type {any} */ (x);
    if (m.isSkinnedMesh) body ||= m;
    else if (m.isMesh && m.userData.held === false && m.parent.isBone && m.material.vertexColors)
      worn.push(m);
  });
  const skin = /** @type {import('three').SkinnedMesh | null} */ (body),
    bones = skin ? skin.skeleton.bones : [],
    on = worn.filter(m => bones.includes(/** @type {any} */ (m.parent)));
  if (!skin || !skin.parent || on.length < 2) return;
  const rgb = new THREE.Color(),
    geos = on.map(m => {
      const g = m.geometry.clone(),
        i = bones.indexOf(/** @type {any} */ (m.parent)),
        col = g.attributes.color,
        uv = g.attributes.uv;
      for (let k = 0; k < col.count; k++) {
        const [u, v] = dot(rgb.setRGB(col.getX(k), col.getY(k), col.getZ(k)));
        uv.setXY(k, u, v);
      }
      g.deleteAttribute('color');
      m.updateMatrix();
      // From its place on the bone to where that is while the figure stands as it was made.
      g.applyMatrix4(skin.skeleton.boneInverses[i].clone().invert().multiply(m.matrix));
      return pin(g, i);
    }),
    geo = THREE.mergeGeometries(geos);
  geos.forEach(g => g.dispose());
  if (!geo) return;
  const suit = new THREE.SkinnedMesh(geo, new THREE.MeshLambertMaterial({ map: paint() }));
  suit.castShadow = true;
  suit.frustumCulled = false;
  skin.parent.add(suit);
  suit.bind(skin.skeleton, new THREE.Matrix4());
  for (const m of on) {
    m.removeFromParent();
    m.geometry.dispose();
    m.material.dispose();
  }
}

// ---------- wolves ----------
const LEGS = [
    [-0.1, 0.25],
    [0.1, 0.25],
    [-0.1, -0.25],
    [0.1, -0.25],
  ],
  HIP = 0.38;
/** A wolf's shape in a coat of this colour. @param {import('three').Color} coat */
function wolfGeo(coat) {
  have(T3);
  T3.cgeo = T3.cgeo || {};
  const key = 'wolf' + coat.getHexString();
  if (T3.cgeo[key]) return T3.cgeo[key];
  const box = (w, h, d, x, y, z, col = /** @type {any} */ (coat), tilt = 0, bone = 0) =>
      pin(dip(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(x, y, z), col), bone),
    ear = x => pin(dip(new THREE.ConeGeometry(0.05, 0.12, 4).translate(x, 0.72, 0.38), coat), 0),
    parts = [
      box(0.3, 0.28, 0.7, 0, 0.42, 0),
      box(0.26, 0.24, 0.28, 0, 0.56, 0.42),
      box(0.14, 0.12, 0.2, 0, 0.5, 0.62, 0x3a3a40),
      box(0.07, 0.07, 0.34, 0, 0.5, -0.48, coat, -0.6),
      ...LEGS.map(([x, z], i) => box(0.08, 0.38, 0.08, x, HIP / 2, z, 0x3a3a40, 0, i + 1)),
    ],
    all = parts.reduce((n, g) => n + (g.index ? g.index.count : 0), 0),
    ears = [ear(-0.08), ear(0.08)],
    geo = THREE.mergeGeometries([...parts, ...ears]);
  parts.concat(ears).forEach(g => g.dispose());
  geo.userData.shaded = all; // (the ears, at the end, cast no shadow)
  return (T3.cgeo[key] = geo);
}
/**
 * A wolf: body, head, snout, ears, four legs and a tail, which trot when it runs.
 * A four-legged beast; c is its coat colour (its kind's col, else wolf grey).
 * @param {boolean} boss @param {string | undefined} c @param {string} kind
 */
export function d3Wolf(boss, c, kind) {
  const geo = wolfGeo(new THREE.Color(c || '#8b8d96').multiplyScalar(boss ? 0.62 : 1)),
    mat = new THREE.MeshLambertMaterial({ map: paint() }),
    g = new THREE.SkinnedMesh(geo, mat),
    root = new THREE.Bone(),
    legs = LEGS.map(([x, z]) => {
      const b = new THREE.Bone();
      b.position.set(x, HIP, z);
      return b;
    });
  g.add(root, ...legs);
  g.bind(new THREE.Skeleton([root, ...legs]));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.45, 0), 1);
  g.castShadow = true;
  g.onBeforeShadow = () => geo.setDrawRange(0, geo.userData.shaded);
  g.onAfterShadow = () => geo.setDrawRange(0, Infinity);
  if (boss && kind === 'thornhart') {
    const bone = new THREE.MeshLambertMaterial({ color: 0xffdc8b, emissive: 0x40260c }),
      antlers = new THREE.Group(),
      box = (w, h, d, x, y) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), bone);
        b.position.set(x, y, 0.38);
        b.castShadow = true;
        antlers.add(b);
        return b;
      };
    for (const side of [-1, 1]) {
      box(0.036, 0.38, 0.04, side * 0.17, 0.8).rotation.z = -side * 0.65;
      box(0.026, 0.2, 0.03, side * 0.16, 0.94);
    }
    t3Merge(antlers);
    g.add(antlers);
  }
  g.userData.legs = legs;
  g.userData.mats = [mat];
  return g;
}

// ---------- falling snow ----------
// Snow over the Frozen Reach: one mesh of soft round points, moved by the graphics chip itself, so
// a frame sends nothing but the time and where the camera looks. They fill a box round there, and
// one that leaves it comes back in on the other side.
const SNOWFALL = { n: 300, low: 140, box: [24, 5, 17] };
/** @param {import('three').Scene} scene @param {number} left where the snow starts, in 3D units */
export function d3Snow(scene, left) {
  const { n, box } = SNOWFALL,
    geo = new THREE.BufferGeometry(),
    at = new Float32Array(n * 3),
    own = new Float32Array(n * 3); // size, speed, sway
  for (let i = 0; i < n; i++) {
    at.set(
      box.map(b => Math.random() * b),
      i * 3,
    );
    own.set([0.45 + Math.random() ** 2, 0.4 + Math.random() * 0.55, Math.random() * 7], i * 3);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geo.setAttribute('aOwn', new THREE.BufferAttribute(own, 3));
  const mat = new THREE.PointsMaterial({
      color: 0xf4fbff,
      size: 0.15,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    }),
    time = { value: 0 },
    look = { value: new THREE.Vector3() };
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { uT: time, uLook: look, uLeft: { value: left } });
    sh.vertexShader =
      'attribute vec3 aOwn;\nuniform float uT;\nuniform vec3 uLook;\nuniform float uLeft;\nvarying float vShow;\n' +
      sh.vertexShader
        .replace(
          '#include <begin_vertex>',
          `vec3 box = vec3(${box.map(b => b.toFixed(1)).join(', ')});
        vec3 from = vec3(uLook.x - box.x * 0.5, 0.0, uLook.z - box.z * 0.6);
        vec3 transformed = position + uT * vec3(0.18, -aOwn.y, 0.05);
        transformed.x += sin(uT * 0.8 + aOwn.z) * 0.25;
        transformed = from + mod(transformed - from, box);
        vShow = smoothstep(uLeft, uLeft + 2.0, transformed.x)
          * smoothstep(0.0, 0.4, transformed.y) * (1.0 - smoothstep(box.y - 0.8, box.y, transformed.y));`,
        )
        .replace('gl_PointSize = size;', 'gl_PointSize = size * aOwn.x;');
    sh.fragmentShader =
      'varying float vShow;\n' +
      sh.fragmentShader.replace(
        '#include <map_particle_fragment>',
        'diffuseColor.a *= vShow * (1.0 - smoothstep(0.2, 0.5, length(gl_PointCoord - 0.5)));',
      );
  };
  mat.customProgramCacheKey = () => 'snowfall';
  const mesh = new THREE.Points(geo, mat);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    /** Every frame. @param {import('three').Vector3} to where the camera looks */
    fall(to) {
      mesh.visible = tfxOn() && to.x + box[0] / 2 > left;
      if (!mesh.visible) return;
      time.value = FALL.t;
      look.value.copy(to);
      geo.setDrawRange(0, (SET.gfx || gfxAuto()) === 'low' ? SNOWFALL.low : n);
    },
  };
}

// ---------- the party's rings, bands and stones ----------
// Every champion has a ring on the ground, and a brass band and a stone on their weapon. Those of
// the whole party are one mesh each, put in place every frame.
/**
 * One mesh of many copies of shape. put() adds a copy at a matrix this frame, in a colour of the
 * palette; done() ends the frame.
 * @param {import('three').BufferGeometry} shape @param {import('three').Material} mat
 */
function copies(shape, mat, order = 0) {
  const from = shape.attributes,
    each = from.position.count,
    index = Array.from(shape.index ? shape.index.array : Array(each).keys()),
    mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat),
    p = new THREE.Vector3(),
    turn = new THREE.Matrix3();
  let room = 0,
    n = 0;
  const grow = () => {
    // (a new shape rather than a longer one: what the graphics chip holds cannot grow)
    const old = mesh.geometry,
      g = (mesh.geometry = new THREE.BufferGeometry()),
      ix = [];
    room = Math.max(4, room * 2);
    for (const k of ['position', 'normal', 'uv']) {
      const a = new THREE.Float32BufferAttribute(room * each * from[k].itemSize, from[k].itemSize);
      if (old.attributes[k]) /** @type {Float32Array} */ (a.array).set(old.attributes[k].array);
      g.setAttribute(k, a);
    }
    for (let i = 0; i < room; i++) for (const v of index) ix.push(i * each + v);
    g.setIndex(ix);
    old.dispose();
  };
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = order;
  return {
    mesh,
    /** @param {import('three').Matrix4} at @param {import('three').Color} [col] */
    put(at, col) {
      if (n === room) grow();
      const { position, normal, uv } = mesh.geometry.attributes,
        spot = col && dot(col);
      turn.setFromMatrix4(at);
      for (let i = 0, v = n * each; i < each; i++, v++) {
        p.fromBufferAttribute(from.position, i).applyMatrix4(at);
        position.setXYZ(v, p.x, p.y, p.z);
        p.fromBufferAttribute(from.normal, i).applyMatrix3(turn);
        normal.setXYZ(v, p.x, p.y, p.z);
        if (spot) uv.setXY(v, spot[0], spot[1]);
      }
      n++;
    },
    done() {
      mesh.visible = n > 0;
      mesh.geometry.setDrawRange(0, n * index.length);
      for (const k in mesh.geometry.attributes) mesh.geometry.attributes[k].needsUpdate = n > 0;
      n = 0;
    },
  };
}
/**
 * A battle's three meshes of them. @param {import('three').Scene} scene
 */
export function d3Trinkets(scene) {
  const rings = copies(
      new THREE.RingGeometry(0.27, 0.34, 24).rotateX(-Math.PI / 2).translate(0, 0.025, 0),
      new THREE.MeshBasicMaterial({
        map: paint(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
      0.5, // (over see-through champions, under a heal's glow and the flames)
    ),
    bands = copies(
      new THREE.CylinderGeometry(0.063, 0.063, 0.11, 8).translate(0, 0.125, 0),
      new THREE.MeshLambertMaterial({ color: 0xdab770 }),
    ),
    // (as solid as the rest; see-through only in name, so that it can use the rings' shader)
    stones = copies(
      new THREE.SphereGeometry(0.049, 6, 4).translate(0, 0.125, 0.054),
      new THREE.MeshBasicMaterial({ map: paint(), transparent: true }),
      -1,
    );
  scene.add(rings.mesh, bands.mesh, stones.mesh);
  return { rings, bands, stones };
}
/**
 * Puts them where the figures are now (their places in the scene must be up to date).
 * @param {ReturnType<typeof d3Trinkets>} all @param {Iterable<any>} figs
 * @param {import('three').Camera} cam
 */
export function d3Adorn(all, figs, cam) {
  // The furthest first: where two rings cross, the nearer one lies on top. Measured at the ring's
  // middle, 0.025 up a figure that may lean: that settles it for two who stand level.
  const e = cam.matrixWorldInverse.elements,
    near = f => {
      const m = f.g.matrixWorld.elements;
      return [0, 1, 2].reduce((n, i) => n + e[2 + i * 4] * (m[12 + i] + 0.025 * m[4 + i]), 0);
    },
    party = [];
  for (const f of figs) if (f.ring && f.g.visible) party.push(f);
  party.sort((a, b) => near(a) - near(b));
  for (const f of party) {
    if (f.ring.visible) all.rings.put(f.g.matrixWorld, f.ring.color);
    if (!f.grip || !f.grip.visible) continue;
    all.bands.put(f.grip.matrixWorld);
    all.stones.put(f.grip.matrixWorld, f.stone);
  }
  all.rings.done();
  all.bands.done();
  all.stones.done();
}
