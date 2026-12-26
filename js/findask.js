// The question of a find (js/finds.js): what the card can answer (askView), and what each answer does
// (askChoose). The answers of the later finds: js/findmore.js.
import { t } from './text.js';
import { LEAVE, askedPack, lastJob, living, passBy, room, shut } from './finds.js';
import { ownWay } from './findwait.js';
import { ASK, FINDS } from './findkinds.js';
import { disturbed } from './camping.js';
import { chooseEvent, jobChoices } from './contracts.js';
import { risk } from './tripmind.js';
import { MORE_ANSWERS, MORE_DO, answer } from './findmore.js';
import { emit } from './hooks.js';
import { dispatchHunt } from './mistfoes.js';
import { note } from './mist.js';
import { save, seededRng } from './core.js';

/** @typedef {import('./findmore.js').Answer} Answer */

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
      loss = risk(r, askedPack(r, a));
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
    n = a.kind === 'pack' ? askedPack(r, a).length : a.step * FINDS.vein.pays;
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
      rouse(r, askedPack(r, a), who);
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
  const foes = askedPack(r, a);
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
// Nobody has answered: they take the careful answer by themselves (js/findwait.js), or walk on.
export function chooseOwn(/** @type {any} */ r) {
  const kind = r.mist.ask.kind,
    own = () => ownWay(kind, askView(r)?.answers || []);
  if ((kind === 'job' && !lastJob(r)) || !own()) return passBy(r);
  note(r, t('find.own'));
  // (The vein asks again after each blow: they go on until they stop.)
  while (r.mist.ask) if (!askChoose(r, own(), true)) return passBy(r);
}
