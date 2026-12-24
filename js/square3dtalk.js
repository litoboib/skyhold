// What people in Stonebridge show over their heads, on the flat canvas over the 3D view: names
// with their post under them ("[Blacksmith]"), the "..." bubble and the outline of whoever you
// can talk to, short lines from people close by, and who greets you as you come up. Also moves the view up while the
// conversation box (js/talkbox.js) is open, so it covers nobody. Looks only.
import { t } from './text.js';
import { S } from './core.js';
import { byId } from './dom.js';
import { callEnd, callOut, calling } from './callbox.js';
import { championFace } from './hero.js';
import { figFaceOf } from './fig3d.js';
import { keyScene } from './keys.js';
import { JOB } from './buildings.js';
import { ROOMTALK } from './life.js';
import { SET } from './settings.js';
import { clash, relV } from './relationships.js';
import { heightAt } from './stonebridgeground.js';
import { SBP, claim, fits } from './square3dplaces.js';
import { SQ } from './square3d.js';
import { keeperOf, keeperWords } from './square3dkeepers.js';
import { SQF } from './square3dfolk.js';
import { TW, twTalking } from './townwalk.js';
import { nearNow } from './nearby.js';
import { rrect } from './interiordraw.js';
import { tfxOn } from './townfx.js';
import { wxNow } from './weather.js';

/**
 * Someone with a name or a post on screen. key: the person in town (js/townsfolk.js) or the
 * shopkeeper (SQ.keepers); x, y: over their head, in pixels; d: how far from your champion.
 * @typedef {{ key: any, name: string, title: string, x: number, y: number, d: number }} Head
 * @typedef {{ key: any, text: string, rows: string[], w: number, h: number, side: number,
 *   from: number, until: number, box: DOMRect | null }} Line
 */
export const HEADS = {
  close: 9, // people this near your champion may say something (units)
  lines: 3, // the most lines at once (one less on a short screen)
  labels: 9, // the most names at once besides yours (5 on a short screen)
  /** Everyone on screen now, nearest first. @type {Head[]} */
  list: [],
  /** The names drawn this frame, and where. @type {{ h: Head, box: DOMRect }[]} */
  named: [],
  /** What people nearby are saying. @type {Line[]} */
  said: [],
  /** Who shows the "..." bubble and the outline. @type {any} */
  who: null,
  next: 2.5, // when (TW.t) someone may speak up again
};
const FONT = '"Nunito Sans", system-ui, sans-serif',
  short = (/** @type {number} */ H) => H < 420;
const size = (/** @type {number} */ H) => (short(H) ? 12 : 14) * (SET.ts || 1);
/** How tall someone's name is over a view H high, with their post under it if they have one. */
const tall = (/** @type {Head} */ h, /** @type {number} */ H) =>
  Math.round(size(H) * 1.15) * ((h.name ? 1 : 0) + (h.title ? 1 : 0));

/** @type {Map<string, number>} */
const widths = new Map();
function wide(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {string} */ font,
  /** @type {string} */ s,
) {
  const k = font + s;
  let w = widths.get(k);
  if (w === undefined) {
    if (widths.size > 400) widths.clear();
    g.font = font;
    // (Not kept until the game's letters have come: they are of another width.)
    w = g.measureText(s).width;
    if (document.fonts.status === 'loaded') widths.set(k, w);
  }
  return w;
}
/** The post someone in town really has: their job at a building, or their guard duty. */
export function titleOf(/** @type {import('./townsfolk.js').Folk} */ m) {
  if (m.mine) return '';
  if (m.r === 'post') return t('sq.title.post');
  if (m.r === 'patrol') return t('sq.title.patrol');
  if (m.r !== 'work') return '';
  const p = S.plots.find(p => p && p.hp > 0 && p.w?.includes(m.c.name));
  return (p && /** @type {Record<string, { t: string }>} */ (JOB)[p.k]?.t) || '';
}
// Whoever you talk to, are walking up to, or could talk to from where you stand.
function lit() {
  const s = TW.sel,
    n = nearNow('square');
  if (s?.m) return s.m;
  if (s) return keeperOf(s.q);
  return n?.person ? (n.key.c ? n.key : keeperOf(n.key.q)) : null;
}
/**
 * Finds where everyone's head is on a W x H view, and gives each name its room: yours, then
 * whoever is lit up, then the nearest. Called before the signs over doors take theirs.
 */
