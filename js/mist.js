// The Mist: what a party packs, where it lands, its food and hunger, what it gathers, and how
// the outskirts fill again behind it. The trip itself (its clock, who is away, coming home) is
// js/trip.js; its numbers are TRIP in js/dungeons.js.
import { fieldWeight, previewLoad, loadInfo } from './pack.js';
import { t } from './text.js';
import { prepareFoes, tickFoes } from './mistfoes.js';
import { TRIP } from './dungeons.js';
import { COST } from './economy.js';
import { CLOCK } from './clock.js';
import { RESN } from './life.js';
import { rand } from './core.js';
import { raidFall } from './raidhits.js';
import { dealFinds } from './finds.js';
import { HOWFAR } from './findkinds.js';

// Seconds of play in one game hour. A trip keeps its own copy (r.mist.hour): one that was under
// way before trips lasted days still runs on the short hours it set out with (js/mistrecovery.js).
export const HOUR = 3600 / CLOCK.speed;
const whole = (n, low, high, or) => (Number.isInteger(n) && n >= low && n <= high ? n : or);
/** What a party of this size packs: options are the choices made at the portal. */
export function expeditionPlan(size, options) {
  const kits = whole(options?.kits, 0, 3, 0);
  const lantern = options?.lantern === true;
  const frame = options?.frame === true;
  // Days of food. A party must take at least one, and may take less than the trip needs.
  const fed = whole(options?.fed, 1, TRIP.days, TRIP.days);
  return {
    duration: TRIP.days * 24 * HOUR,
    hour: HOUR,
    meal: 24 * HOUR,
    nap: TRIP.sleep * HOUR,
    kits,
    lantern,
    // Whose jobs are on the notice board; where the party lands is chance (landing).
    region: options?.region === 'frost' ? 'frost' : 'woods',
    fed,
    // How far out they go by themselves (js/finds.js): it can be changed on the way.
    far: options?.far in HOWFAR ? options.far : 'far',
    food: fed * size * TRIP.ration,
    frame,
    timber: kits * 2 + (frame ? 3 : 0),
    cost: lantern ? COST.lantern : 0,
  };
}
export function shortage(s, p) {
  if (!(s.res.food >= p.food)) return t('map.mist.needFood');
  if (!(s.res.wood >= p.timber)) return t('map.mist.needWood');
  if (!((s.manaCrystals || 0) >= p.cost)) return t('map.mist.needCrystals');
  const bag = previewLoad(s, p);
  if (bag.weight > bag.capacity) return t('field.over');
  return '';
}
/** A chance spot just outside the wall (the field's near edge), clear of every camp. */
export function landing(field) {
  const y = field.h - TRIP.land.wall,
    from = TRIP.land.side,
    wide = field.w - 2 * from;
  for (let i = 0; i < 100; i++) {
    const p = { x: from + rand() * wide, y };
    if (field.camps.every(k => Math.hypot(k.x - p.x, k.y - p.y) >= TRIP.land.camp)) return p;
  }
  return { x: field.w / 2, y };
}
export const TOWER_COST = { wood: 6, crystals: COST.watchtower };
export function canBuildTower(s) {
  return (
    !s.watchtower && s.res.wood >= TOWER_COST.wood && (s.manaCrystals || 0) >= TOWER_COST.crystals
  );
}
// ---------- the trip's calendar ----------
// Days and hours are counted from the landing, which is at dawn: half of each day is night.
export const hoursOut = r => r.t / r.mist.hour;
/** Night at this moment of the trip (seconds; now, unless said). */
export const nightAt = (r, at = r.t) => (at / r.mist.hour) % 24 >= 12;
/** Whole game hours, as "5d 3h". */
export const span = hours => {
  const h = Math.max(0, Math.ceil(hours));
  return h >= 24 ? t('trip.dh', { d: Math.floor(h / 24), h: h % 24 }) : t('trip.h', { h });
};
/** Something worth telling: shown in the field, and kept for the trip's page. */
export function note(r, text, log = text) {
  const m = r.mist;
  // (The news that the leader fell stays its whole time: this shows after it, js/raidfight.js.)
  if (r.msgT > 0 && r.msg === r.fellMsg) r.msgNext = text;
  else Object.assign(r, { msg: text, msgT: 3 });
  m.log = [{ h: Math.floor(hoursOut(r)), text: log }, ...(m.log || [])].slice(0, 12);
}
/** Woken by an attack: a night's wake-ups are one line of the trip's page, however many. */
export function noteWoken(r) {
  const m = r.mist,
    h = Math.floor(hoursOut(r)),
    // (one night's sleep and the hours awake in it)
    i = (m.log || []).findIndex(x => x.woke && h - x.h < 12);
  if (i < 0) {
    note(r, t('raid.mist.woken'));
    m.log[0].woke = 1;
    return;
  }
  const line = m.log[i];
  line.woke++;
  line.text = t('raid.mist.wokenMany', { n: line.woke });
  r.msg = t('raid.mist.woken');
  r.msgT = 3;
}

