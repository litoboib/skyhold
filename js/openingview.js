// The opening on screen (docs/proposals/OPENING.md): the bells, the choice among five, the arrival,
// who comes along, and a last word. The rules and the steps are in js/opening.js, the figures in
// js/openingstage.js, the crowd in the town in js/openingtown.js, the street in js/openingstreetview.js.
// draw() asks at every redraw whether the opening is on (openingCheck, by way of heroCheck).
import { t } from './text.js';
import { ELS, HERO } from './champions.js';
import { S, save } from './core.js';
import { UI, qs, tapRepeats } from './dom.js';
import { appearance, championFace, heroNameWhy } from './hero.js';
import { itemPic } from './itemart.js';
import { itemName } from './inventory.js';
import { emit } from './hooks.js';
import { guardLook, startStreet } from './openingstreet.js';
import {
  markPlayed,
  openingAlong,
  openingBells,
  openingChoose,
  openingEnd,
  openingFriends,
  openingGift,
  openingOn,
  openingSetOut,
  openingStep,
  openingTake,
  openingWait,
  playedBefore,
} from './opening.js';
import { masterOut } from './thirtyview.js';
import { twSee } from './townwalk.js';
import {
  arrived,
  crowdEnd,
  crowdFaces,
  crowdLoading,
  crowdOver,
  crowdShow,
  townsman,
} from './openingtown.js';
import { streetAhead } from './openingstreet3d.js';
import { flatFace } from './flatface.js';
import { modeCards, pennant } from './modeview.js';
import { chooseMode, modeOpen, tm, unchooseMode } from './mode.js';
import { stageEnd, stageReady, stageShow } from './openingstage.js';
import { R } from './raid.js';
import { newName } from './units.js';
import { t3Want } from './town3d.js';
import { draw } from './ui.js';
import { MAP_BUTTONS } from './buttons.js';

/**
 * Where the player is within a step: line, of the bells or the arrival; pick, the one of the five
 * they look at; duo, who is to come along; naming, whether the name is being changed;
 * mode, the one looked at of the two.
 */
const at = {
  line: 0,
  pick: -1,
  duo: /** @type {string[]} */ ([]),
  naming: false,
  why: '',
  mode: '',
};
/** What the screen shows now, so that a redraw changes nothing that is under a finger. */
let shown = '';
let waiting = 0;
const BELLS = ['open.bells.1', 'open.bells.2', 'open.bells.3'];

// ---------- when ----------
/** Whether the opening holds the screen. Called at every redraw. */
export function openingCheck() {
  if (UI.view !== 'game' || R || UI.busy) return (hide(), false);
  if (S.started && !S.opening) {
    // (Whoever has a town knows the way.)
    markPlayed();
    return (hide(), false);
  }
  const step = openingStep();
  if (!step) return (hide(), false);
  // (First of all, before anybody has lived here: the town's mode, js/modeview.js.)
  paint(step === 'bells' && modeOpen() && !S.mode ? 'mode' : step);
  return true;
}
function box() {
  let o = document.getElementById('opening');
  if (!o) {
    o = document.createElement('div');
    o.id = 'opening';
    o.setAttribute('role', 'dialog');
    o.setAttribute('aria-modal', 'true');
    o.innerHTML =
      '<div class="op-stage"></div><div class="op-cast"></div><div class="op-modes"></div><div class="op-top"></div><div class="op-say" aria-live="polite"></div>';
    document.body.append(o);
    o.addEventListener('click', tapped);
    o.addEventListener('keydown', typed);
    new ResizeObserver(() => place()).observe(/** @type {Element} */ (o));
  }
  return o;
}
function hide() {
  const o = document.getElementById('opening');
  if (!o || o.hidden) return;
  o.hidden = true;
  shown = '';
  clearTimeout(waiting);
  document.body.classList.remove('op-town');
  stageEnd();
  crowdEnd();
}

