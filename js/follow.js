// How the party walks with its leader when nobody is fighting. They follow the way the leader
// really went, each a little differently (when they set off, how close they keep, how they slow
// down), walk one behind another where it is narrow, let the leader through instead of standing in
// the way, and settle into the formation once the leader stops. Numbers: RAID.follow in
// js/dungeons.js. A champion in a fight or under orders does not come here (js/delve.js).
import { RAID } from './dungeons.js';
import { R, rclamp, rdist } from './raid.js';
import { raidMoveTo } from './raidfight.js';
import { delveSlot } from './delve.js';
import { dClear, dWalk } from './delvewalk.js';

const F = RAID.follow;
/** @typedef {{ x: number, y: number }} Spot */

// Three numbers from 0 to 1 that are always the same for one champion, so that nothing here has
// to roll dice.
function manner(u) {
  let h = 7;
  for (const ch of u.name) h = (h * 31 + ch.charCodeAt(0)) % 99991;
  return [h % 101, h % 89, h % 71].map((n, i) => n / [100, 88, 70][i]);
}
/** @param {number[]} range @param {number} share */
const between = ([least, more], share) => least + more * share;
// The slot of champion u seen from the leader: how far in front (f; less than 0 is behind) and to
// the right (s).
const place = u => ({
  f: R.lead.slot.depth - u.slot.depth,
  s: u.slot.side - R.lead.slot.side,
});
// How many champions walk between u and the leader, plus one, when they go one behind another.
function inFile(u, alive) {
  const i = alive.indexOf(u);
  return i < alive.indexOf(R.lead) ? i + 1 : i;
}

// ---------- the leader's trail ----------
// R.trail: who leads, their last steps (oldest first), how long since they last led the way, the
// way they went (way), the same turning smoothly (turn) and over a longer stretch, so that one step
// to the side does not send everyone round them (face), and which side everyone's lane is on
// (flip: after an about-turn those on the left stay there, instead of changing places).
/** Notes the leader's steps. Once in every step of the battle. */
export function trailStep(dt) {
  const L = R.lead,
    T = R.trail,
    last = T?.at;
  if (T?.who !== L.name || rdist(L, last) > 60) {
    const way = Math.atan2(R.dir.y, R.dir.x),
      at = { x: L.x, y: L.y },
      // As if they had come straight here.
      from = { x: L.x - Math.cos(way) * 80, y: L.y - Math.sin(way) * 80 },
      pts = free(at, from) ? [from, at] : [at];
    R.trail = { who: L.name, at, pts, still: 99, way, turn: way, face: R.dir, flip: 1 };
    return;
  }
  const gone = rdist(L, last),
    settling = T.still < F.settle;
  T.still += dt;
  if (gone > 0.01) {
    T.at = { x: L.x, y: L.y };
    const step = rdist(L, T.pts[T.pts.length - 1]) >= F.trail;
    if (step) T.pts.push(T.at);
    if (T.pts.length > F.steps) T.pts.shift();
    // Where the formation looks: only the way they lead, not their steps in a fight or back from it.
    if (R.dest) {
      T.still = 0;
      T.way = Math.atan2(L.y - last.y, L.x - last.x);
      const from = back(F.back),
        d = rdist(L, from);
      if (d > 5) T.face = { x: (L.x - from.x) / d, y: (L.y - from.y) / d };
      if (step) sides(lane);
    }
  }
  if (settling && T.still >= F.settle) {
    const alive = R.units.filter(u => !u.dead);
    sides((u, flip) => delveSlot(u, alive, flip, R.trail.face));
  }
  const off = Math.atan2(Math.sin(T.way - T.turn), Math.cos(T.way - T.turn));
  T.turn += rclamp(off, -F.swing * dt, F.swing * dt);
}
// The point of the trail this far behind the leader, along the way they walked (and
// straight on where it ends).
function back(far) {
  const T = R.trail;
  let from = /** @type {Spot} */ (R.lead);
  for (let i = T.pts.length - 1; i >= 0; i--) {
    const to = T.pts[i],
      d = rdist(from, to);
    if (d >= far && d > 0) return toward(from, to, far / d);
    far -= d;
    from = to;
  }
  const next = T.pts[1] || R.lead,
    d = rdist(from, next),
    x = d ? (next.x - from.x) / d : Math.cos(T.way),
    y = d ? (next.y - from.y) / d : Math.sin(T.way),
    p = { x: from.x - x * far, y: from.y - y * far };
  return dWalk(p.x, p.y, true) && dClear(from, p) ? p : { x: from.x, y: from.y };
}
const toward = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
// Changes left and right over when that puts everyone nearer their places (spot: where those are).
function sides(spot) {
  const T = R.trail,
    others = R.units.filter(u => !u.dead && u !== R.lead),
    out = flip => others.reduce((n, u) => n + rdist(u, spot(u, flip)), 0);
  if (out(-T.flip) + 10 < out(T.flip)) T.flip = -T.flip;
}

