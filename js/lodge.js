// The Budget Inn (S.lodge): its beds and what a night costs, the stable for who has no bed, the
// cooks, everyone's mood, and its upgrades. The rules: docs/proposals/NEXT_DECISIONS.md, section 1.
import { t } from './text.js';
import { FURNITURE, ROOMS } from './roomtables.js';
import { isGuard } from './defenses.js';
import { WISH } from './life.js';
import { COST } from './economy.js';
import { RUN, S, afford, allC, have, save, shuffle } from './core.js';
import { wxNow } from './weather.js';
import { jLv, lodgeMax, prodHour } from './town.js';
import { worldNow } from './clock.js';
import { jailed } from './jail.js';
import { taxHour, taxPace } from './tax.js';
import { dayId, resident } from './hold.js';
import { homeMood, homeText, isHome } from './homes.js';
import { pays, purse, spend } from './money.js';
import { healHour, isHurt } from './hurt.js';
import { NORMAL } from './mode.js';
import { inMist } from './trip.js';
import { isOut } from './wildgate.js';

export const INN = {
  beds: 5, // beds at each level (a wing)
  night: 20, // crystals a night costs a guest, meals included; the innkeeper keeps them
  opens: 20, // the hour of the evening the night begins: every guest pays, and free beds are given
  closes: 6, // the hour after which whoever comes home waits for the next evening
  trips: 3, // trips brought home that each new level asks for
  // What the mood of a guest who is fed moves toward: this, more for each level of the inn, and
  // more while someone patrols the town.
  mood: { fed: 60, level: 10, patrol: 5 },
};
/** @param {Champion} c */
export function mood(c) {
  const h = c.hap ?? 50;
  return h >= 80
    ? { e: '😄', n: t('mood.inspired'), m: 1.1 }
    : h >= 50
      ? { e: '🙂', n: t('mood.content'), m: 1 }
      : h >= 25
        ? { e: '😕', n: t('mood.unhappy'), m: 0.95 }
        : { e: '😞', n: t('mood.miserable'), m: 0.85 };
}
export function lodgeFix() {
  S.lodge = S.lodge || { lv: 1, rooms: [], chefs: [], hp: lodgeMax({ lv: 1 }) };
  const L = S.lodge,
    ns = new Set(allC().map(c => c.name));
  L.rooms = Array.from({ length: INN.beds * L.lv }, (_, i) => {
    const n = L.rooms[i];
    return n && ns.has(n) ? n : null;
  });
  L.chefs = Array.from({ length: L.lv }, (_, i) => {
    const n = L.chefs[i];
    return n && ns.has(n) && !isOut(n) && !L.rooms.includes(n) ? n : null;
  });
}

// ---------- the night ----------
const hourOf = (/** @type {number} */ time) => new Date(time).getHours();
/** The night a moment belongs to, as a number: a new one begins each evening. */
export const nightOf = (/** @type {number} */ time) =>
  dayId(time) - (hourOf(time) < INN.opens ? 1 : 0);
/**
 * Where champion c sleeps instead of at the inn or in its stable: the only place that says so.
 * They are never asked to pay for a bed, their old one is free for someone else, and the inn's
 * pantry does not feed them. '' for everyone else, whom the evening asks (innNight).
 * @param {Champion} c
 * @returns {'' | 'jail' | 'mist' | 'home' | 'sick' | 'kitchen'}
 */
export function elsewhere(c) {
  if (jailed(c)) return 'jail';
  if (inMist(c.name)) return 'mist';
  if (isHome(c)) return 'home';
  if (NORMAL.bed && isHurt(c)) return 'sick'; // (the inn's sickroom)
  if (S.lodge?.chefs.includes(c.name)) return 'kitchen';
  return '';
}
/**
 * The crystals champion c should have put aside for their tax by now: a thirtieth of it for each
 * day gone by (taxPace in js/tax.js). Whoever would fall behind that by paying for a bed sleeps in
 * the stable.
 * @param {Champion} c @param {number} [time] the hour it is, when the town is catching up
 */
export const keepForTax = (c, time) => taxPace(c, time);
/**
 * What champion c can spend and still pay for tonight's bed and be on time with the tax.
 * @param {Champion} c @param {number} [tax]
 */
export const spare = (c, tax = keepForTax(c)) => purse(c) - tax - (elsewhere(c) ? 0 : INN.night);
/**
 * Why champion c gets no bed tonight even if one is free (a 'lodge.why.' key), or ''.
 * @param {Champion} c @param {number} [tax]
 */
