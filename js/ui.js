import { openJournal } from './journal.js';
// Screen switching, lobby, banner, fairy tips, and the main draw().
import { t } from './text.js';
import { on } from './hooks.js';
import { PARTY_MAX, RETRAIN } from './champions.js';
import { BLD } from './buildings.js';
import { JOB } from './jobtables.js';
import { S, afford, save, allC, saveProblem } from './core.js';
import { UI, byId, fitNames, tapRepeats } from './dom.js';
import { wxNow } from './weather.js';
import { allUnits, promoInfo, shortHanded, tryPromote } from './units.js';
import {
  bindSynth,
  codexHtml,
  fallenHtml,
  gridHtml,
  lostCheck,
  synthHtml,
  unitsHtml,
} from './unitsview.js';
import { figMount } from './fig3d.js';
import { bindDoll, bindInv, dollHtml } from './invview.js';
import { relFix } from './relationships.js';
import { lodgeFix, sleeps } from './lodge.js';
import { bindLodge, lodgeHtml } from './lodgeview.js';
import { quarterOpen } from './homes.js';
import { bindHomes, homesHtml } from './homesview.js';
import { bcost, bldLocked, calcB, hpFix, jobFix, slots } from './town.js';
import { bindWork, workHtml } from './townview.js';
import { hasJob, isOut, noParty } from './wildgate.js';
import { bindGuild, guildHtml } from './guildview.js';
import { DAY, LIMIT, defFix, gSlots, left } from './defenses.js';
import { bindDef, defHtml } from './defensesview.js';
import { RELICS } from './monsters.js';
import { bindStore, storeHtml } from './store.js';
import { bindMap, mapHtml } from './map.js';
import { doorstopBind, doorstopHtml } from './doorstopview.js';
import { townView, twMount } from './townwalk.js';
import { appearance, heroCheck, heroLostText, heroNews } from './hero.js';
import { SET, saveSet } from './settings.js';
import { offerNewest } from './newest.js';
import { bindParty, bindRecruit, partyHtml, recruitHtml } from './lobbymenu.js';
import { worldNow } from './clock.js';
import { askPromote, closeAsk } from './ask.js';
import { townMoney, townPay } from './money.js';
import { portalWaits } from './portal.js';
import { jailLeft, prisoners } from './jail.js';
import { days } from './taxview.js';
import { battleAhead } from './ahead.js';

