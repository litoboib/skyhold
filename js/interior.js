import { townMeal, ambition, townAction, ledger } from './hold.js';
// Building interiors: walk inside a town building (ROOMS in data.js). The stick walks (js/stick.js);
// tap furniture to use it, tap a champion to chat with them or take control of them.
import { wxNow } from './weather.js';
import { t } from './text.js';
import { RI, SKINS } from './champions.js';
import { BLD, FURNITURE, FURN_TILE, JOB, ROOMS } from './buildings.js';
import { RESI, ROOMTALK } from './life.js';
import { S, afford, allC, have, save, vpick } from './core.js';
import { spend } from './money.js';
import { UI, byId, ctx2d, fillPanel, fitCanvas, qs } from './dom.js';
import { recall, remember, clash, relAdd, relLab, relV, rk } from './relationships.js';
import { mood, wishes } from './lodge.js';
import { RCOL } from './raid.js';
import { act } from './map.js';
import { emit } from './hooks.js';
import { atSpot, freeChamps } from './wander.js';
import { isOut } from './wildgate.js';
import { gfxSkip, t3Ensure, t3Safe } from './town3d.js';
import { I3, i3Dispose, i3Want } from './inside3d.js';
import { i3Draw, i3Pick } from './inside3dframe.js';
import { draw } from './ui.js';
import { worldNow } from './clock.js';

export const IW = 360,
  IH = 480,
  IWALL = 100,
  IG = 20; // path grid cell
/** @type {any} */ // the room being walked, or null (its fields are not typed yet)
export let IN = null;
// A room's furniture: its built-in pieces plus any the player has placed (S.decor, keyed by
// plot index or 'lodge'/'guard'). Placing furniture is planned; the hook is ready.
const roomProps = key => {
  const p = typeof key === 'number' ? S.plots[key] : null;
  return ROOMS[p ? p.k : key].props.concat(((S.decor || {})[key] || []).map(decorProp));
};
// A placed piece { f, x, y } as a prop the room can draw and walk around.
const decorProp = d => {
  const F = FURNITURE[d.f];
  return { ...F, x: d.x, y: d.y, w: F.w * FURN_TILE, h: F.h * FURN_TILE, decor: d };
};

