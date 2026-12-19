// The lodge screen: rooms, chefs, upgrades and repairs. Rules live in lodge.js.
import { t } from './text.js';
import { AMEN, MEALS } from './buildings.js';
import { S, afford, have, save } from './core.js';
import { UI } from './dom.js';
import { allUnits } from './units.js';
import { ico } from './unitsview.js';
import { jLv, lodgeMax } from './town.js';
import { isOut, isWorker } from './wildgate.js';
import { isGuard } from './defenses.js';
import { draw } from './ui.js';
import { canFill, chefCap, eligible, lodgeCost, mood } from './lodge.js';
import { matsHtml } from './map.js';

export function lodgeHtml() {
  have(S.lodge);
  const L = S.lodge,
    cap = 5 * L.lv,
    u = allUnits(),
    byN = n => (u.find(y => y.c.name === n) || {}).c;
  const rs = L.rooms.filter(Boolean).length,
    fedN = L.fedOK === false ? 0 : Math.min(rs, chefCap());
  let h = `<div class="sth"><h2 style="margin:0">${t('lodge.title', { lv: L.lv })}</h2><button class="chip" id="lgb">${t('wild.backToTown')}</button></div><p class="syp">${t('lodge.intro')}</p>`;
  if (UI.lmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.lmsg}</div>`;
  h += `<div class="lgs"><div><b>${rs}/${cap}</b><small>${t('lodge.filled')}</small></div><div><b>${fedN}/${rs}</b><small>${t('lodge.fed')}</small></div><div><b>${MEALS[L.lv - 1]}</b><small>${t('lodge.menu')}</small></div></div><p class="syp">${t('lodge.pantry', { food: Math.floor(S.res.food || 0) })}${L.fedOK === false ? ' <b>' + t('lodge.hungry') + '</b>' : ''}<br>${t('lodge.amen', { list: AMEN.slice(0, L.lv).join(', ') })}</p>`;
  for (let w = 0; w < L.lv; w++) {
    h +=
      `<h2>${t('lodge.wing', { n: w + 1 })}</h2><div class="party">` +
      [0, 1, 2, 3, 4]
        .map(j => {
          const i = w * 5 + j,
            n = L.rooms[i],
            c = n && byN(n),
            on = UI.lsel === 'r' + i ? 'on' : '';
          return c
            ? `<button class="ch rm ${on}" data-rm="${i}" aria-label="${t('lodge.roomOf', { n: i + 1, name: c.name })}"><div class="ic">${ico(c)}</div><b>${c.name}</b>${hapBar(c)}</button>`
            : `<button class="ch rm empty ${on}" data-rm="${i}" aria-label="${t('lodge.roomEmpty', { n: i + 1 })}"><div class="ic">🛏️</div><small>${t('lodge.empty')}</small></button>`;
        })
        .join('') +
      '</div>';
  }
  if (UI.lsel && UI.lsel[0] === 'r') {
    have(UI.lsel);
    const i = +UI.lsel.slice(1),
      n = L.rooms[i];
    if (n)
      h += `<div class="dt">${t('lodge.lives', { name: n, n: i + 1 })}<button class="cta" data-la="out">${t('lodge.out')}</button></div>`;
    else {
      const el = eligible();
      h += `<div class="dt">${t('lodge.choose', { n: i + 1 })}${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-mv="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><small>${t((c.wins || 0) > 1 ? 'lodge.wins' : 'lodge.win', { n: c.wins })}</small></button>`).join('')}</div>` : `<p class="syp">${t('lodge.noneEligible')}</p>`}</div>`;
    }
  }
  h += `<button class="cta" data-la="fill" ${canFill() ? '' : 'disabled'}>${t('lodge.fill')}</button>`;
  h +=
    `<h2>${t('lodge.kitchen')}</h2><p class="syp">${t('lodge.kitchenNote')}</p><div class="party">` +
    Array.from({ length: L.lv }, (_, i) => {
      const n = L.chefs[i],
        c = n && byN(n),
        on = UI.lsel === 'c' + i ? 'on' : '';
      return `<button class="ch ${on}" data-cf="${i}"><div class="ic">${c ? '🧑‍🍳' : '🍳'}</div>${c ? `<b>${c.name}</b><small>${t('lodge.chef', { lv: jLv(c, 'cook') })}</small>` : `<small>${t('lodge.hire')}</small>`}</button>`;
    }).join('') +
    '</div>';
  if (UI.lsel && UI.lsel[0] === 'c') {
    have(UI.lsel);
    const i = +UI.lsel.slice(1),
      n = L.chefs[i];
    if (n)
      h += `<div class="dt">${t('lodge.cooking', { name: n, meal: MEALS[L.lv - 1].toLowerCase() })}<button class="cta" data-la="fire">${t('lodge.relieve')}</button></div>`;
    else {
      const el = (S.bench || []).filter(
        c => !L.chefs.includes(c.name) && !isWorker(c.name) && !isOut(c.name) && !isGuard(c.name),
      );
      h += `<div class="dt"><b>${t('lodge.chooseChef')}</b>${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-hc="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div></button>`).join('')}</div><p class="syp">${t('lodge.chefMoves')}</p>` : `<p class="syp">${t('lodge.noReserve')}</p>`}</div>`;
    }
  }
  return h + lodgeUp();
}
export function bindLodge(el) {
  have(S.lodge);
  const L = S.lodge,
    go = () => {
      save();
      draw();
    };
  el.querySelector('#lgb').onclick = () => {
    UI.tab = 'town';
    UI.lsel = null;
    UI.lmsg = '';
    draw();
  };
  el.querySelectorAll('[data-rm]').forEach(
    b =>
      (b.onclick = () => {
        const k = 'r' + b.dataset.rm;
        UI.lsel = UI.lsel === k ? null : k;
        UI.lmsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-cf]').forEach(
    b =>
      (b.onclick = () => {
        const k = 'c' + b.dataset.cf;
        UI.lsel = UI.lsel === k ? null : k;
        UI.lmsg = '';
        draw();
      }),
  );
  el.querySelectorAll('[data-mv]').forEach(
    b =>
      (b.onclick = () => {
        have(UI.lsel);
        const i = +UI.lsel.slice(1);
        L.rooms[i] = b.dataset.mv;
        UI.lmsg = b.dataset.mv + ' moved into room ' + (i + 1) + '.';
        UI.lsel = null;
        go();
      }),
  );
  el.querySelectorAll('[data-hc]').forEach(
    b =>
      (b.onclick = () => {
        have(UI.lsel);
        const i = +UI.lsel.slice(1),
          n = b.dataset.hc,
          r = L.rooms.indexOf(n);
        if (r >= 0) L.rooms[r] = null;
        L.chefs[i] = n;
        UI.lmsg = n + ' is now a chef.';
        UI.lsel = null;
        go();
      }),
  );
  el.querySelectorAll('[data-la]').forEach(
    b =>
      (b.onclick = () => {
        const a = b.dataset.la;
        if (a === 'out') {
          have(UI.lsel);
          const i = +UI.lsel.slice(1);
          UI.lmsg = L.rooms[i] + ' moved out.';
          L.rooms[i] = null;
          UI.lsel = null;
        } else if (a === 'fire') {
          have(UI.lsel);
          const i = +UI.lsel.slice(1);
          UI.lmsg = L.chefs[i] + ' is no longer a chef.';
          L.chefs[i] = null;
          UI.lsel = null;
        } else if (a === 'fill') {
          let k = 0;
          eligible().forEach(c => {
            const i = L.rooms.indexOf(null);
            if (i >= 0) {
              L.rooms[i] = c.name;
              k++;
            }
          });
          UI.lmsg = k ? k + ' champion' + (k > 1 ? 's' : '') + ' moved in.' : '';
        } else if (a === 'up') {
          const n = L.lv + 1,
            c = lodgeCost(n);
          if (
            UI.busy ||
            L.lv >= 5 ||
            S.unlocked - 1 < 10 * (n - 1) ||
            !afford(c) ||
            L.hp < lodgeMax(L)
          )
            return;
          for (const r in c) S.res[r] -= c[r];
          L.lv = n;
          L.hp += 100;
          UI.lmsg = t('lodge.upgraded', { n });
        }
        go();
      }),
  );
}
/** @param {Champion} c */
export function hapBar(c) {
  const h = Math.round(c.hap ?? 50),
    col = h >= 80 ? '#3f9a62' : h >= 50 ? '#7fb24d' : h >= 25 ? '#d9a43a' : '#c4553c';
  return `<div class="hb" aria-hidden="true"><i style="width:${h}%;background:${col}"></i></div><small>${mood(c).e} ${h}</small>`;
}
export function lodgeArt(l) {
  return (
    (l >= 3
      ? '<rect x="4" y="44" width="16" height="20" fill="#d9c08c"/><polygon points="2,46 12,37 22,46" fill="#7a4b8c"/><rect x="9" y="50" width="6" height="6" fill="#ffd98a"/>'
      : '') +
    (l >= 2
      ? '<rect x="80" y="44" width="16" height="20" fill="#d9c08c"/><polygon points="78,46 88,37 98,46" fill="#7a4b8c"/><rect x="85" y="50" width="6" height="6" fill="#ffd98a"/>'
      : '') +
    (l >= 4 ? '<rect x="62" y="8" width="6" height="14" fill="#6e6e76"/>' : '') +
    '<rect x="18" y="34" width="64" height="30" fill="#e3cf9f"/><rect x="18" y="34" width="64" height="4" fill="#8a6648"/><polygon points="12,36 50,12 88,36" fill="#7a4b8c"/><circle cx="50" cy="25" r="4" fill="#ffd98a"/><rect x="23" y="43" width="7" height="7" fill="#ffd98a"/><rect x="33" y="43" width="7" height="7" fill="#ffd98a"/><rect x="60" y="43" width="7" height="7" fill="#ffd98a"/><rect x="70" y="43" width="7" height="7" fill="#ffd98a"/><rect x="44" y="47" width="12" height="17" rx="6" fill="#5b3a20"/>' +
    (l >= 5 ? '<circle cx="50" cy="8" r="3.5" fill="#f2c94c"/>' : '')
  );
}
export function lodgeUp() {
  have(S.lodge);
  const L = S.lodge;
  if (L.lv >= 5) return `<div class="hcard">${t('lodge.full')}</div>`;
  const n = L.lv + 1,
    nd = 10 * (n - 1),
    dn = S.unlocked - 1,
    c = lodgeCost(n),
    ok = dn >= nd && afford(c) && L.hp >= lodgeMax(L);
  return `<div class="hcard"><h3>${t('bld.upgrade', { lv: n })}</h3><p class="pd">${t('lodge.upNote', { n, amen: AMEN[n - 1].toLowerCase(), meal: MEALS[n - 1].toLowerCase() })}</p><div class="mh">${t('lodge.needs')}</div><div class="mr"><span class="mi" aria-hidden="true">🌀</span><span class="mb ${dn >= nd ? 'ok' : ''}"><i style="width:${Math.min(100, (100 * dn) / nd)}%"></i><em>${t('lodge.levels', { have: Math.min(dn, nd), need: nd })}</em></span></div>${matsHtml(c).replace(`<div class="mh">${t('mats.need')}</div>`, '')}<button class="pb" data-la="up" ${ok && !UI.busy ? '' : 'disabled'}>${t('lodge.upgrade')}</button></div>`;
}
