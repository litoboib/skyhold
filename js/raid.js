import { dayId } from './hold.js';
// Real-time, top-down battles: every dungeon level (level 1 is the goblin-held town) and town defense.
// The party fights its way from the entrance to the far end, one group of monsters at a time.
// This file starts battles (maps, the party, the monsters) and finishes them (results, loot).
// The battle screen and HUD are in js/raidscreen.js, the fight itself in js/raidfight.js, the
// player's controls in js/raidcontrol.js and the drawing in js/raiddraw.js. Tuning lives in RAID, DUNGEON (js/dungeons.js),
// FAMILY and MONSTER (js/monsters.js) and SUPPORT (js/skills.js). The fallen never return, and
// survivors gain resolve, happiness and bonds through runResult() (combat.js).
import { raidBeh, partyPlan } from './tactics.js';
import { t } from './text.js';
import { WORKS } from './buildings.js';
import { emit } from './hooks.js';
import { PARTY_MAX } from './champions.js';
import { BAG, CONSUMABLE } from './gear.js';
import { MONSTER } from './monsters.js';
import { BREAK, DUNGEON, RAID } from './dungeons.js';
import { RUN, S, rand, save, seededRng } from './core.js';
import { stats } from './units.js';
import {
  drop,
  ensureInv,
  gradeName,
  itemIcon,
  newConsumable,
  rangedOf,
  runeFx,
  stashAdd,
} from './inventory.js';
import { bondMul, griefFor } from './relationships.js';
import { lodgeFix } from './lodge.js';
import { breakDamage, defFix, defenders, gBonus, isGuard } from './defenses.js';
import { backToWork, leaveJobs } from './posts.js';
import {
  agiOf,
  claimRelic,
  climbFloor,
  famOf,
  kindOf,
  mon,
  rollKind,
  runResult,
} from './combat.js';
import { bury, fellHow, gearHome } from './burial.js';
import { raidToast } from './raidfight.js';
import { delveInit, delveLootLine, delveMap } from './delve.js';
import { SET } from './settings.js';
import { playMs, worldNow } from './clock.js';

// The battle in progress, or null. (Its many fields are not typed yet: any, as before.)
/** @type {any} */
export let R = null;
/**
 * Runs fn with battle r as the battle in progress, then puts back whatever was: a trip into the
 * Mist carries on this way while the player is in town or in another battle (js/trip.js).
 * @param {any} r @param {() => void} fn
 */
export function withBattle(r, fn) {
  const was = R;
  R = r;
  try {
    fn();
  } finally {
    R = was;
  }
}

// Seeded random numbers, so the town layout is the same every visit (seededRng in core.js).
export const raidRng = seededRng;
export const rdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rclamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const RELEM = {
  fire: '#ff7b22',
  water: '#4fb3ff',
  earth: '#b08a5a',
  wind: '#bfe8d0',
  lightning: '#ffe14d',
};
export const RCOL = {
  tank: '#5b7fb8',
  healer: '#3fa86a',
  damage: '#c4553c',
  enhancer: '#d9a43a',
  sabotager: '#8a5bb8',
};

// Goblin strength follows how far the party has climbed.

// ---------- town layout ----------
function raidMap() {
  const rnd2 = raidRng(7331),
    W = RAID.w,
    H = RAID.h;
  const camps = RAID.camps.map((k, i) => ({ ...k, i, freed: false, cheer: 0 }));
  const road = [{ x: W / 2, y: H + 40 }].concat(camps.map(k => ({ x: k.x, y: k.y })));
  const houses = [],
    fires = [],
    rubble = [],
    patches = [];
  camps.forEach(k => {
    const n = 3 + Math.floor(rnd2() * 2);
    for (let j = 0; j < n; j++) {
      const side = j % 2 ? 1 : -1,
        hx = rclamp(k.x + side * (120 + rnd2() * 110), 60, W - 60),
        hy = k.y + (rnd2() - 0.5) * 220,
        w = 70 + rnd2() * 50,
        h = 55 + rnd2() * 40;
      houses.push({ x: hx, y: hy, w, h, rot: (rnd2() - 0.5) * 0.3, camp: k.i, br: rnd2() });
      for (let f = 0; f < 2; f++)
        fires.push({
          x: hx + (rnd2() - 0.5) * w * 0.7,
          y: hy + (rnd2() - 0.5) * h * 0.7,
          camp: k.i,
          p: rnd2() * 6,
        });
      for (let r = 0; r < 10; r++)
        rubble.push({
          x: hx + (rnd2() - 0.5) * w * 1.6,
          y: hy + (rnd2() - 0.5) * h * 1.6,
          s: 2 + rnd2() * 4,
        });
    }
  });
  for (let i = 0; i < 90; i++)
    patches.push({ x: rnd2() * W, y: rnd2() * H, r: 30 + rnd2() * 70, d: rnd2() });
  // Valuables the goblins hoarded in a few of the ruins.
  const chests = houses
    .filter((h, i) => i % 5 === 2)
    .map(h => ({ x: rclamp(h.x, 40, W - 40), y: h.y + h.h / 2 + 16, open: false }));
  return { camps, road, houses, fires, rubble, patches, chests };
}

