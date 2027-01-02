// The Skills panel of whoever has paths, opened from their Skills page (js/unitsview.js): choosing a path, which
// skill stands in which of the six places, the passive and the mastery. What is allowed is decided in
// js/guardpath.js; the tables are js/pathtables.js. It lies over the whole screen, so that all six
// places, the skills and what they do are seen together on a phone held sideways.
import { t } from './text.js';
import { on } from './hooks.js';
import { showDlg, tapRepeats } from './dom.js';
import { allC } from './core.js';
import { HEAL_SKILLS, TANK_SKILLS } from './skills.js';
import { PATHS, PATH_CLASSES, PATH_LV, PATH_SKILLS } from './pathtables.js';
import {
  chooseMastery,
  choosePath,
  equipSkill,
  judgePath,
  masteryOf,
  mayTrain,
  pathClass,
  pathLevel,
  pathOf,
  pathOpen,
  pathRank,
  pathSkills,
  pathSlots,
  pathStart,
  pathsFor,
  placesOf,
  ultimateOf,
} from './guardpath.js';
import { windOf } from './selfheal.js';
import { spellsOf } from './units.js';
import { hasShield } from './raidcasts.js';
import { skillPic } from './skillart.js';
import { draw } from './ui.js';

/** @type {HTMLDialogElement | null} */
let el = null;
/** Who it is open for, what it shows (skills, passives or paths), the skill looked at, whether it waits
 * for a place to put that skill in, and the last thing it said.
 * @type {{ c: Champion, view: string, sel: string, placing: boolean, say: string }} */
let at;

// What stands in the sixth place until the ultimate: a Guardian's Second Wind, if they know it ('wind'),
// a Mage's strongest spell ('m:' and its name), or a healer's Choir of Dawn.
const before = (/** @type {Champion} */ c) =>
  c.role === 'healer'
    ? 'h:chorus'
    : windOf(c)
      ? 'wind'
      : spellsOf(c).length
        ? 'm:' + spellsOf(c)[0].n
        : '';
const pic = (/** @type {string} */ id) =>
  skillPic(id === 'wind' ? 'r:wind' : 'mh'.includes(id[0]) && id[1] === ':' ? id : 'p:' + id);
/** The table row of whatever stands in a place. @param {Champion} c @param {string} id @returns {any} */
const rowOf = (c, id) =>
  id === 'wind'
    ? { ...TANK_SKILLS.wind, job: 'wind', lv: 0 }
    : id === 'h:chorus'
      ? { ...HEAL_SKILLS.chorus, job: 'choir', lv: 0 }
      : id.startsWith('m:')
        ? { ...spellsOf(c)[0], job: 'spell', lv: 0 }
        : PATH_SKILLS[id];
// The six places: the five chosen, then the ultimate or what stands there before it.
const places = (/** @type {Champion} */ c) => [...pathSlots(c), ultimateOf(c) || before(c)];
// The skill a mastery changes: the one it needs, else the basic attack.
const changes = (/** @type {Champion} */ c, /** @type {string} */ m) =>
  pathOf(c).masteries[m]?.needs || pathSlots(c)[0];

// ---------- the parts ----------
function barHtml(/** @type {Champion} */ c) {
  const lit = at.placing ? placesOf(at.sel) : [],
    glow = c.path?.mastery ? changes(c, c.path.mastery) : '';
  return `<ol class="pplaces" aria-label="${t('paths.bar')}">${places(c)
    .map((id, i) => {
      const n = i + 1,
        here = lit.includes(n) && id !== at.sel,
        does = at.placing ? (here ? t('paths.putHere', { n }) : '') : id;
      return `<li><button data-place="${n}" ${does ? '' : 'disabled'} class="${here ? 'here' : ''}${id === at.sel && at.view === 'skills' ? ' sel' : ''}${id && id === glow ? ' glow' : ''}" aria-label="${n}: ${id ? rowOf(c, id).n : t('paths.none')}${here ? '. ' + does : ''}"><i>${n}</i>${id ? pic(id) : ''}${here ? `<em>${t('paths.here')}</em>` : id && id === glow ? `<em>${t('paths.mastered')}</em>` : ''}</button></li>`;
    })
    .join('')}</ol>`;
}
// How often it comes: a strike's pace, any other's wait.
const paceSaid = (/** @type {any} */ K) =>
  K.every ? t('paths.every', { s: K.every }) : K.cd ? t('paths.wait', { s: K.cd }) : '';
