// Money: what work and favours pay, what things with no table of their own cost, and the open
// market (docs/proposals/ECONOMY.md). All of it is in mana crystals, and each number here is the
// only place to change it. Prices that belong to one thing stand with that thing: buildings and
// furniture (buildings.js), promotions, skins and the portal (champions.js), runes (gear.js). What
// the Mist, contracts, chests and dungeons pay is in dungeons.js (TRIP.crystals, TRIP.jobs,
// DELVE.chestCrystals, DUNGEON.crystals).
export const PAY = {
  day: 60, // a day's work, from the townsfolk: half at noon and half at 5 pm
  promise: 75, // a champion's promise fulfilled, once each
  well: 25, // the cache by the well
  tournament: 50, // the daily tournament's winner (while it is on hold nobody wins)
};
export const COST = {
  wall: 100, // the walls: this much times the level
  inn: 600, // the inn: this much times the level it is at
  repair: 5, // mending gear: for every 25 points of wear, all pieces together
  lantern: 50, // for a trip into the Mist
  watchtower: 100,
  torch: 25, // a lantern made on the way
  // What champions buy themselves, from their own purse.
  supper: 1,
  nook: 20, // a piece of furniture for their room, once
};
