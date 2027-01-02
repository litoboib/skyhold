// Exploring a level at your own pace. The party goes only where you send it: the stick (js/stick.js)
// walks the leader with the others in formation. Champions hold their ground and strike only
// what comes within reach, unless you set them to engage or give them their own orders. The halls
// are dark: torches and the party's own light show the way, and rooms you have left stay dimly
// remembered. Doors open when a champion walks up to them; monsters cannot open them.
// The battle itself (damage, abilities, monsters) is js/raidfight.js; the level's plan js/delvemap.js;
// its walkable grid and the way round corners js/delvewalk.js.
import { formationSlots } from './tactics.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { CONSUMABLE } from './gear.js';
import { DELVE, DUNGEON, RAID } from './dungeons.js';
import { S, rand, save } from './core.js';
import { flag } from './platform.js';
import { newConsumable, stashAdd } from './inventory.js';
import { R, raidRng, rdist } from './raid.js';
import { findKey, nextBend } from './road.js';
import { townGain } from './money.js';
import { winPays } from './raidresults.js';
import { follow, trailStep } from './follow.js';
import { behind } from './fightstand.js';
import { raidAggro, raidAlive, raidToast } from './raidfight.js';
import { raidMoveTo, raidNearestGob } from './raidmove.js';

// ---------- setting out ----------
export function delveInit() {
  if (R.mist) {
    // Reuse the route alone. Keep the trees off the gathering sites and the trail.
    const map = R.map,
      rnd = raidRng(713);
    map.houses = [];
    map.rubble = [];
    map.fires = [];
    map.trees = [];
    for (let i = 0; i < (map.divide ? 235 : 125); i++) {
      const x = rnd() * map.w,
        y = rnd() * map.h;
      const road = x >= map.divide ? map.eastRoad : map.road;
      const j = road.findIndex(p => p.y < y);
      const a = road[j > 0 ? j - 1 : road.length - 1],
        b = j > 0 ? road[j] : a;
      const trail = a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y || 1);
      if (
        (map.divide && Math.abs(y - 1290) < 65) ||
        Math.abs(x - trail) < 135 ||
        map.chests.some(c => rdist({ x, y }, c) < 100)
      )
        continue;
      map.trees.push({ x, y, s: 0.7 + rnd() * 0.55 });
    }
    map.trees.sort((a, b) => a.y - b.y);
  }
  R.ex = R.mode !== 'defense';
  // Dungeons play at normal speed (no 2× or 4×); only pausing is allowed.
  if (R.ex) R.speed = Math.min(R.speed, 1);
  // The balance sweeps play by themselves: the old march from room to room, every door open. Never
  // a trip: that party has a mind of its own (js/tripmind.js), which the march would not listen to.
  R.auto = !!flag('skyAuto') && !R.mist;
  if (!R.ex) return;
  const m = R.map,
    cols = Math.ceil(m.w / DCELL),
    rows = Math.ceil(m.h / DCELL);
  R.fog = { cols, rows, seen: new Uint8Array(cols * rows), vis: new Uint8Array(cols * rows), t: 0 };
  formParty(R.units);
  const start = m.start || { x: m.w / 2, y: m.h - 60 };
  R.units.forEach(u => {
    u.x = start.x + u.slot.side;
    u.y = start.y + u.slot.depth - 28;
  });
  R.lead = delveLeadPick();
  R.dest = null;
  R.dir = { x: 0, y: -1 };
  R.chests = [];
  R.haul = 0; // crystals in the chests opened so far
  R.units.forEach(u => (u.stance = R.auto ? 'engage' : 'hold'));
  if (R.auto) (m.doors || []).forEach(d => (d.open = true));
  delveSee();
  if (!R.auto) {
    raidToast(t('raid.exploreHint'));
    R.msgT = 6;
  }
}
// The champion you walk as in town leads the party, if they came along; else the tank. (list: of
// champions, or of those in a battle.)
export const leaderOf = list =>
  list.find(u => u.name === S.walker) || list.find(u => (u.beh || u.role) === 'tank') || list[0];
export const delveLeadPick = () => leaderOf(raidAlive()) || R.units[0];

