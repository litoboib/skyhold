// Real-time, top-down battles: every dungeon level (level 1 is the goblin-held town) and town defense.
// The party fights its way from the entrance to the far end, one group of monsters at a time.
// This file starts battles (maps, the party, the monsters), finishes them (results, loot) and runs
// the battle screen and HUD. The fight itself is in js/raidfight.js, the player's controls in
// js/raidcontrol.js and the drawing in js/raiddraw.js. Tuning lives in RAID, DUNGEON (js/dungeons.js),
// FAMILY and MONSTER (js/monsters.js) and SUPPORT (js/skills.js). The fallen never return, and
// survivors gain resolve, happiness and bonds through runResult() (combat.js).
import { t } from './text.js';
import { PARTY_MAX, ROLE } from './champions.js';
import { BAG, CONSUMABLE } from './gear.js';
import { AILMENTS, MONSTER } from './monsters.js';
import { BREAK, DUNGEON, RAID } from './dungeons.js';
import { S, UI, byId, qs, rand, save } from './core.js';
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
import { raidStep, raidToast } from './raidfight.js';
import {
  raidAbilities,
  raidCast,
  raidItemRing,
  raidSelHud,
  raidSelect,
  raidTap,
  raidUseItem,
} from './raidcontrol.js';
import { raidDraw } from './raiddraw.js';
import { delveInit, delveLootLine, delveMap } from './delve.js';
import { T3, gfxSkip, t3Ensure, t3Safe } from './town3d.js';
import { D3, d3Dispose, d3Want } from './delve3d.js';
import { d3Draw, d3Ground, d3Pick } from './delve3dframe.js';
import { portrait } from './hero.js';
import { HEAL_SKILLS } from './skills.js';
import { ICONS } from './icons.js';
import { miniBind, miniDraw, miniHtml, miniToggle } from './minimap.js';
import { infoAt, infoBind, infoDraw, infoHtml, infoShow } from './moninfo.js';
import { draw } from './ui.js';
import { SET, saveSet, sfx } from './audio.js';

// The battle in progress, or null. (Its many fields are not typed yet: any, as before.)
/** @type {any} */
export let R = null;