export function bedWhy(c, tax) {
  if ((S.lodge?.hp ?? 0) <= 0) return 'wrecked';
  if (purse(c) < INN.night) return 'poor';
  return spare(c, tax) < 0 ? 'tax' : '';
}
/**
 * The inn's evening, run every hour of the town's day (prodHour in js/town.js). In the first hour
 * of the night everyone at home pays for it, or sleeps in the stable; whoever comes home later
 * that night is asked then. Each champion is asked once a night (life.night), whatever the clock
 * does: hours caught up on, a reload, coming home late. Whoever is back in the same night from the
 * kitchen, the Mist or a home, with neither bed nor stable, is asked again, but never pays twice (life.paid).
 * Guests keep their beds as long as they pay. A free bed goes to whoever has slept in the stable
 * the most nights in a row; among equals to the party first, then the reserve in its order.
 */
export function innNight(time = worldNow()) {
  const h = hourOf(time);
  if (h < INN.opens && h >= INN.closes) return;
  lodgeFix();
  const L = S.lodge,
    night = nightOf(time);
  have(L);
  // Nobody pays for a bed while they sleep somewhere else: those beds are free again.
  for (const c of allC()) {
    const where = elsewhere(c);
    if (where) L.rooms = L.rooms.map(n => (n === c.name ? null : n));
    // (Whoever is out in the Mist will have waited no less when they come home.)
    if (where && where !== 'mist' && where !== 'sick') delete resident(c).stable;
  }
  const guest = (/** @type {Champion} */ c) => L.rooms.includes(c.name),
    nights = (/** @type {Champion} */ c) => c.life?.stable?.nights || 0;
  const asked = allC()
    .filter(c => (!isOut(c.name) || isHurt(c)) && !elsewhere(c))
    .filter(c => resident(c).night !== night || !(guest(c) || resident(c).stable))
    .sort((a, b) => +guest(b) - +guest(a) || nights(b) - nights(a));
  for (const c of asked) {
    const p = resident(c),
      own = L.rooms.indexOf(c.name),
      bed = own >= 0 ? own : L.rooms.indexOf(null),
      paid = p.paid === night,
      cannot = paid && L.hp > 0 ? '' : bedWhy(c, keepForTax(c, time)),
      why = cannot || (bed < 0 ? 'full' : '');
    p.night = night;
    if (!why && (paid || pays(c, INN.night))) {
      L.rooms[bed] = c.name;
      p.paid = night;
      delete p.stable;
    } else {
      if (own >= 0) L.rooms[own] = null;
      p.stable = { nights: nights(c) + 1, why };
    }
  }
}
/**
 * Where champion c sleeps: a bed at the inn, its kitchen (the cooks), the stable, or out in the
 * Mist, in jail, or in a home of their own. 'evening': back since the last evening, so not asked yet.
 * @param {Champion} c
 * @returns {'jail' | 'mist' | 'home' | 'sick' | 'kitchen' | 'bed' | 'stable' | 'evening'}
 */
export function sleeps(c, time = S.hapT || worldNow()) {
  const other = elsewhere(c);
  if (other) return other;
  if (S.lodge?.rooms.includes(c.name)) return 'bed';
  return c.life?.stable && c.life.night === nightOf(time) ? 'stable' : 'evening';
}
/** Where champion c sleeps, and why it is the stable. @param {Champion} c */
export function homeTxt(c) {
  const where = sleeps(c);
  if (where === 'home') return homeText(c);
  return t('lodge.at.' + where, {
    n: (S.lodge?.rooms.indexOf(c.name) ?? 0) + 1,
    why: t('lodge.why.' + (c.life?.stable?.why || 'poor'), { cost: INN.night }),
    hour: INN.opens - 12,
  });
}
/** The guests who eat at the inn: whoever has a bed there and does not sleep somewhere else. */
export const innGuests = () => {
  const away = allC()
    .filter(elsewhere)
    .map(c => c.name);
  return (S.lodge?.rooms || []).filter(n => !!n && !away.includes(n));
};

