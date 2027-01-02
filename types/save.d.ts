// The shape of the save (S in js/core.js) for the type check (npm run types). The type check
// then knows every field the game keeps: a misspelled one (S.champ, c.nmae) or a wrong kind of
// value fails the check. Add a field here when you add one to the save.
// Fields marked ? are missing from older saves, or only there once something has happened.

/** What a resource is: wood, stone, food, herbs, ore, or a kind of potion (a POTION key: potionS,
 * potion, potionL; until version 16 also tonicS, tonic, tonicL). (Money: manaCrystals.) */
type Res = Record<string, number>;

/** A piece of gear or a consumable, in a bag, a slot or the stash. */
interface Item {
  durability?: number;
  /** on a trip: when it was put on, and the condition it has lost (js/wear.js) */
  on?: number;
  lost?: number;
  saga?: { victories: number; bearers: string[]; title?: string; heir?: string };

  /** kind: a GEAR key (weapon1h, helm, ...) or a CONSUMABLE key (potion, firebomb, ...) */
  k: string;
  /** power (gear) */
  p?: number;
  /** shown name (gear) */
  n?: string;
  /** base: a BASES key (sword, mace, ...) */
  b?: string;
  /** grade: a GRADE key (common, rare, ...) */
  g?: string;
  /** how many (consumables stack) */
  q?: number;
  /** rune (enchanted gear) */
  r?: string;
}

/** Gear a champion wears, by slot (main, off, head, body, ...). */
type Equipped = Record<string, Item | null | undefined>;

/** What a champion does with free time (js/wander.js): the spot, and hours left there. */
interface Idle {
  k: string;
  h: number;
}

/** A champion, in the party (S.champs) or the reserve (S.bench). */
interface ChampionMemory {
  kind: 'meal' | 'win' | 'loss' | 'grief' | 'rescue' | 'wait' | 'spar' | 'swore' | 'feast';
  who?: string;
  floor?: number;
}
interface HoldResident {
  /** the mana crystals in their purse (js/money.js) */
  coin: number;
  trust: number;
  training: number;
  activity?: string;
  room?: string;
  illUntil?: number;
  /** the last night they were asked to pay the inn for (nightOf in js/lodge.js) */
  night?: number;
  /** the last night they paid the inn for */
  paid?: number;
  /** without a bed: how many nights in a row, and why the last time (a 'lodge.why.' key) */
  stable?: { nights: number; why: string };
  partner?: string;
  married?: boolean;
  since?: number;
  rumor?: string;
  visited?: number;
  trained?: number;
  duel?: number;
  peace?: number;
  declined?: number;
  quest?: { kind: string; goal: string; who?: string; done?: boolean; claimed?: boolean };
}
/** The day a champion's next bill is due (js/tax.js), in world time. */
interface TaxDay {
  at: number;
  /** when the player was asked about it, a day before, because nobody had paid... */
  told?: number;
  /** ...and the hours the town must still live before it can be too late */
  hours?: number;
}
/** A champion's time in jail (js/jail.js); `at` is its end. */
interface JailTerm {
  at: number;
  /** the crystals they still owe: whoever pays them walks free */
  debt: number;
}
interface Champion {
  /** a number of their own, never given to anyone else (numbers() in js/core.js) */
  id?: string;
  life?: HoldResident;
  /** Their next tax bill. Missing in jail, with a debt, and for someone new until the town's next hour. */
  tax?: TaxDay;
  /** They are in jail for the tax they could not pay. */
  jail?: JailTerm;
  /** Out of jail, what they still owe: half of each wage goes to it (js/jail.js). */
  owes?: number;
  recoveringUntil?: number;
  /** World time until which they rest from a trip into the Mist: they cannot go on another. */
  restUntil?: number;
  /** A Normal town: world time until which they are in bed after a fall (js/hurt.js). */
  hurtUntil?: number;