export function headsPlace(
  /** @type {any} */ cam,
  /** @type {number} */ W,
  /** @type {number} */ H,
) {
  const v = new THREE.Vector3(),
    g = /** @type {CanvasRenderingContext2D} */ (
      /** @type {HTMLCanvasElement} */ (document.getElementById('tcv')).getContext('2d')
    ),
    list = /** @type {Head[]} */ ([]);
  HEADS.who = lit();
  const add = (key, name, title, x, z) => {
    v.set(x, heightAt(x, z) + 1.5, z).project(cam);
    const sx = ((v.x + 1) / 2) * W,
      sy = ((1 - v.y) / 2) * H;
    if (v.z > 1 || sx < 0 || sx > W || sy < 0 || sy > H) return;
    list.push({ key, name, title, x: sx, y: sy, d: Math.hypot(x - SQ.x, z - SQ.z) });
  };
  for (const m of TW.men)
    if (m === TW.you) add(m, m.c.name, '', m.x, m.z);
    else if (SQF.figs.get(m)?.g.visible)
      add(m, (m.c.hero ? m.c.crest + ' ' : '') + m.c.name, titleOf(m), m.x, m.z);
  for (const p of SQ.keepers)
    add(p, p.k.name ? t(p.k.name) : '', t(p.k.title), p.holder.position.x, p.holder.position.z);
  const rank = (/** @type {Head} */ h) => (h.key === TW.you ? -2 : h.key === HEADS.who ? -1 : h.d);
  HEADS.list = list.sort((a, b) => rank(a) - rank(b));
  HEADS.named = [];
  const px = size(H),
    font = `700 ${px}px ${FONT}`;
  const k = SET.ts || 1;
  for (const h of list) {
    if (HEADS.named.length > (short(H) ? 5 : HEADS.labels)) break;
    const you = h.key === TW.you,
      // Over the "..." bubble, or the little picture that pops up as they talk.
      up = you ? 5 : h.key === HEADS.who || h.key.say ? 31 * (SET.ts || 1) : 5,
      w = Math.max(wide(g, font, h.name), h.title ? wide(g, font, `[${h.title}]`) : 0),
      tl = tall(h, H),
      box = new DOMRect(h.x - w / 2, h.y - up - tl, w, tl);
    const bad = () => !fits(box) || box.x < 2 || box.right > W - 2 || box.y < 2;
    // Whoever is lit up is always named if it can be: higher up, or beside their bubble.
    if (h.key === HEADS.who) {
      const { x, y } = box,
        side = w / 2 + 20 * k;
      for (const [dx, dy] of [
        [0, 0],
        [0, -10],
        [0, -20],
        [-side, 24 * k],
        [side, 24 * k],
      ]) {
        box.x = x + dx;
        box.y = y + dy;
        if (!bad()) break;
      }
    }
    const room = you || !bad();
    if (h.key === HEADS.who) claim(new DOMRect(h.x - 16 * k, h.y - 28 * k, 32 * k, 26 * k));
    if (!room) continue;
    claim(box);
    HEADS.named.push({ h, box });
  }
}
/** Draws names, bubbles and what people say over a W x H view. */
export function headsDraw(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {number} */ W,
  /** @type {number} */ H,
) {
  const px = size(H),
    step = Math.round(px * 1.15);
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.font = `700 ${px}px ${FONT}`;
  g.strokeStyle = 'rgba(12,9,6,.88)';
  g.lineWidth = 3.2;
  for (const { h, box } of HEADS.named) {
    const you = h.key === TW.you;
    const x = box.x + box.width / 2;
    let y = box.y + step / 2;
    for (const [s, col] of [
      [h.name, you ? '#ffffff' : '#c4e2f2'],
      [h.title && `[${h.title}]`, '#e8c08a'],
    ]) {
      if (!s) continue;
      g.strokeText(s, x, y);
      g.fillStyle = col;
      g.fillText(s, x, y);
      y += step;
    }
  }
  g.restore();
  const who = HEADS.list.find(h => h.key === HEADS.who);
  if (who && !who.key.say)
    dots(g, who.x, who.y - 17 * (SET.ts || 1), (short(H) ? 0.88 : 1) * (SET.ts || 1));
  speak(g, W, H);
}
// The small glowing "..." bubble: this one can be talked to.
function dots(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ k,
) {
  g.save();
  g.translate(x, y + (tfxOn() ? Math.sin(TW.t * 3) * 1.2 : 0));
  g.scale(k, k);
  g.shadowColor = '#ffdf86';
  g.shadowBlur = 14;
  g.fillStyle = '#fff3c9';
  g.beginPath();
  g.ellipse(0, -1, 15, 9.5, 0, 0, 7);
  g.fill();
  g.beginPath();
  g.moveTo(-5, 6);
  g.lineTo(-3, 14);
  g.lineTo(4, 7);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = '#6d5a35';
  for (const i of [-1, 0, 1]) {
    g.beginPath();
    g.arc(i * 6.5, -1, 2, 0, 7);
    g.fill();
  }
  g.restore();
}

