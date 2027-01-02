// Startup: reset button, save migration, tab buttons, the 30-second game tick.
import { on } from './hooks.js';
import { t } from './text.js';
import { tm } from './mode.js';
import { JSK } from './jobtables.js';
import { DPS_SKILLS } from './skills.js';
import { RUN, S, allC, fresh, finishLoad, load, save, saveProblem, setS } from './core.js';
import { UI, applyText, byId, turnShown } from './dom.js';
import { applyAnimSetting } from './anim.js';
import { wxNow } from './weather.js';
import { addCls, climbFix } from './units.js';
import { ensureInv } from './inventory.js';
import { hapTick, lodgeFix } from './lodge.js';
import { hpFix, jobFix, maxHp } from './town.js';
import { gateHome } from './gatehome.js';
import { checkBreak, defFix, left } from './defenses.js';
import { claimRelic, partyCap } from './combat.js';
import { buryLater, buryLeft } from './burial.js';
import { retryNotes } from './deathnote.js';
import { recoverMist } from './mistrecovery.js';
import { onlyNewest } from './newest.js';
import { backToWork } from './posts.js';
import { roadResume, roadUpgrade } from './road.js';
import { R } from './raid.js';
import { maybeDefend } from './raiddefense.js';
import { skipDays } from './portal.js';
import { oneWindow } from './onewindow.js';
import { trip, tripTick, watching } from './trip.js';
import { artAgain, artIn, t3Ensure, t3Want } from './town3d.js';
import { townAhead } from './square3dbuild.js';
import { draw } from './ui.js';
import { fingersDown, whenLifted } from './fingers.js';
import { askReset } from './ask.js';
import { clockHeld, clockPause, worldNow } from './clock.js';

// What the phone would not save: the reason, and who fell without it being written down. Shown
// over a battle too.
let unsaved = '',
  unwritten = '';
function saveWarning() {
  const reason = unwritten ? 'death' : unsaved;
  byId('save-warning').hidden = !reason;
  byId('save-message').textContent = reason
    ? (reason === 'start' ? tm : t)('save.warning.' + reason, { name: unwritten })
    : '';
  byId('save-retry').textContent = t(unwritten ? 'save.again' : 'save.retry');
  byId('save-retry').hidden = !['write', 'backup', 'none', 'death'].includes(reason);
}
on('save:warning', reason => {
  unsaved = reason || '';
  saveWarning();
});
on('death:unsaved', names => {
  unwritten = names;
  saveWarning();
});
byId('save-retry').onclick = () => {
  if (!save()) retryNotes();
};

// The warning takes its room from the screen under it (--warn, css/last.css), however many lines it
// runs to.
new ResizeObserver(() => {
  const h = byId('save-warning').offsetHeight;
  document.documentElement.style.setProperty('--warn', (h && h + 10) + 'px');
}).observe(/** @type {any} */ (byId('save-warning')));

