// The people of Stonebridge in 3D (who they are and where they go is js/townsfolk.js): a figure
// for everyone near your champion, and over the view their names, speech bubbles and the mark on
// whatever is near you (js/nearby.js), drawn on the flat canvas laid over it (#tcv).
import { RCOL } from './raid.js';
import { byId, ctx2d, fitCanvas } from './dom.js';
import { EMOJI_FONT, rrect } from './interior.js';
import { nearMark, nearNow } from './nearby.js';
import { heightAt } from './stonebridge.js';
import { t3Free } from './town3d.js';
import { t3Man, t3Pace, t3Stale, townMotion } from './town3dfig.js';
import { tfxOn, tfxRain } from './townfx.js';
import { folkName } from './townsfolk.js';
import { TW } from './townwalk.js';

/** @typedef {import('./townsfolk.js').Folk} Folk */
export const SQF = {
  far: 20, // people this near your champion have a figure on screen
  most: 6, // the nearest this many: each is an animated figure, the dearest thing to draw
  tap: 26, // how near a tap must be to someone, in screen pixels
  /** @type {Map<Folk, any>} */
  figs: new Map(),
  /** @type {any} Shared by the nearby townspeople only. */
  rings: null,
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
/** Moves the figures: everyone near you walks, stands, works or sits where js/townsfolk.js says. */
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
  let made = false,
    count = 0;
  if (SQF.rings && (SQF.rings.parent !== scene || SQF.rings.instanceMatrix.count < SQF.most)) {
    SQF.rings.removeFromParent();
    SQF.rings.dispose();
    t3Free(SQF.rings);
    SQF.rings = null;
  }
  for (const m of near) {
    let f = SQF.figs.get(m);
    if (!f) {
      if (made) continue;
      made = true;
      f = t3Man({ c: m.c, x: m.x, y: m.z }, scene);
      SQF.figs.set(m, f);
      f.ring.visible = false;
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
    townMotion(f, m, TW.t, dt);
    // The batch owns its copies so dropping its first figure cannot dispose them.
    if (!SQF.rings) {
      const material = f.ring.material.clone();
      material.color.set(0xffffff);
      SQF.rings = new THREE.InstancedMesh(f.ring.geometry.clone(), material, SQF.most);
      scene.add(SQF.rings);
    }
    f.ring.updateWorldMatrix(true, false);
    SQF.rings.setMatrixAt(count, f.ring.matrixWorld);
    f.ring.material.color.set(TW.sel?.m === m ? '#ffffff' : m.c.hero ? m.c.col : RCOL[m.c.role]);
    SQF.rings.setColorAt(count++, f.ring.material.color);
  }
  const rings = SQF.rings;
  if (rings) {
    rings.visible = count > 0;
    rings.count = count;
    if (count) {
      rings.instanceMatrix.needsUpdate = true;
      rings.instanceColor.needsUpdate = true;
      rings.computeBoundingSphere();
    }
  }
}
/** Names, speech bubbles and the mark on what is near you, over a W x H view seen by cam. */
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
    const p = scr(m.x, 1.5, m.z);
    if (p.x < -40 || p.x > W + 40 || p.y < -40 || p.y > H + 40) continue;
    SQF.shown.push({ m, ...p, foot: scr(m.x, 0, m.z) });
    if (m.say) bubble(g, p.x + 18, p.y - 30, m.say);
    // (whoever is lit up already has their name on the mark)
    if (nearNow('square')?.key === m) continue;
    const label = folkName(m);
    g.font = '600 10px system-ui, sans-serif';
    g.strokeStyle = 'rgba(0,0,0,.65)';
    g.lineWidth = 3;
    g.strokeText(label, p.x, p.y - 8);
    g.fillStyle = m.mine ? '#ffe9a8' : '#fff';
    g.fillText(label, p.x, p.y - 8);
  }
  nearMark('square', g, scr, performance.now());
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
