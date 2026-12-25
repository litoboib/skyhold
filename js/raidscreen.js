// The battle screen (js/raid.js starts and ends battles): the map and its controls (tap to
// order, drag to look around, hold for a monster's card), the speed buttons and the HUD across the
// top. The party's portraits are in js/raidparty.js.
import { t } from './text.js';
import { askFallBack, closeAsk } from './ask.js';
import { save } from './core.js';
import { contractView, chooseEvent } from './contracts.js';
import { RAID, TRIP } from './dungeons.js';
import { byId, qs, tapRepeats, turnShown } from './dom.js';
import { famOf } from './combat.js';
import { bed, exhausted } from './camping.js';
import { raidCamp, raidStep, raidToast } from './raidfight.js';
import {
  raidHide,
  raidMark,
  raidPickAlly,
  raidSay,
  raidSelHud,
  raidSelect,
  raidTap,
  raidWheelUnit,
} from './raidcontrol.js';
import {
  raidAbilities,
  raidHitNearest,
  raidCantCast,
  raidCast,
  raidItemRing,
  raidUseItem,
} from './raidorders.js';
import { raidDraw } from './raiddraw.js';
import { T3, gfxSkip, t3Ensure, t3Safe } from './town3d.js';
import { D3, d3Dispose, d3Want } from './delve3d.js';
import { on } from './hooks.js';
import { d3Draw, d3Ground, d3Pick } from './delve3dframe.js';
import { nextFace, partyBind, partyFresh, partyHud } from './raidparty.js';
import { miniBind, miniDraw, miniHtml, miniSheet, miniToggle } from './minimap.js';
import { infoAt, infoBind, infoDraw, infoHtml, infoShow } from './moninfo.js';
import { SET, saveSet } from './settings.js';
import { R, R0speed, raidClose, raidFinish } from './raid.js';

// The rules open, refresh and close a battle's screen with signals (js/hooks.js).
on('raid:open', () => raidOpen());
on('raid:hud', (/** @type {boolean} */ full) => raidHud(full));
on('raid:close', () => {
  const o = document.getElementById('raid');
  if (o) o.hidden = true;
  if (R && R.raf) cancelAnimationFrame(R.raf);
  d3Dispose();
});
import { dashHud } from './slidedash.js';
import { aimPress } from './aimview.js';
import { gatherHud } from './gatherview.js';
import { teach } from './raidcasts.js';
import { loadInfo } from './pack.js';
import { POTION } from './gear.js';
import { potionGone, potionTap } from './potionwheel.js';
import { packBind, packDraw, packHtml, packIsOpen, packToggle } from './packview.js';
import { mistStatus, nightAt, span } from './mist.js';
import { trip, tripLeave, tripRun } from './trip.js';
import { picture, saveOwed } from './mistrecovery.js';
import { worldNow } from './clock.js';
import { byItself } from './tripmind.js';
import { streetHud, streetSkip, streetTop } from './openingstreetview.js';
import { restHud } from './restview.js';
import { reportHtml, reportRead } from './tripview.js';

