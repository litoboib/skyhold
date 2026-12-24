// The small box for someone who speaks to you unasked: their framed face, their name and a few
// words on a dark band low in the middle of a view. It takes no taps, so you walk on through it,
// and it goes by itself. Any view can use it: callOut(the view's element, who says what).
import { tfxOn } from './townfx.js';

/**
 * name, words: who says what; face: gives their picture as html (js/hero.js championFace), only
 * if it is at hand when later is true.
 * @typedef {{ name: string, words: string, face: (later: boolean) => string }} Call
 */
/** @type {{ el: HTMLElement, end: number } | null} */
let on = null;

/** Puts a picture in a frame: at once if it is at hand, else once the words are up. */
export function faceIn(/** @type {Element} */ at, /** @type {(later: boolean) => string} */ face) {
  at.innerHTML = face(true);
  let tries = 6;
  const draw = () => {
    if (at.innerHTML || !at.isConnected) return;
    at.innerHTML = face(false);
    // (The one stage that draws faces may be busy with a champion's page just closed.)
    if (!at.innerHTML && --tries) setTimeout(draw, 400);
  };
  setTimeout(draw, 30);
}
/** How long words stay up, in ms: time to notice them and read them. */
export const callTime = (/** @type {string} */ words) => Math.min(9000, 2500 + words.length * 65);
/** Whether someone's words are up now. */
export const calling = () => !!on && on.el.isConnected;
/** Shows someone's words over view host; false while someone else is still speaking. */
export function callOut(/** @type {HTMLElement} */ host, /** @type {Call} */ call) {
  if (calling()) return false;
  let el = /** @type {HTMLElement | null} */ (host.querySelector(':scope > .callbox'));
  if (!el) {
    el = document.createElement('div');
    el.className = 'callbox';
    el.setAttribute('role', 'status'); // (read out politely when the words change)
    host.append(el);
  }
  el.innerHTML = '<div class="cb-face" aria-hidden="true"></div><p><b></b> <span></span></p>';
  /** @type {HTMLElement} */ (el.querySelector('b')).textContent = call.name + ':';
  /** @type {HTMLElement} */ (el.querySelector('span')).textContent = call.words;
  faceIn(/** @type {Element} */ (el.firstElementChild), call.face);
  el.classList.remove('off');
  el.classList.toggle('still', !tfxOn());
  on = { el, end: window.setTimeout(callEnd, callTime(call.words)) };
  return true;
}
/** Ends it now: something else needs the player, or the view closed. */
export function callEnd() {
  if (!on) return;
  clearTimeout(on.end);
  on.el.classList.add('off');
  on = null;
}
