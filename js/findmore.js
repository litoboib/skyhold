// Three finds whose best answer hangs on how the party stands: the hungry traveler, the standing
// stone and the bank of thick mist (docs/proposals/TRIPS_NEXT.md, section 9). When they can be asked
// about, what their cards say and what each answer does; the question itself is js/findask.js, the
// amounts are in js/findkinds.js, and what lasts a while is felt through js/findlast.js.
import { t } from './text.js';
import { emit } from './hooks.js';
import { TRIP } from './dungeons.js';
import { FINDS } from './findkinds.js';
import { hoursOut, note, span } from './mist.js';
import { onTheWay } from './tripmind.js';
import { rdist } from './raid.js';

/** @typedef {{ k: string, label: string, sub: string, danger: boolean, odds: number, off: boolean }} Answer */
/** @returns {Answer} */
export const answer = (
  /** @type {string} */ k,
  /** @type {string} */ label,
  /** @type {string} */ sub,
  more = {},
) => ({ k, label, sub, danger: false, odds: 1, off: false, ...more });

const living = (/** @type {any} */ r) => r.units.filter((/** @type {any} */ u) => !u.dead);
const dayMeals = (/** @type {any} */ r) => living(r).length * TRIP.ration;
const toDawn = (/** @type {any} */ r) => 24 - (hoursOut(r) % 24);

/**
 * How the food holds out to the end of the trip if `less` of it is given away: the day of the first
 * missed meal (0: none), and the day somebody starves (0: nobody; all: whether
 * none of them lives to the end). The very meals of js/mist.js.
 */
export function foodAhead(/** @type {any} */ r, less = 0) {
  const m = r.mist,
    us = living(r).map((/** @type {any} */ u) => ({ hunger: u.hunger ?? 100, unfed: !!u.unfed })),
    day = (/** @type {number} */ at) => Math.floor(at / m.hour / 24) + 1;
  let food = m.rations - less,
    at = r.t,
    missed = 0;
  for (let meal = m.nextMeal; ; meal += m.meal) {
    const to = Math.min(meal, m.duration),
      lasting = (/** @type {{ hunger: number }} */ u) => (u.hunger * m.hour) / TRIP.hunger,
      all = us.every((/** @type {any} */ u) => u.unfed && lasting(u) <= m.duration - at);
    for (const u of us) {
      if (!u.unfed) continue;
      if (lasting(u) <= to - at)
        return { missed: missed || day(at), starves: day(at + lasting(u)), all };
      u.hunger -= (TRIP.hunger * (to - at)) / m.hour;
    }
    if (meal >= m.duration) return { missed, starves: 0, all: false };
    at = to;
    us.sort((/** @type {any} */ a, /** @type {any} */ b) => a.hunger - b.hunger);
    for (const u of us) {
      u.unfed = food < TRIP.ration;
      if (u.unfed) missed ||= day(at);
      else {
        food -= TRIP.ration;
        u.hunger = 100;
      }
    }
  }
}

/** Whether both answers would mean something now, by kind. @type {Record<string, (r: any) => boolean>} */
export const READY = {
  traveler: r => r.mist.rations >= dayMeals(r),
  // (Not while an earlier stone's gift is on them: a second would take its crystals for nothing.)
  stone: r =>
    !(r.mist.gift > r.t) && r.mist.crystals >= FINDS.stone.asks && toDawn(r) >= FINDS.stone.least,
  thick: r => !(r.mist.thick > r.t) && r.mist.duration - r.t > FINDS.thick.lasts * r.mist.hour,
};

/** What each card can answer. @type {Record<string, (r: any) => Answer[]>} */
export const MORE_ANSWERS = {
  traveler(r) {
    const n = dayMeals(r),
      off = r.mist.rations < n,
      { missed, starves, all } = foodAhead(r, off ? 0 : n);
    return [
      answer(
        'share',
        t('find.traveler.share', { food: n, n: FINDS.traveler.pays }),
        off
          ? t('find.traveler.none')
          : starves
            ? t(all ? 'find.traveler.starveAll' : 'find.traveler.starve', { day: starves })
            : missed
              ? t('find.traveler.hungry', { day: missed })
              : t('find.traveler.enough'),
        { off, danger: starves > 0, odds: starves ? 0 : 1 },
      ),
      answer(
        'keep',
        t('find.traveler.keep'),
        t(foodAhead(r).starves ? 'find.traveler.short' : 'find.safe'),
      ),
    ];
  },
  stone(r) {
    const { asks, harder } = FINDS.stone;
    return [
      answer(
        'give',
        t('find.stone.give', { n: asks }),
        t('find.stone.gift', { n: Math.round(harder * 100), left: span(toDawn(r)) }),
        { off: r.mist.crystals < asks },
      ),
      answer('pass', t('find.stone.pass'), t('find.safe')),
    ];
  },
  thick(r) {
    const { pays, lasts, round } = FINDS.thick;
    return [
      answer(
        'through',
        t('find.thick.through', { n: pays }),
        t('find.thick.blind', { left: lasts }),
        {
          danger: true,
          odds: 0.5,
        },
      ),
      answer('round', t('find.thick.round', { n: pays }), t('find.thick.slow', { left: round }), {
        off: r.mist.duration - r.t < round * r.mist.hour,
      }),
    ];
  },
};
/** What each answer does; it gives back what the trip's page says of it.
 * @type {Record<string, (r: any, a: any) => string>} */
