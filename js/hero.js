import { availableRig } from './town3dfig.js';
import { editLook } from './atelier.js';
import { figFace, figLater, figMount, figWhenReady } from './fig3d.js';
import { flatFace } from './flatface.js';
export function appearance(c, creating = false) {
  editLook(c, creating, {
    figMount,
    figWhenReady,
    save,
    draw,
    allC,
    flatFace,
    hasRig: x => !!availableRig(x),
  });
}
// The character creator: your hero, the main character. Made when a town is founded (and offered
// once to towns founded before heroes existed). The hero fights and levels like any champion,
// walks the town as you and leads the party in dungeons. A hero who falls is gone for good: the
// town carries on without a main character, and gets a new hero only when a new town is
// founded. Settings live in HERO.
import { t } from './text.js';
import { CLASSES, ELS, HERO, LEG, PARTY_MAX, PORTRAIT, RI, ROLE, SYL1, SYL2 } from './champions.js';
import { DESC, SKILLS, SUPPORT_LEARN } from './skills.js';
import { PERS } from './life.js';
import { S, allC, pick, save } from './core.js';
import { UI, byId } from './dom.js';
import { addCls, summon, townLost } from './units.js';
import { ensureInv } from './inventory.js';
import { R, RCOL } from './raid.js';
import { draw } from './ui.js';

/** How many skills an enhancer or a sabotager hero chooses. */
const KNOWS = SUPPORT_LEARN[HERO.star];
/** @type {any} */ // the hero being made: { name, role, cls, el, skills, pers, crest, col }
let HD = null;
/** The town the player said "Not now" in, for as long as the game stays open. @type {Save | null} */
let heroSkip = null;
let heroMode = 'new'; // 'new': first champion of a town; 'join': joins a town that has champions

export const heroOf = () => allC().find(c => c.hero);
/** @param {Champion} c */
// A champion's small round portrait with their stars underneath. The picture comes from
// PORTRAIT (champions.js), or a legend's own; without one it is the face of their 3D figure
// (js/fig3d.js), or a drawn one where there is no 3D (js/flatface.js).
/** @param {Champion} c */
export function portrait(c, deferFace = false) {
  const own =
      (c.legend && LEG[c.legend] && LEG[c.legend].img) || PORTRAIT[c.cls || ''] || PORTRAIT[c.role],
    face = own || deferFace ? '' : figLater(c),
    src = own || flatFace(c),
    col = RCOL[c.role] || '#8a7458';
  return `<span class="pwrap"><span class="por" style="border-color:${col}">${src ? `<img src="${src}" alt="">` : face ? `<i class="pfc" style="background-image:url(${face})"></i>` : ''}<i class="pob" style="background:${col}">${RI[c.role] || ''}</i></span><span class="pst" aria-label="${t('units.stars', { n: c.star })}">${'★'.repeat(c.star)}</span></span>`;
}
/** Champion c's face alone, large, for a square frame (js/talkbox.js); later: only if it is at hand. */
export function championFace(/** @type {Champion} */ c, later = false) {
  const src =
    (c.legend && LEG[c.legend] && LEG[c.legend].img) ||
    PORTRAIT[c.cls || ''] ||
    PORTRAIT[c.role] ||
    flatFace(c);
  return src ? `<img src="${src}" alt="">` : figFace(c, later);
}
export const heroTag = c =>
  c && c.hero
    ? `<span class="hcr" style="color:${c.col}" title="${t('hero.yours')}">${c.crest}</span> `
    : '';
// The town's hero has died; the other champions carry on.
const heroLost = () => !!S.heroName && !heroOf();
// Names that are spoken for: the living, the fallen (the memorial goes by name) and the legends.
const nameTaken = (/** @type {string} */ n) =>
  allC().some(c => c.name === n) ||
  (S.fallen || []).some(f => f.n === n) ||
  Object.values(LEG).some(l => l.name === n);
const escName = (/** @type {string} */ n) =>
  n.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
