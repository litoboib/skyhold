// The town you walk (the Town tab's main view): Stonebridge in 3D, with you as a champion you
// choose. Here: opening and closing it, who you walk as, what the panel's buttons do, and each
// frame. Its places are in js/townplaces.js and what the panel says in js/townwalkpanel.js;
// js/square3d.js draws it, walks your champion (js/stick.js, or a tap on a building or a person)
// and calls twReach when they get there; js/townsfolk.js moves everyone else.
import { destinations, twPanel, twTalking } from './townwalkpanel.js';
import { freeChampions } from './units.js';
import { t } from './text.js';
import { S, allC, save } from './core.js';
import { UI, behindSkip, byId, turnShown, windowOver } from './dom.js';
import { wxNow } from './weather.js';
import { isOut } from './wildgate.js';
import { act, hudHtml } from './map.js';
import { conversation } from './interiortalk.js';
import { enterRoom } from './interior.js';
import { t3Safe, t3Want } from './town3d.js';
import { gfxSkip } from './town3dgfx.js';
import { draw } from './ui.js';
import { SET, saveSet } from './settings.js';
import { SB, LANDMARKS, bearing, angle } from './stonebridge.js';
import { edgeLeft } from './stonebridgeground.js';
import { SBP } from './square3dplaces.js';
import { SQ, sqGo, sqLandmark, sqFrame, sqMount, sqStand } from './square3d.js';
import { doorstopNow } from './doorstopview.js';
import { keeperOf } from './square3dkeepers.js';
import { folkBack, folkDoor, folkPeople } from './townsfolk.js';
import { talkNext } from './talkbox.js';
import { openJournal } from './journal.js';
import { strollers, wanderers } from './wander.js';
import { stageNow } from './openingstage.js';

/**
 * The town walk, or null before it is first shown. you: who you walk as; men: everyone out in
 * town, you too (js/townsfolk.js); sel: the person (m), place (q) or prop (pr) picked; msg: what
 * the panel says; talk: the same as someone's words, if it is (js/talkbox.js).
 * @type {any}
 */
export let TW = null;
const NOTE = 10; // seconds a line with nothing to tap stays (you walk as..., you are now...)

// ---------- open / close ----------
// The Town shows Stonebridge in 3D, or its map: chosen, before a game starts, or where 3D cannot
// run (phones without it, or with it switched off in Settings), or with everyone in jail: then
// nobody is left to walk as.
export const townView = () =>
  S.started && freeChampions().length && SET.town !== 'map' && t3Want() ? 'walk' : 'map';
