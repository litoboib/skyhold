// Keyboard play on a computer, and spoken descriptions of the views drawn on a canvas.
// The town and building interiors: arrow keys or WASD walk your champion, Enter or Space
// goes to whoever or whatever is nearest, Escape closes its panel. Battles and dungeons: 1-5 pick
// a champion, the arrow keys move them (or the party's leader), Shift dashes, Escape lets go of them.
import { t } from './text.js';
import { byId } from './dom.js';
import { R } from './raid.js';
import { raidSelect, raidWheelUnit } from './raidcontrol.js';
import { miniIsOpen, miniToggle } from './minimap.js';
import { dashNow } from './slidedash.js';
import { raidOrderMove } from './raidorders.js';
import { asideNext, delveLead, delveShown, delveTap } from './delve.js';
import { IN, inPanel } from './interior.js';
import { iBlocked } from './interiorwalk.js';
import { TW, twNext, twStop } from './townwalk.js';
import { twTalking } from './townwalkpanel.js';
import { NEAR, nearOf, nearUse } from './nearby.js';
import { SQ } from './square3d.js';

const KEY_DIR = {
  ArrowUp: [0, -1],
  w: [0, -1],
  ArrowDown: [0, 1],
  s: [0, 1],
  ArrowLeft: [-1, 0],
  a: [-1, 0],
  ArrowRight: [1, 0],
  d: [1, 0],
};
const keysHeld = new Set();
let keyRaf = 0;
// The on-screen stick's direction (js/stick.js), or null when no thumb is on it.
/** @type {number[] | null} */
let stickDir = null;
// What the stick wants called if the battle's screen goes away.
/** @type {(() => void) | undefined} */
let stickGone;

// Which keyboard-driven view is on screen: 'raid', 'inside', 'square' or ''.
export function keyScene() {
  // (Asked several times a second: with no such view open, the page is not looked at.)
  if (!R && !IN && !SQ.open) return '';
  const shown = id => {
    const e = document.getElementById(id);
    return !!(e && e.getClientRects().length);
  };
  // (Nor under a window that covers it: the stick would be drawn over the open pack.)
  if (shown('journal') || shown('taxdlg') || shown('rrecipes')) return '';
  if (R && shown('rcv')) return 'raid';
  if (IN && shown('icv')) return 'inside';
  // The town, Stonebridge (js/square3d.js).
  if (SQ.open && shown('townwalk') && TW) return 'square';
  return '';
}
// Keys go to the game only when no field, list or dialog wants them.
function keyFree(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const tg = /** @type {HTMLElement} */ (e.target);
  if (tg && /^(INPUT|SELECT|TEXTAREA)$/.test(tg.tagName)) return false;
  return byId('settings').hidden;
}
/** The way the player steers now, by the stick or held keys: one long, or null. */
export const steerDir = () => {
  if (stickDir) return stickDir;
  let dx = 0,
    dy = 0;
  keysHeld.forEach(k => {
    const d = KEY_DIR[k];
    if (d) {
      dx += d[0];
      dy += d[1];
    }
  });
  const l = Math.hypot(dx, dy);
  return l ? [dx / l, dy / l] : null;
};
/** The same as an angle, or undefined. */
export const steerAngle = () => {
  const d = steerDir();
  return d ? Math.atan2(d[1], d[0]) : undefined;
};

// Walking with held keys: each frame your champion heads a short step that way, if it is clear.
function keyWalk() {
  keyRaf = 0;
  const dir = steerDir(),
    sc = keyScene();
  // Stonebridge walks by direction (js/square3d.js), and stands still while it is out of sight.
  SQ.dir = sc === 'square' ? dir : null;
  if (sc === 'square') {
    if (dir) keyRaf = requestAnimationFrame(keyWalk);
    return;
  }
  if (!dir || sc !== 'inside') return;
  const you = IN.you;
  if (you) {
    // Straight on if it is clear, else sliding along whatever is in the way.
    const tries = [dir, [Math.sign(dir[0]), 0], [0, Math.sign(dir[1])]];
    for (const [dx, dy] of tries) {
      if (!dx && !dy) continue;
      const step = [24, 12].find(st => !iBlocked(you.x + dx * st, you.y + dy * st));
      if (step) {
        you.path = [{ x: you.x + dx * step, y: you.y + dy * step }];
        break;
      }
    }
    if (IN.sel) {
      IN.sel = null;
      IN.arrive = false;
      IN.msg = '';
      inPanel();
    }
  }
  keyRaf = requestAnimationFrame(keyWalk);
}
// Leading the party (exploring a dungeon, or the Mist) with a held stick or held arrow keys. A
// steady thumb sends no events, so the short step is renewed here, in battle time. While anyone
// casts or dodges the march waits, touching nothing, and then goes on by itself; whoever leads
// now is the one who walks. A fight that begins stops the step they were on (js/delve.js) and no
// more: the thumb still down walks on (the owner, 25 December 2026: a shot that woke a pack left
// them standing), and so does whoever leads after one who fell (the owner, 27 December 2026). A new
// order ends it: then it takes a new touch or key press.
const STRIDE = 48; // how far ahead each step of a march is ordered
const MARCH_EVERY = 0.2; // seconds between a march's steps
/** @type {{ raid: any, leader: any, orders: any[], dest: any, own: boolean,
 *   auto: boolean, fought: boolean, last: number, gone?: () => void } | null} */