// ---------- food and hunger ----------
// Food is packed once, at departure; none is found outside. A meal never restores health or mana.
function eat(r) {
  const m = r.mist;
  let missed = 0;
  // The hungriest first, when there is not enough for all.
  r.units
    .filter(u => !u.dead)
    .sort((a, b) => (a.hunger ?? 100) - (b.hunger ?? 100))
    .forEach(u => {
      if (m.rations >= TRIP.ration) {
        m.rations -= TRIP.ration;
        u.unfed = false;
        u.hunger = 100;
      } else {
        u.unfed = true;
        missed++;
      }
    });
  if (missed) note(r, t(m.rations > 0 ? 'trip.foodShort' : 'trip.foodGone'));
}
function hunger(r, dt) {
  for (const u of r.units) {
    if (u.dead || !u.unfed) continue;
    u.hunger = Math.max(0, (u.hunger ?? 100) - (TRIP.hunger * dt) / r.mist.hour);
    if (u.hunger <= 0) {
      raidFall(u, t('trip.starved', { name: u.name }));
      note(r, t('trip.starved', { name: u.name }));
    }
  }
}
/** How many more days the food lasts everyone still standing. */
export const foodDays = r =>
  Math.floor(r.mist.rations / (TRIP.ration * Math.max(1, r.units.filter(u => !u.dead).length)));

// ---------- crystals ----------
// What monster g carries (TRIP.crystals); it is the party's when g falls.
const carried = (r, g) =>
  g.boss
    ? TRIP.crystals.boss
    : rand() < TRIP.crystals.chance
      ? TRIP.crystals.each * (1 + band(r.map, r.map.camps[g.camp]))
      : 0;
/** Gives every monster out there what it carries. A trip that set out before the monsters carried
 * their crystals this way (js/mistrecovery.js) is known by its missing m.carry. */
export function giveCrystals(r) {
  r.mist.carry = 1;
  for (const g of r.gobs) g.crystals = carried(r, g);
}

// ---------- the outskirts fill again ----------
// Long after the party has moved on, a slain monster's place is taken and an emptied site has
// something to gather again. Bosses and a contract's quarry do not come back.
function refill(r) {
  const m = r.mist;
  if (!m.refill || r.t < m.refill) return;
  m.refill = r.t + m.hour / 5;
  const wait = TRIP.refill.hours * m.hour,
    lonely = (x, y) =>
      r.units.every(u => u.dead || Math.hypot(u.x - x, u.y - y) >= TRIP.refill.far);
  for (const g of r.gobs) {
    if (!g.dead || g.boss || g.elite) continue;
    g.downAt ??= r.t;
    if (r.t - g.downAt < wait || !lonely(g.hx, g.hy)) continue;
    Object.assign(g, {
      dead: false,
      hp: g.max,
      x: g.hx,
      y: g.hy,
      tgt: null,
      windup: null,
      cast: null,
      daze: 0,
      aim: null,
      lay: null,
    });
    Object.assign(g, { aggro: false, hunting: false, returning: false, taunt: 0, slow: 0 });
    Object.assign(g, { dots: [], hitT: 0, risen: false, gash: null, shove: null });
    Object.assign(g, { snared: 0, pin: 0, mire: 0, feeble: 0, fury: 0, fuse: null, guard: null });
    g.crystals = carried(r, g);
    g.threat.clear();
    delete g.downAt;
    delete g.lastHit;
    r.map.camps[g.camp].freed = false;
  }
  for (const c of r.map.chests) {
    if (!c.open) continue;
    c.openAt ??= r.t;
    if (r.t - c.openAt < wait || !lonely(c.x, c.y)) continue;
    c.open = c.blocked = false;
    delete c.openAt;
    for (const [, left] of FINDS) delete c[left];
  }
}

// Every step of a trip: the weather where the party is, the monsters, meals, and refilling.
export function mistMeals(r, dt = 0) {
  const m = r.mist;
  if (r.map.divide && r.lead) {
    const frost = r.lead.x >= r.map.divide;
    m.region = frost ? 'frost' : 'woods';
    r.mon = frost ? 'Frostborn' : 'Thornbound';
    // Rain or a blizzard for a third of every sixteen hours.
    const phase = hoursOut(r) % 16;
    m.weather = phase >= 4.8 && phase < 38 / 3.75 ? (frost ? 'Blizzard' : 'Rain') : 'Clear';
  }
  if (m.region) tickFoes(r, dt);
  while (r.t >= m.nextMeal) {
    eat(r);
    m.nextMeal += m.meal;
  }
  hunger(r, dt);
  refill(r);
}
/** How deep a point lies, 0 (by the wall) to 3. */
export const band = (map, point) =>
  Math.min(3, Math.max(0, Math.floor((map.h - point.y) / (map.h / 4))));
