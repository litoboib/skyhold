// The trip into the Mist, seen from the town: a small button that is always there while a party
// is out, its page (days left, food, who is hurt or hungry, what they carry, what they are
// doing), and the report when they come home. The trip itself is js/trip.js; the field, when the
// player looks in, is the battle screen (js/raidscreen.js).
import { t } from './text.js';
import { tm } from './mode.js';
import { on } from './hooks.js';
import { S, save } from './core.js';
import { UI, byId, qs, showDlg } from './dom.js';
import { TRIP } from './dungeons.js';
import { RESI } from './life.js';
import { loadInfo } from './pack.js';
import { exhausted } from './camping.js';
import { mistStatus } from './mist.js';
import { trip, tripLook, watching } from './trip.js';
import { portrait } from './hero.js';
import { R } from './raid.js';
import { within } from './finds.js';
import { farNow, farTap, findsDraw, openFind } from './findsview.js';
import { MAP_BUTTONS } from './buttons.js';
import { raidHide } from './raidcontrol.js';

const esc = x =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

// ---------- the button ----------
const chip = document.createElement('button');
chip.id = 'tripchip';
chip.type = 'button';
chip.hidden = true;
// (Lit while the party asks something: then it opens their question.)
chip.onclick = () => openFind() || openTrip();
document.body.appendChild(chip);

const hurt = r => r.units.some(u => !u.dead && u.hp / u.max < 0.4),
  hungry = r => r.units.some(u => !u.dead && (u.hunger ?? 100) < 50);
function chipDraw() {
  const r = trip();
  raidHide(chip, !r || !!R || UI.busy || !byId('settings').hidden);
  if (!r || chip.hidden) return;
  const m = mistStatus(r),
    alarm = hungry(r) ? t('trip.chipHungry') : hurt(r) ? t('trip.chipHurt') : '',
    html = r.mist.ask
      ? `<b>${t('trip.chipAsk')}</b>`
      : `<b>🌀 ${t('trip.chip', { day: m.day })}</b><small>${m.left}${alarm ? ' ⚠️' : ''}</small>`;
  chip.classList.toggle('alarm', !!alarm);
  chip.classList.toggle('asks', !!r.mist.ask);
  if (chip.dataset.html === html) return;
  chip.dataset.html = html;
  chip.innerHTML = html;
  chip.title = alarm || t('trip.title');
}

// ---------- its page, and the report ----------
const dlg = /** @type {HTMLDialogElement} */ (document.createElement('dialog'));
dlg.id = 'tripdlg';
document.body.appendChild(dlg);

const bar = (cls, share, label) =>
  `<span class="tbar ${cls}" role="img" aria-label="${label} ${Math.round(share * 100)}%"><small>${label}</small><i><i style="width:${Math.max(0, Math.min(100, share * 100))}%"></i></i></span>`;
function whoHtml(u) {
  const fed = (u.hunger ?? 100) / 100;
  return `<li class="${u.dead ? 'dead' : ''}">${portrait(u.c)}<div><b>${esc(u.name)}</b>${
    u.dead
      ? `<em>${tm('trip.fallen')}</em>`
      : bar('hp', u.hp / u.max, t('trip.health')) +
        bar('mp', u.mp / u.mmax, t('trip.mana')) +
        bar('fed' + (fed < 0.5 ? ' low' : ''), fed, t(u.unfed ? 'trip.starving' : 'trip.hunger'))
  }</div></li>`;
}
// (A report from before trips found herbs and ore has neither.)
const haul = x =>
  ['wood', 'stone', 'herbs', 'ore'].map(k => `${RESI[k]}&nbsp;${x[k] || 0}`).join(' · ');
