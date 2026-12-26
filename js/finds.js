// "They found something": what lies out in the Mist for the party to find, the question it stops
// to ask (r.mist.ask), and what each answer does. The job from the notice board asks its one
// question the same way (js/contracts.js). Numbers are in js/findkinds.js; the card, in the field
// and in town, is js/findsview.js.
//
// Everything a find can bring is settled by its own seed, dealt as the party sets out and kept in
// the save: closing the game over an open card brings back the same card with the same outcome.
import { t } from './text.js';
import { emit } from './hooks.js';
import { RAID, TRIP } from './dungeons.js';
import { ASK, FINDS, HOWFAR } from './findkinds.js';
import { QUALITY } from './gear.js';
import { rnd, save, seededRng, withDice } from './core.js';
import { newItem } from './inventory.js';
import { loadInfo } from './pack.js';
import { disturbed } from './camping.js';
import { chooseEvent, jobChoices } from './contracts.js';
import { dispatchHunt } from './mistfoes.js';
import { hoursOut, note } from './mist.js';
import { risk } from './tripmind.js';
import { goingRound } from './findlast.js';
import { holdAsk, ownWay } from './findwait.js';
import { answer, MORE_ANSWERS, MORE_DO, READY } from './findmore.js';

/** @typedef {{ kind: string, x: number, y: number, day: number, seed: number, camp?: number }} Find */
/** @typedef {import('./findmore.js').Answer} Answer */

const gap = (/** @type {any} */ a, /** @type {any} */ b) => Math.hypot(a.x - b.x, a.y - b.y);
const living = (/** @type {any} */ r) => r.units.filter((/** @type {any} */ u) => !u.dead);
const between = (/** @type {number[]} */ [a, b], /** @type {number} */ k) => (a + (b - a) * k) * 60;

// ---------- how far out ----------
/** How far out the party goes by itself: 'near', 'half' or 'far' (as every trip did before). */
export const howFar = (/** @type {any} */ r) => (r.mist?.far in HOWFAR ? r.mist.far : 'far');
/** Whether point p is within what the party was told. */
export const within = (/** @type {any} */ r, /** @type {{ y: number }} */ p) =>
  p.y >= r.map.h * (1 - HOWFAR[howFar(r)]);
export function setFar(/** @type {any} */ r, /** @type {string} */ far) {
  if (!r?.mist || r.over || !(far in HOWFAR) || howFar(r) === far) return;
  Object.assign(r.mist, { far, goal: null, think: 0, site: null });
  if (r.mist.auto) r.dest = null;
  note(r, t('far.told.' + far));
  save();
}

// ---------- dealt as they set out ----------
/** Lays the finds over the land, some for every day. */
export function dealFinds(/** @type {any} */ r) {
  const m = r.mist,
    dice = seededRng(rnd(2 ** 31)),
    whole = (/** @type {number} */ n) => Math.floor(dice() * n),
    kinds = Object.entries(FINDS).flatMap(([k, f]) => Array(f.often).fill(k)),
    zone = r.map.h / 4;
  /** @type {Find[]} */
  const finds = [];
  for (let day = 0; day < TRIP.days; day++)
    for (let z = 0; z < 4; z++)
      for (let i = 0; i < ASK.each; i++) {
        const kind = kinds[whole(kinds.length)],
          seed = whole(2 ** 31),
          p = { x: 0, y: 0 };
        // (A pack is wherever one sleeps in that camp on the day.)
        const camps = r.map.camps.filter(
          (/** @type {any} */ c) => Math.min(3, Math.floor((r.map.h - c.y) / zone)) === z,
        );
        const camp = kind === 'pack' ? camps[whole(camps.length)] : null;
        if (camp) Object.assign(p, { x: camp.x, y: camp.y });
        else {
          const free = (/** @type {{x: number, y: number}} */ q) =>
            Math.min(...r.gobs.map((/** @type {any} */ g) => gap({ x: g.hx, y: g.hy }, q)));
          let best = -1;
          const tryAt = (/** @type {number} */ x, /** @type {number} */ y) => {
            const q = { x: Math.round(x), y: Math.round(y) },
              d = q.y > 60 ? free(q) : -1;
            if (d > best) {
              best = d;
              Object.assign(p, q);
            }
          };
          for (let n = 0; n < 60 && best < ASK.clear; n++)
            tryAt(80 + dice() * (r.map.w - 160), r.map.h - 60 - (z + dice()) * zone);
          // Where every try was too near a post (a crowded part of the land), the freest spot in
          // all of that part, not the last one tried.
          if (best < ASK.clear)
            for (let x = 80; x <= r.map.w - 80; x += 20)
              for (let y = 0; y < zone; y += 20) tryAt(x, r.map.h - 60 - z * zone - y);
        }
        finds.push({ kind, ...p, day, seed, ...(camp ? { camp: camp.i } : {}) });
      }
  m.finds = finds;
  m.askIn = between(ASK.first, dice());
}

