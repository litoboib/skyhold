// What a party in the Mist does when nobody is steering it: it fights what it expects to beat,
// gathers, makes camp when it is tired, rests its wounded and scouts what is left. How each
// champion fights is their class's own way, as in every battle (raidStep in js/raidfight.js);
// this only decides where the party goes next. It uses the same orders the player has, and
// leaves a contract's choice to the player. Its caution is TRIP.mind in js/dungeons.js.
import { RAID, TRIP } from './dungeons.js';
import { rand } from './core.js';
import { pastArmor } from './combat.js';
import { loadInfo, craft } from './pack.js';
import { exhausted, toggleCamp } from './camping.js';
import { band, nightAt } from './mist.js';
import { giftMul } from './findlast.js';
import { findsNow, jobWaits, within } from './finds.js';

const M = TRIP.mind;
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** Leaves the party to itself (on), or puts the player in charge. */
export function byItself(r, on) {
  const m = r.mist;
  // (Orders and Manual are the player's even while the party leads itself: nobody is there to
  // cast for a champion once the player goes back to town, or opens the game again.)
  if (on) for (const u of r.units) Object.assign(u, { order: null, manual: false });
  if (!!m.auto === on) return;
  m.auto = on;
  m.goal = null;
  m.think = 0;
  r.dest = null;
  for (const u of r.units) {
    u.stance = on ? 'engage' : 'hold';
    if (on) u.home = null;
  }
}

// ---------- judging a fight ----------
/** The share of its health this party can expect to lose against these monsters. */
export function risk(r, foes) {
  if (!foes.length) return 0;
  const alive = r.units.filter(u => !u.dead),
    mean = (list, of) => list.reduce((n, x) => n + of(x), 0) / list.length,
    armor = mean(foes, g => g.def),
    guard = mean(alive, u => u.def),
    ours =
      (exhausted(r.mist) ? 0.8 : 1) *
      giftMul(r) *
      alive.reduce(
        (n, u) => n + Math.max(1, u.atk * RAID.heroDmg - armor) / (RAID.atkCd[u.beh] || 1.2),
        0,
      ),
    theirs = foes.reduce((n, g) => n + pastArmor(g.atk, guard) / g.mcd, 0),
    time = foes.reduce((n, g) => n + g.hp, 0) / ours;
  // They fall one after another, so on the whole a little over half of them are hitting.
  return (0.55 * theirs * time) / alive.reduce((n, u) => n + u.hp, 0);
}
// How far a point is from the way between a and b.
function off(a, b, p) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    k = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(a.x + dx * k - p.x, a.y + dy * k - p.y);
}
// Where a monster keeps to: a boss walks a long round in front of its lair (js/mistfoes.js).
const near = (g, a, b, reach) =>
  g.boss
    ? [0, 200, 400, 600].some(y => off(a, b, { x: g.hx, y: g.hy + y * TRIP.round }) < reach + 140)
    : Math.min(off(a, b, g), off(a, b, { x: g.hx, y: g.hy })) < reach;
/** The monsters the party would meet on its way to p, with the rest of their packs. */
export function onTheWay(r, p) {
  const living = r.gobs.filter(g => !g.dead),
    met = living.filter(g => near(g, r.lead, p, RAID.aggroR + 25)),
    packs = new Set(met.map(g => g.camp + '|' + g.pack));
  return living.filter(g => met.includes(g) || packs.has(g.camp + '|' + g.pack));
}