function jobHtml(r) {
  const c = r.mist.contract;
  if (!c) return '';
  const how = c.done
    ? t('trip.jobDone')
    : c.hold
      ? t('job.hold', { n: Math.ceil(c.hold) })
      : t(!within(r, c) ? 'trip.jobFar' : c.seen ? 'trip.jobChoice' : 'trip.jobOpen');
  return `<p><b>${t('trip.job')} · ${c.title}</b> ${how}</p>`;
}
function pageHtml(r) {
  const m = mistStatus(r),
    load = loadInfo(r),
    doing = t('trip.doing.' + (m.sleepUntil ? 'sleep' : m.doing || 'wait'));
  const food =
    m.rations > 0
      ? t(
          m.rations === 1
            ? 'trip.foodLeftLast'
            : m.foodDays === 1
              ? 'trip.foodLeftOne'
              : 'trip.foodLeft',
          {
            n: m.rations,
            days: m.foodDays,
          },
        )
      : t('trip.foodLeftNone');
  return `<div class="tcol"><p class="tnow"><b>${doing}</b> · ${t(m.night ? 'trip.nightTime' : 'trip.dayTime')}${m.sleepUntil ? `<small>${t('trip.asleep', { n: TRIP.sleepSpeed })}</small>` : ''}</p>${m.ask ? `<button type="button" class="asknow" data-trip="ask">${t('trip.chipAsk')} · ${t('find.answer')}</button>` : ''}
    <ul class="twho">${r.units.map(whoHtml).join('')}</ul></div>
  <div class="tcol"><p class="${m.foodDays ? '' : 'bad'}"><b>${t('trip.food')}</b> 🍞 ${food}</p>
    <p class="${exhausted(m) ? 'bad' : ''}"><b>${t('trip.fatigue')}</b> ${Math.floor(m.fatigue || 0)}% · <b>${t('trip.kits')}</b> ${m.kits || 0}${m.lantern ? ' ' + t('trip.lit') : ''}</p>
    <p><b>${t('trip.carry')}</b> ◆&nbsp;${m.crystals} · ${haul(m)} · ⚔&nbsp;${m.gear.length}<br><b>${t('trip.load')}</b> ${load.weight} / ${load.capacity}</p>
    ${jobHtml(r)}${m.short ? '' : `<p><b>${t('far.label')}</b></p>${farNow(r)}`}
    <p><b>${t('trip.log')}</b></p><ol>${
      (m.log || [])
        .map(
          x =>
            `<li><small>${t('trip.at', { day: Math.floor(x.h / 24) + 1, h: x.h % 24 })}</small> ${x.text}</li>`,
        )
        .join('') || `<li>${t('trip.nothing')}</li>`
    }</ol></div>`;
}
/** The report on the last trip, for its page and for the field when the player saw it end. */
export function reportHtml() {
  const q = S.tripReport;
  if (!q) return '';
  const names = q.home.map(esc).join(', ');
  return `<h2>${q.win ? t('trip.home') : q.hurt ? t('trip.lost.normal') : t('trip.lost')}</h2>${
    names
      ? `<p>${t(q.days > 1 ? 'trip.homeNames' : 'trip.homeOne', { days: q.days, names })}</p>`
      : ''
  }<p>${
    q.win
      ? `<b>${t('trip.brought')}</b> ◆&nbsp;${q.crystals} · ${haul(q)}${q.gear.length ? '<br>' + t('trip.gear', { items: q.gear.map(esc).join(', ') }) : ''}${q.share ? '<br>' + t(q.shares ? 'trip.sharesAll' : q.home.length > 1 ? 'trip.shares' : 'trip.shareOne', { n: q.share, rest: q.crystals - q.share * (q.shares || q.home.length) }) : ''}`
      : t('trip.nothingBack')
  }<br>${t(q.kills === 1 ? 'trip.killOne' : 'trip.kills', { n: q.kills })}</p>${q.notes.map(n => `<p class="${q.fallen.length ? 'bad' : ''}">${n}</p>`).join('')}${
    q.rest && names ? `<p>${t('trip.mustRest', { days: q.rest })}</p>` : ''
  }`;
}
/** The report has been read. */
export function reportRead() {
  delete S.tripReport;
  save();
}

function show(kind, head, body, foot) {
  dlg.dataset.kind = kind;
  dlg.setAttribute('aria-label', t('trip.title'));
  dlg.innerHTML = `${head}<main>${body}</main><footer>${foot}</footer>`;
  qs(dlg, 'main').dataset.html = body;
  showDlg(dlg);
}
const close = `<button type="button" data-trip="close">${t('trip.close')}</button>`;
const headHtml = r => {
  const m = mistStatus(r);
  return `<b>🌀 ${t('trip.day', { day: m.day, days: Math.ceil(m.duration / m.hour / 24) })}</b> <span>${t('trip.left', { left: m.left })}</span>`;
};
/** The page of the trip under way. */
export function openTrip() {
  const r = trip();
  if (!r || watching() || UI.busy) return;
  show(
    'page',
    `<header>${headHtml(r)}</header>`,
    pageHtml(r),
    `${close}<button type="button" class="go" data-trip="look">${t('trip.lookIn')}</button>`,
  );
}
/** The report, once the player is free to read it. */
function openReport() {
  if (!S.tripReport || UI.busy || R) return;
  if (dlg.open && dlg.dataset.kind === 'report') return;
  show(
    'report',
    '',
    reportHtml(),
    `<button type="button" class="go" data-trip="close">${t('trip.done')}</button>`,
  );
}
// The report counts as read once its page is closed.
function closed() {
  if (dlg.dataset.kind === 'report') reportRead();
  dlg.innerHTML = dlg.dataset.kind = '';
  chipDraw();
}
dlg.addEventListener('click', e => {
  if (farTap(e)) return pageDraw();
  const b = /** @type {Element} */ (e.target).closest('[data-trip]');
  if (!(b instanceof HTMLElement)) return;
  closed();
  dlg.close();
  if (b.dataset.trip === 'look') tripLook();
  if (b.dataset.trip === 'ask') openFind();
});
// (The browser tells of a closed dialog a moment later: it may be open again by then.)
dlg.addEventListener('close', () => {
  if (!dlg.open) closed();
});
// Kept up to date while it is open; its buttons stay put, so no tap is lost: the page is made anew
// only when what it says has changed, and a button that reads as before is the same one still (one
// made anew under a finger loses that tap; a trip's page changes with every hour out there).
function pageDraw() {
  if (!dlg.open || dlg.dataset.kind !== 'page') return;
  const r = trip();
  if (!r) return dlg.close();
  qs(dlg, 'header').innerHTML = headHtml(r);
  const main = qs(dlg, 'main'),
    at = main.scrollTop,
    html = pageHtml(r);
  if (main.dataset.html === html) return;
  const were = [...main.querySelectorAll('button')];
  main.dataset.html = html;
  main.innerHTML = html;
  for (const b of main.querySelectorAll('button')) {
    const i = were.findIndex(o => o.outerHTML === b.outerHTML);
    if (i >= 0) b.replaceWith(...were.splice(i, 1));
  }
  main.scrollTop = at;
}
const refresh = () => {
  chipDraw();
  pageDraw();
  findsDraw();
  openReport();
};
on('trip:home', refresh);
on('trip:answered', chipDraw);
on('redraw', refresh);
on('raid:open', () => {
  // (A report the town's defense interrupts has not been read: it comes back after the battle.)
  dlg.dataset.kind = '';
  if (dlg.open) dlg.close();
  chip.hidden = true;
});
on('raid:close', () => setTimeout(refresh));
setInterval(refresh, 1000);

// The way to it from the Map (js/buttons.js).
MAP_BUTTONS.on('trip', () => {
  openTrip();
  return false;
});
