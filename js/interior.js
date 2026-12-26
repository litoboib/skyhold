// Building interiors: walk inside a town building (ROOMS in data.js). The stick walks (js/stick.js);
// tap furniture to use it, tap a champion to chat with them or take control of them.
// Beside it: js/interiorroom.js (the room's size and furniture), js/interiorwalk.js (ways round it),
// js/interiortalk.js (talking), js/interiorbuild.js (Build mode) and js/interiordraw.js (2D).
import { t } from './text.js';
import { BLD } from './buildings.js';
import { ROOMS } from './roomtables.js';
import { S, save } from './core.js';
import { UI, behindSkip, fillPanel, qs, turnShown, windowOver } from './dom.js';
import { relLab, relV } from './relationships.js';
import { mood } from './lodge.js';
import { act } from './map.js';
import { freeChamps } from './wander.js';
import { t3Ensure, t3Safe } from './town3d.js';
import { gfxSkip } from './town3dgfx.js';
import { I3, i3Dispose, i3Want } from './inside3d.js';
import { i3Draw, i3Pick } from './inside3dframe.js';
import { draw } from './ui.js';
import { IW, IH, propUse, roomProps, roomPeople } from './interiorroom.js';
import { iSpot, iGo, furnitureFor, iWander } from './interiorwalk.js';
import { conversation } from './interiortalk.js';
import { roomSay } from './roomsay.js';
import { inDraw } from './interiordraw.js';
import { buildToggle, buildHtml, buildTap, buildAct } from './interiorbuild.js';
import { MAP_BUTTONS, ROOM_BUTTONS, WALK_BUTTONS, placeKey } from './buttons.js';
/** @type {any} */ // the room being walked, or null (its fields are not typed yet)
export let IN = null;

