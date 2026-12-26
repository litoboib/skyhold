// What the panel of the town you walk says: about the place, thing or person your champion has
// reached (twReach), the list of places to go to, who to walk as, and the notice at a town gate.
// What its buttons do is in js/townwalk.js (twAct).
import { t } from './text.js';
import { BLD } from './buildings.js';
import { JOB } from './jobtables.js';
import { ROOMS } from './roomtables.js';
import { S, allC } from './core.js';
import { fillPanel } from './dom.js';
import { wxNow } from './weather.js';
import { relLab, relV } from './relationships.js';
import { mood } from './lodge.js';
import { isOut } from './wildgate.js';
import { left } from './defenses.js';
import { iEmoji } from './interiordraw.js';
import { SBP } from './square3dplaces.js';
import { SQ } from './square3d.js';
import { thirtyLines, thirtyTold } from './thirty.js';
import { bowlLines, bowlTold } from './bowl.js';
import { keeperOf, keeperWords } from './square3dkeepers.js';
import { about, hello, talkShow } from './talkbox.js';
import { TW, twNote } from './townwalk.js';
import { STALLS, TPROPS } from './townplaces.js';
import { LANDMARKS } from './stonebridge.js';

export function twReach() {
  const s = TW.sel;
  if (!s) return;
  if (s.landmark) {
    TW.sel = null;
    TW.msg = '';
    if (!s.landmark.startsWith('sbm.gate.')) twNote(t('walk.reached', { name: t(s.landmark) }));
    return twPanel();
  }
  TW.pickWho = false;
  const b = (a, txt, v = '') => `<button class="cta" data-ta="${a}" data-tv="${v}">${txt}</button>`;
  if (s.pr)
    TW.msg = `<b>${s.pr.e} ${s.pr.n}</b><br>${s.pr[wxNow().phase] ?? s.pr.say} ${s.pr.k === 'board' ? b('contracts', t('board.open')) : ''} ${b('journal', t(STALLS.includes(s.pr.k) ? 'prop.trade' : 'journal.title'), STALLS.includes(s.pr.k) ? 'Market' : 'Gazette')}`;
  else if (s.m) {
    const c = s.m.c,
      why = s.m.duty ? t('duty.' + s.m.duty) + '. ' : s.m.r ? t('walk.why.' + s.m.r) : '',
      rel = relLab(relV(TW.you.c.name, c.name)),
      acts = `${b('chat', t('walk.chat'))}${b('as', t('walk.as', { name: c.name }), c.name)}`,
      rest = `${why} ${t('walk.with', { rel: rel.e + ' ' + rel.n, name: TW.you.c.name })}`;
    TW.msg = `<b>${c.name} ${'★'.repeat(c.star)}</b> · ${mood(c).e} ${mood(c).n}<br>${rest}<div class="irow">${acts}</div>`;
    TW.talk = { msg: TW.msg, c, line: hello(c, TW.you.c), note: about(c, rest), acts };
  } else {
    const q = s.q,
      p = q.p;
    if (q.empty)
      TW.msg = `${t('walk.empty')}<div class="irow">${b('to', t('walk.buildHere'), q.key)}</div>`;
    else if (q.portal)
      TW.msg = `${t('walk.portal', { level: S.unlocked, left: left() })}<div class="irow">${b('to', t('walk.chooseLevel'), 'portal')}</div>`;
    else if ((p && p.hp <= 0) || (q.key === 'lodge' && !!S.lodge && S.lodge.hp <= 0))
      TW.msg = `${t('walk.wrecked', { name: (p ? BLD[p.k].e + ' ' : '') + q.n })}<div class="irow">${b('to', t('walk.repair'), q.key)}</div>`;
    else if (q.wait) {
      // A workshop nothing is built for yet: what to build; its keeper, if one stands there, says it.
      const says = t('sbm.wait.' + q.key, { name: BLD[q.wait].n }),
        acts = b('to', t('walk.details'), q.key),
        keeper = keeperOf(q);
      TW.msg = `<b>${q.n}</b><br>${says}<div class="irow">${acts}</div>`;
      if (keeper) TW.talk = { msg: TW.msg, keeper, line: says, note: q.n, acts };
    } else {
      const room = q.room != null && ROOMS[p ? p.k : q.room],
        extra =
          p && JOB[p.k]
            ? b('wk', t('walk.workers'), q.key)
            : q.key === 'lodge'
              ? b('lg', t('walk.lodge'))
              : q.key === 'guard'
                ? b('df', t('walk.defenses'))
                : q.key === 'wild'
                  ? b('ex', t('guild.plan'))
                  : '',
        name = p ? BLD[p.k].e + ' ' + q.n + ' · ' + t('walk.lv', { l: p.l }) : q.n,
        what = p ? BLD[p.k].d + '.' : '',
        acts = `${room ? b('in', t('walk.enter'), q.key) : ''}${extra}${b('to', t('walk.details'), q.key)}`,
        keeper = keeperOf(q);
      TW.msg = `<b>${name}</b><br>${what}<div class="irow">${acts}</div>`;
      if (keeper) {
        // (A small moment of the story comes first: js/thirty.js, js/bowl.js.)
        const tale = q.key === 'wild' ? thirtyTold : q.key === 'lodge' ? bowlTold : undefined,
          story =
            q.key === 'wild'
              ? thirtyLines(TW.you.c.name)
              : q.key === 'lodge'
                ? bowlLines(TW.you.c.name)
                : null;
        TW.talk = {
          msg: TW.msg,
          keeper,
          line: story?.[0] ?? keeperWords(keeper.k, 'line', q),
          note: story ? '' : name + (what && ' · ' + what),
          acts,
          more: story?.slice(1),
          told: story ? tale : undefined,
        };
      }
    }
  }
  twPanel();
}
// A single choice for each service. For repeat stalls and empty lots offer the
// nearest entrance. Plot keys remain stable when a building changes state.
export function destinations() {
  const unique = new Map();
  for (const place of SBP.list) {
    const { q, pr, door } = place;
    const key = q ? (q.empty ? 'empty' : 'place-' + q.key) : 'prop-' + TPROPS.indexOf(pr);
    const distance = Math.hypot(door[0] - SQ.x, door[1] - SQ.z);
    if (unique.has(key) && unique.get(key).distance <= distance) continue;
    const building = q?.key === 'lodge' ? S.lodge : q?.p;
    const damaged = building && building.hp <= 0;
    const name = pr
      ? pr.e + ' ' + pr.n
      : q.p
        ? BLD[q.p.k].e + ' ' + q.n + ' · ' + t('walk.lv', { l: q.p.l })
        : q.n;
    unique.set(key, {
      key,
      place,
      distance,
      damaged,
      name,
      order: damaged ? 0 : q?.portal ? 1 : pr?.k === 'board' ? 2 : q?.empty ? 5 : q?.p ? 4 : 3,
    });
  }
  if (TW.nearest) return [...unique.values()].sort((a, b) => a.distance - b.distance);
  return [...unique.values()].sort((a, b) => a.order - b.order || a.distance - b.distance);
}
function guidePanel() {
  const points = [...LANDMARKS];
  if (TW.nearest) {
    const distance = (/** @type {typeof LANDMARKS[number]} */ p) =>
      Math.hypot(SQ.x - p.door[0], SQ.z - p.door[1]);
    points.sort((a, b) => distance(a) - distance(b));
  }
  const landmarks = points
    .map(
      point =>
        `<button class="sqDestination" data-ta="landmark" data-tv="${point.key}">${t(point.key)}</button>`,
    )
    .join('');
  const links = destinations()
    .map(
      ({ key, name, damaged }) =>
        `<button class="sqDestination" data-ta="visit" data-tv="${key}">${damaged ? t('sq.wrecked', { name }) : name}</button>`,
    )
    .join('');
  return `<div class="sqHeading"><b>${t('walk.guide')}</b><button class="sqNearest" data-ta="nearest" aria-pressed="${!!TW.nearest}">${t('walk.nearest')}</button><button data-ta="places" aria-label="${t('walk.closeGuide')}">✕</button></div><details class="sqLandmarks"><summary>${t('sbm.find')}</summary><div class="sqDestinations">${landmarks}</div></details><div class="sqDestinations">${links}</div>`;
}
/** Whether someone is talking to you: the conversation box is what the panel shows. */
export const twTalking = () =>
  !!TW && !!TW.msg && TW.talk?.msg === TW.msg && !TW.guide && !TW.pickWho;
