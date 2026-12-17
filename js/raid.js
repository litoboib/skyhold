// Real-time, top-down battles: every dungeon level (level 1 is the goblin-held town) and town defense.
// The party fights its way from the entrance to the far end, one group of monsters at a time.
// This file starts battles (maps, the party, the monsters), finishes them (results, loot) and runs
// the battle screen and HUD. The fight itself is in js/raidfight.js, the player's controls in
// js/raidcontrol.js and the drawing in js/raiddraw.js. Tuning lives in RAID, DUNGEON (js/dungeons.js),
// FAMILY and MONSTER (js/monsters.js) and SUPPORT (js/skills.js). The fallen never return, and
// survivors gain resolve, happiness and bonds through runResult() (combat.js).
import { PARTY_MAX, RI, ROLE } from './champions.js';
import { BAG, CONSUMABLE } from './gear.js';
import { MONSTER } from './monsters.js';
import { BREAK, DUNGEON, RAID } from './dungeons.js';
import { S, UI, rand, save } from './core.js';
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
import { claimRelic, climbFloor, famOf, kindOf, mon, rollKind, runResult } from './combat.js';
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
import { d3Draw, d3Pick } from './delve3dframe.js';
import { heroTag } from './hero.js';
import { draw } from './ui.js';
import { SET, saveSet, sfx } from './audio.js';