// ---------- what lies ready ----------
// The living of a pack that sleeps in camp i: enough of them, and nobody up and about.
function packOf(/** @type {any} */ r, /** @type {number} */ i) {
  /** @type {Map<number, any[]>} */
  const packs = new Map();
  for (const g of r.gobs)
    if (g.camp === i && !g.dead && !g.boss) packs.set(g.pack, (packs.get(g.pack) || []).concat(g));
  return [...packs.values()].find(
    p =>
      p.length >= FINDS.pack.least &&
      p.every(g => !g.aggro && !g.hunting && !g.returning && !g.elite),
  );
}
const middle = (/** @type {any[]} */ list) => ({
  x: list.reduce((n, g) => n + g.x, 0) / list.length,
  y: list.reduce((n, g) => n + g.y, 0) / list.length,
});
// Where the party stands to ask about pack p: on its own side of it, just out of its sight.
function standOff(/** @type {any} */ r, /** @type {any[]} */ p) {
  const c = middle(p),
    d = Math.max(1, gap(r.lead, c)),
    far = Math.max(...p.map(g => gap(g, c))) + FINDS.pack.stand;
  return { x: c.x + ((r.lead.x - c.x) / d) * far, y: c.y + ((r.lead.y - c.y) / d) * far };
}
// Where the party goes to ask about find f now, or null while it cannot be found.
function spot(/** @type {any} */ r, /** @type {Find} */ f) {
  if (f.day * 24 > hoursOut(r)) return null;
  // (Not the same thing twice running, unless nothing else has come for a while.)
  if (f.kind === r.mist.last && r.mist.askIn > -ASK.same * 60) return null;
  // Only where both answers mean something: tired enough to sleep, and room for the wood; room for
  // the strongbox.
  if (f.kind === 'box' && room(r, FINDS.box.weighs) < FINDS.box.weighs) return null;
  if (READY[f.kind] && !READY[f.kind](r)) return null;
  const C = FINDS.camp;
  if (
    f.kind === 'camp' &&
    ((r.mist.fatigue || 0) < C.tired || room(r, C.wood, ['stone']) < C.least)
  )
    return null;
  if (f.kind !== 'pack') return f;
  const p = packOf(r, f.camp ?? -1);
  if (!p) return null;
  // (Not from a place off the land: they would stop too near, and wake the pack.)
  const at = standOff(r, p),
    on = (/** @type {number} */ v, /** @type {number} */ size) => v > 40 && v < size - 40;
  return on(at.x, r.map.w) && on(at.y, r.map.h) ? at : null;
}
const asking = (/** @type {any} */ r) => !!(r.mist.ask || r.mist.held);
const free = (/** @type {any} */ r) => !asking(r) && !(r.mist.askIn > 0);
/** The finds the party could go to now: { f, x, y }. None until it is time for a question. */
export const findsNow = (/** @type {any} */ r) =>
  !free(r)
    ? []
    : (r.mist.finds || []).flatMap((/** @type {Find} */ f) => {
        const p = spot(r, f);
        return p ? [{ f, x: p.x, y: p.y }] : [];
      });
