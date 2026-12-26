// How the party walks with its leader when nobody is fighting. Nobody is held in a formation.
// Each champion follows the way the leader really went, at their own distance and in their own
// time: they let the leader get a little way off before they set off, no two in the same moment;
// a turn reaches each when they see it on the trail, and each comes round to it at their own pace;
// they trail a little behind where they mean to be, keep to the side they happen to be on,
// walk one behind another where it is narrow, and let the leader through instead of standing in
// the way. When the leader stops they walk on a step and come to rest where that leaves them; then
// they stay there, unless they are far off, in front when they belong behind, or in someone's
// face. The formation the player chose is a leaning: who walks in front, who behind, and the side
// each drifts back to on a straight stretch. Numbers: RAID.follow in js/dungeons.js. A champion in
// a fight or under orders does not come here (js/delve.js).
import { RAID } from './dungeons.js';
import { R, rclamp, rdist } from './raid.js';
import { raidMoveTo } from './raidmove.js';
import { dClear, dWalk } from './delvewalk.js';
import { between, manner, whim } from './manner.js';

const F = RAID.follow;
/** @typedef {{ x: number, y: number }} Spot */

// The place of champion u in the formation, seen from the leader: how far in front (f; less than
// 0 is behind) and to the right (s).
const place = u => ({
  f: R.lead.slot.depth - u.slot.depth,
  s: u.slot.side - R.lead.slot.side,
});
// How many champions walk between u and the leader, plus one, when they go one behind another.
function inFile(u, alive) {
  const i = alive.indexOf(u);
  return i < alive.indexOf(R.lead) ? i + 1 : i;
}
const turned = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

// ---------- the leader's trail ----------
// R.trail: who leads, their last steps (oldest first), how long since they last led the way, the
// way they went (way), the same turning smoothly (turn) and over a longer stretch, so that one step
// to the side does not turn anyone round (face), and for how long they have walked straight ahead.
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
    R.trail = { who: L.name, at, pts, still: 99, way, turn: way, face: R.dir, straight: 0 };
    return;
  }
  const gone = rdist(L, last);
  T.still += dt;
  if (gone > 0.01) {
    T.moved = R.t;
    T.at = { x: L.x, y: L.y };
    if (rdist(L, T.pts[T.pts.length - 1]) >= F.trail) T.pts.push(T.at);
    if (T.pts.length > F.steps) T.pts.shift();
    // Which way the party looks: only the way they lead, not their steps in a fight or back from it.
    if (R.dest) {
      T.still = 0;
      T.way = Math.atan2(L.y - last.y, L.x - last.x);
      const from = back(F.back),
        d = rdist(L, from);
      if (d > 5) T.face = { x: (L.x - from.x) / d, y: (L.y - from.y) / d };
    }
  }
  const off = turned(T.turn, T.way);
  T.turn += rclamp(off, -F.swing * dt, F.swing * dt);
  if (Math.abs(off) > F.bend) T.straight = 0;
  else if (T.still < 0.1) T.straight += dt;
}
// The point of the trail this far behind the leader, along the way they walked (and straight on
// where it ends), with the way the leader went there (way, radians).
function back(far) {
  const T = R.trail;
  let from = /** @type {Spot} */ (R.lead);
  for (let i = T.pts.length - 1; i >= 0; i--) {
    const to = T.pts[i],
      d = rdist(from, to);
    if (d >= far && d > 0)
      return { ...toward(from, to, far / d), way: Math.atan2(from.y - to.y, from.x - to.x) };
    far -= d;
    from = to;
  }
  const next = T.pts[1] || R.lead,
    d = rdist(from, next),
    x = d ? (next.x - from.x) / d : Math.cos(T.way),
    y = d ? (next.y - from.y) / d : Math.sin(T.way),
    p = { x: from.x - x * far, y: from.y - y * far, way: Math.atan2(y, x) };
  return dWalk(p.x, p.y, true) && dClear(from, p) ? p : { x: from.x, y: from.y, way: p.way };
}
const toward = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const free = (from, p) => dWalk(p.x, p.y, true) && dClear(from, p);

