// The opening of a new town (docs/proposals/OPENING.md): every amount in it. The rules are in
// js/opening.js and js/openingstreet.js, the screens in js/openingview.js and js/openingtown.js.
// Distances are in level units (40 to a unit of the 3D town), times in seconds.
export const OPENING = {
  // The five who answer the call, one of each. The one the player chooses is the main character.
  five: [
    { role: 'tank' },
    { role: 'healer' },
    { role: 'damage', cls: 'Assassin' },
    { role: 'damage', cls: 'Archer' },
    { role: 'damage', cls: 'Mage' },
  ],
  star: 4, // the chosen one's stars...
  tier: 2, // ...and potential, 0-4, whoever it is (HERO.tier in js/champions.js: above average)
  others: 1, // the stars of the other four (their potential is rolled, as for any newcomer)
  // When the guard sends the player into the Mist: 0, right after the first fight in the goblin town
  // (as OPENING.md plans it); else he asks for this many more wins there first, and then comes and
  // speaks of the Mist by himself.
  mistAfter: 0,
  along: 2, // how many of them go along on the first journey
  // Looks rolled for those with no figure of their own (js/atelier.js: how many there are of each).
  // The tank and the mage have one, which any of these would take away.
  looks: { cut: 7, face: 4, hair: 8, skin: 5 },
  plain: ['Mage', 'tank'],
  // A man or a woman, rolled too: else it would go by the name, and a new name would change it.
  // (The healer's own robe and hair go with the usual figure.)
  frames: ['Assassin', 'Archer'],
};
// The fight in the street: guards hold it against goblins, and five of them are the player's.
export const STREET = {
  w: 780,
  h: 930,
  start: { x: 390, y: 870 },
  road: { x: 270, w: 240, y: 150 }, // between the houses, from the barricade south
  square: { x: 210, w: 360, y: 720 }, // where it opens, at the south end
  alleys: [
    { y: 480, h: 60 },
    { y: 300, h: 60 },
  ],
  // The guards. They wear the goblins down but leave the last blow to the player.
  guards: [
    { x: 372, y: 505 },
    { x: 440, y: 360 },
  ],
  // (stands: how many goblin blows one can take.)
  guard: { stands: 90, atk: 7, spd: 80, cd: 1.3, leash: 130 },
  // The goblins, measured by whoever was chosen, so that the fight is as long and as gentle for a
  // healer as for an assassin: one takes about `blows` plain blows of theirs, and its own blow takes
  // `bite` of their full health (one blow in five hits double, as everywhere).
  foe: { blows: 7, bite: 0.006, spd: 78, cd: 1.6 },
  // They come in waves: where each comes from.
  waves: [
    [{ x: 398, y: 480 }],
    [
      { x: 735, y: 510 },
      { x: 690, y: 510 },
    ],
    [
      { x: 45, y: 330, captain: true },
      { x: 90, y: 330 },
    ],
  ],
  pause: 1.6, // between waves
  near: 235, // this close to the first goblin, the talk turns from walking to fighting
  circles: 3, // the captain draws at most this many red circles...
  again: 4, // ...this far apart, until the player has stepped out of one
  end: 2.5, // the last goblin has fallen: this long until the guard has spoken
  // Goblins and guards who go on fighting beyond the barricade. Only seen: nobody can reach them.
  beyond: [
    { x: 330, y: 84 },
    { x: 452, y: 66 },
  ],
};