export function enterRoom(key) {
  const p = typeof key === 'number' ? S.plots[key] : null,
    k = p ? p.k : key,
    room = ROOMS[k];
  if (!room || UI.busy) return;
  t3Ensure();
  const name = p ? BLD[p.k].n : t(k === 'lodge' ? 'in.lodge' : 'map.guard');
  IN = {
    key,
    k,
    room: { ...room, props: roomProps(key) },
    name,
    men: [],
    sel: null,
    msg: '',
    t: 0,
    last: 0,
    you: /** @type {any} */ (null),
  };
  const ppl = roomPeople(key);
  // You walk in as a champion who is inside, or else one with free time (or yourself).
  let you = ppl[0] ? ppl[0].c : freeChamps()[0] || null;
  if (you && !ppl.some(o => o.c === you)) ppl.unshift({ c: you, r: 'visit' });
  ppl.forEach((o, i) => {
    const m = {
      atFurniture: '',
      c: o.c,
      r: o.r,
      x: IW / 2 + (i % 5) * 22 - 44,
      y: IH - 30 - Math.floor(i / 5) * 24,
      path: [],
      wait: 0.5 + Math.random() * 2,
    };
    if (o.r !== 'visit') {
      // Occupants are already at work when you come in.
      const ps = furnitureFor(o, IN.room.props);
      if (ps.length) {
        const s = iSpot(ps[i % ps.length], 1);
        m.atFurniture = ps[i % ps.length].n;
        m.x = s.x;
        m.y = s.y;
      }
    }
    IN.men.push(m);
  });
  IN.you = IN.men.find(m => m.c === you) || {
    c: null,
    r: 'visit',
    x: IW / 2,
    y: IH - 30,
    path: [],
    wait: 0,
  };
  if (!IN.you.c) IN.men.unshift(IN.you);
  IN.you.mine = true;
  IN.msg = you ? t('in.start', { name: you.name }) : t('in.alone');
  inOpen();
}
function inOpen() {
  let o = document.getElementById('inside');
  if (!o) {
    o = document.createElement('div');
    o.id = 'inside';
    o.innerHTML = `<div class="iwrap"><canvas id="icv" aria-label="${t('in.label')}"></canvas><div class="itop"><b id="iname"></b><span><button id="ibuild" aria-pressed="false">${t('in.build')}</button> <button id="ileave">${t('in.leave')}</button></span></div><div class="ipan" id="ipan" aria-live="polite"></div></div>`;
    document.body.appendChild(o);
    qs(o, '#ileave').onclick = inClose;
    qs(o, '#ibuild').onclick = buildToggle;
    const cv = qs(o, '#icv');
    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect(),
        v = IN && IN.vp;
      if (IN && I3 && I3.IN === IN && i3Want()) {
        const p = i3Pick(e.clientX - r.left, e.clientY - r.top);
        if (p) inTap(p.x, p.y);
        return;
      }
      if (!v) return;
      inTap((e.clientX - r.left - v.ox) / v.sc, (e.clientY - r.top - v.oy) / v.sc);
    });
    qs(o, '#ipan').addEventListener('click', e => {
      const tg = /** @type {Element} */ (e.target),
        f = /** @type {HTMLElement | null} */ (tg.closest('[data-if]'));
      if (f) return buildAct('pick', f.dataset.if);
      const b = /** @type {HTMLElement | null} */ (tg.closest('[data-ia]')),
        ia = b && b.dataset.ia;
      if (ia) ia[0] === 'b' ? buildAct(ia) : inAct(ia);
    });
  }
  o.hidden = false;
  qs(o, '#ibuild').classList.remove('on');
  qs(o, '#iname').textContent =
    (typeof IN.key === 'number' ? BLD[IN.k].e : IN.k === 'lodge' ? '🏠' : '🛡️') + ' ' + IN.name;
  inPanel();
  IN.raf = requestAnimationFrame(inLoop);
}
export function inClose() {
  const o = document.getElementById('inside');
  if (o) o.hidden = true;
  if (IN && IN.raf) cancelAnimationFrame(IN.raf);
  IN = null;
  i3Dispose();
  save();
  draw();
}
export function inTap(x, y) {
  if (!IN) return;
  if (IN.build) return buildTap(x, y);
  const you = IN.you,
    who = IN.men.find(m => m !== you && Math.hypot(m.x - x, m.y - y) < 20);
  if (who) {
    IN.sel = { m: who };
    iGo(you, { x: who.x + (you.x < who.x ? -26 : 26), y: who.y });
  } else {
    // (What is only for looks counts as the floor it stands on.)
    const q = IN.room.props.find(
      q => propUse(q) && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h,
    );
    if (q) {
      IN.sel = { q };
      iGo(you, iSpot(q));
    } else {
      // Empty floor: nothing to go to (the stick walks, js/stick.js); an open panel closes.
      IN.sel = null;
      IN.msg = '';
      inPanel();
      return;
    }
  }
  IN.arrive = !!IN.sel;
  IN.msg = '';
  IN.tap = { x, y, t: 0.5 };
  inPanel();
  if (IN.arrive && !you.path.length) {
    // Already there, or no way through: deal with it from here.
    IN.arrive = false;
    inReach();
  }
}
// What happens when you reach the thing you tapped.
function inReach() {
  const s = IN.sel;
  if (!s) return;
  if (s.q) {
    const q = s.q;
    IN.msg = `<b>${q.e} ${q.n}</b><br>${roomSay(q, IN.key)}`;
    if (q.rest || q.job || q.cook) {
      const action =
        q.cook || /table/i.test(q.n)
          ? 'Eat'
          : /bed|cot|couch/i.test(q.n)
            ? 'Sleep'
            : q.rest
              ? 'Sit'
              : 'Work';
      IN.msg += `<button class="cta" data-ia="pose${action}">${t('in.pose.' + action)}</button>`;
    }
    if (q.act === 'fallen') {
      const fl = (S.fallen || []).slice(-6).reverse();
      IN.msg += fl.length
        ? t('in.carved', { names: fl.map(f => f.n).join(', ') })
        : t('in.noNames');
    } else if (q.act)
      IN.msg += `<button class="cta" data-ia="${q.act}">${t({ openwk: 'walk.workers', openlg: 'walk.lodge', opendef: 'walk.defenses' }[q.act] || 'in.use')}</button>`;
  } else if (s.m) {
    const c = s.m.c,
      why = s.m.r ? t('in.why.' + s.m.r) : '',
      rel = IN.you.c && relLab(relV(IN.you.c.name, c.name));
    IN.msg = `<b>${c.name} ${'★'.repeat(c.star)}</b> · ${mood(c).e} ${mood(c).n}<br>${why}${rel ? ' ' + t('walk.with', { rel: rel.e + ' ' + rel.n, name: IN.you.c.name }) : ''}<div class="irow">${IN.you.c ? `<button class="cta" data-ia="chat">${t('walk.chat')}</button>` : ''}<button class="cta" data-ia="swap">${t('in.control', { name: c.name })}</button></div>`;
  }
  inPanel();
}
// A tap on one of the panel's buttons (data-ia), each answered by whoever put its name in
// ROOM_BUTTONS (js/buttons.js): a pose on the furniture picked first, then anything said to the
// person picked, then the rest.
function inAct(a) {
  const button = ROOM_BUTTONS.of(a);
  if (button?.note === 'thing' && IN.sel?.q) return button.go();
  const s = IN && IN.sel;
  if (s && s.m && IN.you.c && conversation(IN, a, 'ia')) inPanel();
  else if (button && button.note !== 'thing') button.go();
}
ROOM_BUTTONS.starting(
  'pose',
  pose => {
    IN.you.pose = pose;
    IN.msg = t('in.posing');
    return inPanel();
  },
  'thing',
);
// You are now the person picked.
ROOM_BUTTONS.on('swap', () => {
  const s = IN && IN.sel;
  if (!s || !s.m) return;
  IN.you.mine = false;
  if (!IN.you.c) IN.men = IN.men.filter(m => m !== IN.you);
  IN.you = s.m;
  s.m.mine = true;
  s.m.path = [];
  IN.sel = null;
  IN.msg = t('walk.youAre', { name: s.m.c.name });
  inPanel();
});
// Out of the room to the page of the building it is in.
ROOM_BUTTONS.on('openwk openlg opendef', (_, a) => {
  const key = IN.key;
  inClose();
  UI.msel = key;
  act(a);
  draw();
});
export function inPanel() {
  const el = document.getElementById('ipan');
  if (!el) return;
  const h = IN.build ? buildHtml() : IN.msg || '',
    // The furniture stays where the player slid it to.
    was = el.querySelector('.ifurs'),
    left = was?.scrollLeft || 0,
    top = was?.scrollTop || 0;
  fillPanel(el, h);
  el.querySelector('.ifurs')?.scrollTo(left, top);
}
/**
 * What the panel leaves free of a W x H view: how much it takes below, and at the right (where
 * the furniture stands on a phone held sideways, css/places.css).
 * @param {number} W @returns {{ bot: number, right: number }}
 */