// After a leader's fall: whoever has the least of their health bar left, the first of the party if two
// are alike (the owner, 27 December 2026: "switch to the next lowest health champion").
const leadsOn = () => {
  const alive = raidAlive();
  return alive.length
    ? alive.reduce((a, u) => (u.hp / u.max < a.hp / a.max ? u : a))
    : delveLeadPick();
};
// Someone living always leads.
export function delveLead() {
  if (R.lead && !R.lead.dead) return;
  const fell = R.lead;
  R.lead = fell ? leadsOn() : delveLeadPick();
  R.lead.home = null;
  if (R.auto) return;
  // (One message for both: the second would hide that somebody died.)
  const now = t('raid.leadsNow', { name: R.lead.name });
  R.fellMsg = fell ? t('raid.fell', { name: fell.name }) + ' ' + now : now;
  raidToast(R.fellMsg);
}

// ---------- each step ----------
export function delveStep(dt) {
  const m = R.map,
    alive = raidAlive();
  if (!alive.length) return;
  if (alive.length !== R.formed) formParty(alive);
  delveLead();
  // Doors open as a champion walks up; the noise carries no further than the room behind.
  (m.doors || []).forEach(d => {
    if (d.open || !alive.some(u => rdist(u, d) < DELVE.door)) return;
    d.open = true;
    emit('sound', 'tap');
    R.fx.push({ k: 'puff', x: d.x, y: d.y, t: 0.5 });
  });
  (m.chests || []).forEach(c => {
    if (!c.open) {
      const near = alive.some(u => rdist(u, c) < DELVE.reach);
      if (!near) c.blocked = false;
      else if (!c.blocked || (c.find && m.camps[c.guard]?.freed)) delveChest(c);
    }
  });
  // Monsters waking stop the march, so you choose what happens next.
  const fight = R.gobs.some(g => g.aggro && !g.dead);
  if (fight && !R.fightWas && R.dest && !R.auto && R.mode !== 'street') {
    R.dest = null;
    R.lead.home = null;
    raidToast(t('raid.ambush'));
  }
  R.fightWas = fight;
  if (!R.auto) trailStep(dt);
  R.fog.t -= dt;
  if (R.fog.t <= 0) {
    R.fog.t = 0.2;
    delveSee();
  }
}
// What the last look around went by: the battle's fog, how far they see, how many doors stood open, how
// much of the ground is free of walls and where each champion stood. While all of it is the same, so is
// what they see.
const looked = { fog: /** @type {any} */ (null), by: /** @type {number[]} */ ([]) };
function sameSight(/** @type {any} */ fog, /** @type {number} */ rad, /** @type {any[]} */ alive) {
  const by = [rad, 0, 0];
  for (const d of R.map.doors || []) if (d.open) by[1]++;
  for (const free of R.map.grid || []) if (free) by[2]++;
  for (const u of alive) by.push(u.x, u.y);
  const same =
    looked.fog === fog && looked.by.length === by.length && by.every((v, i) => v === looked.by[i]);
  looked.fog = fog;
  looked.by = by;
  return same;
}
// Mark what the party can see now, and remember it.
function delveSee() {
  const F = R.fog,
    m = R.map,
    rad = (m.rooms ? DELVE.sight : DELVE.sight * 1.3) * sightMul(R),
    n = Math.ceil(rad / DCELL);
  if (m.lit) return void (F.vis.fill(1), F.seen.fill(1)); // (the street of js/openingstreet.js)
  const alive = raidAlive();
  if (sameSight(F, rad, alive)) return;
  F.vis.fill(0);
  const p = { x: 0, y: 0 },
    far = (rad + 1) ** 2;
  alive.forEach(u => {
    const c0 = Math.floor(u.x / DCELL),
      r0 = Math.floor(u.y / DCELL);
    for (let r = Math.max(0, r0 - n); r <= Math.min(F.rows - 1, r0 + n); r++)
      for (let c = Math.max(0, c0 - n); c <= Math.min(F.cols - 1, c0 + n); c++) {
        const i = r * F.cols + c;
        if (F.vis[i]) continue;
        p.x = (c + 0.5) * DCELL;
        p.y = (r + 0.5) * DCELL;
        // (Plainly too far: no need to measure it to the last dot.)
        if ((u.x - p.x) ** 2 + (u.y - p.y) ** 2 > far) continue;
        // The first layer of wall counts as seen, so rooms show their edges.
        if (rdist(u, p) <= rad && dClear(u, p, 20)) F.vis[i] = F.seen[i] = 1;
      }
  });
}
export const delveVis = o => {
  const F = R.fog,
    c = Math.floor(o.x / DCELL),
    r = Math.floor(o.y / DCELL);
  return c >= 0 && r >= 0 && c < F.cols && r < F.rows && !!F.vis[r * F.cols + c];
};
export const delveSeen = o => {
  const F = R.fog,
    c = Math.floor(o.x / DCELL),
    r = Math.floor(o.y / DCELL);
  return c >= 0 && r >= 0 && c < F.cols && r < F.rows && !!F.seen[r * F.cols + c];
};
// Whether monster g is drawn: only where the party can see right now, and not before it has come (the
// next wave of a dungeon break). What is not drawn cannot be aimed at or hit.
export const delveShown = g => !(R.t < g.spawnAt) && (!R.ex || R.auto || delveVis(g));
import { gatherMist } from './mist.js';
import { sightMul } from './findlast.js';
import { byItself } from './tripmind.js';
import { DCELL, dClear, dPath, dSnap, dWalk } from './delvewalk.js';
function delveChest(c) {
  if (R.road && c.find) {
    if (c.guard >= 0 && !R.map.camps[c.guard].freed) {
      c.blocked = true;
      raidToast(t('field.road.guard'));
      return;
    }
    c.open = true;
    if (!S.road || S.road.found?.includes(findKey(c))) return;
    // (Each is found once in a game: what a chest pays on the first win of a day, however many came before.)
    const n = Math.floor(DUNGEON.crystals.first * DELVE.chestShare);
    (S.road.found ??= []).push(findKey(c));
    townGain(n);
    raidToast(t('field.road.' + c.find, { n }));
    emit('loot', c, n);
    emit('sound', 'win');
    save();
    return;
  }
  c.open = true;
  if (R.road) {
    raidToast(t('raid.chestEmpty'));
    save();
    return;
  }
  if (R.mist) {
    const said = gatherMist(R, c);
    // (A full pack is told of once at each site: a party that walks round it hears no more of it.)
    if (said !== t('field.full')) c.fullTold = false;
    else if (c.fullTold) return;
    else c.fullTold = true;
    raidToast(said);
    if (!c.open) return;
    R.fx.push({ k: 'ring', x: c.x, y: c.y, r: 28, t: 0.7, col: '#b4ffd6' });
    emit('sound', 'win');
    return;
  }
  // The crystals are the town's once the battle is won (dungeonFinish in js/raid.js).
  const n = Math.floor(winPays(R.LS) * DELVE.chestShare),
    found = n ? [`◆${n}`] : [];
  R.haul += n;
  emit('loot', c, n);
  if (rand() < DELVE.chestItem) {
    const it = newConsumable();
    if (it) {
      stashAdd(it);
      found.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
    }
  }
  const got = found.join(' + ') || t('raid.chestEmpty');
  R.chests.push(got);
  raidToast(t('raid.chest', { got }));
  emit('sound', 'win');
  R.fx.push({ k: 'ring', x: c.x, y: c.y, r: 24, t: 0.7, col: '#ffd34d' });
  save();
}
export function delveLootLine(win) {
  return R.ex && R.chests && R.chests.length
    ? t(win ? 'raid.chests' : 'raid.chestsLost', { list: R.chests.join('; ') })
    : '';
}