// ---------- where to walk ----------
// Champion u's own line along the trail (or in front of the leader), not looking at walls.
function lane(u, flip) {
  const T = R.trail,
    { f, s } = place(u),
    [a, b] = manner(u),
    side = s * flip + F.sway * Math.sin(R.t * (0.5 + 0.4 * b) + a * 6);
  // While the leader walks they aim a little past their place, by as much as slowing down for it
  // would have them fall short, so that they walk in it.
  const far = f + (T.still < 0.1 && (u.go || f > 0) ? between(F.ease, b) * (R.pace || 0) : 0);
  let on, way;
  if (f > 0) {
    way = T.turn;
    on = { x: R.lead.x + Math.cos(way) * far, y: R.lead.y + Math.sin(way) * far };
  } else {
    const p = back(Math.max(0, 14 - far)),
      q = back(Math.max(0, -14 - far));
    on = back(Math.max(0, -far));
    way = rdist(p, q) > 3 ? Math.atan2(q.y - p.y, q.x - p.x) : T.way;
  }
  return { x: on.x - Math.sin(way) * side, y: on.y + Math.cos(way) * side, on };
}
const free = (from, p) => dWalk(p.x, p.y, true) && dClear(from, p);
function walkSpot(u, alive) {
  const p = lane(u, R.trail.flip);
  // (The trail itself is always clear; the ground in front of the leader may not be.)
  return free(p.on, p) && (place(u).f <= 0 || free(R.lead, p.on))
    ? p
    : back(F.file * inFile(u, alive));
}
// Settled: the formation the player chose, or in a passage, one behind another.
function restSpot(u, alive) {
  const p = delveSlot(u, alive, R.trail.flip, R.trail.face);
  return rdist(p, R.lead) > 1 ? p : back(F.file * inFile(u, alive));
}
// Standing where the leader is about to walk: a step to the side, or null.
// (Out of the way already: where they are, until the leader has gone by.)
function aside(u) {
  const L = R.lead,
    T = R.trail,
    c = Math.cos(T.way),
    s = Math.sin(T.way),
    dx = u.x - L.x,
    dy = u.y - L.y,
    ahead = dx * c + dy * s,
    across = dy * c - dx * s;
  if (ahead < 0 || ahead > F.wayAhead || Math.abs(across) > F.pass + 8) return null;
  const at = k => ({ x: L.x + c * ahead - s * k, y: L.y + s * ahead + c * k }),
    k = Math.max(F.pass, Math.abs(across)) * (across < 0 ? -1 : 1);
  return [at(k), at(-k)].find(p => free(u, p)) || null;
}

// The next bit of the way to a spot in plain sight, leaning away from whoever is close; past
// someone standing in between, everyone keeps to the same side, so two who meet do not stop.
function round(u, spot, out, alive) {
  const near = Math.min(1, F.space / (out || 1)),
    dx = (spot.x - u.x) * near,
    dy = (spot.y - u.y) * near,
    aim = { x: u.x + dx, y: u.y + dy };
  let met = false;
  for (const o of alive) {
    const d = rdist(o, u);
    if (o === u || d >= F.space || d < 0.01) continue;
    const x = (u.x - o.x) / d,
      y = (u.y - o.y) / d,
      push = F.space - d,
      by = x * dx + y * dy < 0 ? push : 0;
    aim.x += x * push - y * by;
    aim.y += y * push + x * by;
    met = true;
  }
  return !met ? spot : free(u, aim) ? aim : spot;
}

/** One step of champion u after the leader. True while they walk. */
export function follow(u, alive, dt) {
  const L = R.lead;
  if (R.trail?.who !== L.name || rdist(L, R.trail.at) > 60) trailStep(0);
  const [a, b, c] = manner(u),
    { f, s } = place(u),
    walking = R.trail.still < F.settle,
    way = walking && f <= 0 && R.trail.still < 0.1 ? aside(u) : null,
    spot = way || (walking ? walkSpot(u, alive) : restSpot(u, alive)),
    out = rdist(u, spot),
    near = between(F.near, c);
  // Close enough behind a leader who is walking: wait until they have gone on.
  const gate =
    walking && !way && f <= 0 ? rclamp((rdist(u, L) / (Math.hypot(f, s) || 1) - 0.6) * 4, 0, 1) : 1;
  if (!u.go) {
    // Standing: small moves of the leader are not worth a step, and nobody sets off at once.
    const crowded = alive.some(o => o !== u && rdist(o, u) < F.space * 0.7);
    const enough = way ? near : walking ? F.loose.walk : F.loose.rest;
    if (out <= near || (out <= enough && !crowded)) {
      u.react = 0;
      return false;
    }
    u.react = (u.react || 0) + dt;
    if (gate < 1 || (!way && u.react < between(F.react, a))) return false;
  }
  const to = free(u, spot) ? round(u, spot, out, alive) : spot,
    far = Math.min(out, to === spot ? out : rdist(u, to) + Math.max(0, out - F.space)),
    late = rclamp((far - F.hurry.from) / (F.hurry.full - F.hurry.from), 0, 1);
  let want = Math.min(u.spd * (1 + F.hurry.more * late), far / between(F.ease, b));
  want *= gate;
  if (walking && want < F.least) want = 0;
  else want = Math.max(want, F.least);
  if (!walking && far <= near) want = 0;
  const go = u.go || 0;
  u.go = Math.max(0, go + rclamp(want - go, -F.accel * dt, F.accel * dt));
  if (!u.go) {
    u.react = 0;
    return false;
  }
  raidMoveTo(u, to.x, to.y, u.go, dt);
  return true;
}