// ---------- mood ----------
// What champion c's mood moves toward; null while it stays as it is.
/** @param {Champion} c @param {number} time */
function hapTarget(c, time) {
  const base = hapBase(c, time);
  return base == null ? null : Math.min(100, base + WISH.hap * wishes(c).filter(w => w.ok).length);
}
/** @param {Champion} c @param {number} time */
function hapBase(c, time) {
  have(S.lodge);
  const L = S.lodge,
    where = sleeps(c, time);
  // The inn has no say yet over someone away in the Mist, or back since the last evening; and whoever
  // is in the sickroom stays as they are.
  if (where === 'mist' || where === 'sick' || where === 'evening') return null;
  if (where === 'home') return homeMood(c);
  if (L.hp <= 0) return 40;
  if (where === 'kitchen') return 60;
  if (where !== 'bed') return 40; // (the stable)
  const res = innGuests(),
    k = res.indexOf(c.name);
  return k < chefCap() && L.fedOK !== false
    ? Math.min(
        100,
        INN.mood.fed +
          INN.mood.level * L.lv +
          (S.def && S.def.guards.some(g => g.pat) ? INN.mood.patrol : 0) +
          (wxNow().w.hap || 0) +
          (res.length >= 3 ? Math.round(((c.soc ?? 50) - 50) / 10) : 0),
      )
    : 35;
}
export function hapTick() {
  // The game was closed on the goblin road, and the party is still on it: these hours wait until they are
  // home, as in any battle.
  if (S.road?.run && !RUN.busy) return false;
  const now = worldNow(),
    H = 36e5;
  if (!S.hapT) {
    S.hapT = now;
    return false;
  }
  const n = Math.min(72, Math.floor((now - S.hapT) / H));
  if (n <= 0) return false;
  // After more than three days the town lives only the last three. Its hours follow each other
  // exactly, so every hour of the day (work's pay, the inn's evening) comes once a day.
  const from = now - S.hapT > (n + 1) * H ? now - n * H : S.hapT;
  S.hapT = from + n * H;
  for (let i = 1; i <= n; i++) {
    const time = from + i * H;
    prodHour(time);
    allC().forEach(c => {
      const h = c.hap ?? 50,
        to = hapTarget(c, time);
      if (to != null) c.hap = h + (to - (c.grief ? 15 : 0) - h) * 0.15;
      const r0 = c.rs ?? 50;
      c.rs = r0 + (50 - r0) * 0.03;
    });
    healHour(time);
    taxHour(time);
  }
  save();
  return true;
}

// ---------- its upgrades and its kitchen ----------
/** Trips into the Mist brought home (S.tripsHome) that level n of the inn asks for. */
export const lodgeTrips = (/** @type {number} */ n) => INN.trips * (n - 1);
/** Whether the inn can go up a level now: enough trips brought home, paid for, not damaged. */
export function lodgeReady() {
  const L = S.lodge;
  if (!L || L.lv >= 5 || L.hp < lodgeMax(L)) return false;
  return (S.tripsHome || 0) >= lodgeTrips(L.lv + 1) && afford(lodgeCost(L.lv + 1));
}
/** Takes the inn up a level; false when it is not ready. */
export function lodgeRaise() {
  const L = S.lodge;
  if (!L || !lodgeReady() || !spend(lodgeCost(L.lv + 1))) return false;
  L.lv++;
  L.hp += 100;
  lodgeFix(); // (the new wing's beds)
  return true;
}
export const lodgeCost = n => ({
  wood: 200 * (n - 1),
  stone: 140 * (n - 1),
  crystals: COST.inn * (n - 1),
});
/** Beds nobody needs: every champion in town takes one, or will when they are home from the Mist,
 * but not those who live somewhere else (the cooks in the kitchen, a home of their own), nor who
 * lies hurt (the owner, 1 January 2027: the portal's crystals are enough to bring a newcomer then). */
export const freeBeds = () =>
  S.lodge
    ? INN.beds * S.lodge.lv -
      allC().filter(
        c =>
          !isHome(c) && !(NORMAL.crowd && isHurt(c)) && ['', 'mist', 'sick'].includes(elsewhere(c)),
      ).length
    : 0;
export const chefCap = () =>
  (S.lodge?.chefs || []).filter(Boolean).reduce((a, n) => {
    const c = allC().find(x => x.name === n);
    return a + 5 + (c ? Math.floor((jLv(c, 'cook') - 1) / 2) : 0);
  }, 0);
// The room a champion thinks of as theirs: their workplace, the Town Hall, or the lodge.
/** @param {Champion} c */
function homeRoom(c) {
  const i = S.plots.findIndex(p => p && (p.w || []).includes(c.name));
  const p = S.plots[i];
  if (p && ROOMS[p.k]) return i;
  return isGuard(c.name) ? 'guard' : 'lodge';
}
// A champion's wishes with whether each is placed in their room; picked once and kept.
/** @param {Champion} c */
export function wishes(c) {
  if (!c.wish) {
    const pool = (WISH.likes[c.pers] || Object.keys(FURNITURE)).filter(f => FURNITURE[f]);
    c.wish = shuffle(pool).slice(0, WISH.count);
  }
  const k = homeRoom(c),
    here = ((S.decor || {})[k] || []).map(d => d.f);
  return (c.wish || []).map(f => ({ f, k, ok: here.includes(f) }));
}
