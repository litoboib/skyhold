// Keyboard play on a computer, and spoken descriptions of the views drawn on a canvas.
// Town streets and building interiors: arrow keys or WASD walk your champion, Enter or Space
// goes to whoever or whatever is nearest, Escape closes its panel. Battles and dungeons: 1-5 pick
// a champion, the arrow keys move them (or the party's leader), Escape lets go of them.
import { t } from './text.js';
import { byId } from './dom.js';
import { R } from './raid.js';
import { raidSelect } from './raidcontrol.js';
import { raidOrderMove } from './raidorders.js';
import { delveLeadPick, delveShown, delveTap } from './delve.js';
import { IN, iBlocked, inPanel, inTap } from './interior.js';
import { TW, twBlocked, twPanel, twTap } from './townwalk.js';
import { NEAR, nearOf } from './nearby.js';
import { SQ, sqGo } from './square3d.js';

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

// Which keyboard-driven view is on screen: 'raid', 'inside', 'town' or ''.
export function keyScene() {
  const shown = id => {
    const e = document.getElementById(id);
    return !!(e && e.getClientRects().length);
  };
  if (shown('journal')) return '';
  if (R && shown('rcv')) return 'raid';
  if (IN && shown('icv')) return 'inside';
  // Stonebridge, in the Town's street view (js/square3d.js).
  if (SQ.open && shown('townwalk') && TW && TW.sb) return 'square';
  if (TW && shown('tcv')) return 'town';
  return '';
}
// Keys go to the game only when no field, list or dialog wants them.
function keyFree(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  const tg = /** @type {HTMLElement} */ (e.target);
  if (tg && /^(INPUT|SELECT|TEXTAREA)$/.test(tg.tagName)) return false;
  return byId('settings').hidden;
}
const keyDir = () => {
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

// Walking with held keys: each frame your champion heads a short step that way, if it is clear.
function keyWalk() {
  keyRaf = 0;
  const dir = keyDir(),
    sc = keyScene();
  // The Stonebridge preview walks by direction (js/square3d.js).
  if (sc === 'square') {
    SQ.dir = dir;
    if (dir) keyRaf = requestAnimationFrame(keyWalk);
    return;
  }
  if (!dir || (sc !== 'town' && sc !== 'inside')) return;
  const G = sc === 'town' ? TW : IN,
    you = G.you,
    blocked = sc === 'town' ? twBlocked : iBlocked;
  if (you) {
    // Straight on if it is clear, else sliding along whatever is in the way.
    const tries = [dir, [Math.sign(dir[0]), 0], [0, Math.sign(dir[1])]];
    for (const [dx, dy] of tries) {
      if (!dx && !dy) continue;
      const step = [24, 12].find(st => !blocked(you.x + dx * st, you.y + dy * st));
      if (step) {
        you.path = [{ x: you.x + dx * step, y: you.y + dy * step }];
        break;
      }
    }
    if (G.sel) {
      G.sel = null;
      G.arrive = false;
      G.msg = '';
      sc === 'town' ? twPanel() : inPanel();
    }
  }
  keyRaf = requestAnimationFrame(keyWalk);
}
// The nearest person or place to your champion, as a point to tap, within reach.
function keyNearest(sc) {
  const n = nearOf(sc, NEAR.keyReach);
  return n ? { x: n.x, y: n.y, key: n.key } : null;
}
function keyRaid(key) {
  const n = +key;
  if (n >= 1 && n <= 5) {
    const u = R.units[n - 1];
    if (u && !u.dead && !R.over) raidSelect(R.sel === u ? null : u);
    return true;
  }
  if (key === 'Escape' && R.sel) {
    raidSelect(null);
    return true;
  }
  const d = KEY_DIR[key];
  if (!d || R.over) return false;
  raidNudge(d[0], d[1]);
  return true;
}
// A battle step that way (dx, dy, about one long): the selected champion is ordered there; with
// no one selected, while exploring, the party's leader leads there.
/** @param {number} dx @param {number} dy */
export function raidNudge(dx, dy) {
  if (!R || R.over) return;
  const s = R.sel && !R.sel.dead ? R.sel : null;
  // Exploring: the picked champion takes the lead and the party follows (as in Diablo Immortal,
  // the one you steer is the one the others walk behind). In other battles they move alone.
  if (s && R.ex && !R.auto) {
    s.order = null;
    s.home = null;
    R.lead = s;
  }
  if (s && !(R.ex && !R.auto)) raidOrderMove(s, s.x + dx * 48, s.y + dy * 48);
  else if (R.ex) {
    if (!R.lead || R.lead.dead) R.lead = delveLeadPick();
    if (R.lead) delveTap(R.lead.x + dx * 48, R.lead.y + dy * 48);
  }
}
// The stick moved (d: a direction one long) or let go (null): walking starts or stops as with
// the arrow keys.
/** @param {number[] | null} d */
export function stickWalk(d) {
  stickDir = d;
  if (d && !keyRaf) keyRaf = requestAnimationFrame(keyWalk);
  if (d || keyDir()) return;
  if (keyScene() === 'square') SQ.dir = null;
  const sc = keyScene(),
    you = sc === 'town' ? TW.you : sc === 'inside' ? IN.you : null;
  if (you) you.path = [];
}
// Letters count the same in either case (W or w).
const keyOf = e => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
document.addEventListener('keydown', e => {
  if (!keyFree(e)) return;
  const key = keyOf(e);
  const sc = keyScene();
  if (!sc) return;
  if (sc === 'raid') {
    if (keyRaid(key)) e.preventDefault();
    return;
  }
  const G = sc === 'town' || sc === 'square' ? TW : IN;
  if (KEY_DIR[key]) {
    e.preventDefault();
    keysHeld.add(key);
    if (!keyRaf) keyRaf = requestAnimationFrame(keyWalk);
  } else if (
    (key === 'Enter' || key === ' ') &&
    !(/** @type {Element} */ (e.target).closest('button, a, [data-ta], [data-ia]'))
  ) {
    const p = keyNearest(sc);
    if (p) {
      e.preventDefault();
      if (sc === 'square') sqGo(p.key);
      else sc === 'town' ? twTap(p.x, p.y) : inTap(p.x, p.y);
    }
  } else if (key === 'Escape' && G.sel) {
    G.sel = null;
    G.msg = '';
    sc === 'inside' ? inPanel() : twPanel();
  }
});
// Letting go of the last arrow stops your champion where they stand.
document.addEventListener('keyup', e => {
  const key = keyOf(e);
  if (!keysHeld.delete(key) || keyDir()) return;
  if (keyScene() === 'square') SQ.dir = null;
  const sc = keyScene(),
    you = sc === 'town' ? TW.you : sc === 'inside' ? IN.you : null;
  if (you) you.path = [];
});
window.addEventListener('blur', () => keysHeld.clear());

// ---------- spoken descriptions ----------
// Each canvas view gets a short description of what it shows, kept up to date, so a screen
// reader can tell where you are and what is around you.
function sayScene(sc) {
  if (sc === 'raid') {
    const up = R.units.filter(u => !u.dead),
      foes = R.gobs.filter(g => !g.dead && delveShown(g)).length;
    return t('say.battle', {
      up: up.length,
      n: R.units.length,
      foes,
      sel: R.sel && !R.sel.dead ? t('say.selected', { name: R.sel.name }) : t('say.noneSelected'),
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
  const G = sc === 'town' ? TW : IN,
    you = G.you,
    near = G.men
      .filter(m => m !== you && m.c && Math.hypot(m.x - you.x, m.y - you.y) < 220)
      .map(m => m.c.name);
  const where =
    sc === 'town' ? t('say.town', { name: you.c.name }) : t('say.inside', { place: IN.name });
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
  const id = { raid: 'rcv', inside: 'icv', town: 'tcv', square: 't3c' }[sc],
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