let march = null;
let marchFrame = 0;
// own: R.dest is this march's. (An order from elsewhere may have set another: that one stays.)
/** @param {boolean} halt stop at once, rather than finish the last short step */
function endMarch(halt) {
  cancelAnimationFrame(marchFrame);
  if (halt && march?.own && R === march.raid && R.dest === march.dest) R.dest = null;
  march = null;
}
/** @param {() => void} [gone] called if the battle's screen goes away meanwhile */
function startMarch(gone) {
  endMarch(false);
  march = {
    raid: R,
    leader: R.lead,
    orders: R.units.map(u => u.order),
    dest: R.dest,
    own: false,
    auto: !!R.mist?.auto,
    fought: !!R.fightWas,
    last: -Infinity,
    gone,
  };
  marchStep();
}
// Whether something else has taken the party over since the last look.
function marchTaken(m) {
  return (
    (!!R.mist?.auto && !m.auto) ||
    (R.dest && R.dest !== m.dest && !m.auto) ||
    // (Gather tells the others what to do, and leaves the leader to the player: js/gather.js.)
    R.units.some((u, i) => !u.dead && u.order && !u.order.gather && u.order !== m.orders[i])
  );
}
function marchStep() {
  const m = march;
  if (!m) return;
  if (R !== m.raid || R.over || keyScene() !== 'raid') {
    endMarch(true);
    return m.gone?.();
  }
  const dir = steerDir();
  if (!dir) return endMarch(false);
  const shut = !stickDir && !byId('settings').hidden;
  if (shut || !R.ex || R.auto || !R.speed || R.packing || marchTaken(m)) return endMarch(true);
  const busy = u => !u.dead && (u.cast || u.dash || u.evadeUntil > R.t),
    ambush = !!R.fightWas && !m.fought;
  m.fought = !!R.fightWas;
  if (
    ambush ||
    R.lead.dead || // (until the next of them leads: js/delve.js, delveLead)
    busy(R.lead) ||
    (R.units.some(busy) && !asideNext(dir[0] * STRIDE, dir[1] * STRIDE))
  ) {
    // They stand while it lasts. (Not for a friend's cast that a step aside does not break off.)
    if (m.own) R.dest = null;
    m.own = false;
    m.dest = R.dest;
    m.leader = R.lead;
    m.last = -Infinity;
  } else if (m.own && !R.dest && R.lead === m.leader && R.came !== m.dest) return endMarch(true);
  // (A step already done: this phone draws few pictures, or hung for a moment.)
  else if (R.t - m.last >= MARCH_EVERY || R.lead !== m.leader || !R.dest) {
    const before = R.dest;
    raidNudge(dir[0], dir[1]);
    // Reaching a monster can issue a focus order instead of a new destination.
    if (!R.dest || before === R.dest) return endMarch(true);
    Object.assign(m, { dest: R.dest, own: true, auto: false, orders: [] });
    m.leader = R.lead;
    m.last = R.t;
  }
  marchFrame = requestAnimationFrame(marchStep);
}
// The stick leads the party that way (d: a direction one long), or is let go (null).
/** @param {number[] | null} d @param {() => void} [gone] */
export function stickMarch(d, gone) {
  const starting = d && !stickDir;
  stickDir = d;
  stickGone = gone;
  if (!d) endMarch(true);
  else if (starting) startMarch(gone);
}
// After a dash the player steered (js/slidedash.js): the thumb or key still held leads on, even where
// a fight or an order had ended the march.
export function marchOn() {
  if (steerDir()) startMarch(stickDir ? stickGone : undefined);
}
function keyRaid(key, repeat) {
  const n = +key;
  if (n >= 1 && n <= 5) {
    const u = R.units[n - 1];
    if (u && !u.dead && !R.over) raidSelect(u);
    return true;
  }
  if (key === 'Escape' && miniIsOpen()) {
    miniToggle(false);
    return true;
  }
  if (key === 'Escape' && R.sel) {
    raidSelect(null);
    return true;
  }
  if (key === 'Shift' && !R.over) {
    if (!repeat) dashNow();
    return true;
  }
  const d = KEY_DIR[key];
  if (!d || R.over) return false;
  keysHeld.add(key);
  if (!R.ex || R.auto) raidNudge(d[0], d[1]);
  else if (!repeat && !stickDir) startMarch();
  return true;
}
// A battle step that way (dx, dy, about one long): the selected champion is ordered there; with
// no one selected, while exploring, the party's leader leads there (whoever the player picked:
// raidSelect).
/** @param {number} dx @param {number} dy */
export function raidNudge(dx, dy) {
  // (With the pack open the party stands still: js/tripgear.js.)
  if (!R || R.over || R.packing) return;
  const s = R.sel && !R.sel.dead ? R.sel : null;
  if (s) {
    // (A held stick or key never breaks off a cast.)
    if (s.cast) return;
    // Before a town's defense starts nobody moves yet: each step goes on from the last.
    const from = R.brief && s.order?.k === 'move' ? s.order : s;
    raidOrderMove(s, from.x + dx * 48, from.y + dy * 48);
  } else if (R.ex) {
    delveLead(); // (someone living leads, and the fall of the last is told)
    if (R.lead) delveTap(R.lead.x + dx * STRIDE, R.lead.y + dy * STRIDE, 'step');
  }
}
// The stick moved (d: a direction one long) or let go (null): walking starts or stops as with
// the arrow keys.
/** @param {number[] | null} d */
export function stickWalk(d) {
  stickDir = d;
  if (d && !keyRaf) keyRaf = requestAnimationFrame(keyWalk);
  if (d || steerDir()) return;
  if (keyScene() === 'square') SQ.dir = null;
  if (keyScene() === 'inside' && IN.you) IN.you.path = [];
}
// Letters count the same in either case (W or w).
const keyOf = e => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
document.addEventListener('keydown', e => {
  if (!keyFree(e)) return;
  const key = keyOf(e);
  const sc = keyScene();
  if (!sc) return;
  if (sc === 'raid') {
    if (keyRaid(key, e.repeat)) e.preventDefault();
    return;
  }
  if (KEY_DIR[key]) {
    e.preventDefault();
    keysHeld.add(key);
    if (!keyRaf) keyRaf = requestAnimationFrame(keyWalk);
  } else if (
    (key === 'Enter' || key === ' ') &&
    !(/** @type {Element} */ (e.target).closest('button, a, [data-ta], [data-ia]'))
  ) {
    // Talking: on to the next page, or goodbye.
    if (sc === 'square' && twTalking()) {
      e.preventDefault();
      return twNext();
    }
    // The nearest person or place within reach.
    const n = nearOf(sc, NEAR.keyReach);
    if (n) {
      e.preventDefault();
      nearUse(sc, n);
    }
  } else if (key === 'Escape') {
    if (sc === 'square') twStop();
    else if (IN.sel) {
      IN.sel = null;
      IN.msg = '';
      inPanel();
    }
  }
});
// Letting go of the last arrow stops your champion where they stand.
document.addEventListener('keyup', e => {
  const key = keyOf(e);
  if (!keysHeld.delete(key) || steerDir()) return;
  if (keyScene() === 'square') SQ.dir = null;
  if (keyScene() === 'inside' && IN.you) IN.you.path = [];
});
window.addEventListener('blur', () => keysHeld.clear());

