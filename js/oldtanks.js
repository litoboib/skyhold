// The one time the tanks of a kept town were handed a shield (SAVE_STEPS 11 → 12 in js/core.js), part
// of the game's rules (docs/PORTING.md). Shield Bash needs one since 31 December 2026, and the owner
// wanted whoever was there before to have what a new tank starts with: "Yes a basic shield".
import { BASES, GEAR, STARTER_P, WIELD } from './gear.js';
import { t } from './text.js';

/** Every tank in save s who has no shield gets the plainest: on the arm if that is free, else in the
 * bag, and with no room there in the town's store. @param {any} s */
export function handShields(s) {
  const b = WIELD.tank.startOff || '',
    B = BASES[b],
    shield = (/** @type {any} */ it) => it?.k === B.k;
  for (const c of (s.champs || []).concat(s.bench || [])) {
    if (c.role !== 'tank') continue;
    const eq = (c.eq ||= {}),
      inv = c.inv || [],
      it = { k: B.k, p: STARTER_P, n: t('inv.starter', { item: B.n }), b },
      room = inv.findIndex((/** @type {any} */ x) => !x);
    if (shield(eq.off) || inv.some(shield)) continue;
    if (!eq.off && GEAR[eq.main?.k]?.hands !== 2) eq.off = it;
    else if (room >= 0) inv[room] = it;
    else (s.stash ||= []).push(it);
  }
  return s;
}
