// The people of Stonebridge in 3D (who they are and where they go is js/townsfolk.js): a figure
// for everyone near your champion, and over the view the pictures they say, the mark on whatever
// is near you (js/nearby.js) and their names and words (js/square3dtalk.js), drawn on the flat canvas laid over it (#tcv).
import { byId, ctx2d, fitCanvas } from './dom.js';
import { EMOJI_FONT, rrect } from './interiordraw.js';
import { nearMark } from './nearby.js';
import { headsDraw } from './square3dtalk.js';
import { bodySeen, shadeBody, sleeps } from './shade3d.js';
import { heightAt, stairAt } from './stonebridgeground.js';
import { d3Suit } from './delve3dpaint.js';
import { t3Free } from './town3dfree.js';
import { GROWN } from './stonebridge.js';
import { t3Man, t3Pace, t3Stale, townMotion, townTall } from './town3dfig.js';
import { tfxOn, tfxRain } from './townfx.js';
import { TW } from './townwalk.js';

/** @typedef {import('./townsfolk.js').Folk} Folk */
export const SQF = {
  far: 20, // people this near your champion have a figure on screen
  most: 6, // the nearest this many: each is an animated figure, the dearest thing to draw
  tap: 26, // how near a tap must be to someone, in screen pixels
  /** @type {Map<Folk, any>} */
  figs: new Map(),
  /** Who is drawn now, and where on the view (their head and feet, in pixels).
   * @type {{ m: Folk, x: number, y: number, foot: { x: number, y: number } }[]} */
  shown: [],
};
function drop(/** @type {Folk} */ m) {
  const f = SQF.figs.get(m);
  if (!f) return;
  f.g.removeFromParent();
  t3Free(f.g);
  SQF.figs.delete(m);
}
// A guard scans the street between pauses. Shoppers look along the counter a little faster.
// Offset the turn by where they stand, keeping their actual facing for the next step or chat.
function glance(/** @type {Folk} */ m) {
  if (m.mv || m.pose || m.say || TW.sel?.m === m) return 0;
  const guard = m.duty === 'watch' || m.duty === 'patrol';
  if ((!guard && !(m.stall && m.face)) || !tfxOn()) return 0;
  const look = Math.sin(TW.t * (guard ? 0.68 : 1.55) + m.x * 1.7 + m.z * 0.9);
  // Ease out of the forward stance, hold the glance, then ease back.
  const u = Math.min(1, Math.max(0, (Math.abs(look) - 0.5) / 0.4));
  return Math.sign(look) * (guard ? 0.24 : 0.15) * u * u * (3 - 2 * u);
}
/** Puts the figures of everyone near you where js/townsfolk.js says they are. */
export function sqFolk(/** @type {any} */ scene, /** @type {number} */ dt) {
  const you = TW.you,
    men = /** @type {Folk[]} */ (TW.men),
    far = (/** @type {Folk} */ m) => Math.hypot(m.x - you.x, m.z - you.z),
    near = new Set(
      men
        .filter(m => m !== you && far(m) < SQF.far)
        .sort((a, b) => far(a) - far(b))
        .slice(0, SQF.most),
    );
  for (const [m, f] of SQF.figs)
    if (m === you || !men.includes(m) || t3Stale(f, m.c)) drop(m);
    else f.g.visible = near.has(m);
  // New figures come one a frame, so walking into a crowd does not stutter.
  let made = false;
  for (const m of near) {
    let f = SQF.figs.get(m);
    if (!f) {
      if (made) continue;
      made = true;
      f = t3Man({ c: m.c, x: m.x, y: m.z }, scene);
      d3Suit(f.o, m.c, true); // (each thing they wear and hold would be one more to draw)
      f.ring.visible = false; // (only your own champion stands in a ring: the owner's choice)
      townTall(f);
      shadeBody(f.g);
      sleeps(f.g, () => !f.g.visible);
      sleeps(f.o, () => !f.o.visible);
      SQF.figs.set(m, f);
    }
    const dx = m.face ? m.face[0] - m.x : m.x - f.px,
      dz = m.face ? m.face[1] - m.z : m.z - f.py;
    f.px = m.x;
    f.py = m.z;
    if (Math.hypot(dx, dz) > 1e-4) f.yaw = Math.atan2(dx, dz);
    const turn = f.yaw + glance(m) - f.o.rotation.y;
    f.o.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12);
    f.g.position.set(m.x, heightAt(m.x, m.z), m.z);
    t3Pace(f, m.mv ? 'walk' : 'idle');
    f.late = (f.late || 0) + dt;
  }
}
/**
 * Moves the bodies of those who can be seen: they walk, stand, work or sit. Anyone out of view (as
 * the camera now stands, shadeFor) keeps still, and catches up on coming into it.
 */
