// The page with thirty names (js/thirty.js) on screen, where the Guild Master does not stand in the
// town to tell it: on the town's map, and in the single file, which has no such person. There the
// Explorers' Guild's page (js/guildview.js) shows what they say, until the player goes on.
import { t } from './text.js';
import { S, allC } from './core.js';
import { thirtyLines, thirtyTold } from './thirty.js';
import { townUrl } from './square3dbuild.js';
import { townView } from './townwalk.js';

/** Whether the Guild Master stands in the town, to be talked to: in 3D, where the models are. */
export const masterOut = () => townView() === 'walk' && !!townUrl('npc-guild-master');
/** What they say, for the guild's page; nothing where they tell it themselves, or have told it. */
export function thirtyHtml() {
  const who = allC().find(c => c.name === S.walker) || allC()[0],
    lines = !masterOut() && who && thirtyLines(who.name);
  return lines
    ? `<section class="hcard" id="wdthirty"><h3>${t('sq.name.guild')} · ${t('sq.title.guild')}</h3>${lines.map(l => `<p class="pd">“${l}”</p>`).join('')}<button class="chip" id="wdt">${t('open.next')}</button></section>`
    : '';
}
/** Its button, in page el: heard, and `then` draws the page again. */
export function thirtyBind(/** @type {HTMLElement} */ el, /** @type {() => void} */ then) {
  const heard = /** @type {HTMLElement | null} */ (el.querySelector('#wdt'));
  if (heard)
    heard.onclick = () => {
      thirtyTold();
      then();
    };
}