// ---------- the party ----------
// Reassign only when the roster shrinks. No teleporting when someone falls.
function formParty(alive) {
  const slots = formationSlots(
    alive.map(u => u.c),
    R.plan.formation,
  );
  alive.forEach((u, i) => {
    u.slot = slots[i];
  });
  R.formed = alive.length;
}

// Rotate both axes around the current leader, even when a healer is leading.
// flip: -1 with left and right changed over; d: which way the formation looks (js/follow.js).
export function delveSlot(u, alive, flip = 1, d = R.dir) {
  const L = R.lead,
    f = L.slot.depth - u.slot.depth,
    s = (u.slot.side - L.slot.side) * flip;
  // Anchored where the leader stopped, so the formation stays put while the leader fights.
  // (Or where they fought before a Blink took them off alone.)
  const o = L.post || (!R.dest && L.home) || L,
    at = (ff, ss) => ({ x: o.x + d.x * ff - d.y * ss, y: o.y + d.y * ff + d.x * ss });
  // In a narrow passage fall into single file behind the leader.
  const index = alive.indexOf(u);
  const place = index < alive.indexOf(L) ? index + 1 : index;
  const tries = [at(f, s), at(-34 * place, 0), at(f, 0)];
  for (const p of tries) if (dWalk(p.x, p.y, true) && dClear(o, p)) return p;
  return { x: o.x, y: o.y };
}
// The shooter that follower u, who fights hand to hand, goes after off their leash, or null: once only
// archers and casters are left in the fight, one that shoots at the party from where nobody who
// holds their ground can reach it (the owner, 29 December 2026). They keep at it until it is dead,
// as it backs away from them. When the leader walks off, everyone goes along, and what was left
// behind out of the leader's sight is let be: the player may mean to slip past.
function hunting(u, aggro) {
  const L = R.lead,
    off = !!R.dest && !besides(R.dest);
  if (off || u === L || u.beh === 'ranged' || u.beh === 'healer' || aggro.some(g => !g.rng))
    return null;
  if (u.hunt && !u.hunt.dead && !wakes(u.hunt)) return u.hunt;
  return raidNearestGob(
    u,
    aggro.filter(
      g =>
        rdist(g, L) < DELVE.sight &&
        g.tgt &&
        !g.tgt.dead &&
        rdist(g, g.tgt) <= g.rng + HUNT &&
        !wakes(g),
    ),
  );
}
// (Not where they would wake a sleeping monster: the leader decides whom the party meets next.)
const wakes = g =>
  R.gobs.some(
    o => !o.dead && !o.aggro && rdist(o, g) < RAID.aggroR + RAID.stand.clear && dClear(o, g),
  );