  memories?: ChampionMemory[];
  missedRuns?: number;
  look?: Record<string, number>;
  name: string;
  /** tank, healer, damage, enhancer, sabotager */
  role: string;
  star: number;
  /** grade within the star (summon tiers) */
  tier: number;
  /** a small random spread on stats */
  v?: number;
  /** the deepest dungeon level cleared (climbing) */
  fl?: number;
  lv?: number;
  /** damage dealers' class: Brawler, Assassin, Archer, Mage, Necromancer */
  cls?: string;
  /** their own 3D model (MODELS in js/champions.js), kept from their summoning */
  model?: string;
  /** a mage's element */
  el?: string;
  /** the first of an enhancer's or a sabotager's skills, until addCls (js/units.js) makes sskills of it */
  skill?: string;
  /** an enhancer's or a sabotager's skills */
  sskills?: string[];
  /** healer spells */
  heals?: string[];
  /** damage dealer skills */
  dskills?: string[];
  /** what a tank has learned (TANK_SKILLS) */
  tskills?: string[];
  /** the path of one whose class has paths (a Guardian's or a Mage's), the five skills they chose and the mastery (js/guardpath.js) */
  path?: { id: string; slots: string[]; mastery?: string };
  /** skill levels by skill */
  sk?: Record<string, number>;
  /** the player's hero */
  hero?: boolean;
  crest?: string;
  col?: string;
  /** personality (PERS) */
  pers?: string;
  /** sociability */
  soc?: number;
  /** resolve */
  rs?: number;
  /** happiness, 0 to 100 */
  hap?: number;
  mealDay?: number; // local YYYYMMDD, shared across indoor and street conversations
  /** mourning a fallen friend: their name, and hours left */
  grief?: { n: string; h: number };
  /** work experience (hours worked), before job skills */
  wx?: number;
  /** a legend's key (LEG) */
  legend?: string;
  /** a legend's bag, 10 places */
  inv?: (Item | null)[];
  eq?: Equipped;
  skin?: string;
  /** has had the starter weapon */
  sw?: number;
  /** has had the starter clothes */
  sc?: number;
  /** furniture wished for */
  wish?: string[];
  idle?: Idle;
  wins?: number;
  /** hours of gathering out of the Wildgate, by skill, from before it closed */
  gs?: Record<string, number>;
  /** when summoned */
  born?: number;
  xp?: number;
}

/** A building on a town plot. */
interface Plot {
  /** a BLD key */
  k: string;
  /** level */
  l: number;
  /** health (wrecked below its most); set for every building (hpFix fills in old saves) */
  hp: number;
  /** names of the champions working there */
  w?: string[];
  /** what the workers made so far */
  made?: number;
  /** the Apothecary's order (js/potions.js): potions of kind k, n still to make, h hours of work
   * done on the one in hand, and what each was paid */
  brew?: { k: string; n: number; h: number; paid: Record<string, number> };
  /** progress toward the next thing made (crafting buildings) */
  prog?: number;
}

/** The champion lodge: the Budget Inn. */
interface Lodge {
  lv: number;
  /** the guest who has each bed, paid for up to the next evening (names) */
  rooms: (string | null)[];
  chefs: (string | null)[];
  /** health (hpFix fills in old saves) */
  hp: number;
  /** whether the last hour's meals were served */
  fedOK?: boolean;
}

/** A guard at the town wall. */
interface Guard {
  n: string;
  /** patrols */
  pat: boolean;
}

/** Work that waits for the champion who left it, to go out or to fight (js/posts.js). */
interface Post {
  n: string;
  at: 'kitchen' | 'guard' | 'plot';
  /** which place in the kitchen, or which building */
  i?: number;
  /** a guard who patrolled */
  pat?: boolean;
}

/** A team out of the Wildgate, in a save from before it closed (js/gatehome.js). */
interface Expedition {
  team: string[];
  /** the area's id */
  z: string;
  start: number;
  end: number;
}

/** A furniture piece placed in a room. */
interface Decor {
  /** a FURNITURE key */
  f: string;
  x: number;
  y: number;
}

/** What a trip's own state (mist, inside the packed `mistRun`) keeps of the finds (js/finds.js).
 * All of it may be missing: trips from before the finds have none. */
interface MistFinds {
  /** what still lies out there, dealt as they set out: from which day, and the seed that settles it */
  finds?: { kind: string; x: number; y: number; day: number; seed: number; camp?: number }[];
  /** the open question; until: the trip's second at which they choose for themselves; from: where they stood */
  ask?: {
    kind: string;
    step: number;
    seed: number;
    x: number;
    y: number;
    from: { x: number; y: number };
    until: number;
    camp?: number;
    pack?: number;
  } | null;
  /** the question a fight has put aside: it is asked again when the fight is over */
  held?: MistFinds['ask'];
  /** seconds of play before they may ask again; below nothing, how long they have looked */
  askIn?: number;
  /** the kind they asked about last */
  last?: string;
  /** questions so far, and those answered */
  met?: number;
  answered?: number;
  /** the seeds of the strongboxes they carry */
  boxes?: number[];
  /** the trip's second at which the standing stone's gift ends, and the thick mist (0: over) */
  gift?: number;
  thick?: number;
  /** on the long way round a bank of thick mist: about where, until when, and the next bit of it */
  round?: { x: number; y: number; until: number; to?: { x: number; y: number } | null } | null;
  /** how far out they were told to go: 'near', 'half' or 'far' (missing: far) */
  far?: string;
}

