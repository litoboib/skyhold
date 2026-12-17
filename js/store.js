// Skin store.
import { ROLE, SKINS } from './champions.js';
import { S, UI, save } from './core.js';
import { draw } from './ui.js';

export function storeHtml() {
  S.skins = S.skins || [];
  const list = SKINS.filter(k => UI.sf === 'all' || k.r === UI.sf);
  const chips = ['all', 'tank', 'healer', 'damage', 'enhancer', 'sabotager']
    .map(
      r =>
        `<button class="chip ${UI.sf === r ? 'on' : ''}" data-sf="${r}">${r === 'all' ? 'All' : ROLE[r]}</button>`,
    )
    .join('');
  return `<div class="sth"><h2 style="margin:0">Skin store</h2><span class="hc2">🪙 <b>${S.res.gold}</b></span></div><div class="chips">${chips}</div><div class="skg">${list
    .map(k => {
      const own = S.skins.includes(k.id),
        ok = S.res.gold >= k.p;
      return `<div class="skc"><span class="skb" style="background:${k.c}" aria-hidden="true">${k.e}</span><b>${k.n}</b><small>${ROLE[k.r]} skin</small>${own ? '<button class="sbuy" disabled>Owned</button>' : `<button class="sbuy ${UI.scf === k.id ? 'cf' : ''}" data-buy="${k.id}" ${ok ? '' : 'disabled'}>${UI.scf === k.id ? 'Tap to confirm' : 'Buy · 🪙' + k.p}</button>`}</div>`;
    })
    .join(
      '',
    )}</div><p style="font-size:calc(13px*var(--ts,1));color:var(--mute);margin:10px 0 0">${UI.smsg || 'Each skin works on every champion of its role. Equip skins from the Units tab.'}</p>`;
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
        if (UI.scf !== k.id) {
          UI.scf = k.id;
          UI.smsg = '';
          draw();
          return;
        }
        if (S.res.gold < k.p) return;
        S.res.gold -= k.p;
        S.skins = S.skins || [];
        S.skins.push(k.id);
        UI.scf = null;
        UI.smsg = k.n + ' bought. Equip it from the Units tab.';
        save();
        draw();
      }),
  );
}
