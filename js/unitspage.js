// The Champions page: one champion's page or the grid of them all, and what its buttons do (swap
// into the party, promote, retrain, skins). What it says is js/unitsview.js; js/ui.js opens it.
import { t } from './text.js';
import { PARTY_MAX, RETRAIN } from './champions.js';
import { S, allC, save } from './core.js';
import { UI, byId, tapRepeats } from './dom.js';
import { allUnits, promoInfo, tryPromote } from './units.js';
import { codexHtml, fallenHtml, gridHtml, unitsHtml } from './unitsview.js';
import { figMount } from './fig3d.js';
import { bindInv } from './invview.js';
import { isOut, noParty } from './wildgate.js';
import { appearance } from './hero.js';
import { askPromote } from './ask.js';
import { townPay } from './money.js';
import { draw, leaveScreen } from './ui.js';
import { page } from './pages.js';
import { openPaths } from './pathview.js';

// The Champions page: one champion's page or the grid of them all, and what its buttons do.
export function showUnits() {
  const g = byId;
  S.legendNew = false;
  S.evNew = '';
  if (S.portal) delete S.portal.came;
  const grid = UI.ugrid || UI.usw;
  g('units').innerHTML = grid ? gridHtml() + fallenHtml() + codexHtml() : unitsHtml();
  g('units').classList.toggle('grid', grid);
  const fig = /** @type {HTMLElement | null} */ (g('units').querySelector('.cfig'));
  const fc = allUnits()[UI.usel];
  const head = g('units').querySelector('.chead');
  if (fc && head) {
    const b = document.createElement('button');
    b.className = 'tailor';
    b.textContent = t('look.title');
    b.onclick = () => appearance(fc.c);
    head.appendChild(b);
  }
  if (fig && fc && figMount(fig, fc.c)) {
    const fb = fig.querySelector('.cfb');
    if (fb) fb.remove();
  }
  g('units')
    .querySelectorAll('[data-ugrid]')
    .forEach(
      b =>
        (b.onclick = () => {
          UI.ugrid = true;
          UI.usw = false;
          draw();
        }),
    );
  g('units')
    .querySelectorAll('[data-u]')
    .forEach(
      b =>
        (b.onclick = () => {
          const u = allUnits(),
            j = Number(b.dataset.u);
          if (
            UI.usw &&
            !UI.busy &&
            u[j].loc !== u[UI.usel].loc &&
            noParty(
              (u[UI.usel].loc === 'Reserve' ? u[UI.usel] : u[j]).c,
              (u[UI.usel].loc === 'Reserve' ? u[j] : u[UI.usel]).c,
            )
          ) {
            UI.usw = false;
            UI.ugrid = false;
            return refuse(
              noParty(
                (u[UI.usel].loc === 'Reserve' ? u[UI.usel] : u[j]).c,
                (u[UI.usel].loc === 'Reserve' ? u[j] : u[UI.usel]).c,
              ),
            );
          } else if (UI.usw && !UI.busy && u[j].loc !== u[UI.usel].loc) {
            const a = u[UI.usel],
              o = u[j],
              pi = a.loc === 'Party' ? a.i : o.i,
              bi = a.loc === 'Reserve' ? a.i : o.i,
              t = S.champs[pi];
            S.champs[pi] = S.bench[bi];
            S.bench[bi] = t;
            UI.usel = a.loc === 'Reserve' ? pi : S.champs.length + bi;
            UI.usw = false;
            UI.ugrid = false;
            save();
          } else {
            UI.usw = false;
            UI.ugrid = false;
            UI.usel = j;
            UI.isel = null;
            UI.imsg = '';
            UI.promoMsg = '';
          }
          draw();
        }),
    );
  const pr = g('promo');
  if (pr)
    pr.onclick = () => {
      const c = allUnits()[UI.usel] && allUnits()[UI.usel].c;
      if (!c) return;
      const p = promoInfo(c);
      if (!p) return;
      askPromote(c, p.death, () => {
        // (The town goes on while the question waits: this is for a champion still in it.)
        const r = allC().includes(c) && tryPromote(c);
        if (r) {
          UI.promoMsg = r.msg;
          if (r.died) UI.usel = 0;
        }
        draw();
      });
    };
  const sw = g('sw');
  if (sw)
    sw.onclick = () => {
      UI.swmsg = '';
      const u = allUnits()[UI.usel];
      if (u && u.loc === 'Reserve' && S.champs.length < PARTY_MAX && !UI.usw) {
        if (noParty(u.c)) {
          refuse(noParty(u.c));
          return;
        }
        S.bench.splice(u.i, 1);
        S.champs.push(u.c);
        UI.usel = S.champs.length - 1;
        UI.imsg = '';
        save();
        draw();
        return;
      }
      UI.usw = !UI.usw;
      draw();
    };
  g('units')
    .querySelectorAll('[data-ut]')
    .forEach(
      b =>
        (b.onclick = () => {
          UI.utab = b.dataset.ut || 'combat';
          UI.imsg = '';
          draw();
        }),
    );
  g('units')
    .querySelectorAll('[data-paths]')
    .forEach(
      b =>
        (b.onclick = () => {
          const u = allUnits()[UI.usel];
          if (u) openPaths(u.c);
        }),
    );
  g('units')
    .querySelectorAll('[data-el]')
    .forEach(
      b =>
        (b.onclick = () => {
          const u = allUnits()[UI.usel];
          if (!u || UI.busy || isOut(u.c.name) || tapRepeats() || !townPay(RETRAIN)) return;
          u.c.el = b.dataset.el;
          save();
          draw();
        }),
    );
  g('units')
    .querySelectorAll('[data-skin]')
    .forEach(
      b =>
        (b.onclick = () => {
          const u = allUnits()[UI.usel];
          if (u) {
            u.c.skin = b.dataset.skin;
            save();
            draw();
          }
        }),
    );
  g('units')
    .querySelectorAll('[data-gostore]')
    .forEach(
      b =>
        (b.onclick = () => {
          const u = allUnits()[UI.usel];
          UI.tab = 'store';
          UI.sf = u ? u.c.role : 'all';
          UI.scf = null;
          UI.smsg = '';
          draw();
        }),
    );
  bindInv();
}
// Says why the picked champion cannot join the party, by the button that asked.
/** @param {string} why */
function refuse(why) {
  leaveScreen();
  UI.swmsg = why;
  draw();
  byId('units').querySelector('.swno')?.scrollIntoView({ block: 'nearest' });
}
page('units', 'units', 'tu', showUnits);