// Time to ask about the job: as for any question, but it may be the trip's first at any time, since it is
// what they set out for.
const jobTime = (/** @type {any} */ r) => free(r) || (!asking(r) && !r.mist.met);
/** Whether the job's place is worth going to: its question is open, and it is time to ask. */
export const jobWaits = (/** @type {any} */ r) => {
  const c = r.mist.contract;
  return !!c && !c.target && !c.done && !c.hold && !c.action && jobTime(r) && !(r.t < c.again);
};

// ---------- asking ----------
const pack = (/** @type {any} */ r, /** @type {any} */ a) =>
  r.gobs.filter((/** @type {any} */ g) => !g.dead && g.camp === a.camp && g.pack === a.pack);
function open(/** @type {any} */ r, /** @type {any} */ a) {
  const m = r.mist;
  m.ask = { step: 0, ...a, until: r.t + ASK.wait * m.hour };
  m.askIn = between(ASK.again, seededRng(a.seed + 1)());
  m.met = (m.met || 0) + 1;
  m.last = a.kind;
  if (m.auto) r.dest = null;
  note(r, t('find.met.' + (a.kind === 'job' ? 'job' : a.kind), { title: m.contract?.title || '' }));
  save();
}
// Whether this was their last question about the job: no time for another, or they go less far.
const lastJob = (/** @type {any} */ r) =>
  !within(r, r.mist.contract) || r.t + (ASK.jobAgain + ASK.wait) * r.mist.hour > r.mist.duration;
// They walk on. (Of the job: they will ask again, if there is still time to and they go that far.)
function passBy(/** @type {any} */ r) {
  const m = r.mist,
    c = m.contract,
    kind = m.ask.kind,
    ends = kind === 'job' && lastJob(r);
  note(r, t(ends ? 'find.passed.last' : 'find.passed.' + kind, { title: c?.title || '' }));
  shut(r);
}
function shut(/** @type {any} */ r) {
  const m = r.mist,
    a = m.ask;
  if (a.kind === 'pack') for (const g of pack(r, a)) delete g.asleep;
  if (a.kind === 'job') m.contract.again = r.t + ASK.jobAgain * m.hour;
  m.ask = null;
  m.goal = null;
  m.think = 0;
  m.askIn = Math.max(m.askIn || 0, ASK.rest * 60);
}
// Nobody has answered: they take the careful answer by themselves (js/findwait.js), or walk on.
function chooseOwn(/** @type {any} */ r) {
  const kind = r.mist.ask.kind,
    own = () => ownWay(kind, askView(r)?.answers || []);
  if ((kind === 'job' && !lastJob(r)) || !own()) return passBy(r);
  note(r, t('find.own'));
  // (The vein asks again after each blow: they go on until they stop.)
  while (r.mist.ask) if (!askChoose(r, own(), true)) return passBy(r);
}
/** Each step of a trip: they come upon something, or have waited long enough. */
export function tickFinds(/** @type {any} */ r, /** @type {number} */ dt) {
  const m = r.mist,
    L = r.lead;
  // (Below nothing it goes on: how long they have looked for something.)
  m.askIn = (m.askIn || 0) - (m.sleepUntil || goingRound(r) ? dt / TRIP.sleepSpeed : dt);
  const fight = r.gobs.some((/** @type {any} */ g) => g.aggro && !g.dead);
  if (holdAsk(r, fight)) save();
  // (A pack that is up, or killed, in the fight is no question any more: see below.)
  const a = m.ask;
  if (a) {
    // (Woken by something else, or killed: there is nobody left to creep past.)
    const gone =
      a.kind === 'pack' && !pack(r, a).some((/** @type {any} */ g) => g.asleep && !g.aggro);
    if (gone || (!m.auto && gap(L, a.from) > ASK.leave)) passBy(r);
    else if (r.t >= a.until) chooseOwn(r);
    else return;
    return save();
  }
  if (fight || m.sleepUntil || m.round || r.t + ASK.wait * m.hour > m.duration) return;
  const c = m.contract,
    from = { x: L.x, y: L.y };
  // The player may lead them to the job's place at any time: then they ask at once.
  if (c && gap(L, c) > 160) c.asked = false;
  if (
    c &&
    !c.asked &&
    !c.hold &&
    jobChoices(r).length &&
    gap(L, c) <= 80 &&
    (jobWaits(r) || !m.auto)
  ) {
    c.asked = c.seen = true;
    return open(r, { kind: 'job', x: c.x, y: c.y, from, seed: Math.floor(c.x * 31 + c.y) });
  }
  if (!free(r)) return;
  for (const f of m.finds || []) {
    // (Cheap first: this runs at every step.)
    if (gap(L, f) > (f.kind === 'pack' ? 700 : ASK.see)) continue;
    const p = spot(r, f);
    if (!p || gap(L, p) > ASK.see) continue;
    const foes = f.kind === 'pack' ? packOf(r, f.camp ?? -1) || [] : [];
    // (Never with anyone so near that the pack wakes as they ask.)
    if (living(r).some((/** @type {any} */ u) => foes.some(g => gap(u, g) <= RAID.aggroR)))
      continue;
    for (const g of foes) g.asleep = true;
    m.finds.splice(m.finds.indexOf(f), 1);
    const at = foes.length ? { ...middle(foes), camp: foes[0].camp, pack: foes[0].pack } : f;
    return open(r, { kind: f.kind, seed: f.seed, ...at, from });
  }
}