byId('reset').onclick = () => {
  if (!UI.busy) askReset(startOver);
};
function startOver() {
  if (UI.busy) return;
  const old = S;
  setS(fresh());
  if (!save()) {
    setS(old);
    return;
  }
  UI.tab = 'town';
  UI.isel = null;
  UI.usel = UI.stashPage = 0;
  UI.sel = 1;
  UI.msel = null;
  UI.bk = null;
  draw();
}
applyText();
applyAnimSetting();
oneWindow();
setS(load() || fresh());
// The 3D art loads while the player is still in the lobby, so the town opens in 3D at once.
// So do the town's own models, also for a player who has no town yet.
(window.requestIdleCallback || (f => setTimeout(f, 300)))(
  () => {
    if (S.started || S.champs.length) t3Ensure();
    if (!t3Want()) return;
    // The packed art first, on its own: nothing in 3D can start without it. (Should it not come, the
    // town says so once it is opened.)
    artIn().then(townAhead, () => {});
  },
  { timeout: 2000 },
);
// A word to the player in the lobby.
function lobbyNote(line) {
  const n = byId('lnote');
  n.textContent = [n.textContent, line].filter(Boolean).join(' ');
  n.hidden = false;
}
// Tell the player when their save could not be used as it is (see load() in core.js).
if (saveProblem) lobbyNote(saveProblem === 'newer' ? onlyNewest() : t('save.' + saveProblem));
if (!S.plots) {
  S.plots = Array(8).fill(null);
  let i = 0;
  for (const k in S.b || {}) {
    if (S.b[k] > 0 && i < 8) {
      const l = Math.min(10, S.b[k]);
      S.plots[i++] = { k, l, hp: maxHp({ l }) };
    }
  }
}
S.pop = S.pop ?? 10;
S.bench = S.bench || [];
S.stash = S.stash || [];
S.champs.concat(S.bench).forEach(c => {
  addCls(c);
  ensureInv(c);
});
// Whoever fell in a battle the app was closed in the middle of is buried now.
function tellFallen(names) {
  if (names.length) lobbyNote(tm('save.fell', { names: names.join(', ') }));
}
tellFallen(buryLeft());
// Skills that moved between the classes (js/relearn.js): told once. (Not of whoever is buried just now.)
if (S.relearned) {
  const of = (/** @type {string} */ id) => DPS_SKILLS[id]?.n || id,
    list = S.relearned
      .filter(({ n }) => allC().some(c => c.name === n))
      .map(({ n, was, now }) => t('save.relearned.one', { name: n, was: of(was), now: of(now) }));
  if (list.length) lobbyNote(t('save.relearned', { list: list.join('; ') }));
  delete S.relearned;
}
// What the town was paid for its mana potions (js/oldmana.js): told once.
if (S.manaPaid) {
  lobbyNote(t('save.manaPaid', { n: S.manaPaid }));
  delete S.manaPaid;
}
S.report = S.report || '';
S.clearedAt = S.clearedAt || (S.champs.length ? worldNow() : 0);
byId('tt').onclick = () => {
  UI.tab = 'town';
  draw();
};
byId('town').onclick = () => {
  UI.view = 'game';
  UI.tab = 'town';
  draw();
};
// The lobby's menu bar: each button opens its screen.
document.querySelectorAll('.lnav [data-go]').forEach(b => {
  const e = /** @type {HTMLElement} */ (b);
  e.onclick = () => {
    UI.view = 'game';
    UI.tab = e.dataset.go || 'town';
    UI.isel = null;
    UI.imsg = '';
    UI.ugrid = true;
    UI.usw = false;
    draw();
  };
});
byId('tl').onclick = () => {
  UI.view = 'lobby';
  draw();
};
byId('tu').onclick = () => {
  UI.tab = 'units';
  UI.ugrid = true;
  UI.usw = false;
  UI.isel = null;
  UI.imsg = '';
  draw();
};
byId('ts').onclick = () => {
  UI.tab = 'store';
  UI.scf = null;
  UI.smsg = '';
  draw();
};
S.started = S.started || S.champs.length > 0;
(S.plots || []).forEach(p => {
  if (p && p.w && JSK[p.k])
    p.w.forEach(n => {
      const c = (S.bench || []).find(x => x.name === n);
      if (c && c.wx && !(c.sk && c.sk[JSK[p.k]])) {
        c.sk = c.sk || {};
        c.sk[JSK[p.k]] = c.wx;
      }
    });
});
S.seen = S.seen || {};
for (let q = 1; q < (S.unlocked || 1); q++) S.seen[q] = 1;
if (!S.firstDone) {
  S.firstDone = [];
  for (let L = 1; L < (S.unlocked || 1); L++) claimRelic(L);
}
checkBreak();
S.res.food = S.res.food ?? 40;
S.res.herbs = S.res.herbs || 0;
S.res.ore = S.res.ore || 0;
S.res.potion = S.res.potion || 0;
// A team out of the Wildgate in an old save is home again (js/gatehome.js).
const gate = gateHome();
if (gate) lobbyNote(gate);
lodgeFix();
hpFix();
defFix();
jobFix();
hapTick();
climbFix();
roadUpgrade();
UI.sel = partyCap();
draw();
recoverMist();
backToWork(); // (a battle that was on when the game closed is over)
finishLoad();
if (S.road?.run) roadResume();
// The second place the death notes are kept answers a moment later (js/deathnote.js). A dungeon
// break waits for it, though not for long.
let ready = () => {
  ready = () => {};
  maybeDefend();
};
buryLater().then(names => {
  tellFallen(names);
  if (names.length) draw();
  ready();
});
setTimeout(() => ready(), 1500);
// The world only moves while the game is in view (js/clock.js): putting it away stops the clock,
// and the save keeps the time it stopped at.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return;
  clockPause();
  if (S.started && (!UI.busy || trip() || R?.road || R?.roadTown)) save();
});
// Held upright, a phone shows only the page asking to turn it: the world waits, and with it the
// tax and the dungeon. (Its clock is still read, so that the time that went by is never owed.)
clockHeld(turnShown);
setInterval(() => {
  if (!document.hidden && !RUN.closed && turnShown()) worldNow();
}, 1000);
// The town's hours: production, happiness and the dungeon's own clock.
const hours = () => [checkBreak(), hapTick()].some(Boolean),
  weather = () => wxNow().k + wxNow().phase;
// (Known from the start, or the page was drawn anew half a minute in, from under a finger.)
let shown = weather(),
  owed = false; // the page is to be drawn anew once the finger on it has lifted
function anew() {
  owed = false;
  shown = weather();
  draw();
  maybeDefend();
}
setInterval(() => {
  if (document.hidden || RUN.closed) return;
  worldNow();
  // Looking in on the trip into the Mist, the town goes on unseen: nobody in it is fighting.
  if (watching() && RUN.busy) {
    RUN.busy = false;
    try {
      hours();
    } finally {
      RUN.busy = true;
    }
  }
  if (UI.busy) return;
  const news = hours();
  if (news || owed || UI.tab === 'wild' || weather() !== shown) {
    // Never from under a finger: every button of the page is made anew, and one made between a
    // finger's coming down and its lifting loses the tap. The page waits for the finger to lift
    // (until the next half minute at most, should a lift go unheard).
    if (fingersDown() && !owed) {
      owed = true;
      whenLifted(() => {
        if (owed && !UI.busy && !document.hidden && !RUN.closed) anew();
      });
    } else anew();
  } else
    document.querySelectorAll('.cdv').forEach(c => {
      c.textContent = left();
    });
}, 30000);
// The trip into the Mist carries on while the player is in town (js/trip.js).
setInterval(() => {
  if (document.hidden || RUN.closed) return;
  const home = allC().length,
    out = !!trip();
  tripTick();
  // Someone fell out there: no screen goes on showing them. And once the party is home, what they
  // brought shows, and nobody is said to be out.
  if (allC().length !== home || (out && !trip())) draw();
}, 500);
// 3D art that could not be had (js/town3d.js).
setInterval(() => {
  if (!document.hidden && !RUN.closed) artAgain();
}, 1000);
// With nobody left alive the days fly by, until the portal brings someone (js/portal.js).
setInterval(() => {
  if (document.hidden || UI.busy || R || turnShown() || !skipDays()) return;
  hours();
  draw();
}, 1000);
window.addEventListener('pagehide', () => {
  if (trip() || R?.road || R?.roadTown) save();
});