// The map of dungeon level L, the same every time: the open town, or rooms, corridors, doors and
// side rooms (delveMap in js/delve.js).
export const levelMap = (/** @type {number} */ L) =>
  L === RAID.level
    ? townWalls({ ...raidMap(), w: RAID.w, h: RAID.h, theme: 'town' })
    : delveMap(L, mon(L).count);

// How camp k's monsters split into packs: random sizes from RAID.packMin to RAID.packMax
// (the boss stands alone), so a room may hold a lone monster, a pair and a big group.
function packSizes(k) {
  const sizes = [];
  for (let left = k.n - (k.boss ? 1 : 0); left > 0;) {
    const s = Math.min(left, RAID.packMin + Math.floor(rand() * (RAID.packMax - RAID.packMin + 1)));
    sizes.push(s);
    left -= s;
  }
  return sizes;
}

// Where the packs of camp k stand: n spots spread over its room (or around the camp in the
// open town), at least RAID.packGap apart and clear of walls.
function packSpots(map, k, n) {
  const room =
      map.rooms &&
      map.rooms.find(
        r =>
          r.camp === k.i ||
          (r.side && r.x < k.x && k.x < r.x + r.w && r.y < k.y && k.y < r.y + r.h),
      ),
    open = (x, y) =>
      !map.grid || !!map.grid[Math.floor(y / DCELL) * map.cols + Math.floor(x / DCELL)],
    spots = [];
  for (let i = 0, tries = 0; i < n && tries < 200; tries++) {
    const p = room
      ? { x: room.x + 50 + rand() * (room.w - 100), y: room.y + 50 + rand() * (room.h - 100) }
      : (a => ({
          x: k.x + Math.cos(a) * (40 + rand() * RAID.packSpread),
          y: k.y + Math.sin(a) * (40 + rand() * RAID.packSpread),
        }))(rand() * Math.PI * 2);
    // Late tries take any open spot, so a crowded room still fits everyone.
    if (
      !open(p.x, p.y) ||
      map.gates?.some(q => Math.hypot(q.x - p.x, q.y - p.y) < RAID.aggroR + 80) ||
      (tries < 150 && spots.some(q => Math.hypot(q.x - p.x, q.y - p.y) < RAID.packGap))
    )
      continue;
    spots.push(p);
    i++;
  }
  return spots.length ? spots : [{ x: k.x, y: k.y }];
}

// ---------- start ----------
// Dungeon level 1 (RAID.level): the goblin-held town, liberated district by district. It counts
// as a dungeon level for climbing, unlocking and first-clear relics (dungeonFinish).
import { startContract } from './contracts.js';
import { prepareMist, expeditionPlan, landing, note, shortage } from './mist.js';
import { tripFinish, tripStart, tripWhy } from './trip.js';
import { byItself } from './tripmind.js';
import { townGain, townPay } from './money.js';
import { openingHome } from './opening.js';
import { streetFinish } from './openingstreet.js';
import { noWalls, seatAt, townWalls } from './townwalls.js';
import { DCELL } from './delve.js';
/**
 * What the player packs for the Mist (js/map.js): days of food each, camp kits, a lantern, a pack
 * frame, and a job from the notice board of one region.
 * @typedef {{ region?: string, fed?: number, kits?: number, lantern?: boolean, frame?: boolean,
 *   contract?: string }} MistPack
 */