const HUNT = 10; // (a step more than its range: the one it shoots at moves too)
// A champion without their own orders. Returns false to let the fighting code in raidStep take
// over: engaged champions anywhere, holding ones within their leash.
export function delveUnit(u, aggro, alive, fighting, dt) {
  const L = R.lead;
  if (fighting)
    u.go = 0; // (js/follow.js: they set off afresh once it is over)
  else {
    u.post = null;
    u.led = false; // (walked about in this fight: js/fightstand.js, behind)
  }
  u.hunt = fighting ? hunting(u, aggro) : null;
  if (fighting && u.stance === 'engage' && !(u === L && R.dest)) return false;
  let home;
  if (u === L) {
    if (R.dest) {
      u.led = fighting;
      if (raidMoveTo(u, R.dest.x, R.dest.y, R.pace, dt)) {
        R.came = R.dest; // (there, not called off: a held thumb goes on, js/keys.js)
        R.dest = null;
        if (R.came.bends) nextBend(R.came.bends);
      }
      u.home = null;
      u.state = 'lead';
      return true;
    }
    home = u.home || (u.home = { x: u.x, y: u.y });
  } else if (!fighting) {
    u.state = follow(u, alive, dt) ? 'march' : 'idle';
    return true;
  } else {
    home = delveSlot(u, alive);
    // Shooters and healers fight on while the leader is walked about, and leave the party's shape
    // where it would have them in front of the tank.
    const back = u.beh === 'ranged' || u.beh === 'healer' ? behind(u, home, aggro, alive) : null;
    if (back && rdist(u, L) < RAID.stand.left) {
      u.tether = back;
      return false;
    }
  }
  if (u.hunt) return false;
  const far = rdist(u, (u.tether = home)); // (their leash's end, in a fight: js/fightstand.js)
  // On the move, keep up. Holding, a champion fights with their usual sense (the tank
  // protects, the wounded fall back, archers step away), but never strays past the leash.
  if (!fighting || (R.dest && !besides(R.dest)) || far > DELVE.leash) {
    if (far > 8) raidMoveTo(u, home.x, home.y, u.spd * (far > 80 ? 1.15 : 1), dt);
    u.state = far > 8 ? 'march' : fighting ? 'hold' : 'idle';
    return true;
  }
  return false;
}
/** Leader L got away from the fight in one leap, alone, from where they stood: the others fight on
 * round that spot, and a walk that was under way is over. */