// ---------- what each step shows ----------
/** @typedef {{ top?: string, cast?: Champion[], pick?: number[], who?: Champion | null,
 *   name?: string, words?: string, more?: string, acts?: string, town?: boolean, light?: boolean,
 *   modes?: string }} Look */
const button = (/** @type {string} */ op, /** @type {string} */ words, main = true, off = false) =>
  `<button class="${main ? 'op-go' : 'op-alt'}" data-op="${op}" ${off ? 'disabled' : ''}>${words}</button>`;
/** The hero, once there is one. */
const you = () => /** @type {Champion} */ (arrived());
const GUARD = guardLook(0);
/** What kind of champion c is, in a word. */
const kind = (/** @type {Champion} */ c) => t('open.kind.' + (c.cls || c.role));

/** The guard's last word: who to take, if they still live; after a lost journey, to try again. */
function lastWord() {
  if (S.last === 'loss') return t('open.after.lost');
  const healer = you().role === 'healer',
    alive = openingFriends().some(c =>
      healer ? ['Archer', 'Mage'].includes(c.cls || '') : c.role === 'healer',
    );
  return t('open.after.' + (!alive ? 'none' : healer ? 'healer' : 'other'));
}

/** @type {Record<string, () => Look>} */
const STEPS = {
  mode: () => ({
    ...{ top: `<h2>${t('mode.title')}</h2>`, modes: modeCards(at.mode) },
    words: t(at.mode ? 'mode.same' : 'mode.pick'),
    acts: button('found', t(at.mode ? 'mode.go.' + at.mode : 'open.next'), true, !at.mode),
  }),
  bells: () => ({
    words: t(BELLS[at.line]),
    acts:
      button('line', t('open.next')) +
      (playedBefore() ? button('skipLines', t('open.skipLines'), false) : ''),
  }),
  choose() {
    const five = S.opening?.five || [],
      c = five[at.pick];
    if (c && at.naming)
      return {
        ...{ cast: five, pick: [at.pick], top: `<h2>${t('open.five')}</h2>` },
        words: `<label for="opname">${t('open.name')}</label><span class="op-name"><input id="opname" maxlength="${HERO.nameMax}" autocomplete="off" autocapitalize="words" enterkeyhint="done" spellcheck="false" value="${c.name}"><button data-op="dice" aria-label="${t('hero.random')}">🎲</button></span><em class="op-why">${at.why}</em>`,
        acts: button('named', t('open.named')) + button('looks', t('open.looks'), false),
      };
    return {
      ...{ cast: five, pick: c ? [at.pick] : [], top: `<h2>${t('open.five')}</h2>` },
      name: c ? `${c.name} · ${kind(c)}${c.el ? ' ' + ELS[c.el].e : ''}` : '',
      words: c ? t('open.does.' + (c.cls || c.role)) : t('open.pick'),
      more: c ? '' : t('open.stars'),
      acts: c
        ? button('take', t('open.take', { name: c.name })) +
          button('naming', t('open.change'), false)
        : '',
    };
  },
  arrive: () => arrival(),
  street: () => arrival(),
  out() {
    const four = openingFriends(),
      n = openingAlong(),
      left = n - at.duo.length,
      // Whom the guard would take: the healer, or for a healer the archer.
      need = you().role === 'healer' ? 'Archer' : 'healer',
      best = four.find(c => (c.cls || c.role) === need);
    return {
      ...{ cast: four, pick: four.flatMap((c, i) => (at.duo.includes(c.name) ? [i] : [])) },
      ...{ who: GUARD, name: t('open.guard') },
      words: t('open.out', { name: you().name }),
      more:
        left > 0
          ? n > 1 && best
            ? tm('open.duo.' + need, { name: best.name, n: left })
            : tm(n > 1 ? 'open.duo.any' : 'open.duo.one', { n: left })
          : [
              '',
              t('open.duoDoneOne', { name: four.find(c => !at.duo.includes(c.name))?.name }),
              t('open.duoDone'),
            ][four.length - n],
      acts: button('go', t('open.portal'), true, left > 0),
    };
  },
  more: () => ({
    ...{
      town: true,
      who: GUARD,
      name: t('open.guard'),
      words: t('open.more', { n: S.opening?.wins || 1 }),
    },
    acts: button('wait', t('open.around')),
  }),
  after: () => ({
    ...{
      town: true,
      who: GUARD,
      name: t('open.guard'),
      words: lastWord(),
    },
    acts: button('guild', t('open.guild')) + button('done', t('open.around'), false),
  }),
};
// The square: they see who has come, one hands over the weapon, and the guard has a request.
/** @returns {Look} */
function arrival() {
  const c = you(),
    gift = S.opening?.gift;
  if (S.opening?.step === 'street') at.line = 2;
  if (at.line === 1 && !gift) at.line = 2;
  if (crowdLoading()) return { town: true, light: true };
  if (at.line === 0)
    return {
      ...{ town: true, who: townsman(0), name: t('open.crowd') },
      words: t('open.cheer', { name: c.name }),
      acts: button('line', t('open.next')),
    };
  if (at.line === 1 && gift)
    return {
      ...{ town: true, who: townsman(1), name: t('open.smith') },
      words: t('open.gift.' + (c.cls || c.role)),
      more: `<span class="op-gift">${itemPic(gift)}<b>${itemName(gift)}</b></span>`,
      acts: button('gift', t('open.take2')),
    };
  return {
    ...{ town: true, who: GUARD, name: t('open.guard'), words: t('open.street') },
    acts:
      button('fight', t('open.toStreet')) +
      (playedBefore() ? button('skipFight', t('open.skipFight'), false) : ''),
  };
}

