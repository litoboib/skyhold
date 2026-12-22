// The walkable town: a top-down medieval town laid out from the island (its 8 plots, lodge,
// guardhouse, summoning chamber, synthesizer, Wildgate and dungeon portal). You walk as a
// champion you choose; the stick walks (js/stick.js), a tap on a building or a person to go to them. Drawing it
// on the flat map is in js/townwalkdraw.js.
import { t } from './text.js';
import { BLD, JOB, ROOMS } from './buildings.js';
import { S, allC, have, save } from './core.js';
import { UI, byId } from './dom.js';
import { wxNow } from './weather.js';
import { relLab, relV } from './relationships.js';
import { mood } from './lodge.js';
import { left } from './defenses.js';
import { act, hudHtml } from './map.js';
import { wanderers } from './wander.js';
import { conversation, enterRoom, iEmoji } from './interior.js';
import { tfxStep } from './townfx.js';
import { T3, gfxSkip, t3Broken, t3Safe } from './town3d.js';
import { t3Draw, t3Pick } from './town3dframe.js';
import { draw } from './ui.js';
import { SET, saveSet } from './settings.js';
import { twDraw } from './townwalkdraw.js';
import { sqFrame, sqMount } from './square3d.js';

export const TWW = 1200,
  TWH = 1500,
  TWG = 30, // path grid
  TWALL = 160, // the north wall; the portal field lies beyond it
  TVIEW = 520; // world units across the screen
/** @type {any} */ // the town walk, or null (its fields are not typed yet)
export let TW = null;

// ---------- layout ----------
export const TPLOT = [
  [260, 420],
  [940, 420],
  [260, 600],
  [940, 600],
  [260, 1000],
  [940, 1000],
  [260, 1180],
  [940, 1180],
];
export const TLOT = { w: 200, h: 140 };
// Fixed places: footprint box, where to stand to use it, and what it opens.
export const TFIX = {
  chamber: { n: 'Summoning chamber', x: 220, y: 200, w: 160, h: 90, open: 'chamber' },
  synth: { n: 'Unit synthesizer', x: 840, y: 205, w: 130, h: 80, open: 'synth' },
  guard: { n: 'Guardhouse', x: 420, y: 195, w: 110, h: 85, open: 'guard', room: 'guard' },
  lodge: { n: 'Champion lodge', x: 440, y: 1250, w: 320, h: 170, open: 'lodge', room: 'lodge' },
  wild: { n: 'Wildgate', x: 1150, y: 740, w: 50, h: 120, open: 'wild', gate: 1 },
  portal: { n: 'Dungeon portal', x: 540, y: 20, w: 120, h: 90, open: 'portal', portal: 1 },
};
export const TSQ = { x: 440, y: 700, w: 320, h: 200 }; // market square
// The streets as boxes [x, y, w, h]: the high street, the cross street, the lanes and the square.
export const TSTREETS = [
  [555, 60, 90, 1200],
  [60, 760, TWW - 60, 80],
  ...[420, 600, 1000, 1180].map(y => [360, y + 40, 480, 44]),
  [TSQ.x, TSQ.y, TSQ.w, TSQ.h],
];
import { openJournal } from './journal.js';
export const tfxStreet = (x, y, pad) =>
  TSTREETS.some(
    ([sx, sy, w, h]) => x > sx - pad && x < sx + w + pad && y > sy - pad && y < sy + h + pad,
  );
