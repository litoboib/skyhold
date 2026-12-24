// The battle screen (js/raid.js starts and ends battles): the map and its controls (tap to
// order, drag to look around, hold for a monster's card), the speed buttons, the party's
// portraits with their bars and badges along the bottom, and the HUD across the top.
import { t } from './text.js';
import { contractView, chooseEvent } from './contracts.js';
import { AILMENTS } from './monsters.js';
import { RAID, TRIP } from './dungeons.js';
import { byId, qs, tapRepeats, turnShown } from './dom.js';
import { famOf } from './combat.js';
import { bed, exhausted } from './camping.js';
import { raidCamp, raidDodge, dodgeTarget, dangerZones, raidStep, raidToast } from './raidfight.js';
import { raidPickAlly, raidSelHud, raidSelect, raidTap, raidWheelUnit } from './raidcontrol.js';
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
import { portrait } from './hero.js';
import { figPic, figReady } from './fig3d.js';
import { BUFF_ICON, HEAL_SKILLS } from './skills.js';
import { ICONS } from './icons.js';
import { miniBind, miniDraw, miniHtml, miniToggle } from './minimap.js';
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
import { loadInfo, fieldRecipes, craft } from './pack.js';
import { mistStatus, nightAt, span } from './mist.js';
import { trip, tripLeave, tripRun } from './trip.js';
import { worldNow } from './clock.js';
import { byItself } from './tripmind.js';
import { reportHtml, reportRead } from './tripview.js';

