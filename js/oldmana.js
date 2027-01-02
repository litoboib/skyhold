// The one time mana potions left a kept town (SAVE_STEPS 15 → 16 in js/core.js), part of the game's
// rules (docs/PORTING.md). There is no mana since 1 January 2027, by the owner's word.

/** What each kind cost at the Apothecary, in crystals. The town gets that for each one it still had,
 * found ones too: "Yes, pay the usual price" (the owner, 2 January 2027). @type {Record<string, number>} */
export const MANA_POTIONS = { tonicS: 150, tonic: 400, tonicL: 1000 };

/** Save s without mana potions: in the town's store, the stash and every bag. An order for some that is
 * still at the Apothecary is stopped, and gives back what the unfinished ones cost, as Stop does.
 * s.manaPaid: what to tell the player (js/main.js). @param {any} s */
export function dropMana(s) {
  let worth = 0;
  // (Whoever fell in the battle the app was closed in takes their bag along: js/burial.js.)
  const fell = (s.slain || []).filter((/** @type {any} */ d) => !d.soft);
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
    if (c.inv) {
      const had = worth;
      c.inv = c.inv.map((/** @type {any} */ it) => (gone(it) ? null : it));
      if (fell.some((/** @type {any} */ d) => d.n === c.name)) worth = had;
    }
  if (worth) s.manaPaid = (s.manaPaid || 0) + worth;
  let crystals = worth;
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
