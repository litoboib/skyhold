// The party on the battle screen (js/raidscreen.js): the champion you play stands large at the
// top left, their bars to the right of their portrait; the others are small below, down the left
// edge. A tap on a small one changes places with the large one. The looks, and the pictures the
// frame and the bars are made of, are in css/raidparty.css (docs/looks/PORTRAIT_FRAME.md).
import { t } from './text.js';
import { AILMENTS } from './monsters.js';
import { byId, qs } from './dom.js';
import { figFace, figReady, figSoon } from './fig3d.js';
import { fxOn } from './fx.js';
import { portrait } from './hero.js';
import { ICONS } from './icons.js';
import { R } from './raid.js';
import { pathSlots } from './guardpath.js';
import { debtOf } from './pathfight.js';
import { PATH_SKILLS } from './pathtables.js';
import { raidHide, raidSay, raidWheelUnit } from './raidcontrol.js';
import { skillSrc } from './skillart.js';
import { BUFF_ICON, DPS_SKILLS, HEAL_SKILLS } from './skills.js';
import { bannerBy } from './supportskills.js';
import { selfHeals } from './selfheal.js';
import { t3Want } from './town3d.js';

const PARTY = {
  column: 4, // small portraits down the left edge; more stand to the right of these
  across: 3, // so many to a row there
  few: 2, // up to so many small ones are drawn a little larger
  swap: 200, // how long two champions take to change places (ms)
};
// Battle states shown under a champion's name (others show nothing).
const STATES = [
  'hold',
  'peel',
  'fight',
  'retreat',
  'kite',
  'back',
  'cast',
  'move',
  'holdpos',
  'attack',
  'lead',
  'shoot',
  'gather',
];
// Which champion (their place in R.units) stands where: the large place first, then the small ones.
/** @type {number[]} */
let places = [];

/** Watches how tall the strip along the top and a contract's line are: what is below them moves. */
export function partyBind(/** @type {HTMLElement} */ root) {
  const wrap = qs(root, '.rwrap'),
    eye = new ResizeObserver(list => {
      for (const { target } of list)
        if (target instanceof HTMLElement && target.offsetHeight)
          wrap.style.setProperty(
            target.id === 'rtop' ? '--rtoph' : '--rjobh',
            target.offsetHeight + 'px',
          );
    });
  for (const el of root.querySelectorAll('#rtop, #rcontract')) eye.observe(el);
}
/** A new battle: the portraits are built afresh. */
export function partyFresh() {
  byId('rparty').dataset.sig = '';
}
// Draws at most one champion's face, so that a frame is never held up by more. The one in the large
// place gets a close picture too, once everyone has a face.
export function nextFace() {
  const box = byId('rparty'),
    i = Number(box.dataset.nextFace);
  if (!R || i < 0 || !figReady()) return;
  const last = i >= R.units.length,
    n = last ? places[0] : i,
    por = box.children[n]?.querySelector('.por');
  // (one of their own, or drawn already: on to the next)
  const c = R.units[n].c,
    own = !por || !!por.querySelector(':scope > img'),
    drawn = last || own ? '' : figSoon(c);
  if (drawn === null) return; // (being drawn)
  if (!last) box.dataset.nextFace = String(i + 1);
  if (!por || own) return;
  let face = /** @type {HTMLElement | null} */ (por.querySelector('.pfc'));
  if (last && (!face || face.dataset.close)) return;
  const url = last ? /src="([^"]+)"/.exec(figFace(c))?.[1] : drawn;
  if (last && face) face.dataset.close = url ? 'yes' : 'none';
  if (!url) return;
  if (!face) {
    face = document.createElement('i');
    face.className = 'pfc';
    por.prepend(face);
  }
  face.style.backgroundImage = 'url(' + url + ')';
}
// Who stands in the large place: the one you play. With nobody picked, or while the next leader
// is being chosen, whoever was there stays (in a town's defense, unless they have fallen).
function large() {
  const u = raidWheelUnit();
  if (u) return R.units.indexOf(u);
  const was = R.units[places[0]] ? places[0] : 0;
  if (R.over || R.ex || !R.units[was].dead) return was;
  const next = R.units.findIndex((/** @type {any} */ o) => !o.dead);
  return next < 0 ? was : next;
}
// Puts everyone where they belong: the large place's class, and each small one's column and row.
function place(/** @type {HTMLElement} */ box) {
  places.forEach((n, at) => {
    const el = /** @type {HTMLElement} */ (box.children[n]),
      i = at - 1,
      more = i - PARTY.column;
    el.classList.toggle('main', !at);
    if (!at) el.setAttribute('aria-current', 'true');
    else el.removeAttribute('aria-current');
    el.style.setProperty('--col', String(more < 0 ? 0 : 1 + (more % PARTY.across)));
    el.style.setProperty('--row', String(more < 0 ? i : Math.floor(more / PARTY.across)));
  });
}
// Two champions change places: each portrait glides from where it was, and the rest fades in.
function swap(/** @type {HTMLElement} */ box, /** @type {number} */ n) {
  const at = places.indexOf(n),
    two = [places[0], n].map(i => /** @type {HTMLElement} */ (box.children[i])),
    was = fxOn() ? two.map(el => qs(el, '.por').getBoundingClientRect()) : [];
  places[at] = places[0];
  places[0] = n;
  place(box);
  was.forEach((from, i) => {
    const por = qs(two[i], '.por'),
      to = por.getBoundingClientRect(),
      time = { duration: PARTY.swap, easing: 'cubic-bezier(.2, .8, .3, 1)' };
    if (!from.width || !to.width) return;
    por.animate(
      {
        transform: [
          `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width})`,
          'none',
        ],
      },
      time,
    );
    for (const bit of [...two[i].children, qs(two[i], '.pst')])
      if (!bit.contains(por)) bit.animate({ opacity: [0, 1] }, time);
  });
}
// A bar's filling slides out of its casing to the left; written only when it moved.
function fill(/** @type {HTMLElement} */ bar, /** @type {number} */ part) {
  const pct = Math.max(0, Math.min(100, 100 * part)) || 0,
    now = `translateX(${Math.round(10 * pct - 1000) / 10}%)`;
  if (bar.dataset.at === now) return;
  bar.dataset.at = now;
  for (const i of bar.querySelectorAll('i')) i.style.transform = now;
}
const bar = (/** @type {string} */ name, trail = false) =>
  `<span class="${name}"><span class="rbo">${trail ? '<i class="rbt"></i>' : ''}<i class="rbf"></i></span><b></b></span>`;
