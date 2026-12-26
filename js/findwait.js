// What becomes of a party's question while nobody answers it (js/finds.js): a fight puts it aside
// until it is over, and after a short while the party takes the careful answer by itself. Part of
// the game's rules (docs/PORTING.md); the numbers are in js/findkinds.js.
import { ASK, OWNWAY } from './findkinds.js';

/** @typedef {import('./findmore.js').Answer} Answer */

/**
 * Puts the open question aside when a fight begins (r.mist.held), and asks it again, with the whole
 * wait before them, once the fight is over. True when either happened at this step.
 */
export function holdAsk(/** @type {any} */ r, /** @type {boolean} */ fight) {
  const m = r.mist;
  if (fight && m.ask) {
    m.held = m.ask;
    m.ask = null;
    return true;
  }
  if (fight || !m.held) return false;
  m.ask = { ...m.held, until: r.t + ASK.wait * m.hour };
  // (A player who led them off in the fight is not told that they have walked away from it.)
  if (!m.auto) m.ask.from = { x: r.lead.x, y: r.lead.y };
  m.held = null;
  m.think = 0;
  return true;
}
/**
 * The answer they take by themselves: never a dangerous one, nor one that cannot be done, nor one
 * that gives away what is theirs. '' when there is none: then they walk on.
 */
export const ownWay = (/** @type {string} */ kind, /** @type {Answer[]} */ answers) => {
  const can = answers.filter(a => !a.danger && !a.off).map(a => a.k);
  return (kind === 'job' ? can[0] : OWNWAY[kind]?.find(k => can.includes(k))) || '';
};