// ---------- on the page ----------
function paint(/** @type {string} */ step) {
  const o = box(),
    was = o.dataset.step;
  if (was !== step && !(was === 'arrive' && step === 'street')) {
    Object.assign(at, { line: 0, pick: -1, duo: [], naming: false, why: '', mode: '' });
    if (step === 'bells') emit('sound', 'bells');
  }
  o.dataset.step = step;
  o.hidden = false;
  const v = STEPS[step]();
  document.body.classList.toggle('op-town', !!v.town);
  if (v.town) {
    stageEnd();
    const late = step === 'after' || step === 'more';
    if (!late) streetAhead();
    crowdShow(late ? 'none' : at.line === 0 ? 'cheer' : 'gift');
  } else crowdEnd();
  // (The speaker's face is drawn from the 3D art, which may still be on its way.)
  const portrait = v.who ? championFace(v.who) || '' : '';
  const sig = JSON.stringify([step, at, v, stageReady(), !!portrait]);
  if (sig !== shown) {
    shown = sig;
    o.classList.toggle('town', !!v.town && crowdOver());
    o.classList.toggle('drawn', !!v.town && !crowdOver());
    o.classList.toggle('light', !!v.light);
    qs(o, '.op-top').innerHTML =
      (v.top || '') +
      (['mode', 'bells', 'choose', 'out'].includes(step)
        ? `<button class="op-lobby" data-op="lobby" aria-label="${t('open.lobby')}">✕</button>`
        : '') +
      // (A mode tapped by mistake can still be changed: nobody lives here yet.)
      (step === 'choose' && S.mode
        ? `<button class="op-remode" data-op="remode" aria-label="${t('mode.' + S.mode)}: ${t('mode.change')}">${S.mode === 'hardcore' ? pennant() : ''}<span>${t('mode.' + S.mode)}<i>${t('mode.change')}</i></span></button>`
        : '');
    cast(o, v, step);
    modes(o, v.modes || '');
    // Without 3D: the one who came, and those who cheer, as drawn faces in the light.
    qs(o, '.op-stage').innerHTML =
      v.town && !crowdOver()
        ? `<div class="op-faces"><img class="op-you" src="${flatFace(you(), true)}" alt=""><span>${crowdFaces()
            .map(c => `<img src="${flatFace(c, true)}" alt="">`)
            .join('')}</span></div>`
        : '';
    const face = v.who ? `<div class="op-face" aria-hidden="true">${portrait}</div>` : '';
    const say = qs(o, '.op-say');
    say.hidden = !!v.light;
    say.innerHTML = `${face}<div class="op-words">${v.name ? `<b>${v.name}</b>` : ''}<p>${v.words || ''}</p>${v.more ? `<small>${v.more}</small>` : ''}</div>${v.acts ? `<div class="op-acts">${v.acts}</div>` : ''}`;
    say.classList.remove('in');
    void say.offsetWidth;
    say.classList.add('in');
    /** @type {HTMLInputElement | null} */ (o.querySelector('#opname'))?.addEventListener(
      'input',
      e => {
        at.why = heroNameWhy(/** @type {HTMLInputElement} */ (e.target).value.trim());
        qs(o, '.op-why').textContent = at.why;
      },
    );
  }
  place();
  // While the 3D art or the town is on its way, look again.
  clearTimeout(waiting);
  if ((t3Want() && ((v.cast && !stageReady()) || (v.who && !portrait))) || v.light)
    waiting = window.setTimeout(look, 250);
}
const look = () => void openingCheck();
/** The figures' names and the taps on them; their drawn faces too where there is no 3D. */
function cast(/** @type {HTMLElement} */ o, /** @type {Look} */ v, /** @type {string} */ step) {
  const list = v.cast || [],
    el = qs(o, '.op-cast'),
    solid = stageReady();
  el.hidden = !list.length;
  el.classList.toggle('flat', !solid);
  // (Left as they are where only the choice changed: a second tap finds the same button.)
  const key = JSON.stringify([step, solid, list.map(c => [c.name, c.look])]);
  if (el.dataset.key !== key) {
    el.dataset.key = key;
    el.innerHTML = list
      .map(
        (c, i) =>
          `<button data-op="who" data-i="${i}">${solid ? '' : `<img src="${flatFace(c, true)}" alt="">`}<span><b>${c.name}</b><i>${kind(c)}</i></span></button>`,
      )
      .join('');
  }
  [...el.children].forEach((b, i) => {
    b.classList.toggle('on', !!v.pick?.includes(i));
    b.setAttribute('aria-pressed', String(!!v.pick?.includes(i)));
  });
}
/** The two modes to choose from; the choice alone changes no button under a finger. */
function modes(/** @type {HTMLElement} */ o, /** @type {string} */ html) {
  const el = qs(o, '.op-modes');
  el.hidden = !html;
  if (!html || !el.children.length) el.innerHTML = html;
  for (const b of el.querySelectorAll('button'))
    b.setAttribute('aria-pressed', String(b.dataset.m === at.mode));
}
/** Sizes the figures' room to the words over and under it, and shows them. */
function place() {
  const o = document.getElementById('opening');
  if (!o || o.hidden || !UI) return;
  const step = o.dataset.step || '';
  const under = qs(o, '.op-say').offsetHeight + 10;
  if (step === 'mode') {
    o.style.setProperty('--say', under + 'px');
    o.style.setProperty('--top', qs(o, '.op-top').offsetHeight + 'px');
  }
  if (step !== 'choose' && step !== 'out') return stageEnd();
  const v = STEPS[step](),
    names = qs(o, '.op-cast span')?.offsetHeight || 0;
  o.style.setProperty('--say', under + 'px');
  stageShow(qs(o, '.op-stage'), v.cast || [], v.pick || [], [
    qs(o, '.op-top').offsetHeight,
    under + names,
  ]);
}