export function raidOpen() {
  let o = document.getElementById('raid');
  if (!o) {
    o = document.createElement('div');
    o.id = 'raid';
    o.innerHTML = `<div class="rwrap"><canvas id="rcv" aria-label="${t('raid.map')}"></canvas><div class="rtop" id="rtop"></div><div id="rcontract" hidden><div class="contractNote"><b></b><span></span></div><div class="contractChoices"></div></div>${miniHtml()}${infoHtml()}<div class="rparty" id="rparty"></div><div class="rmsg" id="rmsg" aria-live="polite"></div><div class="rsel" id="rsel" hidden></div><div class="rwheel" id="rwheel" hidden></div><div class="rbar"><div class="rspd" role="group" aria-label="${t('raid.speed')}">${[
      0, 1, 2, 4,
    ]
      .map(
        s =>
          `<button data-rs="${s}" ${s ? '' : `aria-label="${t('raid.pause')}"`}>${s ? s + '×' : '❚❚'}</button>`,
      )
      .join(
        '',
      )}</div><button id="rpack" aria-controls="rrecipes" aria-expanded="false" hidden></button><button id="rcamp" hidden></button><button id="rauto" hidden></button><button id="rdodge">Dodge</button><button id="rret">${t('raid.retreat')}</button></div><section id="rrecipes" hidden aria-labelledby="rpacktitle"><header><b id="rpacktitle">${t('packui.title')}</b><button type="button" aria-label="${t('packui.close')}">✕</button></header><div class="recipeList"></div><small role="status"></small></section><div class="rres" id="rres" hidden></div></div>`;
    document.body.appendChild(o);
    miniBind(o);
    infoBind(o);
    o.querySelectorAll('[data-rs]').forEach(
      b =>
        (b.onclick = () => {
          if (!R) return;
          R.speed = Number(b.dataset.rs);
          // In a dungeon the pause button also resumes (there is no 1× button there).
          if (R.ex)
            R.speed = R.speed || b.classList.contains('on') ? 1 : 0; // (paused: resume)
          else if (R.speed) {
            SET.bspeed = R.speed;
            saveSet();
          }
          raidHud();
        }),
    );
    const panel = qs(o, '#rrecipes');
    const togglePack = () => {
      if (!R?.mist || R.over) return;
      panel.hidden = !panel.hidden;
      if (!panel.hidden) {
        miniToggle(false);
        infoShow(null);
      }
      packHud();
    };
    qs(o, '#rpack').onclick = togglePack;
    qs(panel, 'header button').onclick = togglePack;
    panel.onkeydown = e => {
      if (e.key === 'Escape') togglePack();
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
    qs(o, '#rdodge').onclick = () => {
      raidDodge();
      raidHud();
    };
    qs(o, '#rret').onclick = () => {
      if (!R || R.over) return;
      // There is no leaving the Mist early: the button goes back to the town, not the party.
      if (R.mist) tripLeave();
      else if (R.won) raidFinish(true);
      else raidFinish(false, true);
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
      raidSelect(R.sel === u ? null : u);
    });
    const rsel = qs(o, '#rsel'),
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
    // The champion's panel and the button wheel. Press and hold (or hover with a mouse) an
    // ability to see its range on the ground.
    [rsel, qs(o, '#rwheel')].forEach(box => {
      box.addEventListener('pointerdown', e => {
        const b = /** @type {Element} */ (e.target).closest('[data-ra],[data-rb]');
        if (!R || !b) return;
        // (the event's own time, when the finger moved: a slow phone may hear of it much later)
        R.press = { t: e.timeStamp, mouse: e.pointerType === 'mouse' };
        if (R.pv && R.pv.pick) return; // an ally is being picked: the click decides
        preview(b);
        // An aimed ability (the tank's Sweeping Slash): hold, slide the thumb to turn the half
        // circle, let go to swing.
        if (R.pv && R.pv.ring.arc && b instanceof HTMLElement) {
          R.pv.aim = { x: e.clientX, y: e.clientY, id: b.dataset.ra || '' };
          b.setPointerCapture(e.pointerId);
        }
      });
      box.addEventListener('pointermove', e => {
        const a = R && R.pv && R.pv.aim;
        if (!a) return;
        const dx = e.clientX - a.x,
          dy = e.clientY - a.y;
        if (Math.hypot(dx, dy) > 12) R.pv.dir = Math.atan2(dy, dx);
      });
      box.addEventListener('pointerup', e => {
        const pv = R && R.pv,
          u = raidWheelUnit();
        if (!pv || !pv.aim || !u || pv.u !== u) return;
        const m = raidCast(u, pv.aim.id, pv.dir);
        R.aimed = { id: pv.aim.id, t: e.timeStamp };
        R.pv = null;
        if (e.target instanceof Element && e.target.hasPointerCapture(e.pointerId))
          e.target.releasePointerCapture(e.pointerId);
        if (m) raidToast(m);
        raidHud();
      });
      box.addEventListener('pointerover', e => {
        if (e.pointerType === 'mouse' && !(R && R.pv && (R.pv.aim || R.pv.pick)))
          preview(/** @type {Element} */ (e.target).closest('[data-ra],[data-rb]'));
      });
      const endPress = e => {
        if (R && R.pv && R.pv.aim && e.type === 'pointerout') return; // still aiming
        if (R && R.pv && R.pv.pick) return; // waiting for an ally to be picked
        if (R && (e.pointerType !== 'mouse' || e.type === 'pointerout')) R.pv = null;
      };
      ['pointerup', 'pointercancel', 'pointerout'].forEach(t => box.addEventListener(t, endPress));
      box.addEventListener('contextmenu', e => e.preventDefault());
      box.addEventListener('click', e => {
        const b = /** @type {Element} */ (e.target).closest('button'),
          u = raidWheelUnit();
        if (!b || !u) return;
        const d = b.dataset;
        // A long press on a touch screen only shows the range; a quick tap casts.
        const peek = R.press && !R.press.mouse && e.timeStamp - R.press.t > 400;
        R.press = null;
        // An aimed ability already swung when the thumb let go.
        const aimed = R.aimed && R.aimed.id === d.ra && e.timeStamp - R.aimed.t < 800;
        R.aimed = null;
        if (aimed || (peek && (d.ra || d.rb))) return;
        let m = '';
        if (R.pv && R.pv.pick && d.ra !== R.pv.pick) R.pv = null; // another button gives up
        if (d.rx === 'close') R.sel = null;
        else if (d.rx === 'auto') u.manual = !u.manual;
        else if (d.rx === 'free') u.order = null;
        else if (d.rx === 'stance') u.stance = u.stance === 'engage' ? 'hold' : 'engage';
        else if (d.rx === 'lead') {
          R.lead = u;
          u.home = null;
          R.sel = null;
          raidToast(t('raid.leads', { name: u.name }));
        } else if (d.rx === 'hit') m = raidHitNearest(u);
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
          } else m = raidCast(u, d.ra);
        } else if (d.rb) m = raidUseItem(u, +d.rb);
        if (m) raidToast(m);
        raidHud();
      });
    });
  }
  byId('rrecipes').hidden = true;
  o.classList.toggle('mistRun', !!R.mist);
  o.hidden = false;
  byId('rres').hidden = true;
  if ((R.ex || R.mode === 'defense') && !R.auto) t3Ensure();
  // Each battle starts with the mini-map closed.
  miniToggle(false);
  infoShow(null);
  const partyBox = byId('rparty');
  partyBox.dataset.sig = '';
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
    else if (trip()) tripRun(true);
    // Read back at most one portrait before submitting more 3D work. Leave
    // the opening frames free for the map and controls, even if art loads late.
    if (openingFrames > 0) openingFrames--;
    else nextFace(partyBox);
    // In 3D when it can be (js/delve3d.js), else the flat map.
    if (!(d3Want() && t3Safe(d3Draw))) {
      if (D3 && T3 && T3.ren.domElement.parentNode === o.querySelector('.rwrap'))
        T3.ren.domElement.remove();
      raidDraw();
    }
    R.hudT -= dt;
    if (R.hudT <= 0) {
      raidHud();
      R.hudT = 0.1;
    }
  };
  R.raf = requestAnimationFrame(loop);
}
// Keep the original buttons, badges and any custom pictures in place.
function nextFace(/** @type {HTMLElement} */ box) {
  const i = Number(box.dataset.nextFace);
  if (!R || !R.units[i] || !figReady()) return;
  box.dataset.nextFace = String(i + 1);
  const por = box.children[i]?.querySelector('.por');
  if (!por || por.querySelector(':scope > img')) return;
  const url = figPic(R.units[i].c);
  if (!url) return;
  const face = document.createElement('i');
  face.className = 'pfc';
  face.style.backgroundImage = 'url(' + url + ')';
  por.prepend(face);
}
// Battle states shown under a champion's name (others show nothing).
const STATES = [
  'hold',
  'peel',
  'fight',
  'retreat',
  'kite',
  'back',
  'cast',
  'move',
  'holdpos',
  'attack',
  'lead',
  'shoot',
];
// The party along the bottom: each champion's round portrait with their stars underneath, then
// health and mana bars. Built once per battle and then only updated, so a tap is never lost to
// a redraw halfway through it (and once more when the 3D art arrives, for their faces).
function partyHud() {
  if (!R) return;
  const box = byId('rparty'),
    ready = figReady(),
    sig =
      R.units.map(u => u.name).join('|') +
      (R.mist && !R.mist.short ? '|fed' : '') +
      (ready ? '|faces' : '');
  if (box.dataset.sig !== sig) {
    box.dataset.sig = sig;
    box.dataset.nextFace = ready ? '0' : '-1';
    box.innerHTML = R.units
      .map(
        (u, i) =>
          `<div class="rpm" data-ru="${i}" role="button">${portrait(u.c, true).replace('<i class="pob"', '<i class="phot" hidden><img alt=""><b></b></i><i class="pail" hidden><img alt=""><b></b></i><i class="pob"')}<i class="rhp"><i></i></i><i class="rmp"><i></i></i>${R.mist && !R.mist.short ? '<i class="rfed"><i></i></i>' : ''}<i class="rcast"><i></i></i></div>`,
      )
      .join('');
    // The skills panel opens just above the row, however many rows it takes.
    qs(byId('raid'), '.rwrap').style.setProperty('--rpartyh', box.offsetHeight + 'px');
  }
  R.units.forEach((u, i) => {
    const el = /** @type {HTMLElement} */ (box.children[i]),
      state = u.dead
        ? t('raid.state.fallen')
        : u.tag
          ? u.tag
          : !STATES.includes(u.state)
            ? ''
            : t(
                'raid.state.' +
                  ((u.state === 'back' || u.state === 'shoot') && u.beh === 'healer'
                    ? 'heal'
                    : u.state),
              ),
      title = state ? t('raid.unit', { name: u.name, state }) : u.name,
      cast = qs(el, '.rcast');
    el.classList.toggle('dead', !!u.dead);
    el.classList.toggle('sel', R.sel === u);
    // The one leading the party shows footprints on their portrait.
    el.classList.toggle('lead', R.lead === u && R.ex && !R.auto && !u.dead);
    if (el.title !== title) {
      el.title = title;
      el.setAttribute('aria-label', title);
    }
    qs(el, '.rhp > i').style.width = (100 * u.hp) / u.max + '%';
    qs(el, '.rmp > i').style.width = (100 * u.mp) / u.mmax + '%';
    // In the Mist, how well fed they are: it only falls once meals are missed.
    const fed = /** @type {HTMLElement | null} */ (el.querySelector('.rfed > i'));
    if (fed) fed.style.width = (u.hunger ?? 100) + '%';
    // Badges on the portrait: on the right, what helps them (green): heals over time, the
    // enhancers' party skills, a Vigor shield, Shield Wall; on the left, ailments hurting them
    // (red). Each shows a count when there are several.
    /** @type {Badge[]} */
    const good = [],
      /** @type {Badge[]} */
      bad = [],
      timed = (/** @type {string} */ n, /** @type {number} */ left, /** @type {string} */ icon) =>
        good.push({ left, title: t('raid.hot', { spell: n, s: Math.ceil(left) }), icon });
    if (!u.dead) {
      (u.hots || []).forEach(h =>
        timed(HEAL_SKILLS[h.id].n, h.left, ICONS.buffs[HEAL_SKILLS[h.id].buff || 'heal-over-time']),
      );
      for (const k in R.buff)
        if (R.buff[k] > 0 && BUFF_ICON[k]) timed(k, R.buff[k], ICONS.buffs[BUFF_ICON[k]]);
      if (u.wall > 0) timed(t('raid.tag.shieldWall'), u.wall, ICONS.buffs[BUFF_ICON.wall]);
      if (u.bubT > 0)
        good.push({
          left: u.bubT,
          title: t('raid.bubbleLeft', { n: Math.ceil(u.bub || 0), s: Math.ceil(u.bubT) }),
          icon: ICONS.buffs[BUFF_ICON.Vigor],
        });
      if (u.sh > 0)
        good.push({
          left: Infinity,
          title: t('raid.shieldLeft', { n: Math.ceil(u.sh) }),
          icon: ICONS.buffs[BUFF_ICON.Vigor],
        });
      (u.ails || []).forEach(a => {
        const A = AILMENTS[a.id];
        bad.push({
          left: a.left,
          title: t('raid.hot', { spell: A.n, s: Math.ceil(a.left) }),
          icon: (A.kind === 'curse' ? ICONS.curses : ICONS.debuffs)[A.icon],
        });
      });
    }
    raidBadge(qs(el, '.phot'), good);
    raidBadge(qs(el, '.pail'), bad);
    cast.hidden = !u.cast;
    if (u.cast) qs(cast, 'i').style.width = 100 * (1 - u.cast.left / u.cast.full) + '%';
  });
}
// One badge on a portrait: hidden with nothing in list; otherwise the icon of the timed one with
// the longest left to run (else an untimed one, such as a shield), a count for more than one, and
// a flash once all have under 3 seconds left.
/** @typedef {{ left: number, title: string, icon: string }} Badge */
/** @param {HTMLElement} b @param {Badge[]} list */
function raidBadge(b, list) {
  b.hidden = !list.length;
  b.classList.toggle('ending', !!list.length && list.every(x => x.left < 3));
  const tl = list.map(x => x.title).join(', ');
  if (b.title === tl) return;
  b.title = tl;
  const timed = list.filter(x => x.left < Infinity),
    last = (timed.length ? timed : list).reduce(
      (/** @type {Badge | null} */ a, x) => (a && a.left >= x.left ? a : x),
      null,
    ),
    img = /** @type {HTMLImageElement} */ (qs(b, 'img')),
    src = last ? last.icon : '';
  if (src && img.getAttribute('src') !== src) img.src = src;
  qs(b, 'b').textContent = list.length > 1 ? String(list.length) : '';
}
export function raidHud(full) {
  if (!R) return;
  const g = byId;
  const left = R.gobs.length - R.killed,
    fr = R.map.camps.filter(k => k.freed).length;
  const fx = Object.keys(R.buff)
    .filter(k => R.buff[k] > 0)
    .concat(Object.keys(R.debuff).filter(k => R.debuff[k] > 0));
  const mi = famOf(R.mon).e;
  g('rtop').innerHTML = R.mist
    ? mistHud(R)
    : R.mode === 'defense'
      ? `<b>${t('raid.hud.break')}</b><span title="${t('raid.hud.coming', { mon: R.mon })}">${mi} ${R.gobs.filter(x => !x.dead).length}/${R.gobs.length}</span><span title="${t('raid.hud.broke')}">🏚️ ${R.breached}</span><span title="${t('raid.hud.waves')}">🌊 ${fr}/${R.map.camps.length}</span>${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`
      : R.mode === 'raid'
        ? `<b>${t('raid.hud.town', { level: R.LS })}</b><span>👺 ${left}/${R.gobs.length}</span><span title="${t('raid.hud.districts')}">🚩 ${fr}/${R.map.camps.length}</span>${R.map.chests && R.map.chests.length ? `<span title="${t('raid.hud.chests')}">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}`
        : `<b>${t('raid.hud.level', { level: R.LS })}${R.bn ? ' ⚠️' : ''}</b><span title="${t('raid.hud.left', { mon: R.mon })}">${mi} ${left}/${R.gobs.length}</span><span title="${t('raid.hud.rooms')}">🚪 ${R.map.camps.filter(k => k.freed && !k.side).length}/${R.map.camps.filter(k => !k.side).length}</span>${R.map.chests && R.map.chests.length ? `<span title="${t('raid.hud.chests')}">🧰 ${R.map.chests.filter(c => c.open).length}/${R.map.chests.length}</span>` : ''}${fx.length ? `<span class="rlv">✨ ${fx.join(', ')}</span>` : ''}`;
  packHud();
  contractHud();
  partyHud();
  miniDraw();
  infoDraw();
  g('rmsg').classList.toggle('town-notice', R.mode === 'raid');
  g('rmsg').textContent = R.msgT > 0 ? R.msg : '';
  g('rmsg').classList.toggle('on', R.msgT > 0);
  document.querySelectorAll('[data-rs]').forEach(b => {
    const s = Number(b.dataset.rs);
    b.classList.toggle('on', s === R.speed);
    // Dungeons keep only the pause button, which resumes too (normal speed, never 2× or 4×).
    b.hidden = !!R.ex && s > 0;
    if (!s) {
      const play = !!R.ex && !R.speed;
      b.textContent = play ? '▶' : '❚❚';
      b.setAttribute('aria-label', t(play ? 'raid.resume' : 'raid.pause'));
    }
  });
  const camp = g('rcamp'),
    m = R.mist;
  camp.hidden = !m;
  g('raid').dataset.weather = m?.weather || 'Clear';
  g('raid').classList.toggle('weatherPaused', !R.speed || R.over);
  g('raid').classList.toggle('mistNight', !!m && nightAt(R));
  g('raid').classList.toggle('litCamp', !!m && !!(m.lantern || m.sleepUntil));
  if (m) {
    camp.textContent = m.sleepUntil
      ? t('raid.mist.wake', { left: span((m.sleepUntil - R.t) / m.hour) })
      : t('raid.mist.camp', { n: m.kits || 0 });
    camp.disabled = R.over || !R.speed || (!m.sleepUntil && !m.kits && !bed(R));
    camp.title = t('raid.mist.campTip', { n: TRIP.sleep });
    camp.classList.toggle('on', !!m.sleepUntil);
  }
  const auto = g('rauto');
  auto.hidden = !m;
  if (m) {
    auto.textContent = t(m.auto ? 'trip.auto' : 'trip.byHand');
    auto.title = t('trip.autoTip');
    auto.disabled = R.over;
    auto.classList.toggle('on', !!m.auto);
    auto.setAttribute('aria-pressed', String(!!m.auto));
  }
  const dodge = g('rdodge');
  dodge.hidden = !R.ex || R.auto;
  if (!dodge.hidden) {
    const target = dodgeTarget(),
      wait = Math.ceil((target?.readyStep || 0) - R.t);
    dodge.disabled = R.over || !R.speed || wait > 0 || !target;
    dodge.textContent = wait > 0 ? '↝ ' + wait + 's' : 'Dodge';
    dodge.classList.toggle('urgent', dangerZones().length > 0);
    dodge.title = 'Dodge · ' + (target?.name || '');
  }
  g('rret').disabled = R.over;
  g('rret').textContent = t(
    m
      ? 'trip.toTown'
      : R.mode === 'defense'
        ? 'raid.fallBack'
        : R.won
          ? 'raid.leave'
          : 'raid.retreat',
  );
  g('rret').title = m ? t('trip.toTownTip') : '';
  g('rret').classList.toggle('on', !!R.won);
  raidSelHud();
  if (R.brief && full && !R.over) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${t('raid.broke')}</h2><p>${R.brief}</p><p class="syp">${t('raid.paused')}</p><button class="pb" id="rgo">${t('raid.defend')}</button>`;
    g('rgo').onclick = () => {
      R.brief = '';
      g('rres').hidden = true;
      R.speed = R0speed();
      raidHud();
    };
  }
  if (R.over && full && m) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      reportHtml() + `<button class="pb" id="rdone">${t('raid.end.return')}</button>`;
    g('rdone').onclick = () => {
      reportRead();
      raidClose();
    };
  } else if (R.over && full) {
    g('rres').hidden = false;
    g('rres').innerHTML =
      `<h2>${t(R.mode === 'defense' ? (R.breached ? 'raid.end.hit' : 'raid.end.defended') : R.won ? (R.mode === 'raid' ? 'raid.end.liberated' : 'raid.end.victory') : R.retreated ? 'raid.retreat' : 'raid.end.defeat')}</h2><p>${R.result}</p><button class="pb" id="rdone">${t('raid.end.return')}</button>`;
    g('rdone').onclick = raidClose;
  }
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
  box.hidden = !view;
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