export function prepareMist(r, plan) {
  r.mist = {
    ...plan,
    crystals: 0,
    wood: 0,
    stone: 0,
    herbs: 0,
    ore: 0,
    // The next ambush, once one is coming, and when the dice are next rolled for it (js/trip.js).
    hunt: 1e9,
    rollAt: TRIP.ambush.grace * plan.hour,
    warned: 0,
    gear: [],
    log: [],
    rations: plan.food,
    nextMeal: TRIP.mealAt * plan.hour,
    refill: plan.hour,
    auto: true, // the party acts by itself (js/tripmind.js) until the player steers it
  };
  giveCrystals(r);
  for (const g of r.gobs) {
    const depth = band(r.map, r.map.camps[g.camp]);
    g.hp = g.max = Math.ceil(g.max * [0.65, 1, 1.5, 2.2][depth]);
    g.atk *= [0.65, 1, 1.4, 1.9][depth];
  }
  // Place a cache on the road through each camp, visible on the exploration map.
  r.map.chests = r.map.camps.map(k => ({ x: k.x, y: k.y + 65, open: false }));
  for (const region of ['woods', 'frost']) {
    const here = p => p.x >= r.map.divide === (region === 'frost');
    const camps = r.map.camps.filter(here);
    const local = {
      map: { camps },
      mist: { region },
      gobs: r.gobs.filter(g => camps.includes(r.map.camps[g.camp])),
    };
    prepareFoes(local);
    if (region === plan.region) {
      r.mon = region === 'woods' ? 'Thornbound' : 'Frostborn';
      r.mist.bossIndex = r.gobs.indexOf(local.gobs.find(g => g.boss));
    }
  }
  dealFinds(r);
}
// What a gathering site gives, and where the site keeps what did not fit in the pack.
/** @type {[string, string][]} */
const FINDS = [
  ['herbs', 'leftHerbs'],
  ['ore', 'leftOre'],
  ['wood', 'leftWood'],
  ['stone', 'leftStone'],
];
export function gatherMist(r, c) {
  const m = r.mist,
    n = band(r.map, c) + 1,
    frost = r.map.divide ? c.x >= r.map.divide : m.region === 'frost',
    wood = (frost ? 1 : 3) * n,
    full = { ...TRIP.finds, wood, stone: 5 * n - wood };
  full.herbs *= n;
  full.ore = Math.floor(full.ore * n);
  // Keep uncollected materials at the site, including after a reload. (One already half emptied
  // on a trip from before there were herbs and ore has none.)
  if (c.leftWood == null) for (const [res, left] of FINDS) c[left] = full[res];
  // One at a time, whatever there is most of still: a pack with little room left takes some of
  // everything, not only what is rare. (Wood and stone count as one thing, the wood first.)
  const got = { herbs: 0, ore: 0, wood: 0, stone: 0 },
    share = (/** @type {[string, string]} */ [res, left]) =>
      res === 'wood' || res === 'stone'
        ? (c.leftWood + c.leftStone) / (5 * n)
        : (c[left] || 0) / full[res];
  let room = loadInfo(r).free;
  for (;;) {
    const weighs = (/** @type {[string, string]} */ [res]) =>
        fieldWeight({ ...m, [res]: m[res] + 1 }) - fieldWeight(m),
      next = FINDS.filter(f => c[f[1]] > 0 && weighs(f) <= room).sort(
        (a, b) => share(b) - share(a),
      )[0];
    if (!next) break;
    const [res, left] = next;
    room -= weighs(next);
    m[res]++;
    got[res]++;
    c[left]--;
  }
  c.open = !FINDS.some(f => c[f[1]] > 0);
  if (!c.open) c.blocked = true;
  const what = ['wood', 'stone', 'herbs', 'ore']
    .filter(k => got[k])
    .map(k => `+${got[k]} ${RESN[k].toLowerCase()}`);
  return what.length ? t('raid.mist.gathered', { what: what.join(' · ') }) : t('field.full');
}
export function mistStatus(r) {
  const m = r.mist,
    left = Math.max(0, m.duration - r.t);
  const depth = band(r.map, r.lead || r.units[0]);
  return {
    left: span(left / m.hour),
    day: Math.min(Math.ceil(m.duration / m.hour / 24), Math.floor(hoursOut(r) / 24) + 1),
    night: nightAt(r),
    foodDays: foodDays(r),
    rank: depth + 1,
    ...m,
    // Seconds left, for a trip from before trips lasted days.
    seconds: Math.ceil(left),
  };
}