// ---------- taps ----------
function typed(/** @type {KeyboardEvent} */ e) {
  // The keyboard's own Done key puts the keyboard away: it hides the page on a sideways phone.
  if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.target.blur();
}
/** Takes the name typed for the one picked; false (and says why) if it will not do. */
function rename() {
  const c = S.opening?.five?.[at.pick],
    inp = /** @type {HTMLInputElement | null} */ (document.getElementById('opname')),
    name = inp?.value.trim() ?? '';
  if (!c || !inp || name === c.name) return true;
  at.why = heroNameWhy(name);
  if (!at.why && S.opening?.five?.some(o => o !== c && o.name === name))
    at.why = t('hero.why.taken', { name });
  if (at.why) return false;
  S.used = S.used || [];
  S.used.push((c.name = name));
  save();
  return true;
}
function tapped(/** @type {Event} */ e) {
  const o = box(),
    b = /** @type {HTMLElement | null} */ (/** @type {Element} */ (e.target).closest('[data-op]')),
    step = o.dataset.step;
  // Anywhere on the dark screen of the first lines goes on.
  const op = b ? b.dataset.op : step === 'bells' ? 'line' : '';
  if (!op) return;
  if (op === 'lobby') {
    UI.view = 'lobby';
    return draw();
  }
  if (op === 'line') {
    if (step === 'bells' && ++at.line >= BELLS.length) openingChoose();
    else if (step === 'arrive') at.line++;
  } else if (op === 'mode') at.mode = b?.dataset.m || '';
  else if (op === 'found') {
    if (tapRepeats() || !chooseMode(/** @type {'normal' | 'hardcore'} */ (at.mode))) return;
  } else if (op === 'remode') {
    openingBells();
    unchooseMode();
  } else if (op === 'skipLines') openingChoose();
  else if (op === 'who') choose(Number(b?.dataset.i), step || '');
  else if (op === 'take') return take();
  else if (op === 'naming') at.naming = true;
  else if (op === 'dice') {
    const inp = /** @type {HTMLInputElement} */ (qs(o, '#opname'));
    inp.value = newName();
    inp.dispatchEvent(new Event('input'));
    return;
  } else if (op === 'named') at.naming = !rename();
  else if (op === 'looks') {
    const c = S.opening?.five?.[at.pick];
    if (!c || !rename()) return look();
    appearance(c, true);
    document
      .getElementById('atelier')
      ?.addEventListener('close', () => (save(), look()), { once: true });
    return;
  } else if (op === 'gift') {
    openingGift();
    emit('sound', 'linked');
    at.line = 2;
  } else if (op === 'fight') {
    if (tapRepeats()) return;
    openingOn();
    hide();
    startStreet();
    return;
  } else if (op === 'skipFight') openingOn(true);
  else if (op === 'go') {
    if (tapRepeats()) return;
    if (openingSetOut(at.duo)) hide();
    return;
  } else if (op === 'wait') {
    openingWait();
    return draw();
  } else if (op === 'guild' || op === 'done') {
    openingEnd();
    // (To the Guild Master, who has something to say; or to the guild's page, where nobody stands.)
    const see = op === 'guild' && masterOut();
    if (op === 'guild') UI.tab = see ? 'town' : 'wild';
    draw();
    if (see) twSee('wild');
    return;
  }
  look();
}
// A tap on one of the figures: the first shows them, the next one chooses.
function choose(/** @type {number} */ i, /** @type {string} */ step) {
  if (step === 'choose') {
    if (at.naming && !rename()) return;
    at.naming = false;
    if (at.pick === i) return take();
    at.pick = i;
    return;
  }
  const c = openingFriends()[i];
  if (!c) return;
  if (at.duo.includes(c.name)) at.duo = at.duo.filter(n => n !== c.name);
  else at.duo = [...at.duo, c.name].slice(-openingAlong());
}
function take() {
  if (tapRepeats() || !openingTake(at.pick)) return;
  UI.tab = 'town';
  UI.usel = 0;
  emit('sound', 'cheer');
  draw();
}

// The Summoning Chamber's button on the Map (js/buttons.js).
MAP_BUTTONS.on('summon5', () => {
  openingCheck();
  return false;
});
