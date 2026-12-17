// @ts-nocheck: the 3D views build their state objects step by step, which the type check (npm run types) cannot follow.
// The town in 3D, in the style of an action RPG: a high, tilted camera follows your champion
// through a lit town built from Kenney's Retro Fantasy Kit, with animated champions (Kenney's
// Animated Characters Retro, art/). Movement, paths, taps and panels stay in townwalk.js: this
// file only draws the town (world x, y become 3D x, z at 1/40 scale) and turns taps on the
// screen back into town positions. Names, speech, the tap marker and rain are drawn on the 2D
// canvas laid over it. Without WebGL, or with "3D view" off in Settings, the 2D town is used.

const T3S = 1 / 40; // world units → 3D units (one kit block is 40 world units)
let T3 = null,
  t3Broken = false;
const t3Want = () => SET.t3d !== false && !t3Broken && !!window.THREE && typeof A3D !== 'undefined';

// ---------- start-up ----------
// Puts the 3D canvas into the town view (making the renderer the first time). False when the
// 2D town should be drawn instead.
function t3Mount(host) {
  if (!t3Ensure()) return false;
  const cv = T3.ren.domElement;
  if (cv.parentNode !== host) host.prepend(cv);
  return true;
}
// Makes the renderer and starts loading the art, once (the town and the dungeons share it).
function t3Ensure() {
  if (!t3Want()) return false;
  if (!T3)
    try {
      t3Create();
    } catch (e) {
      console.warn('3D unavailable:', e);
      t3Why = e.message;
      t3Broken = true;
      T3 = null;
      return false;
    }
  return true;
}
// ---------- graphics quality ----------
// Presets for the 3D views (Settings, Graphics). res: the most screen pixels drawn per CSS pixel
// (phones have 2 or 3; fewer is faster and keeps the phone cooler). shadow: shadow detail in
// pixels (0: no shadows).
// fps: the most frames drawn a second (0: as many as the screen shows).
const GFX = {
  low: { n: 'Low', res: 1, shadow: 0, fps: 30 },
  medium: { n: 'Medium', res: 1.5, shadow: 1024 },
  high: { n: 'High', res: 2, shadow: 2048 },
};
// Auto: Medium on touch screens (phones and tablets), High elsewhere.
const gfxAuto = () =>
  window.matchMedia && matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