export const TPROPS = [
  {
    n: 'Well',
    e: '🪣',
    x: 575,
    y: 775,
    w: 50,
    h: 50,
    say: 'Cold, clear water. Townsfolk gather here to trade news.',
  },
  {
    n: 'Notice board',
    e: '📜',
    x: 680,
    y: 712,
    w: 60,
    h: 24,
    say: 'Read today’s news and meet the visiting trader.',
  },
  { n: 'Fruit stall', e: '🍎', x: 462, y: 712, w: 60, h: 34, say: 'Fresh from the farms.' },
  { n: 'Cloth stall', e: '🧵', x: 462, y: 852, w: 60, h: 34, say: 'Banners, cloaks and patches.' },
  {
    n: 'Fish stall',
    e: '🐟',
    x: 680,
    y: 852,
    w: 60,
    h: 34,
    say: 'Caught below the island’s edge, somehow.',
  },
];
export const TTREES = [
  [60, 260],
  [1130, 270],
  [70, 560],
  [1140, 520],
  [60, 860],
  [1120, 960],
  [80, 1100],
  [1130, 1150],
  [90, 1390],
  [1110, 1390],
  [380, 1440],
  [820, 1440],
  [150, 1300],
  [1040, 1300],
  [420, 520],
  [780, 520],
  [420, 1100],
  [780, 1090],
];
export const TLAMPS = [
  [520, 300],
  [680, 300],
  [520, 500],
  [680, 500],
  [520, 680],
  [680, 680],
  [520, 940],
  [680, 940],
  [520, 1120],
  [680, 1120],
  [400, 790],
  [800, 790],
  [1100, 720],
  [1100, 880],
];
export const ROOF = {
  forge: '#8a4a3a',
  barracks: '#56636e',
  workshop: '#7a5a3a',
  farm: '#c4a256',
  smithy: '#4e4440',
  apoth: '#4f6b5a',
  watch: '#6a6058',
  memorial: '#5a5670',
  tower: '#3d3a8a',
};
// Every place you can walk up to: built plots, empty lots and the fixed places.
export function twPlaces() {
  const out = [];
  S.plots.forEach((p, i) => {
    const [cx, cy] = TPLOT[i];
    if (p) {
      const round = p.k === 'watch' || p.k === 'tower';
      const w = round ? 110 : 160,
        h = round ? 110 : 100;
      out.push({
        key: i,
        p,
        n: BLD[p.k].n,
        x: cx - w / 2,
        y: cy - h / 2 - 10,
        w,
        h,
        round,
        room: i,
      });
    } else
      out.push({
        key: i,
        n: 'Empty plot',
        x: cx - TLOT.w / 2,
        y: cy - TLOT.h / 2,
        w: TLOT.w,
        h: TLOT.h,
        empty: 1,
      });
  });
  for (const k in TFIX) out.push({ key: k, ...TFIX[k] });
  return out;
}
// Where you stand to use a place: in front of its door (south side), or beside a gate.
const twDoor = q =>
  q.gate
    ? { x: q.x - 30, y: q.y + q.h / 2 }
    : q.empty
      ? { x: q.x + q.w / 2, y: q.y + q.h / 2 }
      : { x: q.x + q.w / 2, y: q.y + q.h + 22 };

// ---------- walking ----------
export function twBlocked(x, y) {
  if (x < 24 || x > TWW - 24 || y < 24 || y > TWH - 30) return true;
  // The north wall, with its gate.
  if (y > TWALL - 18 && y < TWALL + 18 && (x < 555 || x > 645)) return true;
  // The east wall, with the Wildgate.
  if (x > TWW - 40 && y > TWALL && (y < 735 || y > 865)) return true;
  if (x > 1150 && y >= 735 && y <= 865) return true;
  for (const q of TW.places) {
    if (q.empty || q.gate) continue;
    const pad = q.portal ? 6 : 10;
    if (x > q.x - pad && x < q.x + q.w + pad && y > q.y - pad && y < q.y + q.h + 6) return true;
  }
  for (const q of TPROPS)
    if (x > q.x - 8 && x < q.x + q.w + 8 && y > q.y - 8 && y < q.y + q.h + 8) return true;
  for (const [tx, ty] of TTREES) if (Math.hypot(x - tx, y - ty) < 26) return true;
  return false;
}
function twPath(a, b) {
  const cw = Math.ceil(TWW / TWG),
    ch = Math.ceil(TWH / TWG),
    cell = (x, y) => [
      Math.max(0, Math.min(cw - 1, Math.floor(x / TWG))),
      Math.max(0, Math.min(ch - 1, Math.floor(y / TWG))),
    ],
    free = (i, j) =>
      i >= 0 && j >= 0 && i < cw && j < ch && !twBlocked(i * TWG + TWG / 2, j * TWG + TWG / 2);
  const [si, sj] = cell(a.x, a.y);
  let [ti, tj] = cell(b.x, b.y);
  if (!free(ti, tj)) {
    /** @type {number[] | null} */
    let best = null;
    for (let r = 1; r < 6 && !best; r++)
      for (let di = -r; di <= r && !best; di++)
        for (let dj = -r; dj <= r && !best; dj++)
          if (free(ti + di, tj + dj)) best = [ti + di, tj + dj];
    if (!best) return [];
    [ti, tj] = best;
  }
  const key = (i, j) => i * 1000 + j,
    prev = /** @type {Map<number, number[] | null>} */ (new Map([[key(si, sj), null]])),
    q = [[si, sj]];
  for (let h = 0; h < q.length; h++) {
    const [i, j] = q[h];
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
      if (prev.has(key(ni, nj)) || !free(ni, nj)) continue;
      if (di && dj && (!free(i + di, j) || !free(i, j + dj))) continue;
      prev.set(key(ni, nj), [i, j]);
      q.push([ni, nj]);
    }
  }
  if (!prev.has(key(ti, tj))) return [];
  const pts = [];
  for (
    let c = /** @type {number[] | null | undefined} */ ([ti, tj]);
    c;
    c = prev.get(key(c[0], c[1]))
  )
    pts.unshift({ x: c[0] * TWG + TWG / 2, y: c[1] * TWG + TWG / 2 });
  pts.shift();
  if (pts.length && !twBlocked(b.x, b.y)) pts[pts.length - 1] = { x: b.x, y: b.y };
  return pts;
}
function twRandomSpot() {
  for (let t = 0; t < 40; t++) {
    const x = 60 + Math.random() * (TWW - 120),
      y = TWALL + 40 + Math.random() * (TWH - TWALL - 100);
    if (!twBlocked(x, y)) return { x, y };
  }
  return { x: 600, y: 800 };
}