// What was on screen at the last draw: which screen, and which champion's page.
let screen = '';
/** @type {{ c: Champion, i: number } | null} */
let shown = null;
// A question (promote, dissolve) or a button waiting for its second tap (buy)
// waits no longer once the player has gone to another screen, and what the last tap did is not told
// again there.
function leaveScreen() {
  const now = [UI.view, UI.tab, UI.tab === 'units' && (UI.ugrid || UI.usw)].join();
  if (now === screen) return;
  screen = now;
  closeAsk();
  UI.promoMsg = UI.sym = UI.smsg = UI.swmsg = '';
  UI.scf = null;
}
// The picked champion is kept by their place in the list. When someone above them leaves it (a
// death on a trip into the Mist, say) the page stays with the same champion.
function followUnit() {
  const us = allUnits();
  if (shown && UI.usel === shown.i && us[UI.usel]?.c !== shown.c) {
    const { c } = shown,
      j = us.findIndex(u => u.c === c);
    if (j >= 0) UI.usel = j;
    else closeAsk();
  }
  if (UI.usel >= us.length) UI.usel = 0;
  const u = us[UI.usel];
  shown = u ? { c: u.c, i: UI.usel } : null;
}
function lobbyDraw() {
  byId('journal-open').hidden = !S.started;
  byId('journal-open').onclick = () => openJournal();
  if (UI.busy) /** @type {HTMLDialogElement} */ (byId('journal')).close();
  const g = byId;
  g('lres').innerHTML = [
    ['🪵', S.res.wood],
    ['🪨', S.res.stone],
    ['◆', townMoney()],
    ['👥', S.pop],
  ]
    .map(([i, v]) => `<span>${i} <b>${v}</b></span>`)
    .join('');
  g('lsay').textContent = tip();
  offerNewest();
  g('ldot').hidden = !(
    Object.keys(BLD).some(k => afford(bcost(k, 0)) && !bldLocked(k)) || S.report
  );
  // (.cdv: main.js keeps the time left right between draws.)
  g('lbreak').innerHTML =
    wxNow().w.e +
    ' ' +
    wxNow().w.n +
    ' · ' +
    (S.started && S.clearedAt
      ? t('lobby.breakIn', { left: `<span class="cdv">${left()}</span>` })
      : t('lobby.begin'));
}
function tabs() {
  const onUnits = UI.tab === 'units',
    g = byId;
  g('lobby').hidden = UI.view !== 'lobby';
  g('game').hidden = UI.view === 'lobby';
  lobbyDraw();
  if (UI.view === 'lobby') return;
  if (UI.tab === 'homes' && !quarterOpen()) UI.tab = 'town'; // (a new town)
  const tw = UI.tab === 'town';
  g('island').hidden = !tw;
  g('main').hidden = !tw;
  g('units').hidden = !onUnits;
  g('partyv').hidden = UI.tab !== 'party';
  g('stashv').hidden = UI.tab !== 'inv';
  g('recruitv').hidden = UI.tab !== 'recruit';
  if (UI.tab === 'party') {
    g('partyv').innerHTML = partyHtml();
    bindParty(g('partyv'));
  }
  if (UI.tab === 'inv') {
    g('stashv').innerHTML = dollHtml();
    bindDoll(g('stashv'));
  }
  if (UI.tab === 'recruit') {
    g('recruitv').innerHTML = recruitHtml();
    bindRecruit(g('recruitv'));
  }
  g('store').hidden = UI.tab !== 'store';
  g('synth').hidden = UI.tab !== 'synth';
  g('lodge').hidden = UI.tab !== 'lodge';
  g('homes').hidden = UI.tab !== 'homes';
  g('work').hidden = UI.tab !== 'work';
  g('wild').hidden = UI.tab !== 'wild';
  g('def').hidden = UI.tab !== 'def';
  g('tt').classList.toggle(
    'on',
    tw || ['synth', 'lodge', 'homes', 'work', 'wild', 'def'].includes(UI.tab),
  );
  g('tu').classList.toggle('on', onUnits || UI.tab === 'party');
  g('ts').classList.toggle('on', UI.tab === 'store');
  if (UI.tab === 'store') {
    g('store').innerHTML = storeHtml();
    bindStore(g('store'));
  }
  if (UI.tab === 'synth') {
    g('synth').innerHTML = synthHtml();
    bindSynth(g('synth'));
  }
  if (UI.tab === 'lodge') {
    g('lodge').innerHTML = lodgeHtml();
    bindLodge(g('lodge'));
  }
  if (UI.tab === 'homes') {
    g('homes').innerHTML = homesHtml();
    bindHomes(g('homes'));
  }
  if (UI.tab === 'work') {
    g('work').innerHTML = workHtml();
    bindWork(g('work'));
  }
  if (UI.tab === 'def') {
    g('def').innerHTML = defHtml();
    bindDef(g('def'));
  }
  if (UI.tab === 'wild') {
    g('wild').innerHTML = guildHtml();
    bindGuild(g('wild'));
  }
  if (onUnits) {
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
  fitNames(byId('game'));
}
// Says why the picked champion cannot join the party, by the button that asked.
/** @param {string} why */
function refuse(why) {
  leaveScreen();
  UI.swmsg = why;
  draw();
  byId('units').querySelector('.swno')?.scrollIntoView({ block: 'nearest' });
}
function banner() {
  if (!S.started) return '';
  return (
    (S.report
      ? `<p style="background:var(--panel);border:1px solid var(--bad);border-radius:10px;padding:8px 10px;font-size:calc(14px*var(--ts,1))">${S.report}</p>`
      : '') +
    `<p style="font-size:calc(14px*var(--ts,1));color:var(--mute);margin:10px 0 0">${t('lobby.clearBy', { level: S.unlocked, left: `<b class="cdv">${left()}</b>` })}</p>` +
    relicLine()
  );
}
// A job somebody can have now, in the words of tip.poor.
function opening() {
  if (S.lodge?.chefs.includes(null)) return t('tip.work.chef');
  const p = S.plots.find(p => p && JOB[p.k] && p.hp > 0 && (p.w || []).length < slots(p));
  if (p) return t('tip.work.building', { building: BLD[p.k].n });
  return t((S.def?.guards.length || 0) < gSlots() ? 'tip.work.guard' : 'tip.work.none');
}
// The fairy's tip for right now (its wording is in js/text.js, under tip.).
function tip() {
  if (UI.busy) return t('tip.fighting');
  const opens = S.opening?.step;
  if (opens && opens !== 'bells' && opens !== 'wait')
    return t(opens === 'after' || opens === 'more' ? 'tip.openingAfter' : 'tip.opening');
  if (!S.started) return t('tip.welcome');
  if (S.legendNew) return t('tip.legend');
  // (Until the player has met them; not of someone who has died or gone to jail meanwhile.)
  const came = S.bench?.find(c => c.name === S.portal?.came && !c.jail);
  if (came) return t('tip.came', { name: came.name });
  if (S.evNew) return '💞 ' + S.evNew;
  // (A wrecked inn has no beds: until it is repaired the portal brings nobody.)
  if (S.lodge && S.lodge.hp <= 0) return t('tip.wrecked');
  if (shortHanded()) {
    // (With some in jail the way back is their debt, not a new town.)
    const held = prisoners();
    return held.length
      ? t(held.length === 1 ? 'tip.jailedOne' : 'tip.jailed', {
          n: held.length,
          name: held[0].name,
          left: days(jailLeft(held[0])),
        })
      : t('tip.shortHanded');
  }
  if (!S.champs.length) return t('tip.noParty');
  if (!UI.busy && S.champs.length < PARTY_MAX)
    return t('tip.smallParty', { n: S.champs.length, max: PARTY_MAX });
  // (Word of the hero's death is told there too: that alone is no dungeon break.)
  if (S.report && S.report !== heroLostText()) {
    // (The end of the sentence that says the line was held, after its last part.)
    const held = t('raid.held', { n: '|', mon: '|' }).split('|')[2];
    return t(S.report.includes(held) ? 'tip.breakHeld' : 'tip.breakLost');
  }
  if (S.trip) return t('trip.tip');
  if (opens === 'wait') return t('tip.openingWait', { n: S.opening?.wins || 1 });
  if (S.last === 'loss') return t(S.unlocked > 1 ? 'tip.lost' : 'tip.lostFirst');
  if (S.unlocked === 1 && !S.gear)
    return t(townView() === 'walk' ? 'tip.firstFloor' : 'tip.firstMap');
  if (LIMIT - (worldNow() - S.clearedAt) < DAY)
    return t('tip.hurry', { left: left(), level: S.unlocked });
  if (S.plots.some(p => p && p.hp <= 0)) return t('tip.wrecked');
  if (S.lodge && S.lodge.fedOK === false) return t('tip.hungry');
  const wait = portalWaits();
  if (!wait.crystals && wait.bed) return t('tip.portalBed');
  // Somebody without a bed: they have no work to pay for one, or the inn is full.
  const cold = allC().filter(c => sleeps(c) === 'stable'),
    poor = cold.find(c => c.life?.stable?.why === 'poor' && !hasJob(c.name)),
    late = cold.find(c => c.life?.stable?.why === 'full');
  if (poor) return t('tip.poor', { name: poor.name, work: opening() });
  if (late && S.lodge && S.lodge.lv < 5) return t('tip.full', { name: late.name });
  if (S.lodge && S.lodge.rooms.some(Boolean) && !S.lodge.chefs.some(Boolean)) return t('tip.chef');
  for (const k in BLD) {
    if (afford(bcost(k, 0)) && !bldLocked(k)) return t('tip.build', { building: BLD[k].n });
  }
  if (!S.plots.some(p => p)) return t('tip.firstBuild');
  return t('tip.keepSealed', { level: S.unlocked, left: left() });
}
function fairy() {
  const e = document.getElementById('fsay');
  if (e) e.textContent = tip();
}
// Panels and rows that scroll inside a screen are made anew by draw(): each stays where the player
// left it while it shows the same thing (what is listed here), and starts at its top otherwise.
/** @type {Record<string, () => unknown[]>} */
const SCROLLS = {
  '#island .ip': () => [UI.msel, UI.sel, document.querySelector('#island .ip h3')?.textContent],
  '#island .bs': () => [UI.msel],
  '#stashv .dpick': () => [],
  '#stashv .dbody': () => [UI.usel, UI.dbag, UI.stashPage, UI.isel],
  '#stashv .dgrid': () => [UI.usel, UI.dbag, UI.stashPage],
  '#store .chips': () => [],
};
/** What each showed when last drawn. @type {Record<string, string>} */
const drawn = {};
// Notes where each is now; the function it gives back puts them there again.
function keepScrolls() {
  const was = Object.keys(SCROLLS).map(sel => {
    const e = document.querySelector(sel);
    return { sel, key: drawn[sel], left: e?.scrollLeft || 0, top: e?.scrollTop || 0 };
  });
  return () =>
    was.forEach(({ sel, key, left, top }) => {
      const e = document.querySelector(sel);
      drawn[sel] = e ? JSON.stringify(SCROLLS[sel]()) : '';
      if (e && drawn[sel] === key) e.scrollTo(left, top);
    });
}
// Another screen starts at its top (they all scroll in #game); the same one stays where it was.
let atTopOf = '';
function freshTop() {
  const now = JSON.stringify([
    UI.view,
    UI.tab,
    UI.tab === 'work' && UI.wk,
    UI.tab === 'def' && UI.jail,
    UI.tab === 'units' && !UI.ugrid && !UI.usw && shown?.c.name,
  ]);
  if (now !== atTopOf) byId('game').scrollTop = 0;
  atTopOf = now;
}
// The rules ask for a redraw with a signal (js/hooks.js).
on('redraw', () => draw());
export function draw() {
  // A town from a newer version: only the start screen, which gets that version (js/newest.js).
  if (saveProblem === 'newer') UI.view = 'lobby';
  const scrollBack = keepScrolls();
  leaveScreen();
  followUnit();
  heroNews();
  lostCheck();
  relFix();
  lodgeFix();
  hpFix();
  defFix();
  jobFix();
  calcB();
  fairy();
  tabs();
  if (UI.view !== 'lobby' && UI.tab === 'town') {
    const isl = byId('island');
    // Sent to the map from the streets: once nothing is selected there, go back to the streets.
    if (UI.twBack && UI.msel === null) {
      UI.twBack = false;
      SET.town = 'walk';
      saveSet();
    }
    // The streets in 3D (js/townwalk.js), or the map: chosen, or where 3D cannot start.
    if (!(townView() === 'walk' && twMount(isl))) {
      isl.innerHTML = mapHtml() + doorstopHtml();
      bindMap(isl);
      doorstopBind(isl, draw);
    }
    const wall = S.def ? S.def.wall : 0;
    isl.style.boxShadow = wall
      ? `inset 0 0 0 ${2 + 3 * wall}px #9a958a,inset 0 0 0 ${3 + 3 * wall}px #6f6a60`
      : '';
    byId('main').innerHTML = banner();
  }
  freshTop();
  scrollBack();
  heroCheck();
  battleAhead();
}

export function relicLine() {
  const o = S.relics || {},
    k = RELICS.filter(r => o[r[0]]);
  return k.length
    ? `<p style="font-size:calc(14px*var(--ts,1));color:var(--mute);margin:6px 0 0">${t('panel.relics', { list: k.map(r => `<span title="${r[2]}">${r[1]} ${o[r[0]]}</span>`).join(' · ') })}</p>`
    : '';
}