const gfx = () => GFX[SET.gfx] || GFX[gfxAuto()];
// Battery saver: whether a view's loop should skip this frame. Low quality draws at most 30
// frames a second; the town and rooms (not battles) drop to 20 after a minute untouched, and
// any touch brings them back at once. `last` is when the loop last drew.
let gfxTouched = performance.now();
['pointerdown', 'keydown', 'wheel'].forEach(ev =>
  addEventListener(ev, () => (gfxTouched = performance.now()), { passive: true, capture: true }),
);
const GFX_IDLE = { after: 60000, fps: 20 };
function gfxSkip(now, last, battle) {
  let fps = gfx().fps || 0;
  if (!battle && now - gfxTouched > GFX_IDLE.after)
    fps = fps ? Math.min(fps, GFX_IDLE.fps) : GFX_IDLE.fps;
  return !!(fps && last && now - last < 1000 / fps - 2);
}
// The pixel ratio to draw the 3D views at.
const gfxDpr = () => Math.min(gfx().res, window.devicePixelRatio || 1);
// Sets a light's shadows to the current quality; size is its most detailed shadow map.
function gfxLight(l, size) {
  if (!l) return;
  const s = Math.min(size, gfx().shadow);
  l.castShadow = s > 0;
  if (s && l.shadow.mapSize.x !== s) {
    l.shadow.mapSize.set(s, s);
    if (l.shadow.map) {
      l.shadow.map.dispose();
      l.shadow.map = null;
    }
  }
}
// Applies the quality to whatever 3D is showing (called when the setting changes).
function gfxApply() {
  if (!T3 || !T3.ren) return;
  T3.ren.shadowMap.enabled = gfx().shadow > 0;
  gfxLight(T3.sun, 2048);
  if (typeof D3 !== 'undefined' && D3) (gfxLight(D3.spot, 1024), gfxLight(D3.sun, 1024));
  if (typeof I3 !== 'undefined' && I3) gfxLight(I3.sun, 1024);
  // Materials are rebuilt for the new shadow setting.
  [T3.scene, D3 && D3.scene, typeof I3 !== 'undefined' && I3 && I3.scene].forEach(
    sc =>
      sc &&
      sc.traverse(o => o.material && [].concat(o.material).forEach(m => (m.needsUpdate = true))),
  );
  // Force a resize at the new resolution.
  T3.ren.setSize(1, 1, false);
}
// Some browsers hand out a WebGL context that draws nothing (blocked, or already lost). Clear a
// tiny frame to a known colour and read it back; anything else means 3D cannot be trusted here.
function t3Check(ren) {
  const gl = ren.getContext();
  if (!gl || gl.isContextLost()) throw new Error('WebGL context unavailable');
  ren.setSize(4, 4, false);
  ren.setClearColor(0x3366cc, 1);
  ren.clear();
  const px = new Uint8Array(4);
  gl.readPixels(1, 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
  // Wipe the test colour again: if the view were ever not drawn after this, a blue square
  // stretched over the screen is all you would see.
  ren.setClearColor(0x000000, 0);
  ren.clear();
  if (Math.abs(px[0] - 0x33) > 12 || Math.abs(px[1] - 0x66) > 12 || Math.abs(px[2] - 0xcc) > 12)
    throw new Error('WebGL draws nothing here (' + px.join(',') + ')');
}
// Gives up on 3D for this visit: the 2D town, dungeons and rooms take over at once.
function t3Fail(why) {
  if (t3Broken) return;
  console.warn('3D off:', why);
  t3Why = why;
  t3Broken = true;
  if (T3 && T3.ren) T3.ren.domElement.remove();
  if (typeof draw === 'function') draw();
}
// Once, a few frames in: sample a grid of the drawn picture. A real view has many colours; one
// flat colour (or nothing, for a canvas of no size) means 3D shows nothing here, so use 2D.
let t3Why = '';
function t3Verify() {
  const gl = T3.ren.getContext(),
    W = gl.drawingBufferWidth,
    H = gl.drawingBufferHeight;
  // Only a view with a real size can be judged (a hidden one is a pixel or two).
  if (T3.ok || W < 16 || H < 16 || ++T3.vf < 3) return;
  T3.ok = true;
  const px = new Uint8Array(4),
    seen = new Set();
  for (let i = 1; i < 9; i++)
    for (let j = 1; j < 9; j++) {
      px.fill(0);
      gl.readPixels(
        Math.floor((W * i) / 9),
        Math.floor((H * j) / 9),
        1,
        1,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        px,
      );
      seen.add(px.join());
    }
  if (seen.size < 3) t3Fail(`the 3D picture came out blank (${W}×${H}, ${[...seen][0]})`);
}
// Draws one 3D frame; if it throws, 3D is switched off and false says to draw in 2D instead.
function t3Safe(fn) {
  try {
    fn();
    return !t3Broken;
  } catch (e) {
    t3Fail('drawing failed: ' + e.message);
    return false;
  }
}
function t3Create() {
  const ren = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  ren.domElement.id = 't3c';
  t3Check(ren);
  // A shader this GPU cannot build would draw nothing: treat it as no 3D.
  ren.debug.onShaderError = () => t3Fail('a shader failed to build');
  // If the device takes the 3D context away (low memory, a blocked GPU), drop back to 2D for
  // good rather than leave a black screen.
  ren.domElement.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    t3Fail('lost its 3D context');
  });
  ren.shadowMap.enabled = gfx().shadow > 0;
  ren.shadowMap.type = THREE.PCFSoftShadowMap;
  ren.toneMapping = THREE.ACESFilmicToneMapping;
  ren.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(34, 1, 0.5, 120),
    hemi = new THREE.HemisphereLight(0xdfe8ff, 0x4a3c2c, 1.1),
    sun = new THREE.DirectionalLight(0xffe6c0, 2.4);
  gfxLight(sun, 2048);
  Object.assign(sun.shadow.camera, {
    left: -16,
    right: 16,
    top: 16,
    bottom: -16,
    near: 1,
    far: 60,
  });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.Fog(0x9fb4c8, 26, 60);
  T3 = {
    ren,
    scene,
    cam,
    hemi,
    sun,
    kit: {},
    ready: false,
    men: new Map(),
    skins: {},
    lamps: [],
    glows: [],
    builds: null,
    sig: '',
    look: null,
    clock: 0,
    vf: 0,
  };
  for (let i = 0; i < 6; i++) {
    const l = new THREE.PointLight(0xffb860, 0, 7, 1.6);
    scene.add(l);
    T3.lamps.push(l);
  }
  t3LoadAll().then(
    () => {
      try {
        t3World();
        T3.ready = true;
      } catch (e) {
        t3Fail('the town could not be built: ' + e.message);
      }
    },
    e => t3Fail('the art failed to load: ' + (e && e.message)),
  );
}
// Decodes the packed models (js/assets3d.js) and keeps each kit piece as a list of
// geometry + material pairs, lit (the kit ships unlit materials) and with crisp texels.
function t3LoadAll() {
  const man = new THREE.LoadingManager();
  man.setURLModifier(u => A3D.tex['Textures/' + u.split('/').pop()] || u);
  const loader = new THREE.GLTFLoader(man);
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
    mats = {},
    // One shared, lit material per texture name (the kit ships unlit ones, each with its own
    // copy of the texture); each piece's texture offset and scale is baked into its UVs.
    lit = m => {
      if (mats[m.name]) return mats[m.name];
      const map = m.map && m.map.clone();
      if (map) {
        map.offset.set(0, 0);
        map.repeat.set(1, 1);
        map.rotation = 0;
        map.wrapS = map.wrapT = THREE.RepeatWrapping;
        map.magFilter = THREE.NearestFilter;
        map.colorSpace = THREE.SRGBColorSpace;
        map.needsUpdate = true;
      }
      return (mats[m.name] = new THREE.MeshLambertMaterial({
        name: m.name,
        map,
        color: m.color,
        alphaTest: m.name === 'tree' ? 0.5 : 0,
        emissive: m.name === 'tree' ? 0x2e4220 : 0x000000,
        side: m.name === 'tree' || m.name === 'fence' ? THREE.DoubleSide : THREE.FrontSide,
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
        T3.kit[n] = parts;
      }),
    ),
    chars = Object.entries(A3D.chars).map(([n, s]) =>
      parse(s).then(g => {
        T3.chars = T3.chars || {};
        T3.chars[n] = g.scene;
      }),
    );
  // Champions' own rigged models: measured once, standing, so each can be sized to the rest.
  const rigs = Object.entries((typeof A3D !== 'undefined' && A3D.custom) || {})
    .filter(([, v]) => v.glb)
    .map(([n, v]) =>
      parse(v.glb).then(
        g => {
          // A model that cannot be set up is skipped (its champion keeps the usual body);
          // it never stops the rest of the 3D view.
          try {
            g.scene.updateMatrixWorld(true);
            const box = new THREE.Box3().setFromObject(g.scene),
              h = box.max.y - box.min.y || 1;
            T3.rigs = T3.rigs || {};
            T3.rigs[n] = {
              scene: g.scene,
              clips: t3RigClips(g.animations || []),
              s: 1.15 / h,
              y0: box.min.y,
              cx: (box.min.x + box.max.x) / 2,
              cz: (box.min.z + box.max.z) / 2,
            };
          } catch (e) {
            console.warn('Custom model ' + n + ' could not be used:', e);
          }
        },
        e => console.warn('Custom model ' + n + ' failed to load:', e),
      ),
    );
  T3.mats = mats;
  // Clips are packed as 16-bit integers in base64 (scripts/pack3d.mjs): times in milliseconds,
  // rotations × 32767, positions in millimetres.
  const i16 = (s, k) => {
    const b = buf(s),
      q = new Int16Array(b),
      f = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) f[i] = q[i] / k;
    return f;
  };
  T3.clips = {};
  for (const k in A3D.clips) {
    const c = A3D.clips[k];
    T3.clips[k] = new THREE.AnimationClip(
      k,
      c.d,
      c.t.map(([n, t, v]) =>
        /quaternion$/.test(n)
          ? new THREE.QuaternionKeyframeTrack(n, i16(t, 1000), i16(v, 32767))
          : new THREE.VectorKeyframeTrack(n, i16(t, 1000), i16(v, 1000)),
      ),
    );
  }
  return Promise.all([...kit, ...chars, ...rigs]);
}
// One group of an indexed geometry as a geometry of its own.
function t3Sub(geo, start, count) {
  const g = geo.clone();
  g.setIndex(Array.from(geo.index.array.slice(start, start + count)));
  g.clearGroups();
  return g;
}