// ---------- the answers ----------
// Makes room in the pack for w, leaving stone behind, then wood, ore and herbs. Without `now` it only
// says how much room there could be.
const LEAVE = ['stone', 'wood', 'ore', 'herbs'];
function room(/** @type {any} */ r, /** @type {number} */ w, kinds = LEAVE, now = false) {
  const m = now ? r.mist : { ...r.mist },
    q = now ? r : { ...r, mist: m };
  for (const k of kinds) while (loadInfo(q).free < w && m[k] > 0) m[k]--;
  return Math.min(w, loadInfo(q).free);
}
// What the card says of it: "12 wood and 3 stone stay behind", or `none` when nothing has to.
function behind(/** @type {any} */ r, /** @type {number} */ w, kinds = LEAVE, none = '') {
  const q = { ...r, mist: { ...r.mist } };
  room(q, w, kinds, true);
  const what = kinds
    .filter(k => q.mist[k] < r.mist[k])
    .map(k => t('find.left.' + k, { n: r.mist[k] - q.mist[k] }));
  return what.length ? t('find.left', { what: what.join(', ') }) : none;
}
// Who creeps best, and how likely it goes well.
function creeper(/** @type {any} */ r) {
  const C = /** @type {Record<string, number>} */ (FINDS.pack.creep),
    odds = (/** @type {any} */ u) => C[u.c.cls] ?? C[u.beh] ?? 0.5,
    who = living(r).reduce((/** @type {any} */ a, /** @type {any} */ u) =>
      odds(u) > odds(a) ? u : a,
    );
  return { who, odds: odds(who) };
}
const oneIn = (/** @type {number} */ p) => t('find.odds', { n: Math.round(p * 10) }); // "3 times in 10"
/** What the card can answer, by kind of find: the big buttons, in order. An answer that can bring
 * a fight says so (danger); no other may. */
