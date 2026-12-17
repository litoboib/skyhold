// Champion lodge: rooms, chefs, happiness, upgrades.
import { t } from './text.js';
import { AMEN, MEALS } from './buildings.js';
import { WISH } from './life.js';
import { S, UI, afford, allC, save } from './core.js';
import { wxNow } from './weather.js';
import { allUnits, ico } from './units.js';
import { jLv, lodgeMax, prodHour } from './town.js';
import { isOut, isWorker } from './wildgate.js';
import { isGuard } from './defenses.js';
import { matsHtml } from './map.js';
import { wishes } from './interior.js';
import { draw } from './ui.js';

/** @param {Champion} c */
export function mood(c) {
  const h = c.hap ?? 50;
  return h >= 80
    ? { e: '😄', n: 'Inspired', m: 1.1 }
    : h >= 50
      ? { e: '🙂', n: 'Content', m: 1 }
      : h >= 25
        ? { e: '😕', n: 'Unhappy', m: 0.95 }
        : { e: '😞', n: 'Miserable', m: 0.85 };
}
/** @param {Champion} c */
function hapBar(c) {
  const h = Math.round(c.hap ?? 50),
    col = h >= 80 ? '#3f9a62' : h >= 50 ? '#7fb24d' : h >= 25 ? '#d9a43a' : '#c4553c';
  return `<div class="hb" aria-hidden="true"><i style="width:${h}%;background:${col}"></i></div><small>${mood(c).e} ${h}</small>`;
}
export function lodgeFix() {
  S.lodge = S.lodge || { lv: 1, rooms: [], chefs: [] };
  const L = S.lodge,
    ns = new Set(allC().map(c => c.name)),
    pt = new Set(S.champs.map(c => c.name));
  L.rooms = Array.from({ length: 5 * L.lv }, (_, i) => {
    const n = L.rooms[i];
    return n && ns.has(n) ? n : null;
  });
  L.chefs = Array.from({ length: L.lv }, (_, i) => {
    const n = L.chefs[i];
    return n && ns.has(n) && !pt.has(n) && !L.rooms.includes(n) ? n : null;
  });
}
/** @param {Champion} c */
export function homeTxt(c) {
  const L = S.lodge;
  if (!L) return 'No room yet';
  const r = L.rooms.indexOf(c.name);
  if (r >= 0) return 'Lodge room ' + (r + 1);
  if (L.chefs.includes(c.name)) return 'Lodge kitchen (chef)';
  return (c.wins || 0) > 0 ? 'Earned a room' : 'No room yet';
}
const eligible = () =>
  allC()
    .filter(
      c => (c.wins || 0) > 0 && !S.lodge.rooms.includes(c.name) && !S.lodge.chefs.includes(c.name),
    )
    .sort((a, b) => +S.champs.includes(b) - +S.champs.includes(a) || b.wins - a.wins);
