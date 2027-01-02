// Town wandering rules: each hour, champions with free time may turn up small finds or run into
// each other (WANDER in life.js). Their strolls on the town map are drawn by wanderview.js.
import { t } from './text.js';
import { CONSUMABLE } from './gear.js';
import { LEISURE, RESI, RESN, WANDER } from './life.js';
import { RUN, S, pick, rand, rnd } from './core.js';
import { newConsumable, stashAdd } from './inventory.js';
import { bondPairs, clash } from './relationships.js';
import { freeReserve, hasJob, isOut } from './wildgate.js';
import { worldNow } from './clock.js';

// Champions with free time: whoever has no job, and the party only when it isn't fighting or out
// in the Mist.
export const freeChamps = () =>
  freeReserve().concat(
    RUN.busy ? [] : (S.champs || []).filter(c => !hasJob(c.name) && !isOut(c.name)),
  );
// Free-time spots open right now (LEISURE in data.js).
function leisureOpen() {
  return Object.keys(LEISURE.spots).filter(k => {
    const L = LEISURE.spots[k];
    if (!L.live) return false;
    if (k === 'lodge') return !!S.lodge && (S.lodge.hp ?? 0) > 0;
    return !L.bld || S.plots.some(p => p && p.k === L.bld && (p.hp ?? 0) > 0);
  });
}
// Whether c is at the lodge for a meal, a rest or the night.
const turnedIn = (/** @type {Champion} */ c, /** @type {string[]} */ open) =>
  open.includes('lodge') && ['Resting', 'Sleeping', 'Eating'].includes(c.life?.activity || '');
// Where champion c is spending free time, choosing a new spot when the old one is up or closed.
/** @param {Champion} c */
function leisureOf(c) {
  const open = leisureOpen();
  if (turnedIn(c, open)) {
    c.idle = { k: 'lodge', h: 1 };
    return 'lodge';
  }
  if (!c.idle || !open.includes(c.idle.k)) {
    const lk = LEISURE.likes[c.pers] || {},
      ws = open.map(k => LEISURE.spots[k].w * (lk[k] ?? 1)),
      tot = ws.reduce((a, b) => a + b, 0);
    let r = rand() * tot,
      k = open[0] || 'wander';
    for (let i = 0; i < open.length; i++)
      if ((r -= ws[i]) < 0) {
        k = open[i];
        break;
      }
    const [a, b] = LEISURE.stay;
    c.idle = { k, h: a + rand() * (b - a) };
  }
  return c.idle.k;
}
/** @param {Champion} c */
export const leisureTxt = c => {
  const L = LEISURE.spots[leisureOf(c)];
  return L.e + ' ' + L.n;
};
export const wanderers = () => freeChamps().filter(c => leisureOf(c) === 'wander');
// Who is out strolling as things stand, for the town to show at any moment: no dice are thrown, so
// looking changes nothing (someone yet to choose their next spot strolls until they do).
export function strollers() {
  const open = leisureOpen();
  return freeChamps().filter(
    c => !turnedIn(c, open) && (!c.idle || !open.includes(c.idle.k) || c.idle.k === 'wander'),
  );
}
export const atSpot = k => freeChamps().filter(c => leisureOf(c) === k);
// One hour of wandering for everyone free to wander: small finds, meetings and a little cheer.
export function wanderHour() {
  freeChamps().forEach(c => {
    leisureOf(c); // always sets c.idle
    const idle = /** @type {{ k: string, h: number }} */ (c.idle);
    idle.h -= 1;
    if (idle.h <= 0) delete c.idle;
  });
  leisureOpen().forEach(k => {
    const L = LEISURE.spots[k];
    if (k === 'wander') return;
    const here = atSpot(k);
    here.forEach(c => (c.hap = Math.min(100, (c.hap ?? 50) + (L.cheer || 0))));
    if (L.bond) bondPairs(here, L.bond);
  });
  const ws = wanderers();
  const wlog = (S.wlog = S.wlog || []);
  const log = (c, e, s, f) => {
    wlog.push({ n: c.name, e, s, t: worldNow(), f: f ? 1 : 0 });
    if (wlog.length > WANDER.log) wlog.shift();
  };
  ws.forEach(c => {
    const cu = c.pers === 'Curious' ? WANDER.curious : 1;
    c.hap = Math.min(100, (c.hap ?? 50) + WANDER.cheer);
    if (rand() < WANDER.find * cu) {
      const r = pick(WANDER.res),
        v = WANDER.amt[0] + rnd(WANDER.amt[1] - WANDER.amt[0] + 1);
      S.res[r] = (S.res[r] || 0) + v;
      log(
        c,
        RESI[r],
        t('wander.found', { n: v, what: RESN[r].toLowerCase(), spot: pick(WANDER.spots) }),
        1,
      );
    } else if (rand() < WANDER.item * cu) {
      const it = newConsumable();
      if (!it) return;
      stashAdd(it);
      log(
        c,
        CONSUMABLE[it.k].e,
        t('wander.foundItem', { what: CONSUMABLE[it.k].n.toLowerCase(), spot: pick(WANDER.spots) }),
        1,
      );
    }
  });
  for (let i = 0; i < ws.length; i++)
    for (let j = i + 1; j < ws.length; j++) {
      if (rand() >= WANDER.meet) continue;
      const a = ws[i],
        b = ws[j];
      bondPairs([a, b], WANDER.bond);
      const cl = clash(a, b);
      log(a, cl ? '⚡' : '💬', t(cl ? 'wander.argued' : 'wander.chatted', { name: b.name }));
    }
}
