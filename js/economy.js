// Money: what work and favours pay, what things with no table of their own cost, and the open
// market (docs/proposals/ECONOMY.md). All of it is in mana crystals, and each number here is the
// only place to change it. Prices that belong to one thing stand with that thing: buildings and
// furniture (buildings.js), promotions, skins and the portal (champions.js), runes (gear.js). What
// the Mist, contracts, chests and dungeons pay is in dungeons.js (TRIP.crystals, TRIP.jobs,
// DELVE.chestCrystals, DUNGEON.crystals).
export const PAY = {
  day: 60, // a day's work, from the townsfolk, in equal parts...
  at: [12, 17], // ...at these hours: noon and 5 pm
  promise: 75, // a champion's promise fulfilled, once each
  well: 25, // the cache by the well
  tournament: 50, // the daily tournament's winner (while it is on hold nobody wins)
};
export const COST = {
  wall: 100, // the walls: this much times the level
  inn: 600, // the inn: this much times the level it is at (a night there: INN in js/lodge.js)
  repair: 5, // mending gear: for every 25 points of wear, all pieces together
  lantern: 50, // for a trip into the Mist
  watchtower: 100,
  torch: 25, // a lantern made on the way
  nook: 20, // furniture a champion buys for their room from their own purse, once
};
// The daily tournament is on hold (the owner, 23 December 2026). true brings it back: its button
// and what the journal says of it (js/journal.js), and its rule (js/hold.js).
export const TOURNAMENT = { on: false };
// The open market (js/market.js): the town sells as much as it likes, and buys as much as it can
// pay. Every sale lowers that good's price by a fixed share, with no lower limit, so everything
// sold in one go brings at most price × slow: selling a hoard at once brings little. Each day the
// price wins back a share of what it has lost.
export const MARKET = {
  // price: what the first one brings when none was sold lately. slow: how many sold bring that
  // down to about a third (37%). They follow what a champion makes in a day of work (75 food on a
  // farm at first and 150 with practice, 6 herbs in a herb garden, about 4 wood and 4 stone on
  // patrol), so that one champion working for the market earns the town about PAY.day once the
  // price has settled.
  goods: {
    food: { price: 1.45, slow: 100 },
    wood: { price: 14, slow: 8 },
    stone: { price: 14, slow: 8 },
    herbs: { price: 21, slow: 8 },
  },
  back: 0.5, // the share of what a price has lost that it wins back in a day
  days: [0.9, 1, 1.1], // prices are a little lower or higher from one day to the next
  // Buying costs this many times the full price, however much was sold; the visiting trader takes
  // `guest` times that for their own good. The least that buying can cost (1.6 × 0.9 × 0.9 = 1.3)
  // must stay above the most that selling can bring (1.1): nobody gets rich by buying and selling.
  markup: 1.6,
  guest: 0.9,
  lots: { buy: [2, 10], sell: 10 }, // with one tap (selling: or everything)
};