export const canFill = () => !!S.lodge && S.lodge.rooms.includes(null) && eligible().length > 0;
/** @param {Champion} c */
function hapTarget(c) {
  return Math.min(100, hapBase(c) + WISH.hap * wishes(c).filter(w => w.ok).length);
}
/** @param {Champion} c */
function hapBase(c) {
  const L = S.lodge;
  if (L.hp <= 0) return 40;
  if (L.chefs.includes(c.name)) return 60;
  const res = L.rooms.filter(Boolean),
    k = res.indexOf(c.name);
  if (k < 0) return 40;
  return k < chefCap() && L.fedOK !== false
    ? Math.min(
        100,
        60 +
          10 * L.lv +
          (S.def && S.def.guards.some(g => g.pat) ? 5 : 0) +
          (wxNow().w.hap || 0) +
          (res.length >= 3 ? Math.round(((c.soc ?? 50) - 50) / 10) : 0),
      )
    : 35;
}
export function hapTick() {
  const now = Date.now(),
    H = 36e5;
  if (!S.hapT) {
    S.hapT = now;
    return false;
  }
  const n = Math.min(72, Math.floor((now - S.hapT) / H));
  if (n <= 0) return false;
  S.hapT += n * H;
  if (now - S.hapT > H) S.hapT = now;
  for (let i = 0; i < n; i++) {
    prodHour();
    allC().forEach(c => {
      const h = c.hap ?? 50;
      c.hap = h + (hapTarget(c) - (c.grief ? 15 : 0) - h) * 0.15;
      const r0 = c.rs ?? 50;
      c.rs = r0 + (50 - r0) * 0.03;
    });
  }
  save();
  return true;
}
export const lodgeCost = n => ({ wood: 200 * (n - 1), stone: 140 * (n - 1), gold: 120 * (n - 1) });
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
function lodgeUp() {
  const L = S.lodge;
  if (L.lv >= 5)
    return '<div class="hcard"><h3>Fully upgraded</h3><p class="pd">The lodge has room for 5 parties.</p></div>';
  const n = L.lv + 1,
    nd = 10 * (n - 1),
    dn = S.unlocked - 1,
    c = lodgeCost(n),
    ok = dn >= nd && afford(c) && L.hp >= lodgeMax(L);
  return `<div class="hcard"><h3>Upgrade to Lv ${n}</h3><p class="pd">Opens the Party ${n} wing (5 rooms), adds a ${AMEN[n - 1].toLowerCase()} and another chef station, and chefs learn to cook ${MEALS[n - 1].toLowerCase()}.</p><div class="mh">Requirements</div><div class="mr"><span class="mi" aria-hidden="true">🌀</span><span class="mb ${dn >= nd ? 'ok' : ''}"><i style="width:${Math.min(100, (100 * dn) / nd)}%"></i><em>Dungeon levels ${Math.min(dn, nd)}/${nd}</em></span></div>${matsHtml(c).replace(`<div class="mh">${t('mats.need')}</div>`, '')}<button class="pb" data-la="up" ${ok && !UI.busy ? '' : 'disabled'}>Upgrade lodge</button></div>`;
}
export function lodgeHtml() {
  const L = S.lodge,
    cap = 5 * L.lv,
    u = allUnits(),
    byN = n => (u.find(y => y.c.name === n) || {}).c;
  const rs = L.rooms.filter(Boolean).length,
    fedN = L.fedOK === false ? 0 : Math.min(rs, chefCap());
  let h = `<div class="sth"><h2 style="margin:0">Champion lodge · Lv ${L.lv}</h2><button class="chip" id="lgb">‹ Back to town</button></div><p class="syp">Champions earn a room by winning a dungeon run. Well-fed residents stay happy, and happy champions fight harder.</p>`;
  if (UI.lmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.lmsg}</div>`;
  h += `<div class="lgs"><div><b>${rs}/${cap}</b><small>Rooms filled</small></div><div><b>${fedN}/${rs}</b><small>Residents fed</small></div><div><b>${MEALS[L.lv - 1]}</b><small>On the menu</small></div></div><p class="syp">Pantry: ${Math.floor(S.res.food || 0)} 🌾. Each fed resident eats 1 food per hour.${L.fedOK === false ? ' <b>The pantry ran out, so residents are going hungry. Build a farm.</b>' : ''}<br>Amenities: ${AMEN.slice(0, L.lv).join(', ')}</p>`;
  for (let w = 0; w < L.lv; w++) {
    h +=
      `<h2>Party ${w + 1} wing</h2><div class="party">` +
      [0, 1, 2, 3, 4]
        .map(j => {
          const i = w * 5 + j,
            n = L.rooms[i],
            c = n && byN(n),
            on = UI.lsel === 'r' + i ? 'on' : '';
          return c
            ? `<button class="ch rm ${on}" data-rm="${i}" aria-label="Room ${i + 1}, ${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b>${hapBar(c)}</button>`
            : `<button class="ch rm empty ${on}" data-rm="${i}" aria-label="Room ${i + 1}, empty"><div class="ic">🛏️</div><small>Empty room</small></button>`;
        })
        .join('') +
      '</div>';
  }
  if (UI.lsel && UI.lsel[0] === 'r') {
    const i = +UI.lsel.slice(1),
      n = L.rooms[i];
    if (n)
      h += `<div class="dt"><b>${n}</b> lives in room ${i + 1}.<button class="cta" data-la="out">Move out</button></div>`;
    else {
      const el = eligible();
      h += `<div class="dt"><b>Room ${i + 1}</b>: choose a resident${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-mv="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><small>${c.wins} win${c.wins > 1 ? 's' : ''}</small></button>`).join('')}</div>` : '<p class="syp">No eligible champions. A champion earns a room after winning a dungeon run.</p>'}</div>`;
    }
  }
  h += `<button class="cta" data-la="fill" ${canFill() ? '' : 'disabled'}>Fill empty rooms</button>`;
  h +=
    `<h2>Kitchen</h2><p class="syp">Each chef cooks for 5 residents, and chefs cook better meals as the lodge levels up. Only reserve champions can work as chefs. Champions too afraid to fight often find their calling here.</p><div class="party">` +
    Array.from({ length: L.lv }, (_, i) => {
      const n = L.chefs[i],
        c = n && byN(n),
        on = UI.lsel === 'c' + i ? 'on' : '';
      return `<button class="ch ${on}" data-cf="${i}"><div class="ic">${c ? '🧑‍🍳' : '🍳'}</div>${c ? `<b>${c.name}</b><small>Chef · Cooking ${jLv(c, 'cook')}</small>` : '<small>Hire a chef</small>'}</button>`;
    }).join('') +
    '</div>';
  if (UI.lsel && UI.lsel[0] === 'c') {
    const i = +UI.lsel.slice(1),
      n = L.chefs[i];
    if (n)
      h += `<div class="dt"><b>${n}</b> is cooking ${MEALS[L.lv - 1].toLowerCase()}.<button class="cta" data-la="fire">Relieve chef</button></div>`;
    else {
      const el = (S.bench || []).filter(
        c => !L.chefs.includes(c.name) && !isWorker(c.name) && !isOut(c.name) && !isGuard(c.name),
      );
      h += `<div class="dt"><b>Choose a chef</b>${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-hc="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div></button>`).join('')}</div><p class="syp">A chef who lives in a room moves into the kitchen.</p>` : '<p class="syp">No reserve champions available. Summon more from the summoning chamber.</p>'}</div>`;
    }
  }
  return h + lodgeUp();
}
export function bindLodge(el) {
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
          const i = +UI.lsel.slice(1);
          UI.lmsg = L.rooms[i] + ' moved out.';
          L.rooms[i] = null;
          UI.lsel = null;
        } else if (a === 'fire') {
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
          UI.lmsg = 'The lodge is now level ' + n + '. The Party ' + n + ' wing is open.';
        }
        go();
      }),
  );
}
export const chefCap = () =>
  S.lodge.chefs.filter(Boolean).reduce((a, n) => {
    const c = allC().find(x => x.name === n);
    return a + 5 + (c ? Math.floor((jLv(c, 'cook') - 1) / 2) : 0);
  }, 0);
