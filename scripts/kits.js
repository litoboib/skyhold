// What a party brings besides a healer, for the reports that ask what a healer is worth
//: npm run balance -- kit=full, npm run trips -- --kit=full.
//   plain: no champion's own healing: no Second Wind, no Blood Thirst, nothing of renewal, no potions
//   full:  all of it together: the tank has Second Wind, a Brawler or an Assassin Blood Thirst,
//          everyone a ring and a pendant of renewal of power 5, and five Regular healing potions
//          between them
// Sent as text into the game, once the party (S.champs) stands.
/* global S, addCls -- the game's own */
const KITS = ['plain', 'full'];
const dress = kit => {
  const full = kit === 'full';
  for (const [i, c] of S.champs.entries()) {
    if (c.role === 'tank') c.tskills = full ? ['wind'] : [];
    if (['Brawler', 'Assassin'].includes(c.cls)) {
      // (Drawn again until it is another: the same number of skills either way.)
      for (let n = 0; n < 50 && c.dskills?.includes('thirst'); n++) {
        delete c.dskills;
        addCls(c);
      }
      if (full) c.dskills[c.dskills.length - 1] = 'thirst';
    }
    if (!full) continue;
    c.eq.ring2 = { k: 'ring', b: 'ring_renewal', p: 5, n: 'Ring of renewal' };
    c.eq.necklace = { k: 'necklace', b: 'pendant_renewal', p: 5, n: 'Pendant of renewal' };
    c.inv[0] = { k: 'potion', q: i < 2 ? 2 : 1 };
  }
};

module.exports = { KITS, dress };