function twInit() {
  if (TW?.raf) cancelAnimationFrame(TW.raf);
  // Someone who is in town, if anyone is: the party may be out in the Mist.
  const home = allC().filter(c => !isOut(c.name)),
    all = home.length ? home : freeChampions(),
    hero = all.find(c => c.name === S.walker) || all[0];
  TW = { t: 0, last: 0, men: [], sel: null, msg: '', chats: {}, you: null };
  TW.you = { c: hero, x: SQ.x, z: SQ.z, path: [], wait: 0, mine: true };
  TW.men.push(TW.you);
  sqStand(SQ.x, SQ.z); // (not on along the way of whoever they follow)
  twNote(t('walk.start', { name: hero.name }));
}
// Says a line that goes away by itself (twLoop), unless something else is said first.
export function twNote(/** @type {string} */ text) {
  TW.msg = text;
  TW.note = { text, left: NOTE };
}
// Who is out in town changes (a death, a recruit, a new job, a trip, someone
// turning in for a rest): this keeps them up to date. Someone you are talking to stays until
// goodbye, unless they died or left.
function twPeople() {
  const talk = TW.sel?.m;
  const who = JSON.stringify([
    talk?.c.name,
    allC().map(c => c.name),
    strollers().map(c => c.name),
    S.quarter && [
      wxNow().h,
      S.quarter.homes.map(h => h?.who),
      allC().map(c => [c.life?.activity, !!c.jail]),
    ],
    S.trip?.team,
    S.plots.map(p => p && p.hp > 0 && p.w),
    S.def?.guards,
  ]);
  if (TW.who === who) return;
  TW.who = who;
  folkPeople();
  // Only the person talking to you stays out after bedtime.
  if (!talk || TW.men.includes(talk)) return;
  if (allC().includes(talk.c) && !isOut(talk.c.name)) TW.men.push(talk);
  else twStop();
}
/** Shows the town in the page; false where 3D cannot start (the map shows instead). */
export function twMount(isl) {
  if (
    !TW ||
    !freeChampions().includes(TW.you.c) ||
    (isOut(TW.you.c.name) && allC().some(c => !isOut(c.name)))
  )
    twInit();
  let o = isl.querySelector('#townwalk');
  // Everyone with free time picks how to spend it as you come into town.
  if (!o) wanderers();
  twPeople();
  if (!o) {
    isl.innerHTML = `<div id="townwalk"><canvas id="tcv" aria-hidden="true"></canvas><div id="thud"></div><div class="ipan" id="tpan" aria-live="polite"></div><div class="bb slim" id="tbar"></div><div id="sqload" role="status" hidden><b>${t('sq.loading')}</b><i><s></s></i><small id="sqloadn"></small></div></div>`;
    o = isl.querySelector('#townwalk');
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-ta]');
      if (b) twAct(b.dataset.ta, b.dataset.tv);
    });
  }
  if (!sqMount(o)) return false;
  o.querySelector('#thud').innerHTML = hudHtml();
  o.querySelector('#tbar').innerHTML =
    `<button class="wx" data-ta="to" data-tv="weather" aria-label="${t('wx.forecast')}">${wxNow().w.e} ${wxNow().w.n}</button><span class="tsp"></span><button class="wx" data-ta="places">⌖ ${t('walk.places')}</button><button class="wx" data-ta="pick">🚶 ${t('walk.pick')}</button><button class="wx" data-ta="map">🗺️ ${t('raid.minimap')}</button>`;
  twPanel();
  if (!TW.raf) TW.raf = requestAnimationFrame(twLoop);
  return true;
}
// Switches the Town tab to the map (js/sbmap.js).
function twClose() {
  SET.town = 'map';
  saveSet();
  twStop();
  save();
  draw();
}
// Goes to the map with a place's panel open (or a town screen); closing the panel
// comes back to the streets.
function twTo(key, a) {
  twClose();
  UI.twBack = true;
  UI.msel = key;
  if (a) act(a);
  draw();
  // The notice board's contracts are some way down the Explorers' Guild's page: straight to them.
  if (a === 'contracts') document.querySelector('#wild .mistBoard')?.scrollIntoView();
}

// ---------- stopping, going to see someone, and what the panel's buttons do ----------
/** Cancel a walk where you stand and dismiss its panel, optionally opening Places. */
export function twStop(guide = false) {
  if (!TW) return;
  sqStand(SQ.x, SQ.z);
  Object.assign(TW, { guide, sel: null, pickWho: false, msg: '' });
  twPanel();
}
/**
 * Your champion stands at the door of place `key`, and talks with whoever keeps it as soon as the
 * town and they are there (after SEE seconds with nobody there, the place's own box opens).
 * @param {string} key
 */