export function sqFolkMove() {
  for (const [m, f] of SQF.figs) {
    if (!f.g.visible) continue;
    f.o.visible = bodySeen(f.g);
    if (!f.o.visible) continue;
    townMotion(f, m, TW.t, f.late);
    f.late = 0;
  }
}
// Soft contact at the feet remains even when the sun casts no shadows. One
// feathered disc, shared by every visible figure, needs no shadow map or texture.
let feet;
function footShade(scene, count) {
  const disc = new THREE.RingGeometry(0, 1, 20, 6).rotateX(-Math.PI / 2),
    p = disc.attributes.position,
    colors = [];
  for (let i = 0; i < p.count; i++) {
    const d = Math.hypot(p.getX(i), p.getZ(i));
    colors.push(1, 1, 1, 0.55 * Math.max(0, 1 - d * d) ** 3);
  }
  disc.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const mat = new THREE.MeshBasicMaterial({
    color: 0x171118,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(disc, mat, count);
  mesh.name = 'foot-shade';
  mesh.frustumCulled = false; // Only visible figures get a copy.
  mesh.renderOrder = -1; // above the street wash, below the champion's gold ring
  scene.add(mesh);
  return { mesh, basis: new THREE.Matrix4() };
}
export function sqFootShade(scene, hero, keepers) {
  // Space for the player, nearby walkers, shopkeepers and a visiting baker.
  const count = SQF.most + 1 + keepers.length;
  if (!feet || feet.mesh.parent !== scene || count > feet.mesh.instanceMatrix.count) {
    if (feet && feet.mesh.parent === scene) {
      feet.mesh.removeFromParent();
      feet.mesh.dispose();
      feet.mesh.material.dispose();
      feet.mesh.geometry.dispose();
    }
    feet = footShade(scene, count + 8);
  }
  const { mesh, basis } = feet;
  mesh.count = 0;
  function place({ x, y, z }) {
    // Shear onto the stair's slope. The small lift keeps the contact patches
    // on the visible treads, whose tops stand above the walking ramp.
    const s = stairAt(x, z)?.stair,
      slope = s ? (s.bottom - s.top) / s.len : 0,
      rx = 0.43 * GROWN,
      rz = 0.35 * GROWN;
    basis.set(
      rx,
      0,
      0,
      x,
      s ? s.dx * slope * rx : 0,
      1,
      s ? s.dz * slope * rz : 0,
      y + 0.028 + (s ? s.rise * 0.5 : 0),
      0,
      0,
      rz,
      z,
      0,
      0,
      0,
      1,
    );
    mesh.setMatrixAt(mesh.count++, basis);
  }
  place(hero.position);
  for (const f of SQF.figs.values()) if (f.g.visible && f.o.visible) place(f.g.position);
  for (const p of keepers) if (p.seen && p.holder.visible) place(p.holder.position);
  mesh.instanceMatrix.needsUpdate = true;
}
/** Speech bubbles, names and the mark on what is near you, over a W x H view seen by cam. */
export function sqOverlay(
  /** @type {any} */ cam,
  /** @type {number} */ W,
  /** @type {number} */ H,
  /** @type {[number,number][]} */ path,
) {
  const cv = /** @type {HTMLCanvasElement} */ (byId('tcv')),
    dpr = window.devicePixelRatio || 1,
    v = new THREE.Vector3(),
    // A spot in the town (x, height over the ground, z) on the screen.
    scr = (/** @type {number} */ x, /** @type {number} */ h, /** @type {number} */ z) => {
      v.set(x, heightAt(x, z) + h, z).project(cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H };
    };
  fitCanvas(cv, W, H, dpr);
  const g = ctx2d(cv);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, W, H);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (path.length) drawWalkTrail(g, scr, path);
  SQF.shown = [];
  for (const m of /** @type {Folk[]} */ (TW.men)) {
    if (m !== TW.you && !SQF.figs.get(m)?.g.visible) continue;
    const p = scr(m.x, 1.5 * GROWN, m.z);
    if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) continue;
    SQF.shown.push({ m, ...p, foot: scr(m.x, 0, m.z) });
    if (m.say) bubble(g, p.x + (m === TW.you ? 18 : 0), p.y - (m === TW.you ? 30 : 16), m.say);
  }
  nearMark('square', g, scr, performance.now());
  headsDraw(g, W, H);
  tfxRain(g, W, H, TW.t);
}
// A speech bubble with a picture in it, popping up over the first moments.
function bubble(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {{ s: string, t: number }} */ say,
) {
  const k = 0.6 + 0.4 * Math.min(1, Math.max(0, (2.5 - say.t) / 0.15));
  g.save();
  g.translate(x, y);
  g.scale(k, k);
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
  g.fillText(say.s, 0, -1);
  g.restore();
}
/** Who a tap at (px, py) on the view is on, or null. */
export function sqFolkAt(/** @type {number} */ px, /** @type {number} */ py) {
  let best = /** @type {Folk | null} */ (null),
    bd = SQF.tap;
  for (const s of SQF.shown) {
    if (s.m === TW.you) continue;
    // Anywhere from their feet to their head.
    const k = Math.max(0, Math.min(1, (py - s.y) / (s.foot.y - s.y || 1))),
      d = Math.hypot(s.x + (s.foot.x - s.x) * k - px, s.y + (s.foot.y - s.y) * k - py);
    if (d < bd) {
      bd = d;
      best = s.m;
    }
  }
  return best;
}

