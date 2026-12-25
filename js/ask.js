// A yes or no question before something that cannot be undone: risking a champion's life in a
// promotion, dissolving champions, erasing the town. Two separate buttons, so a double tap never answers it.
import { t } from './text.js';
import { on } from './hooks.js';
import { tapRepeats } from './dom.js';

/** @type {HTMLDialogElement | null} */
let el = null;
/** @type {(() => void) | null} */
let then = null;
let since = 0;
// A tap this soon (ms) after the question appears was meant for the button underneath.
const SOON = 500;

function build() {
  const d = document.createElement('dialog');
  d.id = 'ask';
  d.setAttribute('role', 'alertdialog');
  d.setAttribute('aria-labelledby', 'askq');
  d.setAttribute('aria-describedby', 'askd');
  d.innerHTML = `<h2 id="askq"></h2><p id="askd"></p><footer><button type="button" data-ask="no"></button><button type="button" data-ask="yes"></button></footer>`;
  // Escape, or the phone's back button, is a no. (The browser says "closed" a moment later: by then
  // the next question may be open, and its yes must still count.)
  d.addEventListener('close', () => {
    if (!d.open) then = null;
  });
  d.addEventListener('click', e => {
    const b = /** @type {HTMLElement} */ (e.target).closest('[data-ask]');
    // (Nor does the third of three taps answer, however late it comes.)
    if (!b || performance.now() - since < SOON || tapRepeats()) return;
    const yes = b.getAttribute('data-ask') === 'yes' ? then : null;
    closeAsk();
    yes?.();
  });
  document.body.appendChild(d);
  return d;
}
/**
 * Asks, and runs `yes` only if the player says yes. The words are shown as they are, never as HTML.
 * @param {{ q: string, d: string, yes: string, no: string }} words @param {() => void} yes
 */
export function ask(words, yes) {
  const d = (el ||= build()),
    put = (/** @type {string} */ sel, /** @type {string} */ s) => {
      const x = d.querySelector(sel);
      if (x) x.textContent = s;
    };
  put('#askq', words.q);
  put('#askd', words.d);
  put('[data-ask=no]', words.no);
  put('[data-ask=yes]', words.yes);
  then = yes;
  since = performance.now();
  if (!d.open) d.showModal(); // "no" comes first, so a keyboard starts there
}
/** The question goes away unanswered (the player, or the game, went to another screen). */
export function closeAsk() {
  then = null;
  if (el?.open) el.close();
}
on('raid:open', closeAsk);
on('raid:close', closeAsk);
/** The questions the game asks. (Homes: js/homesview.js.) */
export const askPromote = (/** @type {Champion} */ c, /** @type {number} */ death, yes) =>
  ask(
    {
      q: t('ask.promo', { name: c.name, star: c.star + 1 }),
      d: t('ask.promoWhy', { death, name: c.name }),
      yes: t('ask.promoYes'),
      no: t('ask.promoNo'),
    },
    yes,
  );
export const askReset = yes =>
  ask(
    {
      q: t('ask.reset'),
      d: t('ask.resetWhy'),
      yes: t('ask.resetYes'),
      no: t('ask.resetNo'),
    },
    yes,
  );
export const askFound = yes =>
  ask(
    {
      q: t('ask.found'),
      d: t('ask.foundWhy'),
      yes: t('ask.foundYes'),
      no: t('ask.foundNo'),
    },
    yes,
  );
export const askDissolve = (/** @type {string[]} */ names, yes) =>
  ask(
    {
      q:
        names.length > 3
          ? t('ask.dissolveMany', { n: names.length })
          : t('ask.dissolve', { names: names.join(', ') }),
      d: (names.length > 3 ? names.join(', ') + '. ' : '') + t('synth.gone'),
      yes: t('ask.dissolveYes'),
      no: t('ask.dissolveNo'),
    },
    yes,
  );
/** Before the party leaves a town's wall to the invaders. */
export const askFallBack = yes =>
  ask(
    {
      q: t('ask.fallBack'),
      d: t('ask.fallBackWhy'),
      yes: t('ask.fallBackYes'),
      no: t('ask.fallBackNo'),
    },
    yes,
  );