function gridHtml(/** @type {Champion} */ c) {
  const now = places(c),
    lv = pathLevel(c);
  return `<div class="pgrid" role="group" aria-label="${t('paths.tab.skills')}">${pathSkills(
    c.path?.id || '',
  )
    .map(id => {
      const K = PATH_SKILLS[id],
        n = now.indexOf(id) + 1,
        shut = K.lv > lv;
      return `<button data-skill="${id}" class="${shut ? 'shut' : ''}" aria-pressed="${at.sel === id}">${pic(id)}${n ? `<i>${n}</i>` : ''}<b>${K.n}</b><span class="pmore">${t('paths.job.' + K.job)}<br>${paceSaid(K)}</span>${shut ? `<small>${t('paths.atLv', { lv: K.lv })}</small>` : ''}</button>`;
    })
    .join('')}</div>`;
}
const fact = (/** @type {string} */ s) => `<span>${s}</span>`;
function skillHtml(/** @type {Champion} */ c) {
  const id = at.sel,
    K = rowOf(c, id),
    n = places(c).indexOf(id) + 1,
    m = masteryOf(c),
    flex = placesOf(id).length > 1,
    home = mayTrain(c),
    shut = K.lv > pathLevel(c),
    // One whose place is fixed has no button: it says where it stands.
    can = placesOf(id).length > 0 && K.job !== 'taunt' && !(n && !flex);
  const facts = [
    t('paths.job.' + K.job),
    ...(K.every ? [t('paths.every', { s: K.every })] : []),
    ...(K.cd ? [t('paths.wait', { s: K.cd })] : []),
  ];
  const do_ = at.placing
    ? `<p class="phow">${t('paths.tapPlace')}</p><button data-do="stop">${t('paths.cancel')}</button>`
    : shut
      ? `<p class="phow">${t('paths.opens', { lv: K.lv })}</p>`
      : !can
        ? `<p class="phow">${t(K.job === 'strike' ? 'paths.inUse' : 'paths.always', { n: n || 6 })}</p>`
        : `<button class="cta" data-do="place" ${home ? '' : 'disabled'}>${t(n ? 'paths.move' : 'paths.equip')}</button>`;
  return `<section class="pskill"><h3>${K.n}</h3><p class="pfacts">${facts.map(fact).join('')}</p><p>${K.d}</p>${K.shield ? `<p class="${hasShield({ c }) ? 'psmall' : 'pwarn'}">${t(hasShield({ c }) ? 'paths.shield' : 'paths.shieldNone')}</p>` : ''}${m && changes(c, m.id) === id ? `<p class="pmast"><b>${m.n}:</b> ${m.d}</p>` : ''}<div class="pdo">${do_}</div></section>`;
}
// On a screen with the height for it (css/looks/paths.css), the passive and the mastery in view too.
function besideHtml(/** @type {Champion} */ c) {
  const P = pathOf(c),
    M = c.path?.mastery && P.masteries[c.path.mastery],
    asleep = M && !masteryOf(c);
  return `<section class="pbeside"><h3>${P.passive.n}</h3><p>${P.passive.d[pathRank(c) - 1]}</p><h3>${M ? M.n : t('paths.mastery')}</h3><p>${M ? M.d : t(pathLevel(c) >= PATH_LV.mastery ? 'paths.masteryPick' : 'paths.masteryAt', { lv: PATH_LV.mastery })}</p>${asleep ? `<p class="pwarn">${t('paths.asleep')}</p>` : ''}</section>`;
}
function passivesHtml(/** @type {Champion} */ c) {
  const P = pathOf(c),
    rank = pathRank(c),
    lv = pathLevel(c),
    open = lv >= PATH_LV.mastery,
    home = mayTrain(c),
    { warnings } = judgePath(c, c.path);
  const card = (/** @type {[string, any]} */ [id, m]) => {
    const mine = c.path?.mastery === id,
      asleep = mine && warnings.includes('inactive_mastery'),
      needs = m.needs ? t('paths.changes', { skill: PATH_SKILLS[m.needs].n }) : t('paths.basic');
    return `<div class="pmcard${mine ? ' on' : ''}"><button data-mastery="${id}" aria-pressed="${mine}" ${open && home ? '' : 'disabled'}><b>${m.n}</b><small>${needs}</small>${mine ? `<em>${t(asleep ? 'paths.asleep' : 'paths.works')}</em>` : ''}<span>${m.d}</span></button>${asleep ? `<button data-restore="${m.needs}">${t('paths.restore', { skill: PATH_SKILLS[m.needs].n })}</button>` : ''}</div>`;
  };
  return `<div class="ppass"><section><h3>${P.passive.n}</h3><p class="pfacts">${fact(t('paths.rank', { n: rank }))}${fact(t('paths.itself'))}</p><p>${P.passive.d[rank - 1]}</p>${rank < 2 ? `<p class="psmall">${t('paths.rankNext', { lv: PATH_LV.rank2 })}<br>${P.passive.d[1]}</p>` : ''}<p class="psmall">${P.weak}</p></section><section><h3>${t('paths.mastery')}</h3><p class="${open && !c.path?.mastery ? 'pwarn' : 'psmall'}">${t(open ? (c.path?.mastery ? 'paths.masteryFree' : 'paths.masteryPick') : 'paths.masteryAt', { lv: PATH_LV.mastery })}</p>${Object.entries(P.masteries).map(card).join('')}</section></div>`;
}
function pathsHtml(/** @type {Champion} */ c) {
  const open = pathOpen(c),
    home = mayTrain(c);
  return `<div class="pways">${pathsFor(c)
    .map(id => {
      const P = PATHS[id],
        mine = c.path?.id === id;
      return `<section class="${mine ? 'on' : ''}"><h3>${P.n}</h3><p class="ppics" aria-hidden="true">${pathStart(
        id,
      )
        .map(pic)
        .join(
          '',
        )}</p><p>${P.d}</p><p class="psmall"><b>${P.passive.n}:</b> ${P.passive.d[0]}</p><p class="psmall">${P.gear}. ${P.weak}</p><div class="pdo">${
        mine
          ? `<p class="phow">${t('paths.mine')}</p>`
          : `<button class="cta" data-path="${id}" ${open && home ? '' : 'disabled'}>${t('paths.take', { path: P.n })}</button>`
      }</div></section>`;
    })
    .join('')}</div>`;
}
// What there is to say under it all: the last thing done, why nothing can be changed, or what the bar lacks.
function noteOf(/** @type {Champion} */ c) {
  if (at.say) return at.say;
  if (!pathOpen(c))
    return t('paths.closed', {
      ...{ lv: PATH_LV.path, now: pathLevel(c), who: PATH_CLASSES[pathClass(c)].n },
    });
  if (!mayTrain(c)) return t('paths.away');
  if (at.view === 'paths') return t(c.path ? 'paths.change' : 'paths.choose');
  const { warnings } = judgePath(c, c.path);
  return ['inactive_mastery', ...Object.values(PATH_CLASSES[pathClass(c)].wants)]
    .filter(w => warnings.includes(w))
    .map(w => t('paths.warn.' + w))
    .join(' ');
}