/** What a trip into the Mist came to. */
interface TripReport {
  win: boolean;
  /** days out */
  days: number;
  /** who came home, and who never will, by name */
  home: string[];
  fallen: string[];
  /** who fell and woke at the inn instead (a Normal town) */
  hurt?: string[];
  /** what they brought */
  crystals: number;
  /** what each survivor kept of the crystals; the rest is the town's */
  share?: number;
  /** how many were paid, when that is more than came home on their feet (a Normal town) */
  shares?: number;
  wood: number;
  stone: number;
  /** (reports from before trips found herbs and ore have neither) */
  herbs?: number;
  ore?: number;
  gear: string[];
  /** monsters slain */
  kills: number;
  /** days the survivors must rest */
  rest: number;
  /** the contract, gear found on the dead, grief */
  notes: string[];
}

/** A house the town has bought (js/homes.js). */
interface Home {
  /** who lives there; nobody while it stands empty */
  who: string[];
  /** the day they were given it */
  day: number;
}
/** The opening of a new town (js/opening.js). */
interface Opening {
  step: 'bells' | 'choose' | 'arrive' | 'street' | 'out' | 'fight' | 'more' | 'wait' | 'after';
  /** wins in the goblin town the guard still waits for, before he speaks of the Mist */
  wins?: number;
  /** the five who answered the call, until the player has chosen one */
  five?: Champion[];
  /** the main character's weapon, until the townspeople have handed it over */
  gift?: Item;
}
/** The Inn Quarter, once it has opened (js/homes.js). */
interface Quarter {
  /** the day it opened */
  day: number;
  /** its six houses; null for one nobody has bought yet */
  homes: (Home | null)[];
  /** whether the pantry could feed those at home in the last hour */
  fed?: boolean;
}

/** What ended a champion: a fight in the dungeon, defending the town, on a trip into the Mist (by
 * a monster or of hunger), or the promotion rite. */
type DeathBy = 'fight' | 'defence' | 'trip' | 'hunger' | 'rite';
/** How and where someone died (js/burial.js). Deaths from before the record have only L and town. */
interface Death {
  /** the dungeon level (0 in the town) */
  L: number;
  /** 1: defending the town */
  town?: number;
  by?: DeathBy;
  /** the monster that killed them: a MONSTER key (js/monsters.js) */
  foe?: string;
  /** where in the Mist: 'woods' or 'frost' */
  zone?: string;
  /** who was in that party with them, by name, living or not */
  with?: string[];
  /** the world's time (S.wt) */
  at?: number;
}
/** Who a fallen champion was, as the town knew them on that day. Their wins, weapon, a promise
 * they kept and their funeral are in journal.honors. */
interface Remembered {
  /** their number */
  id?: string;
  role: string;
  star: number;
  pers?: string;
  hero?: boolean;
  legend?: string;
  el?: string;
  model?: string;
  skin?: string;
  look?: Record<string, number>;
  /** whom they were courting or married to */
  partner?: string;
  married?: boolean;
  /** the closest first (at most 4 of each) */
  friends?: string[];
  rivals?: string[];
  memories?: ChampionMemory[];
}

