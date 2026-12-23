// Town life data: expeditions' skill affinities, wandering, leisure, wishes, room talk, weather,
// personalities and resilience.
export const SKI = { forage: '🌿', wood: '🪓', mine: '⛏️', hunt: '🏹' },
  SKN = { forage: 'Foraging', wood: 'Woodcutting', mine: 'Mining', hunt: 'Hunting' };
export const AFF = {
  forage: { healer: 1.4, enhancer: 1.2 },
  wood: { tank: 1.3, Brawler: 1.3 },
  mine: { tank: 1.4, Brawler: 1.4 },
  hunt: { Archer: 1.5, Assassin: 1.4, sabotager: 1.2 },
};
// Town wandering (js/wander.js). Idle champions walk the roads at `speed` (map % per second),
// pausing at crossroads (`pause` chance), at most `show` at once. Each hour, each wanderer has
// `find` chance to pick up `amt` of a resource or else `item` chance to find a consumable
// (×`curious` for Curious champions), gains `cheer` mood, and every pair has `meet` chance to
// run into each other (bond `bond`, or a quarrel for clashing personalities). `log` is how many
// recent wanderings are remembered; a wanderer shows ✨ for `fresh` hours after a find.
export const WANDER = {
  speed: 4,
  pause: 0.35,
  show: 10,
  find: 0.048,
  res: ['wood', 'stone', 'herbs', 'food'],
  amt: [2, 6],
  item: 0.01,
  curious: 2,
  cheer: 0.3,
  meet: 0.02,
  bond: 2,
  log: 30,
  fresh: 3,
  spots: ['well', 'old barrels', 'smithy', 'lodge', 'market stalls', 'hedges', 'gate'],
};
// Free time (js/wander.js). Champions with no job pick a spot to spend it, by weight `w` and
// their personality (`likes`), and stay `stay` hours (min, max) before choosing again. Only
// spots with live:true are used. `bld` names the town building a spot needs (not wrecked);
// the lodge needs the lodge. Each hour a spot adds `cheer` mood and bonds everyone there by
// `bond`. Taverns, restaurants and other amenities are planned: give one a building in BLD and
// live:true here.
export const LEISURE = {
  stay: [2, 6],
  spots: {
    wander: { e: '🚶', n: 'Wandering the town', w: 1, live: true },
    lodge: { e: '🛋️', n: 'Relaxing at the lodge', w: 1, cheer: 0.6, bond: 0.3, live: true },
    tavern: { e: '🍺', n: 'Drinking at the tavern', w: 1, bld: 'tavern', cheer: 0.8, bond: 0.6 },
    restaurant: { e: '🍲', n: 'Dining at the restaurant', w: 1, bld: 'restaurant', cheer: 1 },
  },
  likes: {
    Curious: { wander: 2.5 },
    Cheerful: { wander: 1.5, tavern: 2 },
    Loner: { lodge: 2, tavern: 0.3 },
    Shy: { lodge: 1.6 },
    Calm: { lodge: 1.3 },
    Proud: { restaurant: 1.5 },
  },
};
// Champion wishes: furniture each personality tends to want in their own building (their
// workplace, the guardhouse for guards, the lodge for everyone else). Each champion wants
// `count` pieces; every wish that is placed there raises their happiness target by `hap`.
export const WISH = {
  count: 2,
  hap: 6,
  likes: {
    Cheerful: ['couch', 'lamp', 'table'],
    Brave: ['statue', 'barrel', 'table'],
    Shy: ['chair', 'plant', 'shelf'],
    'Hot-headed': ['barrel', 'statue'],
    Calm: ['plant', 'rug', 'lamp'],
    Proud: ['statue', 'rug', 'couch'],
    Kind: ['table', 'plant', 'chair'],
    Loner: ['shelf', 'chair', 'lamp'],
    Curious: ['shelf', 'statue', 'lamp'],
    Stubborn: ['chair', 'barrel'],
  },
};
// What champions say when you chat with them inside a building.
export const ROOMTALK = {
  warm: [
    'Good to see you. Any news from the dungeon?',
    'I could get used to a quiet day like this.',
    'Did you hear that noise from the portal last night?',
    'Next run, I’ve got your back.',
    'This place feels more like home every day.',
    'I saved you a seat by the fire.',
  ],
  clash: [
    'Can’t you see I’m busy?',
    'Oh. It’s you.',
    'Go bother someone else.',
    'I don’t need your advice.',
  ],
};
export const WX = {
  clear: { e: '☀️', n: 'Clear', d: 'Fair skies. No effects.' },
  cloudy: { e: '⛅', n: 'Cloudy', d: 'Gray skies. No effects.' },
  rain: { e: '🌧️', n: 'Rain', d: 'Farms grow 25% more food.', farm: 1.25 },
  storm: {
    e: '⛈️',
    n: 'Storm',
    d: 'All production is 25% slower, and patrols find nothing.',
    all: 0.75,
    nopat: 1,
  },
  fog: { e: '🌫️', n: 'Fog', d: 'Patrols find nothing in the mist.', nopat: 1 },
  snow: { e: '🌨️', n: 'Snow', d: 'Farms grow 30% less food.', farm: 0.7 },
  heat: {
    e: '🥵',
    n: 'Heatwave',
    d: 'Farms grow 15% less food, and lodge residents are a little less happy.',
    farm: 0.85,
    hap: -5,
  },
  wind: { e: '🍃', n: 'Windy', d: 'Brisk winds. No effects.' },
};
export const WXS = {
  Spring: ['clear', 'clear', 'cloudy', 'rain', 'rain', 'storm', 'fog'],
  Summer: ['clear', 'clear', 'clear', 'heat', 'heat', 'storm', 'cloudy'],
  Autumn: ['cloudy', 'cloudy', 'rain', 'wind', 'wind', 'fog', 'clear'],
  Winter: ['snow', 'snow', 'cloudy', 'clear', 'fog', 'storm', 'clear'],
};
export const WXL = ['12–4 AM', '4–8 AM', '8 AM–12 PM', '12–4 PM', '4–8 PM', '8 PM–12 AM'];
export const PERS = {
  Cheerful: 'Lifts the mood of everyone around them.',
  Brave: 'Faces danger head-on.',
  Shy: 'Quiet, and slow to open up.',
  'Hot-headed': 'Quick to anger and quicker to act.',
  Calm: 'Steady under pressure.',
  Proud: 'Hates to lose, and hates to be pitied.',
  Kind: 'Looks out for the weaker champions.',
  Loner: 'Prefers peace and quiet to company.',
  Curious: 'Always wandering off to explore.',
  Stubborn: 'Never backs down once decided.',
};
export const CLASH = {
  'Hot-headed': ['Proud', 'Stubborn', 'Calm'],
  Proud: ['Hot-headed', 'Proud'],
  Stubborn: ['Hot-headed', 'Stubborn'],
  Loner: ['Cheerful'],
};
export const RESI = {
    wood: '🪵',
    stone: '🪨',
    crystals: '◆',
    food: '🌾',
    herbs: '🌿',
    ore: '⛏️',
    potion: '🧪',
    essence: '✨',
  },
  RESN = {
    wood: 'Wood',
    stone: 'Stone',
    crystals: 'Crystals',
    food: 'Food',
    herbs: 'Herbs',
    ore: 'Ore',
    potion: 'Potions',
    essence: 'Star essence',
  };
