// The dungeons in 3D, in the style of an action RPG. Battles, paths, fog and orders stay in
// raid.js and delve.js: this file builds the level in 3D from the same grid (walls, floors,
// doors, chests, pillars and torches, or the goblin-held town on level 1) and draws the
// champions and monsters as animated figures. Unexplored halls stay black and remembered ones
// dim through a fog-of-war texture every surface reads. Rings, orders and range previews are
// painted on a canvas laid on the floor; health bars, damage numbers and spell effects are
// drawn over the screen. Defense battles, and battles that play themselves, stay 2D.
// d3Build calls for the place itself: js/delve3dhalls.js, js/delve3dtown.js, js/delve3dfield.js, and
// what changes in it, js/delve3dprops.js.
import { openYards } from './goblinprops.js';
import { DELVE } from './dungeons.js';
import { have } from './core.js';
import { T3S } from './dom.js';
import { R } from './raid.js';
import { delveSeen, delveVis } from './delve.js';
import { DCELL } from './delvewalk.js';
import { d3Trinkets } from './delve3dpaint.js';
import { streetBuild } from './openingstreet3d.js';
import { T3, t3Want } from './town3d.js';
import { gfxLight } from './town3dgfx.js';
import { t3DrawnTex } from './town3dkit.js';
import { t3Free, t3KeepPrograms } from './town3dfree.js';
import { d3Props } from './delve3dprops.js';
import { d3Field } from './delve3dfield.js';
import { d3Town } from './delve3dtown.js';
import { d3Halls } from './delve3dhalls.js';

/** @type {Delve3D | null} */
export let D3 = null;
export const D3WALL = 1.2; // wall height, in 3D units (48 level units)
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
export function d3FogAll(g, cut) {
  g.traverse(o => {
    if (o.isMesh) o.material = d3Fogged(o.material, cut);
  });
  return g;
}

// ---------- building the level ----------
// Adds a part of the level that stands by itself (the town hall, the wall along the south edge),
// to be left out while it is off the screen (d3Figures). three.js goes by the ball round a part
// for that, which for a long wall is as wide as the town.
export function d3Apart(g) {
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
    F = battle.fog || { cols: 1, rows: 1 },
    town = !m.rooms,
    scene = new THREE.Scene(),
    data = new Uint8Array(F.cols * F.rows * 4),
    tex = new THREE.DataTexture(data, F.cols, F.rows, THREE.RGBAFormat),
    [un, mem] = town ? DELVE.townDark : DELVE.dark;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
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
  } else if (m.theme === 'street') streetBuild(D3);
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
  // Meshes, points, lines and sprites all carry a geometry and material(s) to free.
  t3Free(D3.scene);
  Object.values(D3.decals).forEach(tex => tex.dispose());
  D3.fog.tex.dispose();
  D3 = null;
}
// The fog texture from the battle's fog: red channel for seen, green for in sight now.
export function d3FogUpdate(force) {
  have(D3);
  const F = D3.R.fog,
    f = D3.fog;
  if (!F || D3.R.map.daylight) {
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
  openYards(D3, a);
  f.tex.needsUpdate = true;
}
