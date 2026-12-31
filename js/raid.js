// Real-time, top-down battles: every dungeon level (level 1 is the goblin-held town) and town defense.
// The party fights its way from the entrance to the far end, one group of monsters at a time.
// This file holds the battle in progress (R) and starts one: the party, the monsters. Its ground is
// js/raidmap.js, a town's defense js/raiddefense.js, how it ends and what it pays js/raidresults.js.
// The battle screen and HUD are in js/raidscreen.js, the fight itself in js/raidfight.js, the
// player's controls in js/raidcontrol.js and the drawing in js/raiddraw.js. Tuning lives in RAID, DUNGEON (js/dungeons.js),
// FAMILY and MONSTER (js/monsters.js) and SUPPORT (js/skills.js). The fallen never return, and
// survivors gain resolve, happiness and bonds through runResult() (combat.js).
import { raidBeh, partyPlan } from './tactics.js';
import { t } from './text.js';
import { emit } from './hooks.js';
import { PARTY_MAX } from './champions.js';
import { MONSTER } from './monsters.js';
import { DUNGEON, RAID } from './dungeons.js';
import { RUN, S, rand, save, seededRng, withDice } from './core.js';
import { stats } from './units.js';
import { ensureInv, rangedOf, runeFx } from './inventory.js';
import { bondMul } from './relationships.js';
import { agiOf, famOf, kindOf, mon, rollKind } from './combat.js';
import { delveInit } from './delve.js';
import { SET } from './settings.js';
import { worldNow } from './clock.js';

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

// ---------- start ----------
// Dungeon level 1 (RAID.level): the goblin-held town, liberated district by district. It counts
// as a dungeon level for climbing, unlocking and first-clear relics (dungeonFinish).
import { startContract } from './contracts.js';
import { prepareMist, expeditionPlan, landing, note, shortage } from './mist.js';
import { tripStart, tripWhy } from './trip.js';
import { byItself } from './tripmind.js';
import { townPay } from './money.js';
import { levelMap, packSizes, packSpots } from './raidmap.js';
import { maybeDefend } from './raiddefense.js';
import { noWalls, seatAt } from './townwalls.js';
import { pathOf } from './guardpath.js';
/**
 * What the player packs for the Mist (js/map.js): days of food each, camp kits, a lantern, a pack
 * frame, and a job from the notice board of one region.
 * @typedef {{ region?: string, fed?: number, kits?: number, lantern?: boolean, frame?: boolean,
 *   contract?: string }} MistPack
 */
/** How much stronger the goblin town's goblins are against this party: RAID.gobGrow, by the average of
 * its champions' stars. @param {{ star: number }[]} team */
