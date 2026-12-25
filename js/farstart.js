// How far out a party is sent when the player has not said: only halfway while the town has yet to
// bring a trip home, and whenever nobody going has more than 1 star; else to the far edge. The owner's
// choice (docs/proposals/MIST_DANGER.md): far out is where parties die, so it is the player who sends
// the new and the weak there. Part of the game's rules; the guild's page shows it (js/guildgo.js).

/**
 * Where they start, and why it is not the far edge ('' when it is).
 * @param {{ champs: { star: number }[], tripsHome?: number }} s the town
 * @returns {{ far: 'half' | 'far', why: '' | 'first' | 'weak' }}
 */
export function farStart(s) {
  if (!s.tripsHome) return { far: 'half', why: 'first' };
  if (s.champs.length && s.champs.every(c => c.star <= 1)) return { far: 'half', why: 'weak' };
  return { far: 'far', why: '' };
}
