// Dungeon data: the goblin-held town (level 1), dungeon breaks, dungeon levels and exploring.
// Monsters themselves are in js/monsters.js.
// Dungeon level `level` is the goblin-held town (js/raid.js startTown). Placeholder balance.
// World units are pixels of the town map; times are in seconds.
export const RAID = {
  level: 1,
  w: 900,
  h: 2300,
  view: 520, // how much of the town's width fits on screen
  // Goblin camps from the south gate to the town hall: 100 goblins in total.
  camps: [
    { name: 'South gate', x: 450, y: 2040, n: 8 },
    { name: 'Market row', x: 300, y: 1790, n: 10 },
    { name: 'Smithy lane', x: 600, y: 1530, n: 12 },
    { name: 'Old well', x: 430, y: 1290, n: 10 },
    { name: 'Granary', x: 260, y: 1050, n: 14, mini: 1 }, // (the Granary Troll: js/troll.js)
    { name: 'Temple steps', x: 630, y: 810, n: 12 },
    { name: 'Barracks ruins', x: 390, y: 570, n: 16 },
    { name: 'Town hall', x: 450, y: 340, n: 18, boss: 1 },
  ],
  gobHp: 6, // goblin health and attack, times a level-1 dungeon monster (mon() in combat.js)
  // (1.35 until 1 January 2027, then 15% more by the owner's word, for healers to matter:
  // docs/proposals/HEALER_WORTH.md. Goblin town, road and Mist; deeper levels have DUNGEON.monAtk.)
  gobAtk: 1.5525,
  // Armor is taken off a blow, but this share of it always gets through to a champion (the owner,
  // 1 January 2027: "the armour rule"). Blows on monsters go by their armor alone, as before.
  through: 0.4,
  bossHp: 12, // the warchief at the town hall
  bossAtk: 2.5,
  // The goblins grow with the party's stars (the owner, 27 December 2026: "Tougher as the stars go
  // up"): their health and attack, the troll's and the warchief's too, times this at an average
  // of 1, 2, 3... stars; up to an average of `from` (a 2-star and two 1-star champions) they are as
  // they were, and so they are on a new town's first journey, whoever goes. The Mist's do not grow.
  gobGrow: { from: 4 / 3, hp: [1, 1.3, 1.75, 2.75, 4.3], atk: [1, 1.5, 2.4, 3.75, 5.9] },
  gobSpeed: 70,
  gobCd: 1.1, // seconds between goblin attacks
  heroDmg: 1,
  atkCd: { tank: 1.1, melee: 0.9, ranged: 1.2, healer: 1.2 },
  speed: { tank: 85, melee: 95, ranged: 90, healer: 90 },
  // Mana: full at the start of each battle. It never refills in combat (only a mana tonic
  // restores it then); out of combat it comes back at manaRest per second.
  mana: { tank: 150, melee: 150, ranged: 150, healer: 300 },
  manaRest: { tank: 5, melee: 5, ranged: 5, healer: 7 },
  // Out of combat (RAID.calm seconds without attacking, casting, being hit or standing within an
  // awake monster's reach, plus calmReach, and with no awake monster after anyone of the party),
  // health comes back at hpRest of the maximum per second, and mana at manaRest per second.
  calm: 8,
  calmReach: 30,
  hpRest: 0.03,
  // The tank's Taunt (the others' skills: js/skills.js). Cheap (the owner, 26 December 2026): a
  // tank's mana comes back only at rest, and holding the monsters is what they are for.
  skill: { tank: { mp: 15, cd: 8 } },
  tauntR: 200, // taunt radius
  // Enhancers and sabotagers who act by themselves keep their mana for a fight with this many
  // monsters awake, or a captain or a boss.
  real: 3,
  // Abilities on the battle's button wheel (the rest go in a row beside it). With the attack button that
  // is six; 4 here goes back to five. The first four circles always show, the fifth only for a skill.
  wheel: 5,
  wallAt: 0.4, // tanks raise Shield Wall below this share of health...
  wallTakes: 0.5, // ...taking this share of the damage...
  wallTime: 5, // ...for this long
  wallCd: 20,
  // Tank's Sweeping Slash, aimed by hand: a half circle in front of them, hitting and drawing
  // every monster inside, and knocking them back a little (push; the tank's own fighting does
  // not use it).
  // Healer's Shield Bubble: tap it, then an ally within r; they soak pow x their max health of
  // damage for time seconds.
  bubble: { r: 180, mp: 25, cd: 10, time: 5, pow: 0.3 },
  sweep: { r: 70, arc: Math.PI, cd: 1.5, pow: 0.9, threat: 40, push: 20 },
  tauntTime: 6,
  tankThreat: 4, // tanks draw this many times more attention per point of damage
  // Every skill of a tank angers monsters besides (the owner, 26 December 2026; Taunt and Sweeping
  // Slash have theirs above): Shield Wall and Second Wind every awake monster within tauntR, Shield
  // Bash the one struck. (drawOn in js/aggro.js)
  tankDraw: { wall: 30, wind: 30, bash: 40 },
  healThreat: 0.3,
  retreatAt: 0.45, // melee fall back to the healer below this share of health...
  returnAt: 0.7, // ...and rejoin the fight above this
  healerBack: 150, // how far behind the tank healers and ranged stay
  rangedBack: 120,
  // In a party without a tank, a healer or shooter who comes first stops backing away once they are
  // that far from the nearest monster. Off until the owner decides: docs/proposals/MIST_DANGER.md.
  firstStands: false,
  kiteAt: 70, // healers and ranged step away from goblins closer than this
  shootRange: 230,
  // A critical blow: how often one lands (assassins this much more often), and how many times as hard
  // (theirs; under an enhancer's Edge this much more on top). A monster's ordinary hits have their own.
  crit: { chance: 0.1, assassin: 0.25, blow: 1.5, deep: 2.2, edge: 0.5, foe: 0.2, foeBlow: 2 },
  // Two friends (or anyone and a tank) striking one monster `within` seconds: the second hits `blow`
  // times as hard, once `every` so many seconds. friends: how close they must be.
  combo: { within: 0.8, blow: 1.25, every: 5, friends: 30 },
  // A good friend within r may step into a blow that would kill: this often, for this share of it.
  save: { friends: 60, r: 150, chance: 0.35, takes: 0.6 },
  splash: { r: 45, pow: 0.4 }, // what a mage's ordinary bolt does to those beside its mark
  hand: 34, // how far a skill struck hand to hand reaches
  leap: 90, // how far a spell jumps from one monster to the next (type `chain`)
  // The necromancer's dead: `most` at once, with these shares of the monster's health and of the
  // necromancer's attack. A kill gets up by itself this often. One further off than `stray` crumbles
  // for the next.
  risen: { most: 3, hp: 0.6, atk: 0.35, chance: 0.3, stray: 600 },
  healRange: 280, // reach of any heal without its own range
  healBase: 20, // heal = healBase + healer attack x healAtk
  healAtk: 4,
  // A healer's own spells wait until an ally is this hurt (share of health left), so mana goes
  // where it matters: group when 2 allies are under `group` (3 with more than 3 champions there,
  // as in a town's defense), a quick heal at once under
  // `urgent`, a long cast under `cast`, heal over time under `hot`, otherwise a quick heal
  // under `instant`.
  healAt: { group: 0.75, urgent: 0.35, cast: 0.6, hot: 0.75, instant: 0.5 },
  dragMin: 10, // a finger moving this many pixels is not a tap
  holdMs: 450, // holding a finger this long on a monster shows its card (js/moninfo.js)
  // Ranged shots and spells can miss: one hits with the champion's accuracy (acc, archers + accArcher,
  // an enhancer's Focus makes every one hit) minus the monster's agility (agi in js/monsters.js), in percent,
  // never below hitMin. Melee blows always land.
  acc: 90,
  accArcher: 10,
  hitMin: 30,
  // How hard a boss's heavy blow (the red circle) lands, as a share of its attack. Since a boss and
  // those beside it really reach each other (wider(), js/raidfight.js) it strikes far more often:
  // at a quarter, a 1★ party wins and loses as many on level 1 as it did before (1,000 battles).
  bossBlow: 0.25,
  // The red circle under a captain's or a boss's heavy blow: it fills for `time` seconds, then hits
  // the one it was meant for with `blow` times the attack (about 2.5 ordinary blows: one of those in
  // five hits double) and anyone beside them with `beside`. Champions the player does not lead step
  // out by themselves, once they have seen it: after `late` seconds, [least, up to this much more].
  // It is `r` wide, a boss's `boss`.
  circle: { time: 1.25, blow: 3, beside: 1, late: [0.4, 0.65], r: 29, boss: 40 },
  // Breaking a cast (js/raidcasts.js): a skill marked `breaks` that lands before the bar over a
  // monster's head is full ends it. Champions who act by themselves see it `breakLate` seconds late.
  breakLate: 1,
  // Every tank's Shield Bash: pow x attack to one monster within r, which is dazed for `daze`
  // seconds (never a boss). With only a casting monster further off, up to `seek`, they run to it.
  bash: { mp: 20, cd: 8, pow: 1.2, daze: 1.5, r: 70, seek: 220 },
  // The goblin shaman's chant: `time` seconds, then all awake goblins within r of it hit `more`
  // harder for `lasts` seconds. The first comes `first` seconds after waking, the next `every` later.
  chant: { time: 3, first: 1, every: 14, r: 200, more: 0.3, lasts: 8 },
  // The powder goblin: with a champion within `from`, it lights its fuse and runs at them, `haste`
  // times as fast, for `run` seconds; then it stands on a red circle (r) until it bursts, `circle.time`
  // later. blow: times its attack; own: what goblins in it lose, as a share of a plain one's health.
  fuse: { from: 220, run: 1.75, haste: 1.5, r: 42, blow: 3, own: 0.45 },
  // How the party walks with its leader out of combat (js/follow.js). Distances are in level
  // units, times in seconds. A pair [least, more] differs a little from champion to champion
  // (js/manner.js). Nobody is held in a formation: the one the player chose says who walks in front
  // and who behind, and which side each of them likes.
  follow: {
    // The leader sets off: each lets them get `slack` away from where they stood, and then takes
    // `react` to follow ([least, more]: each follower has a part of it to themselves)...
    slack: [16, 10],
    react: [0.08, 0.3],
    ahead: [0.08, 0.2], // (one whose place is in front of the leader: sooner, and with no slack)
    notice: [0.15, 0.5], // the leader turns sharply: each walks straight on this long before they see it
    turn: [2.6, 1.6], // ...and comes round to a turn of the leader's this fast (radians a second)
    sees: [0, 36], // ...which they see coming from this far up the leader's trail
    ease: [0.36, 0.3], // ...trails this long behind where they mean to be, so nobody is rigid...
    near: [3, 4], // ...and stands still once this close to it
    accel: 320, // speed gained or lost each second
    least: 22, // nobody creeps along slower than this
    loose: { walk: 20 }, // a leader who moved less than this is not worth a step
    // The leader stops: each walks on for `halt` and then slows (at this share of accel), coming to
    // rest wherever that leaves them; sooner when that close behind someone.
    halt: [0.05, 0.4],
    brake: [0.55, 0.45],
    short: 34,
    on: 0.85, // those behind walk on only while further back than this share of their distance
    // Standing, they stay where they are. They move only when further than `far` beyond their own
    // distance from the leader, less than `depth` of their distance behind them (or in front, for
    // those who walk in front), by `keep`, or too close to someone; then after `react` (shove: when too
    // close), at `pace` of their speed: a stroll, not a race. Who gets no nearer for `vain` seconds
    // (their place is behind a wall or off the land) stays where they are.
    rest: {
      far: 70,
      depth: 0.5,
      keep: 14,
      react: [0.7, 1.1],
      shove: [0.25, 0.35],
      pace: 0.7,
      vain: 1.5,
    },
    hurry: { from: 36, full: 100, more: 0.3 }, // left behind: up to this much faster than usual
    file: 34, // in a narrow passage they walk one behind another, this far apart
    space: 26, // walking, they lean away from anyone closer than this
    body: 16, // ...and never step closer to anyone nearer than this
    pass: 28, // how far to the side they step to let the leader by...
    wayAhead: 52, // ...when standing this close in front of a leader who is coming their way
    dodge: 3, // ...gathering speed this many times faster than usual
    wait: 150, // in front of a leader who comes their way, but not in it: they wait this near
    sway: 5, // nobody keeps to a line exactly: how far they wander to each side of theirs...
    drift: 7, // ...and ahead of or behind their place
    // Sides. Each keeps to the side of the leader's way they are on (they change over when the
    // leader's turn has left them `keep` on the other), two of one row on one side walk `stagger`
    // one behind the other, and after `own` seconds straight ahead they move back to the side the
    // formation gives them, `shift` a second.
    keep: 12,
    stagger: 24,
    own: 2.5,
    shift: 18,
    bend: 0.35, // the leader turning more than this (radians) is not walking straight ahead
    swing: 4, // how fast those walking in front come round when the leader turns (radians a second)
    trail: 9, // the leader's steps are remembered this far apart...
    steps: 24, // ...and this many of them
    back: 35, // which way the party looks: the way the leader went over this last stretch
  },
  // The aggro bar the tank reads (js/aggro.js). A monster still on the tank is slipping once the
  // next champion's bar is `slip` full; such a one counts `slipFar` further off than one already
  // lost. A lost monster counts by how far it is from hitting its mark, plus `run` of the tank's own
  // way to it; less when its mark is the healer, the champion the player leads, or badly hurt. The
  // tank changes its mind only for one that needs it `keep` more.
  aggro: { slip: 0.8, slipFar: 60, run: 0.35, healer: 30, led: 20, hurt: 40, keep: 25 },
  // How champions stand and move in a fight (js/fightstand.js). Distances in level units, times in
  // seconds, angles in radians.
  stand: {
    react: [0.12, 0.25], // a champion takes this long to notice that a fight has begun ([least, more])
    lull: 1.5, // ...again after this long without one
    // Hand to hand: two on one monster stand `arc` apart round it (counting those within `ring` of
    // their reach); one closer than `apart` to a friend moves round, at `shuffle` of their speed.
    arc: 1,
    ring: 30,
    apart: 20,
    shuffle: 0.6,
    leash: 1, // one who holds their ground stops this far short of the end of their leash
    // Shooters, casters and healers. Pressed (a monster within kiteAt) they give ground, `flee` at a
    // time, until it is `clear` further off: `run` times their speed while it is within kiteAt.
    // They go away from every monster within `sense`, and `home` as much toward their own side.
    sense: 110,
    home: 0.5,
    flee: 60,
    clear: 20,
    run: 1.15, // (the owner's choice, 25 December 2026: docs/proposals/PARTY_AI_MEASURED.md)
    // Where their leash or a wall ends the straight way they look at `ways` ways all round, past no
    // monster closer than `pass`, and keep to the one they took unless another leaves the monsters
    // `same` further off.
    ways: 12,
    pass: 14,
    same: 15,
    // They keep their spot until it is `slack` from where the party's shape would have them, and
    // then walk until within `near` of that.
    // Behind the tank of a leader who is walked about: how far (close enough to heal and shoot past
    // him while he moves), and which ways they try, from straight back (the healer the other hand first).
    reach: { healer: 100, ranged: 85 },
    behind: [0.25, -0.25, 0.7, -0.7, 1.1, -1.1],
    left: 300, // one further than this from the leader first catches up
    slack: 45,
    near: 8,
  },
  aggroR: 130, // a monster notices the party this close (with a clear line to them)
  // Monsters stand in packs spread over their room: each pack a random size from packMin to
  // packMax, packs at least packGap apart (in the open town, within packSpread of the camp).
  // A monster that notices the party wakes its own pack, and sleeping monsters within packCall
  // of the woken join in.
  packMin: 1,
  // Parties went from 5 champions to 3 (PARTY_MAX): each camp holds this share of its monsters
  // (rounded, at least one). Half keeps level 1 close to how it played with 5 (balance report).
  share: 0.5,
  packMax: 6,
  packGap: 110,
  packSpread: 150,
  packCall: 60,
  loseDead: 3, // the raid fails when this many champions fall
  lootWin: 3, // loot compared with a normal level-1 win
};
// A trip into the Mist (js/mist.js, js/trip.js; docs/proposals/THE_MIST.md, sections 2, 5 and 6).
// Hours and days are the game's: a day is one hour of play, an hour two and a half minutes. The
// party's own time runs faster while it sleeps, so a trip takes less play than its length.
export const TRIP = {
  days: 7, // then the party is pulled home from wherever it stands
  rest: 30, // days before a champion who came home can go out again
  // Food, all of it from the town's pantry.
  ration: 1, // what each champion eats a day
  mealAt: 12, // hours after setting out of the first meal; then one every 24
  hunger: 3, // of 100, what the hunger bar loses each hour once a meal is missed; at 0 they die
  // Sleep. One camp kit is one night.
  sleep: 8, // hours
  sleepSpeed: 4, // how many times faster the party's time runs meanwhile
  fatigue: 3.75, // of 100, gained each hour awake (more in rain, snow and under a heavy load)
  rested: 12.5, // of 100, slept off each hour
  // Ambushes: the chance each hour that a monster comes hunting (two at night with no lantern).
  ambush: { day: 0.1, night: 0.18, asleep: 2, grace: 2 }, // asleep: times as likely; none in the first hours
  // The outskirts fill again: hours until a slain monster (never a boss) or an emptied gathering
  // site is back, once no champion is within `far` of it.
  refill: { hours: 48, far: 500 },
  // Herbs and ore at each gathering site, beside its wood and stone (5 near the wall, 5 more for
  // each zone deeper): this many per zone, only whole ones, so ore starts in the second zone.
  // A normal trip brings home about 20 herbs and 10 ore (they weigh half as much: js/pack.js).
  finds: { herbs: 1, ore: 0.5 },
  // Crystals: the chance that a monster carries any, and then 1 to 4 times `each`, by how deep its
  // camp lies. A zone's boss always carries `boss`. A first trip of three brings about 3,750 home,
  // and a fifth more if the player answers when they find something (js/findkinds.js).
  crystals: { chance: 0.135, each: 25, boss: 300 },
  // The notice board (js/contracts.js): what each kind of job pays when it is done, `scout` more
  // for each rescued scout (the first two), and `part` when the party took the easy way out.
  jobs: { rescue: 100, hunt: 150, relic: 125, trade: 100, defend: 175 },
  scout: 25,
  part: 25,
  // Landing just outside the town's wall: how far from it, and how far from the nearest camp.
  land: { wall: 60, side: 70, camp: 250 },
  // How much of a boss's walk in front of its lair it does: 1 the whole round, 600 long and right
  // through the camps of zones 3 and 4; 0.5 half as far; 0 it waits at its lair. The owner's choice
  // (docs/proposals/MONSTERS_NEXT.md has what each would change).
  round: 1,
  step: 0.05, // seconds of battle in one step while the player is elsewhere
  burst: 1500, // the most steps in one go, so catching up never freezes the game
  save: { calm: 30, fight: 2 }, // seconds between the trip's own saves
  // How the party behaves by itself (js/tripmind.js). Shares are of full health or mana.
  mind: {
    every: 0.5, // seconds between decisions
    rest: 0.75, // someone below this share of health: stop and rest...
    mana: 0.5, // ...or below this share of mana...
    ready: 0.97, // ...until everyone is back to this
    risk: 0.45, // the share of its health the party will expect to lose in a fight it picks
    tired: 70, // fatigue at which it camps even by day
    bed: 25, // fatigue at which it goes to bed at night
    camp: 260, // it sleeps no nearer than this to a monster's post
  },
};
// Dungeon breaks: when the break timer runs out, part of the next uncleared level's monsters
// climb out and march on the town, in waves. Every champion in town defends (not chefs, workers
// or anyone on a trip). These fights give no levels, loot or drops. Monsters that reach
// the town gate kill residents and damage buildings (walls and watchtowers soften the damage).
export const BREAK = {
  share: 0.25, // of the level's monsters that invade (never its boss)
  wave: 6, // monsters per wave
  waveGap: 14, // seconds between waves (the next one comes early once the field is clear)
  march: 0.6, // marching speed, as a share of the monster's normal speed
  // The longest a monster can be at the gate without getting in (seconds). It gets in on reaching a
  // spot that slides along the gate, normally within 4 seconds. On a slow phone the spot can move
  // on by more than a monster's reach each step: some never quite got there, and the battle went on
  // for ever.
  atGate: 6,
  residents: 0.5, // share of residents killed if every invader gets through
  hits: 6, // attacks on buildings if every invader gets through
  guard: 0.25, // guards on watch fight with this much more health and attack (half on patrol)
};
// Dungeon levels are fought in real time on the same engine as the raid (raid.js).
// Monster health, attack and defence come from mon(L) in combat.js, which grows 10% per level,
// times the multipliers here. Raise them to make the climb harder.
export const DUNGEON = {
  monHp: 10, // times a monster's base health at this level
  monAtk: 1.6, // times its base attack
  monDef: 1, // times its base armour
  bossHp: 12, // the guardian waiting at the end of every bottleneck level (each 5th level)
  bossAtk: 2.5,
  perRoom: 6, // monsters per room at level 1...
  perRoomGrow: 0.05, // ...plus this many more for each level
  // What wins pay (winPays in js/raid.js), of any level: the day's first win pays `first`, and each
  // further win that day `again` of the one before, rounded down. Levels below the goblin town pay
  // `deeper` more for each level down.
  crystals: { first: 60, again: 0.5, deeper: 20 },
};
// Exploring a level at your own pace (js/delve.js): the party goes only where you send it, and
// champions hold their ground unless set to engage.
export const DELVE = {
  // A level is a grid of spaces, `cols` wide, each `slot` [w, h] big. The main way winds up from
  // the entrance (bottom) to the deepest chamber, sometimes turning left or right (`turn`: the
  // chance of each sideways step, at most `turns` in a row); side branches end in dead ends.
  cols: 4,
  slot: [660, 540],
  turn: 0.35,
  turns: 2,
  room: [480, 360], // main room size
  entry: [360, 240], // the entrance hall
  sideRoom: [300, 300], // side room size
  side: 0.7, // chance of a side branch beside each room but the last
  deep: 0.4, // chance a side branch goes one room further
  sideGuard: 0.6, // chance a side room is guarded
  sideMon: 3, // monsters guarding a side room
  // Crystals in a chest: this share of what winning pays that time, and only with the win. The
  // goblin town has six chests, together worth as much as the win.
  chestShare: 1 / 6,
  chestItem: 0.5, // chance a chest also holds a consumable
  view: 380, // how much of the level's width fits on screen (the town view is RAID.view)
  sight: 250, // champions see this far (in a straight line, so not through walls)
  light: 175, // light around each champion
  torch: 130, // light around a wall torch
  dark: [1, 0.62], // dungeon darkness: never seen, seen before
  townDark: [0.72, 0.22], // the goblin-held town (level 1) is only hazy where unexplored
  leash: 110, // a holding champion fights no further than this from their spot
  // In a fight, a leader's step to a spot no further than this (out of a red circle, say) is theirs
  // alone: the others fight on. Further, and everyone marches along.
  aside: 95,
  door: 40, // a champion this close opens a door
  reach: 32, // a champion this close opens a chest
};
