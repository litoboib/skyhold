// The dungeons in 3D, in the style of an action RPG. Battles, paths, fog and orders stay in
// raid.js and delve.js: this file builds the level in 3D from the same grid (walls, floors,
// doors, chests, pillars and torches, or the goblin-held town on level 1) and draws the
// champions and monsters as animated figures. Unexplored halls stay black and remembered ones
// dim through a fog-of-war texture every surface reads. Rings, orders and range previews are
// painted on a canvas laid on the floor; health bars, damage numbers and spell effects are
// drawn over the screen. Defense battles, and battles that play themselves, stay 2D.
import { DELVE, RAID } from './dungeons.js';
import { have } from './core.js';
import { T3S } from './dom.js';
import { R, raidRng } from './raid.js';
import { raidGround } from './raiddraw.js';
import { DCELL, delveSeen, delveVis } from './delve.js';
import { d3Snow, d3Trinkets } from './delve3dpaint.js';
import { streetBuild } from './openingstreet3d.js';
import {
  T3,
  gfxLight,
  t3Batch,
  t3DrawnTex,
  t3Free,
  t3KeepPrograms,
  t3Merge,
  t3Want,
} from './town3d.js';

/** @type {Delve3D | null} */
export let D3 = null;
// How the trial of a much bigger land is drawn (js/bigland3d.js, from source only).
export const LAND3D = { build: /** @type {(() => void) | null} */ (null) };
const D3WALL = 1.2; // wall height, in 3D units (48 level units)
export const d3Want = () =>
  !!R && (R.ex || R.mode === 'defense') && !R.auto && t3Want() && !!T3 && T3.ready;
// The dungeon's light, as in a dark action RPG: a dim, cool dark; a warm pool round the party
// (their lantern and a soft spotlight from above); warm torches; and a cool rim light from
// behind, so champions and monsters stand out against the dark. hemi/rim: [dungeon, goblin town].
export const LIGHT = {
  hemi: [0.3, 0.75],
  rim: [1.3, 0.9],
  lamp: 15, // the party's lantern
  spot: 30, // the soft light from above on the party
  torch: [9, 11], // [dungeon, goblin town]
  torchReach: 7.5,
  glow: 0.24, // how bright the screen glow round torches and spells is (0 = none)
};
// Town defenses have no fog of war: everything there is in sight.
export const d3Vis = o => !R.fog || delveVis(o),
  d3Seen = o => !R.fog || delveSeen(o);

