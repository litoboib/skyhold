// What makes one champion move a little differently from the next: four numbers from 0 to 1 that
// are always the same for the same champion (from their name), so that nothing has to roll dice.
// How the party walks (js/follow.js) and how it stands in a fight read them.
/** @param {{ name: string }} u @returns {number[]} */
export function manner(u) {
  let h = 7;
  for (const ch of u.name) h = (h * 31 + ch.charCodeAt(0)) % 99991;
  return [h % 101, h % 89, h % 71, h % 61].map((n, i) => n / [100, 88, 70, 60][i]);
}
/** A value of a pair [least, more] from the tables: least for a share of 0, least + more for 1.
 * @param {number[]} range @param {number} share */
export const between = ([least, more], share) => least + more * share;