// ---------- the panel ----------
function paint() {
  if (!el) return;
  const { c, view } = at,
    P = pathOf(c),
    tabs = P ? ['skills', 'passives', 'paths'] : [],
    // (Drawn anew, it keeps the button the finger or the keyboard was on, and how far it was scrolled.)
    had = /** @type {HTMLElement | null} */ (
      el.contains(document.activeElement) ? document.activeElement : null
    ),
    key = had && Object.entries(had.dataset)[0],
    down = [...el.querySelectorAll('.pmain > *, .pmain')].map(x => x.scrollTop);
  el.innerHTML = `<header><b>${c.name}<small>${P ? P.n + ' · ' : ''}${t('walk.lv', { l: c.lv || 1 })}</small></b><nav role="tablist">${tabs.map(v => `<button role="tab" data-view="${v}" aria-selected="${view === v}">${t('paths.tab.' + v)}</button>`).join('')}</nav><button data-do="close">${t('paths.done')}</button></header><div class="pmain ${view}">${view === 'paths' ? pathsHtml(c) : view === 'passives' ? passivesHtml(c) : gridHtml(c) + skillHtml(c) + besideHtml(c)}</div>${P && view !== 'paths' ? barHtml(c) : ''}<p class="pnote" role="status">${noteOf(c)}</p>`;
  if (key)
    /** @type {HTMLElement | null} */ (
      el.querySelector(`[data-${key[0]}="${key[1]}"]:not(:disabled)`) ||
        el.querySelector('header button')
    )?.focus({ preventScroll: true });
  if (view === el.dataset.view)
    el.querySelectorAll('.pmain > *, .pmain').forEach((x, i) => (x.scrollTop = down[i] || 0));
  el.dataset.view = view;
}
/** @type {Record<string, (v: string) => void>} */
const TAP = {
  view(v) {
    Object.assign(at, { view: v, placing: false });
  },
  skill(id) {
    Object.assign(at, { sel: id, placing: false });
  },
  place(n) {
    const { c, sel } = at;
    if (!at.placing) return void Object.assign(at, { sel: places(c)[+n - 1], view: 'skills' });
    if (equipSkill(c, sel, +n)) return void (at.say = t('paths.away'));
    Object.assign(at, { placing: false, say: t('paths.put', { skill: rowOf(c, sel).n, n }) });
  },
  mastery(id) {
    if (chooseMastery(at.c, id)) at.say = t('paths.took', { what: pathOf(at.c).masteries[id].n });
  },
  restore(id) {
    Object.assign(at, { sel: id, view: 'skills', placing: true });
  },
  path(id) {
    if (!choosePath(at.c, id)) return;
    Object.assign(at, { view: 'skills', sel: pathSlots(at.c)[2], placing: false });
    at.say = t('paths.took', { what: PATHS[id].n });
  },
  do(what) {
    if (what === 'close') return el?.close();
    at.placing = what === 'place';
  },
};
function build() {
  const d = document.createElement('dialog');
  d.id = 'pathdlg';
  d.addEventListener('close', () => draw());
  // (Escape, or the phone's back button, first lets go of a skill that waits for its place.)
  d.addEventListener('cancel', e => {
    if (!at.placing) return;
    e.preventDefault();
    at.placing = false;
    paint();
  });
  d.addEventListener('click', e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('button');
    if (!b || tapRepeats()) return;
    // (They may have died or left meanwhile: nothing more to choose.)
    if (!allC().includes(at.c)) return d.close();
    const [what, v] = Object.entries(b.dataset)[0];
    at.say = '';
    TAP[what](v || '');
    if (d.open) paint();
  });
  document.body.appendChild(d);
  return d;
}
/** Opens the panel for champion c. @param {Champion} c */
export function openPaths(c) {
  const d = (el ||= build());
  at = {
    ...{ c, view: pathOf(c) ? 'skills' : 'paths', sel: pathSlots(c)[2] || '' },
    ...{ placing: false, say: '' },
  };
  d.setAttribute('aria-label', t('paths.title', { name: c.name }));
  delete d.dataset.view;
  paint();
  showDlg(d);
}
on('raid:open', () => el?.open && el.close());

/** What their Skills page shows of it: the button, and for one with a path their six.
 * @param {Champion} c */
export function pathSummary(c) {
  const P = pathOf(c),
    button = `<button class="cta" data-paths="1">${t(P ? 'paths.open' : pathOpen(c) ? 'paths.openPick' : 'paths.openLook')}</button>`;
  if (!P) return { button, table: '' };
  return {
    button,
    table: places(c)
      .filter(Boolean)
      .map(id => {
        const K = rowOf(c, id);
        return `<tr><td>${pic(id)} ${K.n}</td><td>${K.d}${K.cd ? ` <span style="color:var(--mute)">${t('paths.wait', { s: K.cd })}</span>` : ''}</td></tr>`;
      })
      .concat(
        `<tr><td>${P.passive.n}</td><td>${P.passive.d[pathRank(c) - 1]}</td></tr>`,
        masteryOf(c) ? `<tr><td>${masteryOf(c)?.n}</td><td>${masteryOf(c)?.d}</td></tr>` : '',
      )
      .join(''),
  };
}