// ---------- which side ----------
// u.side: how far to the right of the leader's way champion u walks now (to the left: less than 0).
// u.heads: the way champion u takes the leader to be going (radians). One who walks behind reads it
// off the trail where they are, so a turn reaches them when they get to it; one who walks in front
// has to look round. Either comes round to it at their own pace, not with the leader's thumb.
// Where the trail is for champion u (their place along it), and which way it runs there.
// (Each looks their own little way up the trail for it: one sees a turn coming sooner than another.)
function along(u, alive) {
  const far = place(u).f - (u.drop ? F.stagger : 0);
  u.cut = 0;
  if (far > 0) return { x: R.lead.x, y: R.lead.y, way: R.trail.turn };
  const sees = between(F.sees, share(u, alive)),
    own = back(-far),
    seen = back(Math.max(0, -far - sees));
  // (And by as much they cut the corner: u.cut, the further the sharper the turn.)
  u.cut = sees * Math.min(1, Math.abs(turned(own.way, seen.way)));
  return { ...own, way: seen.way };
}
// How far to the right of the trail, looking along it, u really is.
const across = (u, on, way) => (u.y - on.y) * Math.cos(way) - (u.x - on.x) * Math.sin(way);
// They take the side they are on, instead of crossing over to the one they had.
function takeSide(u, on, way) {
  const is = across(u, on, way);
  u.side ??= place(u).s;
  if (Math.abs(is) > F.keep && is * u.side < 0) u.side = -u.side;
}
// Each step of a walk: the way they take the leader to be going; the side they are on, or their own
// again after a straight stretch; and of two from one row on one side, the one further from the
// leader walks behind the other.
function lean(u, alive, dt) {
  const T = R.trail,
    { f, s } = place(u),
    on = along(u, alive),
    rate = between(F.turn, manner(u)[2]) * dt;
  u.heads = (u.heads ?? on.way) + rclamp(turned(u.heads ?? on.way, on.way), -rate, rate);
  takeSide(u, on, u.heads);
  const own = T.straight >= F.own || !u.side,
    want = Math.abs(s) * (Math.sign(own ? s : u.side) || 1);
  u.side += rclamp(want - u.side, -F.shift * dt, F.shift * dt);
  const mate = alive.find(
    o =>
      o !== u &&
      o !== R.lead &&
      !o.drop &&
      Math.abs(place(o).f - f) < 20 &&
      (o.side ?? place(o).s) * u.side > 36,
  );
  // (Kept until they are clearly the nearer one, so that the two do not change about.)
  if (!mate) u.drop = false;
  else if (!u.drop) {
    const d = rdist(u, R.lead) - rdist(mate, R.lead);
    u.drop = d > 0 || (d === 0 && alive.indexOf(u) > alive.indexOf(mate));
  }
}