/** @type {Record<string, (r: any, a: any) => Answer[]>} */
const ANSWERS = {
  vein(r, a) {
    const V = FINDS.vein,
      heard = V.heard[a.step];
    return [
      answer(
        'strike',
        t(a.step ? 'find.vein.again' : 'find.vein.strike', { n: V.pays }),
        heard ? t('find.vein.heard', { odds: oneIn(heard) }) : t('find.vein.quiet'),
        { danger: heard > 0, odds: 1 - heard },
      ),
      answer('stop', t(a.step ? 'find.vein.stop' : 'find.vein.leave'), t('find.safe')),
    ];
  },
  box(r) {
    const B = FINDS.box,
      fits = room(r, B.weighs) >= B.weighs;
    return [
      answer(
        'carry',
        t('find.box.carry'),
        fits
          ? t('find.box.weighs', { n: B.weighs }) + behind(r, B.weighs)
          : t('find.box.full', { n: B.weighs }),
        {
          off: !fits,
        },
      ),
      answer('break', t('find.box.break', { n: B.breaks }), t('find.box.now')),
    ];
  },
  camp(r) {
    const C = FINDS.camp,
      m = r.mist,
      wood = room(r, C.wood, ['stone']);
    return [
      // (C.found comes on top of any night's own ambushes: together they came on 47 nights of 48.)
      answer('sleep', t('find.camp.sleep'), t('find.camp.found'), {
        danger: true,
        odds: 0,
        off: m.duration - r.t < m.nap || disturbed(r),
      }),
      answer(
        'strip',
        t('find.camp.strip', { n: wood }),
        wood ? t('find.safe') + behind(r, C.wood, ['stone']) : t('field.full'),
        {
          off: !wood,
        },
      ),
    ];
  },
  pack(r, a) {
    const { who, odds } = creeper(r),
      n = FINDS.pack.pays,
      loss = risk(r, pack(r, a));
    return [
      answer(
        'creep',
        t('find.pack.creep', { name: who.name, n }),
        t('find.pack.well', { odds: oneIn(odds) }),
        {
          danger: true,
          odds,
        },
      ),
      answer(
        'strike',
        t('find.pack.strike', { n }),
        t(loss < 0.3 ? 'find.pack.win' : loss < 0.6 ? 'find.pack.hard' : 'find.pack.lose'),
        { danger: true, odds: Math.max(0, 1 - loss) },
      ),
    ];
  },
  job: r =>
    jobChoices(r).map((/** @type {any} */ c) =>
      answer(c.k, c.label, c.why || c.sub, {
        danger: c.danger,
        off: !!c.why,
      }),
    ),
};
/** The question that is open, as the card shows it, or null. */
export function askView(/** @type {any} */ r) {
  const a = r?.mist?.ask;
  if (!a || r.over || !living(r).length) return null;
  const c = r.mist.contract,
    job = a.kind === 'job',
    n = a.kind === 'pack' ? pack(r, a).length : a.step * FINDS.vein.pays;
  return {
    kind: job ? 'job_' + c.kind : a.kind,
    title: job ? c.title : t('find.title.' + a.kind),
    text: job
      ? t('job.ask.' + c.kind)
      : t(a.kind === 'vein' && a.step ? 'find.more.vein' : 'find.text.' + a.kind, { n }),
    /** @type {Answer[]} */
    answers: (ANSWERS[a.kind] || MORE_ANSWERS[a.kind])(r, a),
    left: Math.max(0, a.until - r.t), // seconds of play they still wait
    wait: ASK.wait * r.mist.hour,
    step: a.step,
  };
}

