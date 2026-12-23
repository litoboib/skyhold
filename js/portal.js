// The portal calls champions by itself (docs/proposals/NEXT_DECISIONS.md, 3d and 4). Half of all
// the town receives fills it (townGain in js/money.js). Once it holds the price and the inn has a
// free bed, a champion comes through and waits in the reserve; nobody buys one. With fewer than
// SUMMON.few champions free it also draws crystals out of the mist, so a town never falls: with
// nobody left, the days fly by until the next newcomer. The numbers are SUMMON in js/champions.js.
import { t } from './text.js';
import { SUMMON } from './champions.js';
import { S, allC, have } from './core.js';
import { setWorld, worldNow } from './clock.js';
import { reportTown } from './hold.js';
import { jailed } from './jail.js';
import { freeBeds } from './lodge.js';
import { portal } from './money.js';
import { lodgeMax, maxHp } from './town.js';
import { newcomer } from './units.js';

/** What the next champion costs: more for every champion who lives in town. */
export const portalPrice = () => Math.max(SUMMON.least, SUMMON.each * allC().length);
/** Nobody is left, and the portal is yet to bring someone. */
export const townEmpty = () => !!S.started && !S.fell && !allC().length;
/** How many champions are not in jail (js/jail.js): in town, or out in the Mist. */
export const freeChampions = () => allC().filter(c => !jailed(c)).length;
/** What the portal waits for: how many crystals are missing, and why there is no bed ('' if one
 * is free, 'full', or 'wrecked'). A town with nobody in it always has a bed to offer; and with
 * everyone in jail someone comes at once, or nobody could do anything about it. */
export function portalWaits() {
  have(S.lodge);
  const free = freeChampions();
  if (!free && allC().length) return { crystals: 0, bed: '' };
  const bed = !free ? '' : S.lodge.hp <= 0 ? 'wrecked' : freeBeds() > 0 ? '' : 'full';
  return { crystals: Math.max(0, Math.ceil(portalPrice() - portal().held)), bed };
}
// What losing everyone does to the town, once: the pantry spoils and every building needs repair.
// The dungeon finds nobody to fight, and leaves the next newcomer its full five days.
function abandoned() {
  const p = portal();
  S.breakQ = 0;
  S.clearedAt = worldNow();
  if (p.empty) return;
  p.empty = true;
  S.res.food = 0;
  S.ing = {};
  const worn = (/** @type {{ hp: number }} */ b, /** @type {number} */ max) =>
    (b.hp = Math.min(b.hp, Math.ceil(max * SUMMON.ruin)));
  for (const b of S.plots) if (b) worn(b, maxHp(b));
  if (S.lodge) worn(S.lodge, lodgeMax(S.lodge));
  reportTown(t('lost.empty.news'));
}
/** The portal's part of every hour of the town (prodHour in js/town.js). */
export function portalHour() {
  if (!S.started || S.fell) return;
  const p = portal();
  if (!allC().length) abandoned();
  if (freeChampions() < SUMMON.few && p.held < portalPrice()) p.held += SUMMON.draw / 24;
  const wait = portalWaits();
  if (wait.crystals || wait.bed) return;
  p.held = Math.max(0, p.held - portalPrice());
  delete p.empty;
  p.came = newcomer().name;
}
/** With nobody left to play, each second lasts SUMMON.skip hours (js/main.js). */
export function skipDays() {
  if (!townEmpty()) return false;
  setWorld(worldNow() + SUMMON.skip * 36e5);
  return true;
}