// Who is inside building `key` right now, and what they are there for.
function roomPeople(key) {
  const by = n => allC().find(c => c.name === n),
    out = [],
    add = (c, r) => c && !out.some(o => o.c === c) && out.push({ c, r });
  const p = typeof key === 'number' ? S.plots[key] : null,
    k = p ? p.k : key;
  if (p && JOB[p.k]) (p.w || []).forEach(n => add(by(n), 'job'));
  if (k === 'barracks' && !UI.busy)
    (S.champs || []).filter(c => !isOut(c.name)).forEach(c => add(c, 'job'));
  if (k === 'watch') (S.def?.guards || []).filter(g => g.pat).forEach(g => add(by(g.n), 'job'));
  if (k === 'guard') (S.def?.guards || []).filter(g => !g.pat).forEach(g => add(by(g.n), 'job'));
  if (k === 'memorial')
    allC()
      .filter(c => c.grief && !UI.busy && !isOut(c.name))
      .forEach(c => add(c, 'rest'));
  if (k === 'lodge') {
    (S.lodge?.chefs || []).filter(Boolean).forEach(n => add(by(n), 'cook'));
    atSpot('lodge').forEach(c => add(c, 'rest'));
  }
  return out;
}
// Where a champion stands to use prop q: just below it, or on it when it can be walked over.
const iSpot = (q, spread) => {
  const x = q.x + q.w / 2 + (spread ? (Math.random() - 0.5) * Math.max(0, q.w - 24) : 0);
  return q.solid === false ? { x, y: q.y + q.h / 2 } : { x, y: Math.min(IH - 16, q.y + q.h + 16) };
};
export function iBlocked(x, y) {
  if (x < 14 || x > IW - 14 || y < IWALL || y > IH - 8) return true;
  return IN.room.props.some(
    q =>
      q.solid !== false && x > q.x - 10 && x < q.x + q.w + 10 && y > q.y - 8 && y < q.y + q.h + 8,
  );
}
// Grid path from a to b around furniture (breadth-first); a list of points to walk through.
function iPath(a, b) {
  const cw = Math.floor(IW / IG),
    ch = Math.floor(IH / IG),
    cell = (x, y) => [
      Math.max(0, Math.min(cw - 1, Math.floor(x / IG))),
      Math.max(0, Math.min(ch - 1, Math.floor(y / IG))),
    ],
    free = (i, j) => !iBlocked(i * IG + IG / 2, j * IG + IG / 2);
  const [si, sj] = cell(a.x, a.y);
  let [ti, tj] = cell(b.x, b.y);
  if (!free(ti, tj)) {
    // Walk to the nearest free cell instead.
    /** @type {number[] | null} */
    let best = null;
    for (let r = 1; r < 6 && !best; r++)
      for (let di = -r; di <= r; di++)
        for (let dj = -r; dj <= r; dj++)
          if (!best && free(ti + di, tj + dj) && ti + di >= 0 && tj + dj >= 0)
            best = [ti + di, tj + dj];
    if (!best) return [];
    [ti, tj] = best;
  }
  const prev = new Map(),
    key = (i, j) => i * 100 + j,
    q = [[si, sj]];
  prev.set(key(si, sj), null);
  while (q.length) {
    const [i, j] = /** @type {number[]} */ (q.shift());
    if (i === ti && j === tj) break;
    for (const [di, dj] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const ni = i + di,
        nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= cw || nj >= ch || prev.has(key(ni, nj)) || !free(ni, nj))
        continue;
      if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue; // no corner cutting
      prev.set(key(ni, nj), [i, j]);
      q.push([ni, nj]);
    }
  }
  if (!prev.has(key(ti, tj))) return [];
  const pts = [];
  for (let c = [ti, tj]; c; c = prev.get(key(c[0], c[1])))
    pts.unshift({ x: c[0] * IG + IG / 2, y: c[1] * IG + IG / 2 });
  pts.shift();
  if (pts.length && !iBlocked(b.x, b.y)) pts[pts.length - 1] = { x: b.x, y: b.y };
  return pts;
}
function iGo(m, pt) {
  m.path = iPath(m, pt);
  m.wait = 0;
}
// Picks the next place an occupant heads for, by why they are here.
function furnitureFor(m, props) {
  const choices = props.filter(q => q[m.r]);
  if (m.r !== 'rest') return choices;
  const activity = m.c?.life?.activity;
  const preferred = props.filter(q =>
    activity === 'Eating'
      ? /table/i.test(q.n)
      : activity === 'Sleeping' || activity === 'Resting'
        ? /cot|bed|couch/i.test(q.n)
        : false,
  );
  return preferred.length ? preferred : choices;
}
function iWander(m) {
  const ps = furnitureFor(m, IN.room.props),
    q = ps.length && Math.random() < 0.8 ? vpick(ps) : null;
  let pt = q ? iSpot(q, 1) : null;
  m.atFurniture = pt ? q.n : null;
  for (let t = 0; !pt && t < 20; t++) {
    const x = 30 + Math.random() * (IW - 60),
      y = IWALL + 20 + Math.random() * (IH - IWALL - 60);
    if (!iBlocked(x, y)) pt = { x, y };
  }
  if (pt) iGo(m, pt);
}
export function enterRoom(key) {
  const p = typeof key === 'number' ? S.plots[key] : null,
    k = p ? p.k : key,
    room = ROOMS[k];
  if (!room || UI.busy) return;
  t3Ensure();
  const name = p ? BLD[p.k].n : t(k === 'lodge' ? 'in.lodge' : 'in.guard');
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
    const q = IN.room.props.find(q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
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
    IN.msg = `<b>${q.e} ${q.n}</b><br>${q.say || ''}`;
    if (q.rest || q.job || q.cook) {
      const action =
        q.cook || /table/i.test(q.n)
          ? 'Eat'
          : /bed|cot|couch/i.test(q.n)
            ? 'Sleep'
            : q.rest
              ? 'Sit'
              : 'Work';
      IN.msg += `<button class="cta" data-ia="pose${action}">${action}</button>`;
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
// One conversation follows the same rules in the streets and inside buildings.
export function conversation(scene, action, attr) {
  if (
    !['chat', 'plans', 'feel', 'meal', 'bye', 'recall', 'askquest', 'promise', 'rumor'].includes(
      action,
    )
  )
    return false;
  const m = scene.sel.m,
    c = m.c,
    hero = scene.you.c;
  if (action === 'bye' || !allC().includes(c) || c === hero) {
    scene.sel = null;
    scene.msg = '';
    return true;
  }
  const now = new Date(worldNow());
  const day = now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
  const key = rk(hero.name, c.name);
  scene.chats = scene.chats || {};
  let line = '',
    note = '',
    icon = '💬';
  const history = c.memories || [];
  const life = c.life || {};
  const esc = value =>
    String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  if (action === 'askquest') {
    const q = ambition(c);
    line = esc(q.past + ' ' + q.goal + '.');
    note = life.quest
      ? life.quest.done
        ? 'Ready in the Town Journal'
        : 'In progress'
      : 'Will you help?';
  } else if (action === 'promise') {
    line = esc(townAction('accept', c));
    save();
  } else if (action === 'rumor') {
    line = esc(
      life.rumor || ledger().news[0]?.line || 'The old well is where I go to hear the news.',
    );
  } else if (action === 'recall') {
    if (!history.length) return true;
    const index = (scene.sel.cursor || 0) % history.length;
    scene.sel.cursor = index + 1;
    line = recall(history[index]);
    note = t('soc.position', { index: index + 1, count: history.length });
    icon = '📖';
  } else if (action === 'chat') {
    const bad = clash(hero, c);
    const shared = history.find(m => m.who === hero.name);
    const voice = t('soc.voice.' + c.pers);
    if (c.grief) line = recall({ kind: 'grief', who: c.grief.n });
    else if (c.missedRuns === 3) line = t('soc.recall.wait');
    else if (shared && !scene.chats[key]) line = recall(shared);
    else if (!bad && !scene.chats[key] && !voice.startsWith('soc.voice.')) line = voice;
    else line = vpick(bad ? ROOMTALK.clash : ROOMTALK.warm);
    if (bad) icon = '😤';
    if (!scene.chats[key]) {
      scene.chats[key] = 1;
      relAdd(hero.name, c.name, bad ? -1 : 1.5);
      c.hap = Math.max(0, Math.min(100, (c.hap ?? 50) + (bad ? -1 : 1)));
      note = t(bad ? 'walk.clash' : 'walk.closer');
      if (!bad && !life.quest && ledger().rep >= 3)
        note += ' I trust you. Ask me about my personal quest.';
      save();
    }
  } else if (action === 'plans') {
    const weather = wxNow();
    if (m.r === 'wander') note = weather.w.e + ' ' + weather.w.n;
    line = t('walk.plans.' + (m.r === 'wander' || !m.r ? weather.phase : m.r), {
      weather: weather.w.n,
    });
  } else if (action === 'feel') {
    const h = c.hap ?? 50,
      bond = relV(hero.name, c.name);
    icon = mood(c).e;
    line = t(
      'walk.feel.' +
        (h < 25
          ? 'low'
          : h < 50
            ? 'tired'
            : bond <= -30
              ? 'cold'
              : bond >= 30
                ? 'friend'
                : h >= 80
                  ? 'high'
                  : 'fine'),
      { name: hero.name },
    );
    note = mood(c).n + ' · ' + relLab(bond).n;
  } else {
    if (c.mealDay >= day) line = t('walk.fed');
    else if (!(S.res.food >= 2)) line = t('walk.short');
    else {
      S.res.food -= 2;
      c.mealDay = day;
      townMeal(hero, c);
      remember(c, { kind: 'meal', who: hero.name });
      remember(hero, { kind: 'meal', who: c.name });
      const before = c.hap ?? 50;
      c.hap = Math.min(100, before + 5);
      const old = relV(hero.name, c.name);
      relAdd(hero.name, c.name, 2);
      save();
      icon = '🥖';
      line = t('walk.thanks', { name: hero.name });
      note = t('walk.gain', {
        happy: Math.round(c.hap - before),
        bond: Math.round(relV(hero.name, c.name) - old),
      });
    }
  }
  m.say = { s: icon, t: 2.5 };
  scene.you.say = { s: '💬', t: 2.5 };
  const button = (k, label) => `<button class="cta" data-${attr}="${k}">${t(label)}</button>`;
  const acts = `${button('plans', 'walk.ask')}${button('feel', 'walk.check')}${c.mealDay >= day ? '<small>' + t('walk.fed') + '</small>' : button('meal', 'walk.meal')}${c.memories?.length ? button('recall', 'soc.memories') : ''}${action === 'askquest' && !life.quest ? button('promise', 'walk.promise') : button('askquest', 'walk.quest')}${button('rumor', 'walk.rumor')}${button('bye', 'walk.bye')}`;
  scene.msg = `<b>${c.name}</b> “${line}”${note ? '<br><small>' + note + '</small>' : ''}<div class="talk-options">${acts}</div>`;
  scene.talk = { msg: scene.msg, c, line, note, acts }; // (the streets' own look: js/talkbox.js)
  return true;
}
function inAct(a) {
  if (a.startsWith('pose') && IN.sel?.q) {
    IN.you.pose = a.slice(4);
    IN.msg = IN.you.pose + ' · Move to finish';
    return inPanel();
  }
  const s = IN && IN.sel;
  if (s && s.m && IN.you.c && conversation(IN, a, 'ia')) {
    inPanel();
  } else if (a === 'swap' && s && s.m) {
    IN.you.mine = false;
    if (!IN.you.c) IN.men = IN.men.filter(m => m !== IN.you);
    IN.you = s.m;
    s.m.mine = true;
    s.m.path = [];
    IN.sel = null;
    IN.msg = t('walk.youAre', { name: s.m.c.name });
    inPanel();
  } else if (a === 'openwk' || a === 'openlg' || a === 'opendef') {
    const key = IN.key;
    inClose();
    UI.msel = key;
    act(a);
    draw();
  }
}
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
 * the furniture stands on a phone held sideways, css/last.css).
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
      if (m.mine && (m.step = (m.step || 0) - dt) <= 0) {
        emit('sound', 'woodStep');
        m.step = 0.27;
      }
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
  if (gfxSkip(t, IN.last)) return;
  const dt = Math.min(0.05, IN.last ? (t - IN.last) / 1000 : 0);
  IN.last = t;
  inStep(dt);
  // In 3D when it can be (js/inside3d.js), else the flat room.
  if (!(i3Want() && t3Safe(i3Draw))) {
    i3Dispose();
    inDraw();
  }
}
function inDraw() {
  const cv = document.getElementById('icv');
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  fitCanvas(/** @type {HTMLCanvasElement} */ (cv), W, H, dpr);
  const { bot, right } = inFree(W),
    sc = Math.min((W - right) / IW, (H - 56 - bot) / IH),
    ox = (W - right - IW * sc) / 2,
    oy = 56 + (H - 56 - bot - IH * sc) / 2;
  IN.vp = { sc, ox, oy };
  const g = ctx2d(cv),
    R0 = IN.room;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#15110e';
  g.fillRect(0, 0, W, H);
  g.setTransform(dpr * sc, 0, 0, dpr * sc, dpr * ox, dpr * oy);
  // Floor planks, walls and door.
  g.fillStyle = R0.floor;
  g.fillRect(0, 0, IW, IH);
  g.strokeStyle = 'rgba(0,0,0,.12)';
  g.lineWidth = 1;
  for (let y = IWALL; y < IH; y += 24) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(IW, y);
    g.stroke();
    for (let x = ((y / 24) % 2) * 45; x < IW; x += 90) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x, y + 24);
      g.stroke();
    }
  }
  g.fillStyle = R0.wall;
  g.fillRect(0, 0, IW, IWALL - 10);
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.fillRect(0, IWALL - 10, IW, 10);
  g.fillStyle = 'rgba(255,240,200,.18)';
  [60, IW - 100].forEach(x => g.fillRect(x, 18, 40, 30));
  g.fillStyle = '#2a1d14';
  g.fillRect(IW / 2 - 30, IH - 6, 60, 6);
  g.fillStyle = '#7a3a2a';
  g.fillRect(IW / 2 - 34, IH - 26, 68, 18);
  // Furniture.
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  R0.props.forEach(q => {
    g.fillStyle = q.c || '#8a6648';
    g.globalAlpha = q.solid === false ? 0.45 : 1;
    rrect(g, q.x, q.y, q.w, q.h, 8);
    g.fill();
    g.globalAlpha = 1;
    if (q.solid === false && q.decor) {
      // A rug: a woven border.
      g.strokeStyle = 'rgba(255,230,180,.5)';
      g.lineWidth = 2;
      rrect(g, q.x + 6, q.y + 6, q.w - 12, q.h - 12, 5);
      g.stroke();
    }
    if (q.solid !== false) {
      g.fillStyle = 'rgba(0,0,0,.18)';
      g.fillRect(q.x + 4, q.y + q.h, q.w - 8, 5);
    }
    g.fillStyle = '#f3e9d6';
    g.font = Math.round(Math.min(34, Math.min(q.w, q.h) * 0.7)) + 'px ' + EMOJI_FONT;
    g.fillText(q.e, q.x + q.w / 2, q.y + q.h / 2 + 1);
    if (IN.sel && IN.sel.q === q) {
      g.strokeStyle = '#ffd34d';
      g.lineWidth = 2;
      rrect(g, q.x - 2, q.y - 2, q.w + 4, q.h + 4, 9);
      g.stroke();
    }
  });
  drawGrid(g);
  // Champions, back to front.
  [...IN.men]
    .sort((a, b) => a.y - b.y)
    .forEach(m => {
      const bob = m.mv ? Math.abs(Math.sin(IN.t * 12)) * 3 : Math.sin(IN.t * 2 + m.x) * 0.8,
        c = m.c,
        col = c ? RCOL[c.role] : '#c9bda8';
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.beginPath();
      g.ellipse(m.x, m.y + 12, 11, 4, 0, 0, 7);
      g.fill();
      g.fillStyle = col;
      g.beginPath();
      g.arc(m.x, m.y - bob, 13, 0, 7);
      g.fill();
      if (m.mine || (IN.sel && IN.sel.m === m)) {
        g.strokeStyle = m.mine ? '#ffd34d' : '#fff';
        g.lineWidth = 2.5;
        g.stroke();
      }
      g.save();
      g.translate(m.x, m.y - bob);
      if (m.flip) g.scale(-1, 1);
      g.fillStyle = '#fff';
      g.font = '15px ' + EMOJI_FONT;
      g.fillText(c ? iEmoji(c) : '🧑', 0, 1);
      g.restore();
      g.font = '600 11px system-ui, sans-serif';
      g.fillStyle = '#fff';
      g.strokeStyle = 'rgba(0,0,0,.6)';
      g.lineWidth = 3;
      const nm = c ? c.name : t('in.you');
      g.strokeText(nm, m.x, m.y + 24);
      g.fillText(nm, m.x, m.y + 24);
      if (m.say) {
        g.font = '16px ' + EMOJI_FONT;
        g.fillText(m.say.s, m.x + 14, m.y - 24);
      }
    });
  if (IN.tap && IN.tap.t > 0) {
    g.strokeStyle = `rgba(255,211,77,${IN.tap.t * 2})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(IN.tap.x, IN.tap.y, 14 - IN.tap.t * 12, 0, 7);
    g.stroke();
  }
}
export const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",serif';
/** @param {Champion} c */
export const iEmoji = c => {
  const k = SKINS.find(x => x.id === c.skin);
  return k ? k.e : RI[c.role];
};
export function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

// ---------- Build mode: place furniture on a grid (FURNITURE in data.js) ----------
export const FT = FURN_TILE,
  FX0 = 0,
  FY0 = IWALL;
function buildToggle() {
  IN.build = !IN.build;
  IN.pick = null;
  IN.bsel = null;
  IN.sel = null;
  IN.msg = IN.build ? '' : t('in.builtDone');
  byId('ibuild').classList.toggle('on', IN.build);
  inPanel();
}
const furnOwned = f => (S.furn || {})[f] || 0;
function buildHtml() {
  const d = IN.bsel;
  if (d)
    return `<b>${FURNITURE[d.f].icon || FURNITURE[d.f].e} ${FURNITURE[d.f].n}</b><br><small>${t('in.placed')}</small><div class="irow"><button class="cta" data-ia="bstore">${t('in.toStorage')}</button><button class="cta" data-ia="bdone">${t('in.done')}</button></div>`;
  const row = Object.keys(FURNITURE)
    .map(f => {
      const F = FURNITURE[f],
        own = furnOwned(f),
        ok = own || afford(F.cost);
      return `<button class="ifur ${IN.pick === f ? 'on' : ''}" data-if="${f}" ${ok ? '' : 'disabled'}><b>${F.icon || F.e}</b><span>${F.n}</span><small>${
        own
          ? t('in.inStorage', { n: own })
          : Object.keys(F.cost)
              .map(k => RESI[k] + F.cost[k])
              .join(' ')
      }</small></button>`;
    })
    .join('');
  return `<div class="ibh">${t(IN.pick ? 'in.place' : 'in.pick')}${IN.bmsg ? ' <b>' + IN.bmsg + '</b>' : ''}</div><div class="ifurs">${row}</div>`;
}
// Can a w×h box go at (x, y)? '' when it can, or why not.
function fitWhy(x, y, w, h, skip) {
  if (x < 0 || x + w > IW || y < IWALL || y + h > IH - 40) return t('in.out');
  if (x < IW / 2 + 40 && x + w > IW / 2 - 40 && y + h > IH - 80) return t('in.door');
  if (
    IN.room.props.some(
      q => q.decor !== skip && x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y,
    )
  )
    return t('in.taken');
  return '';
}
// Would the room still let everyone reach every piece of built-in furniture and the door?
function roomOpen() {
  const door = { x: IW / 2, y: IH - 30 };
  return IN.room.props
    .filter(q => !q.decor && (q.act || q.job || q.rest || q.cook))
    .every(q => {
      const s = iSpot(q);
      return Math.hypot(s.x - door.x, s.y - door.y) < IG || iPath(door, s).length;
    });
}
function buildTap(x, y) {
  const hit = IN.room.props.find(
    q => q.decor && x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h,
  );
  IN.bmsg = '';
  if (hit && !IN.pick) {
    IN.bsel = IN.bsel === hit.decor ? null : hit.decor;
    return inPanel();
  }
  const f = IN.pick || (IN.bsel && IN.bsel.f);
  if (!f) return;
  const F = FURNITURE[f],
    w = F.w * FT,
    h = F.h * FT,
    gx = FX0 + Math.round((x - w / 2 - FX0) / FT) * FT,
    gy = FY0 + Math.round((y - h / 2 - FY0) / FT) * FT,
    why = fitWhy(gx, gy, w, h, IN.bsel);
  if (why) {
    IN.bmsg = why;
    return inPanel();
  }
  // (What the town had when it was picked may have gone since: on someone's tax, or to the smithy.)
  if (IN.pick && !furnOwned(f) && !afford(F.cost)) {
    IN.pick = null;
    IN.bmsg = t('in.short');
    return inPanel();
  }
  S.decor = S.decor || {};
  const list = (S.decor[IN.key] = S.decor[IN.key] || []),
    moving = !IN.pick && IN.bsel,
    d = moving ? IN.bsel : { f, x: gx, y: gy },
    old = { x: d.x, y: d.y };
  d.x = gx;
  d.y = gy;
  if (!moving) list.push(d);
  IN.room.props = roomProps(IN.key);
  if (!roomOpen()) {
    if (moving) Object.assign(d, old);
    else list.pop();
    IN.room.props = roomProps(IN.key);
    IN.bmsg = t('in.block');
    return inPanel();
  }
  if (!moving) {
    S.furn = S.furn || {};
    if (furnOwned(f)) S.furn[f]--;
    else spend(F.cost);
    if (!furnOwned(f) && !afford(F.cost)) IN.pick = null;
  }
  // A chair can land under someone or across a walk already in progress.
  // Replan from the current position so diagonal steps respect the new corners.
  IN.men.forEach(m => {
    if (iBlocked(m.x, m.y)) {
      const p = iPath({ x: m.x, y: m.y }, { x: IW / 2, y: IH - 40 });
      m.x = p.length ? p[0].x : IW / 2;
      m.y = p.length ? p[0].y : IH - 40;
      m.path = [];
    } else if (F.solid !== false && m.path.length) {
      const crosses = m.path.some((point, i) => {
        const from = i ? m.path[i - 1] : m;
        return iBlocked(point.x, point.y) || iBlocked(from.x, point.y) || iBlocked(point.x, from.y);
      });
      if (crosses) m.path = iPath(m, m.path[m.path.length - 1]);
    }
    if (m.mine && !m.path.length) IN.arrive = false;
  });
  save();
  inPanel();
}
function buildAct(a, el) {
  if (a === 'bstore' && IN.bsel) {
    const d = IN.bsel;
    have(S.decor);
    S.decor[IN.key] = S.decor[IN.key].filter(x => x !== d);
    S.furn = S.furn || {};
    S.furn[d.f] = furnOwned(d.f) + 1;
    IN.room.props = roomProps(IN.key);
    IN.bsel = null;
    save();
  } else if (a === 'bdone') IN.bsel = null;
  else if (a === 'pick') {
    IN.pick = IN.pick === el ? null : el;
    IN.bsel = null;
  }
  inPanel();
}
function drawGrid(g) {
  if (!IN.build) return;
  g.strokeStyle = 'rgba(255,255,255,.22)';
  g.lineWidth = 1;
  for (let x = FX0; x <= IW; x += FT) {
    g.beginPath();
    g.moveTo(x, IWALL);
    g.lineTo(x, IH - 40);
    g.stroke();
  }
  for (let y = FY0; y <= IH - 40; y += FT) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(IW, y);
    g.stroke();
  }
  g.fillStyle = 'rgba(200,60,40,.18)';
  g.fillRect(IW / 2 - 40, IH - 80, 80, 40);
  IN.room.props.forEach(q => {
    if (!q.decor) return;
    g.strokeStyle = q.decor === IN.bsel ? '#ffd34d' : 'rgba(255,211,77,.5)';
    g.lineWidth = q.decor === IN.bsel ? 2.5 : 1.5;
    g.setLineDash([4, 3]);
    g.strokeRect(q.x + 1, q.y + 1, q.w - 2, q.h - 2);
    g.setLineDash([]);
  });
}

// ---------- Champion wishes (WISH in data.js), shown in the Units > Social tab ----------
const roomName = k =>
  typeof k === 'number'
    ? 'the ' + BLD[S.plots[k]?.k || ''].n.toLowerCase()
    : k === 'lodge'
      ? 'the Budget Inn'
      : 'the guardhouse';
/** @param {Champion} c */
export function wishHtml(c) {
  const ws = wishes(c);
  if (!ws.length) return '';
  const k = ws[0].k;
  return `<h2 style="margin:12px 0 6px">${t('in.wishes')}</h2><div class="wishes">${ws
    .map(w => {
      const F = FURNITURE[w.f];
      return `<div class="wish ${w.ok ? 'ok' : ''}"><b>${F.icon || F.e}</b><span>${F.n}<small>${t(w.ok ? 'in.wishOk' : 'in.wishWant', { room: roomName(k) })}</small></span></div>`;
    })
    .join(
      '',
    )}</div><p class="syp">${t('in.wishNote', { name: c.name, room: roomName(k) })} ${ws.every(w => w.ok) ? t('in.allWishes') : ''}</p>`;
}
