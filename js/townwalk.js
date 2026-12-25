// The town you walk (the Town tab's main view): Stonebridge in 3D, with you as a champion you
// choose. Here are its places and what each one's panel says and does; js/square3d.js draws it,
// walks your champion (js/stick.js, or a tap on a building or a person) and calls twReach when
// they get there; js/townsfolk.js moves everyone else.
import { freeChampions } from './units.js';
import { t } from './text.js';
import { BLD, JOB, ROOMS } from './buildings.js';
import { S, allC, save } from './core.js';
import { UI, behindSkip, byId, fillPanel, turnShown, windowOver } from './dom.js';
import { wxNow } from './weather.js';
import { relLab, relV } from './relationships.js';
import { mood } from './lodge.js';
import { isOut } from './wildgate.js';
import { left } from './defenses.js';
import { act, hudHtml } from './map.js';
import { conversation } from './interiortalk.js';
import { enterRoom } from './interior.js';
import { iEmoji } from './interiordraw.js';
import { t3Safe, t3Want } from './town3d.js';
import { gfxSkip } from './town3dgfx.js';
import { draw } from './ui.js';
import { SET, saveSet } from './settings.js';
import { SB, LANDMARKS, bearing, angle } from './stonebridge.js';
import { edgeLeft } from './stonebridgeground.js';
import { SBP } from './square3dplaces.js';
import { SQ, sqGo, sqLandmark, sqFrame, sqMount, sqStand } from './square3d.js';
import { thirtyLines, thirtyTold } from './thirty.js';
import { bowlLines, bowlTold } from './bowl.js';
import { doorstopNow } from './doorstopview.js';
import { keeperOf, keeperWords } from './square3dkeepers.js';
import { folkBack, folkDoor, folkPeople } from './townsfolk.js';
import { about, hello, talkNext, talkShow } from './talkbox.js';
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

