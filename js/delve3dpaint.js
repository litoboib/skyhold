// Dungeons in 3D, what is drawn together. How many separate things the graphics chip is asked to
// draw is the main cost of a battle on a phone, so the small coloured pieces of a figure are
// joined into one: what a champion wears, a beast (js/beast3d.js), and the rings, bands and stones
// of the party.
import { have } from './core.js';
import { lookIndex } from './atelier.js';
import { FALL } from './fx.js';
import { SET } from './settings.js';
import { T3 } from './town3d.js';
import { gfxAuto } from './town3dgfx.js';
import { tfxOn } from './townfx.js';

// ---------- paint ----------
// Pieces of many colours can only be drawn as one if they share a material, so each takes its
// colour from one small picture, a palette: a dot for every colour used so far. (The figures'
// skins are pictures too, so this needs no shader of its own.)
const DOTS = 32; // across and down
/** @type {Map<number, number>} */
const dots = new Map();
let dabs = new Uint8Array(0),
  used = 0;
/** The palette. */
export function d3Paint() {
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
  used = 0;
  return (T3.dtex.paint = tex);
}
/** Paints the next free dot. @param {import('three').Color} col */
function dab(col) {
  const i = used++ % (DOTS * DOTS),
    hex = col.getHex();
  dabs.set([hex >> 16, (hex >> 8) & 255, hex & 255], i * 4);
  return i;
}
/** Where a colour is on the palette. @param {import('three').Color} col @returns {[number, number]} */
export function d3Dot(col) {
  const tex = d3Paint(),
    hex = col.getHex();
  let i = dots.get(hex);
  if (i === undefined) {
    dots.set(hex, (i = dab(col)));
    tex.needsUpdate = true;
  }
  return [((i % DOTS) + 0.5) / DOTS, (Math.floor(i / DOTS) + 0.5) / DOTS];
}
/**
 * Colours that run into each other: a row of n dots from the first to the last of them. Gives where
 * on the palette a shade is, from 0 to 1; between the corners of a triangle, so do the shades.
 * @param {import('three').Color[]} cols
 * @returns {(shade: number) => [number, number]}
 */
export function d3Shades(cols, n = DOTS) {
  const tex = d3Paint();
  // (side by side: on to the next line if this one has no room for all)
  if ((used % DOTS) + n > DOTS) used += DOTS - (used % DOTS);
  const from = used % (DOTS * DOTS);
  for (let i = 0; i < n; i++) {
    const at = (i / (n - 1)) * (cols.length - 1),
      k = Math.min(cols.length - 2, Math.floor(at));
    dab(new THREE.Color().lerpColors(cols[k], cols[k + 1], at - k));
  }
  tex.needsUpdate = true;
  return shade => [
    ((from % DOTS) + 0.5 + Math.max(0, Math.min(1, shade)) * (n - 1)) / DOTS,
    (Math.floor(from / DOTS) + 0.5) / DOTS,
  ];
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
 * down to sleep. (all: joined as well, for the people in the street, who never put it down.)
 * @param {import('three').Object3D} o @param {Champion} c
 */
export function d3Suit(o, c, all = false) {
  if (all) hold(o);
  // (a changed build stretches the bones, and joined pieces would be shaded a little differently)
  if (lookIndex(c, 'build')) return;
  /** @type {import('three').SkinnedMesh | null} */
  let body = null;
  /** @type {import('three').Mesh<import('three').BufferGeometry, any>[]} */
  const worn = [];
  o.traverse(x => {
    const m = /** @type {any} */ (x);
    if (m.isSkinnedMesh) body ||= m;
    else if (
      m.isMesh &&
      (m.userData.held === false || (all && m.userData.held)) &&
      m.parent.isBone &&
      m.material.vertexColors
    )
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
        const [u, v] = d3Dot(rgb.setRGB(col.getX(k), col.getY(k), col.getZ(k)));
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
  const suit = new THREE.SkinnedMesh(geo, new THREE.MeshLambertMaterial({ map: d3Paint() }));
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
/** Joins what they hold from the kit, which shares one picture (heldAsOne in js/town3dart.js). */
function hold(/** @type {import('three').Object3D} */ o) {
  /** @type {import('three').SkinnedMesh | null} */
  let body = null;
  /** @type {import('three').Mesh<import('three').BufferGeometry, any>[]} */
  const on = [];
  o.traverse(x => {
    const m = /** @type {any} */ (x);
    if (m.isSkinnedMesh) body ||= m;
    else if (m.isMesh && m.userData.sharedKit) on.push(m);
  });
  const skin = /** @type {import('three').SkinnedMesh | null} */ (body);
  if (!skin || !skin.parent || on.length < 2) return;
  const bones = skin.skeleton.bones,
    at = on.map(m => bones.indexOf(/** @type {any} */ (m.parent?.parent)));
  if (at.includes(-1) || on.some(m => m.material !== on[0].material)) return;
  const geos = on.map((m, i) => {
      const g = m.geometry.clone(),
        grip = /** @type {import('three').Object3D} */ (m.parent);
      grip.updateMatrix();
      g.applyMatrix4(skin.skeleton.boneInverses[at[i]].clone().invert().multiply(grip.matrix));
      return pin(g, at[i]);
    }),
    geo = THREE.mergeGeometries(geos);
  geos.forEach(g => g.dispose());
  if (!geo) return;
  const both = new THREE.SkinnedMesh(geo, on[0].material);
  both.castShadow = true;
  both.frustumCulled = false;
  skin.parent.add(both);
  both.bind(skin.skeleton, new THREE.Matrix4());
  on.forEach(m => m.parent?.removeFromParent());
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
        spot = col && d3Dot(col);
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
        map: d3Paint(),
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
      new THREE.MeshBasicMaterial({ map: d3Paint(), transparent: true }),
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
