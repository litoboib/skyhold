// The defenses screen: walls, guards and patrols. Rules live in defenses.js.
import { PAY } from './economy.js';
import { t } from './text.js';
import { WORKS } from './works.js';
import { RESI } from './life.js';
import { S, afford, allC, have, save } from './core.js';
import { spend } from './money.js';
import { UI, showPick, tapRepeats } from './dom.js';
import { resolve } from './units.js';
import { ico } from './unitsview.js';
import { matsHtml } from './mappanel.js';
import { pickNote, waitNote, waitTxt } from './townview.js';
import { dropPost, waiting } from './posts.js';
import { draw } from './ui.js';
import { bindHall, hallTabs, jailHtml } from './jailview.js';
import { dmul, gBonus, gSlots, guardEligible, wallCost } from './defenses.js';
import { MAP_BUTTONS } from './buttons.js';
import { page } from './pages.js';

export function defHtml() {
  if (UI.jail) return jailHtml();
  have(S.def);
  const D = S.def,
    sl = gSlots(),
    gs = D.guards,
    aw = waiting('guard'),
    dm = Math.round((1 - dmul()) * 100);
  let h = `<div class="sth"><h2 style="margin:0">${t('def.title')}</h2><button class="chip" id="dfb">${t('wild.backToTown')}</button></div>${hallTabs()}<p class="syp">${t('def.intro')}</p>`;
  if (UI.dmsg) h += `<div class="dt" style="margin:0 0 8px">${UI.dmsg}</div>`;
  h += `<div class="lgs"><div><b>${t('walk.lv', { l: D.wall })}</b><small>${t('def.walls')}</small></div><div><b>−${dm}%</b><small>${t('def.breakDmg')}</small></div><div><b>${gs.length}/${sl}</b><small>${t('def.guards')}</small></div></div>`;
  h +=
    `<h2>${t('def.guards')}</h2><div class="party">` +
    Array.from({ length: sl }, (_, i) => {
      const g = gs[i],
        c = g && allC().find(x => x.name === g.n),
        on = UI.dsel === i ? 'on' : '';
      return c
        ? `<button class="ch ${on}" data-ds="${i}"><div class="ic">${ico(c)}</div><b>${c.name}</b><small>${t(g.pat ? 'def.patrol' : 'def.watch')} · +${Math.round(gBonus(c, g) * 100)}%</small></button>`
        : `<button class="ch rm empty ${on}" data-ds="${i}"><div class="ic">🛡️</div><small>${waitTxt(aw[i - gs.length]) || t('def.post')}</small></button>`;
    }).join('') +
    '</div>';
  if (UI.dsel != null) {
    const g = gs[UI.dsel],
      c = g && allC().find(x => x.name === g.n);
    if (c)
      h += `<div class="dt">${t(g.pat ? 'def.isPatrol' : 'def.isWatch', { name: c.name })}<button class="cta" data-da="mode">${t(g.pat ? 'def.toWatch' : 'def.toPatrol')}</button><button class="cta" data-da="fire">${t('def.relieve')}</button></div>`;
    else {
      const el = guardEligible();
      h += `<div class="dt"><b>${t('def.choose')}</b>${waitNote(aw[UI.dsel - gs.length])}${el.length ? `<div class="party" style="margin-top:6px">${el.map(c => `<button class="ch" data-dh="${c.name}"><div class="ic">${ico(c)}</div><b>${c.name}</b><div class="st">${'★'.repeat(c.star)}</div><small>${resolve(c).e} ${resolve(c).n}</small>${pickNote(c)}</button>`).join('')}</div><p class="syp">${t('def.goodGuards')} ${t('work.anyone', { wage: PAY.day })}</p>` : `<p class="syp">${t('work.noneFree')}</p>`}</div>`;
    }
  }
  const f = D.found || {},
    fk = Object.keys(f);
  if (fk.length)
    h += `<p class="syp">${t('def.found', { list: fk.map(r => `${RESI[r]} ${f[r]}`).join(' ') })}</p>`;
  h += `<p class="syp">${t('def.posts', { n: sl, more: WORKS.towerPosts })}</p>`;
  if (D.wall >= 5) h += `<div class="hcard">${t('def.wallsDone')}</div>`;
  else {
    const n = D.wall + 1,
      c = wallCost(n);
    h += `<div class="hcard"><h3>${t('def.wallTo', { lv: n })}</h3><p class="pd">${t('def.wallNote', { cut: Math.round(100 * WORKS.wall) })}</p>${matsHtml(c)}<button class="pb" data-da="wall" ${afford(c) && !UI.busy ? '' : 'disabled'}>${t('def.build')}</button></div>`;
  }
  return h;
}
export function bindDef(el) {
  have(S.def);
  const D = S.def,
    go = () => {
      save();
      draw();
    };
  el.querySelector('#dfb').onclick = () => {
    UI.tab = 'town';
    UI.dsel = null;
    UI.dmsg = '';
    UI.jail = false;
    draw();
  };
  bindHall(el);
  el.querySelectorAll('[data-ds]').forEach(
    b =>
      (b.onclick = () => {
        const i = +b.dataset.ds;
        UI.dsel = UI.dsel === i ? null : i;
        UI.dmsg = '';
        draw();
        if (UI.dsel != null) showPick(el);
      }),
  );
  el.querySelectorAll('[data-dh]').forEach(
    b =>
      (b.onclick = () => {
        dropPost(waiting('guard')[(UI.dsel ?? 0) - D.guards.length]?.n);
        D.guards.push({ n: b.dataset.dh, pat: false });
        UI.dmsg = t('def.posted', { name: b.dataset.dh });
        UI.dsel = null;
        go();
      }),
  );
  el.querySelectorAll('[data-da]').forEach(
    b =>
      (b.onclick = () => {
        const a = b.dataset.da,
          i = UI.dsel,
          g = i == null ? null : D.guards[i];
        if (a === 'mode' && g) {
          g.pat = !g.pat;
          UI.dmsg = t(g.pat ? 'def.setOut' : 'def.standing', { name: g.n });
        } else if (a === 'fire' && g && i != null) {
          D.guards.splice(i, 1);
          UI.dmsg = t('def.relieved', { name: g.n });
          UI.dsel = null;
        } else if (a === 'wall') {
          const n = D.wall + 1,
            c = wallCost(n);
          if (UI.busy || n > 5 || tapRepeats() || !spend(c)) return;
          D.wall = n;
          UI.dmsg = t('def.raised', { n });
        }
        go();
      }),
  );
}

// The ways to this page from the Guard Post's panel on the Map (js/buttons.js): the defenses, or the jail.
MAP_BUTTONS.on('opendef openjail', (_, a) => {
  UI.tab = 'def';
  UI.jail = a === 'openjail';
  UI.msel = null;
  UI.dsel = null;
  UI.dmsg = '';
});

// The defenses' page (js/pages.js).
page('def', 'def', 'tt', el => {
  el.innerHTML = defHtml();
  bindDef(el);
});
