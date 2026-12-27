// Freeing graphics memory, for every 3D view (js/town3d.js has the renderer they share).
import { have } from './core.js';
import { T3 } from './town3d.js';

// ---------- freeing graphics memory ----------
// The texture slots a material can use.
const TEX_SLOTS = ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'bumpMap', 'aoMap', 'lightMap'];
// Everything the town keeps for every view: what its own scene uses (it stays open behind the
// others), the kit pieces, skins, figure shapes and cached textures.
export function t3Kept() {
  have(T3);
  const keep = new Set();
  const add = o => {
    if (!o) return;
    keep.add(o);
    for (const k of TEX_SLOTS) if (o[k]) keep.add(o[k]);
  };
  const walk = root =>
    root &&
    root.traverse(x => {
      const o = /** @type {Partial<import('three').Mesh>} */ (x);
      add(o.geometry);
      /** @type {any[]} */ ([]).concat(o.material || []).forEach(add);
    });
  walk(T3.scene);
  Object.values(T3.kit || {}).forEach(list => list.forEach(p => (add(p.geo), add(p.mat))));
  Object.values(T3.skins || {}).forEach(add);
  Object.values(T3.mats || {}).forEach(add);
  Object.values(T3.cgeo || {}).forEach(add);
  Object.values(T3.dtex || {}).forEach(add);
  Object.values(T3.chars || {}).forEach(walk);
  Object.values(T3.rigs || {}).forEach(r => walk(r.scene));
  [T3.flame, ...Object.values(T3.greyRoofs || {})].forEach(add);
  return keep;
}
// Frees the graphics memory of what a view (a dungeon, a room) made for itself: geometries,
// materials and their textures. Without this, textures stay in the phone's graphics memory after
// the view closes (material.dispose() does not free a material's textures). What the town keeps
// for every view stays.
export function t3Free(root) {
  if (!T3 || !root) return;
  const keep = t3Kept();
  root.traverse(x => {
    // A light that casts shadows holds its shadow picture until the light is disposed.
    const l = /** @type {Partial<import('three').Light>} */ (x);
    if (l.isLight) return /** @type {import('three').Light} */ (x).dispose();
    // Each animated figure has a skeleton of its own, kept as a small texture of its bones.
    // (Copies of one shape: the list of where each stands.)
    const many = /** @type {Partial<import('three').InstancedMesh>} */ (x);
    if (many.isInstancedMesh) /** @type {import('three').InstancedMesh} */ (x).dispose();
    const sk = /** @type {Partial<import('three').SkinnedMesh>} */ (x);
    if (sk.isSkinnedMesh && sk.skeleton) sk.skeleton.dispose();
    const o = /** @type {Partial<import('three').Mesh>} */ (x);
    if (o.geometry && !keep.has(o.geometry)) o.geometry.dispose();
    for (const m of /** @type {any[]} */ ([]).concat(o.material || [])) {
      if (keep.has(m)) continue;
      for (const k of TEX_SLOTS) if (m[k] && !keep.has(m[k])) m[k].dispose();
      m.dispose();
    }
  });
}

// The shader programs a renderer has used so far stay. Closing a battle (or taking a champion off
// the portraits' stage) frees its materials, and three.js would throw away the programs with them,
// only to build them again (the slowest part of opening a battle) the next time; counting them as
// used once more keeps them.
const programs = new WeakSet();
export function t3KeepPrograms(/** @type {any} */ ren) {
  for (const p of ren.info.programs || [])
    if (!programs.has(p)) {
      programs.add(p);
      p.usedTimes++;
    }
}
