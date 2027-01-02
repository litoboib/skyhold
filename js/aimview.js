// Aiming with the thumb: hold one of the small skill circles and slide. The tank's Sweeping Slash
// turns its half circle that way; an area skill (js/aim.js) moves its area over the ground, further
// the further the thumb slides. Letting go casts it there. Sliding back onto the button first calls
// it off, and a quick tap aims itself: held still, the button shows at whom. (Sliding down on the big attack button is the dash's, and not
// heard here.) The wheel's own handlers are in js/raidscreen.js.
import { t } from './text.js';
import { RAID } from './dungeons.js';
import { R } from './raid.js';
import { raidToast, wider } from './raidfight.js';
import { raidWheelUnit } from './raidcontrol.js';
import { raidCast } from './raidorders.js';
import { raidHud } from './raidscreen.js';
import { aimSpot, inArea } from './aim.js';
import { SNAP } from './classpick.js';

// In pixels of the screen, from where the thumb landed.
const AIM = {
  turn: 12, // a slash is turned from here on
  off: 22, // an area comes out from here on; back inside, it is called off
  full: 84, // as far as the skill reaches
  edge: 6, // nearer than this to the screen's edge a thumb is not asked to go
  tell: 400, // milliseconds a spell that cannot be aimed is held before it says so
};
/** The wheel's button b was pressed, and its ring shows (R.pv). @param {PointerEvent} e @param {HTMLElement} b */
export function aimPress(e, b) {
  const ring = R.pv?.ring;
  R.aimed = null; // (a new press: its click counts, however soon after a slide)
  if (!b.dataset.ra) return;
  // A spell on one monster and those right beside it (Frost Shard, Spark), or a class's own skill that
  // finds its own (Raise, Repel): nothing to slide. (One with no reach at all, for the whole party
  // or the champion alone, has nothing to aim and says nothing.)
  if ((ring?.area || (ring?.look && ring.r)) && !ring.spot)
    setTimeout(() => {
      if (R?.pv?.ring === ring) raidToast(t('raid.aim.self', { skill: b.ariaLabel || '' }));
    }, AIM.tell);
  if (!(ring?.arc || ring?.spot)) return;
  R.pv.aim = { x: e.clientX, y: e.clientY, id: b.dataset.ra, finger: e.pointerId, b };
  // (So that the button goes on hearing a thumb that has left it.)
  if (e.isTrusted) b.setPointerCapture(e.pointerId);
}
const mine = (/** @type {PointerEvent} */ e) =>
  R?.pv?.aim?.finger === e.pointerId ? R.pv.aim : null;
function slide(/** @type {PointerEvent} */ e) {
  const a = mine(e);
  if (!a) return;
  const pv = R.pv,
    dx = e.clientX - a.x,
    dy = e.clientY - a.y,
    d = Math.hypot(dx, dy);
  if (pv.ring.arc) {
    if (d > AIM.turn) pv.dir = Math.atan2(dy, dx);
    return;
  }
  if (d < 1) return void (pv.off = null);
  // Near the screen's edge there is less room to slide: the same reach on a shorter way.
  const room = (/** @type {number} */ at, /** @type {number} */ by, /** @type {number} */ size) =>
      by > 0 ? ((size - AIM.edge - at) * d) / by : by < 0 ? ((at - AIM.edge) * d) / -by : Infinity,
    full = Math.max(24, Math.min(AIM.full, room(a.x, dx, innerWidth), room(a.y, dy, innerHeight))),
    off = Math.min(AIM.off, full / 2);
  if (d > off) {
    const far = (Math.min(1, (d - off) / (full - off)) * pv.ring.r) / d;
    pv.off = { x: dx * far, y: dy * far };
    a.out = true;
  } else pv.off = null;
  a.b.classList.toggle('calloff', !!a.out && !pv.off);
}
function lift(/** @type {PointerEvent} */ e) {
  const a = mine(e),
    u = raidWheelUnit();
  if (!a) return;
  slide(e); // (a quick flick on a slow phone may be told only as it ends)
  a.b.classList.remove('calloff');
  const pv = R.pv,
    { arc, spot, r } = pv.ring;
  if (!u || pv.u !== u) return;
  if (spot && !a.out) return; // a tap, or a long look at its reach: the click decides
  // (Whatever click follows is not for the button.)
  R.aimed = { id: a.id, t: e.timeStamp };
  R.pv = null;
  const why = arc
    ? raidCast(u, a.id, pv.dir)
    : pv.off
      ? raidCast(u, a.id, undefined, undefined, aimSpot(u, pv.off, r))
      : '';
  if (why) raidToast(why);
  raidHud();
}
// (Heard on the whole page and first: a wheel drawn anew under the thumb is still the same press.)
document.addEventListener('pointermove', slide, true);
document.addEventListener('pointerup', lift, true);
document.addEventListener(
  'pointercancel',
  e => {
    if (!mine(e)) return;
    R.pv.aim.b.classList.remove('calloff');
    R.pv = null;
  },
  true,
);