function heroName() {
  let n = '';
  for (let i = 0; i < 50 && (!n || nameTaken(n)); i++) n = pick(SYL1) + pick(SYL2);
  return n;
}
function heroWhy() {
  const n = (HD.name || '').trim();
  if (!n) return t('hero.why.name');
  if (n.length > HERO.nameMax) return t('hero.why.long', { max: HERO.nameMax });
  // (Letters of any alphabet, with their accents: Łucja, Şeyma, Анна.)
  if (!/^\p{L}[\p{L}\p{M}]*(?:[ -]\p{L}[\p{L}\p{M}]*)*$/u.test(n)) return t('hero.why.letters');
  if (nameTaken(n)) return t('hero.why.taken', { name: n });
  if (HD.role === 'damage' && !HD.cls) return t('hero.why.class');
  if (HD.cls === 'Mage' && !HD.el) return t('hero.why.element');
  if (SKILLS[HD.role] && HD.skills.length < KNOWS) return t('hero.why.skill', { n: KNOWS });
  if (heroMode === 'join' && S.champs.length >= PARTY_MAX && (S.bench || []).length >= 10)
    return t('hero.why.full');
  return '';
}
export function heroOpen(mode) {
  heroMode = mode || (S.started ? 'join' : 'new');
  HD = {
    name: heroName(),
    role: 'tank',
    cls: '',
    el: '',
    skills: [],
    pers: 'Brave',
    crest: pick(HERO.crests),
    col: pick(HERO.colors),
  };
  let o = document.getElementById('hero');
  if (!o) {
    o = document.createElement('div');
    o.id = 'hero';
    document.body.appendChild(o);
    o.addEventListener('click', heroClick);
    o.addEventListener('input', e => {
      const inp = /** @type {HTMLInputElement} */ (e.target);
      if (inp.id !== 'hname') return;
      HD.name = inp.value;
      heroPrev();
    });
    // The keyboard's own Done key puts the keyboard away: it hides the page on a sideways phone.
    o.addEventListener('keydown', e => {
      const inp = /** @type {HTMLInputElement} */ (e.target);
      if (e.key === 'Enter' && inp.id === 'hname') inp.blur();
    });
  }
  o.hidden = false;
  heroDraw();
  /** @type {HTMLElement} */ (o.querySelector('.hcard')).scrollTop = 0;
}
function heroClose() {
  const o = document.getElementById('hero');
  if (o) o.hidden = true;
}
function heroPrev() {
  const p = document.querySelector('#hero .hprev'),
    e = document.querySelector('#hero .herr');
  if (!p || !e) return;
  const sub = HD.role === 'damage' ? HD.cls : SKILLS[HD.role] ? HD.skills.join(', ') : '';
  p.innerHTML = `<span class="hav" style="border-color:${HD.col}"><span>${RI[HD.role]}</span><i style="background:${HD.col}">${HD.crest}</i></span><div><b>${escName((HD.name || '').trim()) || t('hero.yours')}</b><small>${'★'.repeat(HERO.star)} ${ROLE[HD.role]}${sub ? ' · ' + (HD.el ? ELS[HD.el].e + ' ' : '') + sub : ''} · ${HD.pers}</small></div>`;
  e.textContent = heroWhy();
  /** @type {HTMLButtonElement} */ (document.querySelector('#hero [data-h="go"]')).disabled =
    !!heroWhy();
}
function heroDraw() {
  const o = byId('hero'),
    opt = (k, v, on, inner, title) =>
      `<button class="hop ${on ? 'on' : ''}" data-h="${k}" data-v="${v}" aria-pressed="${on}" ${title ? `title="${title}"` : ''}>${inner}</button>`,
    sec = (head, body, note) =>
      `<h3>${head}</h3><div class="hops">${body}</div>${note ? `<p class="hnote">${note}</p>` : ''}`;
  const roles = Object.keys(ROLE)
      .map(r => opt('role', r, HD.role === r, `<span>${RI[r]}</span><b>${ROLE[r]}</b>`))
      .join(''),
    cls =
      HD.role === 'damage'
        ? sec(
            t('hero.class'),
            CLASSES.map(k => opt('cls', k, HD.cls === k, `<b>${k}</b>`)).join(''),
            HD.cls ? DESC[HD.cls] : t('hero.classNote'),
          ) +
          (HD.cls === 'Mage'
            ? sec(
                t('hero.element'),
                Object.keys(ELS)
                  .map(k => opt('el', k, HD.el === k, `<span>${ELS[k].e}</span><b>${ELS[k].n}</b>`))
                  .join(''),
                t('hero.elementNote'),
              )
            : '')
        : SKILLS[HD.role]
          ? sec(
              t('hero.skills'),
              SKILLS[HD.role]
                .map(k => opt('skill', k, HD.skills.includes(k), `<b>${k}</b>`))
                .join(''),
              HD.skills.map(k => `<b>${k}:</b> ${DESC[k]}`).join('<br>') ||
                t('hero.skillNote', { n: KNOWS }),
            )
          : '';
  o.innerHTML = `<div class="hcard" role="dialog" aria-modal="true" aria-labelledby="hh"><h2 id="hh">${t(heroMode === 'new' ? 'hero.create' : 'hero.yours')}</h2><p class="hsub">${t(
    heroMode === 'new' ? 'hero.introNew' : 'hero.introJoin',
  )} ${t('hero.falls')}</p><div class="hprev"></div><button data-h="appearance" class="tailor">${t('look.customize')}</button><h3><label for="hname">${t('hero.name')}</label></h3><div class="hname"><input id="hname" maxlength="${HERO.nameMax}" autocomplete="off" autocapitalize="words" enterkeyhint="done" spellcheck="false" value="${escName(HD.name)}"><button data-h="dice" aria-label="${t('hero.random')}">🎲</button></div>${sec(t('hero.role'), roles, t('hero.role.' + HD.role))}${cls}${sec(
    t('hero.pers'),
    Object.keys(PERS)
      .map(k => opt('pers', k, HD.pers === k, `<b>${k}</b>`))
      .join(''),
    PERS[HD.pers] + ' ' + t('hero.persNote'),
  )}${sec(
    t('hero.crest'),
    HERO.crests.map(k => opt('crest', k, HD.crest === k, `<span>${k}</span>`)).join(''),
  )}${sec(
    t('hero.colour'),
    HERO.colors
      .map(k =>
        opt(
          'col',
          k,
          HD.col === k,
          `<i class="hsw" style="background:${k}"></i>`,
          t('hero.colour'),
        ),
      )
      .join(''),
  )}<p class="hnote">${t('hero.starts', { star: HERO.star })}</p><div class="hfoot"><p class="herr" aria-live="polite"></p><button class="cta" data-h="go">${t(heroMode === 'new' ? 'hero.found' : 'hero.raise')}</button></div><button class="hlater" data-h="later">${t('hero.later')}</button></div>`;
  heroPrev();
}
function heroClick(e) {
  const b = e.target.closest('[data-h]');
  if (!b) return;
  const k = b.dataset.h,
    v = b.dataset.v,
    inp = document.getElementById('hname');
  if (inp) HD.name = inp.value;
  if (k === 'later') {
    heroSkip = S;
    if (heroMode === 'join') S.heroAsked = true;
    save();
    return heroClose();
  }
  if (k === 'appearance') return appearance(HD, true);
  if (k === 'go') return heroMake();
  if (k === 'dice') HD.name = heroName();
  else if (k === 'role') {
    HD.role = v;
    HD.cls = HD.el = '';
    HD.skills = [];
  } else if (k === 'cls') {
    HD.cls = v;
    if (v !== 'Mage') HD.el = '';
  } else if (k === 'skill') {
    // (One too many: the first chosen makes way.)
    HD.skills = HD.skills.includes(v)
      ? HD.skills.filter(x => x !== v)
      : HD.skills.concat(v).slice(-KNOWS);
  } else HD[k] = v;
  const card = () => /** @type {HTMLElement} */ (document.querySelector('#hero .hcard')),
    sc = card().scrollTop;
  heroDraw();
  card().scrollTop = sc;
}
function heroMake() {
  if (heroWhy()) return heroPrev();
  const c = {
    name: HD.name.trim(),
    role: HD.role,
    star: HERO.star,
    tier: HERO.tier,
    v: 1,
    fl: 0,
    lv: 1,
    hero: true,
    look: HD.look,
    crest: HD.crest,
    col: HD.col,
    pers: HD.pers,
  };
  if (HD.cls) c.cls = HD.cls;
  if (HD.el) c.el = HD.el;
  if (HD.skills.length) c.sskills = HD.skills;
  addCls(c);
  S.used = S.used || [];
  S.used.push(c.name);
  S.walker = c.name;
  S.heroName = c.name;
  S.heroAsked = true;
  heroClose();
  if (heroMode === 'new') return summon(c);
  ensureInv(c);
  if (S.champs.length < PARTY_MAX) S.champs.push(c);
  else (S.bench = S.bench || []).push(c);
  save();
  draw();
}
// Word of the hero's death, once, before the town is drawn: that is where the report is read, and
// a battle that starts before then clears it. A dungeon break they fell in is still told as well.
export const heroLostText = () => t('hero.lost', { name: S.heroName || '' });
export function heroNews() {
  if (UI.view !== 'game' || UI.tab !== 'town' || UI.busy) return;
  if (!heroLost() || S.heroGone === S.heroName) return;
  S.heroGone = S.heroName;
  // (With nobody left, the empty town's own screen says it all: lostCheck in js/unitsview.js.)
  if (allC().length) S.report = (S.report ? S.report + ' ' : '') + heroLostText();
  save();
}
// Called from draw(): opens the creator when a town has no hero yet.
export function heroCheck() {
  const o = document.getElementById('hero');
  if ((o && !o.hidden) || UI.view !== 'game' || UI.busy || R || heroSkip === S || townLost())
    return;
  if (!S.started) heroOpen('new');
  else if (!S.heroAsked && !S.heroName && allC().length) heroOpen('join');
}
document.addEventListener('click', e => {
  if (/** @type {Element} */ (e.target).closest('[data-mkhero]'))
    heroOpen(S.started ? 'join' : 'new');
});