/** @param {number} L @param {boolean | MistPack} [mist] */
function startTown(L, mist = false) {
  const M = mon(L),
    map = mist ? noWalls(levelMap(L)) : levelMap(L); // (the Mist keeps the land, not the houses)
  startBattle({
    mode: 'raid',
    mist,
    L,
    map,
    mon: {
      name: t('raid.goblins'),
      hp: M.hp * RAID.gobHp,
      atk: M.atk * RAID.gobAtk,
      def: Math.round(1.5 * Math.pow(1.1, L - 1) * DUNGEON.monDef),
      spd: RAID.gobSpeed,
      cd: RAID.gobCd,
    },
    boss: { hp: RAID.bossHp, atk: RAID.bossAtk },
  });
}
// A dungeon level, fought in real time. Monsters grow 10% per level (mon() in combat.js).
/** @param {number} L @param {boolean | MistPack} [mist] */
export function startDungeon(L, mist = false) {
  if (L === RAID.level) return startTown(L, mist);
  const M = mon(L),
    T = famOf(M.name),
    map = levelMap(L);
  if (M.bn) {
    // Rooms and side rooms share the list; side rooms carry `side`.
    const k = /** @type {any[]} */ (map.camps).filter(c => !c.side).pop();
    k.boss = 1;
    k.name = MONSTER[T.boss].n + "'s lair";
  }
  startBattle({
    mode: 'dungeon',
    L,
    bn: M.bn,
    map,
    mon: {
      name: M.name,
      // mon() already makes bottleneck monsters tougher, so its plain values are used here.
      hp: (M.hp / (M.bn ? 1.7 : 1)) * DUNGEON.monHp * T.hp,
      atk: (M.atk / (M.bn ? 1.45 : 1)) * DUNGEON.monAtk * T.atk,
      def: Math.round(1.5 * Math.pow(1.1, L - 1) * DUNGEON.monDef),
      spd: T.spd,
      cd: T.cd,
    },
    boss: { hp: DUNGEON.bossHp, atk: DUNGEON.bossAtk },
  });
}
export function startBattle(cfg) {
  const team = cfg.team || S.champs;
  if (RUN.busy || (!cfg.team && S.champs.length > PARTY_MAX) || !team.length) return;
  if (cfg.mist) {
    const plan = expeditionPlan(team.length, cfg.mist);
    if (tripWhy(team) || shortage(S, plan)) return;
    S.res.food -= plan.food;
    S.res.wood -= plan.timber;
    townPay(plan.cost);
    cfg.job = { kind: cfg.mist.contract, region: plan.region };
    cfg.mist = plan;
    // The woods and the ice make one open field. Camp indices stay unique.
    const field = cfg.map,
      width = field.w,
      count = field.camps.length;
    const trail = [450, 610, 670, 360, 240, 510, 660, 430];
    const east = field.camps.map((k, i) => ({ ...k, i: i + count, x: width + trail[i] }));
    field.divide = width;
    field.w *= 2;
    field.camps.push(...east);
    field.eastRoad = [{ x: width * 1.5, y: field.h + 40 }, ...east.map(({ x, y }) => ({ x, y }))];
    field.patches.push(...field.patches.map(p => ({ ...p, x: p.x + width })));
    // Chance picks the spot outside the wall. No pack is set down within sight of it
    // (packSpots), so a trip never starts in a fight.
    field.start = landing(field);
    field.gates = [field.start];
    plan.region = field.start.x < width ? 'woods' : 'frost';
  }
  RUN.busy = true;
  S.report = '';
  const { map, mon: M } = cfg,
    st = cfg.start || map.start || { x: map.w / 2, y: map.h - 60 };
  const units = team.map((c, i) => {
    ensureInv(c);
    const s = stats(c),
      b = raidBeh(c),
      bm = bondMul(c, team);
    return {
      c,
      name: c.name,
      beh: b,
      x: st.x + ((i % 6) - 2.5) * 26,
      y:
        st.y +
        Math.floor(i / 6) * 34 +
        (b === 'tank' ? -20 : b === 'healer' || b === 'ranged' ? 30 : 0),
      hp: Math.round(s.hp * bm),
      max: Math.round(s.hp * bm),
      sh: 0,
      mp: RAID.mana[b],
      mmax: RAID.mana[b],
      atk: s.atk * bm,
      def: s.def,
      spd: RAID.speed[b] * ((c.recoveringUntil || 0) > worldNow() ? 0.92 : 1) * (1 + runeFx(c).spd),
      rune: runeFx(c),
      cd: rand(),
      scd: 2 + rand() * 2,
      sup: 3 + rand() * 3,
      tag: '',
      dead: false,
      hitT: 0,
      face: -Math.PI / 2,
      rw: rangedOf(c),
      retreat: false,
      hcd: {},
      bagCd: 0,
      manual: false, // true: does nothing by themselves but attack (see also castsAlone(), js/raidcasts.js)
      order: null, // the player's move / hold / attack order
    };
  });
  const gobs = [];
  map.camps.forEach(k => (k.n = fewer(k.n)));
  map.camps.forEach(k => {
    const sizes = packSizes(k),
      spots = packSpots(map, k, Math.max(1, sizes.length)),
      packOf = sizes.flatMap((n, i) => Array(n).fill(i)),
      seat = sizes.flatMap(n => [...Array(n).keys()]);
    for (let j = 0; j < k.n; j++) {
      const boss = k.boss && j === 0,
        // Packs of random size spread over the camp's room (packSizes, packSpots).
        m = j - (k.boss ? 1 : 0),
        pk = boss ? -1 : packOf[m] % spots.length,
        P = boss ? { x: k.x, y: k.y } : spots[pk],
        a = rand() * Math.PI * 2,
        // The first of a pack stands on its spot, the rest in a loose ring around it.
        r = boss || !seat[m] ? 0 : 14 + 7 * Math.sqrt(seat[m]) + rand() * 6,
        { x: hx, y: hy } = seatAt(map, P, a, r),
        // Each monster is one kind from its family's roster (js/monsters.js), with its own
        // health, attack, armor, speed, attack rate and reach.
        kk = boss ? famOf(M.name).boss : rollKind(famOf(M.name)),
        K = kindOf({ k: kk });
      gobs.push({
        k: kk,
        x: hx,
        y: hy,
        hx,
        hy,
        pack: pk,
        wing: (gobs.length % 3) - 1,
        captain: gobs.length % 9 === 0,
        agi: agiOf(kk, M.name),
        hp: M.hp * (boss ? cfg.boss.hp : 1) * (K.hp || 1),
        max: M.hp * (boss ? cfg.boss.hp : 1) * (K.hp || 1),
        atk: M.atk * (boss ? cfg.boss.atk : 1) * (K.atk || 1),
        def: Math.round(M.def * (K.def || 1)),
        spd: M.spd * (boss ? 0.8 : 0.9 + rand() * 0.2) * (K.spd || 1),
        mcd: M.cd * (K.cd || 1),
        rng: K.rng || 0,
        camp: k.i,
        spawnAt: k.at || 0,
        boss,
        aggro: false,
        tgt: null,
        taunt: 0,
        threat: new Map(),
        cd: rand(),
        dead: false,
        hitT: 0,
        slow: 0,
        wob: rand() * 6,
      });
    }
  });
  R = {
    mode: cfg.mode,
    plan: cfg.mode === 'defense' ? null : partyPlan(S),
    info: null,
    LS: cfg.L,
    bn: cfg.bn,
    mon: M.name,
    mcd: M.cd,
    map,
    units,
    gobs,
    fx: [],
    txt: [],
    t: 0,
    speed: R0speed(),
    rally: 0,
    buff: {},
    debuff: {},
    laid: [], // banners and snares on the ground (js/supportskills.js)
    used: {},
    sel: null,
    saves: [],
    over: false,
    endT: 0,
    msg: '',
    msgT: 0,
    cam: { x: cfg.mist ? st.x : map.w / 2, y: map.h - 200 },
    last: 0,
    hudT: 0,
    killed: 0,
    clones: [],
  };
  if (cfg.mist) {
    prepareMist(R, cfg.mist);
    startContract(S, R, cfg.job.kind, cfg.job.region);
  }
  delveInit();
  if (cfg.mist) {
    R.speed = 1;
    R.mist.auto = false;
    byItself(R, true);
    tripStart(R);
    // (What to do there is only told in the field, not on the trip's page.)
    const ice = R.mist.region === 'frost';
    note(
      R,
      t(ice ? 'raid.mist.arriveFrost' : 'raid.mist.arriveWoods'),
      t(ice ? 'trip.cameFrost' : 'trip.cameWoods'),
    );
    R.msgT = 6;
  }
  emit('raid:open');
  if (cfg.mist) save();
}
// Puts a battle already under way on screen: the trip into the Mist (tripLook in js/trip.js).
/** @param {any} r */
export function showBattle(r) {
  R = r;
  RUN.busy = true;
  emit('raid:open');
}
// Battles start at the speed the player last picked.
export function R0speed() {
  return [1, 2, 4].includes(SET.bspeed) ? SET.bspeed : 1;
}