// Built once per battle and then only updated, so a tap is never lost to a redraw halfway through
// it (and once more when the 3D art arrives, for their faces).
export function partyHud() {
  if (!R) return;
  const box = byId('rparty'),
    ready = figReady(),
    fed = !!R.mist && !R.mist.short,
    sig =
      R.units.map((/** @type {any} */ u) => u.name).join('|') +
      (fed ? '|fed' : '') +
      (ready ? '|faces' : t3Want() ? '' : '|drawn');
  if (box.dataset.sig !== sig) {
    if (!box.dataset.sig) places = [];
    box.dataset.sig = sig;
    box.dataset.nextFace = ready ? '0' : '-1';
    box.classList.toggle('few', R.units.length - 1 <= PARTY.few);
    box.classList.toggle('crowd', R.units.length - 1 > PARTY.column);
    box.innerHTML = R.units
      .map(
        (/** @type {any} */ u, /** @type {number} */ i) =>
          `<div class="rpm" data-ru="${i}" role="button">${portrait(u.c, true)}<span class="rnm"><b></b><em>${t('map.lv', { lv: u.c.lv || 1 })}</em></span>${bar('rhp', true)}<i class="pail" hidden><img alt=""><b></b></i><i class="phot" hidden><img alt=""><b></b></i>${bar('rcast')}${fed ? bar('rfed') : ''}</div>`,
      )
      .join('');
    R.units.forEach((/** @type {any} */ u, /** @type {number} */ i) =>
      raidSay(qs(/** @type {HTMLElement} */ (box.children[i]), '.rnm b'), u.name),
    );
    const first = large();
    places = [first, ...R.units.keys()].filter((n, i) => !i || n !== first);
    place(box);
  }
  const now = large();
  if (now !== places[0]) swap(box, now);
  R.units.forEach((/** @type {any} */ u, /** @type {number} */ i) =>
    unitHud(/** @type {HTMLElement} */ (box.children[i]), u, i === places[0]),
  );
}
function unitHud(/** @type {HTMLElement} */ el, /** @type {any} */ u, /** @type {boolean} */ main) {
  const state = u.dead
      ? t('raid.state.fallen')
      : u.tag
        ? u.tag
        : !STATES.includes(u.state)
          ? ''
          : t(
              'raid.state.' +
                ((u.state === 'back' || u.state === 'shoot') && u.beh === 'healer'
                  ? 'heal'
                  : u.state),
            ),
    title = state ? t('raid.unit', { name: u.name, state }) : u.name,
    hp = { n: Math.max(0, Math.ceil(u.hp)), max: Math.round(u.max) },
    says = t('raid.unitBars', { who: title, hp: hp.n, hpMax: hp.max }),
    cast = qs(el, '.rcast');
  el.classList.toggle('dead', !!u.dead);
  el.classList.toggle('sel', raidWheelUnit() === u);
  // The one leading the party shows footprints on their portrait.
  el.classList.toggle('lead', R.lead === u && R.ex && !R.auto && !u.dead);
  if (el.title !== title) el.title = title;
  if (el.getAttribute('aria-label') !== says) el.setAttribute('aria-label', says);
  fill(qs(el, '.rhp'), u.hp / u.max);
  // (The numbers show only on the large one.)
  if (main) {
    raidSay(qs(el, '.rhp > b'), t('raid.bar', hp));
  }
  // In the Mist, how well fed they are: it only falls once meals are missed.
  const fed = /** @type {HTMLElement | null} */ (el.querySelector('.rfed'));
  if (fed) fill(fed, (u.hunger ?? 100) / 100);
  // Badges: what helps them (green): heals over time, the enhancers' party skills, a Vigor shield,
  // Shield Wall; and ailments hurting them (red). Each shows a count when there are several.
  /** @type {Badge[]} */
  const good = [],
    /** @type {Badge[]} */
    bad = [],
    timed = (/** @type {string} */ n, /** @type {number} */ left, /** @type {string} */ icon) =>
      good.push({ left, title: t('raid.hot', { spell: n, s: Math.ceil(left) }), icon });
  if (!u.dead) {
    (u.hots || []).forEach((/** @type {any} */ h) =>
      timed(HEAL_SKILLS[h.id].n, h.left, ICONS.buffs[HEAL_SKILLS[h.id].buff || 'heal-over-time']),
    );
    for (const k in R.buff)
      if (R.buff[k] > 0 && BUFF_ICON[k]) timed(k, R.buff[k], ICONS.buffs[BUFF_ICON[k]]);
    const by = bannerBy(u);
    if (by) timed(by.k, by.end - R.t, skillSrc('s:' + by.k));
    if (u.wall > 0) timed(t('raid.tag.shieldWall'), u.wall, ICONS.buffs[BUFF_ICON.wall]);
    // A Guardian's path: their guards and barrier; and among the ailments, the wounds still to land.
    for (const p of [u.fort, u.pact, u.firm, u.refuse, u.stake, u.parry])
      if (p) timed(PATH_SKILLS[p.id].n, p.left, skillSrc('p:' + p.id));
    if (u.bud) timed(t('raid.bud'), u.bud.left, skillSrc('p:briarsage_wild_graft'));
    if (u.bloom) timed(t('raid.bloom'), u.bloom.ticks, skillSrc('p:briarsage_green_stitch'));
    if (u.bar > 0 && u.barT > 0)
      good.push({
        left: u.barT,
        title: t('raid.barrierLeft', { n: Math.ceil(u.bar), s: Math.ceil(u.barT) }),
        icon: skillSrc('p:' + u.barBy),
      });
    if (debtOf(u) >= 1)
      bad.push({
        left: Infinity,
        title: t('raid.debtLeft', { n: Math.ceil(debtOf(u)) }),
        icon: skillSrc('p:' + pathSlots(u.c)[0]),
      });
    if (u.grit > 0) timed(DPS_SKILLS.grit.n, u.grit, skillSrc('d:grit'));
    for (const [n, left, k] of selfHeals(u)) timed(n, left, ICONS.buffs[BUFF_ICON[k]]);
    if (u.bubT > 0)
      good.push({
        left: u.bubT,
        title: t('raid.bubbleLeft', { n: Math.ceil(u.bub || 0), s: Math.ceil(u.bubT) }),
        icon: ICONS.buffs[BUFF_ICON.Vigor],
      });
    if (u.sh > 0)
      good.push({
        left: Infinity,
        title: t('raid.shieldLeft', { n: Math.ceil(u.sh) }),
        icon: ICONS.buffs[BUFF_ICON.Vigor],
      });
    (u.ails || []).forEach((/** @type {any} */ a) => {
      const A = AILMENTS[a.id];
      bad.push({
        left: a.left,
        title: t('raid.hot', { spell: A.n, s: Math.ceil(a.left) }),
        icon: (A.kind === 'curse' ? ICONS.curses : ICONS.debuffs)[A.icon],
      });
    });
  }
  raidBadge(qs(el, '.phot'), good);
  raidBadge(qs(el, '.pail'), bad);
  raidHide(cast, !u.cast);
  if (u.cast) fill(cast, 1 - u.cast.left / u.cast.full);
}
// One badge on a portrait: hidden with nothing in list; otherwise the icon of the timed one with
// the longest left to run (else an untimed one, such as a shield), a count for more than one, and
// a flash once all have under 3 seconds left.
/** @typedef {{ left: number, title: string, icon: string }} Badge */
/** @param {HTMLElement} b @param {Badge[]} list */
function raidBadge(b, list) {
  raidHide(b, !list.length);
  b.classList.toggle('ending', !!list.length && list.every(x => x.left < 3));
  const tl = list.map(x => x.title).join(', ');
  if (b.title === tl) return;
  b.title = tl;
  const timed = list.filter(x => x.left < Infinity),
    last = (timed.length ? timed : list).reduce(
      (/** @type {Badge | null} */ a, x) => (a && a.left >= x.left ? a : x),
      null,
    ),
    img = /** @type {HTMLImageElement} */ (qs(b, 'img')),
    src = last ? last.icon : '';
  if (src && img.getAttribute('src') !== src) img.src = src;
  raidSay(qs(b, 'b'), list.length > 1 ? String(list.length) : '');
}
