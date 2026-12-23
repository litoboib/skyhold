// The jail's page at the Town Hall: who is in, what is missing, how long they have, and the button
// with which the town pays for them. (Its rules are js/jail.js; the button is js/taxview.js's.)
import { t } from './text.js';
import { UI } from './dom.js';
import { heroTag, portrait } from './hero.js';
import { JAIL, jailLeft, prisoners } from './jail.js';
import { townMoney } from './money.js';
import { days, esc, payButton } from './taxview.js';
import { draw } from './ui.js';

/** The Town Hall's two pages. */
export const hallTabs = () =>
  `<div class="jtabs"><button class="chip ${UI.jail ? '' : 'on'}" data-hall="guard">${t('def.guards')}</button><button class="chip ${UI.jail ? 'on' : ''}" data-hall="jail">${t('jail.tab', { n: prisoners().length })}</button></div>`;
export function jailHtml() {
  const list = prisoners();
  return `<div class="sth"><h2 style="margin:0">${t('jail.page')}</h2><button class="chip" id="dfb">${t('wild.backToTown')}</button></div>${hallTabs()}<p class="syp">${t('jail.rules', { days: JAIL.days })}</p><p class="jtown">${t('tax.town', { n: townMoney() })}</p>${
    list.length
      ? `<ul class="jail">${list
          .map(
            c =>
              `<li>${portrait(c)}<div><b>${heroTag(c)}${esc(c.name)}</b><span>${t('jail.short', { n: c.jail?.debt ?? 0 })}</span><small>${t('jail.left', { left: days(jailLeft(c)) })}</small></div>${payButton(c, UI.busy)}</li>`,
          )
          .join('')}</ul>`
      : `<div class="dt">${t('jail.empty')}</div>`
  }`;
}
/** @param {HTMLElement} el */
export function bindHall(el) {
  el.querySelectorAll('[data-hall]').forEach(b =>
    b.addEventListener('click', () => {
      UI.jail = b.getAttribute('data-hall') === 'jail';
      draw();
    }),
  );
}
