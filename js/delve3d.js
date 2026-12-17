// The dungeons in 3D, in the style of an action RPG. Battles, paths, fog and orders stay in
// raid.js and delve.js: this file builds the level in 3D from the same grid (walls, floors,
// doors, chests, pillars and torches, or the goblin-held town on level 1) and draws the
// champions and monsters as animated figures. Unexplored halls stay black and remembered ones
// dim through a fog-of-war texture every surface reads. Rings, orders and range previews are
// painted on a canvas laid on the floor; health bars, damage numbers and spell effects are
// drawn over the screen. Defense battles, and battles that play themselves, stay 2D.

let D3 = null;
const D3WALL = 1.2; // wall height, in 3D units (48 level units)
const d3Want = () =>
  !!R && (R.ex || R.mode === 'defense') && !R.auto && t3Want() && !!T3 && T3.ready;
// Town defenses have no fog of war: everything there is in sight.
const d3Vis = o => !R.fog || delveVis(o),
  d3Seen = o => !R.fog || delveSeen(o);

// ---------- materials ----------
function d3Tex(name, rep = 1) {
  const key = name + rep;
  T3.dtex = T3.dtex || {};
  if (T3.dtex[key]) return T3.dtex[key];
  const t = new THREE.TextureLoader().load(A3D.tex['Textures/' + name + '.png']);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  t.repeat.set(rep, rep);
  return (T3.dtex[key] = t);
}
// A material that reads the fog of war: black where the party has never been, dim where it has
// been, full where it can see. Walls also open a hole around the leader on the camera's side,
// so a wall in front never hides the party.
function d3Fogged(base, cut) {
  const m = base.clone();
  m.onBeforeCompile = sh => {
    sh.uniforms.uFog = { value: D3.fog.tex };
    sh.uniforms.uFogInfo = { value: D3.fog.info };
    sh.uniforms.uLead = { value: D3.fog.lead };
    sh.vertexShader =
      'varying vec3 vFogW;\n' +
      sh.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvFogW = (modelMatrix * vec4(transformed, 1.0)).xyz;',
      );
    sh.fragmentShader =
      'uniform sampler2D uFog;\nuniform vec4 uFogInfo;\nuniform vec3 uLead;\nvarying vec3 vFogW;\n' +
      sh.fragmentShader.replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        ${
          cut
            ? `vec2 dl = vFogW.xz - uLead.xz;
        if (vFogW.y > 0.08 && dl.y > -0.2 && length(vec2(dl.x, dl.y * 0.75)) < 2.1) {
          if (length(vec2(dl.x, dl.y * 0.75)) < 1.7 || mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;
        }`
            : ''
        }
        vec4 fs = texture2D(uFog, vec2(vFogW.x / (uFogInfo.z * uFogInfo.x), vFogW.z / (uFogInfo.z * uFogInfo.y)));
        gl_FragColor.rgb *= fs.r * mix(uFogInfo.w, 1.0, fs.g);`,
      );
  };
  m.customProgramCacheKey = () => 'fog' + (cut ? 'cut' : '');
  return m;
}
// Every mesh in a group, fogged.
function d3FogAll(g, cut) {
  g.traverse(o => {
    if (o.isMesh) o.material = d3Fogged(o.material, cut);
  });
  return g;
}

// ---------- building the level ----------
function d3Build() {
  d3Dispose();
  const m = R.map,
    field = R.mode === 'defense',
    F = R.fog || { cols: 1, rows: 1 },
    town = !m.grid,
    scene = new THREE.Scene(),
    data = new Uint8Array(F.cols * F.rows * 4),
    tex = new THREE.DataTexture(data, F.cols, F.rows, THREE.RGBAFormat),
    [un, mem] = town ? DELVE.townDark : DELVE.dark;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  D3 = {
    R,
    town,
    scene,
    cam: new THREE.PerspectiveCamera(36, 1, 0.5, 90),
    figs: new Map(),
    look: null,
    clock: 0,
    fog: {
      data,
      tex,
      // cols, rows, cell size, how bright a remembered place stays
      info: new THREE.Vector4(
        F.cols,
        F.rows,
        field ? Math.max(m.w, m.h) * T3S : DCELL * T3S,
        1 - mem,
      ),
      lead: new THREE.Vector3(),
      unseen: 1 - un,
      at: -1,
    },
    torches: [],
    doors: [],
    chests: [],
    fires: [],
    banners: [],
  };
  scene.background = new THREE.Color(town ? 0x0c0e16 : 0x050406);
  // Light: a dim ambient, a lantern carried with the party (casting shadows), torches near
  // the party, and the glow of spells.
  D3.hemi = new THREE.HemisphereLight(town ? 0x6a7ab0 : 0x5a5f80, 0x20160e, town ? 0.9 : 0.55);
  D3.lamp = new THREE.PointLight(0xffd6a0, 12, (DELVE.light * T3S * 1.8) / (town ? 0.8 : 1), 1.4);
  D3.spot = new THREE.SpotLight(0xffe6c8, 26, 22, 0.75, 0.7, 1.2);
  D3.spot.castShadow = true;
  D3.spot.shadow.mapSize.set(1024, 1024);
  D3.spot.shadow.bias = -0.0008;
  D3.spot.shadow.normalBias = 0.03;
  scene.add(D3.hemi, D3.lamp, D3.spot, D3.spot.target);
  D3.lights = [];
  for (let i = 0; i < 8; i++) {
    const l = new THREE.PointLight(0xff9a40, 0, 6, 1.5);
    scene.add(l);
    D3.lights.push(l);
  }
  D3.sparks = [];
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0x9ab8ff, 0, 4, 1.6);
    scene.add(l);
    D3.sparks.push(l);
  }
  if (field) {
    // Defenses are fought in daylight, under the town's sky.
    scene.background = new THREE.Color(0x8aa0b8);
    D3.hemi.color.set(0xdfe8ff);
    D3.hemi.groundColor.set(0x4a3c2c);
    D3.hemi.intensity = 1.5;
    D3.sun = new THREE.DirectionalLight(0xffe6c0, 1.8);
    D3.sun.castShadow = true;
    D3.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(D3.sun.shadow.camera, {
      left: -12,
      right: 12,
      top: 12,
      bottom: -12,
      near: 1,
      far: 50,
    });
    D3.sun.shadow.bias = -0.0006;
    D3.sun.shadow.normalBias = 0.02;
    D3.spot.visible = false;
    scene.add(D3.sun, D3.sun.target);
    d3Field();
  } else if (town) d3Town();
  else d3Halls();
  d3Props();
  // The floor canvas for rings, orders and range previews.
  const dc = document.createElement('canvas');
  dc.width = dc.height = 1024;
  const dt = new THREE.CanvasTexture(dc);
  dt.colorSpace = THREE.SRGBColorSpace;
  D3.decal = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: dt,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  D3.decal.rotation.x = -Math.PI / 2;
  D3.decal.renderOrder = 2;
  D3.decalCv = dc;
  scene.add(D3.decal);
  d3FogUpdate(true);
}
function d3Dispose() {
  if (T3 && T3.ren.domElement.closest('#raid')) T3.ren.domElement.remove();
  if (!D3) return;
  D3.scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material)
      (Array.isArray(o.material) ? o.material : [o.material]).forEach(x => x.dispose());
  });
  D3.fog.tex.dispose();
  D3 = null;
}
// Stone halls: a floor quad on every walkable cell, and walls on every solid cell beside one,
// with faces only where they can be seen. Texture coordinates follow the level, so the stone
// runs on across cells.
function d3Halls() {
  const m = R.map,
    C = m.cols,
    S3 = DCELL * T3S,
    pillar = new Set(m.pillars.map(p => Math.floor(p.y / DCELL) * C + Math.floor(p.x / DCELL))),
    open = (c, r) =>
      c >= 0 && r >= 0 && c < C && r < m.rows && (!!m.grid[r * C + c] || pillar.has(r * C + c)),
    wallAt = (c, r) => {
      if (c < 0 || r < 0 || c >= C || r >= m.rows || open(c, r)) return false;
      for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) if (open(c + dc, r + dr)) return true;
      return false;
    };
  const floor = { p: [], n: [], u: [] },
    wall = { p: [], n: [], u: [] },
    top = { p: [], n: [], u: [] },
    quad = (b, pts, n, uvs) => {
      [0, 1, 2, 0, 2, 3].forEach(i => {
        b.p.push(...pts[i]);
        b.n.push(...n);
        b.u.push(...uvs[i]);
      });
    };
  for (let r = 0; r < m.rows; r++)
    for (let c = 0; c < C; c++) {
      const x0 = c * S3,
        z0 = r * S3,
        x1 = x0 + S3,
        z1 = z0 + S3;
      if (open(c, r))
        quad(
          floor,
          [
            [x0, 0, z0],
            [x0, 0, z1],
            [x1, 0, z1],
            [x1, 0, z0],
          ],
          [0, 1, 0],
          [
            [x0 / 1.5, z0 / 1.5],
            [x0 / 1.5, z1 / 1.5],
            [x1 / 1.5, z1 / 1.5],
            [x1 / 1.5, z0 / 1.5],
          ],
        );
      else if (wallAt(c, r)) {
        const H = D3WALL,
          v = H / 1.2;
        quad(
          top,
          [
            [x0, H, z0],
            [x0, H, z1],
            [x1, H, z1],
            [x1, H, z0],
          ],
          [0, 1, 0],
          [
            [0, 0],
            [0, 1],
            [1, 1],
            [1, 0],
          ],
        );
        // A face toward each side that is not wall.
        if (!wallAt(c, r + 1))
          quad(
            wall,
            [
              [x0, H, z1],
              [x0, 0, z1],
              [x1, 0, z1],
              [x1, H, z1],
            ],
            [0, 0, 1],
            [
              [x0 / 1.2, v],
              [x0 / 1.2, 0],
              [x1 / 1.2, 0],
              [x1 / 1.2, v],
            ],
          );
        if (!wallAt(c, r - 1))
          quad(
            wall,
            [
              [x1, H, z0],
              [x1, 0, z0],
              [x0, 0, z0],
              [x0, H, z0],
            ],
            [0, 0, -1],
            [
              [x1 / 1.2, v],
              [x1 / 1.2, 0],
              [x0 / 1.2, 0],
              [x0 / 1.2, v],
            ],
          );
        if (!wallAt(c + 1, r))
          quad(
            wall,
            [
              [x1, H, z1],
              [x1, 0, z1],
              [x1, 0, z0],
              [x1, H, z0],
            ],
            [1, 0, 0],
            [
              [z1 / 1.2, v],
              [z1 / 1.2, 0],
              [z0 / 1.2, 0],
              [z0 / 1.2, v],
            ],
          );
        if (!wallAt(c - 1, r))
          quad(
            wall,
            [
              [x0, H, z0],
              [x0, 0, z0],
              [x0, 0, z1],
              [x0, H, z1],
            ],
            [-1, 0, 0],
            [
              [z0 / 1.2, v],
              [z0 / 1.2, 0],
              [z1 / 1.2, 0],
              [z1 / 1.2, v],
            ],
          );
      }
    }
  const mesh = (b, mat, cut) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
    const o = new THREE.Mesh(g, d3Fogged(mat, cut));
    o.receiveShadow = true;
    o.castShadow = b !== floor;
    D3.scene.add(o);
    return o;
  };
  mesh(
    floor,
    new THREE.MeshLambertMaterial({ map: d3Tex('cobblestoneAlternative'), color: 0x8a8278 }),
  );
  mesh(wall, new THREE.MeshLambertMaterial({ map: d3Tex('cobblestone'), color: 0x9a8e80 }), true);
  mesh(top, new THREE.MeshLambertMaterial({ color: 0x2b2622 }), true);
  // Steps up to the portal in the entrance hall.
  const en = m.rooms[0],
    b = t3Batch();
  for (let i = 0; i < 3; i++)
    b.add('floor-steps', (en.x + en.w / 2) * T3S, 0, (en.y + en.h) * T3S - 0.4 - i * 0.5, 2, [
      2.4,
      0.5 + i * 0.5,
      0.5,
    ]);
  // Pillars, and broken stone on the floors.
  m.pillars.forEach(p => b.add('column', p.x * T3S, 0, p.y * T3S, 0, [3.4, 1.35, 3.4]));
  m.rubble.forEach(
    (r, i) => i % 3 || b.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.35 + r.s * 0.06),
  );
  D3.scene.add(d3FogAll(b.done()));
}
// Level 1: the goblin-held town at night. The ground is the 2D painting (road, plazas, burnt
// earth) laid flat; the houses are roofless ruins, the town hall still stands.
function d3Town() {
  const m = R.map,
    cv = document.createElement('canvas');
  cv.width = Math.round(m.w / 2);
  cv.height = Math.round(m.h / 2);
  const g = cv.getContext('2d');
  g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  raidGround(g, 0, 0, m.w, m.h, () => true);
  m.houses.forEach(h => {
    g.save();
    g.translate(h.x, h.y);
    g.rotate(h.rot);
    g.fillStyle = '#241d18';
    g.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
    g.restore();
  });
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, T3.ren.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S, m.h * T3S),
    d3Fogged(new THREE.MeshLambertMaterial({ map: tex })),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((m.w * T3S) / 2, 0, (m.h * T3S) / 2);
  ground.receiveShadow = true;
  D3.scene.add(ground);
  // Dark heath beyond the town's edge, so the view never ends in a black void.
  const heath = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S * 4, m.h * T3S * 3),
    new THREE.MeshBasicMaterial({ color: 0x241c15 }),
  );
  heath.rotation.x = -Math.PI / 2;
  heath.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  D3.scene.add(heath);
  // Ruined houses: broken stone walls of uneven height, a charred beam or two.
  const rnd = raidRng(99),
    wm = new THREE.MeshLambertMaterial({ map: d3Tex('cobblestone'), color: 0x7a7068 }),
    bm = new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0x3a2a20 }),
    ruins = new THREE.Group();
  m.houses.forEach(h => {
    const hg = new THREE.Group(),
      w = h.w * T3S,
      d = h.h * T3S,
      seg = 0.5;
    [
      [0, -d / 2, w, 0],
      [0, d / 2, w, 0],
      [-w / 2, 0, d, 1],
      [w / 2, 0, d, 1],
    ].forEach(([x, z, len, side]) => {
      for (let t = -len / 2; t < len / 2 - 0.01; t += seg) {
        const ht = rnd() < 0.25 ? 0 : 0.15 + rnd() * 0.85 * (1 - h.br * 0.5);
        if (!ht) continue;
        const l = Math.min(seg, len / 2 - t),
          b = new THREE.Mesh(new THREE.BoxGeometry(side ? 0.16 : l, ht, side ? l : 0.16), wm);
        b.position.set(side ? x : t + l / 2, ht / 2, side ? t + l / 2 : z);
        b.castShadow = b.receiveShadow = true;
        hg.add(b);
      }
    });
    for (let i = 0; i < 2; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.08, 0.1), bm);
      b.position.set(0, 0.25 + i * 0.3, (i - 0.5) * d * 0.4);
      b.rotation.set(0.2, 0.3 * (i - 0.5), 0.35 * (i ? 1 : -1));
      b.castShadow = true;
      hg.add(b);
    }
    hg.position.set(h.x * T3S, 0, h.y * T3S);
    hg.rotation.y = -h.rot;
    ruins.add(hg);
  });
  D3.scene.add(d3FogAll(ruins));
  // The town hall at the north end, and the town wall with its broken gate at the south.
  const th = m.camps[m.camps.length - 1],
    b = t3Batch(),
    hx = th.x * T3S,
    hz = (th.y - 175) * T3S;
  for (let i = 0; i < 6; i++)
    for (let z = 0; z < 2; z++) {
      const x = hx + (i - 2.5) * 1.08,
        zz = hz + (z - 0.5) * 1.37;
      b.add(
        z && i === 2 ? 'wall-door' : z && i % 2 ? 'wall-window' : 'wall',
        x,
        0,
        zz,
        z ? 2 : 0,
        [1.08, 1.2, 1.37],
      );
      b.add('roof-high-side', x, 1.2, zz, z ? 1 : 3, [1.08, 1, 1.37], '#5a3a2a');
    }
  const W = RAID.w * T3S,
    Z = (RAID.h - 21) * T3S;
  for (let x = 0.5; x < W; x += 1)
    if (Math.abs(x - W / 2) > 1.6)
      b.add(
        Math.abs(x - W / 2) < 2.6 ? 'wall-fortified-half' : 'wall-fortified',
        x,
        0,
        Z,
        2,
        [1, 0.9, 0.6],
      );
  m.rubble.forEach(
    (r, i) => i % 4 || b.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.3 + r.s * 0.05),
  );
  D3.scene.add(d3FogAll(b.done()));
}
// A town defense: the field between the broken dungeon portal and the town wall. The road
// winds down to the gate; the town's houses stand behind the wall; braziers burn at the gate.
function d3Field() {
  const m = R.map,
    rnd = raidRng(77),
    cv = document.createElement('canvas');
  cv.width = Math.round(m.w / 2);
  cv.height = Math.round(m.h / 2);
  const g = cv.getContext('2d');
  g.setTransform(0.5, 0, 0, 0.5, 0, 0);
  raidGround(g, 0, 0, m.w, m.h, () => true);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, T3.ren.capabilities.getMaxAnisotropy());
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S, m.h * T3S),
    d3Fogged(new THREE.MeshLambertMaterial({ map: tex })),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((m.w * T3S) / 2, 0, (m.h * T3S) / 2);
  ground.receiveShadow = true;
  const heath = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S * 4, m.h * T3S * 3),
    new THREE.MeshBasicMaterial({ color: 0x1c2016 }),
  );
  heath.rotation.x = -Math.PI / 2;
  heath.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  D3.scene.add(ground, heath);
  const b = t3Batch(),
    W = m.w * T3S,
    gt = m.gate,
    gx = gt.x * T3S,
    gz = gt.y * T3S;
  // The town wall, open at the gate, with stone posts either side of it.
  for (let x = 0.5; x < W; x += 1)
    if (Math.abs(x - gx) > 1.6) b.add('wall-fortified', x, 0, gz, 2, [1, 0.9, 0.6]);
  [-1, 1].forEach(sd => b.add('column', gx + sd * 1.6, 0, gz, 0, [1.3, 1.3, 1.3]));
  // The houses behind the wall, roofs in red or slate.
  m.town.forEach(h => {
    const n = Math.max(1, Math.round(h.w / 36)),
      bw = (h.w * T3S) / n,
      bd = (h.h * T3S) / 2,
      tint = h.c < 0.5 ? '#9b4a3a' : '#5c6a8a';
    for (let i = 0; i < n; i++)
      for (let z = 0; z < 2; z++) {
        const x = h.x * T3S + (i - (n - 1) / 2) * bw,
          zz = h.y * T3S + (z - 0.5) * bd;
        b.add(
          z && i === Math.floor(n / 2) ? 'wall-door' : z ? 'wall-window' : 'wall',
          x,
          0,
          zz,
          z ? 2 : 0,
          [bw, 1.1, bd],
        );
        b.add('roof-high-side', x, 1.1, zz, z ? 1 : 3, [bw, 1, bd], tint);
      }
  });
  // The broken portal: a ring of shattered columns round a pool of violet light.
  const p = m.portal,
    px = p.x * T3S,
    pz = p.y * T3S;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.add(
      i % 2 ? 'column-damaged' : 'column',
      px + Math.cos(a) * 2.75,
      0,
      pz + Math.sin(a) * 1.75,
      i,
      [1, 0.7 + (i % 3) * 0.25, 1],
    );
  }
  // Trees along the edges of the field, clear of the road and the portal.
  for (let i = 0; i < 26; i++) {
    const x = rnd() < 0.5 ? 0.6 + rnd() * 3.2 : W - 0.6 - rnd() * 3.2,
      z = 2 + rnd() * (gz - 4);
    if (Math.hypot(x - px, z - pz) < 4.5) continue;
    b.add('tree-large', x, 0, z, Math.floor(rnd() * 4), 0.8 + rnd() * 0.5);
  }
  m.rubble.forEach(
    (r, i) => i % 3 || b.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.25 + r.s * 0.04),
  );
  D3.scene.add(d3FogAll(b.done()));
  const stone = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshLambertMaterial({ color: 0x2a2622 }),
  );
  stone.rotation.x = -Math.PI / 2;
  stone.scale.set(2.75, 1.75, 1);
  stone.position.set(px, 0.01, pz);
  const pool = new THREE.Mesh(
    new THREE.CircleGeometry(1, 40),
    new THREE.MeshBasicMaterial({
      color: 0xa860ff,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.scale.set(2.2, 1.4, 1);
  pool.position.set(px, 0.02, pz);
  const swirl = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.9, 5, 1),
    new THREE.MeshBasicMaterial({
      color: 0xe0b0ff,
      transparent: true,
      opacity: 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  swirl.rotation.x = -Math.PI / 2;
  swirl.position.set(px, 0.03, pz);
  const glow = new THREE.PointLight(0xb070ff, 14, 9, 1.4);
  glow.position.set(px, 1.2, pz);
  D3.scene.add(stone, pool, swirl, glow);
  D3.portal = { pool, swirl, glow };
  // Braziers at the gate and along the wall (they burn through the whole fight).
  D3.extraFires = [-1.2, 1.2, -6, 6].map((o, i) => ({
    x: gt.x + o * 40,
    y: gt.y - 34,
    p: i * 1.7,
    camp: -1,
  }));
}
// Doors, chests, torches and fires, which change as the level is explored.
function d3Props() {
  const m = R.map,
    planks = new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0x9a7a58 }),
    iron = new THREE.MeshLambertMaterial({ color: 0x3a3a40 }),
    gold = new THREE.MeshLambertMaterial({ color: 0xc9a227, emissive: 0x3a2a00 });
  (m.doors || []).forEach(d => {
    // A wooden door hung on one side, swinging back when it opens.
    const hinge = new THREE.Group(),
      leaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.05, 0.12), d3Fogged(planks)),
      w = DCELL * 2 * T3S;
    leaf.position.set(w / 2, 0.525, 0);
    [0.25, 0.8].forEach(y => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.14), d3Fogged(iron));
      band.position.set(w / 2, y, 0);
      hinge.add(band);
    });
    leaf.castShadow = true;
    hinge.add(leaf);
    const g = new THREE.Group();
    g.add(hinge);
    hinge.position.x = -w / 2;
    g.position.set(d.x * T3S, 0, d.y * T3S);
    if (d.vert) g.rotation.y = Math.PI / 2;
    D3.scene.add(g);
    D3.doors.push({ d, hinge, a: d.open ? 1 : 0 });
  });
  (m.chests || []).forEach(c => {
    const g = new THREE.Group(),
      body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.4), d3Fogged(planks)),
      lid = new THREE.Group(),
      top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.42), d3Fogged(planks)),
      band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.44), d3Fogged(gold)),
      lock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), d3Fogged(gold));
    body.position.y = 0.16;
    body.castShadow = true;
    band.position.y = 0.3;
    top.position.set(0, 0.07, 0.21);
    lid.add(top);
    lid.position.set(0, 0.32, -0.21);
    lock.position.set(0, 0.28, 0.21);
    g.add(body, band, lid, lock);
    g.position.set(c.x * T3S, 0, c.y * T3S);
    D3.scene.add(g);
    D3.chests.push({ c, lid, lock, a: c.open ? 1 : 0 });
  });
  // Flames: on a torch on the wall underground, on the ground among the ruins in the town.
  const flame = d3Flame();
  m.fires.concat(D3.extraFires || []).forEach(f => {
    const g = new THREE.Group(),
      s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: flame,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
    if (D3.town) {
      s.scale.set(0.7, 0.9, 1);
      s.position.y = 0.4;
      const logs = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.6, 5),
        new THREE.MeshLambertMaterial({ color: 0x2a1a10 }),
      );
      logs.rotation.z = Math.PI / 2;
      logs.position.y = 0.05;
      g.add(logs);
      g.position.set(f.x * T3S, 0, f.y * T3S);
    } else {
      const stick = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.32, 0.06),
        d3Fogged(new THREE.MeshLambertMaterial({ color: 0x4a3a2a })),
      );
      stick.position.set(0, 0.8, 0.05);
      stick.rotation.x = 0.35;
      s.scale.set(0.38, 0.5, 1);
      s.position.set(0, 1.05, 0.12);
      g.add(stick);
      g.position.set(f.x * T3S, 0, f.y * T3S + 0.02);
    }
    g.add(s);
    D3.scene.add(g);
    D3.fires.push({ f, g, s });
  });
}
// A soft flame, drawn once.
function d3Flame() {
  if (T3.flame) return T3.flame;
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 48;
  const g = c.getContext('2d'),
    gr = g.createRadialGradient(16, 32, 1, 16, 30, 20);
  gr.addColorStop(0, 'rgba(255,240,180,1)');
  gr.addColorStop(0.35, 'rgba(255,170,60,.9)');
  gr.addColorStop(1, 'rgba(255,60,10,0)');
  g.fillStyle = gr;
  g.beginPath();
  g.ellipse(16, 30, 12, 18, 0, 0, 7);
  g.fill();
  T3.flame = new THREE.CanvasTexture(c);
  T3.flame.colorSpace = THREE.SRGBColorSpace;
  return T3.flame;
}
// The fog texture from R.fog: red channel for seen, green for in sight now.
function d3FogUpdate(force) {
  const F = R.fog,
    f = D3.fog;
  if (!F) {
    // No fog of war: one cell, fully lit.
    if (force) {
      f.data.fill(255);
      f.tex.needsUpdate = true;
    }
    return;
  }
  if (!force && f.at === F.t) return;
  f.at = F.t;
  const a = f.data,
    un = Math.round(f.unseen * 255);
  for (let i = 0; i < F.seen.length; i++) {
    a[i * 4] = F.seen[i] ? 255 : un;
    a[i * 4 + 1] = F.vis[i] ? 255 : 0;
    a[i * 4 + 3] = 255;
  }
  f.tex.needsUpdate = true;
}

// ---------- figures ----------
// Monsters: goblins and orcs in the green of the pack's zombie skin, skeletons in bone,
// wraiths from its shadow creature, and wolves made of simple shapes (the pack has no animals).
const D3MON = {
  Goblins: { body: 'small', skin: 'zombie-masculine', s: 0.31, tint: [0.8, 1.15, 0.55] },
  Orcs: { body: 'large', skin: 'zombie-masculine', s: 0.47, tint: [0.62, 0.85, 0.48] },
  Skeletons: { body: 'medium', skin: 'zombie-feminine', s: 0.4, bone: 1 },
  Wraiths: { body: 'feminine', skin: 'shadow-creature', s: 0.42, ghost: 1 },
  Wolves: { wolf: 1 },
};
function d3MonSkin(t) {
  const key = 'mon' + t.skin + (t.tint || '') + (t.bone ? 'b' : '');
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
      a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const l = (a[i] + a[i + 1] + a[i + 2]) / 3;
      if (t.bone) {
        a[i] = Math.min(255, l * 0.9 + 70);
        a[i + 1] = Math.min(255, l * 0.85 + 62);
        a[i + 2] = Math.min(255, l * 0.7 + 48);
      } else if (t.tint) for (let k = 0; k < 3; k++) a[i + k] = Math.min(255, a[i + k] * t.tint[k]);
    }
    g.putImageData(d, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = A3D.skins[t.skin];
  return (T3.skins[key] = new THREE.MeshLambertMaterial({ map: tex }));
}
// A wolf: body, head, snout, ears, four legs and a tail, which trot when it runs.
function d3Wolf(boss) {
  const col = boss ? 0x55575e : 0x8b8d96,
    mat = new THREE.MeshLambertMaterial({ color: col }),
    dark = new THREE.MeshLambertMaterial({ color: 0x3a3a40 }),
    g = new THREE.Group(),
    box = (w, h, d, x, y, z, m = mat) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z);
      b.castShadow = true;
      return b;
    };
  g.add(box(0.3, 0.28, 0.7, 0, 0.42, 0));
  g.add(box(0.26, 0.24, 0.28, 0, 0.56, 0.42));
  g.add(box(0.14, 0.12, 0.2, 0, 0.5, 0.62, dark));
  [-0.08, 0.08].forEach(x => {
    const e = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 4), mat);
    e.position.set(x, 0.72, 0.38);
    g.add(e);
  });
  const legs = [];
  [
    [-0.1, 0.25],
    [0.1, 0.25],
    [-0.1, -0.25],
    [0.1, -0.25],
  ].forEach(([x, z]) => {
    const p = new THREE.Group();
    p.position.set(x, 0.38, z);
    p.add(box(0.08, 0.38, 0.08, 0, -0.19, 0, dark));
    g.add(p);
    legs.push(p);
  });
  const tail = box(0.07, 0.07, 0.34, 0, 0.5, -0.48);
  tail.rotation.x = -0.6;
  g.add(tail);
  g.userData.legs = legs;
  g.userData.mats = [mat, dark];
  return g;
}
function d3MakeFig(o, mon) {
  const t = mon ? D3MON[R.mode === 'raid' ? 'Goblins' : R.mon] || D3MON.Goblins : null,
    g = new THREE.Group(),
    f = { g, mon, t, px: o.x, py: o.y, yaw: 0, cur: '', lg: o.lgAt, dead: false };
  if (t && t.wolf) {
    f.wolf = d3Wolf(o.boss);
    f.mats = f.wolf.userData.mats;
    g.add(f.wolf);
    g.scale.setScalar(o.boss ? 1.5 : 1);
  } else if (!mon && t3CustomOf(o.c)) {
    // A champion with a model of their own.
    const pp = t3Puppet(o.c, t3CustomOf(o.c));
    f.o = pp.o;
    f.mats = [pp.mat];
    f.mixer = pp.mixer;
    f.act = pp.act;
    f.act.idle.play();
    f.cur = 'idle';
    g.add(pp.o);
  } else {
    const body = mon ? t.body : t3Body(o.c),
      m = THREE.cloneSkinned(T3.chars[body]),
      mat = (mon ? d3MonSkin(t) : t3Skin(o.c, body)).clone();
    if (t && t.ghost) {
      mat.transparent = true;
      mat.opacity = 0.78;
      mat.emissive = new THREE.Color(0x1a2a55);
    }
    m.traverse(x => {
      if (x.isMesh) {
        x.material = mat;
        x.castShadow = !(t && t.ghost);
        x.frustumCulled = false;
      }
    });
    m.scale.setScalar((mon ? t.s : 0.42) * (o.boss ? 1.5 : 1));
    f.o = m;
    f.mats = [mat];
    f.mixer = new THREE.AnimationMixer(m);
    f.act = {};
    ['idle', 'walk', 'run', 'attack', 'shoot', 'death'].forEach(k => {
      const a = f.mixer.clipAction(T3.clips[k]);
      if (k === 'attack' || k === 'shoot' || k === 'death') {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      f.act[k] = a;
    });
    f.act.idle.play();
    f.cur = 'idle';
    f.mixer.setTime(Math.random() * 2);
    g.add(m);
    if (o.boss) {
      // A crown of gold over the boss.
      const crown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.13, 0.12, 6, 1, true),
        new THREE.MeshLambertMaterial({
          color: 0xc9a227,
          emissive: 0x4a3400,
          side: THREE.DoubleSide,
        }),
      );
      crown.position.y = t.s * 1.5 * 3.9;
      g.add(crown);
    }
  }
  // A ring under champions, in their role's colour (the hero's own colour for the hero).
  if (!mon) {
    f.ring = new THREE.Mesh(
      new THREE.RingGeometry(0.27, 0.34, 24),
      new THREE.MeshBasicMaterial({
        color: o.c.hero && o.c.col ? o.c.col : RCOL[o.c.role],
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
    );
    f.ring.rotation.x = -Math.PI / 2;
    f.ring.position.y = 0.025;
    g.add(f.ring);
  }
  D3.scene.add(g);
  return f;
}
// Plays animation k on figure f, blending from the last one.
function d3Play(f, k) {
  if (!f.act || f.cur === k) return;
  const a = f.act[k];
  a.reset().fadeIn(0.12).play();
  if (f.act[f.cur]) f.act[f.cur].fadeOut(0.12);
  f.cur = k;
}
// Moves, turns and animates one figure to match unit or monster o.
function d3Pose(o, f, dt, gdt) {
  const dx = o.x - f.px,
    dy = o.y - f.py,
    moved = Math.hypot(dx, dy);
  f.px = o.x;
  f.py = o.y;
  const fo = fxOffset(o, false);
  f.g.position.set((o.x + fo.x) * T3S, 0, (o.y + fo.y) * T3S);
  // Facing: the way it moves, else toward what it last struck.
  if (moved > 0.05 && !o.dead) f.yaw = Math.atan2(dx, dy);
  else if (o.lgAt != null && R.t - o.lgAt < 0.4)
    f.yaw = Math.atan2(Math.cos(o.lgA), Math.sin(o.lgA));
  const body = f.o || f.wolf;
  let d = f.yaw - body.rotation.y;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  body.rotation.y += d * Math.min(1, dt * 14);
  // A short warm flash when struck, not a white-out.
  const k = o.dead ? 0 : Math.max(0, Math.min(1, ((o.hitT || 0) - 0.04) * 6));
  f.mats.forEach(
    m => m.emissive && !(f.t && f.t.ghost) && m.emissive.setRGB(k * 0.42, k * 0.16, k * 0.1),
  );
  if (f.wolf) {
    // Trotting legs; on its side when dead.
    f.trot = (f.trot || 0) + (moved > 0.05 ? gdt * 14 : 0);
    f.wolf.userData.legs.forEach(
      (l, i) => (l.rotation.x = Math.sin(f.trot + (i % 2 ? Math.PI : 0)) * 0.6),
    );
    const lunge = o.lgAt != null && R.t - o.lgAt < 0.25;
    f.wolf.rotation.x = lunge ? -0.25 : 0;
    if (o.dead) {
      f.wolf.rotation.z = Math.min(Math.PI / 2, (f.wolf.rotation.z || 0) + dt * 6);
      f.wolf.position.y = -0.15;
    }
    return;
  }
  if (f.t && f.t.ghost) f.o.position.y = 0.2 + Math.sin(R.t * 2 + o.wob) * 0.06;
  let want;
  if (o.dead) want = 'death';
  else if (o.lgAt != null && o.lgAt !== f.lg) {
    f.lg = o.lgAt;
    f.atkT = 0.45;
    want = !f.mon && (o.beh === 'ranged' || o.beh === 'healer' || o.rw) ? 'shoot' : 'attack';
    if (f.act[want] && f.cur === want) f.act[want].reset().play();
  } else if ((f.atkT -= dt) > 0) want = f.cur;
  else want = moved > 0.05 ? (f.mon ? 'walk' : 'run') : 'idle';
  d3Play(f, want);
  f.mixer.update(gdt);
}
function d3Figures(dt, gdt) {
  const seen = new Set(),
    hv = R.sel && R.pv && R.pv.u === R.sel && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  R.units.forEach(u => {
    seen.add(u);
    let f = D3.figs.get(u);
    if (!f) D3.figs.set(u, (f = d3MakeFig(u, false)));
    d3Pose(u, f, dt, gdt);
    f.ring.visible = !u.dead;
    const fade = u.hid > 0 ? 0.35 : hv && !(rdist(u, R.sel) < hv.r) ? 0.45 : 1;
    f.mats.forEach(m => {
      m.transparent = fade < 1;
      m.opacity = fade;
    });
  });
  R.gobs.forEach(g => {
    if (g.breach) return;
    const show = R.t >= g.spawnAt && d3Vis(g);
    let f = D3.figs.get(g);
    if (!f && !show) return;
    if (!f) D3.figs.set(g, (f = d3MakeFig(g, true)));
    seen.add(g);
    f.g.visible = show && !(g.dead && f.t && f.t.ghost);
    if (show) d3Pose(g, f, dt, gdt);
  });
  // Shadow clones and summoned minions: a dark ghost of a champion.
  R.clones.forEach(k => {
    seen.add(k);
    let f = D3.figs.get(k);
    if (!f) {
      const src = R.units.find(u => u.c) || R.units[0];
      f = d3MakeFig({ ...src, x: k.x, y: k.y }, false);
      f.mats.forEach(m => {
        m.transparent = true;
        m.opacity = 0.55;
        m.color = new THREE.Color(k.minion ? 0x6a8a68 : 0x5a4a8a);
      });
      f.ring.material.color.set(k.minion ? '#9dff9a' : '#b69cff');
      D3.figs.set(k, f);
    }
    d3Pose(k, f, dt, gdt);
  });
  for (const [o, f] of D3.figs)
    if (!seen.has(o)) {
      D3.scene.remove(f.g);
      D3.figs.delete(o);
    }
}

// ---------- every frame ----------
function d3Draw() {
  if (!D3 || D3.R !== R) d3Build();
  const wrap = document.querySelector('#raid .rwrap'),
    cv = T3.ren.domElement,
    W = wrap.clientWidth,
    H = wrap.clientHeight,
    dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.parentNode !== wrap) wrap.prepend(cv);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    T3.ren.setPixelRatio(dpr);
    T3.ren.setSize(W, H, false);
  }
  const now = performance.now() / 1000,
    dt = Math.min(0.05, D3.clock ? now - D3.clock : 0),
    gdt = dt * (R.speed || 0);
  D3.clock = now;
  fxTick(dt);
  // The camera follows the leader (or the party), high and tilted; with a champion's panel
  // open it looks a little further down, keeping the party above the panel.
  const al = R.lead && !R.lead.dead ? [R.lead] : raidAlive().length ? raidAlive() : R.units,
    tx = (al.reduce((a, u) => a + u.x, 0) / al.length) * T3S,
    portrait = H > W,
    dist = portrait ? 17 : 13.5,
    // Not so far south that the bottom of the screen shows the void past the map's edge.
    south = (R.map.rooms ? R.map.rows * DCELL : R.map.h) * T3S - (portrait ? 5.6 : 4.4),
    tz = Math.min(south, (al.reduce((a, u) => a + u.y, 0) / al.length) * T3S + (R.sel ? 2.6 : 0.6)),
    look = D3.look || (D3.look = new THREE.Vector3(tx, 0, tz)),
    k = Math.min(1, dt * 4),
    j = fxJolt();
  look.x += (tx - look.x) * k;
  look.z += (tz - look.z) * k;
  const cam = D3.cam;
  cam.aspect = W / H;
  cam.fov = portrait ? 38 : 32;
  cam.position.set(look.x + j.x * T3S, dist * 0.84, look.z + dist * 0.54 + j.y * T3S);
  cam.lookAt(look.x + j.x * T3S, 0, look.z + j.y * T3S);
  cam.updateProjectionMatrix();
  // Light: the party's lantern, and the nearest torches the party has found.
  const L = al[0],
    lx = L.x * T3S,
    lz = L.y * T3S;
  D3.fog.lead.set(lx, 0, lz);
  d3FogUpdate();
  const fl = 1 + Math.sin(R.t * 7) * 0.04;
  D3.lamp.position.set(lx, 1.7, lz);
  D3.lamp.intensity = 12 * fl;
  if (D3.sun) {
    D3.sun.position.set(lx - 6, 14, lz + 6);
    D3.sun.target.position.set(lx, 0, lz);
  }
  D3.spot.position.set(lx - 2.5, 7, lz + 3.5);
  D3.spot.target.position.set(lx, 0, lz - 0.5);
  const lit = D3.fires
    .filter(o => {
      const f = o.f,
        on =
          (!D3.town || !R.map.camps[f.camp] || !R.map.camps[f.camp].freed) &&
          (d3Seen(f) || d3Seen({ x: f.x, y: f.y + 20 }));
      o.g.visible = on;
      if (on) {
        const s = 1 + Math.sin(R.t * 11 + f.p) * 0.08 + Math.sin(R.t * 23 + f.p) * 0.04;
        o.s.scale.y = (D3.town ? 0.9 : 0.5) * s;
      }
      return on;
    })
    .map(o => ({ o, d: Math.hypot(o.f.x * T3S - lx, o.f.y * T3S - lz) }))
    .sort((a, b) => a.d - b.d);
  D3.lights.forEach((l, i) => {
    const o = lit[i] && lit[i].o;
    if (!o) return (l.intensity = 0);
    l.position.set(o.f.x * T3S, D3.town ? 0.6 : 1.1, o.f.y * T3S + (D3.town ? 0 : 0.35));
    l.intensity = (D3.town ? 9 : 7) * (1 + Math.sin(R.t * 9 + o.f.p) * 0.08);
  });
  // The broken portal pulses and turns.
  if (D3.portal) {
    const pu = 0.5 + Math.sin(R.t * 3) * 0.5;
    D3.portal.pool.material.opacity = 0.55 + pu * 0.35;
    D3.portal.swirl.rotation.z = R.t * 0.8;
    D3.portal.glow.intensity = 10 + pu * 8;
  }
  // Spells light their way.
  const glow = R.fx.filter(f => f.k === 'bolt' || f.k === 'beam' || f.k === 'heal').slice(0, 3);
  D3.sparks.forEach((l, i) => {
    const f = glow[i];
    if (!f) return (l.intensity = 0);
    const p =
      f.k === 'heal'
        ? f
        : f.k === 'beam'
          ? { x: f.x2, y: f.y2 }
          : { x: f.x + (f.x2 - f.x) * (1 - f.t / 0.22), y: f.y + (f.y2 - f.y) * (1 - f.t / 0.22) };
    l.position.set(p.x * T3S, 0.8, p.y * T3S);
    l.color.set(f.k === 'bolt' ? f.col || '#9ab8ff' : '#7dffa8');
    l.intensity = 5;
  });
  // Doors swing, chests open.
  D3.doors.forEach(o => {
    o.a += ((o.d.open ? 1 : 0) - o.a) * Math.min(1, dt * 5);
    o.hinge.rotation.y = -o.a * 1.6;
    o.hinge.parent.visible = delveSeen(o.d);
  });
  D3.chests.forEach(o => {
    o.a += ((o.c.open ? 1 : 0) - o.a) * Math.min(1, dt * 5);
    o.lid.rotation.x = -o.a * 1.9;
    o.lid.parent.visible = delveSeen(o.c);
  });
  d3Figures(dt, gdt);
  d3Decal(look);
  T3.ren.render(D3.scene, cam);
  t3Verify();
  d3Overlay(W, H);
}
// The floor canvas: ability ranges, champions' orders and marks, where the party is headed, and
// rings from taps and spells, painted in level coordinates over the area in view.
function d3Decal(look) {
  const size = 1100,
    cx = look.x / T3S,
    cz = look.z / T3S - 160,
    cv = D3.decalCv,
    x = cv.getContext('2d'),
    k = cv.width / size;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, cv.width, cv.height);
  x.setTransform(k, 0, 0, k, (size / 2 - cx) * k, (size / 2 - cz) * k);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  raidDrawRings(x);
  const hv = R.sel && R.pv && R.pv.u === R.sel && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  R.units.forEach(u => !u.dead && raidUnitMarks(x, u, hv));
  if (R.dest) {
    const { x: tx, y: ty } = R.dest;
    x.strokeStyle = 'rgba(255,233,168,.9)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(tx, ty, 10 + Math.sin(R.t * 4) * 2, 0, 7);
    x.stroke();
    x.fillStyle = 'rgba(255,233,168,.9)';
    x.beginPath();
    x.arc(tx, ty, 3, 0, 7);
    x.fill();
  }
  R.fx.forEach(f => {
    if (f.k !== 'ring') return;
    x.strokeStyle = f.col;
    x.globalAlpha = Math.min(1, f.t * 2);
    x.lineWidth = 3;
    x.beginPath();
    x.arc(f.x, f.y, f.r * (1.2 - f.t), 0, 7);
    x.stroke();
    x.globalAlpha = 1;
  });
  D3.decal.material.map.needsUpdate = true;
  D3.decal.position.set(cx * T3S, 0.02, cz * T3S);
  D3.decal.scale.set(size * T3S, size * T3S, 1);
}
// Over the screen: health bars, the leader's mark, damage numbers, spells in flight, sparks
// and blood, the rally glow and a vignette.
function d3Overlay(W, H) {
  const cv = document.getElementById('rcv'),
    dpr = window.devicePixelRatio || 1;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  const x = cv.getContext('2d'),
    v = new THREE.Vector3(),
    scr = (px, h, py) => {
      v.set(px * T3S, h, py * T3S).project(D3.cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 };
    };
  D3.scr = [];
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  x.clearRect(0, 0, W, H);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const bar = (p, w, f, col) => {
    x.fillStyle = 'rgba(0,0,0,.7)';
    x.fillRect(p.x - w / 2 - 1, p.y - 1, w + 2, 6);
    x.fillStyle = col;
    x.fillRect(p.x - w / 2, p.y, w * Math.max(0, f), 4);
  };
  R.units.forEach(u => {
    const p = scr(u.x, 1.45, u.y);
    D3.scr.push({ o: u, unit: 1, p, foot: scr(u.x, 0, u.y), mid: scr(u.x, 0.7, u.y) });
    if (u.dead || !p.ok) return;
    bar(p, 30, u.hp / u.max, u.hp / u.max > 0.35 ? '#4fd17a' : '#e0402a');
    if (u.sh > 0) {
      x.fillStyle = '#9fc4ff';
      x.fillRect(p.x - 15, p.y - 4, 30 * Math.min(1, u.sh / u.max), 2);
    }
    if (u === R.lead) {
      x.fillStyle = '#ffd34d';
      x.beginPath();
      x.moveTo(p.x, p.y - 6);
      x.lineTo(p.x - 6, p.y - 14);
      x.lineTo(p.x + 6, p.y - 14);
      x.fill();
    }
    if (u.tag && u.tagT > 0) {
      x.font = '600 10px system-ui, sans-serif';
      x.fillStyle = '#ffe9a8';
      x.fillText(u.tag, p.x, p.y - 20);
    }
  });
  R.gobs.forEach(g => {
    if (g.dead || g.breach || R.t < g.spawnAt || !d3Vis(g)) return;
    const t = D3MON[R.mode === 'raid' ? 'Goblins' : R.mon] || D3MON.Goblins,
      h = (t.wolf ? 0.9 : t.s * 3.4) * (g.boss ? 1.5 : 1) + 0.2,
      p = scr(g.x, h, g.y);
    D3.scr.push({ o: g, p, foot: scr(g.x, 0, g.y), mid: scr(g.x, h / 2, g.y) });
    if (!p.ok) return;
    if (g.aggro && g.hp < g.max) bar(p, g.boss ? 40 : 24, g.hp / g.max, '#d33');
    if (g.taunt > 0) {
      x.font = 'bold 14px sans-serif';
      x.fillStyle = '#ffb347';
      x.fillText('!', p.x, p.y - 10);
    }
  });
  // Spells in flight, slashes and claws, heals and puffs.
  R.fx.forEach(f => {
    if (f.k === 'arrow' || f.k === 'bolt' || f.k === 'beam') {
      const q = f.k === 'beam' ? 1 : 1 - f.t / (f.k === 'arrow' ? 0.18 : 0.22),
        hx = f.x + (f.x2 - f.x) * q,
        hy = f.y + (f.y2 - f.y) * q,
        a = scr(
          f.k === 'beam'
            ? f.x
            : hx - ((f.x2 - f.x) / (rdist({ x: f.x, y: f.y }, { x: f.x2, y: f.y2 }) || 1)) * 16,
          0.75,
          f.k === 'beam'
            ? f.y
            : hy - ((f.y2 - f.y) / (rdist({ x: f.x, y: f.y }, { x: f.x2, y: f.y2 }) || 1)) * 16,
        ),
        b = scr(f.k === 'beam' ? f.x2 : hx, 0.75, f.k === 'beam' ? f.y2 : hy);
      x.strokeStyle =
        f.k === 'beam' ? 'rgba(125,255,168,.75)' : f.k === 'arrow' ? '#efe4c8' : f.col;
      x.lineWidth = f.k === 'bolt' ? 5 : 2.5;
      x.lineCap = 'round';
      if (f.k === 'bolt') {
        x.shadowColor = f.col;
        x.shadowBlur = 12;
      }
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(b.x, b.y);
      x.stroke();
      x.shadowBlur = 0;
    } else if (f.k === 'slash' || f.k === 'claw') {
      const p = scr(f.x, 0.6, f.y);
      x.strokeStyle = f.k === 'slash' ? 'rgba(255,255,255,.9)' : 'rgba(255,90,70,.85)';
      x.lineWidth = f.k === 'slash' ? 3 : 2;
      if (f.k === 'slash') {
        x.beginPath();
        x.ellipse(p.x, p.y, 20, 12, 0, f.a - 1, f.a + 1);
        x.stroke();
      } else
        for (let i = -1; i <= 1; i++) {
          x.beginPath();
          x.moveTo(p.x - 9 + i * 5, p.y - 9);
          x.lineTo(p.x + 5 + i * 5, p.y + 7);
          x.stroke();
        }
    } else if (f.k === 'heal') {
      const p = scr(f.x, 1.1, f.y);
      x.fillStyle = 'rgba(125,255,168,.9)';
      x.font = 'bold 14px sans-serif';
      x.fillText('+', p.x - 9, p.y - (0.6 - f.t) * 26);
      x.fillText('+', p.x + 9, p.y + 6 - (0.6 - f.t) * 32);
    } else if (f.k === 'puff') {
      const p = scr(f.x, 0.4, f.y);
      x.fillStyle = `rgba(200,200,190,${f.t * 0.8})`;
      x.beginPath();
      x.arc(p.x, p.y, 24 * (1 - f.t), 0, 7);
      x.fill();
    }
  });
  // Sparks and blood (js/fx.js).
  (R.parts || []).forEach(q => {
    const p = scr(q.x, 0.55, q.y);
    x.globalAlpha = Math.max(0, 1 - q.t / q.life);
    x.fillStyle = q.c;
    x.fillRect(p.x - q.s * 0.7, p.y - q.s * 0.7, q.s * 1.4, q.s * 1.4);
  });
  x.globalAlpha = 1;
  // Damage numbers; crits pop in large.
  R.txt.forEach(t => {
    const p = scr(t.x, 1.3, t.y);
    x.font = t.big
      ? `900 ${Math.round(17 + Math.max(0, t.t - 0.6) * 34)}px sans-serif`
      : 'bold 13px sans-serif';
    x.globalAlpha = Math.min(1, t.t * 2);
    x.fillStyle = '#000';
    x.fillText(t.s, p.x + 1, p.y + 1);
    x.fillStyle = t.col;
    x.fillText(t.s, p.x, p.y);
  });
  x.globalAlpha = 1;
  if (Object.values(R.buff).some(b => b > 0)) {
    x.fillStyle = 'rgba(255,211,77,.07)';
    x.fillRect(0, 0, W, H);
  }
  tfxVignette(x, 0, 0, W, H);
}
// A tap on the screen as a level position: on a champion or monster when one is close to the
// finger, else on the floor.
function d3Pick(px, py) {
  // Distance to each figure's upright on screen, feet to head; where two overlap, the one
  // standing nearer the camera (lower on screen) is the one tapped.
  const seg = (a, b) => {
      const vx = b.x - a.x,
        vy = b.y - a.y,
        t = Math.max(
          0,
          Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy || 1)),
        );
      return Math.hypot(a.x + vx * t - px, a.y + vy * t - py);
    },
    near = (D3.scr || [])
      .filter(s => !s.o.dead && (s.unit || d3Vis(s.o)))
      .map(s => ({ s, d: seg(s.foot, s.p) }))
      .filter(a => a.d < 28)
      .sort((a, b) => (Math.abs(a.d - b.d) < 8 ? b.s.foot.y - a.s.foot.y : a.d - b.d))[0];
  if (near) return { x: near.s.o.x, y: near.s.o.y };
  const W = T3.ren.domElement.clientWidth,
    H = T3.ren.domElement.clientHeight,
    ray = new THREE.Raycaster(),
    p = new THREE.Vector3();
  ray.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), D3.cam);
  if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p)) return null;
  return { x: p.x / T3S, y: p.z / T3S };
}