// ---------- what people nearby say ----------
/** @type {WeakMap<object, number>} */
const quiet = new WeakMap(); // when (TW.t) each may speak again
const pickOne = (/** @type {string[]} */ a) => a[Math.floor(Math.random() * a.length)];
/** A short line for someone close by: what they are doing, or the weather. */
export function lineOf(/** @type {any} */ key) {
  const c = key.c,
    w = wxNow(),
    out = [t('sq.say.' + (key.duty || 'strolling'))];
  if (c.grief) out.push(t('sq.say.grief', { name: c.grief.n }));
  if (!['clear', 'cloudy'].includes(w.k)) out.push(t('sq.say.' + w.k));
  else if (w.phase === 'night') out.push(t('sq.say.night'));
  if (key.r === 'wander') out.push(ROOMTALK.warm[3]);
  return pickOne(out);
}
// Someone near speaks up now and then, if there is room for it over their head.
function speakUp(/** @type {CanvasRenderingContext2D} */ g, /** @type {number} */ H) {
  if (HEADS.said.length >= (short(H) ? HEADS.lines - 1 : HEADS.lines) || TW.t < HEADS.next) return;
  const may = HEADS.list.filter(
    h =>
      h.key !== TW.you &&
      h.key.c && // (a shopkeeper speaks to you: callsYou)
      h.key !== HEADS.who &&
      h.d < HEADS.close &&
      !(TW.t < (quiet.get(h.key) || 0)) &&
      !HEADS.said.some(s => s.key === h.key),
  );
  HEADS.next = TW.t + 0.4;
  if (!may.length) return;
  const h = may[Math.floor(Math.random() * may.length)],
    text = lineOf(h.key),
    px = size(H),
    font = `600 ${px}px ${FONT}`,
    rows = [''];
  if (HEADS.said.some(s => s.text === text)) return;
  // Broken into rows of a small box's width.
  for (const word of text.split(' ')) {
    const at = rows.length - 1,
      row = rows[at] ? rows[at] + ' ' + word : word;
    if (rows[at] && wide(g, font, row) > px * 12.5) rows.push(word);
    else rows[at] = row;
  }
  const line = {
    key: h.key,
    text,
    rows,
    w: Math.max(...rows.map(r => wide(g, font, r))) + 18,
    h: rows.length * Math.round(px * 1.25) + 11,
    side: 0,
    from: TW.t,
    until: TW.t + 3 + text.length * 0.05,
    box: null,
  };
  // Over their head, or leaning to a side: the first that is clear, and they keep to it.
  for (line.side of [0, 0.42, -0.42]) if (roomFor(line, h, H, g)) break;
  if (!line.box) return;
  HEADS.said.push(line);
  quiet.set(h.key, TW.t + 16 + Math.random() * 10);
  HEADS.next = TW.t + 1.2 + Math.random() * 2;
}
function roomFor(
  /** @type {Line} */ s,
  /** @type {Head} */ h,
  /** @type {number} */ H,
  /** @type {CanvasRenderingContext2D} */ g,
) {
  const box = new DOMRect(h.x - s.w / 2 + s.side * s.w, h.y - 5 - tall(h, H) - 12 - s.h, s.w, s.h);
  const W = (g.canvas.width / g.canvas.height) * H,
    ok = box.x > 6 && box.right < W - 6 && box.y > 38 && box.bottom < H - 54 && fits(box);
  s.box = ok ? box : null;
  return ok;
}
function speak(
  /** @type {CanvasRenderingContext2D} */ g,
  /** @type {number} */ W,
  /** @type {number} */ H,
) {
  // Where each stands this frame. One who walks off, or whose spot is needed, falls silent.
  HEADS.said = HEADS.said.filter(s => {
    const h = HEADS.list.find(h => h.key === s.key);
    if (!h || h.key === HEADS.who || h.d > HEADS.close + 2 || TW.t > s.until) return false;
    if (!roomFor(s, h, H, g)) return false;
    claim(/** @type {DOMRect} */ (s.box));
    return true;
  });
  speakUp(g, H);
  callsYou();
  const px = size(H),
    step = Math.round(px * 1.25);
  g.save();
  g.font = `600 ${px}px ${FONT}`;
  g.textAlign = 'left';
  g.textBaseline = 'middle';
  for (const s of HEADS.said) {
    const b = /** @type {DOMRect} */ (s.box),
      h = /** @type {Head} */ (HEADS.list.find(h => h.key === s.key));
    g.globalAlpha = tfxOn() ? Math.min(1, (TW.t - s.from) / 0.25, (s.until - TW.t) / 0.35) : 1;
    if (g.globalAlpha <= 0) continue;
    g.fillStyle = 'rgba(15,12,9,.8)';
    g.strokeStyle = 'rgba(150,122,84,.6)';
    g.lineWidth = 1;
    rrect(g, b.x, b.y, b.width, b.height, 4);
    g.fill();
    g.stroke();
    const tip = Math.max(b.x + 10, Math.min(b.right - 10, h.x));
    g.beginPath();
    g.moveTo(tip - 5, b.bottom);
    g.lineTo(tip, b.bottom + 6);
    g.lineTo(tip + 5, b.bottom);
    g.fill();
    g.fillStyle = '#dcae80';
    s.rows.forEach((r, i) => g.fillText(r, b.x + 9, b.y + 6 + step * (i + 0.5)));
  }
  g.restore();
}

