// The bowl nobody eats (js/bowl.js) on screen: what the innkeeper says, on the Budget Inn's page
// (js/lodgeview.js), until the player goes on.
import { t } from './text.js';
import { S, allC } from './core.js';
import { bowlLines, bowlTold } from './bowl.js';
import { isOut } from './wildgate.js';

/** What they say, for the inn's page; nothing when there is nothing to say, or nobody to hear it. */
export function bowlHtml() {
  const home = allC().filter(c => !isOut(c.name)),
    who = home.find(c => c.name === S.walker) || home[0],
    lines = who && bowlLines(who.name);
  return lines
    ? `<section class="hcard" id="lgbowl"><h3>${t('lodge.keeper')}</h3>${lines.map(l => `<p class="pd">“${l}”</p>`).join('')}<button class="chip" id="lgbowlok">${t('open.next')}</button></section>`
    : '';
}
/** Its button, in page el: heard, and `then` draws the page again. */
export function bowlBind(/** @type {HTMLElement} */ el, /** @type {() => void} */ then) {
  const heard = /** @type {HTMLElement | null} */ (el.querySelector('#lgbowlok'));
  if (heard)
    heard.onclick = () => {
      bowlTold();
      then();
    };
}