// ---------- spoken descriptions ----------
// Each canvas view gets a short description of what it shows, kept up to date, so a screen
// reader can tell where you are and what is around you.
function sayScene(sc) {
  if (sc === 'raid') {
    const up = R.units.filter(u => !u.dead),
      who = raidWheelUnit(),
      foes = R.gobs.filter(g => !g.dead && delveShown(g)).length;
    return t('say.battle', {
      up: up.length,
      n: R.units.length,
      foes,
      sel: who ? t('say.selected', { name: who.name }) : t('say.noneSelected'),
    });
  }
  // In Stonebridge: who you walk as, and the place nearest you.
  if (sc === 'square') {
    const n = nearOf('square', NEAR.sqKey);
    return [
      t('say.town', { name: TW.you.c.name }),
      n ? t('say.near', { names: n.name }) : t('say.alone'),
      t('say.keys'),
    ].join(' ');
  }
  const you = IN.you,
    near = IN.men
      .filter(m => m !== you && m.c && Math.hypot(m.x - you.x, m.y - you.y) < 220)
      .map(m => m.c.name);
  const where = t('say.inside', { place: IN.name });
  return (
    where +
    ' ' +
    (near.length ? t('say.near', { names: near.slice(0, 4).join(', ') }) : t('say.alone')) +
    ' ' +
    t('say.keys')
  );
}
setInterval(() => {
  const sc = keyScene();
  if (!sc) return;
  const id = { raid: 'rcv', inside: 'icv', square: 't3c' }[sc],
    cv = byId(id);
  let d = document.getElementById('cvsay');
  if (!d) {
    d = document.createElement('p');
    d.id = 'cvsay';
    d.className = 'sr';
    document.body.appendChild(d);
  }
  if (cv.getAttribute('aria-describedby') !== 'cvsay') {
    cv.setAttribute('role', 'img');
    cv.setAttribute('tabindex', '0');
    cv.setAttribute('aria-describedby', 'cvsay');
  }
  const s = sayScene(sc);
  if (d.textContent !== s) d.textContent = s;
}, 1000);