export function raidOpen() {
  let o = document.getElementById('raid');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raid';
    o.innerHTML = `<div class="rwrap"><canvas id="rcv" aria-label="${t('raid.map')}"></canvas><div class="rtop" id="rtop"></div><div id="rcontract" hidden><div class="contractNote"><b></b><span></span></div><div class="contractChoices"></div></div>${miniHtml()}${infoHtml()}<div class="rparty" id="rparty"></div><div class="rmsg" id="rmsg" aria-live="polite"></div><div class="rwheel" id="rwheel" hidden></div><div class="rbar"><div class="rspd" role="group" aria-label="${t('raid.speed')}">${[
      1, 2, 4,
    ]
      .map(s => `<button data-rs="${s}">${s}×</button>`)
      .join(
        '',
      )}</div><button id="rpack" aria-controls="rrecipes" aria-expanded="false" hidden></button><button id="rcamp" hidden></button><button id="rauto" hidden></button><button id="rrest" hidden></button><button id="rgather" hidden></button><button id="rret" hidden></button></div>${packHtml()}${miniSheet()}<div class="rres" id="rres" hidden></div></div>`;
    document.body.appendChild(o);
    miniBind(o);
    infoBind(o);
    partyBind(o);
    o.querySelectorAll('[data-rs]').forEach(
      b =>
        (b.onclick = () => {
          if (!R) return;
          SET.bspeed = Number(b.dataset.rs);
          // (A town's defense starts only with its own button.)
          if (!R.brief) R.speed = SET.bspeed;
          saveSet();
          raidHud();
        }),
    );
    packBind(() => raidHud());
    qs(o, '#rpack').onclick = () => {
      if (!R?.mist || R.over) return;
      packToggle(!packIsOpen());
      if (packIsOpen()) {
        miniToggle(false);
        infoShow(null);
      }
      raidHud();
    };
    qs(o, '#rcamp').onclick = () => {
      // (A double tap would make camp and break it again, and the kit is gone.)
      if (tapRepeats()) return;
      raidCamp();
      raidHud();
    };
    // The Mist: the party acts by itself, or the player leads it.
    qs(o, '#rauto').onclick = () => {
      if (!R?.mist || R.over) return;
      byItself(R, !R.mist.auto);
      raidToast(t(R.mist.auto ? 'trip.autoOn' : 'trip.autoOff'));
      raidHud();
    };
    qs(o, '#rret').onclick = () => {
      if (!R || R.over) return;
      // There is no leaving the Mist early: the button goes back to the town, not the party.
      if (R.mode === 'street') streetSkip();
      else if (R.mist) tripLeave();
      else if (R.won) raidFinish(true);
      else if (R.mode === 'defense') {
        // Leaving the wall to the invaders is asked first. (The answer counts only for the battle
        // it was asked in, and while that one still goes on.)
        const r = (leaving = R);
        askFallBack(() => {
          leaving = null;
          if (R === r && !R.over) raidFinish(false, true);
        });
      }
    };
    const cv = qs(o, '#rcv'),
      in3d = () => !!(D3 && D3.R === R && d3Want()),
      /** The map point under a screen point (pick: a figure there counts too). @param {MouseEvent} e */
      mapAt = (e, pick = false) => {
        const r = cv.getBoundingClientRect(),
          px = e.clientX - r.left,
          py = e.clientY - r.top;
        if (in3d()) return pick ? d3Pick(px, py) : d3Ground(px, py);
        const v = R.vp;
        return v ? { x: v.ox + (px * v.dpr) / v.sc, y: v.oy + (py * v.dpr) / v.sc } : null;
      };
    // A short tap selects champions and gives orders; a finger that slides is not a tap (the
    // camera stays on the selected champion, or the party).
    /** @type {{ id: number, x: number, y: number, last: PointerEvent, moved: boolean, t: number } | null} */
    let drag = null,
      dragged = false,
      /** @type {ReturnType<typeof setTimeout> | undefined} */
      hold;
    // A hold is never a tap, even when no monster is under the finger. The figure under it may
    // be a champion in front of the monster, so the floor point is tried too.
    const held = () => {
      if (!R || !drag || drag.moved) return;
      drag.moved = true;
      const g = infoAt(mapAt(drag.last, true)) || infoAt(mapAt(drag.last));
      if (g) infoShow(g);
    };
    cv.addEventListener('pointerdown', e => {
      if (!R || drag) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, last: e, moved: false, t: e.timeStamp };
      dragged = false;
      if (cv.setPointerCapture) cv.setPointerCapture(e.pointerId);
      // Holding a finger still on a monster shows its card without giving an order.
      clearTimeout(hold);
      hold = setTimeout(held, RAID.holdMs);
    });
    cv.addEventListener('pointermove', e => {
      if (!R || !drag || drag.id !== e.pointerId) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < RAID.dragMin) return;
      drag.moved = true;
      clearTimeout(hold);
      drag.last = e;
    });
    const endDrag = (/** @type {PointerEvent} */ e) => {
      if (!drag || drag.id !== e.pointerId) return;
      // On a busy phone the finger's release can come before the timer: go by the time held.
      if (e.timeStamp - drag.t >= RAID.holdMs) held();
      dragged = drag.moved;
      drag = null;
      clearTimeout(hold);
    };
    ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, endDrag));
    cv.addEventListener('click', e => {
      if (!R || dragged) return void (dragged = false);
      const p = mapAt(e, true),
        sel = R.sel;
      if (!p) return;
      raidTap(p.x, p.y);
      // A monster tapped (not picking a champion) shows its card.
      if (R && R.sel === sel) {
        const g = infoAt(p) || infoAt(mapAt(e));
        if (g) infoShow(g);
      }
    });
    qs(o, '#rparty').addEventListener('click', e => {
      const p = /** @type {HTMLElement | null} */ (
          /** @type {Element} */ (e.target).closest('[data-ru]')
        ),
        u = p && R && R.units[Number(p.dataset.ru)];
      if (!u || u.dead || R.over) return;
      // Picking an ally for a Shield Bubble: their portrait picks them too.
      if (R.pv && R.pv.pick) {
        const m = raidPickAlly(u);
        if (m) raidToast(m);
        return raidHud();
      }
      raidSelect(u);
    });
    const wheel = qs(o, '#rwheel'),
      ringFor = b => {
        const u = raidWheelUnit();
        if (!u || !b) return null;
        if (b.dataset.ra) {
          const a = raidAbilities(u).find(x => x.id === b.dataset.ra);
          return a && a.ring;
        }
        return b.dataset.rb ? raidItemRing(u, +b.dataset.rb) : null;
      },
      preview = b => {
        if (!R) return;
        const ring = ringFor(b);
        R.pv = ring ? { u: raidWheelUnit(), ring } : null;
      };
    // The button wheel. Press and hold (or hover with a mouse) an
    // ability to see its range on the ground.
    wheel.addEventListener('pointerdown', e => {
      const b = /** @type {Element} */ (e.target).closest('[data-ra],[data-rb]');
      if (!R || !b) return;
      // (the event's own time, when the finger moved: a slow phone may hear of it much later)
      R.press = { t: e.timeStamp, mouse: e.pointerType === 'mouse' };
      if (R.pv && R.pv.pick) return; // an ally is being picked: the click decides
      if (R.pv?.aim) return; // another finger is aiming
      preview(b);
      // (Sliding on from here aims it: js/aimview.js.)
      if (R.pv && b instanceof HTMLElement) aimPress(e, b);
    });
    wheel.addEventListener('pointerup', e => {
      if (R && R.press) R.press.up = e.timeStamp;
    });
    wheel.addEventListener('pointerover', e => {
      if (e.pointerType === 'mouse' && !(R && R.pv && (R.pv.aim || R.pv.pick)))
        preview(/** @type {Element} */ (e.target).closest('[data-ra],[data-rb]'));
    });
    const endPress = e => {
      // Still aiming, or another finger is.
      if (R?.pv?.aim && (e.type === 'pointerout' || R.pv.aim.finger !== e.pointerId)) return;
      if (R && R.pv && R.pv.pick) return; // waiting for an ally to be picked
      if (R && (e.pointerType !== 'mouse' || e.type === 'pointerout')) R.pv = null;
    };
    ['pointerup', 'pointercancel', 'pointerout'].forEach(t => wheel.addEventListener(t, endPress));
    wheel.addEventListener('contextmenu', e => e.preventDefault());
    wheel.addEventListener('click', e => {
      const b = /** @type {Element} */ (e.target).closest('button'),
        u = raidWheelUnit();
      if (!b || !u) return;
      const d = b.dataset;
      // A long press on a touch screen only shows the range; a quick tap casts.
      // (Timed by when the finger lifted: a second finger's click is made here, maybe much later.)
      const lifted = R.press?.up ?? e.timeStamp,
        peek = R.press && !R.press.mouse && lifted - R.press.t > 400;
      R.press = null;
      // An aimed ability already swung when the thumb let go.
      const aimed = R.aimed && R.aimed.id === d.ra && lifted - R.aimed.t < 800;
      R.aimed = null;
      if (aimed || (peek && (d.ra || d.rb))) return;
      let m = '';
      if (R.pv && R.pv.pick && d.ra !== R.pv.pick) R.pv = null; // another button gives up
      if (potionTap(u, d)) {
        if (d.pot) raidToast(t('potion.chosen', { what: POTION[d.pot].n }));
        return raidHud();
      }
      if (d.rx === 'hit') m = raidHitNearest(u);
      else if (d.ra) {
        // Cast on an ally (Shield Bubble): the ring stays up until one is tapped; a second tap
        // on the button gives up.
        const a = raidAbilities(u).find(x => x.id === d.ra);
        if (a && a.ring && a.ring.pick) {
          const was = R.pv && R.pv.pick === d.ra;
          R.pv = null;
          m = was ? '' : raidCantCast(u, a) || '';
          if (!was && !m) {
            R.pv = { u, ring: a.ring, pick: d.ra };
            m = t('raid.pickAlly');
          }
        } else {
          m = raidCast(u, d.ra);
          if (!m && a?.ring?.spot) teach('raid.teach.aim');
        }
      } else if (d.rb) {
        const k = u.c.inv[+d.rb]?.k;
        m = raidUseItem(u, +d.rb) || (POTION[k] ? potionGone(u, k) : '');
      }
      if (m) raidToast(m);
      raidHud();
    });
  }
  packToggle(false);
  byId('rmsg').textContent = '';
  o.classList.toggle('mistRun', !!R.mist);
  o.hidden = false;
  byId('rres').hidden = true;
  if ((R.ex || R.mode === 'defense') && !R.auto) t3Ensure();
  // Each battle starts with the mini-map closed.
  miniToggle(false);
  infoShow(null);
  partyFresh();
  let openingFrames = 12; // About 200 ms at 60 fps for the first map interaction.
  raidHud(true);
  R.last = performance.now();
  const loop = now => {
    if (!R) return;
    // Asked for first, so one bad frame cannot freeze the battle (closing it cancels this).
    R.raf = requestAnimationFrame(loop);
    // Held upright, the phone shows only the page asking to turn it: the fight waits as it stands,
    // like a pause. The whole world waits with it (js/main.js); on a trip into the Mist its clock is
    // still read, so that the time that went by here is never owed.
    if (turnShown()) {
      R.last = now;
      if (R.mist) worldNow();
      return;
    }
    if (gfxSkip(now, R.last, true)) return;
    // (The first frame's time can be from before the battle opened, on a slow phone.)
    const dt = Math.min(0.05, Math.max(0, now - R.last) / 1000);
    R.last = now;
    if (!R.mist) for (let i = 0; i < R.speed; i++) raidStep(dt);
    else if (trip()) {
      picture.on = true;
      try {
        tripRun(true);
      } finally {
        // (in a turn of its own, straight after this picture)
        if (saveOwed()) setTimeout(save);
      }
    }
    // Read back at most one portrait before submitting more 3D work. Leave
    // the opening frames free for the map and controls, even if art loads late.
    if (openingFrames > 0) openingFrames--;
    else nextFace();
    // In 3D when it can be (js/delve3d.js), else the flat map. (Nothing of it shows under the open
    // pack: the phone draws one figure then, not a battle too.)
    if (!packIsOpen() && !(d3Want() && t3Safe(d3Draw))) {
      if (D3 && T3 && T3.ren.domElement.parentNode === o.querySelector('.rwrap'))
        T3.ren.domElement.remove();
      raidDraw();
    }
    // (Before a town's defense starts no time passes, but a message still goes.)
    if (R.brief) R.msgT = Math.max(0, R.msgT - dt);
    R.hudT -= dt;
    if (R.hudT <= 0) {
      raidHud();
      R.hudT = 0.1;
    }
  };
  R.raf = requestAnimationFrame(loop);
}
// HTML put in an element only when it changed, as raidSay does with words.
/** @type {WeakMap<HTMLElement, string>} */
const wrote = new WeakMap();
/** @param {HTMLElement} el @param {string} html */
function show(el, html) {
  if (wrote.get(el) === html) return;
  wrote.set(el, html);
  el.innerHTML = html;
}
/** The battle the player is being asked whether to leave. @type {any} */
let leaving = null;
export function raidHud(full) {
  if (!R) return;
  // The battle ended while the player was asked whether to leave it: the question goes away.
  if (leaving && (R !== leaving || R.over)) {
    leaving = null;
    closeAsk();
  }
  const g = byId;
  const left = R.gobs.length - R.killed,
    fr = R.map.camps.filter(k => k.freed).length;
  const fx = Object.keys(R.buff)
    .filter(k => R.buff[k] > 0)
    .concat(Object.keys(R.debuff).filter(k => R.debuff[k] > 0));
  const mi = famOf(R.mon).e;
  show(
    g('rtop'),
    R.mist
      ? mistHud(R)
      : R.mode === 'defense'
        ? `<b>${t('raid.hud.break')}</b><span title="${t('raid.hud.coming', { mon: R.mon })}">${mi} ${R.gobs.filter(x => !x.dead).length}/${R.gobs.length}</span><span title="${t('raid.hud.broke')}">🏚️ ${R.breached}</span><span title="${t('raid.hud.waves')}">🌊 ${fr}/${R.map.camps.length}</span>${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`
        : R.mode === 'street'
          ? streetTop()
          : R.mode === 'raid'
            ? `<b>${t('raid.hud.town', { level: R.LS })}</b><span>👺 ${left}/${R.gobs.length}</span><span title="${t('raid.hud.districts')}">🚩 ${fr}/${R.map.camps.length}</span>${R.map.chests && R.map.chests.length ? `<span title="${t('raid.hud.chests')}">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}`
            : `<b>${t('raid.hud.level', { level: R.LS })}${R.bn ? ' ⚠️' : ''}</b><span title="${t('raid.hud.left', { mon: R.mon })}">${mi} ${left}/${R.gobs.length}</span><span title="${t('raid.hud.rooms')}">🚪 ${R.map.camps.filter(k => k.freed && !k.side).length}/${R.map.camps.filter(k => !k.side).length}</span>${R.map.chests && R.map.chests.length ? `<span title="${t('raid.hud.chests')}">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`,
  );
  packHud();
  contractHud();
  partyHud();
  miniDraw();
  infoDraw();
  // Along the top, where it hides neither the fight nor the circle it warns of. (Before a town's
  // defense begins, its briefing is there.)
  g('rmsg').classList.toggle('town-notice', !R.brief);
  // (Over, it fades away with its words: emptied at once, a small empty box was left fading.)
  if (R.msgT > 0) raidSay(g('rmsg'), R.msg);
  g('rmsg').classList.toggle('on', R.msgT > 0);
  document.querySelectorAll('[data-rs]').forEach(b => {
    const s = Number(b.dataset.rs);
    b.classList.toggle('on', s === (R.brief ? R0speed() : R.speed));
    // (Only a town defense has them: a dungeon goes at normal speed, and nothing pauses it.)
    raidHide(/** @type {HTMLElement} */ (b), !!R.ex);
  });
  const camp = g('rcamp'),
    m = R.mist;
  raidHide(camp, !m);
  raidMark(g('raid'), 'data-weather', m?.weather || 'Clear');
  g('raid').classList.toggle('weatherPaused', !R.speed || R.over);
  g('raid').classList.toggle('mistNight', !!m && nightAt(R));
  g('raid').classList.toggle('litCamp', !!m && !!(m.lantern || m.sleepUntil));
  if (m) {
    raidSay(
      camp,
      m.sleepUntil
        ? t('raid.mist.wake', { left: span((m.sleepUntil - R.t) / m.hour) })
        : t('raid.mist.camp', { n: m.kits || 0 }),
    );
    camp.disabled = R.over || !R.speed || (!m.sleepUntil && !m.kits && !bed(R));
    raidMark(camp, 'title', t('raid.mist.campTip', { n: TRIP.sleep }));
    camp.classList.toggle('on', !!m.sleepUntil);
  }
  const auto = g('rauto');
  raidHide(auto, !m);
  if (m) {
    raidSay(auto, t(m.auto ? 'trip.auto' : 'trip.byHand'));
    raidMark(auto, 'title', t('trip.autoTip'));
    auto.disabled = R.over;
    auto.classList.toggle('on', !!m.auto);
    auto.setAttribute('aria-pressed', String(!!m.auto));
  }
  // A dungeon is fought to the end: there is no retreat (the owner, 25 December 2026). The button
  // comes with the win, to leave by.
  raidHide(g('rret'), !m && !R.won && !'street defense'.includes(R.mode));
  restHud();
  gatherHud();
  g('rret').disabled = R.over;
  raidSay(
    g('rret'),
    t(
      m
        ? 'trip.toTown'
        : R.mode === 'street'
          ? 'open.skipFight'
          : R.mode === 'defense'
            ? 'raid.fallBack'
            : 'raid.leave',
    ),
  );
  raidMark(g('rret'), 'title', m ? t('trip.toTownTip') : '');
  g('rret').classList.toggle('on', !!R.won);
  raidSelHud();
  dashHud();
  // Before a town's defense: a slim bar, so that the champions can be seen and placed.
  const waiting = !!R.brief && !R.over;
  g('rres').classList.toggle('brief', waiting);
  if (waiting && full) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<div><p><b>${t('raid.broke')}</b> ${R.brief}</p><p id="rhint" aria-live="polite"></p></div><button class="pb" id="rgo">${t('raid.defend')}</button>`;
    g('rgo').onclick = () => {
      R.brief = '';
      g('rres').hidden = true;
      R.speed = R0speed();
      raidHud();
    };
  }
  if (waiting) {
    const u = R.sel,
      k = u?.order?.k,
      hint = !u
        ? 'raid.place'
        : k === 'attack'
          ? 'raid.placedAttack'
          : k
            ? 'raid.placed'
            : 'raid.placing',
      say = t(hint, { name: u?.name || '' });
    if (g('rhint').textContent !== say) g('rhint').textContent = say;
  }
  if (R.over && full && m) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      reportHtml() + `<button class="pb" id="rdone">${t('raid.end.return')}</button>`;
    g('rdone').onclick = () => {
      reportRead();
      raidClose();
    };
  } else if (R.over && full && R.mode !== 'street') {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${t(R.mode === 'defense' ? (R.breached ? 'raid.end.hit' : 'raid.end.defended') : R.won ? (R.mode === 'raid' ? 'raid.end.liberated' : 'raid.end.victory') : R.retreated ? 'raid.retreat' : 'raid.end.defeat')}</h2><p>${R.result}</p><button class="pb" id="rdone">${t('raid.end.return')}</button>`;
    g('rdone').onclick = raidClose;
  }
  streetHud(!!full);
}
function mistHud(r) {
  const m = mistStatus(r);
  const warning =
    m.warned === m.hunt
      ? `<span style="color:#ffd18d">${t('raid.mist.hunter', { left: Math.ceil(m.hunt - r.t) })}</span>`
      : '';
  const time = t(
      m.night ? (m.lantern ? 'raid.mist.litNight' : 'raid.mist.night') : 'raid.mist.day',
    ),
    where = t(m.region === 'frost' ? 'raid.mist.reach' : 'raid.mist.woods', { rank: m.rank }),
    sky = m.weather && m.weather !== 'Clear' ? ' · ' + t('raid.mist.wx.' + m.weather) : '',
    // A trip from before trips lasted days counts down its seconds.
    clock = m.short
      ? t('raid.mist.recall', {
          left: Math.floor(m.seconds / 60) + ':' + String(m.seconds % 60).padStart(2, '0'),
        })
      : t('raid.mist.left', { day: m.day, left: m.left }),
    food = m.short
      ? ''
      : ' · ' +
        t(
          m.foodDays > 1
            ? 'raid.mist.foodFor'
            : m.foodDays
              ? 'raid.mist.foodOne'
              : 'raid.mist.foodNone',
          { n: m.foodDays },
        );
  return `<b>${clock}</b><span>${time} · ${where}${sky}</span><span style="color:#87e8ff">◆ ${m.crystals}</span><span>🪵 ${m.wood} 🪨 ${m.stone} ⚔ ${m.gear.length}</span><span class="${m.short || m.foodDays ? '' : 'tired'}">🍞 ${m.rations}${food}</span><span class="${exhausted(m) ? 'tired' : ''}">${t(exhausted(m) ? 'raid.mist.tired' : 'raid.mist.fatigue', { n: Math.floor(m.fatigue || 0) })}</span>${warning}`;
}