// ---------- dungeon break: defend the town ----------
// The field between the broken dungeon portal (top) and the town wall (bottom). Invaders come
// out of the portal in waves (each wave is a "camp") and march on the gate.
function defenseMap(count) {
  const rnd2 = raidRng(4242),
    W = 900,
    H = 1500,
    portal = { x: W / 2, y: 170 },
    gate = { x: W / 2, y: H - 250 },
    camps = [];
  const n = Math.max(1, Math.ceil(count / BREAK.wave));
  let left = count;
  for (let i = 0; i < n; i++) {
    const k = Math.round(left / (n - i));
    left -= k;
    camps.push({
      name: t('raid.wave', { n: i + 1 }),
      x: portal.x + (rnd2() - 0.5) * 120,
      y: portal.y + 40,
      n: k,
      i,
      at: i * BREAK.waveGap,
      freed: false,
      cheer: 0,
    });
  }
  const houses = [],
    patches = [],
    rubble = [];
  for (let i = 0; i < 9; i++)
    houses.push({
      x: 70 + i * 95 + (rnd2() - 0.5) * 20,
      y: H - 150 + (i % 2) * 70 + (rnd2() - 0.5) * 20,
      w: 60 + rnd2() * 20,
      h: 46 + rnd2() * 14,
      c: rnd2(),
    });
  for (let i = 0; i < 70; i++)
    patches.push({ x: rnd2() * W, y: rnd2() * H, r: 30 + rnd2() * 70, d: rnd2() });
  for (let i = 0; i < 40; i++)
    rubble.push({ x: rnd2() * W, y: 300 + rnd2() * (H - 650), s: 3 + rnd2() * 6 });
  const road = [
    { x: W / 2, y: H + 40 },
    gate,
    { x: W / 2 - 70, y: H * 0.55 },
    { x: W / 2 + 50, y: H * 0.3 },
    portal,
  ];
  return {
    w: W,
    h: H,
    theme: 'defense',
    camps,
    road,
    portal,
    gate,
    hold: { x: W / 2, y: gate.y - 170 },
    town: houses,
    houses: [],
    fires: [],
    rubble,
    patches,
    pillars: [],
  };
}
// How many of a camp's or a wave's n monsters come: fewer for the smaller party (RAID.share).
const fewer = (/** @type {number} */ n) => Math.max(1, Math.round(n * RAID.share));
// Starts the fight against a dungeon break. The battle opens paused, with a briefing.
export function startDefense() {
  if (RUN.busy || R || !S.breakQ || S.breakQ <= 0) return;
  const L = S.unlocked || 1,
    M = mon(L),
    T = famOf(M.name),
    map = defenseMap(Math.max(1, Math.ceil(M.count * BREAK.share))),
    team = defenders();
  if (!team.length) {
    // Nobody home: every invader gets through, as many as defenders would have met.
    const n = map.camps.reduce((all, k) => all + fewer(k.n), 0);
    S.breakQ--;
    delete S.brokeIn;
    S.report = t('raid.unguarded', { n, mon: M.name.toLowerCase(), dmg: breakDamage(1) });
    save();
    emit('redraw');
    return;
  }
  startBattle({
    mode: 'defense',
    L,
    map,
    team,
    start: map.hold,
    mon: {
      name: M.name,
      hp: (M.hp / (M.bn ? 1.7 : 1)) * DUNGEON.monHp * T.hp,
      atk: (M.atk / (M.bn ? 1.45 : 1)) * DUNGEON.monAtk * T.atk,
      def: Math.round(1.5 * Math.pow(1.1, L - 1) * DUNGEON.monDef),
      spd: T.spd,
      cd: T.cd,
    },
    boss: { hp: 1, atk: 1 },
  });
  // Guards fight harder than the other defenders.
  R.units.forEach(u => {
    const g = S.def && S.def.guards.find(x => x.n === u.name);
    if (!g) return;
    const m = 1 + gBonus(u.c, g);
    u.max = u.hp = Math.round(u.max * m);
    u.atk *= m;
    u.guard = 1;
  });
  // Guards keep their post, for this is their work; a cook's or worker's waits for them.
  leaveJobs(team.filter(c => !isGuard(c.name)).map(c => c.name));
  // Whoever broke in before the game was closed is in: they are not fought again.
  const inside = R.gobs.slice(0, S.brokeIn || 0);
  inside.forEach(g => (g.dead = g.breach = true));
  R.map.camps.forEach(k => (k.freed = !R.gobs.some(g => !g.dead && g.camp === k.i)));
  R.breached = inside.length;
  R.speed = 0;
  if (inside.length === R.gobs.length) return raidFinish(true); // (nobody left to stop)
  R.brief = t('raid.brief', { n: R.gobs.length - inside.length, mon: M.name.toLowerCase() });
  emit('raid:hud', true);
}
// Opens the next waiting break battle, if any (called when nothing else is going on).
export function maybeDefend() {
  if ((S.breakQ ?? 0) > 0 && !RUN.busy && !R && S.started) startDefense();
}
// A monster that reached the gate. It is written down at once (S.brokeIn), so that closing the game
// does not put it back outside; what they do to the town follows when the battle ends.
export function raidBreach(g) {
  g.dead = true;
  g.breach = true;
  R.breached++;
  if (!R.over) {
    S.brokeIn = R.breached;
    save();
  }
  if (!R.gobs.some(o => !o.dead && o.camp === g.camp)) R.map.camps[g.camp].freed = true;
  R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.6 });
  raidToast(t(R.breached > 1 ? 'raid.breachedMany' : 'raid.breachedOne', { n: R.breached }));
}
function defenseFinish(retreat) {
  R.gobs.forEach(g => !g.dead && raidBreach(g));
  const N = R.gobs.length,
    B = R.breached,
    dmg = breakDamage(B / N);
  // Champions who fall defending the town are gone, but their gear is safe at home.
  const dead = bury(
    R.units.filter(u => u.dead).map(u => u.c),
    fellHow(R),
  );
  dead.forEach(gearHome);
  const grief = dead.flatMap(c => griefFor(c.name, 1));
  // Guards who held their post gain courage.
  R.units.forEach(u => {
    if (!u.dead && isGuard(u.name)) u.c.rs = Math.min(100, (u.c.rs ?? 50) + 5);
  });
  lodgeFix();
  defFix();
  S.breakQ = Math.max(0, (S.breakQ || 0) - 1);
  delete S.brokeIn;
  const head = !B
    ? t('raid.held', { n: N, mon: R.mon.toLowerCase() })
    : t(retreat ? 'raid.brokeInBack' : 'raid.brokeIn', {
        b: B,
        n: N,
        mon: R.mon.toLowerCase(),
        dmg,
      });
  R.result = [
    head,
    raidUsedLine(),
    dead.length ? t('raid.fallenDefending', { names: dead.map(c => c.name).join(', ') }) : '',
    grief.slice(0, 3).join(' '),
    S.breakQ ? t('raid.anotherWave') : '',
  ]
    .filter(Boolean)
    .join(' ');
  S.report = t('raid.brokeOpen', { head });
  RUN.busy = false;
  backToWork();
  save();
  emit('sound', B ? 'lose' : 'win');
  emit('raid:hud', true);
}

