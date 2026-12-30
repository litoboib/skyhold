// Work that waits (S.posts). Whoever leaves their work to go out on a trip or into a battle goes
// back to the same post by themselves once they are home. Until then the post shows who it waits
// for, and the player may give it to someone else; then it is gone for them.
import { t } from './text.js';
import { RUN, S, allC } from './core.js';
import { gSlots } from './defenses.js';
import { reportTown } from './hold.js';
import { slots } from './town.js';
import { hasJob, isOut, jobEligible } from './wildgate.js';

/** The posts of one kind that wait for someone: in the kitchen, on guard, or in building i. */
/** @param {Post['at']} at @param {number | string} [i] @returns {Post[]} */
export const waiting = (at, i) =>
  (S.posts || []).filter(p => p.at === at && (at !== 'plot' || p.i === Number(i)));
/** Nobody comes back to this work: it was given to someone else. @param {string} [name] */
export function dropPost(name) {
  const kept = (S.posts || []).filter(p => p.n !== name);
  if (kept.length) S.posts = kept;
  else delete S.posts;
}
/**
 * Takes these champions off whatever work they have. Gives back their posts.
 * @param {string[]} names @returns {Post[]}
 */
export function takeOff(names) {
  /** @type {Post[]} */
  const posts = [],
    left = (/** @type {string | null} */ n) => !!n && names.includes(n);
  if (S.lodge)
    S.lodge.chefs = S.lodge.chefs.map((n, i) => {
      if (!n || !left(n)) return n;
      posts.push({ n, at: 'kitchen', i });
      return null;
    });
  if (S.def)
    S.def.guards = S.def.guards.filter(g => {
      if (left(g.n)) posts.push({ n: g.n, at: 'guard', pat: g.pat });
      return !left(g.n);
    });
  S.plots.forEach((p, i) => {
    if (!p?.w) return;
    for (const n of p.w) if (left(n)) posts.push({ n, at: 'plot', i });
    p.w = p.w.filter(n => !left(n));
  });
  return posts;
}
/**
 * Takes away the guards there is no place for any more (a watchtower was wrecked). Their work waits, as with
 * those who go out, and the town's news says so.
 */
export function spareGuards() {
  const over = S.def?.guards.splice(gSlots());
  if (!over?.length) return;
  S.posts = (S.posts || [])
    .filter(p => !over.some(g => g.n === p.n))
    .concat(over.map(g => ({ n: g.n, at: /** @type {const} */ ('guard'), pat: g.pat })));
  reportTown(t('work.noPlace', { names: over.map(g => g.n).join(', ') }));
}
/**
 * These champions go out on a trip or into a battle: their work waits for them, and the town's
 * news says so (once: nothing is said when they are back at it).
 * @param {string[]} names
 */
export function leaveJobs(names) {
  const posts = takeOff(names);
  if (!posts.length) return;
  S.posts = (S.posts || []).filter(p => !posts.some(x => x.n === p.n)).concat(posts);
  reportTown(t('work.left', { names: posts.map(p => p.n).join(', ') }));
}
/**
 * Whoever is home goes back to the work that waits for them, if nobody else has it by now and
 * they may work (jobEligible in js/wildgate.js). Nobody does while a battle is on, but for those
 * the caller knows to be home (a trip that ends meanwhile). A walk on the goblin road that the closed
 * game broke off is still on.
 * @param {string[]} [home]
 */
export function backToWork(home = RUN.busy || S.road?.run ? [] : allC().map(c => c.name)) {
  for (const p of (S.posts || []).slice()) {
    const alive = allC().some(c => c.name === p.n),
      chefs = S.lodge?.chefs || [],
      plot = p.i === undefined ? null : S.plots[p.i];
    // Someone has died, or their place in the kitchen is taken: nothing waits any more.
    if (!alive || hasJob(p.n) || (p.at === 'kitchen' && p.i !== undefined && chefs[p.i])) {
      dropPost(p.n);
      continue;
    }
    if (isOut(p.n) || !home.includes(p.n)) continue;
    // No guard place while the watchtower lies in ruins: theirs waits until it stands again.
    if (p.at === 'guard' && S.def && S.def.guards.length >= gSlots()) continue;
    dropPost(p.n);
    if (!jobEligible().some(c => c.name === p.n)) continue;
    if (p.at === 'guard') {
      S.def?.guards.push({ n: p.n, pat: !!p.pat });
    } else if (p.at === 'plot') {
      if (plot && (plot.w || []).length < slots(plot)) plot.w = (plot.w || []).concat(p.n);
    } else if (S.lodge && p.i !== undefined && p.i < chefs.length) {
      chefs[p.i] = p.n;
      S.lodge.rooms = S.lodge.rooms.map(n => (n === p.n ? null : n));
    }
  }
}
