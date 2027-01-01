// A battle in 3D: what is drawn flat: the rings, orders and warnings on the floor's decal (and how much
// of the floor needs drawing), then health bars, damage numbers, spells in flight and the gate's
// warning over the screen. Called each frame by d3Draw (js/delve3dframe.js).
import { T3S, byId, ctx2d, fitCanvas } from './dom.js';
import { have } from './core.js';
import { D3, DECAL, d3DecalTex, d3Seen, d3Vis } from './delve3d.js';
import { R, rclamp, rdist } from './raid.js';
import { raidDrawRings, raidDrawSweep } from './raidcontrol.js';
import { raidUnitMarks } from './raidunitmarks.js';
import { fallMarks, ringMark } from './groundmarks.js';
import { underfoot } from './classskillsfx.js';
import { sackMark } from './trollview.js';
import { bossBar, crowded, trickMarks, urgent } from './castmarks.js';
import { SET } from './settings.js';
import { lootDraw } from './loot.js';
import { contractBeacon, contractTarget } from './contractmarker.js';
import { nearMark } from './nearby.js';
import { monLook } from './combat.js';
import { districtBanner, fxDraw } from './fx.js';
import { boltMark, clawMark, dustPuff, hitGlints, slashMark } from './hitfx.js';
import { buffMotes, selfHealGlow, woundMarks } from './woundmarks.js';
import { hitNumbers } from './hitnumbers.js';
import { bannersUp, supportMarks } from './supportmarks.js';
import { drawHeal } from './healcast.js';
import { tfxVignette } from './townfx.js';
import { d3Mood } from './delve3dlight.js';

