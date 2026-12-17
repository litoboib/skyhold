// Skin store.
function storeHtml() {
  S.skins = S.skins || [];
  const list = SKINS.filter(k => sf === 'all' || k.r === sf);
  const chips = ['all', 'tank', 'healer', 'damage', 'enhancer', 'sabotager']
    .map(
      r =>
        `<button class="chip ${sf === r ? 'on' : ''}" data-sf="${r}">${r === 'all' ? 'All' : ROLE[r]}</button>`,
    )
    .join('');
  return `<div class="sth"><h2 style="margin:0">Skin store</h2><span class="hc2">🪙 <b>${S.res.gold}</b></span></div><div class="chips">${chips}</div><div class="skg">${list
    .map(k => {
      const own = S.skins.includes(k.id),
        ok = S.res.gold >= k.p;
      return `<div class="skc"><span class="skb" style="background:${k.c}" aria-hidden="true">${k.e}</span><b>${k.n}</b><small>${ROLE[k.r]} skin</small>${own ? '<button class="sbuy" disabled>Owned</button>' : `<button class="sbuy ${scf === k.id ? 'cf' : ''}" data-buy="${k.id}" ${ok ? '' : 'disabled'}>${scf === k.id ? 'Tap to confirm' : 'Buy · 🪙' + k.p}</button>`}</div>`;
    })
    .join(
      '',
    )}</div><p style="font-size:calc(13px*var(--ts,1));color:var(--mute);margin:10px 0 0">${smsg || 'Each skin works on every champion of its role. Equip skins from the Units tab.'}</p>`;
}
function bindStore(el) {
  el.querySelectorAll('[data-sf]').forEach(
    b =>
      (b.onclick = () => {
        sf = b.dataset.sf;
        scf = null;
        smsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-buy]').forEach(
    b =>
      (b.onclick = () => {
        const k = SKINS.find(x => x.id === b.dataset.buy);
        if (scf !== k.id) {
          scf = k.id;
          smsg = '';
          draw();
          return;
        }
        if (S.res.gold < k.p) return;
        S.res.gold -= k.p;
        S.skins = S.skins || [];
        S.skins.push(k.id);
        scf = null;
        smsg = k.n + ' bought. Equip it from the Units tab.';
        save();
        draw();
      }),
  );
}