export function leapt(L, from) {
  if (raidAggro().length) L.post ??= L.home || from;
  walkOver();
}
/** The leader's newest skill counts, not the walk they were on. (As if it had got there: a thumb or
 * key still held leads on, js/keys.js.) */
export function walkOver() {
  if (R.dest) R.came = R.dest;
  R.dest = null;
}
// Whether the leader's walk to p is only a step to the side in a fight, counted from where the walk
// began: the others then keep fighting, and the formation stays as it stands.
const besides = p =>
  raidAggro().length > 0 && !!R.lead.from && rdist(p, R.lead.from) <= DELVE.aside;
/** Whether the leader's next step, dx and dy from here, still is one to the side. */
export const asideNext = (dx, dy) =>
  raidAggro().length > 0 &&
  rdist({ x: R.lead.x + dx, y: R.lead.y + dy }, (R.dest && R.lead.from) || R.lead) <= DELVE.aside;
// A tap on the ground with no champion selected: the whole party acts.
// things: only monsters, chests and doors answer (a tap on the map); else open ground leads the
// party there too. 'use': the nearby button's chest or door, never a monster standing by it.
// 'step': the stick and the arrow keys, which only ever walk. (A monster a step ahead took it for an
// order to attack that one, and whoever led a tank stood still until the thumb lifted.)
export function delveTap(x, y, things = /** @type {boolean | 'use' | 'step'} */ (false)) {
  const p = { x, y },
    al = raidAlive(),
    g =
      things !== 'use' &&
      things !== 'step' &&
      raidNearestGob(
        p,
        R.gobs.filter(o => !o.dead && R.t >= o.spawnAt && delveShown(o)),
        26,
      );
  if (g) {
    // Everyone turns on one monster: fighters close in, the rest fire from range.
    al.forEach(u => {
      u.order = { k: 'attack', g };
      u.tag = t('raid.tag.focus');
      u.tagT = 1;
    });
    R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 18, t: 0.5, col: '#ff6e5a' });
    return raidToast(t('raid.focusAll'));
  }
  const ch = (R.map.chests || []).find(c => !c.open && rdist(c, p) < 30 && delveSeen(c)),
    dr = (R.map.doors || []).find(d => !d.open && rdist(d, p) < 36 && delveSeen(d)),
    to = dSnap((ch || dr || p).x, (ch || dr || p).y, true);
  if (things && things !== 'step' && !ch && !dr) return;
  if (!to) return raidToast(t('raid.noWay'));
  const L = R.lead;
  if (R.map.grid && !dPath(L, to.x, to.y)) return raidToast(t('raid.noWay'));
  // In the Mist the party acts by itself until the player steers it.
  if (R.mist) byItself(R, false);
  if (!R.dest) L.from = { x: L.x, y: L.y };
  R.dest = to;
  L.order = L.cast = null;
  R.pace = Math.min(...al.map(u => u.spd)) * 0.95;
  if (besides(to)) return;
  L.post = null;
  const dx = to.x - L.x,
    dy = to.y - L.y,
    d = Math.hypot(dx, dy);
  if (d > 20) R.dir = { x: dx / d, y: dy / d };
  // A new march calls everyone back from their own orders.
  al.forEach(u => {
    u.order = null;
    u.cast = null;
  });
}

// Nothing left to find: every monster down and every chest open.
export function delveDone() {
  return R.gobs.every(g => g.dead) && (R.map.chests || []).every(c => c.open);
}