// ---------- places ----------
// The fixed places: what each opens, and its room if it has one.
const TFIX = /** @type {Record<string, { open: string, room?: string, portal?: number }>} */ ({
  chamber: { open: 'chamber' },
  synth: { open: 'synth' },
  guard: { open: 'guard', room: 'guard' },
  lodge: { open: 'lodge', room: 'lodge' },
  wild: { open: 'wild' },
  portal: { open: 'portal', portal: 1 },
});
// Things in the square you can walk up to, with a line about each.
export const TPROPS = [
  { k: 'fountain', e: '⛲', n: t('walk.fountain'), say: t('prop.fountain.say') },
  { k: 'board', e: '📜', n: t('prop.board'), say: t('prop.board.say') },
  {
    k: 'fruit',
    e: '🍎',
    n: t('prop.fruit'),
    say: t('prop.fruit.say'),
    dawn: t('prop.fruit.dawn'),
    dusk: t('prop.fruit.dusk'),
    night: t('prop.fruit.night'),
  },
  {
    k: 'cloth',
    e: '🧵',
    n: t('prop.cloth'),
    say: t('prop.cloth.say'),
    dawn: t('prop.cloth.dawn'),
    dusk: t('prop.cloth.dusk'),
    night: t('prop.cloth.night'),
  },
  {
    k: 'herbs',
    e: '🌿',
    n: t('prop.herbs'),
    say: t('prop.herbs.say'),
    dawn: t('prop.herbs.dawn'),
    dusk: t('prop.herbs.dusk'),
    night: t('prop.herbs.night'),
  },
];
const STALLS = ['fruit', 'cloth', 'herbs'];
/** Every place you can walk up to: built plots, empty lots and the fixed places. */
export function twPlaces() {
  const out = /** @type {any[]} */ (
    S.plots.map((p, i) =>
      p ? { key: i, p, n: BLD[p.k].n, room: i } : { key: i, n: t('sq.lot'), empty: 1 },
    )
  );
  for (const k in TFIX) out.push({ key: k, n: t('map.' + k), ...TFIX[k] });
  return out;
}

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
function twNote(/** @type {string} */ text) {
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

// ---------- panels and actions ----------
export function twReach() {
  const s = TW.sel;
  if (!s) return;
  if (s.landmark) {
    TW.sel = null;
    TW.msg = '';
    if (!s.landmark.startsWith('sbm.gate.')) twNote(t('walk.reached', { name: t(s.landmark) }));
    return twPanel();
  }
  TW.pickWho = false;
  const b = (a, txt, v = '') => `<button class="cta" data-ta="${a}" data-tv="${v}">${txt}</button>`;
  if (s.pr)
    TW.msg = `<b>${s.pr.e} ${s.pr.n}</b><br>${s.pr[wxNow().phase] ?? s.pr.say} ${s.pr.k === 'board' ? b('contracts', t('board.open')) : ''} ${b('journal', t(STALLS.includes(s.pr.k) ? 'prop.trade' : 'journal.title'), STALLS.includes(s.pr.k) ? 'Market' : 'Gazette')}`;
  else if (s.m) {
    const c = s.m.c,
      why = s.m.duty ? t('duty.' + s.m.duty) + '. ' : s.m.r ? t('walk.why.' + s.m.r) : '',
      rel = relLab(relV(TW.you.c.name, c.name)),
      acts = `${b('chat', t('walk.chat'))}${b('as', t('walk.as', { name: c.name }), c.name)}`,
      rest = `${why} ${t('walk.with', { rel: rel.e + ' ' + rel.n, name: TW.you.c.name })}`;
    TW.msg = `<b>${c.name} ${'★'.repeat(c.star)}</b> · ${mood(c).e} ${mood(c).n}<br>${rest}<div class="irow">${acts}</div>`;
    TW.talk = { msg: TW.msg, c, line: hello(c, TW.you.c), note: about(c, rest), acts };
  } else {
    const q = s.q,
      p = q.p;
    if (q.empty)
      TW.msg = `${t('walk.empty')}<div class="irow">${b('to', t('walk.buildHere'), q.key)}</div>`;
    else if (q.portal)
      TW.msg = `${t('walk.portal', { level: S.unlocked, left: left() })}<div class="irow">${b('to', t('walk.chooseLevel'), 'portal')}</div>`;
    else if ((p && p.hp <= 0) || (q.key === 'lodge' && !!S.lodge && S.lodge.hp <= 0))
      TW.msg = `${t('walk.wrecked', { name: (p ? BLD[p.k].e + ' ' : '') + q.n })}<div class="irow">${b('to', t('walk.repair'), q.key)}</div>`;
    else {
      const room = q.room != null && ROOMS[p ? p.k : q.room],
        extra =
          p && JOB[p.k]
            ? b('wk', t('walk.workers'), q.key)
            : q.key === 'lodge'
              ? b('lg', t('walk.lodge'))
              : q.key === 'guard'
                ? b('df', t('walk.defenses'))
                : q.key === 'wild'
                  ? b('ex', t('guild.plan'))
                  : '',
        name = p ? BLD[p.k].e + ' ' + q.n + ' · ' + t('walk.lv', { l: p.l }) : q.n,
        what = p ? BLD[p.k].d + '.' : '',
        acts = `${room ? b('in', t('walk.enter'), q.key) : ''}${extra}${b('to', t('walk.details'), q.key)}`,
        keeper = keeperOf(q);
      TW.msg = `<b>${name}</b><br>${what}<div class="irow">${acts}</div>`;
      if (keeper) {
        // (A small moment of the story comes first: js/thirty.js, js/bowl.js.)
        const tale = q.key === 'wild' ? thirtyTold : q.key === 'lodge' ? bowlTold : undefined,
          story =
            q.key === 'wild'
              ? thirtyLines(TW.you.c.name)
              : q.key === 'lodge'
                ? bowlLines(TW.you.c.name)
                : null;
        TW.talk = {
          msg: TW.msg,
          keeper,
          line: story?.[0] ?? keeperWords(keeper.k, 'line', q),
          note: story ? '' : name + (what && ' · ' + what),
          acts,
          more: story?.slice(1),
          told: story ? tale : undefined,
        };
      }
    }
  }
  twPanel();
}
// A single choice for each service. For repeat stalls and empty lots offer the
// nearest entrance. Plot keys remain stable when a building changes state.
function destinations() {
  const unique = new Map();
  for (const place of SBP.list) {
    const { q, pr, door } = place;
    const key = q ? (q.empty ? 'empty' : 'place-' + q.key) : 'prop-' + TPROPS.indexOf(pr);
    const distance = Math.hypot(door[0] - SQ.x, door[1] - SQ.z);
    if (unique.has(key) && unique.get(key).distance <= distance) continue;
    const building = q?.key === 'lodge' ? S.lodge : q?.p;
    const damaged = building && building.hp <= 0;
    const name = pr
      ? pr.e + ' ' + pr.n
      : q.p
        ? BLD[q.p.k].e + ' ' + q.n + ' · ' + t('walk.lv', { l: q.p.l })
        : q.n;
    unique.set(key, {
      key,
      place,
      distance,
      damaged,
      name,
      order: damaged ? 0 : q?.portal ? 1 : pr?.k === 'board' ? 2 : q?.empty ? 5 : q?.p ? 4 : 3,
    });
  }
  if (TW.nearest) return [...unique.values()].sort((a, b) => a.distance - b.distance);
  return [...unique.values()].sort((a, b) => a.order - b.order || a.distance - b.distance);
}
function guidePanel() {
  const points = [...LANDMARKS];
  if (TW.nearest) {
    const distance = (/** @type {typeof LANDMARKS[number]} */ p) =>
      Math.hypot(SQ.x - p.door[0], SQ.z - p.door[1]);
    points.sort((a, b) => distance(a) - distance(b));
  }
  const landmarks = points
    .map(
      point =>
        `<button class="sqDestination" data-ta="landmark" data-tv="${point.key}">${t(point.key)}</button>`,
    )
    .join('');
  const links = destinations()
    .map(
      ({ key, name, damaged }) =>
        `<button class="sqDestination" data-ta="visit" data-tv="${key}">${damaged ? t('sq.wrecked', { name }) : name}</button>`,
    )
    .join('');
  return `<div class="sqHeading"><b>${t('walk.guide')}</b><button class="sqNearest" data-ta="nearest" aria-pressed="${!!TW.nearest}">${t('walk.nearest')}</button><button data-ta="places" aria-label="${t('walk.closeGuide')}">✕</button></div><details class="sqLandmarks"><summary>${t('sbm.find')}</summary><div class="sqDestinations">${landmarks}</div></details><div class="sqDestinations">${links}</div>`;
}
/** Cancel a walk where you stand and dismiss its panel, optionally opening Places. */
export function twStop(guide = false) {
  if (!TW) return;
  sqStand(SQ.x, SQ.z);
  Object.assign(TW, { guide, sel: null, pickWho: false, msg: '' });
  twPanel();
}
/** Whether someone is talking to you: the conversation box is what the panel shows. */
export const twTalking = () =>
  !!TW && !!TW.msg && TW.talk?.msg === TW.msg && !TW.guide && !TW.pickWho;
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
export function twPanel() {
  const el = document.getElementById('tpan');
  if (!el || !TW) return;
  if (twTalking()) return talkShow(el, TW.talk);
  el.classList.remove('tk');
  let h = TW.msg;
  if (TW.guide) h = guidePanel();
  else if (TW.pickWho)
    h = `<b>${t('walk.pick')}</b><div class="ifurs">${allC()
      .filter((c, i, all) => !isOut(c.name) || all.every(x => isOut(x.name)))
      .map(
        c =>
          `<button class="ifur ${c === TW.you.c ? 'on' : ''}" data-ta="who" data-tv="${c.name}"><b>${iEmoji(c)}</b><span>${c.name}</span><small>${'★'.repeat(c.star)}</small></button>`,
      )
      .join('')}</div>`;
  else if (TW.gate != null && !TW.sel && (!h || h === TW.note?.text)) {
    const gate = t('sbm.gate.' + TW.gate);
    h = `<span class="sqWalking"><span>${t('walk.barred', { gate })}</span><button class="cta" data-ta="visit" data-tv="place-wild">${t('walk.guild')}</button></span>`;
  }
  const landmarksOpen = TW.guide && !!el.querySelector('.sqLandmarks[open]');
  const top = el.scrollTop;
  fillPanel(el, h || '');
  if (landmarksOpen) {
    el.querySelector('.sqLandmarks')?.setAttribute('open', '');
    el.scrollTop = top;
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