// ---------- where to walk ----------
// Champion u's own place beside the leader's way: so far behind them along it (or in front of
// them), and to their side of it. Not looking at walls. past: this much further on.
function lane(u, past = 0) {
  const T = R.trail,
    [a, b] = manner(u),
    wander = R.t * (0.5 + 0.4 * b) + a * 6,
    side = (u.side ?? place(u).s) + F.sway * Math.sin(wander),
    far = place(u).f - (u.drop ? F.stagger : 0) + past + F.drift * Math.sin(wander * 0.63 + 2),
    way = u.heads ?? T.turn,
    on =
      far > 0
        ? { x: R.lead.x + Math.cos(way) * far, y: R.lead.y + Math.sin(way) * far }
        : back(-far);
  return { x: on.x - Math.sin(way) * side, y: on.y + Math.cos(way) * side, on };
}
// While the leader walks they aim a little past their place, by as much as trailing behind it has
// them fall short, so that they walk in it.
function walkSpot(u, alive) {
  const [, b] = manner(u),
    f = place(u).f,
    p = lane(u, (u.go || f > 0 ? between(F.ease, b) * (R.pace || 0) : 0) + (u.cut || 0));
  // (The trail itself is always clear; the ground in front of the leader may not be.)
  return free(p.on, p) && (f <= 0 || free(R.lead, p.on)) ? p : back(F.file * inFile(u, alive));
}
// Where one who has to move while the leader stands goes: their distance in front of or behind
// the leader, on the side they are on; in a passage, one behind another.
function restSpot(u, alive) {
  const d = R.trail.face,
    { f, s } = place(u),
    far = f - (u.drop ? F.stagger : 0),
    side = Math.abs(s) * (Math.sign(u.side ?? s) || 1),
    p = { x: R.lead.x + d.x * far - d.y * side, y: R.lead.y + d.y * far + d.x * side };
  return free(R.lead, p) ? p : back(F.file * inFile(u, alive));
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
    off = dy * c - dx * s;
  if (ahead < 0 || ahead > F.wayAhead || Math.abs(off) > F.pass + 8) return null;
  const at = k => ({ x: L.x + c * ahead - s * k, y: L.y + s * ahead + c * k }),
    k = Math.max(F.pass, Math.abs(off)) * (off < 0 ? -1 : 1);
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

// One step toward p at their speed now, but never into anyone: of a step that would bring them
// closer to someone already within F.body, only the part that goes round them is taken.
function step(u, p, alive, dt) {
  const x = u.x,
    y = u.y,
    was = alive.map(o => rdist(o, u));
  raidMoveTo(u, p.x, p.y, u.go, dt);
  alive.forEach((o, i) => {
    const d = rdist(o, u);
    if (o === u || d >= F.body || d >= was[i] || d < 0.01) return;
    const k = was[i] / d,
      q = { x: o.x + (u.x - o.x) * k, y: o.y + (u.y - o.y) * k };
    if (dWalk(q.x, q.y, true)) Object.assign(u, q);
    else Object.assign(u, { x, y });
  });
}

// ---------- standing ----------
// Why champion u cannot stay where they stand: 'crowd' (in someone's face: the leader's, or of two
// the one who comes later in the party moves), 'place' (far off, or in front though they belong
// behind), or ''.
function restless(u, alive) {
  const L = R.lead,
    i = alive.indexOf(u);
  if (alive.some((o, k) => o !== u && (o === L || k < i) && rdist(o, u) < F.space * 0.7))
    return 'crowd';
  const { f, s } = place(u),
    d = R.trail.face,
    ahead = (u.x - L.x) * d.x + (u.y - L.y) * d.y,
    keep = F.rest.keep;
  if (rdist(u, L) > Math.hypot(f, s) + (u.drop ? F.stagger : 0) + F.rest.far) return 'place';
  const least = f * F.rest.depth;
  return (f < 0 && ahead > least + keep) || (f > 0 && ahead < least - keep) ? 'place' : '';
}
// Whether champion u walks right behind someone (F.short), the way they face.
const behind = (u, alive) =>
  alive.some(
    o =>
      o !== u &&
      rdist(o, u) < F.short &&
      (o.x - u.x) * Math.cos(u.face) + (o.y - u.y) * Math.sin(u.face) > 0,
  );
// Champion u's share (0 to 1) of a wait from the tables this time. Those who follow each have a part
// of it to themselves, in the order of their manner, so that no two set off in the same moment;
// where in their part they fall is their whim (js/manner.js), another every time they set off.
function share(u, alive) {
  // (Worked out once a step.)
  if (u.shared?.t === R.t && u.shared.n === alive.length) return u.shared.is;
  const rest = alive
      .filter(o => o !== R.lead)
      .sort((p, q) => manner(p)[0] - manner(q)[0] || (p.name < q.name ? -1 : 1)),
    i = Math.max(0, rest.indexOf(u)),
    // (Never the last of their part, so that there is always a moment between two of them.)
    is = (i + 0.6 * whim(u, u.starts || 0)) / (rest.length || 1);
  u.shared = { t: R.t, n: alive.length, is };
  return is;
}
// They have stopped: here they stay.
function stood(u) {
  u.go = u.react = 0;
  u.amble = '';
  u.restAt = { x: R.lead.x, y: R.lead.y };
  return false;
}
// They begin to stroll, for the reason `why`: no way there is tried yet.
function stroll(u, why) {
  u.amble = why;
  u.best = Infinity;
  u.vain = 0;
}
// Whether champion u, `out` away from where they want to be, gets no nearer to it: a wall, the edge
// of the land or someone who stands is in the way. (After a break, a fight or an order, they may be
// anywhere: it counts afresh. And it does not count while the leader walks back to their post after
// a fight: their place goes with the leader.)
function inVain(u, out, dt) {
  const goesOn = R.t - (u.strolled ?? -9) < 0.5 && !(R.t - (R.trail.moved ?? -9) < 0.1);
  u.strolled = R.t;
  if (!goesOn || out < u.best - 1) {
    u.best = out;
    u.vain = 0;
  } else u.vain += dt;
  return u.vain > F.rest.vain;
}
// They have tried, and stay for as long as they and the leader are where they were then.
const resigned = u =>
  u.tried?.who === R.lead.name &&
  rdist(R.lead, u.tried.led) <= F.loose.walk &&
  rdist(u, u.tried.at) <= F.loose.walk;
function pace(u, want, dt, rate = F.accel) {
  const go = u.go || 0;
  u.go = Math.max(0, go + rclamp(want - go, -rate * dt, rate * dt));
  return u.go;
}
// The leader stands. Whoever still walks slows down and stops; whoever stands, stays, or after a
// while strolls to where they belong.
function rest(u, alive, dt) {
  const [a, b, c] = manner(u),
    why = resigned(u) ? '' : restless(u, alive);
  if (u.go && !u.amble) {
    // Slowing down, straight on; at once when right behind someone.
    const p = { x: u.x + Math.cos(u.face) * 14, y: u.y + Math.sin(u.face) * 14 },
      short = behind(u, alive);
    // (Whoever walks on longest also slows the most gently: no two stop together.)
    if (
      !free(u, p) ||
      !pace(u, 0, dt, F.accel * (short ? 3 : between(F.brake, 1 - share(u, alive))))
    )
      return stood(u);
    step(u, p, alive, dt);
    return true;
  }
  if (!u.amble) {
    if (!why) return stood(u);
    u.react = (u.react || 0) + dt;
    if (u.react < between(why === 'crowd' ? F.rest.shove : F.rest.react, a)) return false;
    stroll(u, why);
    takeSide(u, R.lead, Math.atan2(R.trail.face.y, R.trail.face.x));
  }
  let spot;
  if (u.amble === 'crowd') {
    // A step away from whoever is closest, no further than it takes.
    const o = alive.reduce((n, o) => (o !== u && (!n || rdist(o, u) < rdist(n, u)) ? o : n), null),
      d = o ? rdist(o, u) : Infinity;
    if (!o || d >= F.space) return why ? (stroll(u, 'place'), true) : stood(u);
    const k = (F.space - d + 6) / (d || 1),
      // (On the very same spot: to their own side.)
      { x, y } = R.trail.face,
      own = Math.sign(u.side) || 1,
      p = d
        ? { x: u.x + (u.x - o.x) * k, y: u.y + (u.y - o.y) * k }
        : { x: u.x - y * own * k, y: u.y + x * own * k };
    spot = free(u, p) ? p : restSpot(u, alive);
  } else spot = restSpot(u, alive);
  const out = rdist(u, spot);
  if (out <= between(F.near, c)) return stood(u);
  if (inVain(u, out, dt)) {
    const at = o => ({ x: o.x, y: o.y });
    u.tried = { who: R.lead.name, led: at(R.lead), at: at(u) };
    return stood(u);
  }
  const want = Math.min(u.spd * F.rest.pace, Math.max(F.least, out / between(F.ease, b)));
  pace(u, want, dt);
  const to = free(u, spot) ? round(u, spot, out, alive) : spot;
  step(u, to, alive, dt);
  return true;
}

// The leader has turned sharply, and champion u has not taken it in yet: they walk straight on, each
// for their own moment (F.notice), and only then begin to come round. Gives back a spot straight on,
// or null: nothing to notice, or no ground to walk on to. u.knows: the way they last saw them go.
function unaware(u, alive, dt) {
  const way = R.trail.way;
  if (Math.abs(turned((u.knows ??= way), way)) <= F.bend) u.knows = way;
  if (u.knows === way) {
    u.missed = 0;
    return null;
  }
  u.missed = (u.missed || 0) + dt;
  const p = { x: u.x + Math.cos(u.knows) * F.wayAhead, y: u.y + Math.sin(u.knows) * F.wayAhead };
  if (u.missed < between(F.notice, share(u, alive)) && free(u, p)) return p;
  u.knows = way;
  u.missed = 0;
  u.starts = (u.starts || 0) + 1;
  return null;
}

// The leader walks (or stopped this moment, and they have not noticed yet).
function walk(u, alive, dt, leading) {
  const L = R.lead,
    T = R.trail,
    [, b, c] = manner(u),
    { f, s } = place(u),
    way = leading && f <= 0 ? aside(u) : null,
    near = between(F.near, c),
    ahead = (u.x - L.x) * Math.cos(T.way) + (u.y - L.y) * Math.sin(T.way);
  // Close behind a leader who is walking, or in front of one who comes their way: they wait until
  // the leader has gone on.
  const gate =
    !leading || way || f > 0
      ? 1
      : ahead > 0 && rdist(u, L) < F.wait
        ? 0
        : rclamp((rdist(u, L) / (Math.hypot(f, s) || 1) - 0.6) * 4, 0, 1);
  if (!u.go) {
    // Standing: small moves of the leader are not worth a step, and nobody sets off at once.
    u.restAt ??= { x: L.x, y: L.y };
    // (Each lets the leader get their own little way off first, and then takes their own moment:
    // of those who follow, no two the same, and never quite the same twice.)
    // (One who walks in front sees the leader coming and goes at once, to stay in front.)
    const mine = share(u, alive),
      slack = f > 0 ? F.loose.walk : between(F.slack, mine),
      stay = way ? rdist(u, way) <= near : rdist(L, u.restAt) <= slack && !restless(u, alive);
    if (stay) {
      u.react = 0;
      return false;
    }
    u.react = (u.react || 0) + dt;
    if (gate < 1 || (!way && u.react < between(f > 0 ? F.ahead : F.react, mine))) return false;
    u.starts = (u.starts || 0) + 1;
    u.heads = undefined;
    u.knows = T.way;
  }
  u.amble = '';
  // (Whoever the leader is about to walk into has seen it.)
  if (way) u.knows = T.way;
  const on = leading && !way ? unaware(u, alive, dt) : null;
  if (on) {
    // (As fast as they were going.)
    step(u, on, alive, dt);
    return true;
  }
  lean(u, alive, dt);
  const spot = way || walkSpot(u, alive),
    out = rdist(u, spot),
    to = free(u, spot) ? round(u, spot, out, alive) : spot,
    far = Math.min(out, to === spot ? out : rdist(u, to) + Math.max(0, out - F.space)),
    late = rclamp((far - F.hurry.from) / (F.hurry.full - F.hurry.from), 0, 1);
  let want = Math.min(u.spd * (1 + F.hurry.more * late), far / between(F.ease, b)) * gate;
  if (leading && want < F.least) want = 0;
  else want = Math.max(want, F.least);
  // (Walking on after the leader stopped, and there: that is where they stand.)
  if (!leading && far <= near) return stood(u);
  // (Out of the leader's way they jump to it.)
  if (!pace(u, want, dt, F.accel * (way ? F.dodge : 1)))
    return u.go === 0 && leading ? ((u.react = 0), false) : stood(u);
  step(u, to, alive, dt);
  return true;
}

/** One step of champion u after the leader. True while they walk. */
export function follow(u, alive, dt) {
  const L = R.lead;
  if (R.trail?.who !== L.name || rdist(L, R.trail.at) > 60) trailStep(0);
  const T = R.trail,
    leading = T.still < 0.1,
    // The leader has stopped: they walk on for a moment, each for their own.
    // (Never past the leader, who they walk behind.)
    f = L.slot.depth - u.slot.depth,
    ahead = (u.x - L.x) * T.face.x + (u.y - L.y) * T.face.y,
    on =
      !leading &&
      u.go > 0 &&
      !u.amble &&
      T.still < between(F.halt, share(u, alive)) &&
      (f >= 0 || ahead < (f - (u.drop ? F.stagger : 0)) * F.on) &&
      !behind(u, alive);
  return leading || on ? walk(u, alive, dt, leading) : rest(u, alive, dt);
}
