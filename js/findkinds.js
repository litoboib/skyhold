// What a party in the Mist may find on its way and ask the player about (docs/proposals/
// TRIPS_NEXT.md, section 5), and how far out it may be told to go. Only numbers: what each answer
// does is in js/findask.js, what the card says in js/text.js ('find.'), its picture in
// js/findart.js.

// When they ask. Minutes are of play, as the player feels them.
export const ASK = {
  wait: 0.8, // hours of the trip they wait for an answer (2 minutes of play), then they choose (OWNWAY)
  first: [4, 8], // minutes after setting out before the first question
  again: [13, 17], // minutes from one question to the next: about 3 a day...
  rest: 6, // ...and never sooner than this after the last one is closed
  same: 10, // minutes more before the same kind of find comes twice running
  each: 4, // finds dealt over each quarter of the land for each day of the trip
  see: 70, // they notice one from this near...
  leave: 260, // ...and the question is over once the player leads them this far from it
  clear: 230, // no find lies nearer than this to a monster's post
  jobAgain: 24, // hours until they go back to a job's place that nobody answered about
};
// What they choose when nobody answers: the first of these that is not dangerous and can be done; else
// they walk on. (The job is asked about again the next day; only the last time do they choose.)
/** @type {Record<string, string[]>} */
export const OWNWAY = {
  vein: ['strike', 'stop'], // (the first blow is never heard; the next ones may be)
  box: ['carry', 'break'],
  camp: ['strip'],
  pack: [],
  traveler: ['keep'],
  stone: ['pass'],
  thick: ['round'],
};
// How far out they go when they lead themselves: up to this share of the land, from the wall.
/** @type {Record<string, number>} */
export const HOWFAR = { near: 0.28, half: 0.5, far: 1 };

/** The finds: `often` is how many of each lie out there beside the others. */
export const FINDS = {
  // A vein of crystals: `pays` for each blow. heard: the chance that each blow in turn draws
  // hunters; once the last is struck the vein is empty.
  vein: { often: 2, pays: 20, heard: [0, 0.2, 0.35, 0.5, 0.65], hunters: 1 },
  // A strongbox: carried it weighs a lot and opens only at home, with one good piece of gear.
  box: { often: 2, weighs: 12, breaks: 20 },
  // A cold camp: a night's sleep without a kit, or its wood. Only for those already this tired, with
  // room for this much of the wood (least).
  // found: the chance that hunters come in the night.
  camp: { often: 3, wood: 6, found: 0.5, tired: 40, least: 3 },
  // A sleeping pack round a cache: one creeps in, or all strike first. blow: the share of its
  // health each monster loses to that first blow. creep: the chance by class, else by what they do.
  pack: {
    often: 7, // (few are ready: the land is empty for days on end)
    pays: 50,
    least: 2, // no smaller pack than this
    stand: 200, // they stop this far off
    blow: 0.3,
    creep: { Assassin: 0.9, Archer: 0.7, ranged: 0.6, melee: 0.5, healer: 0.5, tank: 0.3 },
  },
  // A hungry traveler: a day's meals for everyone, for a cache they know of.
  traveler: { often: 2, pays: 75 },
  // A standing stone: crystals at its foot, and everyone hits this much harder until dawn. They only
  // ask with at least so many hours to go until then.
  stone: { often: 2, asks: 50, harder: 0.1, least: 8 },
  // A bank of thick mist with crystals behind it. Straight through: for so many hours they see only
  // this share of what they do, and hunters come so many times as often. Or round it, in so many hours.
  thick: { often: 2, pays: 60, lasts: 6, sight: 0.5, hunted: 2, round: 2 },
};
