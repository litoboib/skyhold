// The blue outline round whoever you can talk to in Stonebridge, and the view moved up while the
// conversation box (js/talkbox.js) is open, so it covers nobody. Looks only.
import { SQ } from './square3d.js';
import { SQF } from './square3dfolk.js';
import { HEADS } from './square3dtalk.js';
import { twTalking } from './townwalkpanel.js';
import { tfxOn } from './townfx.js';

// ---------- the outline ----------
const LINE = 2.6; // its width, in screen pixels
/** @type {any} */
let ink = null;
/** @typedef {{ key: any, g: any, hulls: any[], order: [any, number][] }} Round */
/** @type {Round | null} */
let drawnRound = null;
function noOutline() {
  const r = /** @type {Round | null} */ (drawnRound);
  if (!r) return;
  r.hulls.forEach(h => h.removeFromParent());
  r.order.forEach(([m, n]) => (m.renderOrder = n));
  drawnRound = null;
}
/** Is x part of the outline (kept out of portraits, js/fig3d.js)? */
export const isOutline = (/** @type {any} */ x) => !!ink && x.material === ink;
// A blue line round the one who is lit up: their figure drawn once more just before them, every
// point pushed out by the line's width, so only its rim shows.
function outline(/** @type {number} */ W, /** @type {number} */ H) {
  const key = HEADS.who,
    fig = key && (key.holder ? { g: key.holder } : SQF.figs.get(key)),
    g = fig?.g.visible ? fig.g : null;
  if (drawnRound && (drawnRound.key !== key || drawnRound.g !== g)) noOutline();
  if (!g) return;
  ink ||= Object.assign(new THREE.MeshBasicMaterial({ color: '#4f8fe0', depthWrite: false }), {
    onBeforeCompile: (/** @type {any} */ sh) => {
      sh.uniforms.view = ink.userData.view;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 view;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          #ifndef USE_SKINNING
            vec3 transformedNormal = normalMatrix * normal;
          #endif
          vec2 out2 = (projectionMatrix * vec4(transformedNormal, 0.0)).xy * view;
          gl_Position.xy += out2 / max(length(out2), 1e-5) * ${(LINE * 2).toFixed(1)} / view * gl_Position.w;`,
        );
    },
  });
  ink.userData.view ||= { value: new THREE.Vector2() };
  ink.userData.view.value.set(W, H);
  if (drawnRound) return;
  const made = /** @type {Round} */ ({ key, g, hulls: [], order: [] }),
    parts = /** @type {any[]} */ ([]);
  g.traverse((/** @type {any} */ x) => {
    if (x.isMesh && x !== fig.ring && x.geometry.attributes.normal && !x.material.transparent)
      parts.push(x);
  });
  for (const x of parts) {
    const h = /** @type {any} */ (
      x.isSkinnedMesh ? new THREE.SkinnedMesh(x.geometry, ink) : new THREE.Mesh(x.geometry, ink)
    );
    if (x.isSkinnedMesh) h.bind(x.skeleton, x.bindMatrix);
    h.frustumCulled = false;
    h.renderOrder = 1;
    made.order.push([x, x.renderOrder]);
    x.renderOrder = 2;
    x.add(h);
    made.hulls.push(h);
  }
  drawnRound = made;
}

// ---------- the view while you talk ----------
const slide = { x: 0, y: 0 };
/** Before each frame: the outline, and the view moved so the open conversation covers nobody. */
export function talkView(
  /** @type {any} */ cam,
  /** @type {number} */ W,
  /** @type {number} */ H,
  /** @type {number} */ dt,
) {
  outline(W, H);
  let x = 0,
    y = 0;
  const box = twTalking() && document.querySelector('#tpan .tk-box');
  if (box) {
    const view = /** @type {HTMLElement} */ (SQ.host).getBoundingClientRect(),
      top = box.getBoundingClientRect().top - view.top,
      acts = document.querySelector('#tpan .tk-acts')?.getBoundingClientRect(),
      side = acts?.width ? acts.left - view.left : W;
    // Feet a little above the parchment, with room left over their heads for their names.
    y = Math.max(0, H / 2 - (top + 50) / 2 - H / 16);
    x = Math.max(0, W / 2 + H / 5 - side);
  }
  const k = tfxOn() ? Math.min(1, dt * 7) : 1;
  slide.x += (x - slide.x) * k;
  slide.y += (y - slide.y) * k;
  if (box || Math.hypot(slide.x, slide.y) > 0.5)
    cam.setViewOffset(W, H, Math.round(slide.x * 4) / 4, Math.round(slide.y * 4) / 4, W, H);
  else if (cam.view?.enabled) cam.clearViewOffset();
}
