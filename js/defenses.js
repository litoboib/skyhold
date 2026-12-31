// Town defenses: walls, guards, patrols, and the dungeon breaking open.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { WORKS } from './works.js';
import { BREAK } from './dungeons.js';
import { COST } from './economy.js';
import { RUN, S, allC, have, pick, rand, save } from './core.js';
import { lodgeFix } from './lodge.js';
import { spareGuards } from './posts.js';
import { calcB, hpFix, jLv } from './town.js';
import { isOut, isWorker, jobEligible } from './wildgate.js';
import { worldNow } from './clock.js';
export const watchN = () => S.plots.filter(p => p && p.k === 'watch' && p.hp > 0).length,
  gSlots = () => WORKS.posts + WORKS.towerPosts * watchN();
export const isGuard = n => !!S.def && S.def.guards.some(g => g.n === n);
// Guards fight harder in dungeon break battles: a share added to their health and attack.
/** @param {Champion} c */
export const gBonus = (c, g) => (BREAK.guard + 0.01 * (jLv(c, 'guard') - 1)) * (g.pat ? 0.5 : 1);
export function dmul() {
  have(S.def);
  return Math.max(0.4, (1 - WORKS.wall * S.def.wall) * (1 - WORKS.watch * (S.b.watch || 0)));
}
export const wallCost = n => ({ wood: 40 * n, stone: 80 * n, crystals: COST.wall * n });
export function defFix() {
  S.def = S.def || { wall: 0, guards: [], found: {} };
  const all = new Set(allC().map(c => c.name));
  S.def.guards = S.def.guards.filter(
    g =>
      all.has(g.n) &&
      !(S.lodge && S.lodge.chefs.includes(g.n)) &&
      !isOut(g.n) &&
      !S.plots.some(p => p && (p.w || []).includes(g.n)),
  );
  spareGuards();
}
export const guardEligible = () => jobEligible().sort((a, b) => (a.rs ?? 50) - (b.rs ?? 50));
export const DAY = 864e5,
  LIMIT = 5 * DAY;
export function left() {
  const ms = Math.max(0, LIMIT - (worldNow() - S.clearedAt));
  return (
    Math.floor(ms / DAY) +
    'd ' +
    Math.floor((ms % DAY) / 36e5) +
    'h ' +
    Math.floor((ms % 36e5) / 6e4) +
    'm'
  );
}
// When the break timer runs out, monsters invade (startDefense in raid.js). Breaks that happened
// while the game was closed wait in S.breakQ and are fought one after another.
export function checkBreak() {
  if (!S.started || RUN.busy || !S.clearedAt) return false;
  lodgeFix();
  hpFix();
  defFix();
  calcB();
  let n = 0;
  while (worldNow() - S.clearedAt >= LIMIT && n < 6) {
    n++;
    S.clearedAt += LIMIT;
  }
  if (!n) return false;
  S.clearedAt = Math.max(S.clearedAt, worldNow() - LIMIT + DAY);
  S.breakQ = Math.min(6, (S.breakQ || 0) + n);
  save();
  return true;
}
// Champions who defend the town: the party, and the reserve except chefs, workers and explorers.
// (The work of a chef or worker of the party waits while they fight: js/posts.js.)
export const defenders = () =>
  allC().filter(
    c =>
      !isOut(c.name) &&
      (S.champs.includes(c) || !(isWorker(c.name) || S.lodge?.chefs.includes(c.name))),
  );
// What the invaders who got through do: kill residents and damage buildings.
// f: share of the invaders that reached the gate. Returns a sentence for the report.
export function breakDamage(f) {
  if (f <= 0) return '';
  const lost = Math.min(S.pop - 1, Math.ceil(S.pop * BREAK.residents * f)),
    hit = {};
  let ruin = 0;
  S.pop = Math.max(1, S.pop - lost);
  have(S.lodge);
  /** @type {{ o: Plot | Lodge, n: string }[]} */
  const tg = [
    ...S.plots
      .filter(/** @returns {p is Plot} */ p => !!p && p.hp > 0)
      .map(p => ({ o: p, n: BLD[p.k].n })),
    ...(S.lodge.hp > 0 ? [{ o: S.lodge, n: t('in.lodge') }] : []),
  ];
  for (let j = 0; j < Math.max(1, Math.round(BREAK.hits * f)) && tg.length; j++) {
    const b = pick(tg),
      d = Math.round((40 + 8 * S.unlocked) * (0.7 + rand() * 0.6) * dmul()),
      rd = Math.min(b.o.hp, d);
    b.o.hp -= rd;
    hit[b.n] = (hit[b.n] || 0) + rd;
    if (b.o.hp <= 0) {
      ruin++;
      tg.splice(tg.indexOf(b), 1);
    }
  }
  const parts = Object.keys(hit).map(k => t('def.took', { name: k, n: hit[k] }));
  if (ruin) parts.push(t(ruin > 1 ? 'def.wreckedMany' : 'def.wreckedOne', { n: ruin }));
  return (
    t(lost ? (lost === 1 ? 'def.killedOne' : 'def.killedMany') : 'def.killedNone', { n: lost }) +
    (parts.length ? '. ' + parts.join(', ') : '') +
    '.'
  );
}
