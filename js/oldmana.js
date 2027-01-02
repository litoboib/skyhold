// The one time mana potions left a kept town (SAVE_STEPS 15 → 16 in js/core.js), part of the game's
// rules (docs/PORTING.md). There is no mana since 1 January 2027, by the owner's word.

/** What each kind was worth, in crystals, at the Apothecary. @type {Record<string, number>} */
export const MANA_POTIONS = { tonicS: 150, tonic: 400, tonicL: 1000 };
/** The share of that the town gets for each one it still had: 0, they are gone for nothing; 1, their
 * whole price. (The owner has yet to choose: this one line is all there is to change.) */
const PAYS = 0;

/** Save s without mana potions: in the town's store, the stash and every bag. An order for some that is
 * still at the Apothecary is stopped, and gives back what the unfinished ones cost, as Stop does.
 * @param {any} s */
export function dropMana(s) {
  let worth = 0;
  const gone = (/** @type {any} */ it) => {
    if (!Object.hasOwn(MANA_POTIONS, it?.k)) return false;
    worth += MANA_POTIONS[it.k] * (it.q ?? 1);
    return true;
  };
  for (const k in MANA_POTIONS) {
    gone({ k, q: Math.floor(s.res[k] || 0) });
    delete s.res[k];
  }
  if (s.stash) s.stash = s.stash.filter((/** @type {any} */ it) => !gone(it));
  for (const c of (s.champs || []).concat(s.bench || []))
    if (c.inv) c.inv = c.inv.map((/** @type {any} */ it) => (gone(it) ? null : it));
  let crystals = Math.floor(worth * PAYS);
  for (const p of s.plots || []) {
    const b = p?.brew;
    if (!b || !Object.hasOwn(MANA_POTIONS, b.k)) continue;
    delete p.brew;
    for (const [r, v] of Object.entries(b.paid)) {
      if (r === 'crystals') crystals += Number(v) * b.n;
      else s.res[r] = (s.res[r] || 0) + Number(v) * b.n;
    }
  }
  if (crystals) s.manaCrystals = (s.manaCrystals || 0) + crystals;
  return s;
}

/** The same for a trip that set out before: what the party had of mana, and the potions for it that they
 * drank or that lie in a fallen one's bag. @param {any} run */
export function manaGone(run) {
  for (const k in MANA_POTIONS) if (run.used) delete run.used[k];
  for (const u of run.units) {
    for (const k of ['mp', 'mmax', 'mpWas']) delete u[k];
    const inv = u.c.inv || [];
    inv.forEach((/** @type {any} */ it, /** @type {number} */ i) => {
      if (Object.hasOwn(MANA_POTIONS, it?.k)) inv[i] = null;
    });
  }
}
