// The conversation box: whoever you talk to in the town's streets, as a framed face, their name
// and their words on parchment along the bottom of the screen, with what you can answer or do
// above it at the right. js/townwalk.js decides what is said (TW.talk) and what each button does.
import { t } from './text.js';
import { byId, fillPanel, qs } from './dom.js';
import { faceIn } from './callbox.js';
import { championFace } from './hero.js';
import { keeperCalled, keeperFace } from './square3dkeepers.js';
import { mood } from './lodge.js';
import { clash, relV } from './relationships.js';
import { wxNow } from './weather.js';

/**
 * Something said in the streets. msg: the panel's plain wording (TW.msg) this goes with: once the
 * panel says something else, this talk is over. c: the champion who speaks, or keeper: the
 * shopkeeper; note: what the game adds (mood, what changed); acts: the buttons; page: the page
 * of the words showing; more: what they go on to say after line, one at a time; told: called once
 * the last of it shows.
 * @typedef {{ msg: string, c?: Champion, keeper?: any, line: string, note: string, acts: string,
 *   page?: number, more?: string[], told?: () => void }} Talk
 */
let shown = '';

/** What champion c says as you walk up to them as hero, before any chat. */
export function hello(/** @type {Champion} */ c, /** @type {Champion} */ hero) {
  const bond = relV(hero.name, c.name);
  if (clash(hero, c) || bond <= -30) return t('walk.hello.cold');
  return t('walk.hello.' + (bond >= 30 ? 'friend' : wxNow().phase), { name: hero.name });
}
/** The small print under it: their mood, what they are doing and how they get on with you. */
export const about = (/** @type {Champion} */ c, /** @type {string} */ rest) =>
  `${mood(c).e} ${mood(c).n} · ${rest}`;

// A shopkeeper's name with their post after it, as over their head: "Pell [Innkeeper]".
const postName = (/** @type {{ name: string, title: string }} */ { name, title }) =>
  name ? `${name} <small class="tk-post">[${title}]</small>` : title;
const ARROW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6l7 4 7-4-7 11z"/><path class="tk-last" d="M5 20h14v2H5z"/></svg>`;
function html(/** @type {Talk} */ k, /** @type {string} */ face) {
  const name = k.c
    ? `${k.c.name} <small aria-label="${t(k.c.star === 1 ? 'units.starOne' : 'units.stars', { n: k.c.star })}">${'★'.repeat(k.c.star)}</small>`
    : postName(keeperCalled(k.keeper.k));
  return `<section class="tk-box" role="group" aria-labelledby="tkname" data-ta="next"><div class="tk-face" aria-hidden="true">${face}</div><div class="tk-page"><h3 id="tkname">${name}</h3><div class="tk-words"><div class="tk-roll"><p>${k.line}</p>${k.note ? `<p class="tk-note">${k.note}</p>` : ''}</div></div></div><button class="tk-next" data-ta="next">${ARROW}</button></section><div class="tk-acts">${k.acts}</div>`;
}
/** Shows talk k in the streets' panel, on the page it was turned to. */
export function talkShow(/** @type {HTMLElement} */ el, /** @type {Talk} */ k) {
  const face = (/** @type {boolean} */ later) =>
      k.c ? championFace(k.c, later) : keeperFace(k.keeper, later),
    now = html(k, face(true)),
    had = el.contains(document.activeElement)
      ? /** @type {HTMLElement} */ (document.activeElement).dataset.ta
      : '';
  el.classList.add('tk');
  if (now !== shown || !el.querySelector('.tk-box')) {
    fillPanel(el, now);
    shown = now;
    watch.disconnect();
    watch.observe(/** @type {Element} */ (el.querySelector('.tk-words')));
    if (!qs(el, '.tk-face').innerHTML)
      faceIn(/** @type {any} */ (el.querySelector('.tk-face')), face);
    if (had) {
      const same = /** @type {HTMLElement | null} */ (el.querySelector(`button[data-ta="${had}"]`));
      (same || qs(el, '.tk-next')).focus({ preventScroll: true });
    }
  }
  turned(k);
}
/** @type {Talk | null} */
let talk = null;
const watch = new ResizeObserver(() => talk && turned(talk));
// How many pages the words take, as they fit on the parchment now.
function pages() {
  const w = document.querySelector('#tpan .tk-words'),
    roll = w?.firstElementChild;
  if (!w || !roll?.clientHeight || !w.clientHeight) return 1;
  // (half a line of slack: letters may hang a pixel or two below their line)
  return Math.max(1, Math.ceil((roll.clientHeight - 8) / w.clientHeight));
}
function turned(/** @type {Talk} */ k) {
  talk = k;
  // (Tapping a button here opens another screen: the panel is gone, and the watch still hears of it.)
  const el = document.getElementById('tpan'),
    w = /** @type {HTMLElement | null | undefined} */ (el?.querySelector('.tk-words'));
  if (!el || !w) return;
  const n = pages(),
    p = (k.page = Math.min(k.page || 0, n - 1)),
    next = qs(el, '.tk-next'),
    last = p === n - 1 && !k.more?.length,
    label = t(last ? 'walk.endTalk' : 'walk.more');
  /** @type {HTMLElement} */ (w.firstElementChild).style.transform =
    `translateY(${-p * w.clientHeight}px)`;
  next.classList.toggle('end', last);
  next.setAttribute('aria-label', label);
  next.title = label;
}
/** Turns to the next page, or to the next thing they say; false when the last one was showing (then the talk is over). */
export function talkNext(/** @type {Talk} */ k) {
  if ((k.page || 0) >= pages() - 1) {
    const line = k.more?.shift();
    if (!line) return false;
    Object.assign(k, { line, page: 0 });
    talkShow(byId('tpan'), k);
    if (!k.more?.length) k.told?.();
    return true;
  }
  k.page = (k.page || 0) + 1;
  turned(k);
  return true;
}