export function twPanel() {
  const el = document.getElementById('tpan');
  if (!el || !TW) return;
  if (twTalking()) return talkShow(el, TW.talk);
  el.classList.remove('tk');
  let h = TW.msg;
  if (TW.guide) h = guidePanel();
  else if (TW.pickWho)
    h = `<b>${t('walk.pick')}</b><div class="ifurs">${allC()
      .filter((c, i, all) => !isOut(c.name) || all.every(x => isOut(x.name)))
      .map(
        c =>
          `<button class="ifur ${c === TW.you.c ? 'on' : ''}" data-ta="who" data-tv="${c.name}"><b>${iEmoji(c)}</b><span>${c.name}</span><small>${'★'.repeat(c.star)}</small></button>`,
      )
      .join('')}</div>`;
  else if (TW.gate != null && !TW.sel && (!h || h === TW.note?.text)) {
    const gate = t('sbm.gate.' + TW.gate);
    h = `<span class="sqWalking"><span>${t('walk.barred', { gate })}</span><button class="cta" data-ta="visit" data-tv="place-wild">${t('walk.guild')}</button></span>`;
  }
  // (Filled again while you read it: the list of landmarks stays open, and where you scrolled to.)
  const landmarksOpen = TW.guide && !!el.querySelector('.sqLandmarks[open]');
  const top = el.scrollTop;
  fillPanel(el, h || '');
  if (landmarksOpen) {
    el.querySelector('.sqLandmarks')?.setAttribute('open', '');
    el.scrollTop = top;
  }
}
