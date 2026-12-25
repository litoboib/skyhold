// Building blocks for every 3D view: kit pieces merged into few meshes, roof tiles that take a
// building's colour, and textures drawn on a canvas (js/town3d.js has the renderer they share).
import { have } from './core.js';
import { ctx2d } from './dom.js';
import { T3 } from './town3d.js';

// ---------- building blocks ----------
// A batch collects kit pieces, then merges them into one mesh per material: a whole building
// or the whole town wall is then drawn in a handful of draw calls.
export function t3Batch() {
  const by = {},
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0);
  return {
    /**
     * Piece n at block position (x, y, z), turned r quarter turns, scaled s ([x, y, z] or a number).
     * @param {string} n @param {number} x @param {number} y @param {number} z @param {number} [r]
     * @param {number | number[]} [s] @param {string} [tint]
     */
    add(n, x, y, z, r = 0, s = 1, tint) {
      const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
      m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, (r * Math.PI) / 2), sc);
      have(T3);
      (T3.kit[n] || []).forEach(p => {
        const tiles = TINTED.includes(p.mat.name),
          key = p.mat.name + (tint && tiles ? tint : '');
        (by[key] = by[key] || {
          mat: p.mat,
          tint: tiles && tint,
          geos: [],
        }).geos.push(t3Clean(p.geo).applyMatrix4(m4));
      });
    },
    // Ends the batch: a group of merged meshes (each with its own material, so it can fade).
    done(shadow = true) {
      const g = new THREE.Group();
      for (const k in by) {
        const b = by[k],
          mat = b.mat.clone();
        if (b.tint) {
          mat.map = t3GreyRoof(b.mat) || mat.map;
          mat.color = new THREE.Color(b.tint)
            .lerp(new THREE.Color(0xffffff), 0.15)
            .multiplyScalar(1.25);
        }
        const mesh = new THREE.Mesh(THREE.mergeGeometries(b.geos), mat);
        mesh.castShadow = shadow;
        mesh.receiveShadow = true;
        g.add(mesh);
        b.geos.forEach(x => x.dispose());
      }
      return g;
    },
  };
}
// Roof tiles (the Kenney kit's and the village's) in grey, so each building's roof can take its
// own colour.
const TINTED = ['roof', 'MI_RoundTiles'];
/** @param {import('three').MeshLambertMaterial} m */
function t3GreyRoof(m) {
  have(T3);
  const greys = (T3.greyRoofs = T3.greyRoofs || {});
  if (greys[m.name] !== undefined) return greys[m.name];
  const src = m.map;
  if (!src || !src.image) return (greys[m.name] = null);
  const img = /** @type {HTMLImageElement} */ (src.image),
    c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const g = ctx2d(c);
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height),
    a = d.data;
  let sum = 0;
  for (let i = 0; i < a.length; i += 4) sum += (a[i] + a[i + 1] + a[i + 2]) / 3;
  const k = 200 / (sum / (a.length / 4));
  for (let i = 0; i < a.length; i += 4) {
    const l = Math.min(255, ((a[i] + a[i + 1] + a[i + 2]) / 3) * k);
    a[i] = a[i + 1] = a[i + 2] = l;
  }
  g.putImageData(d, 0, 0);
  const t = src.clone();
  t.image = c;
  t.needsUpdate = true;
  return (greys[m.name] = t);
}
// A piece's geometry with only what merging needs: positions, normals and texture coordinates.
function t3Clean(geo) {
  let g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const a in g.attributes) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
  if (!g.attributes.uv)
    g.setAttribute(
      'uv',
      new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2),
    );
  if (!g.attributes.normal) g.computeVertexNormals();
  g.clearGroups();
  return g;
}

// Merges the still meshes inside a group that share a material into one mesh each, so the
// graphics chip draws the group in fewer calls (a chair of six boxes in one wood material is one
// call instead of six). The group stays where it is, so taps still find it. Only for things that
// never move inside the group; sprites, lights and anything else are left as they are.
export function t3Merge(g) {
  g.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(),
    by = new Map();
  g.traverse(x => {
    const m = /** @type {import('three').Mesh} */ (x);
    if (!(m instanceof THREE.Mesh) || Array.isArray(m.material) || m.userData.keep) return;
    if (!by.has(m.material)) by.set(m.material, []);
    by.get(m.material).push(m);
  });
  for (const [mat, list] of by) {
    if (list.length < 2) continue;
    const geos = list.map(m =>
        m.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)),
      ),
      geo = THREE.mergeGeometries(geos);
    geos.forEach(x => x.dispose());
    if (!geo) continue; // shapes that cannot be joined stay apart
    const one = new THREE.Mesh(geo, mat);
    one.castShadow = list.some(m => m.castShadow);
    one.receiveShadow = list.some(m => m.receiveShadow);
    list.forEach(m => {
      m.parent.remove(m);
      m.geometry.dispose();
    });
    g.add(one);
  }
}

// A texture drawn by draw(g) on a w x h canvas, in true colours. Options: nearest keeps hard
// pixel edges; sharp keeps it clear when seen at a slant (for the ground).
/**
 * @param {number} w @param {number} h @param {(g: CanvasRenderingContext2D) => void} draw
 * @param {{ nearest?: boolean, sharp?: boolean }} [o]
 */
export function t3DrawnTex(w, h, draw, o = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(ctx2d(c));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (o.nearest) tex.magFilter = THREE.NearestFilter;
  if (o.sharp) {
    have(T3);
    tex.anisotropy = Math.min(8, T3.ren.capabilities.getMaxAnisotropy());
  }
  return tex;
}