// ---------- building blocks ----------
// A batch collects kit pieces, then merges them into one mesh per material: a whole building
// or the whole town wall is then drawn in a handful of draw calls.
function t3Batch() {
  const by = {},
    m4 = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0);
  return {
    // Piece n at block position (x, y, z), turned r quarter turns, scaled s ([x, y, z] or a number).
    add(n, x, y, z, r = 0, s = 1, tint) {
      const sc = Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s);
      m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, (r * Math.PI) / 2), sc);
      (T3.kit[n] || []).forEach(p => {
        const key = p.mat.name + (tint && p.mat.name === 'roof' ? tint : '');
        (by[key] = by[key] || {
          mat: p.mat,
          tint: p.mat.name === 'roof' && tint,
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
          mat.map = t3GreyRoof() || mat.map;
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
// The kit's roof tiles in grey, so each building's roof can take its own colour.
function t3GreyRoof() {
  if (T3.greyRoof !== undefined) return T3.greyRoof;
  const src = T3.mats.roof && T3.mats.roof.map;
  if (!src || !src.image) return (T3.greyRoof = null);
  const c = document.createElement('canvas');
  c.width = src.image.width;
  c.height = src.image.height;
  const g = c.getContext('2d');
  g.drawImage(src.image, 0, 0);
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
  return (T3.greyRoof = t);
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

// ---------- the town that does not change ----------
function t3World() {
  const S3 = T3.scene;
  // The ground: the 2D town's painted streets, lots, grass and flowers, laid flat.
  const tex = new THREE.CanvasTexture(twStatic());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, T3.ren.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(TWW * T3S, TWH * T3S),
    new THREE.MeshLambertMaterial({ map: tex }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((TWW * T3S) / 2, 0, (TWH * T3S) / 2);
  ground.receiveShadow = true;
  T3.ground = ground;
  // The island's rock falling away below the town's edge.
  const rock = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 9, 14, 10, 1, true),
    new THREE.MeshLambertMaterial({ color: 0x5a4c40, side: THREE.DoubleSide }),
  );
  rock.scale.set(1, 1, 1.25);
  rock.position.set((TWW * T3S) / 2, -7.05, (TWH * T3S) / 2);
  S3.add(ground, rock);

  // Town walls with battlements, gate towers, corner towers and the two gates.
  const w = t3Batch(),
    N = TWALL * T3S,
    E = (TWW - 24) * T3S + 0.5,
    Wx = 24 * T3S - 0.5,
    Sz = (TWH - 24) * T3S + 0.5;
  const run = (from, to, at, axis, outer) => {
    for (let i = Math.floor(from); i < Math.ceil(to); i++) {
      const c = i + 0.5,
        [x, z] = axis === 'x' ? [c, at] : [at, c];
      w.add(
        i % 4 === 2 ? 'wall-fortified-window' : 'wall-fortified',
        x,
        0,
        z,
        outer + 2,
        [1, 1.3, 1],
      );
      w.add('battlement', x, 1.3, z, outer);
    }
  };
  run(0, 555 * T3S, N, 'x', 0);
  run(645 * T3S, TWW * T3S, N, 'x', 0);
  run(N + 0.5, 735 * T3S, E, 'z', 3);
  run(865 * T3S, Sz, E, 'z', 3);
  run(N + 0.5, Sz, Wx, 'z', 1);
  run(0, TWW * T3S, Sz, 'x', 2);
  // The Wildgate in the east wall.
  [19.25, 20.5, 21.75].forEach((z, i) =>
    w.add(i === 1 ? 'wall-fortified-gate' : 'wall-fortified', E, 0, z, 3, [1, 1.3, 1.25]),
  );
  // Towers: either side of the north gate and at the corners.
  [
    [532, TWALL],
    [668, TWALL],
    [12, TWALL],
    [TWW - 12, TWALL],
    [12, TWH - 12],
    [TWW - 12, TWH - 12],
  ].forEach(([x, y]) => {
    x *= T3S;
    y *= T3S;
    w.add('tower-base', x, 0, y, 0, [1.6, 1, 1.6]);
    w.add('tower', x, 1, y, 0, [1.6, 0.9, 1.6]);
    w.add('tower-top', x, 1.9, y, 0, [1.6, 1, 1.6]);
  });
  // A wooden gate arch over the north gate.
  w.add('column-wood', 14.1, 0, N, 0, [1.4, 1.7, 1.4]);
  w.add('column-wood', 16.0, 0, N, 0, [1.4, 1.7, 1.4]);
  w.add('overhang', 15.05, 1.6, N, 0, [2.2, 1, 1.4]);
  S3.add(w.done());

  // Trees: tall ones and some shrubby ones, each a little different.
  const tb = t3Batch();
  TTREES.forEach(([x, y], i) => {
    const s = 1.35 + ((i * 37) % 10) / 30;
    tb.add(i % 4 === 3 ? 'tree-shrub' : 'tree-large', x * T3S, 0, y * T3S, i % 4, [
      s,
      i % 4 === 3 ? s * 1.6 : s,
      s,
    ]);
  });
  T3.trees = tb.done();
  T3.trees.children.forEach(o => (o.receiveShadow = false));
  S3.add(T3.trees);

  // Street lamps: a post and a lantern that glows after dark.
  const lb = t3Batch(),
    lantern = new THREE.MeshBasicMaterial({ color: 0xffd08a });
  T3.lanterns = [];
  TLAMPS.forEach(([x, y]) => {
    lb.add('structure-pole', x * T3S, 0, y * T3S, 0, [0.9, 1.25, 0.9]);
    lb.add('detail-crate-small', x * T3S, 1.2, y * T3S, 0, [0.7, 0.6, 0.7]);
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.16), lantern);
    l.position.set(x * T3S, 1.27, y * T3S);
    S3.add(l);
    T3.lanterns.push(l);
  });
  T3.lanternMat = lantern;
  S3.add(lb.done());

  // The market: stalls with striped awnings and goods, the well and the notice board.
  const mb = t3Batch();
  T3.awnings = [];
  TPROPS.forEach(q => {
    const cx = (q.x + q.w / 2) * T3S,
      cz = (q.y + q.h / 2) * T3S;
    if (q.n === 'Well') {
      mb.add('tower-edge', cx, 0, cz, 0, [1.05, 1.4, 1.05]);
      mb.add('structure-pole', cx - 0.55, 0, cz, 0, [1.4, 1.3, 1.4]);
      mb.add('structure-pole', cx + 0.55, 0, cz, 0, [1.4, 1.3, 1.4]);
      mb.add('overhang', cx, 1.25, cz, 0, [1.4, 0.6, 1.6]);
      mb.add('detail-barrel', cx + 0.1, 0.55, cz, 0, 0.8);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(0.42, 16),
        new THREE.MeshLambertMaterial({ color: 0x2c5a7a, emissive: 0x0a1a2a }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(cx, 0.4, cz);
      S3.add(water);
    } else if (q.n.endsWith('stall')) {
      const sw = (q.w * T3S) / 1,
        sd = q.h * T3S;
      mb.add('structure-poles', cx, 0, cz, 0, [sw, 1.05, sd]);
      mb.add('detail-crate', cx - sw * 0.25, 0, cz, 1, 1.2);
      mb.add('detail-crate-ropes', cx + sw * 0.2, 0, cz + 0.1, 0, 1.1);
      mb.add('detail-barrel', cx + sw * 0.38, 0, cz - 0.2, 0, 1);
      const col = q.n.startsWith('Fruit')
          ? '#b0403a'
          : q.n.startsWith('Cloth')
            ? '#3d5aa0'
            : '#2f7a6a',
        c = document.createElement('canvas');
      c.width = 64;
      c.height = 8;
      const g = c.getContext('2d');
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#efe4cc' : col;
        g.fillRect(i * 8, 0, 8, 8);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      const aw = new THREE.Mesh(
        new THREE.BoxGeometry(sw + 0.2, 0.05, sd + 0.3),
        new THREE.MeshLambertMaterial({ map: t }),
      );
      aw.position.set(cx, 1.08, cz);
      aw.rotation.x = -0.18;
      aw.castShadow = true;
      S3.add(aw);
    } else {
      mb.add('structure-wall-cross', cx, 0, cz, 0, [q.w * T3S, 0.9, 1]);
      const paper = new THREE.Mesh(
        new THREE.PlaneGeometry(q.w * T3S * 0.8, 0.35),
        new THREE.MeshLambertMaterial({ color: 0xefe4cc }),
      );
      paper.position.set(cx, 0.55, cz + 0.07);
      S3.add(paper);
    }
  });
  S3.add(mb.done());

  // Beyond the north wall: the portal field with its standing stones.
  const pb = t3Batch(),
    P = TFIX.portal,
    pcx = (P.x + P.w / 2) * T3S,
    pcz = (P.y + P.h / 2) * T3S;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    pb.add(
      i % 3 ? 'column' : 'column-damaged',
      pcx + Math.cos(a) * 2.2,
      0,
      pcz + Math.sin(a) * 1.6,
      i,
      [2.6, 1.1 + (i % 2) * 0.3, 2.6],
    );
  }
  S3.add(pb.done());
  const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.13, 8, 32),
      new THREE.MeshLambertMaterial({ color: 0x4a4560 }),
    ),
    swirl = document.createElement('canvas');
  swirl.width = swirl.height = 128;
  const sg = swirl.getContext('2d'),
    gr = sg.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, '#f4ecff');
  gr.addColorStop(0.35, '#a98cff');
  gr.addColorStop(1, '#3a1d8a');
  sg.fillStyle = gr;
  sg.fillRect(0, 0, 128, 128);
  sg.strokeStyle = 'rgba(255,255,255,.35)';
  sg.lineWidth = 3;
  for (let a = 0; a < 4; a++) {
    sg.beginPath();
    for (let r = 4; r < 64; r += 2) {
      const t = (a * Math.PI) / 2 + r * 0.08;
      sg.lineTo(64 + Math.cos(t) * r, 64 + Math.sin(t) * r);
    }
    sg.stroke();
  }
  const st = new THREE.CanvasTexture(swirl);
  st.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 32),
    new THREE.MeshBasicMaterial({ map: st, transparent: true, opacity: 0.92 }),
  );
  ring.position.set(pcx, 1.25, pcz);
  disc.position.set(pcx, 1.25, pcz + 0.01);
  const plight = new THREE.PointLight(0xa070ff, 6, 9, 1.4);
  plight.position.set(pcx, 1.3, pcz + 1);
  S3.add(ring, disc, plight);
  T3.portal = { disc, plight };

  // Banners in the hero's colour, on the gate towers.
  T3.banners = [
    [532, TWALL],
    [668, TWALL],
  ].map(([x, y]) => {
    const geo = new THREE.PlaneGeometry(0.5, 0.8, 6, 1),
      m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })),
      pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.025, 0.025, 1.2),
        new THREE.MeshLambertMaterial({ color: 0x4a3322 }),
      );
    pole.position.set(x * T3S, 2.75, y * T3S);
    m.position.set(x * T3S + 0.27, 2.95, y * T3S);
    m.castShadow = true;
    m.userData.base = Float32Array.from(geo.attributes.position.array);
    S3.add(m, pole);
    return m;
  });

  // Fireflies, for summer nights.
  const fg = new THREE.BufferGeometry(),
    fp = new Float32Array(TTREES.length * 2 * 3);
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  T3.flies = new THREE.Points(
    fg,
    new THREE.PointsMaterial({
      color: 0xdfff8c,
      size: 0.12,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  S3.add(T3.flies);
}

// ---------- buildings (rebuilt when the plots change) ----------
const T3HOUSE = {
  // walls: plain stone, plastered, or fortified; storeys; a flat fortified top instead of a roof
  lodge: { wall: 'wall-paint', storeys: 2, roof: '#8a3a2a' },
  guard: { wall: 'wall-fortified', storeys: 2, flat: 1 },
  chamber: { wall: 'wall', storeys: 1, roof: '#6a4aa0' },
  synth: { wall: 'wall', storeys: 1, roof: '#3d6a8a' },
  barracks: { wall: 'wall-fortified', storeys: 1, roof: '#56636e' },
  smithy: { wall: 'wall', storeys: 1, roof: '#4e4440' },
  forge: { wall: 'wall', storeys: 1, roof: '#8a4a3a' },
};
function t3Places() {
  const sig = JSON.stringify(
    TW.places.map(q => [
      q.key,
      q.p && q.p.k,
      q.p && q.p.hp > 0,
      q.empty,
      q.key === 'lodge' && S.lodge.hp > 0,
    ]),
  );
  if (sig === T3.sig && T3.builds) return;
  T3.sig = sig;
  if (T3.builds) {
    T3.scene.remove(T3.builds);
    T3.builds.traverse(o => {
      if (o.isMesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
  T3.builds = new THREE.Group();
  T3.glows = [];
  T3.wild = null;
  TW.places.forEach(q => {
    const g = t3Building(q);
    if (!g) return;
    g.userData.q = q;
    T3.builds.add(g);
  });
  T3.scene.add(T3.builds);
}
// One place as a group of merged meshes, or null for ones with nothing standing (empty lots
// get a little fence; the portal and Wildgate are part of the walls and field).
function t3Building(q) {
  const b = t3Batch(),
    k = q.p ? q.p.k : q.key,
    cx = (q.x + q.w / 2) * T3S,
    cz = (q.y + q.h / 2) * T3S,
    wreck = (q.p && q.p.hp <= 0) || (q.key === 'lodge' && S.lodge.hp <= 0);
  if (q.portal) return null;
  if (q.gate) {
    if (wildNow().open) {
      const l = new THREE.PointLight(0x9be07a, 4, 6, 1.5);
      l.position.set(cx - 0.6, 1, cz);
      const g = new THREE.Group();
      g.add(l);
      return g;
    }
    return null;
  }
  if (q.empty) {
    const hw = (q.w * T3S) / 2 - 0.3,
      hd = (q.h * T3S) / 2 - 0.4;
    [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].forEach(([sx, sz]) => {
      b.add('fence-wood', cx + sx * (hw - 0.5), 0, cz + sz * hd, 0);
      b.add('fence-wood', cx + sx * hw, 0, cz + sz * (hd - 0.5), 1);
    });
    b.add('detail-crate', cx + hw - 0.8, 0, cz + hd - 0.6, 0, 1.3);
    return b.done();
  }
  if (q.round) {
    // Watchtower and Magic Tower: stacked round tower pieces, the Magic Tower plastered and
    // capped with a pointed roof.
    const s = (q.w * T3S) / 1.1,
      magic = k === 'tower',
      h = wreck ? 1 : magic ? 3 : 2;
    b.add('tower-base', cx, 0, cz, 0, [s, 1, s]);
    for (let i = 1; i < h; i++)
      b.add(magic ? 'tower-paint' : 'tower', cx, i, cz, i, [s * 0.92, 1, s * 0.92]);
    if (wreck) {
      b.add('bricks', cx + 0.6, 1, cz, 0, 2);
      b.add('column-damaged', cx - 0.7, 1, cz + 0.3, 0, 2);
    } else if (!magic) b.add('tower-top', cx, h, cz, 0, [s, 1, s]);
    const g = b.done();
    if (magic && !wreck) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(s * 0.62, 1.8, 8),
        new THREE.MeshLambertMaterial({ map: T3.mats.roof && T3.mats.roof.map, color: 0x6a64d8 }),
      );
      cone.position.set(cx, h + 0.9, cz);
      cone.castShadow = true;
      g.add(cone);
      const orb = new THREE.PointLight(0x9a8cff, 3, 5, 1.5);
      orb.position.set(cx, h + 2, cz);
      g.add(orb);
    }
    t3Windows(g, q, cx, cz + (q.h * T3S) / 2, [0], h);
    return g;
  }
  // A house: W blocks wide and 2 deep (stretched to fit the footprint), the front row with
  // windows and a door, then a gabled roof tinted for the building, or battlements.
  const st = T3HOUSE[k] || { wall: 'wall-paint', storeys: 1, roof: ROOF[k] || '#7a5a3a' },
    W = Math.max(2, Math.round(q.w / 40)),
    D = 2,
    sx = (q.w * T3S) / W,
    sz = (q.h * T3S) / D,
    H = wreck ? 1 : st.storeys,
    win = st.wall === 'wall' ? 'wall-window' : st.wall + '-window',
    door = st.wall === 'wall' ? 'wall-door' : st.wall + '-door',
    mid = Math.floor(W / 2),
    at = (i, z) => [cx + (i + 0.5 - W / 2) * sx, cz + (z + 0.5 - D / 2) * sz],
    wins = [];
  for (let i = 0; i < W; i++)
    for (let z = 0; z < D; z++)
      for (let y = 0; y < H; y++) {
        const [x, zz] = at(i, z),
          front = z === D - 1;
        if (wreck && (i + z) % 3 === 1) {
          b.add('wall-low', x, 0, zz, 0, [sx, 1, sz]);
          continue;
        }
        let n = st.wall;
        if (front && y === 0 && i === mid) n = door;
        else if (front && (i + y) % 2 === (mid % 2 ? 0 : 1)) {
          n = win;
          wins.push([x, y]);
        }
        b.add(n, x, y, zz, front ? 2 : 0, [sx, 1, sz]);
      }
  if (wreck) {
    b.add('bricks', cx - 0.4, 0, cz + 0.6, 1, 2);
    b.add('column-damaged', cx + 0.6, 1, cz, 0, 1.4);
  } else if (st.flat)
    for (let i = 0; i < W; i++) {
      const [x, zf] = at(i, D - 1),
        [, zb] = at(i, 0);
      b.add('battlement', x, H, zf, 2, [sx, 1, sz]);
      b.add('battlement', x, H, zb, 0, [sx, 1, sz]);
    }
  else
    for (let i = 0; i < W; i++)
      for (let z = 0; z < D; z++) {
        const [x, zz] = at(i, z);
        b.add('roof-high-side', x, H, zz, z === D - 1 ? 1 : 3, [sx, 1, sz], st.roof);
      }
  // A chimney on working buildings.
  if (!wreck && (k === 'lodge' || ['forge', 'smithy', 'apoth'].includes(k))) {
    const [x, z] = at(W - 1, 0);
    b.add('tower', x, H, z, 0, [0.35, 1.1, 0.35]);
  }
  // Barrels and crates by the door.
  if (!wreck) {
    const [x, z] = at(mid, D - 1);
    b.add('detail-barrel', x - 0.62, 0, z + sz / 2 + 0.2, 0, 1.2);
    if (W > 2) b.add('detail-crate', x + 0.7, 0, z + sz / 2 + 0.25, 1, 1.2);
  }
  const g = b.done();
  if (!wreck) t3Windows(g, q, null, cz + (q.h * T3S) / 2, wins, H);
  return g;
}
// Warm window panes in front of a building's front windows, lit after dark.
function t3Windows(g, q, cx, fz, wins, H) {
  const mat = new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0 });
  (cx != null ? [[cx, Math.max(0, H - 2)]] : wins).forEach(([x, y]) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), mat);
    p.position.set(x, y + 0.55, fz + 0.012);
    g.add(p);
  });
  T3.glows.push(mat);
}

