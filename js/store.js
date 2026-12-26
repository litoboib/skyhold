// Skin store.
import { t } from './text.js';
import { ROLE, SKINS } from './champions.js';
import { S, save } from './core.js';
import { UI, tapRepeats } from './dom.js';
import { townMoney, townPay } from './money.js';
import { draw } from './ui.js';
import { page } from './pages.js';

export function storeHtml() {
  S.skins = S.skins || [];
  const list = SKINS.filter(k => UI.sf === 'all' || k.r === UI.sf);
  const chips = ['all', 'tank', 'healer', 'damage', 'enhancer', 'sabotager']
    .map(
      r =>
        `<button class="chip ${UI.sf === r ? 'on' : ''}" data-sf="${r}">${r === 'all' ? t('store.all') : ROLE[r]}</button>`,
    )
    .join('');
  return `<div class="sth"><h2 style="margin:0">${t('store.title')}</h2><span class="hc2">◆ <b>${townMoney()}</b></span></div><div class="chips">${chips}</div><div class="skg">${list
    .map(k => {
      const own = S.skins.includes(k.id),
        ok = townMoney() >= k.p;
      return `<div class="skc"><span class="skb" style="background:${k.c}" aria-hidden="true">${k.e}</span><b>${k.n}</b><small>${t('store.roleSkin', { role: ROLE[k.r] })}</small>${own ? `<button class="sbuy" disabled>${t('store.owned')}</button>` : `<button class="sbuy ${UI.scf === k.id ? 'cf' : ''}" data-buy="${k.id}" ${ok ? '' : 'disabled'}>${UI.scf === k.id ? t('store.confirm') : t('store.buy', { p: k.p })}</button>`}</div>`;
    })
    .join(
      '',
    )}</div><p style="font-size:calc(13px*var(--ts,1));color:var(--mute);margin:10px 0 0">${UI.smsg || t('store.note')}</p>`;
}
export function bindStore(el) {
  el.querySelectorAll('[data-sf]').forEach(
    b =>
      (b.onclick = () => {
        UI.sf = b.dataset.sf;
        UI.scf = null;
        UI.smsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-buy]').forEach(
    b =>
      (b.onclick = () => {
        const k = SKINS.find(x => x.id === b.dataset.buy);
        if (!k || (UI.scf === k.id && tapRepeats())) return; // (a double tap confirms nothing)
        if (UI.scf !== k.id) {
          UI.scf = k.id;
          UI.smsg = '';
          draw();
          return;
        }
        if (!townPay(k.p)) return;
        S.skins = S.skins || [];
        S.skins.push(k.id);
        UI.scf = null;
        UI.smsg = t('store.bought', { name: k.n });
        save();
        draw();
      }),
  );
}

// The Store page (js/pages.js).
page('store', 'store', 'ts', el => {
  el.innerHTML = storeHtml();
  bindStore(el);
});
