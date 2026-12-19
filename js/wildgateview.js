// The Wildgate screen: zones, expeditions and the pantry. Rules live in wildgate.js.
import { t } from './text.js';
import { ING_BY, INGREDIENTS } from './ingredients.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { draw } from './ui.js';
import { matsCollection, sendExp, wildBody } from './wildgate.js';

// The pantry: every ingredient, found or not yet, grouped by how it is found.
export function pantryHtml() {
  S.ing = S.ing || {};
  return `<h2>${t('wild.pantry')}</h2>${Object.entries(ING_BY)
    .map(
      ([by, label]) =>
        `<p class="syp" style="margin:8px 0 4px"><b>${label}</b></p><div class="lgs">${Object.entries(
          INGREDIENTS,
        )
          .filter(([, I]) => I.by === by)
          .map(([id, I]) => {
            const n = (S.ing || {})[id] || 0;
            return `<div title="${I.d}"><b>${n ? I.e : '❔'} ${n}</b><small>${n ? I.n : t('wild.undiscovered')}${I.season ? ' · ' + I.season.join(', ') : ''}</small></div>`;
          })
          .join('')}</div>`,
    )
    .join(
      '',
    )}<p class="syp">Ingredients from the wilds and the farms, kept for cooking and brewing. What turns up depends on the land and the season.</p>`;
}
export function wildHtml() {
  return wildBody() + matsCollection() + pantryHtml();
}
export function bindWild(el) {
  el.querySelector('#wdb').onclick = () => {
    UI.tab = 'town';
    draw();
  };
  el.querySelectorAll('[data-wt]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.wt;
        UI.wsT = UI.wsT.includes(n)
          ? UI.wsT.filter(x => x !== n)
          : UI.wsT.length < 3
            ? UI.wsT.concat(n)
            : UI.wsT;
        draw();
      }),
  );
  el.querySelectorAll('[data-wd]').forEach(
    b =>
      (b.onclick = () => {
        UI.wsD = +b.dataset.wd;
        draw();
      }),
  );
  const g = el.querySelector('#wgo');
  if (g) g.onclick = sendExp;
}