// ---------- where to go ----------
function goTo(r, p) {
  const L = r.lead,
    x = Math.max(30, Math.min(r.map.w - 30, p.x)),
    y = Math.max(30, Math.min(r.map.h - 30, p.y)),
    d = Math.hypot(x - L.x, y - L.y);
  r.dest = { x, y };
  if (d > 20) r.dir = { x: (x - L.x) / d, y: (y - L.y) / d };
  r.pace = Math.min(...r.units.filter(u => !u.dead).map(u => u.spd)) * 0.95;
}
// The nearest spot well away from every monster's post, for a camp.
function quiet(r) {
  const L = r.lead,
    calm = p =>
      p.x > 40 &&
      p.x < r.map.w - 40 &&
      p.y > 40 &&
      p.y < r.map.h - 40 &&
      within(r, p) &&
      r.gobs.every(g => g.dead || !near(g, p, p, M.camp));
  for (let d = 0; d <= 1200; d += 100)
    for (let i = 0; i < (d ? 12 : 1); i++) {
      const a = (i * Math.PI) / 6,
        p = { x: L.x + Math.cos(a) * d, y: L.y + Math.sin(a) * d };
      if (calm(p)) return p;
    }
  return null;
}
// Somewhere the party has not looked yet, as deep as it dares.
function lookout(r) {
  const F = r.fog,
    cell = r.map.w / F.cols;
  let best = /** @type {any} */ (null),
    least = Infinity;
  for (let i = 0; i < 24; i++) {
    const c = Math.floor(rand() * F.cols),
      row = Math.floor(rand() * F.rows),
      p = { x: (c + 0.5) * cell, y: (row + 0.5) * cell };
    if (!within(r, p) || risk(r, onTheWay(r, p)) > M.risk) continue;
    const cost = gap(r.lead, p) + (F.seen[row * F.cols + c] ? 1500 : 0);
    if (cost < least) [best, least] = [p, cost];
  }
  return best;
}
/** The best thing to do next: { k: what (a 'trip.doing.' key), x, y, of: the thing itself }. */
export function nextGoal(r) {
  const m = r.mist,
    job = m.contract,
    list = /** @type {any[]} */ ([]),
    // (Only as far out as they were told.)
    add = (k, p, of, extra) =>
      within(r, p) && list.push({ k, x: p.x, y: p.y, of, cost: gap(r.lead, p) + extra });
  // A contract's place comes first, however far a fight or a load of wood has led them from it (the
  // field is some 3,000 across), then what they may find, once it is time for a question: the party
  // asks the player there (js/finds.js).
  if (jobWaits(r)) add('job', job, job, -1e4);
  for (const o of findsNow(r)) add('find', o, o.f, -400);
  if (loadInfo(r).free >= 3)
    for (const c of r.map.chests)
      if (!c.open && !c.blocked) add('gather', c, c, 150 * band(r.map, c));
  const packs = new Set();
  for (const g of r.gobs) {
    const id = g.camp + '|' + g.pack;
    if (g.dead || g.boss || packs.has(id)) continue;
    packs.add(id);
    add('hunt', { x: g.hx, y: g.hy }, g, 100 + 200 * band(r.map, { x: g.hx, y: g.hy }));
  }
  for (const g of r.gobs) if (g.boss && !g.dead && within(r, { y: g.hy })) add('hunt', g, g, 800);
  list.sort((a, b) => a.cost - b.cost);
  const pick = list.find(o => risk(r, onTheWay(r, o)) <= M.risk);
  if (pick) return pick;
  const p = lookout(r);
  return p && { k: 'scout', x: p.x, y: p.y, of: null, cost: 0 };
}
const stale = (r, o) =>
  !o ||
  r.t >= o.until ||
  (o.k === 'gather' && (o.of.open || o.of.blocked)) ||
  (o.k === 'hunt' && o.of.dead) ||
  (o.k === 'job' && !jobWaits(r)) ||
  (o.k === 'find' && (r.mist.askIn > 0 || !r.mist.finds.includes(o.of)));

// ---------- deciding ----------
/** One look at how things stand, every TRIP.mind.every seconds. */
export function tripMind(r, dt) {
  const m = r.mist;
  if (!m.auto || r.over) return;
  m.think = (m.think || 0) - dt;
  if (m.think > 0) return;
  m.think = M.every;
  const alive = r.units.filter(u => !u.dead),
    foes = r.gobs.filter(g => g.aggro && !g.dead);
  if (!alive.length || !r.lead) return;
  const doing = k => (m.doing = k);
  if (foes.length) {
    // Close in together once one of them has something in reach; wait together for what is still on
    // its way. (Not each for themselves: one would run after a monster while the others stood by.)
    const here = foes.some(g => alive.some(u => gap(g, u) < 240));
    for (const u of alive) u.stance = here ? 'engage' : 'hold';
    return doing('fight');
  }
  if (m.sleepUntil) return doing('sleep');
  if (m.round) return doing('round'); // (js/findmore.js leads them)
  // They stand and wait for the player's word (js/finds.js).
  if (m.ask) {
    if (gap(r.lead, m.ask.from) > 40) goTo(r, m.ask.from);
    else r.dest = null;
    return doing('ask');
  }
  const low = k => Math.min(...alive.map(k));
  const hp = low(u => u.hp / u.max),
    mp = low(u => u.mp / u.mmax);
  if (hp < M.rest || mp < M.mana) m.resting = true;
  else if (hp >= M.ready && mp >= M.ready) m.resting = false;
  if (m.resting) {
    r.dest = null;
    return doing('rest');
  }
  // A contract's stand, once the player has chosen it.
  const job = m.contract;
  if (job && job.hold > 0 && !job.done) {
    if (gap(r.lead, job) > 60) goTo(r, job);
    return doing('job');
  }
  // The player has the pack open: they wait where they stand (js/tripgear.js).
  if (r.packing) {
    r.dest = null;
    return doing('wait');
  }
  if (m.fatigue >= (nightAt(r) ? M.bed : M.tired) && bedtime(r)) return doing('camp');
  if (stale(r, m.goal)) {
    m.goal = nextGoal(r);
    if (m.goal) m.goal.until = r.t + 60;
  }
  const o = m.goal;
  if (!o) {
    r.dest = null;
    return doing('wait');
  }
  if (gap(r.lead, o) > 24) {
    if (!r.dest || gap(r.dest, o) > 40) goTo(r, o);
  } else m.goal = null;
  doing(o.k);
}
// Off to bed: true while the party is on its way to a camp or making it.
function bedtime(r) {
  const m = r.mist,
    old = m.camp && r.t < m.camp.wake ? m.camp : null;
  if (!old && m.duration - r.t < m.nap) return false;
  if (!old && !m.kits) craft(r, 'kits');
  if (!old && !m.kits) return false;
  if (!old && !m.site) m.site = quiet(r);
  const p = old || m.site;
  if (!p) return false;
  if (gap(r.lead, p) > 30) {
    if (!r.dest || gap(r.dest, p) > 10) goTo(r, p);
    return true;
  }
  m.site = null;
  r.dest = null;
  toggleCamp(r);
  return true;
}