/** A mark round everyone the skill takes, bright and edged dark, so it shows on any ground. */
export function taken(/** @type {CanvasRenderingContext2D} */ x, /** @type {any[]} */ hit) {
  for (const [col, wide] of /** @type {[string, number][]} */ ([
    ['rgba(20,10,4,.7)', 6],
    ['#fff3c8', 3],
  ])) {
    x.strokeStyle = col;
    x.lineWidth = wide;
    for (const g of hit) {
      x.beginPath();
      x.arc(g.x, g.y, 14 + wider(g), 0, Math.PI * 2);
      x.stroke();
    }
  }
}
// What a class's own skill takes: the ring round one monster, the way an arrow flies, or the spot
// the champion jumps to. (p: from js/classpick.js.)
function lookMark(
  /** @type {CanvasRenderingContext2D} */ x,
  /** @type {any} */ u,
  /** @type {any} */ ring,
  /** @type {any} */ p,
) {
  if (!p) return;
  const none = (ring.wide || ring.area || ring.cone) && !p.hit.length; // (one that would meet nobody: grey)
  x.fillStyle = none ? 'rgba(150,150,160,.22)' : 'rgba(255,214,120,.3)';
  x.strokeStyle = none ? '#a9a9b4' : '#ffe08a';
  x.lineWidth = 2.5;
  if (ring.wide) {
    const sx = -Math.sin(p.a) * ring.wide,
      sy = Math.cos(p.a) * ring.wide;
    x.beginPath();
    x.moveTo(u.x + sx, u.y + sy);
    x.lineTo(p.at.x + sx, p.at.y + sy);
    x.lineTo(p.at.x - sx, p.at.y - sy);
    x.lineTo(u.x - sx, u.y - sy);
    x.closePath();
    x.fill();
    x.stroke();
  } else if (ring.cone) {
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.arc(u.x, u.y, ring.r, p.a - ring.cone / 2, p.a + ring.cone / 2);
    x.closePath();
    x.fill();
    x.stroke();
  } else if (ring.across) {
    // (A strip across the way it is cast.)
    x.save();
    x.translate(p.at.x, p.at.y);
    x.rotate(p.a);
    x.beginPath();
    x.rect(-ring.across, -ring.area, ring.across * 2, ring.area * 2);
    x.fill();
    x.stroke();
    x.restore();
  } else if (ring.area) {
    x.setLineDash([5, 4]);
    x.beginPath();
    x.arc(p.at.x, p.at.y, ring.area, 0, Math.PI * 2);
    x.fill();
    x.stroke();
    x.setLineDash([]);
  } else if (p.at !== u && ring.r > RAID.hand) {
    x.setLineDash([6, 5]);
    x.beginPath();
    x.moveTo(u.x, u.y);
    x.lineTo(p.at.x, p.at.y);
    x.stroke();
    x.setLineDash([]);
    if (!p.g) {
      x.beginPath();
      x.arc(p.at.x, p.at.y, 14, 0, Math.PI * 2);
      x.fill();
      x.stroke();
    }
  }
  taken(x, p.hit);
}

/** What the held skill would strike, on the ground: the area being aimed, bright with something in it
 * to hit, or what a class's own skill takes. Returns false if nothing here knows (then the area shows
 * round the nearest monster).
 * @param {CanvasRenderingContext2D} x @param {any} u */
export function aimMark(x, u) {
  const pv = R.pv,
    { look, spot } = pv?.ring || {};
  if (!pv?.aim?.out) {
    if (look) lookMark(x, u, pv.ring, look(null));
    return !!look;
  }
  if (!pv.off) return true;
  if (look && spot !== 'ground') {
    const p = aimSpot(u, pv.off, pv.ring.r),
      on = look(p);
    lookMark(x, u, pv.ring, on);
    // (With nobody there, a grey spot still says where the thumb points.)
    if (spot === 'one' && !on) {
      x.strokeStyle = '#a9a9b4';
      x.fillStyle = 'rgba(150,150,160,.22)';
      x.lineWidth = 2.5;
      x.beginPath();
      x.arc(p.x, p.y, SNAP, 0, Math.PI * 2);
      x.fill();
      x.stroke();
    }
    return true;
  }
  const p = aimSpot(u, pv.off, pv.ring.r),
    hit = inArea(p, pv.ring.area),
    good = hit.length || pv.ring.spot === 'ground';
  x.fillStyle = good ? 'rgba(255,214,120,.3)' : 'rgba(150,150,160,.22)';
  x.strokeStyle = 'rgba(20,10,4,.7)';
  x.lineWidth = 6;
  x.beginPath();
  x.arc(p.x, p.y, pv.ring.area, 0, Math.PI * 2);
  x.fill();
  x.stroke();
  x.strokeStyle = good ? '#ffe08a' : '#a9a9b4';
  x.lineWidth = 2.5;
  x.stroke();
  x.beginPath();
  x.arc(p.x, p.y, 3, 0, Math.PI * 2);
  x.stroke();
  taken(x, hit);
  return true;
}