export function goblinGrowth(team) {
  const { from, hp, atk } = RAID.gobGrow,
    stars = team.reduce((a, c) => a + c.star, 0) / (team.length || 1),
    // (From `from` up to 2 stars they catch up.)
    s = Math.min(hp.length, stars >= 2 ? stars : 1 + Math.max(0, stars - from) / (2 - from)) - 1,
    i = Math.min(hp.length - 2, Math.floor(s)),
    at = (/** @type {number[]} */ list) => list[i] + (list[i + 1] - list[i]) * (s - i);
  return { hp: at(hp), atk: at(atk) };
}
/** @param {number} L @param {boolean | MistPack} [mist] */
export function startTown(L, mist = false, /** @type {any} */ journey = {}) {
  const M = mon(L),
    // (Nor on a new town's first journey: the owner, 27 December 2026.)
    grown = mist || S.opening?.step === 'fight' ? { hp: 1, atk: 1 } : goblinGrowth(S.champs),
    map = journey.map || (mist ? noWalls(levelMap(L)) : levelMap(L)); // (the Mist keeps the land, not the houses)
  // (Nor the Granary, so no troll lives there.)
  if (mist) map.camps.forEach((/** @type {any} */ k) => delete k.mini);
  const { tougher = { hp: 1, atk: 1 }, ...rest } = journey; // (the road's own: js/roadtable.js)
  startBattle({
    ...rest,
    mode: journey.road ? 'road' : 'raid',
    mist,
    L,
    map,
    mon: {
      name: t('raid.goblins'),
      hp: M.hp * RAID.gobHp * grown.hp * tougher.hp,
      atk: M.atk * RAID.gobAtk * grown.atk * tougher.atk,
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
      spd:
        RAID.speed[b] *
        ((c.recoveringUntil || 0) > worldNow() ? 0.92 : 1) *
        (1 + runeFx(c).spd) *
        (pathOf(c)?.speed ?? 1),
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
  for (const u of units) {
    const old = cfg.carry?.find(o => o.name === u.name);
    if (old)
      Object.assign(u, {
        hp: Math.min(u.max, old.hp),
        mp: Math.min(u.mmax, old.mp),
        calm: old.calm,
        bagCd: old.bagCd,
        hcd: old.hcd,
        rcd: old.rcd,
        wcd: old.wcd,
        kcd: old.kcd,
        bcd: old.bcd,
        // (Of a Guardian's path, js/pathfight.js: what is still to land goes with them.)
        ...{ debt: old.debt, bells: old.bells, bar: old.bar, barT: old.barT, fort: old.fort },
      });
    if (cfg.road && !old) u.calm = RAID.calm;
  }
  const gobs = [];
  if (!cfg.road) map.camps.forEach(k => (k.n = fewer(k.n)));
  // (A side path's bands roll dice of their own, so that the road's are what they were without them: js/roadside.js.)
  const band = k =>
    k.side ? withDice(cfg.road.seed + 7919 * (k.i + 1), () => seated(k)) : seated(k);
  const seated = k => {
    const sizes = cfg.road ? [k.n] : packSizes(k),
      spots = cfg.road ? [k] : packSpots(map, k, Math.max(1, sizes.length)),
      packOf = sizes.flatMap((n, i) => Array(n).fill(i)),
      seat = sizes.flatMap(n => [...Array(n).keys()]);
    for (let j = 0; j < k.n; j++) {
      const mini = !!k.mini && j === 0, // (a boss too, a smaller one: js/troll.js)
        boss = (k.boss || mini) && j === 0,
        // Packs of random size spread over the camp's room (packSizes, packSpots).
        m = j - (k.boss || k.mini ? 1 : 0),
        pk = boss ? -1 : packOf[m] % spots.length,
        P = k.seats?.[j] ?? (boss ? { x: k.x, y: k.y } : spots[pk]),
        a = rand() * Math.PI * 2,
        // The first of a pack stands on its spot, the rest in a loose ring around it.
        r = k.seats || boss || !seat[m] ? 0 : 14 + 7 * Math.sqrt(seat[m]) + rand() * 6,
        { x: hx, y: hy } = seatAt(map, P, a, r),
        // Each monster is one kind from its family's roster (js/monsters.js), with its own
        // health, attack, armor, speed, attack rate and reach.
        kk = cfg.road
          ? k.foes[j]
          : mini
            ? famOf(M.name).mini
            : boss
              ? famOf(M.name).boss
              : rollKind(famOf(M.name)),
        // What a boss is above its kind; a mini boss's kind says it all.
        big = boss && !mini ? cfg.boss : { hp: 1, atk: 1 },
        K = kindOf({ k: kk });
      gobs.push({
        k: kk,
        ...(P.denSleeper && { denSleeper: true }),
        ...(P.patrol && { patrol: P.patrol }),
        ...(P.named && { named: P.named }),
        ...(P.role && { role: P.role }),
        x: hx,
        y: hy,
        hx,
        hy,
        pack: pk,
        wing: (gobs.length % 3) - 1,
        captain: gobs.length % 9 === 0,
        agi: agiOf(kk, M.name),
        hp: M.hp * big.hp * (K.hp || 1),
        max: M.hp * big.hp * (K.hp || 1),
        atk: M.atk * big.atk * (K.atk || 1),
        def: Math.round(M.def * (K.def || 1)),
        spd: M.spd * (boss ? 0.8 : 0.9 + rand() * 0.2) * (K.spd || 1),
        mcd: M.cd * (K.cd || 1),
        rng: K.rng || 0,
        camp: k.i,
        spawnAt: k.at || 0,
        boss,
        ...(mini && { mini }),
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
  };
  map.camps.forEach(band);
  R = {
    ...(cfg.road && { road: cfg.road }),
    ...(cfg.roadTown && { roadTown: true }),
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
// How many of a camp's or a wave's n monsters come: fewer for the smaller party (RAID.share).
export const fewer = (/** @type {number} */ n) => Math.max(1, Math.round(n * RAID.share));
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