/** @type {Record<string, (r: any, a: any, roll: number) => void>} */
const DO = {
  strike(r, a, roll) {
    if (a.kind === 'pack') return strikeFirst(r, a);
    const V = FINDS.vein,
      m = r.mist;
    m.crystals += V.pays;
    emit('loot', a, V.pays);
    const heard = roll < V.heard[a.step] && dispatchHunt(r, living(r), V.hunters).length > 0;
    a.step++;
    if (!heard && a.step < V.heard.length) {
      a.until = r.t + ASK.wait * m.hour;
      return;
    }
    note(r, t(heard ? 'find.vein.drew' : 'find.vein.empty', { n: a.step * V.pays }));
    shut(r);
  },
  stop(r, a) {
    note(r, a.step ? t('find.vein.took', { n: a.step * FINDS.vein.pays }) : t('find.passed.vein'));
    shut(r);
  },
  carry(r, a) {
    room(r, FINDS.box.weighs, LEAVE, true);
    r.mist.boxes = (r.mist.boxes || []).concat(a.seed);
    note(r, t('find.box.took'));
    shut(r);
  },
  break(r, a) {
    r.mist.crystals += FINDS.box.breaks;
    emit('loot', a, FINDS.box.breaks);
    note(r, t('find.box.broke', { n: FINDS.box.breaks }));
    shut(r);
  },
  sleep(r, a, roll) {
    const m = r.mist;
    note(r, t('find.camp.slept'));
    shut(r);
    m.camp = { x: r.lead.x, y: r.lead.y, wake: r.t + m.nap };
    m.sleepUntil = m.camp.wake;
    r.dest = null;
    // They come some time in the night: when, is the same dice.
    if (roll < FINDS.camp.found)
      m.hunt = Math.min(m.hunt, r.t + m.nap * (0.2 + (0.6 * roll) / FINDS.camp.found));
  },
  strip(r) {
    const n = room(r, FINDS.camp.wood, ['stone'], true);
    r.mist.wood += n;
    note(r, t('find.camp.took', { n }));
    shut(r);
  },
  creep(r, a, roll) {
    const { who, odds } = creeper(r),
      n = FINDS.pack.pays;
    if (roll < odds) {
      r.mist.crystals += n;
      emit('loot', a, n);
      note(r, t('find.pack.crept', { name: who.name, n }));
    } else {
      note(r, t('find.pack.woke', { name: who.name }));
      rouse(r, pack(r, a), who);
    }
    shut(r);
  },
};
function rouse(/** @type {any} */ r, /** @type {any[]} */ foes, /** @type {any} */ at) {
  for (const g of foes) {
    Object.assign(g, { aggro: true, returning: false });
    delete g.asleep;
    g.threat.set(at, 5);
  }
}
// Everyone's first blow, then the fight; the toughest of them lies on the cache.
function strikeFirst(/** @type {any} */ r, /** @type {any} */ a) {
  const foes = pack(r, a);
  for (const g of foes) g.hp = Math.max(1, g.hp - g.max * FINDS.pack.blow);
  rouse(r, foes, r.lead);
  const on = foes.reduce((/** @type {any} */ x, /** @type {any} */ g) => (g.hp > x.hp ? g : x));
  on.crystals = (on.crystals || 0) + FINDS.pack.pays;
  note(r, t('find.pack.struck'));
  shut(r);
}
/**
 * The player's answer: the key of one of the card's answers, or 'leave' to walk on at once. From
 * the field or from town, it does the same. own: nobody answered, and they chose it themselves.
 * False when it cannot be done now.
 */
export function askChoose(/** @type {any} */ r, /** @type {string} */ k, own = false) {
  const v = askView(r),
    a = r?.mist?.ask,
    q = v?.answers.find(x => x.k === k);
  if (!v || !a || (k !== 'leave' && (!q || q.off))) return false;
  // (Nobody strikes a vein or a camp's tent while monsters are at them.)
  if (r.gobs.some((/** @type {any} */ g) => g.aggro && !g.dead)) return false;
  if (k === 'leave') passBy(r);
  else {
    if (!a.step && !own) r.mist.answered = (r.mist.answered || 0) + 1;
    if (a.kind === 'job') {
      if (
        !chooseEvent(
          r,
          v.answers.findIndex(x => x.k === k),
        )
      )
        return false;
      note(r, t('find.job.chose', { title: v.title, what: q?.label || '' }));
      shut(r);
    } else if (MORE_DO[k]) {
      note(r, MORE_DO[k](r, a));
      shut(r);
    } else DO[k](r, a, seededRng(a.seed + 7919 * (a.step + 1))());
  }
  save();
  return true;
}

// ---------- at home ----------
/** What is in the strongboxes they carried home: one good piece each, settled when it was dealt. */
export const openBoxes = (/** @type {any} */ r) =>
  (r.mist.boxes || []).map((/** @type {number} */ seed) =>
    withDice(seed, () => {
      const best = r.LS + QUALITY.length;
      let it = newItem(r.LS);
      for (let i = 0; i < 500 && !(it.g && it.p >= best); i++) it = newItem(r.LS);
      return it;
    }),
  );
