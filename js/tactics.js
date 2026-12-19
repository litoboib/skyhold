// The party screen and the simulation share one layout. Coordinates are in world
// units, looking toward the enemy. Positive side is right, positive depth is back.
export const FORMATIONS = ['ranks', 'wedge', 'arc'];
export const PRIORITIES = ['assist', 'finish', 'guard'];

/** @param {Save} island */
export function partyPlan(island) {
  return {
    formation: FORMATIONS.find(id => id === island.formation) || FORMATIONS[0],
    priority: PRIORITIES.find(id => id === island.priority) || PRIORITIES[0],
  };
}

/** @param {Champion} c */
export function raidBeh(c) {
  if (c.role === 'tank') return 'tank';
  if (c.role === 'healer') return 'healer';
  if (c.role === 'damage' && (c.cls === 'Brawler' || c.cls === 'Assassin')) return 'melee';
  return 'ranged';
}

const rank = { tank: 0, melee: 1, ranged: 2, healer: 3 };

// Sort indices, never the roster. Portraits, hotkeys and explicit orders stay
// attached to the same people. Short parties keep each row centered.
/** @param {Champion[]} party @param {string} shape */
export function formationSlots(party, shape) {
  const order = party
    .map((c, i) => ({ i, rank: rank[raidBeh(c)] }))
    .sort((a, b) => a.rank - b.rank);
  const slots = party.map(() => ({ side: 0, depth: 0 }));
  const assign = (n, side, depth) => {
    slots[order[n].i] = { side, depth };
  };
  const count = order.length;
  if (count < 2) return slots;
  if (shape === 'ranks') {
    const front = Math.floor(count / 2);
    for (let i = 0; i < count; i++) {
      const rear = i >= front;
      const size = rear ? count - front : front;
      let col = rear ? i - front : i;
      // Shelter the last support in the middle of a three-person row.
      if (size === 3) col = [0, 2, 1][col];
      assign(i, (col - (size - 1) / 2) * 44, rear ? 56 : 0);
    }
  } else {
    // Point followed by pairs. Keep a lone trailing member on the centre line.
    for (let i = 1; i < count; i++) {
      const row = Math.ceil(i / 2);
      const sign = i === count - 1 && i % 2 ? 0 : i % 2 ? -1 : 1;
      const depth = row * (shape === 'arc' ? 16 : 32);
      assign(i, sign * row * (shape === 'arc' ? 46 : 30), sign ? depth : Math.max(32, depth));
    }
  }
  return slots;
}
