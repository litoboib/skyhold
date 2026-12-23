// The jail's page at the Town Hall: who is in, what is missing and for how long, who is out and works
// off a debt, and the button with which the town pays for them. (Its rules are js/jail.js; the button is js/taxview.js's.)
import { t } from './text.js';
import { UI } from './dom.js';
import { heroTag, portrait } from './hero.js';
import { JAIL, debt, debtors, jailLeft, prisoners } from './jail.js';
import { townMoney } from './money.js';
import { jobTxt } from './town.js';
import { hasJob } from './wildgate.js';
import { days, esc, payButton } from './taxview.js';
import { draw } from './ui.js';

/** The name of the page, with how many are on it. */
export const jailTab = () => t('jail.tab', { n: prisoners().length + debtors().length });
/** The Town Hall's two pages. */
export const hallTabs = () =>
  `<div class="jtabs"><button class="chip ${UI.jail ? '' : 'on'}" data-hall="guard">${t('def.guards')}</button><button class="chip ${UI.jail ? 'on' : ''}" data-hall="jail">${jailTab()}</button></div>`;
/** @param {string} title @param {Champion[]} list @param {(c: Champion) => string[]} say */
const people = (title, list, say) =>
  list.length
    ? `<h3 class="jtown">${title}</h3><ul class="jail">${list
        .map(c => {
          const [what, note] = say(c);
          return `<li>${portrait(c)}<div><b>${heroTag(c)}${esc(c.name)}</b><span>${what}</span><small>${note}</small></div>${payButton(c, UI.busy)}</li>`;
        })
        .join('')}</ul>`
    : '';
export function jailHtml() {
  const lists =
    people(t('jail.in'), prisoners(), c => [
      t('jail.short', { n: debt(c) }),
      t('jail.left', { left: days(jailLeft(c)) }),
    ]) +
    people(t('debt.list'), debtors(), c => [
      t('debt.short', { n: debt(c) }),
      hasJob(c.name) ? jobTxt(c) : t('debt.noWork'),
    ]);
  return `<div class="sth"><h2 style="margin:0">${t('jail.page')}</h2><button class="chip" id="dfb">${t('wild.backToTown')}</button></div>${hallTabs()}<p class="syp">${t('jail.rules', { days: JAIL.days })}</p><p class="jtown">${t('tax.town', { n: townMoney() })}</p>${lists || `<div class="dt">${t('jail.empty')}</div>`}`;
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