// ---------- results ----------
export function raidFinish(win, retreat) {
  if (!R || R.over) return;
  if (R.mist) return tripFinish(!!win);
  if (R.mode === 'street') return streetFinish(!!win);
  R.over = true;
  R.retreated = !!retreat;
  if (R.mode === 'defense') return defenseFinish(retreat);
  return dungeonFinish(win, retreat);
}
function raidUsedLine() {
  const k = Object.keys(R.used);
  return k.length
    ? t('raid.used', {
        items: k.map(i => `${CONSUMABLE[i].e} ${CONSUMABLE[i].n} ×${R.used[i]}`).join(', '),
      })
    : '';
}
// Consumables found on the way, into the stash (potions: the town's store).
function raidLoot(n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    const it = newConsumable();
    stashAdd(it);
    got.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
  }
  return t('raid.found', { items: got.join(', ') });
}
// How many battles below the town were won today.
const winsToday = () => (S.dayWins?.day === dayId() ? S.dayWins.n : 0);
/**
 * What winning dungeon level L pays now: half as much with each win of the day, so that winning
 * the same easy level again and again does not pay. (DUNGEON.crystals in js/dungeons.js.)
 * @param {number} L
 */
export const winPays = L => {
  const C = DUNGEON.crystals;
  return Math.floor((C.first + C.deeper * (L - 1)) * C.again ** winsToday());
};
// The same rewards and consequences as the old turn-based dungeon fight.
function dungeonFinish(win, retreat) {
  const L = R.LS,
    town = R.mode === 'raid',
    f = (win ? 1 : 0.25) * (L % 5 === 0 ? 1.5 : 1) * (town ? RAID.lootWin : 1),
    w = 1 + WORKS.workshop * S.b.workshop;
  const g = {
    wood: Math.round((10 + 3 * L) * f * w),
    stone: Math.round((4 + 2 * L) * f * w),
  };
  for (const r in g) S.res[r] += g[r];
  // Crystals are for a win only, those from chests too: a party that turns back must not be paid.
  const crystals = win ? winPays(L) : 0;
  townGain(crystals + (win ? R.haul || 0 : 0));
  if (win) S.dayWins = { day: dayId(), n: winsToday() + 1 };
  S.seen = S.seen || {};
  S.seen[L] = 1;
  const team = R.units.map(u => ({ ...u.c, hp: u.dead ? 0 : u.hp }));
  let fc = '',
    up = '';
  let loot = [];
  if (win) {
    S.gear++;
    S.pop += 2;
    for (let i = 0; i < (town ? RAID.drops : 1); i++) loot = loot.concat(drop(L));
    if (town) S.liberated = (S.liberated || 0) + 1;
    fc = claimRelic(L);
    up = climbFloor(team, L);
    if (L === S.unlocked) {
      S.clearedAt = worldNow();
      if (L < 100) S.unlocked++;
    }
  }
  const hurt = R.units.filter(u => !u.dead && u.hp > 0 && u.hp / u.max < 0.2);
  for (const u of hurt) u.c.recoveringUntil = worldNow() + playMs(10 * 60000);
  const rm =
    runResult(win, team, L) +
    (hurt.length ? ' ' + t('raid.recovering', { names: hurt.map(u => u.name).join(', ') }) : '');
  RUN.busy = false;
  // Back at work before the town lives the hours of the battle, so no pay is missed.
  backToWork();
  S.last = win ? 'win' : 'loss';
  openingHome(win && town);
  save();
  emit('sound', win ? 'win' : 'lose');
  R.result = [
    t(
      win && town
        ? 'raid.freed'
        : win
          ? 'raid.cleared'
          : retreat
            ? 'raid.retreated'
            : 'raid.beaten',
      {
        level: L,
        n: R.gobs.length,
        killed: R.killed,
        mon: R.mon.toLowerCase(),
        drops: RAID.drops,
        loot: `🪵${g.wood} 🪨${g.stone}${crystals ? ' ◆' + crystals : ''}`,
      },
    ),
    loot.length
      ? t('raid.gear', { items: loot.map(it => itemIcon(it) + ' ' + gradeName(it)).join(', ') })
      : '',
    up,
    fc,
    raidUsedLine(),
    delveLootLine(win),
    win ? t(winPays(L) ? 'raid.next' : 'raid.nextNone', { n: winPays(L) }) : '',
    win && rand() < BAG.drop ? raidLoot(1) : '',
    R.saves.length ? t('raid.heroic', { moments: R.saves.slice(0, 3).join(' ') }) : '',
    rm,
  ]
    .filter(Boolean)
    .join(' ');
  emit('raid:hud', true);
}
// No battle in progress any more.
export function raidForget() {
  R = null;
}
export function raidClose() {
  emit('raid:close'); // the screen and its 3D view come down
  raidForget();
  emit('redraw');
  maybeDefend();
}