// Stands in for the floor canvas to learn how much of it a drawing would cover, without drawing:
// it follows the shapes' outlines (and where translate moves them) in level units. Anything it
// does not know counts as covering everything.
const extent = {
  x0: 0,
  y0: 0,
  x1: 0,
  y1: 0,
  ox: 0,
  oy: 0,
  turned: false,
  /** @type {[number, number, boolean][]} */
  saved: [],
  clear() {
    this.x0 = this.y0 = Infinity;
    this.x1 = this.y1 = -Infinity;
    this.ox = this.oy = this.saved.length = 0;
    this.turned = false;
  },
  /** @param {number} x @param {number} y @param {number} r */
  add(x, y, r) {
    // Turned round (ox, oy), a point may be anywhere at its distance from it.
    if (this.turned) ((r += Math.hypot(x, y)), (x = y = 0));
    x += this.ox;
    y += this.oy;
    r += 5; // (half the widest line, and its soft edge)
    this.x0 = Math.min(this.x0, x - r);
    this.y0 = Math.min(this.y0, y - r);
    this.x1 = Math.max(this.x1, x + r);
    this.y1 = Math.max(this.y1, y + r);
  },
};
const still = () => {};
/** @type {Record<string, Function>} */
const FEEL = {
  save: () => extent.saved.push([extent.ox, extent.oy, extent.turned]),
  restore: () => ([extent.ox, extent.oy, extent.turned] = extent.saved.pop() || [0, 0, false]),
  translate(/** @type {number} */ x, /** @type {number} */ y) {
    if (extent.turned) return extent.add(0, 0, 1e6);
    extent.ox += x;
    extent.oy += y;
  },
  rotate: () => (extent.turned = true),
  arc: (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r) =>
    extent.add(x, y, r),
  moveTo: (/** @type {number} */ x, /** @type {number} */ y) => extent.add(x, y, 0),
  lineTo: (/** @type {number} */ x, /** @type {number} */ y) => extent.add(x, y, 0),
  fillRect: (/** @type {number} */ x, /** @type {number} */ y, w = 0, h = 0) => {
    extent.add(x, y, 0);
    extent.add(x + w, y + h, 0);
  },
  beginPath: still,
  closePath: still,
  setLineDash: still,
  fill: still,
  stroke: still,
};
const feel = /** @type {CanvasRenderingContext2D} */ (
  /** @type {unknown} */ (
    new Proxy(FEEL, {
      get: (known, k) => known[/** @type {string} */ (k)] || (() => (extent.add(0, 0, 1e6), feel)),
      set: () => true, // (colours and widths)
    })
  )
);
// The level's part of the floor that the screen shows, a little more all round: what is marked beyond it
// is not sent to the graphics chip. (A view up to the sky, which no battle has, would show all of it.)
/** @type {{ v?: import('three').Vector3, x0: number, y0: number, x1: number, y1: number }} */
const corner = { x0: 0, y0: 0, x1: 0, y1: 0 };
/** @param {import('three').Camera} cam */
function floorSeen(cam) {
  const v = (corner.v ||= new THREE.Vector3()),
    eye = cam.position;
  corner.x0 = corner.y0 = Infinity;
  corner.x1 = corner.y1 = -Infinity;
  for (const [a, b] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    v.set(a, b, 0.5).unproject(cam).sub(eye);
    const far = v.y < -0.01 ? -eye.y / v.y : 1e6,
      x = (eye.x + v.x * far) / T3S,
      y = (eye.z + v.z * far) / T3S;
    corner.x0 = Math.min(corner.x0, x - 12);
    corner.y0 = Math.min(corner.y0, y - 12);
    corner.x1 = Math.max(corner.x1, x + 12);
    corner.y1 = Math.max(corner.y1, y + 12);
  }
  return corner;
}
// The floor canvas: ability ranges, champions' orders and marks, where the party is headed, and
// rings from taps and spells, painted in level coordinates over the area in view.
export function d3Decal(look) {
  have(D3);
  have(D3.decal);
  const decal = D3.decal,
    across = DECAL.across,
    full = DECAL.sizes[DECAL.sizes.length - 1],
    unit = across / full, // level units to a pixel
    left = look.x / T3S - across / 2,
    top = look.z / T3S - 160 - across / 2;
  extent.clear();
  d3Marks(feel);
  // The pixels covered, of the full-size canvas; they start on a step of 16 so that its smaller
  // copies for far away (mipmaps) come out the same whichever size is used.
  const from = (/** @type {number} */ v) => Math.max(0, Math.floor(v / unit / 16) * 16),
    to = (/** @type {number} */ v) => Math.min(full, Math.ceil(v / unit)),
    seen = floorSeen(D3.cam),
    px = from(Math.max(extent.x0, seen.x0) - left),
    py = from(Math.max(extent.y0, seen.y0) - top),
    wide = to(Math.min(extent.x1, seen.x1) - left) - px,
    high = to(Math.min(extent.y1, seen.y1) - top) - py;
  decal.visible = wide > 0 && high > 0;
  if (!decal.visible) return;
  const size = (/** @type {number} */ need) => DECAL.sizes.find(s => s >= need) || full,
    w = size(wide),
    h = size(high),
    tex = d3DecalTex(w, h),
    cv = /** @type {HTMLCanvasElement} */ (tex.image),
    x = ctx2d(cv),
    k = 1 / unit;
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, w, h);
  x.setTransform(k, 0, 0, k, -left * k - px, -top * k - py);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  d3Marks(x);
  tex.needsUpdate = true;
  decal.material.map = tex;
  decal.position.set((left + (px + w / 2) * unit) * T3S, 0.02, (top + (py + h / 2) * unit) * T3S);
  decal.scale.set(w * unit * T3S, h * unit * T3S, 1);
}
/** What is drawn on the floor now. @param {CanvasRenderingContext2D} x */
function d3Marks(x) {
  raidDrawRings(x);
  const hv = R.pv && R.pv.ring && R.pv.ring.heal ? R.pv.ring : null;
  R.units.forEach(u => !u.dead && raidUnitMarks(x, u, hv));
  R.fx.forEach(f => {
    if (f.k === 'sweep') return raidDrawSweep(x, f);
    if (f.k === 'ring' && !underfoot(f)) ringMark(x, f);
  });
}
// The boss's bar, casts and lit fuses, over everything else. The message at the top would hide those
// behind it: they show just under it.
/** @typedef {{ x: number, y: number }} Pt */
/** @param {CanvasRenderingContext2D} x @param {[any, Pt, Pt][]} last monster, over its head, its keg */
function urgentMarks(x, last) {
  const at = byId('rcv').getBoundingClientRect(),
    said = R.msgT > 0 ? byId('rmsg').getBoundingClientRect() : null,
    clear = (/** @type {Pt} */ p, /** @type {number} */ up) =>
      said && p.x + 30 > said.left - at.left && p.x - 30 < said.right - at.left && p.y > 0
        ? { x: p.x, y: Math.max(p.y, said.bottom - at.top + up) }
        : p;
  for (const [g, p, keg] of last.sort((a, b) => a[1].y - b[1].y)) {
    if (g.boss && g.aggro) bossBar(x, g, clear(p, 6));
    trickMarks(x, g, clear(p, 26), keg);
  }
}
// Screen overlay for health, leadership, damage, spells and lighting.
export function d3Overlay(W, H) {
  have(D3);
  const cv = /** @type {HTMLCanvasElement} */ (byId('rcv')),
    dpr = window.devicePixelRatio || 1;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  const x = ctx2d(cv),
    v = new THREE.Vector3(),
    cam = D3.cam,
    scr = (px, h, py) => {
      v.set(px * T3S, h, py * T3S).project(cam);
      return { x: ((v.x + 1) / 2) * W, y: ((1 - v.y) / 2) * H, ok: v.z < 1 };
    };
  /** @type {any[]} */
  const shown = [];
  D3.scr = shown;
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
  if (R.mode === 'raid') {
    for (const camp of R.map.camps) {
      if (!d3Seen(camp)) continue;
      const foot = scr(camp.x + 52, 0, camp.y - 10);
      if (!foot.ok || foot.y < 0 || foot.y > H + 120 || foot.x < -80 || foot.x > W) continue;
      const tip = scr(camp.x + 52, 2.5, camp.y - 10);
      districtBanner(x, camp, foot.x, foot.y, rclamp((foot.y - tip.y) / 67, 0.65, 1.25));
    }
  }
  // (Not a heap well below the picture: one nearly under the camera would be drawn without end, over
  // the whole screen, as its size is how tall it looks from there.)
  const inSight = (/** @type {number} */ px, /** @type {number} */ h, /** @type {number} */ py) => {
    const p = scr(px, h, py);
    return { ...p, ok: p.ok && p.y < H + 120 };
  };
  lootDraw(x, inSight, 12 * (SET.ts || 1));
  nearMark('raid', x, scr, performance.now());
  bannersUp(x, scr);
  R.units.forEach(u => {
    const p = scr(u.x, 1.45, u.y);
    shown.push({ o: u, unit: 1, p, foot: scr(u.x, 0, u.y), mid: scr(u.x, 0.7, u.y) });
    if (u.dead || !p.ok || p.y > H + 120) return; // (well below the picture: as with the heaps)
    // A Shield Bubble: a faint sphere round the body (flickering out in its last second).
    if (u.bubT > 0) {
      const m = scr(u.x, 0.75, u.y),
        e = scr(u.x + 20, 0.75, u.y),
        r = Math.max(14, Math.abs(e.x - m.x) * 1.15),
        a = u.bubT < 1 ? 0.5 + 0.5 * Math.sin(R.t * 20) : 1,
        gr = x.createRadialGradient(m.x - r * 0.3, m.y - r * 0.35, r * 0.1, m.x, m.y, r);
      gr.addColorStop(0, `rgba(230,248,255,${0.22 * a})`);
      gr.addColorStop(0.7, `rgba(143,216,255,${0.1 * a})`);
      gr.addColorStop(1, `rgba(143,216,255,${0.32 * a})`);
      x.fillStyle = gr;
      x.strokeStyle = `rgba(200,238,255,${0.5 * a})`;
      x.lineWidth = 1.5;
      x.beginPath();
      x.arc(m.x, m.y, r, 0, 7);
      x.fill();
      x.stroke();
    }
    bar(p, 30, u.hp / u.max, u.hp / u.max > 0.35 ? '#4fd17a' : '#e0402a');
    const mid = scr(u.x, 0.7, u.y);
    woundMarks(x, u, { x: p.x - 15, y: p.y }, mid);
    buffMotes(x, u, mid);
    supportMarks(x, u, { x: p.x + 15, y: p.y });
    selfHealGlow(x, u, mid, 1.4);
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
      x.font = `600 ${11 * (SET.ts || 1)}px system-ui, sans-serif`;
      x.fillStyle = '#ffe9a8';
      x.fillText(u.tag, p.x, p.y - 20);
    }
  });
  const crowd = crowded(),
    /** @type {[any, {x: number, y: number}, {x: number, y: number}][]} */
    last = [];
  R.gobs.forEach(g => {
    if (g.dead || g.breach || R.t < g.spawnAt || !d3Vis(g)) return;
    // How tall it stands: Quaternius' monsters ('q-' bodies: goblins, imps) are made half the
    // height of Kenney's.
    const t = monLook(g),
      tall = t.body?.startsWith('q-') ? 1.7 : 3.4,
      h = (t.wolf ? 0.9 : (t.s ?? 1) * tall) * (g.boss ? 1.5 : 1) + (g.mini ? 0.45 : 0.2),
      p = scr(g.x, h, g.y);
    shown.push({ o: g, p, foot: scr(g.x, 0, g.y), mid: scr(g.x, h / 2, g.y) });
    if (!p.ok) return;
    const wide = g.boss ? 58 : 24;
    const hurt = g.aggro && g.hp < g.max;
    // What must be seen at once comes last, over the numbers.
    if (urgent(g) || g.boss) last.push([g, p, scr(g.x, 1.2, g.y - 6)]);
    else trickMarks(x, g, p, scr(g.x, 1.2, g.y - 6));
    x.globalAlpha = crowd && !urgent(g) && g !== R.lead?.order?.g ? 0.5 : 1;
    if (hurt && !g.boss) bar(p, wide, g.hp / g.max, '#d33');
    supportMarks(x, g, { x: p.x + wide / 2, y: p.y });
    x.globalAlpha = 1;
    woundMarks(x, g, hurt ? { x: p.x - wide / 2, y: p.y } : null, scr(g.x, h * 0.45, g.y));
    if (g.taunt > 0) {
      x.font = 'bold 14px sans-serif';
      x.fillStyle = '#ffb347';
      x.fillText('!', p.x, p.y - 10);
    }
  });
  // The guards of the opening's street, and the necromancer's dead: a friend's bar, not a monster's.
  for (const k of R.clones) {
    if (!k.guard && !k.minion) continue;
    const p = scr(k.x, 1.45, k.y);
    if (p.ok) bar(p, 26, k.hp / k.max, k.guard ? '#6fa8e8' : '#9dff9a');
  }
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
      if (f.k === 'bolt') return boltMark(x, a, b, f.col);
      x.strokeStyle = f.k === 'beam' ? 'rgba(125,255,168,.75)' : '#efe4c8';
      x.lineWidth = 2.5;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(a.x, a.y);
      x.lineTo(b.x, b.y);
      x.stroke();
    } else if (f.k === 'slash' || f.k === 'claw') {
      const p = scr(f.x, 0.7, f.y);
      if (f.k === 'slash') slashMark(x, p.x, p.y, f.a, f.t / 0.2, 1.2, f.cut);
      else clawMark(x, p.x, p.y, f.t / 0.15, 1.1);
    } else if (f.k === 'heal') {
      const p = scr(f.x, 1.1, f.y);
      if (p.ok) drawHeal(x, p.x, p.y, f.t);
    } else if (f.k === 'ring') fallMarks(x, f, scr);
    else if (f.k === 'sack') sackMark(x, f, scr, 1.3);
    else if (f.k === 'puff') {
      const p = scr(f.x, 0.2, f.y);
      dustPuff(x, p.x, p.y, f.t, 1.3);
    }
  });
  // Sparks and blood (js/fx.js), and the glint of each blow.
  fxDraw(x, q => scr(q.x, 0.55, q.y), 1.4);
  hitGlints(x, scr);
  const contract = contractTarget(R);
  if (contract) {
    const p = scr(contract.x, 0, contract.y);
    if (p.ok && p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H + 70)
      contractBeacon(x, contract, p.x, p.y, R.t, Math.min(72, Math.max(20, p.y - 24)));
  }
  hitNumbers(x, t => scr(t.x, 1.3, t.y), 13 * (SET.ts || 1));
  if (last.length) urgentMarks(x, last);
  if (R.map.daylight) return;
  if (D3.sun) tfxVignette(x, 0, 0, W, H);
  else d3Mood(x, W, H, scr);
}