const recipeIcons = { kits: '⛺', mend: '🔨', torch: '🏮', dropWood: '🪵', dropStone: '🪨' };
function packHud() {
  const button = byId('rpack'),
    panel = byId('rrecipes');
  button.hidden = !R.mist || R.over;
  if (button.hidden) {
    panel.hidden = true;
    return;
  }
  const { weight, capacity, heavy } = loadInfo(R);
  button.textContent = `🎒 ${weight}/${capacity}`;
  button.title = t(heavy ? 'packui.heavy' : 'packui.title');
  button.classList.toggle('heavy', heavy);
  button.classList.toggle('on', !panel.hidden);
  button.setAttribute('aria-expanded', String(!panel.hidden));
  if (panel.hidden) return;
  const hint = qs(panel, 'small');
  const message = !R.speed
    ? t('packui.paused')
    : R.msgT > 0
      ? R.msg
      : t(heavy ? 'packui.heavy' : 'packui.live');
  if (hint.textContent !== message) hint.textContent = message;
  // Retain the same touch targets and scroll position while weight and availability change.
  const list = qs(panel, '.recipeList');
  const recipes = fieldRecipes(R);
  recipes.forEach(({ id, label, cost, enabled }, i) => {
    let row = /** @type {HTMLButtonElement} */ (list.children[i]);
    if (!row || row.dataset.craft !== id) {
      const next = document.createElement('button');
      next.type = 'button';
      next.dataset.craft = id;
      next.innerHTML = '<b></b><span></span>';
      next.onclick = () => {
        if (!R?.mist || R.over || !R.speed || panel.hidden) return;
        raidToast(craft(R, id));
        raidHud();
      };
      if (row) row.replaceWith(next);
      else list.appendChild(next);
      row = next;
    }
    const name = qs(row, 'b'),
      price = qs(row, 'span');
    const title = (recipeIcons[id] || '⚒') + ' ' + label;
    if (name.textContent !== title) name.textContent = title;
    if (price.textContent !== cost) price.textContent = cost;
    row.disabled = !enabled || !R.speed;
  });
  while (list.children.length > recipes.length) list.lastElementChild?.remove();
}