export function inFree(W) {
  const pan = document.getElementById('ipan');
  if (!pan || pan.hidden) return { bot: 60, right: 0 };
  if (IN.build && pan.offsetLeft > W / 2) return { bot: 12, right: W - pan.offsetLeft };
  return { bot: Math.max(60, pan.offsetHeight + 20), right: 0 };
}
function inStep(dt) {
  IN.t += dt;
  IN.men.forEach(m => {
    if (m.say && (m.say.t -= dt) <= 0) m.say = null;
    if (!m.mine && IN.sel?.m === m) {
      m.mv = false;
      m.flip = IN.you.x < m.x;
      return;
    }
    if (m.path.length) {
      const n = m.path[0],
        dx = n.x - m.x,
        dy = n.y - m.y,
        d = Math.hypot(dx, dy),
        s = (m.mine ? 120 : 60) * dt;
      m.pose = null;
      m.mv = true;
      if (Math.abs(dx) > 1) m.flip = dx < 0;
      if (d <= s) {
        m.x = n.x;
        m.y = n.y;
        m.path.shift();
        if (!m.path.length) {
          m.wait = 3 + Math.random() * 6;
          if (m.mine && IN.arrive) {
            IN.arrive = false;
            inReach();
          }
        }
      } else {
        m.x += (dx / d) * s;
        m.y += (dy / d) * s;
      }
    } else {
      m.mv = false;
      if (!m.mine && (m.wait -= dt) <= 0) iWander(m);
    }
  });
  if (IN.tap) IN.tap.t -= dt;
}
function inLoop(t) {
  if (!IN) return;
  // Asked for first, so one bad frame cannot freeze the room.
  IN.raf = requestAnimationFrame(inLoop);
  if (turnShown() || (windowOver() ? behindSkip(t, IN.last) : gfxSkip(t, IN.last))) return;
  const dt = Math.min(0.05, IN.last ? (t - IN.last) / 1000 : 0);
  IN.last = t;
  inStep(dt);
  // In 3D when it can be (js/inside3d.js), else the flat room.
  if (!(i3Want() && t3Safe(i3Draw))) {
    i3Dispose();
    inDraw();
  }
}

// The ways in (js/buttons.js): Enter in a building's panel on the Map, and at its door in the town you walk.
MAP_BUTTONS.on('inside', () => {
  const k = UI.msel;
  UI.msel = null;
  UI.bk = null;
  draw();
  enterRoom(k);
  return false;
});
WALK_BUTTONS.on('in', v => enterRoom(placeKey(v)));
