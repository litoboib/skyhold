// The Synthesis page: champions of the reserve dissolved into essence. The rules are in js/units.js; the
// question before it is js/ask.js's.
import { t } from './text.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { isOut } from './wildgate.js';
import { allUnits, essOf, synth } from './units.js';
import { ico } from './unitsview.js';
import { askDissolve } from './ask.js';
import { draw } from './ui.js';
import { MAP_BUTTONS } from './buttons.js';
import { page } from './pages.js';

export function synthHtml() {
  const u = allUnits(),
    byN = n => u.find(y => y.c.name === n);
  UI.syF = UI.syF.filter(n => byN(n)?.loc === 'Reserve' && !isOut(n));
  const card = (y, a, on) =>
    `<button class="ch ${on ? 'on' : ''}" ${a} aria-pressed="${on}"><div class="ic">${ico(y.c)}</div><b>${y.c.name}</b><div class="st">${'★'.repeat(y.c.star)}</div><small>${t('walk.lv', { l: y.c.lv || 1 })} · ✨${essOf(y.c)}</small></button>`;
  let h = `<div class="sth"><h2 style="margin:0">${t('bld.synth')}</h2><button class="chip" id="syb">${t('wild.backToTown')}</button></div><p class="syp">${t('synth.about')}</p>${UI.sym ? `<div class="dt" style="margin:0 0 8px">${UI.sym}</div>` : ''}<p class="syp">${t('synth.have', { n: `<b>✨ ${Math.floor(S.res.essence || 0)}</b>` })}</p>`;
  // Never the hero: they are your main character.
  const rs = u.filter(y => y.loc === 'Reserve' && !isOut(y.c.name) && !y.c.hero);
  h +=
    `<h2>${t('synth.pick')}</h2>` +
    (rs.length
      ? `<div class="party">${rs.map(y => card(y, `data-syf="${y.c.name}"`, UI.syF.includes(y.c.name))).join('')}</div>`
      : `<p class="syp">${t('synth.only')}</p>`);
  // Each name left in UI.syF is in the reserve (filtered just above).
  const gain = UI.syF.reduce((a, n) => a + essOf(/** @type {{ c: Champion }} */ (byN(n)).c), 0);
  h += `<div class="dt"><b>${t('synth.gain', { n: gain })}</b><button class="cta" id="sygo" ${!UI.syF.length || UI.busy ? 'disabled' : ''}>${t('synth.go')}</button><p class="syp">${t('synth.gone')}</p></div>`;
  return h;
}
export function bindSynth(el) {
  el.querySelector('#syb').onclick = () => {
    UI.tab = 'town';
    UI.sym = '';
    draw();
  };
  el.querySelectorAll('[data-syf]').forEach(
    b =>
      (b.onclick = () => {
        const n = b.dataset.syf;
        UI.syF = UI.syF.includes(n) ? UI.syF.filter(x => x !== n) : UI.syF.concat(n);
        UI.sym = '';
        draw();
      }),
  );
  const go = el.querySelector('#sygo');
  if (go)
    go.onclick = () => {
      const names = [...UI.syF];
      askDissolve(names, () => {
        if (UI.busy) return;
        UI.sym = synth(names);
        UI.syF = [];
        draw();
      });
    };
}

// From the Map (js/buttons.js): the way there.
MAP_BUTTONS.on('opensy', () => {
  UI.tab = 'synth';
  UI.msel = null;
  UI.sym = '';
});

// The Synthesis page (js/pages.js).
page('synth', 'synth', 'tt', el => {
  el.innerHTML = synthHtml();
  bindSynth(el);
});