// The clock keeps running. A moving target can change the hint between pointer down
// and pointer up, so only replace buttons if the actual choices change.
function contractHud() {
  const box = byId('rcontract');
  const view = R.mist && !R.over ? contractView(R) : null;
  raidHide(box, !view);
  if (!view) return;
  box.classList.toggle('complete', view.done);
  const title = qs(box, 'b'),
    hint = qs(box, 'span');
  if (title.textContent !== view.title) title.textContent = view.title;
  if (hint.textContent !== view.hint) hint.textContent = view.hint;
  const actions = qs(box, '.contractChoices');
  const key = JSON.stringify([view.title, ...view.choices]);
  if (actions.dataset.options === key) return;
  actions.dataset.options = key;
  actions.replaceChildren();
  view.choices.forEach((label, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.choice = String(index);
    button.textContent = label;
    button.onclick = () => {
      if (!R?.mist || R.over || !box.contains(button)) return;
      chooseEvent(R, index);
      raidHud();
    };
    actions.appendChild(button);
  });
}

function packHud() {
  const button = byId('rpack');
  raidHide(button, !R.mist || R.over);
  if (!button.hidden) {
    const { weight, capacity, heavy } = loadInfo(R);
    raidSay(button, `🎒 ${weight}/${capacity}`);
    raidMark(button, 'title', t(heavy ? 'packui.heavy' : 'packui.title'));
    button.classList.toggle('heavy', heavy);
  }
  packDraw();
  raidMark(button, 'aria-expanded', String(packIsOpen()));
}
