// A battle in 3D: its light each frame: who casts a shadow, the fires' flicker, and the mood laid over
// the picture (glow, a cool distance, dark corners). Called by d3Draw (js/delve3dframe.js).
import { have } from './core.js';
import { T3S, ctx2d } from './dom.js';
import { R } from './raid.js';
import { D3, LIGHT } from './delve3d.js';

// compile() leaves out the shaders of shadows, and three.js picks each by what cast a shadow just
// before it: one could still be missing when the next monster came into sight, and was then built in
// the middle of the fight. So one of each kind of thing that casts a shadow stands once more where
// it is, for a single picture, with and without bones by turns.
/** @param {import('three').Scene} scene */
export function shadowKinds(scene) {
  const kinds = /** @type {Map<string, any>[]} */ ([new Map(), new Map()]);
  scene.traverse((/** @type {any} */ o) => {
    if (o.isMesh && !o.isInstancedMesh && o.castShadow && o.material.isMaterial)
      kinds[o.isSkinnedMesh ? 0 : 1].set(!!o.material.map + '/' + o.material.side, o);
  });
  const [boned, stiff] = kinds.map(k => [...k.values()]),
    all = new THREE.Group();
  if (!boned.length || !stiff.length) return null;
  for (let i = 0; i <= Math.max(boned.length, stiff.length); i++)
    for (const from of [boned[i % boned.length], stiff[i % stiff.length]]) {
      const o = from.clone(false);
      o.matrix.copy(from.matrixWorld);
      o.matrixAutoUpdate = o.frustumCulled = false;
      all.add(o);
    }
  return all;
}
// The burning fires the party has found: which sticks are drawn (when that changes), and every
// flame, flickering and facing the camera.
/** @param {Delve3D} view */
export function d3Fires(view) {
  if (!view.flames) return;
  const { sticks, flames, all } = view.flames,
    n = view.fires.length,
    per = all.length / n,
    index = sticks.geometry.index;
  have(index);
  if (view.firesNew) {
    view.firesNew = false;
    let at = 0;
    view.fires.forEach((o, i) => {
      if (o.on) for (let k = 0; k < per; k++) index.setX(at++, all[i * per + k]);
    });
    index.needsUpdate = true;
    sticks.geometry.setDrawRange(0, at);
    flames.geometry.setDrawRange(0, (at / per) * 6);
    sticks.visible = flames.visible = at > 0;
  }
  if (!flames.visible) return;
  const e = view.cam.matrixWorld.elements,
    pos = flames.geometry.attributes.position,
    [w, h, y, z] = view.town ? [0.7, 0.9, 0.4, 0] : [0.38, 0.5, 1.05, 0.14];
  let v = 0;
  for (const { f, on } of view.fires) {
    if (!on) continue;
    const s = 1 + Math.sin(R.t * 11 + f.p) * 0.08 + Math.sin(R.t * 23 + f.p) * 0.04;
    for (let c = 0; c < 4; c++) {
      // (the corners in the order of their texture coordinates: along the bottom, then the top)
      const a = (c === 1 || c === 2 ? 0.5 : -0.5) * w,
        b = (c > 1 ? 0.5 : -0.5) * h * s;
      pos.setXYZ(
        v++,
        f.x * T3S + e[0] * a + e[4] * b,
        y + e[1] * a + e[5] * b,
        f.y * T3S + z + e[2] * a + e[6] * b,
      );
    }
  }
  pos.needsUpdate = true;
}
// The dark-RPG mood over a dungeon or the goblin town by night: a warm glow round torches and
// spells, a cool tint in the far distance and deep dark corners.
/** @param {CanvasRenderingContext2D} x @param {number} W @param {number} H @param {Function} scr */
export function d3Mood(x, W, H, scr) {
  have(D3);
  const k = LIGHT.glow,
    glow = (/** @type {number} */ px, /** @type {number} */ py, h, r, col) => {
      const p = scr(px, h, py),
        e = scr(px + r, h, py);
      if (!p.ok) return;
      const rr = Math.max(8, Math.abs(e.x - p.x)),
        gr = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, rr);
      gr.addColorStop(0, col.replace('A', String(k)));
      gr.addColorStop(1, col.replace('A', '0'));
      x.fillStyle = gr;
      x.fillRect(p.x - rr, p.y - rr, rr * 2, rr * 2);
    };
  if (k > 0) {
    x.globalCompositeOperation = 'lighter';
    (D3.lit || []).forEach(f => glow(f.x, f.y + 10, 1.1, 70, 'rgba(255,140,50,A)'));
    R.fx.forEach(f => {
      if (f.k === 'bolt' || f.k === 'beam')
        glow(f.x2, f.y2, 0.8, 34, f.k === 'beam' ? 'rgba(125,255,168,A)' : 'rgba(150,180,255,A)');
      else if (f.k === 'sweep') glow(f.x, f.y, 0.4, f.r, 'rgba(230,255,140,A)');
    });
    x.globalCompositeOperation = 'source-over';
  }
  const cv = x.canvas;
  x.drawImage(edges(cv.width, cv.height), 0, 0, W, H);
}
// Cool, darker distance at the top of the screen; deep corners all round. Always the same, so it is
// painted once, dot for dot, and only laid over the picture after that.
/** @type {HTMLCanvasElement | undefined} */
let edge;
function edges(/** @type {number} */ w, /** @type {number} */ h) {
  if (edge && edge.width === w && edge.height === h) return edge;
  edge = document.createElement('canvas');
  edge.width = w;
  edge.height = h;
  const x = ctx2d(edge),
    top = x.createLinearGradient(0, 0, 0, h * 0.45);
  top.addColorStop(0, 'rgba(14,20,48,.45)');
  top.addColorStop(1, 'rgba(14,20,48,0)');
  x.fillStyle = top;
  x.fillRect(0, 0, w, h * 0.45);
  const cx = w / 2,
    cy = h * 0.48,
    r = Math.hypot(w, h) / 2,
    v = x.createRadialGradient(cx, cy, r * 0.32, cx, cy, r);
  v.addColorStop(0, 'rgba(6,4,10,0)');
  v.addColorStop(1, 'rgba(6,4,10,.62)');
  x.fillStyle = v;
  x.fillRect(0, 0, w, h);
  return edge;
}