// Small seeded random generator so the town layout is the same every visit.
export function raidRng(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rdist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rclamp = (v, a, b) => Math.max(a, Math.min(b, v));

// How each champion behaves in the raid.
/** @param {Champion} c */
function raidBeh(c) {
  if (c.role === 'tank') return 'tank';
  if (c.role === 'healer') return 'healer';
  if (c.role === 'damage' && (c.cls === 'Brawler' || c.cls === 'Assassin')) return 'melee';
  return 'ranged';
}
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

// Dungeon layout: rooms, corridors, doors and side rooms (delveMap in js/delve.js).
function dungeonMap(L, count) {
  return delveMap(L, count);
}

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
    open = (x, y) => {
      if (!map.grid) return true;
      const c = Math.floor(x / 30),
        r = Math.floor(y / 30);
      return !!map.grid[r * map.cols + c];
    },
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
function startTown(L) {
  const M = mon(L),
    map = raidMap();
  map.w = RAID.w;
  map.h = RAID.h;
  map.theme = 'town';
  startBattle({
    mode: 'raid',
    L,
    map,
    mon: {
      name: 'Goblins',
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
export function startDungeon(L) {
  if (L === RAID.level) return startTown(L);
  const M = mon(L),
    T = famOf(M.name),
    map = dungeonMap(L, M.count);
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
function startBattle(cfg) {
  const team = cfg.team || S.champs;
  if (UI.busy || (!cfg.team && S.champs.length > PARTY_MAX) || !team.length) return;
  UI.busy = true;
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
      spd: RAID.speed[b] * (1 + runeFx(c).spd),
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
      manual: false, // true: the player casts this champion's abilities and items
      order: null, // the player's move / hold / attack order
    };
  });
  const gobs = [];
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
        hx = P.x + Math.cos(a) * r,
        hy = P.y + Math.sin(a) * r,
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
        weak: 0,
        wob: rand() * 6,
      });
    }
  });
  R = {
    mode: cfg.mode,
    look: { x: 0, y: 0 },
    lookDrag: false,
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
    used: {},
    sel: null,
    saves: [],
    over: false,
    endT: 0,
    msg: '',
    msgT: 0,
    cam: { x: map.w / 2, y: map.h - 200 },
    last: 0,
    hudT: 0,
    killed: 0,
    clones: [],
  };
  delveInit();
  raidOpen();
}
// Battles start at the speed the player last picked.
function R0speed() {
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
      name: `Wave ${i + 1}`,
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
// Starts the fight against a dungeon break. The battle opens paused, with a briefing.
export function startDefense() {
  if (UI.busy || R || !S.breakQ || S.breakQ <= 0) return;
  const L = S.unlocked || 1,
    M = mon(L),
    T = famOf(M.name),
    n = Math.max(1, Math.ceil(M.count * BREAK.share)),
    team = defenders();
  if (!team.length) {
    // Nobody home: every invader gets through.
    S.breakQ--;
    S.report = t('raid.unguarded', { n, mon: M.name.toLowerCase(), dmg: breakDamage(1) });
    save();
    draw();
    return;
  }
  const map = defenseMap(n);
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
  R.breached = 0;
  R.speed = 0;
  R.brief = `The dungeon has broken open! ${n} ${M.name.toLowerCase()} are climbing out and marching on the town in ${map.camps.length} wave${map.camps.length > 1 ? 's' : ''}. ${team.length} champion${team.length > 1 ? 's' : ''} in town will defend it. Every monster that reaches the gate kills residents and damages buildings. These monsters give no levels, loot or drops.`;
  raidHud(true);
}
// Opens the next waiting break battle, if any (called when nothing else is going on).
export function maybeDefend() {
  if ((S.breakQ ?? 0) > 0 && !UI.busy && !R && S.started) startDefense();
}
// A monster that reached the gate.
export function raidBreach(g) {
  g.dead = true;
  g.breach = true;
  R.breached++;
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
  const dead = R.units.filter(u => u.dead).map(u => u.c),
    dn = new Set(dead.map(c => c.name));
  if (dead.length) {
    S.fallen = (S.fallen || []).concat(
      dead.map(c => ({ n: c.name, r: c.cls || ROLE[c.role], L: R.LS, town: 1 })),
    );
    S.champs = S.champs.filter(c => !dn.has(c.name));
    S.bench = (S.bench || []).filter(c => !dn.has(c.name));
    dead.forEach(c =>
      Object.values(c.eq || {})
        .concat(c.inv || [])
        .filter(Boolean)
        .forEach(stashAdd),
    );
  }
  const grief = [].concat(...dead.map(c => griefFor(c.name, 1)));
  // Guards who held their post gain courage.
  R.units.forEach(u => {
    if (!u.dead && isGuard(u.name)) u.c.rs = Math.min(100, (u.c.rs ?? 50) + 5);
  });
  lodgeFix();
  defFix();
  S.breakQ = Math.max(0, (S.breakQ || 0) - 1);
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
  UI.busy = false;
  save();
  sfx(B ? 'lose' : 'win');
  raidHud(true);
}

// ---------- results ----------
export function raidFinish(win, retreat) {
  if (!R || R.over) return;
  R.over = true;
  R.retreated = !!retreat;
  if (R.mode === 'defense') return defenseFinish(retreat);
  return dungeonFinish(win, retreat);
}
function raidUsedLine() {
  const k = Object.keys(R.used);
  return k.length
    ? t('raid.used', { items: k.map(i => CONSUMABLE[i].e + '×' + R.used[i]).join(' ') })
    : '';
}
// Consumables found on the way, into the stash.
function raidLoot(n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    const it = newConsumable();
    stashAdd(it);
    got.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
  }
  return t('raid.found', { items: got.join(', ') });
}
// The same rewards and consequences as the old turn-based dungeon fight.
function dungeonFinish(win, retreat) {
  const L = R.LS,
    town = R.mode === 'raid',
    f = (win ? 1 : 0.25) * (L % 5 === 0 ? 1.5 : 1) * (town ? RAID.lootWin : 1),
    w = 1 + 0.1 * S.b.workshop;
  const g = {
    wood: Math.round((10 + 3 * L) * f * w),
    stone: Math.round((4 + 2 * L) * f * w),
    gold: Math.round((10 + 4 * L) * f * w),
  };
  for (const r in g) S.res[r] += g[r];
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
      S.clearedAt = Date.now();
      if (L < 100) S.unlocked++;
    }
  }
  const rm = runResult(win, team, L);
  UI.busy = false;
  S.last = win ? 'win' : 'loss';
  save();
  sfx(win ? 'win' : 'lose');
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
        loot: `🪵${g.wood} 🪨${g.stone} 🪙${g.gold}`,
      },
    ),
    loot.length
      ? t('raid.gear', { items: loot.map(it => itemIcon(it) + ' ' + gradeName(it)).join(', ') })
      : '',
    up,
    fc,
    raidUsedLine(),
    delveLootLine(),
    win && rand() < BAG.drop ? raidLoot(1) : '',
    R.saves.length ? t('raid.heroic', { moments: R.saves.slice(0, 3).join(' ') }) : '',
    rm,
  ]
    .filter(Boolean)
    .join(' ');
  raidHud(true);
}
// No battle in progress any more.
export function raidForget() {
  R = null;
}
function raidClose() {
  const o = document.getElementById('raid');
  if (o) o.hidden = true;
  if (R && R.raf) cancelAnimationFrame(R.raf);
  raidForget();
  d3Dispose();
  draw();
  maybeDefend();
}

