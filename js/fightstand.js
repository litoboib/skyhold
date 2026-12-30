// Where a champion stands and how they move in a fight, when nobody has given them an order.
// Those who fight hand to hand take a place of their own round their monster instead of all
// standing on one spot. Those who shoot, cast or heal keep the spot they have until there is a
// reason to leave it, and give ground when a monster comes close: away from all that are near, not
// into a wall, and until they are safely clear rather than one step at a time. Nobody is pulled
// back and forth at the end of their leash, and everybody takes a moment, always the same for the
// same champion, to notice that a fight has begun. Whom they fight is chosen elsewhere
// (js/raidfight.js; the tank: js/aggro.js). Numbers: RAID.stand in js/dungeons.js.
import { DELVE, RAID } from './dungeons.js';
import { R, rdist } from './raid.js';
import { raidMoveTo } from './raidmove.js';
import { dClear, dWalk } from './delvewalk.js';
import { between, manner } from './manner.js';

const K = RAID.stand;
const turned = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
// (The town's edge is as good as a wall: js/delvewalk.js stops a walker `EDGE` short of it.)
const EDGE = 20,
  inside = p => p.x >= EDGE && p.y >= EDGE && p.x <= R.map.w - EDGE && p.y <= R.map.h - EDGE;
const free = (from, p) => inside(p) && dWalk(p.x, p.y, true) && dClear(from, p);

// The spot a champion holds (js/delve.js: u.tether), for one who holds their ground on a level the
// player leads the party through; null for everybody else, and while they go after a shooter (hunt).
const tether = u => (R.ex && !R.auto && u.stance !== 'engage' && !u.hunt ? u.tether : null);
const MOST = DELVE.leash - K.leash;
// Spot p, or as far toward it as a leash round t allows.
function within(t, p) {
  const d = t ? rdist(p, t) : 0;
  return d > MOST ? { x: t.x + ((p.x - t.x) * MOST) / d, y: t.y + ((p.y - t.y) * MOST) / d } : p;
}
// A step toward (x, y). One who holds their ground goes no further from their spot than their
// leash allows: they stop there, rather than being called back.
function go(u, x, y, spd, dt) {
  const t = tether(u),
    p = within(t, { x, y });
  if (t && p.x !== x && rdist(u, p) < 3) return;
  raidMoveTo(u, p.x, p.y, spd, dt);
}
// Whether champion u has noticed the fight yet: the first moment of one, they have not.
function awake(u) {
  if (u === R.lead && !R.auto) return true; // (the player's own champion never hesitates)
  if (!(R.t - (u.foughtAt ?? -9) < K.lull)) u.notice = R.t + between(K.react, manner(u)[0]);
  u.foughtAt = R.t;
  return R.t >= (u.notice || 0);
}

/** Champion u goes for monster foe hand to hand, striking from `reach`: to their own place round
 * it, apart from the others who are on it. True once they can strike. */
export function closeIn(u, foe, reach, alive, dt) {
  const ready = awake(u),
    d = rdist(u, foe);
  u.fights = foe;
  if (!ready) return d <= reach;
  // Their place: on the side they come from, moved round by whoever is there already (of two, the
  // one who comes earlier in the party keeps theirs).
  let a = Math.atan2(u.y - foe.y, u.x - foe.x),
    crowded = false;
  const me = alive.indexOf(u);
  alive.forEach((o, i) => {
    if (o === u || o.fights !== foe || rdist(o, foe) > reach + K.ring) return;
    if (rdist(o, u) < K.apart) crowded = true;
    if (i > me) return;
    const off = turned(Math.atan2(o.y - foe.y, o.x - foe.x), a);
    if (Math.abs(off) < K.arc) a += (K.arc - Math.abs(off)) * (off < 0 ? -1 : 1);
  });
  if (d <= reach && !crowded) return true;
  const at = { x: foe.x + Math.cos(a) * (reach - 3), y: foe.y + Math.sin(a) * (reach - 3) },
    p = free(foe, at) ? at : foe;
  if (d > reach) go(u, p.x, p.y, u.spd, dt);
  else if (rdist(u, p) > 4) go(u, p.x, p.y, u.spd * K.shuffle, dt);
  return d <= reach;
}