// ---------- open / close ----------
// The streets are the Town tab's main view (SET.town 'walk'); the island map is the other.
export const townView = () => (S.started && allC().length && SET.town !== 'map' ? 'walk' : 'map');
function twInit() {
  if (TW?.raf) cancelAnimationFrame(TW.raf);
  const all = allC(),
    hero = all.find(c => c.name === S.walker) || S.champs[0] || all[0];
  TW = { t: 0, last: 0, men: [], sel: null, msg: '', places: twPlaces(), chats: {}, you: null };
  TW.you = { c: hero, x: 600, y: TWALL + 60, path: [], wait: 0, mine: true };
  TW.men.push(TW.you);
  twPeople();
  TW.msg = t('walk.start', { name: hero.name });
}
// Champions out in town: wanderers in the streets, workers by their building, guards at the gate.
function twPeople() {
  const here = new Set(TW.men.map(m => m.c)),
    add = (c, x, y, r) => {
      if (!c || here.has(c)) return;
      here.add(c);
      TW.men.push({
        c,
        x,
        y,
        r,
        workplace: r === 'work' ? { x, y } : null,
        path: [],
        wait: Math.random() * 3,
      });
    };
  wanderers()
    .slice(0, 12)
    .forEach(c => {
      const s = twRandomSpot();
      add(c, s.x, s.y, 'wander');
    });
  TW.places.forEach(q => {
    if (!q.p || q.p.hp <= 0) return;
    (q.p.w || []).forEach((n, i) => {
      const d = twDoor(q);
      add(
        allC().find(c => c.name === n),
        d.x - 30 + i * 30,
        d.y + 6,
        'work',
      );
    });
  });
  have(S.def);
  S.def.guards.forEach((g, i) => {
    const spot = g.pat ? twRandomSpot() : { x: 530 + i * 40, y: TWALL + 40 };
    add(
      allC().find(c => c.name === g.n),
      spot.x,
      spot.y,
      g.pat ? 'patrol' : 'post',
    );
  });
}
// Puts the streets into the island box (called from draw()). The canvas and the people in the
// streets are kept between draws; only the resource bar and bottom bar are refreshed.
export function twMount(isl) {
  if (!TW || !allC().includes(TW.you.c)) twInit();
  TW.places = twPlaces();
  let o = isl.querySelector('#townwalk');
  if (!o) {
    isl.innerHTML = `<div id="townwalk"><canvas id="tcv" aria-label="Town streets"></canvas><div id="thud"></div><div class="ipan" id="tpan" aria-live="polite"></div><div class="bb slim" id="tbar"></div><div id="sqload" role="status" hidden><b>${t('sq.loading')}</b><i><s></s></i><small id="sqloadn"></small></div></div>`;
    o = isl.querySelector('#townwalk');
    // Coming back from the map: refresh who is out in the streets.
    TW.men = [TW.you];
    twPeople();
    const cv = o.querySelector('#tcv');
    cv.addEventListener('pointerdown', e => {
      const r = cv.getBoundingClientRect(),
        v = TW && TW.vp;
      if (TW && TW.on3d && T3 && T3.ready) {
        const p = t3Pick(e.clientX - r.left, e.clientY - r.top);
        if (p) twTap(p.x, p.y);
      } else if (v) twTap((e.clientX - r.left) / v.sc + v.x0, (e.clientY - r.top) / v.sc + v.y0);
    });
    o.addEventListener('click', e => {
      const b = e.target.closest('[data-ta]');
      if (b) twAct(b.dataset.ta, b.dataset.tv);
    });
  }
  // Stonebridge in 3D when it can be shown (js/square3d.js), else the flat streets.
  TW.sb = sqMount(o);
  TW.on3d = TW.sb;
  o.classList.toggle('sb', TW.sb);
  if (!TW.on3d) {
    const old = o.querySelector('#t3c');
    if (old) old.remove();
  }
  o.querySelector('#thud').innerHTML = hudHtml();
  o.querySelector('#tbar').innerHTML =
    `<button class="wx" data-ta="to" data-tv="weather" aria-label="Weather forecast">${wxNow().w.e} ${wxNow().w.n}</button><span class="tsp"></span><button class="wx" data-ta="pick">🚶 Walk as</button><button class="wx" data-ta="map">🗺️ Map</button>`;
  twPanel();
  if (!TW.raf) TW.raf = requestAnimationFrame(twLoop);
}
// Switches the Town tab to the island map.
function twClose() {
  SET.town = 'map';
  saveSet();
  if (TW) TW.sel = null;
  save();
  draw();
}
// Goes to the island map with a place's panel open (or a town screen); closing the panel
// comes back to the streets.
function twTo(key, a) {
  twClose();
  UI.twBack = true;
  UI.msel = key;
  if (a) act(a);
  draw();
}