// ---------- screen ----------
function raidOpen() {
  let o = document.getElementById('raid');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raid';
    o.innerHTML = `<div class="rwrap"><canvas id="rcv" aria-label="${t('raid.map')}"></canvas><div class="rtop" id="rtop"></div>${miniHtml()}${infoHtml()}<button class="rlookb" id="rlookb" hidden aria-label="${t('raid.lookBack')}" title="${t('raid.lookBack')}">🎯</button><div class="rparty" id="rparty"></div><div class="rmsg" id="rmsg" aria-live="polite"></div><div class="rsel" id="rsel" hidden></div><div class="rbar"><div class="rspd" role="group" aria-label="${t('raid.speed')}">${[
      0, 1, 2, 4,
    ]
      .map(
        s =>
          `<button data-rs="${s}" ${s ? '' : `aria-label="${t('raid.pause')}"`}>${s ? s + '×' : '❚❚'}</button>`,
      )
      .join(
        '',
      )}</div><button id="rret">${t('raid.retreat')}</button></div><div class="rres" id="rres" hidden></div></div>`;
    document.body.appendChild(o);
    miniBind(o);
    infoBind(o);
    o.querySelectorAll('[data-rs]').forEach(
      b =>
        (b.onclick = () => {
          if (!R) return;
          R.speed = Number(b.dataset.rs);
          if (R.speed) {
            SET.bspeed = R.speed;
            saveSet();
          }
          raidHud();
        }),
    );
    qs(o, '#rret').onclick = () =>
      R && !R.over && (R.won ? raidFinish(true) : raidFinish(false, true));
    const cv = qs(o, '#rcv'),
      in3d = () => !!(D3 && D3.R === R && d3Want()),
      /** The map point under a screen point (pick: a figure there counts too). @param {MouseEvent} e */
      mapAt = (e, pick = false) => {
        const r = cv.getBoundingClientRect(),
          px = e.clientX - r.left,
          py = e.clientY - r.top;
        if (in3d()) return pick ? d3Pick(px, py) : d3Ground(px, py);
        const v = R.vp;
        return v ? { x: v.ox + (px * v.dpr) / v.sc, y: v.oy + (py * v.dpr) / v.sc } : null;
      };
    // Dragging a finger over the map looks around without moving anyone; a short tap still
    // selects champions and gives orders.
    /** @type {{ id: number, x: number, y: number, last: PointerEvent, moved: boolean, t: number } | null} */
    let drag = null,
      dragged = false,
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      hold;
    // A hold is never a tap, even when no monster is under the finger. The figure under it may
    // be a champion in front of the monster, so the floor point is tried too.
    const held = () => {
      if (!R || !drag || drag.moved) return;
      drag.moved = true;
      const g = infoAt(mapAt(drag.last, true)) || infoAt(mapAt(drag.last));
      if (g) infoShow(g);
    };
    cv.addEventListener('pointerdown', e => {
      if (!R || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e, moved: false, t: e.timeStamp };
      dragged = false;
      if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId);
      // Holding a finger still on a monster shows its card without giving an order.
      clearTimeout(hold);
      hold = setTimeout(held, RAID.holdMs);
    });
    cv.addEventListener('pointermove', e => {
      if (!R || !drag || drag.id !== e.pointerId) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < RAID.dragMin) return;
      const a = mapAt(drag.last),
        b = mapAt(e);
      drag.moved = true;
      clearTimeout(hold);
      R.lookDrag = true;
      drag.last = e;
      if (a && b) raidLook(R.look.x + a.x - b.x, R.look.y + a.y - b.y);
    });
    const endDrag = (/** @type {PointerEvent} */ e) => {
      if (!drag || drag.id !== e.pointerId) return;
      // On a busy phone the finger's release can come before the timer: go by the time held.
      if (e.timeStamp - drag.t >= RAID.holdMs) held();
      dragged = drag.moved;
      drag = null;
      clearTimeout(hold);
      if (R) R.lookDrag = false;
    };
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, endDrag));
    cv.addEventListener('click', e => {
      if (!R || dragged) return void (dragged = false);
      const p = mapAt(e, true),
        sel = R.sel;
      if (!p) return;
      raidTap(p.x, p.y);
      // An order (not picking a champion) brings the camera back to the party; a monster
      // tapped shows its card.
      if (R && R.sel === sel) {
        raidLook(0, 0);
        const g = infoAt(p) || infoAt(mapAt(e));
        if (g) infoShow(g);
      }
    });
    qs(o, '#rlookb').onclick = () => raidLook(0, 0);
    qs(o, '#rparty').addEventListener('click', e => {
      const p = /** @type {HTMLElement | null} */ (
          /** @type {Element} */ (e.target).closest('[data-ru]')
        ),
        u = p && R && R.units[Number(p.dataset.ru)];
      if (u && !u.dead && !R.over) raidSelect(R.sel === u ? null : u);
    });
    const rsel = qs(o, '#rsel'),
      ringFor = b => {
        const u = R && R.sel;
        if (!u || !b) return null;
        if (b.dataset.ra) {
          const a = raidAbilities(u).find(x => x.id === b.dataset.ra);
          return a && a.ring;
        }
        return b.dataset.rb ? raidItemRing(u, +b.dataset.rb) : null;
      },
      preview = b => {
        if (!R) return;
        const ring = ringFor(b);
        R.pv = ring ? { u: R.sel, ring } : null;
      };
    // Press and hold (or hover with a mouse) an ability to see its range on the ground.
    rsel.addEventListener('pointerdown', e => {
      const b = /** @type {Element} */ (e.target).closest('[data-ra],[data-rb]');
      if (!R || !b) return;
      R.press = { t: performance.now(), mouse: e.pointerType === 'mouse' };
      preview(b);
    });
    rsel.addEventListener('pointerover', e => {
      if (e.pointerType === 'mouse')
        preview(/** @type {Element} */ (e.target).closest('[data-ra],[data-rb]'));
    });
    const endPress = e => {
      if (R && (e.pointerType !== 'mouse' || e.type === 'pointerout')) R.pv = null;
    };
    ['pointerup', 'pointercancel', 'pointerout'].forEach(t => rsel.addEventListener(t, endPress));
    rsel.addEventListener('contextmenu', e => e.preventDefault());
    rsel.addEventListener('click', e => {
      const b = /** @type {Element} */ (e.target).closest('button'),
        u = R && R.sel;
      if (!b || !u) return;
      const d = b.dataset;
      // A long press on a touch screen only shows the range; a quick tap casts.
      const peek = R.press && !R.press.mouse && performance.now() - R.press.t > 400;
      R.press = null;
      if (peek && (d.ra || d.rb)) return;
      let m = '';
      if (d.rx === 'close') R.sel = null;
      else if (d.rx === 'auto') u.manual = !u.manual;
      else if (d.rx === 'free') u.order = null;
      else if (d.rx === 'stance') u.stance = u.stance === 'engage' ? 'hold' : 'engage';
      else if (d.rx === 'lead') {
        R.lead = u;
        u.home = null;
        R.sel = null;
        raidToast(t('raid.leads', { name: u.name }));
      } else if (d.ra) m = raidCast(u, d.ra);
      else if (d.rb) m = raidUseItem(u, +d.rb);
      if (m) raidToast(m);
      raidHud();
    });
  }
  o.hidden = false;
  byId('rres').hidden = true;
  if ((R.ex || R.mode === 'defense') && !R.auto) t3Ensure();
  // Each battle starts with the mini-map closed.
  miniToggle(false);
  infoShow(null);
  raidHud(true);
  R.last = performance.now();
  const loop = now => {
    if (!R) return;
    // Asked for first, so one bad frame cannot freeze the battle (closing it cancels this).
    R.raf = requestAnimationFrame(loop);
    if (gfxSkip(now, R.last, true)) return;
    const dt = Math.min(0.05, (now - R.last) / 1000);
    R.last = now;
    for (let i = 0; i < R.speed; i++) raidStep(dt);
    // In 3D when it can be (js/delve3d.js), else the flat map.
    if (!(d3Want() && t3Safe(d3Draw))) {
      if (D3 && T3 && T3.ren.domElement.parentNode === o.querySelector('.rwrap'))
        T3.ren.domElement.remove();
      raidDraw();
    }
    R.hudT -= dt;
    if (R.hudT <= 0) {
      raidHud();
      R.hudT = 0.1;
    }
  };
  R.raf = requestAnimationFrame(loop);
}
// Battle states shown under a champion's name (others show nothing).
const STATES = [
  'hold',
  'peel',
  'fight',
  'retreat',
  'kite',
  'back',
  'cast',
  'move',
  'holdpos',
  'attack',
  'lead',
  'shoot',
];
// The party along the bottom: each champion's round portrait with their stars underneath, then
// health and mana bars. Built once per battle and then only updated, so a tap is never lost to
// a redraw halfway through it.
function partyHud() {
  if (!R) return;
  const box = byId('rparty'),
    sig = R.units.map(u => u.name).join('|');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.innerHTML = R.units
      .map(
        (u, i) =>
          `<div class="rpm" data-ru="${i}" role="button">${portrait(u.c).replace('<i class="pob"', '<i class="phot" hidden><img alt=""><b></b></i><i class="pail" hidden><img alt=""><b></b></i><i class="pob"')}<i class="rhp"><i></i></i><i class="rmp"><i></i></i><i class="rcast"><i></i></i></div>`,
      )
      .join('');
    // The skills panel opens just above the row, however many rows it takes.
    qs(byId('raid'), '.rwrap').style.setProperty('--rpartyh', box.offsetHeight + 'px');
  }
  R.units.forEach((u, i) => {
    const el = /** @type {HTMLElement} */ (box.children[i]),
      state = u.dead
        ? t('raid.state.fallen')
        : u.tag
          ? u.tag
          : !STATES.includes(u.state)
            ? ''
            : t(
                'raid.state.' +
                  ((u.state === 'back' || u.state === 'shoot') && u.beh === 'healer'
                    ? 'heal'
                    : u.state),
              ),
      title = state ? t('raid.unit', { name: u.name, state }) : u.name,
      cast = qs(el, '.rcast');
    el.classList.toggle('dead', !!u.dead);
    el.classList.toggle('sel', R.sel === u);
    // The one leading the party shows footprints on their portrait.
    el.classList.toggle('lead', R.lead === u && R.ex && !R.auto && !u.dead);
    if (el.title !== title) {
      el.title = title;
      el.setAttribute('aria-label', title);
    }
    qs(el, '.rhp > i').style.width = (100 * u.hp) / u.max + '%';
    qs(el, '.rmp > i').style.width = (100 * u.mp) / u.mmax + '%';
    // Badges on the portrait: on the right, heal-over-time spells working on them (green); on
    // the left, ailments hurting them (red), each with a count when there are several.
    const hots = u.dead ? [] : u.hots || [],
      ails = u.dead ? [] : u.ails || [];
    raidBadge(
      qs(el, '.phot'),
      hots,
      h => t('raid.hot', { spell: HEAL_SKILLS[h.id].n, s: Math.ceil(h.left) }),
      h => ICONS.buffs[HEAL_SKILLS[h.id].buff || 'heal-over-time'],
    );
    raidBadge(
      qs(el, '.pail'),
      ails,
      a => t('raid.hot', { spell: AILMENTS[a.id].n, s: Math.ceil(a.left) }),
      a => {
        const A = AILMENTS[a.id];
        return (A.kind === 'curse' ? ICONS.curses : ICONS.debuffs)[A.icon];
      },
    );
    cast.hidden = !u.cast;
    if (u.cast) qs(cast, 'i').style.width = 100 * (1 - u.cast.left / u.cast.full) + '%';
  });
}
// One badge on a portrait: hidden with nothing in list; otherwise the icon of the one with the
// longest left to run, a count for more than one, and a flash once all have under 3 seconds left.
function raidBadge(b, list, title, icon) {
  b.hidden = !list.length;
  b.classList.toggle('ending', !!list.length && Math.max(...list.map(x => x.left)) < 3);
  const tl = list.map(title).join(', ');
  if (b.title === tl) return;
  b.title = tl;
  const last = list.reduce((a, x) => (a && a.left >= x.left ? a : x), null),
    img = /** @type {HTMLImageElement} */ (qs(b, 'img')),
    src = last ? icon(last) : '';
  if (src && img.getAttribute('src') !== src) img.src = src;
  qs(b, 'b').textContent = list.length > 1 ? String(list.length) : '';
}
// Looks (x, y) map units away from the party; (0, 0) follows the party again. The 🎯 button
// shows while the view is away from the party.
export function raidLook(x, y) {
  if (!R) return;
  R.look = { x, y };
  lookButton();
}
function lookButton() {
  const b = document.getElementById('rlookb');
  if (b) b.hidden = !R || R.over || Math.hypot(R.look.x, R.look.y) < RAID.lookShow;
}
export function raidHud(full) {
  if (!R) return;
  const g = byId;
  const left = R.gobs.length - R.killed,
    fr = R.map.camps.filter(k => k.freed).length;
  const fx = Object.keys(R.buff)
    .filter(k => R.buff[k] > 0)
    .concat(Object.keys(R.debuff).filter(k => R.debuff[k] > 0));
  const mi = famOf(R.mon).e;
  g('rtop').innerHTML =
    R.mode === 'defense'
      ? `<b>${t('raid.hud.break')}</b><span title="${t('raid.hud.coming', { mon: R.mon })}">${mi} ${R.gobs.filter(x => !x.dead).length}/${R.gobs.length}</span><span title="${t('raid.hud.broke')}">🏚️ ${R.breached}</span><span title="${t('raid.hud.waves')}">🌊 ${fr}/${R.map.camps.length}</span>${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`
      : R.mode === 'raid'
        ? `<b>${t('raid.hud.town', { level: R.LS })}</b><span>👺 ${left}/${R.gobs.length}</span><span title="${t('raid.hud.districts')}">🚩 ${fr}/${R.map.camps.length}</span>${R.map.chests && R.map.chests.length ? `<span title="${t('raid.hud.chests')}">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}`
        : `<b>${t('raid.hud.level', { level: R.LS })}${R.bn ? ' ⚠️' : ''}</b><span title="${t('raid.hud.left', { mon: R.mon })}">${mi} ${left}/${R.gobs.length}</span><span title="${t('raid.hud.rooms')}">🚪 ${R.map.camps.filter(k => k.freed && !k.side).length}/${R.map.camps.filter(k => !k.side).length}</span>${R.map.chests && R.map.chests.length ? `<span title="${t('raid.hud.chests')}">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`;
  partyHud();
  miniDraw();
  infoDraw();
  lookButton();
  g('rmsg').textContent = R.msgT > 0 ? R.msg : '';
  g('rmsg').classList.toggle('on', R.msgT > 0);
  document
    .querySelectorAll('[data-rs]')
    .forEach(b => b.classList.toggle('on', Number(b.dataset.rs) === R.speed));
  g('rret').disabled = R.over;
  g('rret').textContent = t(
    R.mode === 'defense' ? 'raid.fallBack' : R.won ? 'raid.leave' : 'raid.retreat',
  );
  g('rret').classList.toggle('on', !!R.won);
  raidSelHud();
  if (R.brief && full && !R.over) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${t('raid.broke')}</h2><p>${R.brief}</p><p class="syp">${t('raid.paused')}</p><button class="pb" id="rgo">${t('raid.defend')}</button>`;
    g('rgo').onclick = () => {
      R.brief = '';
      g('rres').hidden = true;
      R.speed = R0speed();
      raidHud();
    };
  }
  if (R.over && full) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${t(R.mode === 'defense' ? (R.breached ? 'raid.end.hit' : 'raid.end.defended') : R.won ? (R.mode === 'raid' ? 'raid.end.liberated' : 'raid.end.victory') : R.retreated ? 'raid.retreat' : 'raid.end.defeat')}</h2><p>${R.result}</p><button class="pb" id="rdone">${t('raid.end.return')}</button>`;
    g('rdone').onclick = raidClose;
  }
}
