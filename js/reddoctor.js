// The Red Doctor (a healer's path, js/pathtables3.js), part of the game's rules (docs/PORTING.md): part of the
// harm they do heals the most hurt friend. Only health a monster really had counts: nothing for what a shield took,
// for more than was left, or for harm that comes later by itself. All of one cast or shot counts as one
// heal, and has a limit by the healer's strength, never by the blow.
//
// What is given is counted in plain heals (oneHeal, js/pathheals.js) for each time the healer's own attack
// that was taken: `share`, at most `cap`.
//
// On a champion, while one cast or shot of theirs lands: drew, the health it has taken so far. On a monster:
// vein { u, left, K, paid }, paid: a Map from champion to when their next blow pays. In the battle: R.hearts
// { u, left, next, P }, the Glass Heart's beats.
import { R, rdist } from './raid.js';
import { raidAlive } from './raidfight.js';
import { neediest, raidHealUnit } from './raidheals.js';
import { masteryOf, pathOf, pathRank } from './guardpath.js';
import { inReach, oneHeal } from './pathheals.js';
import { ailing, cleanse } from './classskills.js';
import { spellHit } from './pathspells.js';
import { inArea } from './aim.js';
import { glimmer } from './crumble.js';

const RED = '#ff5a6e';
const rule = (/** @type {any} */ u) => {
  const P = u.c && !u.clone ? pathOf(u.c)?.passive : null;
  return P?.type === 'exchange' ? P : null;
};
const share = (/** @type {any} */ o) => o.hp / o.max;
// What `lost` health of a monster is worth, in health for a friend.
const worth = (
  /** @type {any} */ u,
  /** @type {number} */ lost,
  /** @type {number} */ part,
  /** @type {number} */ cap,
) => Math.min((lost / u.atk) * part, cap) * oneHeal(u);
/** The friend champion u's red thread goes to: the most hurt in reach; null if nobody is hurt.
 * @param {any} u */
const patient = u => inReach(u).find(o => o.hp < o.max) || null;

/** One cast or shot of champion u begins: what it returns is called when it has landed. K: its row.
 * @param {any} u @param {any} [K] @param {boolean} [shot] a plain blow or shot, which opens veins pay for */
export function drawing(u, K = {}, shot = false) {
  const P = rule(u),
    open = shot && u.c && !u.clone ? R.gobs.filter(g => g.vein && !g.dead).map(g => [g, g.hp]) : [];
  if (P) u.drew = 0;
  return () => {
    if (P) exchange(u, P, K);
    for (const [g, had] of open) pays(u, g, had - Math.max(0, g.hp));
  };
}
function exchange(/** @type {any} */ u, /** @type {any} */ P, /** @type {any} */ K) {
  const lost = u.drew || 0,
    o = patient(u);
  u.drew = null;
  if (!(lost > 0) || !o) return;
  const twice = K.doubles && share(o) < K.doubles ? 2 : 1;
  raidHealUnit(u, o, worth(u, lost, P.share[pathRank(u.c) - 1] * twice, P.cap));
  if (K.cures && ailing(o)) cleanse(o);
}
/** Champion u took so much health from a monster, by a hit of their own. @param {any} u @param {number} n */
export function drew(u, n) {
  if (u?.drew != null) u.drew += n;
}

// ---------- Open Vein ----------
/** Champion u opens a vein on monster g: one for each Red Doctor. @param {any} u @param {any} g @param {any} K */
export function openVein(u, g, K) {
  for (const o of R.gobs) if (o.vein?.u === u) o.vein = null;
  if (!g.dead) g.vein = { u, left: K.veins.last, K: K.veins, paid: new Map() };
}
// Champion u's plain blow took health from a monster with an open vein: once a second it heals a friend.
function pays(/** @type {any} */ u, /** @type {any} */ g, /** @type {number} */ lost) {
  const V = g.vein;
  if (!V || lost <= 0 || V.u.dead || R.t < (V.paid.get(u) || 0)) return;
  const o = patient(V.u);
  if (!o) return;
  V.paid.set(u, R.t + 1);
  raidHealUnit(V.u, o, worth(V.u, lost, V.K.share, masteryOf(V.u.c)?.cap ?? V.K.cap));
}

// ---------- by themselves ----------
/** Whether the skill of row K is worth using now by one who acts by themselves, as far as friends go:
 * some wait for a friend `under` a share of health, and a cleansing one for somebody who ails.
 * @param {any} u @param {any} K */
export const calledFor = (u, K) => {
  const o = patient(u);
  return !(K.under && !(o && share(o) < K.under)) && !(K.cures && !(o && ailing(o)));
};

// ---------- what goes on meanwhile ----------
/** Champion u's heart beats as row P says. @param {any} u @param {any} P */
export const heartBeats = (u, P) =>
  (R.hearts ||= []).push({ u, left: P.times, next: R.t + P.every, P });
/** Once in every step of a battle. @param {number} dt */
export function redStep(dt) {
  for (const g of R.gobs) {
    if (!g.vein) continue;
    if (g.dead || (g.vein.left -= dt) <= 1e-6) g.vein = null;
    else if (glimmer(dt)) R.fx.push({ k: 'ring', x: g.x, y: g.y, r: 20, t: 0.5, col: RED });
  }
  if (!R.hearts?.length) return;
  for (const h of R.hearts) {
    if (h.u.dead) h.left = 0;
    if (!h.left || R.t + 1e-6 < h.next) continue;
    h.next += h.P.every;
    h.left--;
    beat(h.u, h.P);
  }
  R.hearts = R.hearts.filter((/** @type {any} */ h) => h.left > 0);
}
// One beat: all near are struck, and the harm of the hardest hit heals everybody a little.
function beat(/** @type {any} */ u, /** @type {any} */ P) {
  let most = 0;
  R.fx.push({ k: 'ring', x: u.x, y: u.y, r: P.r, t: 0.5, col: RED });
  const near = inArea(u, P.r)
    .filter((/** @type {any} */ g) => g.aggro)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => rdist(a, u) - rdist(b, u))
    .slice(0, 6);
  for (const g of near) {
    const had = g.hp;
    if (spellHit(u, g, P.pow)) most = Math.max(most, had - Math.max(0, g.hp));
  }
  if (most > 0)
    for (const o of raidAlive().sort(neediest))
      if (o.hp < o.max) raidHealUnit(u, o, worth(u, most, P.share, P.cap), true);
}