// ---------- taps and actions ----------
export function twTap(x, y) {
  if (!TW) return;
  TW.pickWho = false;
  const you = TW.you,
    who = TW.men.find(m => m !== you && Math.hypot(m.x - x, m.y - y) < 22),
    q = !who && TW.places.find(q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h),
    pr = !who && !q && TPROPS.find(q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
  TW.sel = who ? { m: who } : q ? { q } : pr ? { pr } : null;
  // Empty ground: nothing to go to (the stick walks, js/stick.js); an open panel closes.
  if (!TW.sel) {
    TW.msg = '';
    twPanel();
    return;
  }
  const to = who
    ? { x: who.x + (you.x < who.x ? -28 : 28), y: who.y }
    : q
      ? twDoor(q)
      : pr
        ? { x: pr.x + pr.w / 2, y: pr.y + pr.h + 22 }
        : you;
  you.path = twPath(you, to);
  TW.tap = { x, y, t: 0.5 };
  TW.arrive = true;
  TW.msg = '';
  twPanel();
  if (!you.path.length) {
    TW.arrive = false;
    twReach();
  }
}
export function twReach() {
  const s = TW.sel;
  if (!s) return;
  const b = (a, txt, v = '') => `<button class="cta" data-ta="${a}" data-tv="${v}">${txt}</button>`;
  if (s.pr)
    TW.msg = `<b>${s.pr.e} ${s.pr.n}</b><br>${s.pr.say} ${s.pr.n === 'Notice board' ? b('contracts', t('board.open')) : ''} ${b('journal', s.pr.n.endsWith('stall') ? 'Trade' : 'Town Journal', s.pr.n.endsWith('stall') ? 'Market' : 'Gazette')}`;
  else if (s.m) {
    const c = s.m.c,
      why = s.m.duty ? s.m.duty + '. ' : s.m.r ? t('walk.why.' + s.m.r) : '',
      rel = relLab(relV(TW.you.c.name, c.name));
    TW.msg = `<b>${c.name} ${'★'.repeat(c.star)}</b> · ${mood(c).e} ${mood(c).n}<br>${why} ${t('walk.with', { rel: rel.e + ' ' + rel.n, name: TW.you.c.name })}<div class="irow">${b('chat', t('walk.chat'))}${b('as', t('walk.as', { name: c.name }), c.name)}</div>`;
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
                : '';
      TW.msg = `<b>${p ? BLD[p.k].e + ' ' + q.n + ' · ' + t('walk.lv', { l: p.l }) : q.n}</b><br>${p ? BLD[p.k].d + '.' : ''}<div class="irow">${room ? b('in', t('walk.enter'), q.key) : ''}${extra}${b('to', t('walk.details'), q.key)}</div>`;
    }
  }
  twPanel();
}
function twAct(a, v) {
  if (a === 'contracts') return twTo('portal', 'contracts');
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
  else if (a === 'as' || a === 'who') {
    const c = allC().find(x => x.name === v);
    if (!c) return;
    S.walker = c.name;
    const m = TW.men.find(m => m.c === c);
    TW.you.mine = false;
    TW.you.r = TW.you.r || 'wander';
    if (m) {
      m.mine = true;
      m.pose = null;
      m.shift = null;
      m.path = [];
      TW.you = m;
    } else {
      const n = { c, x: TW.you.x + 30, y: TW.you.y, path: [], wait: 0, mine: true };
      TW.men.push(n);
      TW.you = n;
    }
    TW.pickWho = false;
    TW.sel = null;
    TW.msg = t('walk.youAre', { name: c.name });
    twPanel();
  } else if (TW.sel?.m && conversation(TW, a, 'ta')) {
    if (a === 'meal') byId('thud').innerHTML = hudHtml();
    twPanel();
  }
}
export function twPanel() {
  const el = document.getElementById('tpan');
  if (!el || !TW) return;
  let h = TW.msg;
  if (TW.pickWho)
    h = `<b>${t('walk.pick')}</b><div class="ifurs">${allC()
      .map(
        c =>
          `<button class="ifur ${c === TW.you.c ? 'on' : ''}" data-ta="who" data-tv="${c.name}"><b>${iEmoji(c)}</b><span>${c.name}</span><small>${'★'.repeat(c.star)}</small></button>`,
      )
      .join('')}</div>`;
  el.innerHTML = h || '';
  el.hidden = !h;
}