// Anchor the marks to the destination so they stay on the paving as the hero moves.
function drawWalkTrail(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {(x:number,h:number,z:number)=>{x:number,y:number}} */ scr,
  /** @type {[number,number][]} */ path,
) {
  const { x, z } = TW.you;
  let [a, b] = path[path.length - 1],
    gap = 1.25;
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.beginPath();
  if (Math.hypot(a - x, b - z) < 15) {
    const p = scr(a, 0.16, b);
    g.moveTo(p.x, p.y - 7);
    g.lineTo(p.x + 5, p.y);
    g.lineTo(p.x, p.y + 7);
    g.lineTo(p.x - 5, p.y);
    g.closePath();
  }
  for (let i = path.length - 2; i >= -1; i--) {
    const [tx, tz] = i < 0 ? [x, z] : path[i];
    const len = Math.hypot(tx - a, tz - b);
    for (; gap < len; gap += 1.25) {
      const px = a + ((tx - a) * gap) / len,
        pz = b + ((tz - b) * gap) / len,
        d = Math.hypot(px - x, pz - z);
      if (d < 1.1 || d > 15) continue;
      const p = scr(px, 0.12, pz),
        q = scr(px + ((a - tx) / len) * 0.3, 0.12, pz + ((b - tz) / len) * 0.3);
      const angle = Math.atan2(q.y - p.y, q.x - p.x),
        u = 3.6 * Math.cos(angle),
        v = 3.6 * Math.sin(angle);
      g.moveTo(p.x - u - v, p.y - v + u);
      g.lineTo(p.x + u * 0.4, p.y + v * 0.4);
      g.lineTo(p.x - u + v, p.y - v - u);
    }
    gap -= len;
    a = tx;
    b = tz;
  }
  g.strokeStyle = 'rgba(39,23,9,.8)';
  g.lineWidth = 4;
  g.stroke();
  g.strokeStyle = '#ffe199';
  g.lineWidth = 2;
  g.stroke();
  g.restore();
}
