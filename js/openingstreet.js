// The fight in the street that opens a new town (docs/proposals/OPENING.md), part of the rules: a
// small map between Stonebridge's houses, guards who hold it, and five weak goblins who come one or
// two at a time, each wave teaching one thing (R.street: walk, strike, skill, dash, done). It is a
// battle like any other (js/raid.js, mode 'street'), but nobody is paid for it and nothing is
// found. The main character can fall here, as anywhere. Amounts: STREET in js/openingdata.js;
// how it looks: js/openingview.js.
import { RUN, S, rand, save } from './core.js';
import { emit } from './hooks.js';
import { agiOf } from './combat.js';
import { bury, fellHow, gearHome } from './burial.js';
import { DCELL, dClear } from './delvewalk.js';
import { STREET } from './openingdata.js';
import { openingGift, openingHeld } from './opening.js';
import { R, rdist, startBattle } from './raid.js';
import { raidMoveTo } from './raidmove.js';
import { raidHurtGob } from './raidhits.js';
import { mon } from './combat.js';
import { taught } from './raidcasts.js';
import { griefFor } from './relationships.js';

// ---------- the map ----------
export function streetMap() {
  const { w, h, road, square, alleys, start } = STREET,
    cols = Math.ceil(w / DCELL),
    rows = Math.ceil(h / DCELL),
    grid = new Uint8Array(cols * rows),
    floors = [
      { x: road.x, y: road.y, w: road.w, h: square.y - road.y },
      { x: square.x, y: square.y, w: square.w, h: h - 30 - square.y },
      ...alleys.map(a => ({ x: 30, y: a.y, w: w - 60, h: a.h })),
    ];
  for (const f of floors)
    for (let y = f.y; y < f.y + f.h; y += DCELL)
      for (let x = f.x; x < f.x + f.w; x += DCELL)
        grid[Math.floor(y / DCELL) * cols + Math.floor(x / DCELL)] = 1;
  return {
    ...{ w, h, theme: 'street', lit: true, floors, grid, cols, rows, start },
    dcell: new Int16Array(cols * rows).fill(-1),
    camps: [{ name: '', x: 390, y: 450, n: 1, i: 0, freed: false, cheer: 0 }],
    ...{ road: [], doors: [], chests: [], houses: [], fires: [], rubble: [], patches: [] },
    pillars: [],
  };
}
/**
 * One of the goblins, against the main character you.
 * @param {{ x: number, y: number, captain?: boolean }} at @param {number} wave @param {any} you
 */
function goblin(at, wave, you) {
  const F = STREET.foe,
    hp = Math.round(you.atk * F.blows);
  return {
    ...{ k: 'goblin', x: at.x, y: at.y, hx: at.x, hy: at.y, pack: wave, camp: 0, wave },
    ...{ wing: 0, captain: !!at.captain, boss: false, rng: 0, agi: agiOf('goblin', 'Goblins') },
    ...{ hp, max: hp, atk: biteOf(you), def: 0, spd: F.spd, mcd: F.cd },
    // (Nobody comes before their wave: streetStep.)
    ...{ spawnAt: wave ? Infinity : 0, aggro: false, tgt: null, taunt: 0, threat: new Map() },
    ...{ cd: 0.5 + rand(), dead: false, hitT: 0, slow: 0, weak: 0, wob: rand() * 6 },
  };
}
// (Armour takes its part off every blow.)
const biteOf = (/** @type {any} */ you) => you.max * STREET.foe.bite + you.def;
// A guard is no champion: nobody the town knows by name, and nobody to bury. In the fight they
// stand among the summoned helpers (R.clones), who are nobody's to command either.
/** @param {{ x: number, y: number }} at @param {number} i @param {any} you */
function guard(at, i, you) {
  const G = STREET.guard,
    hp = Math.round(biteOf(you) * G.stands);
  return {
    ...{ clone: true, guard: true, life: Infinity, name: 'Guard', beh: 'tank', i },
    ...{ x: at.x, y: at.y, home: at, hp, max: hp, atk: G.atk, def: 0, spd: G.spd },
    ...{ cd: rand(), face: -Math.PI / 2, hitT: 0, dead: false, state: 'idle' },
    c: guardLook(i),
  };
}
/** What a guard looks like: a shape like a champion's, for the figures. @param {number} i */
export const guardLook = i => ({
  ...{ name: 'Guard ' + i, role: 'tank', star: 1, tier: 0, col: '#5b7fb8' },
  look: { frame: i % 3 === 1 ? 2 : 1, cut: i % 5, hair: (i * 3) % 7, skin: i % 4 },
  eq: { main: { k: 'weapon1h', b: i % 2 ? 'spear' : 'sword', p: 1 }, off: null },
  inv: [],
});