// ---------- materials ----------
export function d3Tex(name, rep = 1) {
  have(T3);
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
export function d3Fogged(base, cut) {
  have(D3);
  const m = base.clone(),
    fog = D3.fog;
  m.onBeforeCompile = sh => {
    sh.uniforms.uFog = { value: fog.tex };
    sh.uniforms.uFogInfo = { value: fog.info };
    sh.uniforms.uLead = { value: fog.lead };
    sh.vertexShader =
      'varying vec3 vFogW;\n' +
      sh.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 fogAt = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          fogAt = instanceMatrix * fogAt;
        #endif
        vFogW = (modelMatrix * fogAt).xyz;`,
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
// Adds a part of the level that stands by itself (the town hall, the wall along the south edge),
// to be left out while it is off the screen (d3Figures). three.js goes by the ball round a part
// for that, which for a long wall is as wide as the town.
function d3Apart(g) {
  have(D3);
  D3.scene.add(g);
  g.updateMatrixWorld(true);
  // (2: how far its shadow may reach)
  D3.apart.push({ g, box: new THREE.Box3().setFromObject(g).expandByScalar(2) });
}
/** @param {any} [battle] the one on, or a stand-in for one to come (js/ahead.js) */
export function d3Build(battle = R) {
  d3Dispose();
  const m = battle.map,
    field = battle.mode === 'defense',
    // (of a much bigger land, only the squares round the party)
    F = m.land ? { cols: 64, rows: 64 } : battle.fog || { cols: 1, rows: 1 },
    town = !m.grid || !!m.land,
    scene = new THREE.Scene(),
    data = new Uint8Array(F.cols * F.rows * 4),
    tex = new THREE.DataTexture(data, F.cols, F.rows, THREE.RGBAFormat),
    [un, mem] = town ? DELVE.townDark : DELVE.dark;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  if (m.land) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  D3 = {
    R: battle,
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
    decals: {},
    apart: [],
    trinkets: d3Trinkets(scene),
    banners: [],
  };
  scene.matrixWorldAutoUpdate = false; // (d3Draw does it, once)
  scene.background = new THREE.Color(town ? 0x0c0e16 : 0x050406);
  // Light: a dim ambient, a lantern carried with the party (casting shadows), torches near
  // the party, and the glow of spells.
  D3.hemi = new THREE.HemisphereLight(
    town ? 0x5a6aa8 : 0x3d4a7a,
    0x1a0f08,
    LIGHT.hemi[town ? 1 : 0],
  );
  D3.lamp = new THREE.PointLight(
    0xffb877,
    LIGHT.lamp,
    (DELVE.light * T3S * 1.8) / (town ? 0.8 : 1),
    1.4,
  );
  D3.spot = new THREE.SpotLight(0xffd8a8, LIGHT.spot, 22, 0.62, 0.85, 1.2);
  // The cool rim light from behind (no shadows: it only outlines).
  D3.rim = new THREE.DirectionalLight(0x86a4ff, field ? 0 : LIGHT.rim[town ? 1 : 0]);
  scene.add(D3.rim, D3.rim.target);
  gfxLight(D3.spot, 1024);
  D3.spot.shadow.bias = -0.0008;
  D3.spot.shadow.normalBias = 0.03;
  scene.add(D3.hemi, D3.lamp, D3.spot, D3.spot.target);
  D3.lights = [];
  for (let i = 0; i < 8; i++) {
    const l = new THREE.PointLight(0xff8530, 0, LIGHT.torchReach, 1.5);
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
    gfxLight(D3.sun, 1024);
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
  } else if (m.land) LAND3D.build?.();
  else if (m.theme === 'street') streetBuild(D3);
  else if (town) d3Town();
  else d3Halls();
  d3Props();
  // The floor canvas for rings, orders and range previews (d3Decal picks its size).
  D3.decal = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: d3DecalTex(DECAL.sizes[0], DECAL.sizes[0]),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  D3.decal.rotation.x = -Math.PI / 2;
  D3.decal.renderOrder = 2;
  D3.decal.visible = false;
  scene.add(D3.decal);
  d3FogUpdate(true);
}
// The floor canvas covers DECAL.across level units round where the camera looks, at
// DECAL.across / 1024 units to a pixel. Sending a canvas to the graphics chip is one of the
// slowest things a frame can do, so each frame's is as wide and as high as the smallest of these
// sizes that hold what is drawn on the floor in view (mostly a ring or two); none when nothing is.
export const DECAL = { across: 1100, sizes: [128, 192, 256, 384, 512, 1024], kept: 12 };
/** The floor canvas w wide and h high, made when first needed. @param {number} w @param {number} h */
export function d3DecalTex(w, h) {
  have(D3);
  const all = D3.decals,
    k = w + 'x' + h;
  if (all[k]) return all[k];
  // (No more than DECAL.kept of them stay: the first made goes.)
  const old = Object.keys(all);
  if (old.length >= DECAL.kept) {
    all[old[0]].dispose();
    delete all[old[0]];
  }
  return (all[k] = t3DrawnTex(w, h, () => {}));
}
export function d3Dispose() {
  if (T3 && T3.ren.domElement.closest('#raid')) T3.ren.domElement.remove();
  if (!D3) return;
  if (T3) t3KeepPrograms(T3.ren);
  D3.scene.userData.gone = true; // (for a model still on its way)
  D3.land?.free();
  // Meshes, points, lines and sprites all carry a geometry and material(s) to free.
  t3Free(D3.scene);
  Object.values(D3.decals).forEach(tex => tex.dispose());
  D3.fog.tex.dispose();
  D3 = null;
}
// Stone halls: a floor quad on every walkable cell, and walls on every solid cell beside one,
// with faces only where they can be seen. Texture coordinates follow the level, so the stone
// runs on across cells.
function d3Halls() {
  have(D3);
  const m = D3.R.map,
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
  have(D3);
  const scene = D3.scene,
    mesh = (b, mat, cut) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.u, 2));
      const o = new THREE.Mesh(g, d3Fogged(mat, cut));
      o.receiveShadow = true;
      o.castShadow = b !== floor;
      scene.add(o);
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
  b.add('stairs-stone', (en.x + en.w / 2) * T3S, 0, (en.y + en.h) * T3S - 1.1, 2, [2.4, 1.5, 1.5]);
  // Pillars, and broken stone on the floors.
  m.pillars.forEach(p => b.add('column', p.x * T3S, 0, p.y * T3S, 0, [3.4, 1.35, 3.4]));
  m.rubble.forEach(
    (r, i) => i % 3 || b.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.35 + r.s * 0.06),
  );
  D3.scene.add(d3FogAll(b.done()));
}
// Level 1: the goblin-held town at night. The ground is the 2D painting (road, plazas, burnt
// earth) laid flat; the houses are roofless ruins, the town hall still stands.
// The open map's ground, drawn at half size, then more drawn on it by extra(g) in map units.
/** @param {(g: CanvasRenderingContext2D) => void} extra */
function d3GroundTex(extra) {
  have(D3);
  const m = D3.R.map;
  // (For a battle still to come nothing is seen of it: js/ahead.js.)
  if (D3.R !== R) return t3DrawnTex(1, 1, () => {}, { sharp: true });
  return t3DrawnTex(
    Math.round(m.w / 2),
    Math.round(m.h / 2),
    g => {
      g.setTransform(0.5, 0, 0, 0.5, 0, 0);
      raidGround(g, 0, 0, m.w, m.h, () => true);
      extra(g);
    },
    { sharp: true },
  );
}
function d3Town() {
  have(D3);
  have(T3);
  const m = D3.R.map,
    tex = d3GroundTex(g =>
      m.houses.forEach(h => {
        g.save();
        g.translate(h.x, h.y);
        g.rotate(h.rot);
        g.fillStyle = '#241d18';
        g.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
        g.restore();
      }),
    );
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
    new THREE.MeshBasicMaterial({
      color: D3.R.mist?.region === 'frost' ? 0x26374e : D3.R.mist ? 0x102923 : 0x241c15,
    }),
  );
  heath.rotation.x = -Math.PI / 2;
  heath.position.set((m.w * T3S) / 2, -0.03, (m.h * T3S) / 2);
  D3.scene.add(heath);
  if (D3.R.mist) {
    const frost = D3.R.mist.region === 'frost';
    const woods = t3Batch(),
      wall = t3Batch();
    m.trees.forEach((p, i) => woods.add('tree-large', p.x * T3S, 0, p.y * T3S, i % 4, p.s));
    for (let x = 0.5; x < m.w * T3S; x++)
      if (Math.abs((x % ((m.divide || m.w) * T3S)) - ((m.divide || m.w) * T3S) / 2) > 1.6)
        wall.add('wall-fortified', x, 0, (m.h + 14) * T3S, 2, [1, 0.7, 0.6]);
    D3.scene.add(d3FogAll(woods.done(), true));
    d3Apart(d3FogAll(wall.done(), true));
    if (frost || m.divide) {
      // Low-poly ice formations and snow banks, merged into two draws.
      const ice = new THREE.Group(),
        blue = new THREE.MeshLambertMaterial({ color: 0x72bede }),
        snow = new THREE.MeshLambertMaterial({ color: 0xe4f5ff });
      m.trees.forEach((p, i) => {
        if (m.divide && p.x < m.divide) return;
        const bank = new THREE.Mesh(new THREE.SphereGeometry(0.85, 7, 4), snow);
        bank.scale.set(p.s, 0.24, p.s * 0.8);
        bank.position.set(p.x * T3S, 0, p.y * T3S);
        ice.add(bank);
        if (i % 3) return;
        for (let j = 0; j < 3; j++) {
          const shard = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.62 + p.s * 0.5, 5), blue);
          shard.position.set(p.x * T3S + 0.4 + j * 0.19, 0.32, p.y * T3S + 0.24);
          shard.rotation.z = (1 - j) * 0.38;
          ice.add(shard);
        }
      });
      t3Merge(ice);
      D3.scene.add(d3FogAll(ice, true));
      D3.snow = d3Snow(D3.scene, (m.divide || 0) * T3S);
    }
    D3.hemi?.color.set(frost ? 0x94bbef : 0x83ada3);
    D3.rim?.color.set(frost ? 0xd6faff : 0x87ddc7);
    return;
  }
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
  t3Merge(ruins); // hundreds of wall pieces, drawn as two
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
  d3Apart(d3FogAll(b.done()));
  const wall = t3Batch();
  // Just past the bottom edge of the map: champions may walk to within 20 of the edge (and start
  // 30 from it), so a wall inside the edge would have them standing in it.
  const W = RAID.w * T3S,
    Z = (RAID.h + 14) * T3S;
  for (let x = 0.5; x < W; x += 1)
    if (Math.abs(x - W / 2) > 1.6)
      // Beside the gap, the wall steps down to half height.
      wall.add('wall-fortified', x, 0, Z, 2, [1, Math.abs(x - W / 2) < 2.6 ? 0.45 : 0.9, 0.6]);
  d3Apart(d3FogAll(wall.done()));
  const stones = t3Batch();
  m.rubble.forEach(
    (r, i) => i % 4 || stones.add('bricks', r.x * T3S, 0, r.y * T3S, i, 0.3 + r.s * 0.05),
  );
  D3.scene.add(d3FogAll(stones.done()));
}
// A town defense: the field between the broken dungeon portal and the town wall. The road
// winds down to the gate; the town's houses stand behind the wall; braziers burn at the gate.
function d3Field() {
  have(D3);
  have(T3);
  const m = D3.R.map,
    rnd = raidRng(77),
    tex = d3GroundTex(() => {});
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S, m.h * T3S),
    d3Fogged(new THREE.MeshLambertMaterial({ map: tex })),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set((m.w * T3S) / 2, 0, (m.h * T3S) / 2);
  ground.receiveShadow = true;
  // The same grass beyond the field's edge, under the same light: the view north of the portal
  // reaches past it. (0x3b4430: the defense's ground in raidGround, js/raiddraw.js.)
  const heath = new THREE.Mesh(
    new THREE.PlaneGeometry(m.w * T3S * 4, m.h * T3S * 3),
    new THREE.MeshLambertMaterial({ color: 0x3b4430 }),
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
  have(D3);
  const view = D3,
    { map: m, mist } = D3.R,
    planks = new THREE.MeshLambertMaterial({ map: d3Tex('planks'), color: 0x9a7a58 }),
    iron = new THREE.MeshLambertMaterial({ color: 0x3a3a40 }),
    gold = d3Fogged(new THREE.MeshLambertMaterial({ color: 0xc9a227, emissive: 0x3a2a00 }));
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
    view.scene.add(g);
    view.doors.push({ d, hinge, a: d.open ? 1 : 0 });
  });
  (m.land ? [] : m.chests || []).forEach(c => {
    if (mist) {
      // The existing hinge animation folds the supplies below the ground on collection.
      const pile = new THREE.Group(),
        lid = new THREE.Group(),
        stone = new THREE.MeshLambertMaterial({ color: 0x95a9ad }),
        glow = new THREE.MeshBasicMaterial({ color: 0xa0ffdd });
      for (let i = 0; i < 3; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.102, 0.65, 7), planks);
        log.rotation.z = Math.PI / 2;
        log.position.set(-0.25, i === 2 ? 0.28 : 0.11, i === 2 ? -0.6 : -0.7 + i * 0.2);
        const rock = new THREE.Mesh(new THREE.SphereGeometry(0.22, 5, 3), stone);
        rock.position.set(0.23 + 0.15 * (i % 2), 0.12 + 0.1 * i, -0.7 + 0.14 * (i % 2));
        rock.rotation.y = i;
        lid.add(log, rock);
      }
      const lock = new THREE.Mesh(new THREE.SphereGeometry(0.14, 4, 2), glow);
      lock.position.set(0, 0.83, -0.6);
      lock.scale.y = 1.45;
      lid.add(lock);
      t3Merge(lid);
      pile.add(lid);
      pile.position.set(c.x * T3S, 0, c.y * T3S + 0.6);
      view.scene.add(d3FogAll(pile));
      view.chests.push({ c, lid, a: c.open ? 1 : 0 });
      return;
    }
    const g = new THREE.Group(),
      body = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.32, 0.4), d3Fogged(planks)),
      lid = new THREE.Group(),
      top = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.14, 0.42), d3Fogged(planks)),
      band = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 0.44), gold),
      lock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.05), gold),
      trim = new THREE.Group();
    body.position.y = 0.16;
    body.castShadow = true;
    band.position.y = 0.3;
    top.position.set(0, 0.07, 0.21);
    lid.add(top);
    lid.position.set(0, 0.32, -0.21);
    lock.position.set(0, 0.28, 0.21);
    trim.add(band, lock);
    t3Merge(trim);
    g.add(body, trim, lid);
    g.position.set(c.x * T3S, 0, c.y * T3S);
    view.scene.add(g);
    view.chests.push({ c, lid, a: c.open ? 1 : 0 });
  });
  // Flames: on a torch on the wall underground, on the ground among the ruins in the town.
  // Dozens burn at once, so all the flames are one mesh and all that carries them is another;
  // d3Fires (js/delve3dframe.js) puts in only the burning ones the party has found.
  view.fires = m.fires.concat(view.extraFires || []).map(f => ({ f, on: false }));
  const n = view.fires.length;
  if (!n) return;
  const stick = view.town
      ? new THREE.CylinderGeometry(0.05, 0.05, 0.6, 5)
      : new THREE.BoxGeometry(0.06, 0.32, 0.06),
    wood = view.town
      ? new THREE.MeshLambertMaterial({ color: 0x2a1a10 })
      : d3Fogged(new THREE.MeshLambertMaterial({ color: 0x4a3a2a }));
  if (view.town) stick.rotateZ(Math.PI / 2).translate(0, 0.05, 0);
  else stick.rotateX(0.35).translate(0, 0.8, 0.07);
  const each = view.fires.map(({ f }) => stick.clone().translate(f.x * T3S, 0, f.y * T3S)),
    sticks = new THREE.Mesh(THREE.mergeGeometries(each), wood),
    flames = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        map: d3Flame(),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
    uv = [],
    ix = [];
  each.concat(stick).forEach(g => g.dispose());
  for (let i = 0; i < n; i++) {
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    ix.push(...[0, 1, 2, 0, 2, 3].map(k => i * 4 + k));
  }
  flames.geometry.setAttribute('position', new THREE.Float32BufferAttribute(n * 12, 3));
  flames.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  flames.geometry.setIndex(ix);
  // (after the rings under champions, which lie on the ground below them)
  flames.renderOrder = 1;
  // Only some are drawn, and the flames turn to the camera: their bounds say nothing.
  sticks.frustumCulled = flames.frustumCulled = false;
  sticks.visible = flames.visible = false;
  view.scene.add(sticks, flames);
  const index = sticks.geometry.index;
  have(index);
  view.flames = { sticks, flames, all: Array.from(index.array) };
}
// A soft flame, drawn once.
export function d3Flame() {
  have(T3);
  if (T3.flame) return T3.flame;
  return (T3.flame = t3DrawnTex(32, 48, g => {
    const gr = g.createRadialGradient(16, 32, 1, 16, 30, 20);
    gr.addColorStop(0, 'rgba(255,240,180,1)');
    gr.addColorStop(0.35, 'rgba(255,170,60,.9)');
    gr.addColorStop(1, 'rgba(255,60,10,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(16, 30, 12, 18, 0, 0, 7);
    g.fill();
  }));
}
// The fog texture from the battle's fog: red channel for seen, green for in sight now.
export function d3FogUpdate(force) {
  have(D3);
  if (D3.land) return D3.land.fog(force);
  const F = D3.R.fog,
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
