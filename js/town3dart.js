// Unpacking the 3D art for every view: the kit, the figures and their moves from js/assets3d.js,
// and champions' own models from assets/packs/ (js/town3d.js asks for it as the renderer is made).
import { allC, have } from './core.js';
import { rigOf, t3RigClips } from './town3drig.js';
import { SQV } from './square3d.js';
import { takeFile } from './square3dbuild.js';
import { PACKS } from './packs.js';
import { squeeze } from './squeeze3d.js';
import { T3 } from './town3d.js';

// Where each model in js/packs.js is downloaded from: the installable app lists its copies
// (window.SKYHOLD_PACKS, written by scripts/build.js); the game run from source (npm start)
// reads them from assets/packs/; the single-file build has none (it opens from disk, with
// nothing beside it).
export const PACK_WAIT = 20000;
export function packUrls() {
  const w = /** @type {{ SKYHOLD_PACKS?: Record<string, string> }} */ (
    /** @type {unknown} */ (window)
  );
  if (w.SKYHOLD_PACKS) return w.SKYHOLD_PACKS;
  if (typeof __BUILD__ !== 'undefined') return {};
  return Object.fromEntries(Object.keys(PACKS).map(n => [n, 'assets/packs/' + n + '.glb']));
}
// Decodes the packed models (js/assets3d.js) and keeps each kit piece as a list of
// geometry + material pairs, lit (the kit ships unlit materials) and with crisp texels.
export function t3LoadAll() {
  have(T3);
  const view = T3; // the callbacks below run later, when the art has loaded
  const man = new THREE.LoadingManager();
  man.setURLModifier(u => A3D.tex['Textures/' + u.split('/').pop()] || u);
  const loader = new THREE.GLTFLoader(man);
  // The packed models' geometry is compressed (scripts/pack3d.mjs); this unpacks it.
  loader.setMeshoptDecoder(THREE.MeshoptDecoder);
  // Read the models' textures through image elements: the loader's usual way, fetch(), is
  // refused for embedded data inside claude.ai's artifact viewer, which left the 3D art without
  // its textures or failing to load at all.
  loader.register(p => {
    p.textureLoader = new THREE.TextureLoader(p.options.manager);
    return { name: 'skyhold_image_textures' };
  });
  const buf = s => {
      const b = atob(s),
        u = new Uint8Array(b.length);
      for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
      return u.buffer;
    },
    parse = s => new Promise((ok, no) => loader.parse(buf(s), '', ok, no)),
    mats = /** @type {Record<string, import('three').MeshLambertMaterial>} */ ({}),
    // One shared, lit material per texture name (the kit ships unlit ones, each with its own
    // copy of the texture); each piece's texture offset and scale is baked into its UVs.
    lit = m => {
      if (mats[m.name]) return mats[m.name];
      // The village pieces (Quaternius, materials named MI_...) have painted textures drawn
      // smooth; the Kenney kit's tiny palette textures stay crisp.
      const village = m.name.startsWith('MI_'),
        glass = m.name === 'MI_WindowGlass',
        leaf = m.name === 'tree' || m.name === 'MI_Vine',
        map = m.map && m.map.clone();
      if (map) {
        map.offset.set(0, 0);
        map.repeat.set(1, 1);
        map.rotation = 0;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.magFilter = village ? THREE.LinearFilter : THREE.NearestFilter;
        map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;
      }
      return (mats[m.name] = new THREE.MeshLambertMaterial({
        name: m.name,
        map,
        color: glass ? 0x6f8a96 : m.color,
        transparent: glass,
        opacity: glass ? 0.55 : 1,
        alphaTest: leaf ? 0.5 : 0,
        emissive: m.name === 'tree' ? 0x2e4220 : 0x000000,
        side: leaf || m.name === 'fence' || village ? THREE.DoubleSide : THREE.FrontSide,
      }));
    },
    // The packed models store positions and normals as small integers (quantized, to keep the
    // download small); kit pieces are moved and merged, so they go back to plain floats here.
    float = geo => {
      for (const k in geo.attributes) {
        const a = geo.attributes[k];
        if (a.array instanceof Float32Array) continue;
        const f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++)
          for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
        geo.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
      }
      return geo;
    },
    bake = (geo, m) => {
      const uv = geo.attributes.uv;
      if (!uv || !m.map) return geo;
      m.map.updateMatrix();
      const v = new THREE.Vector2();
      for (let i = 0; i < uv.count; i++) {
        v.set(uv.getX(i), uv.getY(i)).applyMatrix3(m.map.matrix);
        uv.setXY(i, v.x, v.y);
      }
      return geo;
    };
  const kit = Object.entries(A3D.kit).map(([n, s]) =>
      parse(s).then(g => {
        g.scene.updateMatrixWorld(true);
        const parts = [];
        g.scene.traverse(o => {
          if (!o.isMesh) return;
          (Array.isArray(o.material) ? o.material : [o.material]).forEach((m, i) => {
            let geo = o.geometry;
            if (Array.isArray(o.material)) {
              const gr = geo.groups[i];
              geo = geo.index
                ? t3Sub(geo, gr.start, gr.count)
                : geo.clone().setDrawRange(gr.start, gr.count);
            }
            parts.push({
              geo: bake(float(geo.clone()), m).applyMatrix4(o.matrixWorld),
              mat: lit(m),
            });
          });
        });
        view.kit[n] = parts;
      }),
    ),
    chars = Object.entries(A3D.chars).map(([n, s]) =>
      parse(s).then(g => {
        view.chars = view.chars || {};
        view.chars[n] = g.scene;
      }),
    );
  // Champions' own rigged models: measured once, standing, so each can be sized to the rest.
  // A model that cannot be set up is skipped (its champion keeps the usual body); it never
  // stops the rest of the 3D view.
  const rig = n => g => {
      try {
        g.scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(g.scene),
          h = box.max.y - box.min.y || 1;
        g.scene.traverse(o => {
          if (o.isMesh) squeeze(o.material.map);
        });
        view.rigs = view.rigs || {};
        view.rigs[n] = {
          scene: g.scene,
          clips: t3RigClips(g.animations || [], n),
          s: 1.15 / h,
          y0: box.min.y,
          cx: (box.min.x + box.max.x) / 2,
          cz: (box.min.z + box.max.z) / 2,
        };
      } catch (e) {
        console.warn('Custom model ' + n + ' could not be used:', e);
      }
    },
    failed = n => e => console.warn('Custom model ' + n + ' failed to load:', e),
    rigs = Object.entries((typeof A3D !== 'undefined' && A3D.custom) || {})
      .filter(([, v]) => v.glb)
      .map(([n, v]) => parse(v.glb).then(rig(n), failed(n))),
    // Models kept as separate files (js/packs.js): downloaded, and given up on after
    // PACK_WAIT ms so a slow connection never holds the view back (the champion keeps the usual
    // body until it arrives). The view waits only for those one of your champions has; the others
    // come once what stands around your champion in town is here.
    // (The app's list also holds the town's models, town-*, which js/square3dbuild.js loads itself.)
    packs = Object.entries(packUrls())
      .filter(([n]) => !n.startsWith('town-'))
      .map(([n, url]) => {
        const has = !PACKS[n] || allC().some(c => rigOf(c) === n),
          come = takeFile(n, url, () => (has ? -1 : SQV.near))
            .then(file => loader.parseAsync(file, ''))
            .then(rig(n), failed(n));
        return has && Promise.race([come, new Promise(ok => setTimeout(ok, PACK_WAIT))]);
      });
  view.mats = mats;
  // Clips are packed as 16-bit integers in base64 (scripts/pack3d.mjs): times in milliseconds,
  // rotations × 32767, positions in millimetres.
  const i16 = (s, k) => {
    const b = buf(s),
      q = new Int16Array(b),
      f = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) f[i] = q[i] / k;
    return f;
  };
  view.clips = {};
  for (const k in A3D.clips) {
    const c = A3D.clips[k];
    view.clips[k] = new THREE.AnimationClip(
      k,
      c.d,
      c.t.map(([n, t, v]) =>
        /quaternion$/.test(n)
          ? new THREE.QuaternionKeyframeTrack(n, i16(t, 1000), i16(v, 32767))
          : new THREE.VectorKeyframeTrack(n, i16(t, 1000), i16(v, 1000)),
      ),
    );
  }
  return Promise.all([...kit, ...chars, ...rigs, ...packs]);
}
// One group of an indexed geometry as a geometry of its own.
function t3Sub(geo, start, count) {
  const g = geo.clone();
  g.setIndex(Array.from(geo.index.array.slice(start, start + count)));
  g.clearGroups();
  return g;
}
