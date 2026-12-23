import { TRIP } from './dungeons.js';
import { loadInfo } from './pack.js';
// One optional objective per departure. Store only plain data so automatic
// recovery can restore an unfinished defence and a player's encounter choice.
import { save, rnd } from './core.js';
import { dispatchHunt } from './mistfoes.js';
import { t } from './text.js';

const pool = ['hunt', 'relic', 'trade', 'defend'];
export function board(s, region) {
  const i = ((s.noticeRoll || 0) + (region === 'frost' ? 2 : 0)) % 4;
  const titles = region === 'frost' ? 'ice' : 'wood';
  return ['rescue', pool[i], pool[(i + 1) % 4]].map(kind => ({
    kind,
    title: t(titles === 'ice' ? 'job.ice.' + kind : 'job.wood.' + kind),
    brief: t('job.brief.' + kind),
    reward: TRIP.jobs[kind] + TRIP.scout * Math.min(s.scoutsSaved || 0, 2),
  }));
}
/** The job taken from one region's notice board: its place is there, wherever the party lands. */
export function startContract(s, r, kind, region = r.mist.region) {
  const m = r.mist;
  const offer = board(s, region).find(q => q.kind === kind);
  // Rotate on departure only. Reopening the board never rerolls a job.
  s.noticeRoll = ((s.noticeRoll || 0) + 1 + rnd(3)) % 4;
  if (!offer) return;
  const local = r.map.camps.filter(k => k.x >= r.map.divide === (region === 'frost'));
  const site = local[1 + rnd(2)];
  m.contract = { ...offer, x: site.x + 85, y: site.y + 54, done: false };
  const c = m.contract;
  if (kind === 'hunt') {
    const target = r.gobs.find(g => g.camp === site.i && !g.boss);
    c.target = target;
    target.elite = c.title;
    target.hp = target.max = Math.ceil(target.max * 1.6);
    target.atk *= 1.15;
    c.x = target.x;
    c.y = target.y;
  }
}
function distance(r, c) {
  return Math.hypot(r.lead.x - c.x, r.lead.y - c.y);
}
// Holding champions can briefly chase an attacker beyond the circle.
// A movement order clears the anchor. The party must then reach the site again.
function holding(r, c) {
  const lead = r.lead;
  const anchor = lead.stance === 'hold' && !r.dest && lead.home;
  return (
    distance(r, c) <= 105 ||
    (anchor && Math.hypot(anchor.x - c.x, anchor.y - c.y) <= 105 && distance(r, c) <= 225)
  );
}
export function tickContract(r, dt) {
  const c = r.mist?.contract;
  if (!c || c.done) return;
  if (c.target) {
    c.x = c.target.x;
    c.y = c.target.y;
    c.done = c.target.dead;
  }
  if (c.hold > 0 && holding(r, c) && !r.mist.sleepUntil) {
    c.hold = Math.max(0, c.hold - dt);
    c.done = !c.hold;
  }
}
const choices = {
  rescue: ['escort', 'salvage'],
  relic: ['recover', 'release'],
  trade: ['barter', 'guide'],
  defend: ['stand'],
  hunt: [],
};
export function contractView(r) {
  const c = r.mist?.contract;
  if (!c || r.over) return null;
  const d = distance(r, c);
  const arrow = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'][
    (8 + Math.round((Math.atan2(c.y - r.lead.y, c.x - r.lead.x) * 4) / Math.PI)) % 8
  ];
  const nearby = c.hold ? holding(r, c) : d <= 80;
  const actions =
    r.speed && !c.done && !c.hold && nearby && !r.mist.sleepUntil ? choices[c.kind] : [];
  const hint = c.done
    ? t('job.return', { n: c.reward })
    : !nearby
      ? t('job.range', { arrow, n: Math.ceil(d / 10) })
      : c.hold
        ? t('job.hold', { n: Math.ceil(c.hold) })
        : t('job.here.' + c.kind);
  return {
    title: c.title,
    hint,
    x: c.x,
    y: c.y,
    choices: actions.map(k => t('job.act.' + k, { n: TRIP.part })),
    done: c.done,
  };
}
export function chooseEvent(r, index) {
  if (!r?.mist?.contract || r.over || !r.speed || !contractView(r)?.choices[index]) return;
  const m = r.mist,
    c = m.contract;
  const action = choices[c.kind][index];
  if (action === 'barter' && m.wood < 3) {
    r.msg = t('job.short');
    r.msgT = 3;
    return;
  }
  const extra = action === 'salvage' ? 4 : action === 'barter' ? 3 : action === 'guide' ? 2 : 0;
  if (extra > loadInfo(r).free) {
    r.msg = t('field.free', { n: extra });
    r.msgT = 3;
    return;
  }
  c.action = action;
  if (action === 'escort') m.fatigue = Math.min(100, (m.fatigue || 0) + 15);
  if (action === 'salvage') {
    m.stone += 4;
    c.reward = TRIP.part;
  }
  if (action === 'release') {
    m.fatigue = Math.max(0, (m.fatigue || 0) - 40);
    c.reward = TRIP.part;
  }
  if (action === 'barter') {
    m.wood -= 3;
    m.stone += 6;
  }
  if (action === 'guide') {
    m.kits++;
    c.reward = TRIP.part;
  }
  if (action === 'stand' || action === 'recover') {
    dispatchHunt(
      r,
      r.units.filter(u => !u.dead),
      2,
    );
    c.hold = action === 'stand' ? 12 : 6;
  } else c.done = true;
  save();
}
export function settleContract(s, r, win) {
  const c = r.mist.contract;
  if (!c) return '';
  if (!win || !c.done) return t('job.failed', { title: c.title });
  r.mist.crystals += c.reward; // shared out with the rest of what they bring (js/trip.js)
  s.contractsDone = (s.contractsDone || 0) + 1;
  if (c.action === 'escort') s.scoutsSaved = (s.scoutsSaved || 0) + 1;
  if (c.action === 'recover') s.mistRelics = (s.mistRelics || 0) + 1;
  return (
    t('job.paid', { title: c.title, n: c.reward }) +
    ' ' +
    t('job.end.' + (c.action || 'hunt'), { n: TRIP.scout })
  );
}
