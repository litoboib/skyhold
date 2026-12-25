// What the town's buildings do, in numbers (a table of its own, so that the buildings' sentences
// and the jobs' sentences can both read it: js/buildings.js, js/jobtables.js).
// The rules and every sentence that names one of these read it here.
export const WORKS = {
  forge: 0.06, // more attack for every champion, for each level
  barracks: 0.06, // more health for every champion, for each level
  workshop: 0.1, // more wood and stone from the dungeon, for each level
  watch: 0.04, // less damage in a dungeon break, for each level of the watchtowers...
  wall: 0.08, // ...and for each level of the walls
  posts: 3, // guard posts without a watchtower
  towerPosts: 2, // and those each watchtower adds
  gear: { ore: 3, wood: 2 }, // what a smithy uses for one piece of gear
};