export function twSee(key) {
  if (!TW) return;
  twStop();
  sqStand(...folkDoor(key));
  TW.see = { key, left: SEE };
}
const SEE = 8;
function seeNow(/** @type {number} */ dt) {
  const place = SBP.list.find(p => p.q?.key === TW.see.key);
  if (!place || (!keeperOf(place.q) && (TW.see.left -= dt) > 0)) return;
  TW.see = null;
  // (Not if they have gone off to something else.)
  if (!TW.sel && !SQ.path.length) sqGo(place);
}
/** The conversation's arrow: the next page of what they say, or goodbye after the last. */
export function twNext() {
  if (twTalking() && !talkNext(TW.talk)) twStop();
}
function twAct(a, v) {
  if (a === 'next') return twNext();
  if (a === 'nearest') {
    TW.nearest = !TW.nearest;
    twPanel();
    /** @type {HTMLButtonElement|null} */ (document.querySelector('#tpan .sqNearest'))?.focus({
      preventScroll: true,
    });
    return;
  }
  if (a === 'places' || a === 'stop') return twStop(a === 'places' && !TW.guide);
  if (a === 'landmark') {
    const point = LANDMARKS.find(p => p.key === v);
    if (point && TW.guide) sqLandmark(point);
    return;
  }
  if (a === 'visit') {
    const entry = destinations().find(d => d.key === v);
    if (entry) return sqGo(entry.place, true);
    return twPanel();
  }
  TW.guide = false;
  if (a === 'contracts') return twTo('wild', 'contracts');
  if (a === 'journal') return openJournal(v);
  const key = v === '' || isNaN(+v) ? v : +v;
  if (a === 'pick') {
    TW.pickWho = !TW.pickWho;
    return twPanel();
  }
  if (a === 'map') return twClose();
  if (a === 'in') enterRoom(key);
  else if (a === 'to') twTo(key);
  else if (a === 'wk') twTo(key, 'openwk');
  else if (a === 'lg') twTo('lodge', 'openlg');
  else if (a === 'df') twTo('guard', 'opendef');
  else if (a === 'ex') twTo('wild', 'openwild');
  else if (a === 'as' || a === 'who') {
    const c = allC().find(x => x.name === v);
    if (!c) return;
    S.walker = c.name;
    // They take over where they stand (or beside you), and who you were goes back to their day.
    const m = TW.men.find(m => m.c === c),
      was = TW.you;
    folkBack(was);
    TW.you = m || { c, x: was.x, z: was.z, path: [], wait: 0 };
    Object.assign(TW.you, { mine: true, pose: null, shift: undefined, path: [] });
    if (!m) TW.men.push(TW.you);
    sqStand(TW.you.x, TW.you.z);
    TW.pickWho = false;
    TW.sel = null;
    // The previous walker may be due indoors already.
    folkPeople();
    twNote(t('walk.youAre', { name: c.name }));
    twPanel();
  } else if (TW.sel?.m && conversation(TW, a, 'ta')) {
    if (a === 'meal') byId('thud').innerHTML = hudHtml();
    twPanel();
  }
}

// ---------- every frame ----------
function twLoop(now) {
  const o = document.getElementById('townwalk');
  if (!TW || !o || UI.view === 'lobby' || UI.tab !== 'town') {
    if (TW) TW.raf = TW.last = 0;
    return;
  }
  // The next frame is asked for first, so one bad frame can never stop the town for good
  // (that left whatever was last on screen, such as a flat blue picture, frozen there).
  TW.raf = requestAnimationFrame(twLoop);
  if (windowOver() ? behindSkip(now, TW.last) : gfxSkip(now, TW.last)) return;
  const dt = Math.min(0.05, TW.last ? (now - TW.last) / 1000 : 0);
  TW.last = now;
  const ins = document.getElementById('inside');
  // If drawing fails, 3D is switched off and the Town shows its map (js/town3d.js).
  if (!UI.busy && !stageNow() && (!ins || ins.hidden) && !document.hidden && !turnShown()) {
    t3Safe(() => sqFrame(dt));
    // Only the doors have a notice. Don't interrupt someone talking or following a route.
    const gate =
      SQ.scene && !SQ.path.length && edgeLeft(SQ.x, SQ.z) < 1.6
        ? SB.streets.find(s => angle(s.deg, bearing(SQ.x, SQ.z)) < 2.3)?.deg
        : undefined;
    if (TW && TW.gate !== gate) {
      TW.gate = gate;
      if (!TW.sel && !TW.pickWho && !TW.guide) twPanel();
    }
    if (TW?.see && SQ.scene && SQ.loaded >= SQ.loading) seeNow(dt);
    if (SQ.loaded >= SQ.loading) doorstopNow();
    // (Its time starts once it can be read: not while the loading screen lies over it.)
    if (SQ.scene && SQ.loaded >= SQ.loading && TW.note && (TW.note.left -= dt) <= 0) {
      if (TW.msg === TW.note.text) {
        TW.msg = '';
        twPanel();
      }
      TW.note = null;
    }
  }
}