// The way out for one who is pressed: away from every monster near, the nearer the more, and a
// little toward the party's own side (away: one long); round to either hand where a wall is in it.
function wayOut(u, foes, away) {
  let x = 0,
    y = 0;
  for (const g of foes) {
    const d = rdist(u, g);
    if (d >= K.sense || d < 0.01) continue;
    const w = (K.sense - d) / K.sense / d;
    x += (u.x - g.x) * w;
    y += (u.y - g.y) * w;
  }
  // (Toward their own side only where that is not back at the monsters.)
  if (x * away.x + y * away.y >= 0) {
    x += away.x * K.home;
    y += away.y * K.home;
  }
  const a = Math.atan2(y, x);
  for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
    const p = { x: u.x + Math.cos(a + turn) * K.flee, y: u.y + Math.sin(a + turn) * K.flee };
    if (free(u, p)) return p;
  }
  return null;
}
// The way out for one whose leash, or a wall, ends the straight way: of the ways all round them
// that they can walk and that stay on their leash, the one that leaves every monster furthest off
// at its end, past none of them closer than `pass`; in a corner with no such way, they push out
// past the monster's side. They keep to a way once taken unless another is clearly better, and
// stay where they are when none is better than standing.
function wayRound(u, foes, t, nd, pass = K.pass) {
  let best = null,
    most = nd;
  for (let i = 0; i < K.ways; i++) {
    const a = (i / K.ways) * 2 * Math.PI;
    for (const far of [K.flee, K.flee / 2]) {
      const p = within(t, { x: u.x + Math.cos(a) * far, y: u.y + Math.sin(a) * far });
      if (rdist(u, p) < K.near || !free(u, p)) continue;
      const mid = { x: (u.x + p.x) / 2, y: (u.y + p.y) / 2 };
      if (foes.some(g => rdist(mid, g) < pass)) continue;
      const kept = u.way != null && Math.abs(turned(u.way, a)) < 0.01 ? K.same : 0,
        off = Math.min(...foes.map(g => rdist(p, g))) + kept;
      if (off > most) [best, most, u.way] = [p, off, a];
    }
  }
  return best || (pass ? wayRound(u, foes, t, nd, 0) : null);
}
/** Where one who shoots, casts or heals fights from when the party's shape (home: their place in
 * it) will not do, because the player walks the leader about in the fight, or did (led) and the
 * place is now in front: behind whoever holds the front (the tank, else the leader), on the side
 * away from the monsters, or nearer where a wall is in the way (the owner, 28 December 2026). Null
 * when their place in the shape will do, or there is nobody to stand behind. */
export function behind(u, home, foes, alive) {
  const front = alive.find(o => o !== u && o.beh === 'tank') || (R.lead !== u && R.lead);
  if (!front || !foes.length) return null;
  const n = foes.length,
    mid = {
      x: foes.reduce((s, g) => s + g.x, 0) / n,
      y: foes.reduce((s, g) => s + g.y, 0) / n,
    },
    d = rdist(front, mid);
  if (!R.dest && !(R.lead.led && rdist(home, mid) < d)) return null;
  const a = Math.atan2(front.y - mid.y, front.x - mid.x),
    far = K.reach[u.beh],
    hand = u.beh === 'healer' ? -1 : 1,
    quiet = R.gobs.filter(g => !g.dead && !g.aggro && rdist(g, front) < far + 2 * RAID.aggroR);
  // (Straight back first, then to either hand; never where they would wake a sleeping monster.)
  for (const k of [1, 0.75, 0.5])
    for (const turn of K.behind) {
      const w = a + turn * hand,
        p = { x: front.x + Math.cos(w) * far * k, y: front.y + Math.sin(w) * far * k };
      if (free(front, p) && !quiet.some(g => rdist(g, p) < RAID.aggroR + K.clear)) return p;
    }
  return null;
}
/** Champion u shoots, casts or heals from behind the fighters. spot: where the party's shape would
 * have them (so far behind the front, on their own side); near: the nearest monster, nd away;
 * stay: they are fine where they are. Gives back 'kite' while they give ground, else 'back'. */
export function standBack(u, spot, near, nd, foes, away, stay, dt) {
  const ready = awake(u);
  // Pressed: they give ground until they are well clear, not only one step out of reach.
  if (nd < RAID.kiteAt) u.pressed = true;
  else if (nd >= RAID.kiteAt + K.clear) u.pressed = u.round = false;
  if (u.pressed && nd < RAID.kiteAt + K.clear) {
    const t = tether(u),
      out = wayOut(u, foes, away),
      straight = out && within(t, out);
    // (Where their leash ends that way before it takes them any further from the monster, or a
    // wall stands in every such way: round, and so on until they are clear, not to and fro.)
    if (!straight || !free(u, straight) || rdist(straight, near) < nd + K.near) u.round = true;
    const p = u.round ? wayRound(u, foes, t, nd) : straight;
    // (Running from one right beside them; only stepping back from one that has not come so near.)
    // (In a corner with no way out they stand, and shoot from there.)
    if (p) go(u, p.x, p.y, u.spd * (nd < RAID.kiteAt ? K.run : 1), dt);
    u.moving = false;
    return 'kite';
  }
  // Else they keep their spot, and walk only once the fight has moved on a good way.
  const out = rdist(u, spot);
  if (stay || out <= K.near) u.moving = false;
  else if (ready && out > K.slack) u.moving = true;
  if (u.moving) {
    // (Not through the monsters: a step that brings one of them close is not taken.)
    const from = { x: u.x, y: u.y },
      k = Math.min(1, K.near / out),
      q = { x: u.x + (spot.x - u.x) * k, y: u.y + (spot.y - u.y) * k },
      safe = RAID.kiteAt + K.clear;
    if (foes.some(g => rdist(q, g) < safe && rdist(q, g) < rdist(u, g))) u.moving = false;
    else {
      go(u, spot.x, spot.y, u.spd, dt);
      // (Nor one that does so on the way round a house: they stay where they were.)
      if (foes.some(g => rdist(u, g) < safe && rdist(u, g) < rdist(from, g))) {
        u.moving = false;
        Object.assign(u, from);
      }
    }
  }
  return 'back';
}