export let R = null; // the battle in progress, or null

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
export function raidBeh(c) {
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
export function raidMap() {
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
export function dungeonMap(L, count) {
  return delveMap(L, count);
}

// ---------- start ----------
// Dungeon level 1 (RAID.level): the goblin-held town, liberated district by district. It counts
// as a dungeon level for climbing, unlocking and first-clear relics (dungeonFinish).
export function startTown(L) {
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
export function startBattle(cfg) {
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
    for (let j = 0; j < k.n; j++) {
      const boss = k.boss && j === 0,
        a = (j / k.n) * Math.PI * 2,
        r = boss ? 0 : 30 + (j % 3) * 22,
        // Each monster is one kind from its family's roster (js/monsters.js), with its own
        // health, attack, armor, speed, attack rate and reach.
        kk = boss ? famOf(M.name).boss : rollKind(famOf(M.name)),
        K = kindOf({ k: kk });
      gobs.push({
        k: kk,
        x: k.x + Math.cos(a) * r,
        y: k.y + Math.sin(a) * r,
        hx: k.x + Math.cos(a) * r,
        hy: k.y + Math.sin(a) * r,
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
    tab: 'skills',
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
export function R0speed() {
  return [1, 2, 4].includes(SET.bspeed) ? SET.bspeed : 1;
}

// ---------- dungeon break: defend the town ----------
// The field between the broken dungeon portal (top) and the town wall (bottom). Invaders come
// out of the portal in waves (each wave is a "camp") and march on the gate.
export function defenseMap(count) {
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
  if (UI.busy || R || !(S.breakQ > 0)) return;
  const L = S.unlocked || 1,
    M = mon(L),
    T = famOf(M.name),
    n = Math.max(1, Math.ceil(M.count * BREAK.share)),
    team = defenders();
  if (!team.length) {
    // Nobody home: every invader gets through.
    S.breakQ--;
    S.report = `The dungeon broke open and ${n} ${M.name.toLowerCase()} swarmed the island with no one to stop them. ${breakDamage(1)}`;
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
  if (S.breakQ > 0 && !UI.busy && !R && S.started) startDefense();
}
// A monster that reached the gate.
export function raidBreach(g) {
  g.dead = true;
  g.breach = true;
  R.breached++;
  if (!R.gobs.some(o => !o.dead && o.camp === g.camp)) R.map.camps[g.camp].freed = true;
  R.fx.push({ k: 'puff', x: g.x, y: g.y, t: 0.6 });
  raidToast(`${R.breached} ${R.breached > 1 ? 'have' : 'has'} broken into town!`);
}
export function defenseFinish(retreat) {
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
    ? `Your champions held the line: all ${N} ${R.mon.toLowerCase()} were stopped before the gate.`
    : `${retreat ? 'The defenders fell back and ' : ''}${B} of ${N} ${R.mon.toLowerCase()} broke into town. ${dmg}`;
  R.result = [
    head,
    raidUsedLine(),
    dead.length
      ? `Fallen defending the town: ${dead.map(c => c.name).join(', ')}. Their gear was saved to your stash.`
      : '',
    grief.slice(0, 3).join(' '),
    S.breakQ ? 'The dungeon is still breaking: another wave of invaders is coming.' : '',
  ]
    .filter(Boolean)
    .join(' ');
  S.report = 'The dungeon broke open. ' + head;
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
export function raidUsedLine() {
  const k = Object.keys(R.used);
  return k.length
    ? 'Items used: ' + k.map(i => CONSUMABLE[i].e + '×' + R.used[i]).join(' ') + '.'
    : '';
}
// Consumables found on the way, into the stash.
export function raidLoot(n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    const it = newConsumable();
    stashAdd(it);
    got.push(CONSUMABLE[it.k].e + ' ' + CONSUMABLE[it.k].n);
  }
  return `Found: ${got.join(', ')} (in your stash).`;
}
// The same rewards and consequences as the old turn-based dungeon fight.
export function dungeonFinish(win, retreat) {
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
    win && town
      ? `Level ${L} cleared: the town is free! All ${R.gobs.length} goblins were driven out. The champions return with 🪵${g.wood} 🪨${g.stone} 🪙${g.gold} and ${RAID.drops} pieces of gear.`
      : win
        ? `Level ${L} cleared! The champions return with 🪵${g.wood} 🪨${g.stone} 🪙${g.gold} and a new piece of gear.`
        : `${retreat ? 'The party retreated' : 'The party was beaten back'} after defeating ${R.killed} of ${R.gobs.length} ${R.mon.toLowerCase()}. They bring home a quarter of the loot: 🪵${g.wood} 🪨${g.stone} 🪙${g.gold}.`,
    loot.length
      ? 'Gear found: ' + loot.map(it => itemIcon(it) + ' ' + gradeName(it)).join(', ') + '.'
      : '',
    up,
    fc,
    raidUsedLine(),
    delveLootLine(),
    win && rand() < BAG.drop ? raidLoot(1) : '',
    R.saves.length ? 'Heroic moments: ' + R.saves.slice(0, 3).join(' ') : '',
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
export function raidClose() {
  const o = document.getElementById('raid');
  if (o) o.hidden = true;
  if (R && R.raf) cancelAnimationFrame(R.raf);
  raidForget();
  d3Dispose();
  draw();
  maybeDefend();
}

// ---------- screen ----------
export function raidOpen() {
  let o = document.getElementById('raid');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raid';
    o.innerHTML = `<div class="rwrap"><canvas id="rcv" aria-label="Battle map"></canvas><div class="rtop" id="rtop"></div><div class="rparty" id="rparty"></div><div class="rmsg" id="rmsg" aria-live="polite"></div><div class="rsel" id="rsel" hidden></div><div class="rbar"><div class="rspd" role="group" aria-label="Battle speed">${[
      0, 1, 2, 4,
    ]
      .map(
        s =>
          `<button data-rs="${s}" ${s ? '' : 'aria-label="Pause"'}>${s ? s + '×' : '❚❚'}</button>`,
      )
      .join(
        '',
      )}</div><button id="rret">Retreat</button></div><div class="rres" id="rres" hidden></div></div>`;
    document.body.appendChild(o);
    o.querySelectorAll('[data-rs]').forEach(
      b =>
        (b.onclick = () => {
          if (!R) return;
          R.speed = +b.dataset.rs;
          if (R.speed) {
            SET.bspeed = R.speed;
            saveSet();
          }
          raidHud();
        }),
    );
    o.querySelector('#rret').onclick = () =>
      R && !R.over && (R.won ? raidFinish(true) : raidFinish(false, true));
    const cv = o.querySelector('#rcv');
    cv.addEventListener('click', e => {
      if (!R) return;
      const r = cv.getBoundingClientRect();
      if (D3 && D3.R === R && d3Want()) {
        const p = d3Pick(e.clientX - r.left, e.clientY - r.top);
        if (p) raidTap(p.x, p.y);
        return;
      }
      if (!R.vp) return;
      const v = R.vp;
      raidTap(
        v.ox + ((e.clientX - r.left) * v.dpr) / v.sc,
        v.oy + ((e.clientY - r.top) * v.dpr) / v.sc,
      );
    });
    o.querySelector('#rparty').addEventListener('click', e => {
      const p = e.target.closest('[data-ru]'),
        u = p && R && R.units[+p.dataset.ru];
      if (u && !u.dead && !R.over) raidSelect(R.sel === u ? null : u);
    });
    const rsel = o.querySelector('#rsel'),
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
      const b = e.target.closest('[data-ra],[data-rb]');
      if (!R || !b) return;
      R.press = { t: performance.now(), mouse: e.pointerType === 'mouse' };
      preview(b);
    });
    rsel.addEventListener('pointerover', e => {
      if (e.pointerType === 'mouse') preview(e.target.closest('[data-ra],[data-rb]'));
    });
    const endPress = e => {
      if (R && (e.pointerType !== 'mouse' || e.type === 'pointerout')) R.pv = null;
    };
    ['pointerup', 'pointercancel', 'pointerout'].forEach(t => rsel.addEventListener(t, endPress));
    rsel.addEventListener('contextmenu', e => e.preventDefault());
    rsel.addEventListener('click', e => {
      const b = e.target.closest('button'),
        u = R && R.sel;
      if (!b || !u) return;
      const d = b.dataset;
      // A long press on a touch screen only shows the range; a quick tap casts.
      const peek = R.press && !R.press.mouse && performance.now() - R.press.t > 400;
      R.press = null;
      if (peek && (d.ra || d.rb)) return;
      let m = '';
      if (d.rt) R.tab = d.rt;
      else if (d.rx === 'close') R.sel = null;
      else if (d.rx === 'auto') u.manual = !u.manual;
      else if (d.rx === 'free') u.order = null;
      else if (d.rx === 'stance') u.stance = u.stance === 'engage' ? 'hold' : 'engage';
      else if (d.rx === 'lead') {
        R.lead = u;
        u.home = null;
        R.sel = null;
        raidToast(`${u.name} leads the party`);
      } else if (d.ra) m = raidCast(u, d.ra);
      else if (d.rb) m = raidUseItem(u, +d.rb);
      if (m) raidToast(m);
      raidHud();
    });
  }
  o.hidden = false;
  document.getElementById('rres').hidden = true;
  if ((R.ex || R.mode === 'defense') && !R.auto) t3Ensure();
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
export function raidHud(full) {
  if (!R) return;
  const g = id => document.getElementById(id);
  const left = R.gobs.length - R.killed,
    fr = R.map.camps.filter(k => k.freed).length;
  const fx = Object.keys(R.buff)
    .filter(k => R.buff[k] > 0)
    .concat(Object.keys(R.debuff).filter(k => R.debuff[k] > 0));
  const mi = famOf(R.mon).e;
  g('rtop').innerHTML =
    R.mode === 'defense'
      ? `<b>🏰 Dungeon break</b><span title="${R.mon} still coming">${mi} ${R.gobs.filter(x => !x.dead).length}/${R.gobs.length}</span><span title="Broke into town">🏚️ ${R.breached}</span><span title="Waves stopped">🌊 ${fr}/${R.map.camps.length}</span>${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`
      : R.mode === 'raid'
        ? `<b>🏚️ Level ${R.LS}: Goblin town</b><span>👺 ${left}/${R.gobs.length}</span><span title="Districts freed">🚩 ${fr}/${R.map.camps.length}</span>${R.map.chests && R.map.chests.length ? `<span title="Chests opened">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}`
        : `<b>🕳️ Level ${R.LS}${R.bn ? ' ⚠️' : ''}</b><span title="${R.mon} left">${mi} ${left}/${R.gobs.length}</span><span title="Rooms cleared">🚪 ${R.map.camps.filter(k => k.freed && !k.side).length}/${R.map.camps.filter(k => !k.side).length}</span>${R.map.chests && R.map.chests.length ? `<span title="Chests opened">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`;
  g('rparty').innerHTML = R.units
    .map(
      u =>
        `<div class="rpm ${u.dead ? 'dead' : ''} ${R.sel === u ? 'sel' : ''}" data-ru="${R.units.indexOf(u)}"><span class="rpi" style="background:${RCOL[u.c.role]}">${RI[u.c.role]}</span><div class="rpb"><div class="rpn"><b>${R.lead === u && R.ex && !R.auto ? '👣 ' : ''}${heroTag(u.c)}${u.name}</b><small>${
          u.dead
            ? 'Fallen'
            : u.tag ||
              {
                march: '',
                hold: 'Holding',
                peel: 'Protecting',
                fight: 'Fighting',
                retreat: 'Falling back',
                kite: 'Evading',
                back: u.beh === 'healer' ? 'Healing' : 'Shooting',
                cast: 'Casting',
                move: 'Moving',
                holdpos: 'Holding',
                attack: 'Attacking',
                lead: 'Leading',
                shoot: u.beh === 'healer' ? 'Healing' : 'Shooting',
                idle: '',
              }[u.state] ||
              ''
        }</small></div><i class="rhp"><i style="width:${(100 * u.hp) / u.max}%"></i></i><i class="rmp"><i style="width:${(100 * u.mp) / u.mmax}%"></i></i>${u.cast ? `<i class="rcast"><i style="width:${100 * (1 - u.cast.left / u.cast.full)}%"></i></i>` : ''}</div></div>`,
    )
    .join('');
  g('rmsg').textContent = R.msgT > 0 ? R.msg : '';
  g('rmsg').classList.toggle('on', R.msgT > 0);
  document
    .querySelectorAll('[data-rs]')
    .forEach(b => b.classList.toggle('on', +b.dataset.rs === R.speed));
  g('rret').disabled = R.over;
  g('rret').textContent = R.mode === 'defense' ? 'Fall back' : R.won ? '🏁 Leave' : 'Retreat';
  g('rret').classList.toggle('on', !!R.won);
  raidSelHud();
  if (R.brief && full && !R.over) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>🏰 The dungeon broke!</h2><p>${R.brief}</p><p class="syp">The battle is paused: tap champions to place them first if you like.</p><button class="pb" id="rgo">Defend the town</button>`;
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
      `<h2>${R.mode === 'defense' ? (R.breached ? '🏚️ The town was hit' : '🏰 Town defended') : R.won ? (R.mode === 'raid' ? '🚩 Town liberated!' : '🏆 Victory') : R.retreated ? 'Retreat' : '☠️ Defeat'}</h2><p>${R.result}</p><button class="pb" id="rdone">Return to town</button>`;
    g('rdone').onclick = raidClose;
  }
}