/** The whole save. */
interface Save {
  /** Optional web trial. Existing towns have no circles or road in progress. */
  road?: {
    version?: number;
    trips?: { day: number; n: number };
    circles: number[];
    found?: string[];
    reached?: number;
    run?: unknown;
  };
  /** the town's own number, never given to another (numbers() in js/core.js) */
  id?: string;
  /** whether the fallen come back (js/mode.js); missing: not chosen yet, which plays as Hardcore */
  mode?: 'normal' | 'hardcore';
  /** a town that began as Normal: when it became Hardcore */
  hardened?: number;
  contractsDone?: number;
  scoutsSaved?: number;
  mistRelics?: number;
  noticeRoll?: number;
  watchtower?: boolean;
  /** The trip into the Mist, whole (js/mistrecovery.js packs it); its finds: MistFinds. */
  mistRun?: unknown;
  /** Who is out on it, by name (the living). */
  trip?: { team: string[] };
  /** How the last trip ended, until the player has read it (js/tripview.js). */
  tripReport?: TripReport;
  /** The town's money, its own half: what the player may spend (js/money.js). */
  manaCrystals?: number;
  /** trips into the Mist brought home, which the inn's upgrades ask for (js/lodge.js) */
  tripsHome?: number;
  /** The portal (js/portal.js). */
  portal?: {
    /** the crystals gathered towards the next champion */
    held: number;
    /** the last odd crystal went to the town: the next one is the portal's */
    odd?: boolean;
    /** nobody has lived here since the last champion died, and the town has suffered for it */
    empty?: boolean;
    /** who came through last, until the player has seen them */
    came?: string;
  };
  /** This town had fallen before towns stopped falling: only a new one can be founded. */
  fell?: boolean;
  /** How many dungeon battles were won on that day (winPays in js/raid.js). */
  dayWins?: { day: number; n: number };
  /** The market (js/market.js), by good: how much of its full price was left (0 to 1) after the
   * last sale, and the world's time then. */
  market?: Record<string, { level: number; at: number }>;
  journal?: {
    vigilUntil?: number;
    rep: number;
    news: { day: number; line: string }[];
    decor: string[];
    honors: { name: string; wins: number; weapon: string; deed: string; held?: boolean }[];
    festival?: number;
    cache?: number;
    found?: number;
  };
  /** the save layout's version (SAVE_STEPS in js/core.js) */
  v: number;
  res: Res;
  champs: Champion[];
  /** Optional party preferences. Older islands default to ranks and assist. */
  formation?: string;
  priority?: string;
  bench: Champion[];
  /** levels of the old fixed buildings (forge, barracks, ...) */
  b: Record<string, number>;
  /** gear won (count) */
  gear: number;
  /** the deepest dungeon level open */
  unlocked: number;
  clearedAt: number;
  pop: number;
  report: string;
  /** names already given out */
  used: string[];
  stash: Item[];
  /** skins bought (ids) */
  skins: string[];
  plots: (Plot | null)[];
  climbV: number;
  started?: boolean;
  /** dungeon levels seen */
  seen?: Record<string, number>;
  /** levels cleared for the first time (relic and reward checks) */
  firstDone?: number[];
  lodge?: Lodge;
  /** the Inn Quarter; missing while it is closed */
  quarter?: Quarter;
  def?: { wall: number; guards: Guard[]; found: Record<string, number> };
  posts?: Post[];
  /** when happiness was last brought up to date */
  hapT?: number;
  /** World time (js/clock.js): ms on the game calendar, which only moves while the game is open. */
  wt?: number;
  /** who walks the town */
  walker?: string;
  heroName?: string;
  heroAsked?: boolean;
  /** where a new town's opening has got to, until it is over (js/opening.js) */
  opening?: Opening;
  /** the Guild Master has yet to show the page with the thirty names (js/thirty.js) */
  thirty?: boolean;
  /** the innkeeper's bowl is yet to be set: for the first to fall after this many graves (js/bowl.js) */
  bowl?: number;
  /** Orrin the baker has yet to tell of the loaf, on a morning (js/doorstop.js) */
  loaf?: boolean;
  /** the hero who left, by name */
  heroGone?: string;
  /** bonds between two champions ("A|B") */
  rel?: Record<string, number>;
  /** the wander log */
  wlog?: { n: string; e: string; s: string; t: number; f: number }[];
  /** towns freed */
  liberated?: number;
  relics?: Record<string, number>;
  /** the last battle: win or loss */
  last?: string;
  /** happenings between champions */
  evts?: { t: number; a: string; b: string; txt: string }[];
  evNew?: string;
  /** the fallen: name, role or class, the level they fell on (or town: fell defending it) */
  fallen?: ({ n: string; r: string; who?: Remembered } & Death)[];
  /** who has fallen in the battle under way: buried at its end, or at the next load (js/burial.js);
   * soft: in a Normal town, where they will wake hurt */
  slain?: ({ n: string; soft?: number } & Death)[];
  /** skills an upgrade swapped, until the player is told (js/relearn.js) */
  relearned?: { n: string; was: string; now: string }[];
  /** crystals an upgrade paid for the mana potions there were, until the player is told (js/oldmana.js) */
  manaPaid?: number;
  legendNew?: boolean;
  /** from before the Wildgate closed: the team out there, and its last report (js/gatehome.js) */
  exp?: Expedition | null;
  lastExp?: string;
  expNew?: boolean;
  /** pantry: ingredients by key */
  ing?: Record<string, number>;
  /** materials by key */
  mats?: Record<string, number>;
  /** furniture placed, by room */
  decor?: Record<string, Decor[]>;
  /** furniture kept in store, by key */
  furn?: Record<string, number>;
  /** dungeon breaks waiting */
  breakQ?: number;
  /** how many monsters of the first of them are already in town */
  brokeIn?: number;
  /** towns before this one (after a fall) */
  towns?: {
    lv: number;
    fallen: number;
    hero: string;
    at: number;
    mode?: string;
    changed?: number;
    days?: number;
  }[];
  /** world time this town was founded (not known of older ones) */
  begun?: number;
}