// ---------- someone speaks to you ----------
/** How near you must come, and how long until the same one calls again (seconds in town). */
export const CALLS = { near: 4.5, again: 240, gap: 14, next: 3 };
/** @type {WeakMap<object, number>} */
const called = new WeakMap();
// As you come up to a shopkeeper or a champion they greet you, in the small box low in the middle
// (js/callbox.js): one at a time, not the same one over and over, and never over a panel.
function callsYou() {
  if (
    TW.msg ||
    TW.guide ||
    TW.pickWho ||
    TW.sel ||
    keyScene() !== 'square' ||
    !byId('settings').hidden
  )
    return callEnd();
  if (TW.t < CALLS.next || calling()) return;
  const h = HEADS.list.find(
    h =>
      h.key !== TW.you &&
      h.d < CALLS.near &&
      // (A shopkeeper only calls you in when there is a shop: built, and whole.)
      (h.key.c || SBP.list.some(p => keeperOf(p.q) === h.key)) &&
      TW.t >= (called.get(h.key) || 0) &&
      !HEADS.said.some(s => s.key === h.key),
  );
  if (!h) return;
  const { c, k, holder } = h.key,
    you = TW.you.c;
  let words = k && keeperWords(k, 'says', SBP.list.find(p => p.q && keeperOf(p.q) === h.key)?.q);
  if (c) {
    const bond = relV(you.name, c.name);
    words =
      clash(you, c) || bond <= -30
        ? ROOMTALK.clash[1]
        : t(bond >= 30 ? 'sq.call.friend' : 'sq.call.hello', { name: you.name });
  }
  const face = (/** @type {boolean} */ later) =>
    c ? championFace(c, later) : figFaceOf(k.model, holder, later);
  callOut(/** @type {HTMLElement} */ (SQ.host), {
    name: c?.name || h.name || h.title,
    words,
    face,
  });
  called.set(h.key, TW.t + CALLS.again);
  quiet.set(h.key, Math.max(quiet.get(h.key) || 0, TW.t + 12));
  CALLS.next = TW.t + CALLS.gap;
}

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