// On free walks some champions return to a favourite corner of the market.
// These are visual waypoints only. They never consume combat randomness.
const haunts = {
  Cheerful: [555, 750],
  Kind: [535, 735],
  Curious: [705, 755],
  Calm: [555, 795],
  Loner: [435, 890],
  Shy: [540, 870],
  Proud: [660, 860],
  Brave: [680, 760],
  Stubborn: [640, 800],
  'Hot-headed': [670, 825],
};
// Visible routines only. The town simulation accounts for actual work and meals.
export function townName(m) {
  return (m.c.hero ? m.c.crest + ' ' : '') + m.c.name + (!m.mine && m.duty ? ' · ' + m.duty : '');
}
function schedule(m) {
  const phase = TW.phase;
  const off = phase === 'night' || phase === 'dusk';
  if (m.r === 'work' && m.workplace && m.shift !== phase) {
    const door = twDoor(TFIX.lodge);
    const lane = ((m.c.name.charCodeAt(0) % 7) - 3) * 22;
    if (!twBlocked(door.x + lane, door.y)) door.x += lane;
    if (m.shift === undefined ? off : m.off !== off) m.path = twPath(m, off ? door : m.workplace);
    m.off = off;
    m.shift = phase;
  }
  const lodge = phase === 'night' ? 'Resting' : 'Supper';
  m.duty =
    m.r === 'work'
      ? off
        ? m.path.length
          ? 'To lodge'
          : lodge
        : m.path.length
          ? 'To work'
          : 'Working'
      : m.r === 'patrol'
        ? 'Patrolling'
        : m.r === 'post'
          ? 'On watch'
          : m.errand
            ? off
              ? m.path.length
                ? 'To lodge'
                : lodge
              : phase === 'dawn'
                ? 'Muster'
                : 'Training'
            : phase === 'day'
              ? 'Market'
              : 'Strolling';
  m.pose = m.path.length
    ? null
    : m.duty === 'Working' || m.duty === 'Training'
      ? 'Work'
      : m.duty === 'Supper'
        ? 'Eat'
        : m.duty === 'Resting'
          ? 'Sit'
          : null;
}
// ---------- update ----------
export function twStep(dt) {
  TW.t += dt;
  // Sample local time once per second, including after returning from a hidden tab.
  const second = Math.floor(Date.now() / 1000);
  if (second !== TW.second) {
    TW.second = second;
    TW.phase = wxNow().phase;
  }
  TW.men.forEach(m => {
    if (m.say && (m.say.t -= dt) <= 0) m.say = null;
    if (!m.mine && TW.sel?.m === m) {
      m.mv = false;
      m.pose = null;
      m.flip = TW.you.x < m.x;
      return;
    }
    // A conversation takes precedence. Replan on the first step after goodbye.
    if (!m.mine && m.r === 'wander' && m.phase !== TW.phase) {
      if (m.phase) {
        m.path = [];
        m.wait = 0;
        m.errand = false;
      }
      m.phase = TW.phase;
    }
    if (!m.mine) schedule(m);
    if (m.path.length) {
      const n = m.path[0],
        dx = n.x - m.x,
        dy = n.y - m.y,
        d = Math.hypot(dx, dy),
        s = (m.mine ? 150 : 55) * dt;
      m.mv = true;
      if (Math.abs(dx) > 1) m.flip = dx < 0;
      if (d <= s) {
        m.x = n.x;
        m.y = n.y;
        m.path.shift();
        if (!m.path.length) {
          m.wait = m.errand && TW.phase === 'night' ? 45 : 2 + Math.random() * 6;
          if (m.mine && TW.arrive) {
            TW.arrive = false;
            twReach();
          }
        }
      } else {
        m.x += (dx / d) * s;
        m.y += (dy / d) * s;
      }
    } else {
      m.mv = false;
      if (m.mine || !['wander', 'patrol'].includes(m.r) || (m.wait -= dt) > 0) return;
      if (m.r === 'patrol') {
        // Guards loop from the gate through the market to the Wildgate and back.
        const route = [twDoor(TFIX.guard), { x: 555, y: 795 }, twDoor(TFIX.wild)];
        m.stop = ((m.stop ?? -1) + 1) % route.length;
        const waypoint = route[m.stop];
        m.path = twPath(m, waypoint);
        m.wait = 2;
        return;
      }
      // Stay near the inn until the morning muster.
      if (TW.phase === 'night' && m.errand) {
        m.wait = 30;
        return;
      }
      m.errand = !m.errand;
      if (m.errand) {
        const target = TW.phase === 'day' ? 'chamber' : TW.phase === 'dawn' ? 'guard' : 'lodge';
        const spot = twDoor(TFIX[target]);
        const offset = Math.round(Math.random() * 4 - 2) * 22;
        if (!twBlocked(spot.x + offset, spot.y)) spot.x += offset;
        m.path = twPath(m, spot);
        m.wait = 4;
      } else {
        const favourite = haunts[m.c.pers];
        const visit = favourite && TW.phase === 'day';
        const spot = visit ? { x: favourite[0], y: favourite[1] } : twRandomSpot();
        if (!visit && TW.phase === 'day') m.duty = 'Strolling';
        if (visit || Math.hypot(spot.x - m.x, spot.y - m.y) < 500) m.path = twPath(m, spot);
        m.wait = 1;
      }
    }
  });
  if (TW.tap) TW.tap.t -= dt;
  tfxStep(dt);
}
function twLoop(t) {
  const cv = document.getElementById('tcv');
  if (!TW || !cv || !cv.isConnected || UI.view === 'lobby' || UI.tab !== 'town') {
    if (TW) TW.raf = TW.last = 0;
    return;
  }
  // The next frame is asked for first, so one bad frame can never stop the town for good
  // (that left whatever was last on screen, such as a flat blue picture, frozen there).
  TW.raf = requestAnimationFrame(twLoop);
  if (gfxSkip(t, TW.last)) return;
  const dt = Math.min(0.05, TW.last ? (t - TW.last) / 1000 : 0);
  TW.last = t;
  const ins = document.getElementById('inside');
  if (!UI.busy && (!ins || ins.hidden) && !document.hidden) {
    // Stonebridge: your champion walks its streets (the townsfolk come in a later step). If its
    // drawing fails, 3D is switched off and the flat streets are drawn from then on.
    if (TW.sb) {
      t3Safe(() => sqFrame(dt));
      return;
    }
    twStep(dt);
    byId('townwalk')?.classList.toggle(
      'mistEdge',
      TW.you.y < TWALL + 130 || TW.you.x < 100 || TW.you.x > TWW - 100 || TW.you.y > TWH - 100,
    );
    if (!(TW.on3d && T3 && T3.ready && !t3Broken && t3Safe(t3Draw))) twDraw();
  }
}