// ---------- champions ----------
// A champion's body: large for tanks, small for saboteurs, otherwise by name. Their clothes are
// repainted from the pack's t-shirt and jeans into a tunic in their role's colour (or the
// hero's own colour), dark breeches and leather boots.
function t3Body(c) {
  if (c.role === 'tank') return 'large';
  if (c.role === 'sabotager') return 'small';
  let h = 0;
  for (const ch of c.name) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return h & 1 ? 'feminine' : 'medium';
}
function t3Skin(c, body) {
  const fem = body === 'feminine',
    col = c.hero && c.col ? c.col : RCOL[c.role],
    key = (fem ? 'f' : 'm') + col;
  if (T3.skins[key]) return T3.skins[key];
  const img = new Image(),
    cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const tex = new THREE.CanvasTexture(cv);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  img.onload = () => {
    const g = cv.getContext('2d');
    g.drawImage(img, 0, 0, 256, 256);
    const d = g.getImageData(0, 0, 256, 256),
      a = d.data,
      hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)),
      tunic = hex(col),
      trim = tunic.map(v => v * 0.55),
      breeches = [74, 58, 44],
      boots = [70, 48, 30];
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4,
          r = a[i],
          gg = a[i + 1],
          bl = a[i + 2],
          skin = r - bl > 38 && r > gg;
        if (skin) continue;
        let to = null;
        if (x < 160 && y >= 120) to = y > 236 ? trim : tunic;
        else if (x >= 160 && x < 206 && y >= 32 && y < 130) to = boots;
        else if (x >= 152 && y >= 190) to = breeches;
        if (!to) continue;
        const l = (r + gg + bl) / 3 / 255,
          k = 0.45 + l * 0.75;
        a[i] = Math.min(255, to[0] * k);
        a[i + 1] = Math.min(255, to[1] * k);
        a[i + 2] = Math.min(255, to[2] * k);
      }
    g.putImageData(d, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = A3D.skins[fem ? 'human-feminine' : 'human-masculine'];
  return (T3.skins[key] = new THREE.MeshLambertMaterial({ map: tex }));
}
// ---------- champions with a model of their own ----------
// Champion name → model in art/custom (packed into A3D.custom). Two kinds:
// - a rigged GLB (skeleton, texture, animations): played with its own animations, matched by
//   name to idle, walk, run, attack, shoot (or cast) and death;
// - a bare shape (made by scripts/custom3d.mjs from a big unrigged sculpt): moved as a puppet,
//   with a breath when standing, a bob and lean when walking, a swing to strike and a fall.
// Example: const T3CUSTOM = { Wrenik: 'mage1' };
const T3CUSTOM = {};
const t3CustomOf = c => {
  const k = c && T3CUSTOM[c.name];
  return k && typeof A3D !== 'undefined' && A3D.custom && A3D.custom[k] ? k : null;
};
// The model's shape, decoded once: about 1.15 units tall, feet at 0, facing +z.
function t3CustomGeo(k) {
  T3.cgeo = T3.cgeo || {};
  if (T3.cgeo[k]) return T3.cgeo[k];
  const m = A3D.custom[k],
    raw = s => Uint8Array.from(atob(s), ch => ch.charCodeAt(0)).buffer,
    q = new Int16Array(raw(m.p)),
    idx = new Uint16Array(raw(m.i)),
    pos = new Float32Array(q.length),
    h = m.max[1] - m.min[1],
    sc = 1.15 / h;
  for (let i = 0; i < q.length; i++) {
    const a = i % 3,
      v = m.min[a] + ((q[i] + 32768) / 65535) * (m.max[a] - m.min[a]);
    pos[i] = (a === 1 ? v - m.min[1] : v - (m.min[a] + m.max[a]) / 2) * sc;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  // Shade by height: darker hem, the robe in full colour, a deeper hood and hat.
  const col = new Float32Array(pos.length);
  for (let i = 0; i < pos.length / 3; i++) {
    const y = pos[i * 3 + 1] / 1.15,
      k2 = y < 0.12 ? 0.6 + y * 2.5 : y > 0.78 ? 0.72 : 1;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k2;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return (T3.cgeo[k] = g);
}
// A figure for champion c from its own model, with stand-ins for the animation mixer and
// actions that the town, room and dungeon code drive.
function t3Puppet(c, k) {
  const col = new THREE.Color(c.hero && c.col ? c.col : RCOL[c.role]).lerp(
      new THREE.Color(0xffffff),
      0.18,
    ),
    mat = new THREE.MeshLambertMaterial({ color: col, vertexColors: true }),
    mesh = new THREE.Mesh(t3CustomGeo(k), mat),
    pose = new THREE.Group(),
    o = new THREE.Group();
  mesh.castShadow = true;
  pose.add(mesh);
  o.add(pose);
  const p = { cur: 'idle', s: 0, t: Math.random() * 9 },
    mixer = {
      setTime() {},
      update(dt) {
        p.t += dt;
        p.s += dt;
        const t = p.t,
          s = p.s;
        pose.position.set(0, 0, 0);
        pose.rotation.set(0, 0, 0);
        pose.scale.set(1, 1, 1);
        if (p.cur === 'walk' || p.cur === 'run') {
          const f = p.cur === 'run' ? 14 : 9;
          pose.position.y = Math.abs(Math.sin(t * f)) * (p.cur === 'run' ? 0.05 : 0.03);
          pose.rotation.x = p.cur === 'run' ? 0.14 : 0.06;
          pose.rotation.z = Math.sin(t * f * 0.5) * 0.06;
        } else if (p.cur === 'attack' || p.cur === 'shoot') {
          // Lean back to wind up, then forward into the cast.
          const u = Math.min(1, s / 0.45);
          pose.rotation.x =
            u < 0.4 ? -0.22 * (u / 0.4) : -0.22 + 0.5 * ((u - 0.4) / 0.6) * (1 - u) * 2.5;
          pose.position.z = u > 0.4 ? Math.sin(((u - 0.4) / 0.6) * Math.PI) * 0.06 : 0;
        } else if (p.cur === 'death') {
          const u = Math.min(1, s / 0.6);
          pose.rotation.x = -(Math.PI / 2) * u * u;
          pose.position.z = -0.25 * u;
        } else {
          pose.scale.y = 1 + Math.sin(t * 2) * 0.012;
          pose.rotation.z = Math.sin(t * 1.3) * 0.02;
        }
      },
    },
    act = {};
  ['idle', 'walk', 'run', 'attack', 'shoot', 'death'].forEach(n => {
    act[n] = {
      reset() {
        p.s = 0;
        return this;
      },
      fadeIn() {
        return this;
      },
      fadeOut() {
        return this;
      },
      setLoop() {},
      play() {
        if (p.cur !== n) p.s = 0;
        p.cur = n;
        return this;
      },
    };
  });
  return { o, mixer, act, mat, mats: [mat] };
}
// Which clip of a rigged model plays for each action, by its name. Missing ones borrow a
// near one (a run for a walk, a cast for an attack), else the idle.
const T3FLAT = new WeakSet(),
  T3RIGNAMES = {
    idle: /idle|stand|breath|wait/i,
    walk: /walk/i,
    run: /run|jog|sprint/i,
    attack: /attack|slash|swing|melee|punch|strike|stab|hit/i,
    shoot: /shoot|cast|spell|magic|bow|throw|fire/i,
    death: /death|die|dying|dead|defeat/i,
  };
function t3RigClips(anims) {
  const pick = re => anims.find(a => re.test(a.name)),
    c = {};
  for (const k in T3RIGNAMES) c[k] = pick(T3RIGNAMES[k]);
  c.shoot = c.shoot || c.attack;
  c.attack = c.attack || c.shoot;
  c.walk = c.walk || c.run;
  c.run = c.run || c.walk;
  c.idle = c.idle || anims.find(a => !/death|die|dying/i.test(a.name)) || null;
  // Characters move under the game's control, so the hips keep their height but not any drift
  // across the ground (for animations not exported "in place").
  Object.values(c).forEach(a => {
    if (!a || T3FLAT.has(a)) return;
    T3FLAT.add(a);
    a.tracks.forEach(t => {
      if (!/(hips|pelvis|root)[^.]*\.position$/i.test(t.name)) return;
      const v = t.values;
      for (let i = 0; i < v.length; i += 3) {
        v[i] = v[0];
        v[i + 2] = v[2];
      }
    });
  });
  return c;
}
// A figure for champion c from rigged model k: its own materials (lit like the rest of the
// game), sized to the other champions, feet on the ground, with an action for each name.
function t3Rigged(c, k) {
  const rig = T3.rigs[k],
    m = THREE.cloneSkinned(rig.scene),
    inner = new THREE.Group(),
    o = new THREE.Group(),
    mats = [];
  m.traverse(x => {
    if (!x.isMesh) return;
    x.material = (Array.isArray(x.material) ? x.material : [x.material]).map(s => {
      const l = new THREE.MeshLambertMaterial({
        map: s.map || null,
        color: s.color ? s.color.clone() : 0xffffff,
        transparent: !!s.transparent,
        opacity: s.opacity ?? 1,
        alphaTest: s.alphaTest || 0,
        side: s.side,
      });
      mats.push(l);
      return l;
    });
    if (x.material.length === 1) x.material = x.material[0];
    x.castShadow = true;
    x.frustumCulled = false;
  });
  inner.scale.setScalar(rig.s);
  inner.position.set(-rig.cx * rig.s, -rig.y0 * rig.s, -rig.cz * rig.s);
  inner.add(m);
  o.add(inner);
  const mixer = new THREE.AnimationMixer(m),
    act = {};
  ['idle', 'walk', 'run', 'attack', 'shoot', 'death'].forEach(n => {
    const clip = rig.clips[n] || rig.clips.idle;
    if (!clip) {
      // A rig with no animations at all: it simply stands.
      act[n] = {
        reset: () => act[n],
        fadeIn: () => act[n],
        fadeOut: () => act[n],
        play: () => act[n],
        setLoop() {},
      };
      return;
    }
    const a = mixer.clipAction(clip);
    if (rig.clips[n] && (n === 'attack' || n === 'shoot' || n === 'death')) {
      a.setLoop(THREE.LoopOnce, 1);
      a.clampWhenFinished = true;
    }
    act[n] = a;
  });
  return { o, mixer, act, mats };
}
// A champion's own figure, whichever kind their model is (null if they have none).
function t3Own(c) {
  const k = t3CustomOf(c);
  if (!k) return null;
  if (T3.rigs && T3.rigs[k]) return t3Rigged(c, k);
  return A3D.custom[k].p ? t3Puppet(c, k) : null;
}
function t3Man(m, scene = T3.scene) {
  const c = m.c,
    own = t3Own(c);
  let o, mixer, act;
  if (own) ({ o, mixer, act } = own);
  else {
    const body = t3Body(c),
      mat = t3Skin(c, body);
    o = THREE.cloneSkinned(T3.chars[body]);
    o.traverse(x => {
      if (x.isMesh) {
        x.material = mat;
        x.castShadow = true;
        x.frustumCulled = false;
      }
    });
    o.scale.setScalar(0.42);
    mixer = new THREE.AnimationMixer(o);
    act = {
      walk: mixer.clipAction(T3.clips.walk),
      run: mixer.clipAction(T3.clips.run),
      idle: mixer.clipAction(T3.clips.idle),
    };
  }
  act.idle.play();
  mixer.setTime(Math.random() * 3);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.26, 0.33, 24),
    new THREE.MeshBasicMaterial({
      color: RCOL[c.role],
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.02;
  const g = new THREE.Group();
  g.add(o, ring);
  scene.add(g);
  return { g, o, mixer, act, cur: 'idle', ring, c, own: t3CustomOf(c), yaw: 0, px: m.x, py: m.y };
}
// Keeps a 3D figure for everyone in the streets, walking, running or idling, facing their way.
function t3SyncMen(dt) {
  const seen = new Set();
  TW.men.forEach(m => {
    seen.add(m);
    let f = T3.men.get(m);
    if (f && (f.c !== m.c || f.own !== t3CustomOf(m.c))) {
      T3.scene.remove(f.g);
      f = null;
    }
    if (!f) T3.men.set(m, (f = t3Man(m)));
    const dx = m.x - f.px,
      dy = m.y - f.py;
    f.px = m.x;
    f.py = m.y;
    if (Math.hypot(dx, dy) > 0.01) f.yaw = Math.atan2(dx, dy);
    let d = f.yaw - f.o.rotation.y;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    f.o.rotation.y += d * Math.min(1, dt * 12);
    f.g.position.set(m.x * T3S, 0, m.y * T3S);
    const want = m.mv ? (m.mine ? 'run' : 'walk') : 'idle';
    if (want !== f.cur) {
      f.act[want].reset().fadeIn(0.15).play();
      f.act[f.cur].fadeOut(0.15);
      f.cur = want;
    }
    f.mixer.update(tfxOn() ? dt : 0);
    const sel = TW.sel && TW.sel.m === m;
    f.ring.material.color.set(
      m.mine ? '#ffd34d' : sel ? '#ffffff' : m.c.hero ? m.c.col : RCOL[m.c.role],
    );
    const p = m.mine && tfxOn() ? 1 + Math.sin(TW.t * 3) * 0.08 : 1;
    f.ring.scale.setScalar(p * (m.mine || m.c.hero ? 1.15 : 1));
  });
  for (const [m, f] of T3.men)
    if (!seen.has(m)) {
      T3.scene.remove(f.g);
      T3.men.delete(m);
    }
}

// ---------- every frame ----------
function t3Draw() {
  const host = document.getElementById('townwalk'),
    cv = T3.ren.domElement,
    W = host.clientWidth,
    H = host.clientHeight,
    dpr = gfxDpr();
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    T3.ren.setPixelRatio(dpr);
    T3.ren.setSize(W, H, false);
  }
  const now = performance.now() / 1000,
    dt = Math.min(0.05, T3.clock ? now - T3.clock : 0);
  T3.clock = now;
  t3Places();
  t3SyncMen(dt);
  // The camera: high and tilted, a little behind your champion, easing after them. The panel
  // at the bottom pushes the view up so you stay in sight.
  const you = TW.you,
    pan = document.getElementById('tpan'),
    padB = pan && !pan.hidden ? pan.offsetHeight / H : 0,
    tx = you.x * T3S,
    tz = you.y * T3S + padB * 6,
    look = T3.look || (T3.look = new THREE.Vector3(tx, 0, tz)),
    k = Math.min(1, dt * 5),
    portrait = H > W;
  look.x += (tx - look.x) * k;
  look.z += (tz - look.z) * k;
  const dist = portrait ? 19 : 15;
  T3.cam.aspect = W / H;
  T3.cam.fov = portrait ? 36 : 30;
  T3.cam.position.set(look.x, look.y + dist * 0.82, look.z + dist * 0.57);
  T3.cam.lookAt(look);
  T3.cam.updateProjectionMatrix();
  t3Sky(look);
  t3Fade(you);
  // Banners wave; the portal swirls.
  const t = tfxOn() ? TW.t : 0,
    wind = TW.wind || 1;
  const hero = allC().find(c => c.hero);
  T3.banners.forEach((m, j) => {
    m.material.color.set((hero && hero.col) || '#b0403a');
    const p = m.geometry.attributes.position,
      b = m.userData.base;
    for (let i = 0; i < p.count; i++) {
      const x = b[i * 3] + 0.25;
      p.array[i * 3 + 2] = Math.sin(t * 4 * wind + x * 6 + j) * 0.06 * x * 2 * wind;
    }
    p.needsUpdate = true;
  });
  T3.portal.disc.rotation.z = -t * 0.8;
  T3.portal.plight.intensity = 5 + Math.sin(t * 2) * 1.5;
  T3.ren.render(T3.scene, T3.cam);
  t3Verify();
  t3Overlay(W, H);
}
// Light, sky and fog by the hour and the weather; lamps and windows after dark.
function t3Sky(look) {
  const wq = wxNow(),
    ph = wq.phase,
    wet = ['rain', 'storm', 'snow', 'fog'].includes(wq.k),
    dark = { night: 1, dusk: 0.55, dawn: 0.4, day: 0 }[ph] || 0;
  T3.dark = dark;
  const sky = new THREE.Color(
      ph === 'night' ? 0x141a30 : ph === 'dusk' ? 0x6a4a6a : ph === 'dawn' ? 0xc8a088 : 0x9fc0dc,
    ),
    sunCol =
      ph === 'night' ? 0x8aa0ff : ph === 'dusk' ? 0xff9a5a : ph === 'dawn' ? 0xffc89a : 0xffe6c0;
  if (wet) sky.lerp(new THREE.Color(0x7a8088), ph === 'night' ? 0.15 : 0.55);
  T3.scene.background = sky;
  T3.scene.fog.color = sky;
  T3.scene.fog.near = wq.k === 'fog' ? 8 : 24;
  T3.scene.fog.far = wq.k === 'fog' ? 30 : 58;
  T3.sun.color.set(sunCol);
  T3.sun.intensity = (ph === 'night' ? 0.55 : ph === 'day' ? 2.6 : 1.5) * (wet ? 0.55 : 1);
  T3.hemi.intensity = ph === 'night' ? 0.45 : wet ? 1.0 : 1.15;
  T3.hemi.color.set(ph === 'night' ? 0x4a5a9a : 0xdfe8ff);
  // The sun (or moon) sits up and to the left, so shadows fall down and to the right.
  T3.sun.position.set(look.x - 10, 22, look.z + 6);
  T3.sun.target.position.copy(look);
  // Lanterns, the nearest lamps' light, and lit windows.
  T3.lanternMat.color.set(dark ? 0xffd08a : 0x8a7a5a);
  const near = TLAMPS.map(([x, y], i) => ({ i, d: Math.hypot(x * T3S - look.x, y * T3S - look.z) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, T3.lamps.length);
  near.forEach(({ i }, j) => {
    const [x, y] = TLAMPS[i],
      l = T3.lamps[j],
      fl = (TW.flick && TW.flick[i]) || 1;
    l.position.set(x * T3S, 1.35, y * T3S);
    l.intensity = dark * 9 * fl;
  });
  T3.glows.forEach(m => (m.opacity = dark * 0.95));
  // Fireflies on clear nights.
  const fp = T3.flies.geometry.attributes.position,
    on = dark > 0.5 && !wet && tfxOn();
  T3.flies.visible = on;
  if (on) {
    const t = TW.t;
    TTREES.forEach(([tx, ty], i) => {
      for (let j = 0; j < 2; j++) {
        const p = i * 3.1 + j * 5.3,
          n = (i * 2 + j) * 3;
        fp.array[n] = (tx + Math.sin(t * 0.35 + p) * 50) * T3S;
        fp.array[n + 1] = 0.5 + Math.sin(t * 0.9 + p) * 0.3;
        fp.array[n + 2] = (ty + Math.cos(t * 0.3 + p * 1.7) * 40) * T3S;
      }
    });
    fp.needsUpdate = true;
  }
}
// Buildings and trees between the camera and your champion turn see-through, so you never
// lose sight of them.
function t3Fade(you) {
  const fade = (g, hide) =>
    g.children.forEach(o => {
      if (!o.isMesh || !o.material || o.material.isMeshBasicMaterial) return;
      const want = hide ? 0.28 : 1;
      if (o.material.opacity === want) return;
      o.material.transparent = hide;
      o.material.opacity = want;
      o.material.needsUpdate = true;
    });
  (T3.builds ? T3.builds.children : []).forEach(g => {
    const q = g.userData.q;
    if (!q || q.empty) return;
    const hide =
      you.x > q.x - 20 && you.x < q.x + q.w + 20 && you.y < q.y + q.h / 2 && you.y > q.y - 170;
    fade(g, hide);
  });
}
// Names, speech bubbles, the tap marker, rain and a soft vignette, drawn over the 3D view.
function t3Overlay(W, H) {
  const cv = document.getElementById('tcv');
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const g = cv.getContext('2d'),
    v = new THREE.Vector3(),
    scr = (x, y, z) => {
      v.set(x, y, z).project(T3.cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 };
    };
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  T3.scr = [];
  TW.men.forEach(m => {
    const p = scr(m.x * T3S, 1.25, m.y * T3S);
    if (!p.ok || p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) return;
    T3.scr.push({ m, ...p, foot: scr(m.x * T3S, 0, m.y * T3S) });
    g.font = '600 10px system-ui, sans-serif';
    const label = (m.c.hero ? m.c.crest + ' ' : '') + m.c.name;
    g.strokeStyle = 'rgba(0,0,0,.65)';
    g.lineWidth = 3;
    g.strokeText(label, p.x, p.y - 8);
    g.fillStyle = m.mine ? '#ffe9a8' : '#fff';
    g.fillText(label, p.x, p.y - 8);
    if (m.say) {
      const a = Math.min(1, Math.max(0, (2.5 - m.say.t) / 0.15)),
        s = 0.6 + 0.4 * a;
      g.save();
      g.translate(p.x + 18, p.y - 30);
      g.scale(s, s);
      g.fillStyle = 'rgba(255,250,238,.95)';
      g.strokeStyle = 'rgba(60,40,20,.45)';
      g.lineWidth = 1.2;
      rrect(g, -14, -12, 28, 22, 9);
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-8, 9);
      g.lineTo(-13, 16);
      g.lineTo(-2, 9);
      g.closePath();
      g.fill();
      g.font = '15px ' + EMOJI_FONT;
      g.fillStyle = '#000';
      g.fillText(m.say.s, 0, -1);
      g.restore();
    }
  });
  // Empty plots are labelled, so you can find room to build.
  TW.places.forEach(q => {
    if (!q.empty) return;
    const p = scr((q.x + q.w / 2) * T3S, 0.1, (q.y + q.h / 2) * T3S);
    if (!p.ok) return;
    g.font = '600 12px system-ui, sans-serif';
    g.fillStyle = 'rgba(255,245,220,.75)';
    g.strokeStyle = 'rgba(40,30,20,.5)';
    g.lineWidth = 3;
    g.strokeText('Empty plot', p.x, p.y);
    g.fillText('Empty plot', p.x, p.y);
  });
  if (TW.tap && TW.tap.t > 0) {
    const p = scr(TW.tap.x * T3S, 0, TW.tap.y * T3S),
      k = TW.tap.t * 2;
    g.strokeStyle = `rgba(255,211,77,${k})`;
    g.lineWidth = 2;
    g.beginPath();
    g.ellipse(p.x, p.y, 18 - (1 - k) * 8, (18 - (1 - k) * 8) * 0.5, 0, 0, 7);
    g.stroke();
  }
  const wq = wxNow();
  if (['rain', 'storm', 'snow'].includes(wq.k) && tfxOn()) {
    const n = wq.k === 'storm' ? 160 : 100,
      snow = wq.k === 'snow';
    g.strokeStyle = 'rgba(200,215,255,.45)';
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const sx = (i * 97.3 + TW.t * (snow ? 20 : 80)) % W,
        sy = (i * 53.7 + TW.t * (snow ? 50 : 600)) % H;
      g.beginPath();
      if (snow) {
        g.arc(sx, sy, 1.6, 0, 7);
        g.fill();
      } else {
        g.moveTo(sx, sy);
        g.lineTo(sx - 4, sy + 14);
        g.stroke();
      }
    }
  }
  tfxVignette(g, 0, 0, W, H);
}
// A tap on the screen as a town position: on a champion, a building, or the ground.
function t3Pick(px, py) {
  const W = T3.ren.domElement.clientWidth,
    H = T3.ren.domElement.clientHeight;
  const who = (T3.scr || [])
    .filter(s => !s.m.mine)
    .map(s => ({
      s,
      d: Math.min(
        Math.hypot(s.x - px, s.y - py - 10),
        Math.hypot(s.foot.x - px, s.foot.y - py - 12),
      ),
    }))
    .sort((a, b) => a.d - b.d)[0];
  if (who && who.d < 26) return { x: who.s.m.x, y: who.s.m.y };
  const ray = new THREE.Raycaster();
  ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), T3.cam);
  const hit =
    T3.builds && ray.intersectObjects(T3.builds.children, true).find(h => h.object.isMesh);
  if (hit) {
    let o = hit.object;
    while (o && !o.userData.q) o = o.parent;
    if (o) {
      const q = o.userData.q;
      return { x: q.x + q.w / 2, y: q.y + q.h / 2 };
    }
  }
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
  return { x: p.x / T3S, y: p.z / T3S };
}