export const MORE_DO = {
  share(r, a) {
    const n = FINDS.traveler.pays;
    r.mist.rations -= dayMeals(r);
    r.mist.crystals += n;
    emit('loot', a, n);
    return t('find.traveler.shared', { n });
  },
  keep: () => t('find.passed.traveler'),
  give(r) {
    r.mist.crystals -= FINDS.stone.asks;
    r.mist.gift = r.t + toDawn(r) * r.mist.hour;
    return t('find.stone.gave', { n: Math.round(FINDS.stone.harder * 100) });
  },
  pass: () => t('find.passed.stone'),
  through(r, a) {
    const { pays, lasts } = FINDS.thick;
    r.mist.crystals += pays;
    r.mist.thick = r.t + lasts * r.mist.hour;
    emit('loot', a, pays);
    return t('find.thick.went', { n: pays });
  },
  round(r, a) {
    // (Wherever they were being led before the card: this answer is the newer word.)
    r.dest = null;
    r.mist.sleepUntil = 0; // (nobody walks asleep)
    // (After a fight that led them far off they go round from where they are: tickRound gives up beyond FAR.)
    const at = rdist(r.lead, a) > FAR / 2 ? r.lead : a;
    r.mist.round = { x: at.x, y: at.y, until: r.t + FINDS.thick.round * r.mist.hour };
    return t('find.thick.going', { left: FINDS.thick.round });
  },
};

// ---------- the long way round ----------
const PACE = 22; // slow going: they feel their way (their time runs faster meanwhile: js/trip.js)
const FAR = 700; // led further than this from it, they give it up
// The next bit of the way round the bank: as wide as they can go and meet nobody.
function nextLeg(/** @type {any} */ r, /** @type {any} */ c) {
  const L = r.lead,
    from = Math.atan2(L.y - c.y, L.x - c.x);
  for (const wide of [170, 110, 50])
    for (const turn of [0.7, 1.2]) {
      const p = { x: c.x + Math.cos(from + turn) * wide, y: c.y + Math.sin(from + turn) * wide },
        on = p.x > 40 && p.x < r.map.w - 40 && p.y > 40 && p.y < r.map.h - 40;
      if (on && !onTheWay(r, p).length) return p;
    }
  return null;
}
function tickRound(/** @type {any} */ r) {
  const m = r.mist,
    c = m.round;
  // Led elsewhere, or put to bed: they gave it up.
  if (
    m.sleepUntil ||
    (r.dest && (r.dest.x !== c.to?.x || r.dest.y !== c.to?.y) && !m.auto) ||
    rdist(r.lead, c) > FAR
  ) {
    m.round = null;
    return note(r, t('find.thick.gaveUp'));
  }
  if (r.t >= c.until) {
    m.round = null;
    r.dest = null;
    m.crystals += FINDS.thick.pays;
    emit('loot', r.lead, FINDS.thick.pays);
    return note(r, t('find.thick.reached', { n: FINDS.thick.pays }));
  }
  if (r.dest || r.packing) return; // (they stand still while their pack is open)
  c.to = nextLeg(r, c);
  if (!c.to) return;
  r.dest = { ...c.to };
  const d = Math.max(1, Math.hypot(c.to.x - r.lead.x, c.to.y - r.lead.y));
  r.dir = { x: (c.to.x - r.lead.x) / d, y: (c.to.y - r.lead.y) / d };
  r.pace = PACE;
}
/** Each step of a trip: the way round, and the end of what lasted a while. */
export function tickMore(/** @type {any} */ r) {
  const m = r.mist;
  if (m.gift && r.t >= m.gift) {
    m.gift = 0;
    note(r, t('find.stone.over'));
  }
  if (m.thick && r.t >= m.thick) {
    m.thick = 0;
    note(r, t('find.thick.over'));
  }
  if (m.round && !r.gobs.some((/** @type {any} */ g) => g.aggro && !g.dead)) tickRound(r);
}