// ---------- start ----------
/** The main character runs into the street. */
export function startStreet() {
  const c = S.champs.find(x => x.hero);
  if (S.opening?.step !== 'street' || !c || R) return;
  openingGift();
  const M = mon(1);
  startBattle({
    ...{ mode: 'street', L: 0, map: streetMap(), team: [c] },
    mon: { name: 'Goblins', hp: M.hp, atk: M.atk, def: 0, spd: STREET.foe.spd, cd: STREET.foe.cd },
    boss: { hp: 1, atk: 1 },
  });
  if (!R) return;
  const you = R.units[0];
  R.gobs = STREET.waves.flatMap((list, w) => list.map(at => goblin(at, w, you)));
  R.clones = STREET.guards.map((at, i) => guard(at, i, you));
  R.msgT = 0;
  R.street = { k: 'walk', wave: 0, next: 0, circles: 0, dodged: false, circleAt: 0 };
  // Beyond the barricade: two guards and two goblins, only seen (js/openingview.js).
  R.beyond = STREET.beyond.flatMap(({ x, y }, i) => {
    const a = guard({ x: x - 13, y }, i + 2, you),
      b = goblin({ x: x + 13, y }, 0, you);
    return [
      { ...a, foe: b, cd: 0.3 + i * 0.5 },
      { ...b, aggro: true, foe: a, cd: 0.9 + i * 0.5 },
    ];
  });
  meets(R.gobs[0], R.clones[0]);
  emit('raid:hud', true);
}
// Goblin g has found someone to fight.
function meets(/** @type {any} */ g, /** @type {any} */ who) {
  g.aggro = true;
  g.threat.set(who, 6);
}

// ---------- each step ----------
/** Guard k fights whatever comes near their post (called by raidStep, js/raidfight.js). */
export function guardStep(/** @type {any} */ k, /** @type {number} */ dt) {
  const G = STREET.guard,
    foes = R.gobs.filter(
      (/** @type {any} */ g) =>
        !g.dead && g.aggro && rdist(g, k.home) < G.leash && (g.tgt === k || dClear(k, g)),
    ),
    g = foes.sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, k) - rdist(b, k))[0];
  const to = g || k.home;
  k.state = g ? 'fight' : 'idle';
  if (rdist(k, to) > (g ? 26 : 4)) return void raidMoveTo(k, to.x, to.y, k.spd, dt);
  if (!g || k.cd > 0) return;
  k.cd = G.cd;
  emit('fx', 'lunge', k, g);
  R.fx.push({ k: 'slash', x: g.x, y: g.y, a: Math.atan2(g.y - k.y, g.x - k.x), t: 0.2 });
  // The last blow is the player's.
  const d = Math.min(k.atk, g.hp - g.max * 0.35);
  if (d >= 1) raidHurtGob(g, d, k, '');
}
/** Once in every step, after everyone has moved. Gives whether the fight is over. */
export function streetStep(/** @type {number} */ dt) {
  const L = R.street,
    you = R.units[0],
    now = R.gobs.filter((/** @type {any} */ g) => g.wave === L.wave),
    left = now.filter((/** @type {any} */ g) => !g.dead);
  for (const o of R.beyond) {
    if ((o.cd -= dt) > 0) continue;
    o.cd = 1.1 + 0.7 * (((o.x * 7 + R.t * 13) % 10) / 10);
    emit('fx', 'lunge', o, o.foe);
  }
  if (you.dead) return void streetFinish(false);
  if (L.k === 'walk' && left.some((/** @type {any} */ g) => rdist(g, you) < STREET.near))
    L.k = 'strike';
  // A captain's red circle comes again until the player has stepped out of one.
  const cap = left.find((/** @type {any} */ g) => g.captain);
  if (cap?.windup && cap.windup !== L.circle) {
    L.circle = cap.windup;
    L.circles++;
  } else if (cap && !cap.windup && L.circle) {
    if (rdist(you, L.circle) >= L.circle.radius) L.dodged = true;
    L.circle = null;
    L.circleAt = R.t + STREET.again;
  }
  if (cap?.warned && !cap.windup && !L.dodged && L.circles < STREET.circles && R.t > L.circleAt)
    cap.warned = false;
  if (left.length) return;
  // The wave is down: a breath, then the next one.
  if (!L.next) L.next = R.t + (L.wave < STREET.waves.length - 1 ? STREET.pause : STREET.end);
  if (L.wave === STREET.waves.length - 1) L.k = 'done';
  if (R.t < L.next) return;
  L.next = 0;
  if (L.k === 'done') return void streetFinish(true);
  L.wave++;
  if (L.k === 'skill') taught('raid.teach.lead');
  L.k = L.wave === 1 ? 'skill' : 'dash';
  R.gobs
    .filter((/** @type {any} */ g) => g.wave === L.wave)
    .forEach((/** @type {any} */ g, /** @type {number} */ i) => {
      g.spawnAt = R.t;
      // The first of them comes for the player, the next for a guard who still stands.
      meets(g, (i && R.clones.find((/** @type {any} */ k) => k.guard && !k.dead)) || you);
    });
}
/** The street is held, or the main character has fallen. No loot, no levels, no pay. */
export function streetFinish(/** @type {boolean} */ win) {
  if (!R || R.over) return;
  R.over = true;
  RUN.busy = false;
  R.won = win;
  R.msgT = 0;
  const dead = bury(
    R.units.filter((/** @type {any} */ u) => u.dead).map((/** @type {any} */ u) => u.c),
    fellHow(R),
  );
  dead.forEach(gearHome);
  dead.forEach(c => griefFor(c.name, 1));
  if (win) openingHeld();
  save();
  emit('sound', win ? 'win' : 'lose');
  emit('raid:hud', true);
}
