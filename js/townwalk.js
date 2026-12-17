// The walkable town: a top-down medieval town laid out from the island (its 8 plots, lodge,
// guardhouse, summoning chamber, synthesizer, Wildgate and dungeon portal). You walk as a
// champion you choose; tap the ground to walk, a building or a person to go to them.
import { t } from './text.js';
import { BLD, JOB, ROOMS } from './buildings.js';
import { ROOMTALK } from './life.js';
import { S, UI, allC, save, vpick } from './core.js';
import { wxNow } from './weather.js';
import { clash, relAdd, relLab, relV, rk } from './relationships.js';
import { mood } from './lodge.js';
import { wildNow } from './wildgate.js';
import { left } from './defenses.js';
import { act, hudHtml } from './map.js';
import { wanderers } from './wander.js';
import { EMOJI_FONT, enterRoom, iEmoji, rrect } from './interior.js';
import {
  tfxAir,
  tfxBanner,
  tfxGround,
  tfxGroundFx,
  tfxHouse,
  tfxLamp,
  tfxMan,
  tfxNight,
  tfxPortal,
  tfxProp,
  tfxScatter,
  tfxSquare,
  tfxStep,
  tfxTap,
  tfxTree,
  tfxVerges,
  tfxVignette,
  tfxWindows,
} from './townfx.js';
import { T3, gfxSkip, t3Broken, t3Mount, t3Safe } from './town3d.js';
import { t3Draw, t3Pick } from './town3dframe.js';
import { draw } from './ui.js';
import { SET, saveSet } from './audio.js';

export const TWW = 1200,
  TWH = 1500,
  TWG = 30, // path grid
  TWALL = 160, // the north wall; the portal field lies beyond it
  TVIEW = 520; // world units across the screen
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
    say: 'Bounties will be posted here. Coming soon.',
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
export const twDoor = q =>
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
export function twPath(a, b) {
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
    let best = null;
    for (let r = 1; r < 6 && !best; r++)
      for (let di = -r; di <= r && !best; di++)
        for (let dj = -r; dj <= r && !best; dj++)
          if (free(ti + di, tj + dj)) best = [ti + di, tj + dj];
    if (!best) return [];
    [ti, tj] = best;
  }
  const key = (i, j) => i * 1000 + j,
    prev = new Map([[key(si, sj), null]]),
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
  for (let c = [ti, tj]; c; c = prev.get(key(c[0], c[1])))
    pts.unshift({ x: c[0] * TWG + TWG / 2, y: c[1] * TWG + TWG / 2 });
  pts.shift();
  if (pts.length && !twBlocked(b.x, b.y)) pts[pts.length - 1] = { x: b.x, y: b.y };
  return pts;
}
export function twRandomSpot() {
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
export function twInit() {
  const all = allC(),
    hero = all.find(c => c.name === S.walker) || S.champs[0] || all[0];
  TW = { t: 0, last: 0, men: [], sel: null, msg: '', places: twPlaces(), chats: {}, you: null };
  TW.you = { c: hero, x: 600, y: TWALL + 60, path: [], wait: 0, mine: true };
  TW.men.push(TW.you);
  twPeople();
  TW.msg = `You walk the streets as <b>${hero.name}</b>. Tap the ground to walk, a building or a champion to go to them.`;
}
// Champions out in town: wanderers in the streets, workers by their building, guards at the gate.
export function twPeople() {
  const here = new Set(TW.men.map(m => m.c)),
    add = (c, x, y, r) => {
      if (!c || here.has(c)) return;
      here.add(c);
      TW.men.push({ c, x, y, r, path: [], wait: Math.random() * 3 });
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
  S.def.guards.forEach((g, i) =>
    add(
      allC().find(c => c.name === g.n),
      g.pat ? twRandomSpot().x : 530 + i * 40,
      g.pat ? twRandomSpot().y : TWALL + 40,
      g.pat ? 'wander' : 'post',
    ),
  );
}
// Puts the streets into the island box (called from draw()). The canvas and the people in the
// streets are kept between draws; only the resource bar and bottom bar are refreshed.
export function twMount(isl) {
  if (!TW || !allC().includes(TW.you.c)) twInit();
  TW.places = twPlaces();
  let o = isl.querySelector('#townwalk');
  if (!o) {
    isl.innerHTML = `<div id="townwalk"><canvas id="tcv" aria-label="Town streets"></canvas><div id="thud"></div><div class="ipan" id="tpan" aria-live="polite"></div><div class="bb slim" id="tbar"></div></div>`;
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
  // The 3D town when it can be shown, else the 2D one.
  TW.on3d = t3Mount(o);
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
export function twClose() {
  SET.town = 'map';
  saveSet();
  if (TW) TW.sel = null;
  save();
  draw();
}
// Goes to the island map with a place's panel open (or a town screen); closing the panel
// comes back to the streets.
export function twTo(key, a) {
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
  const to = who
    ? { x: who.x + (you.x < who.x ? -28 : 28), y: who.y }
    : q
      ? twDoor(q)
      : pr
        ? { x: pr.x + pr.w / 2, y: pr.y + pr.h + 22 }
        : { x, y };
  you.path = twPath(you, to);
  TW.tap = { x, y, t: 0.5 };
  TW.arrive = !!TW.sel;
  if (!TW.sel) TW.msg = '';
  twPanel();
  if (TW.arrive && !you.path.length) {
    TW.arrive = false;
    twReach();
  }
}
export function twReach() {
  const s = TW.sel;
  if (!s) return;
  const b = (a, t, v = '') => `<button class="cta" data-ta="${a}" data-tv="${v}">${t}</button>`;
  if (s.pr) TW.msg = `<b>${s.pr.e} ${s.pr.n}</b><br>${s.pr.say}`;
  else if (s.m) {
    const c = s.m.c,
      why = {
        wander: 'Strolling the streets.',
        work: 'Taking a break outside work.',
        post: 'On watch at the gate.',
      }[s.m.r];
    TW.msg = `<b>${c.name} ${'★'.repeat(c.star)}</b> · ${mood(c).e} ${mood(c).n}<br>${why} ${relLab(relV(TW.you.c.name, c.name)).e} ${relLab(relV(TW.you.c.name, c.name)).n} with ${TW.you.c.name}.<div class="irow">${b('chat', '💬 Chat')}${b('as', '🚶 Walk as ' + c.name, c.name)}</div>`;
  } else {
    const q = s.q,
      p = q.p;
    if (q.empty)
      TW.msg = `<b>Empty plot</b><br>Room for a new building.<div class="irow">${b('to', '🔨 Build here', q.key)}</div>`;
    else if (q.portal)
      TW.msg = `<b>🌀 Dungeon portal</b><br>Level ${S.unlocked} is the deepest you can reach. Monsters break out if it is not cleared in time: <b>${left()}</b>.<div class="irow">${b('to', 'Choose a level', 'portal')}</div>`;
    else if ((p && p.hp <= 0) || (q.key === 'lodge' && S.lodge.hp <= 0))
      TW.msg = `<b>${p ? BLD[p.k].e + ' ' : ''}${q.n}</b> · wrecked<br>No one can go in until it is repaired.<div class="irow">${b('to', 'Repair', q.key)}</div>`;
    else {
      const room = q.room != null && ROOMS[p ? p.k : q.room],
        extra =
          p && JOB[p.k]
            ? b('wk', 'Manage workers', q.key)
            : q.key === 'lodge'
              ? b('lg', 'Open lodge')
              : q.key === 'guard'
                ? b('df', 'Open defenses')
                : '';
      TW.msg = `<b>${p ? BLD[p.k].e + ' ' + q.n + ' · Lv ' + p.l : q.n}</b><br>${p ? BLD[p.k].d + '.' : ''}<div class="irow">${room ? b('in', '🚪 Enter', q.key) : ''}${extra}${b('to', 'Details', q.key)}</div>`;
    }
  }
  twPanel();
}
export function twAct(a, v) {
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
    TW.you.r = 'wander';
    if (m) {
      m.mine = true;
      m.path = [];
      TW.you = m;
    } else {
      const n = { c, x: TW.you.x + 30, y: TW.you.y, path: [], wait: 0, mine: true };
      TW.men.push(n);
      TW.you = n;
    }
    TW.pickWho = false;
    TW.sel = null;
    TW.msg = `You are now <b>${c.name}</b>.`;
    twPanel();
  } else if (a === 'chat' && TW.sel && TW.sel.m) {
    const a1 = TW.you.c,
      b1 = TW.sel.m.c,
      k = rk(a1.name, b1.name),
      cl = clash(a1, b1);
    if (!TW.chats[k]) {
      relAdd(a1.name, b1.name, cl ? -1 : 1.5);
      b1.hap = Math.min(100, (b1.hap ?? 50) + (cl ? -1 : 1));
    }
    TW.msg = `<b>${b1.name}:</b> “${vpick(cl ? ROOMTALK.clash : ROOMTALK.warm)}”${TW.chats[k] ? '' : cl ? '<br><small>They don’t get along.</small>' : '<br><small>They feel a little closer.</small>'}`;
    TW.chats[k] = 1;
    TW.sel.m.say = { s: cl ? '😤' : '💬', t: 2.5 };
    TW.you.say = { s: '💬', t: 2.5 };
    twPanel();
  }
}
export function twPanel() {
  const el = document.getElementById('tpan');
  if (!el || !TW) return;
  let h = TW.msg;
  if (TW.pickWho)
    h = `<b>Walk as</b><div class="ifurs">${allC()
      .map(
        c =>
          `<button class="ifur ${c === TW.you.c ? 'on' : ''}" data-ta="who" data-tv="${c.name}"><b>${iEmoji(c)}</b><span>${c.name}</span><small>${'★'.repeat(c.star)}</small></button>`,
      )
      .join('')}</div>`;
  el.innerHTML = h || '';
  el.hidden = !h;
}

// ---------- update ----------
export function twStep(dt) {
  TW.t += dt;
  TW.men.forEach(m => {
    if (m.say && (m.say.t -= dt) <= 0) m.say = null;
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
          m.wait = 2 + Math.random() * 6;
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
      if (!m.mine && m.r === 'wander' && (m.wait -= dt) <= 0) {
        const s = twRandomSpot();
        if (Math.hypot(s.x - m.x, s.y - m.y) < 500) m.path = twPath(m, s);
        else m.wait = 1;
      }
    }
  });
  if (TW.tap) TW.tap.t -= dt;
  tfxStep(dt);
}
export function twLoop(t) {
  const cv = document.getElementById('tcv');
  if (!TW || !cv || !cv.isConnected || UI.tab !== 'town') {
    if (TW) TW.raf = 0;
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
    twStep(dt);
    if (!(TW.on3d && T3 && T3.ready && !t3Broken && t3Safe(t3Draw))) twDraw();
  }
}

// ---------- drawing ----------
// The ground, streets, walls, square and trees: drawn once into an offscreen canvas.
export function twStatic() {
  const c = document.createElement('canvas');
  c.width = TWW;
  c.height = TWH;
  const g = c.getContext('2d');
  let seed = 7;
  const rr = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // Grass, with the portal field beyond the wall darker and misty.
  g.fillStyle = '#6f8f4a';
  g.fillRect(0, 0, TWW, TWH);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = rr() < 0.5 ? 'rgba(40,70,30,.18)' : 'rgba(190,210,120,.12)';
    g.fillRect(rr() * TWW, rr() * TWH, 3, 2);
  }
  g.fillStyle = 'rgba(40,30,60,.35)';
  g.fillRect(0, 0, TWW, TWALL);
  tfxGround(g, rr);
  // Cobbled streets: the high street (north gate to the lodge), the cross street (to the
  // Wildgate) and lanes to each row of plots, with worn verges.
  const street = (x, y, w, h) => {
    g.fillStyle = '#9a8c78';
    g.fillRect(x, y, w, h);
    for (let yy = y; yy < y + h; yy += 12)
      for (let xx = x + ((yy / 12) % 2) * 9; xx < x + w; xx += 18) {
        g.fillStyle = rr() < 0.5 ? '#a8998a' : '#8d8070';
        g.beginPath();
        g.ellipse(xx + 6, yy + 6, 7, 5, 0, 0, 7);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.1)';
        g.beginPath();
        g.ellipse(xx + 4, yy + 4, 3.5, 2, 0, 0, 7);
        g.fill();
      }
  };
  tfxVerges(g);
  TSTREETS.forEach(s => street(...s));
  tfxSquare(g);
  g.strokeStyle = 'rgba(60,50,40,.4)';
  g.lineWidth = 3;
  g.strokeRect(TSQ.x, TSQ.y, TSQ.w, TSQ.h);
  // Plot lots: packed earth.
  TPLOT.forEach(([cx, cy]) => {
    g.fillStyle = '#8f7a58';
    g.beginPath();
    g.ellipse(cx, cy, TLOT.w / 2 + 8, TLOT.h / 2 + 6, 0, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(70,56,36,.45)';
    g.lineWidth = 3;
    g.stroke();
    for (let i = 0; i < 60; i++) {
      g.fillStyle = rr() < 0.5 ? 'rgba(60,46,30,.3)' : 'rgba(190,170,130,.3)';
      g.fillRect(cx + (rr() - 0.5) * TLOT.w, cy + (rr() - 0.5) * TLOT.h, 2, 2);
    }
  });
  // Stone walls with crenellations, and the gates.
  const wall = (x, y, w, h) => {
    g.fillStyle = '#7d7a72';
    g.fillRect(x, y, w, h);
    // Courses of stone blocks, then the light along the top and the crenellations.
    g.strokeStyle = 'rgba(0,0,0,.2)';
    g.lineWidth = 1;
    const hz = w > h,
      len = hz ? w : h,
      dep = hz ? h : w;
    for (let r = 0; r * 8 < dep; r++) {
      g.beginPath();
      for (let i = (r % 2) * 8; i < len; i += 16)
        hz
          ? (g.moveTo(x + i, y + r * 8), g.lineTo(x + i, y + r * 8 + 8))
          : (g.moveTo(x + r * 8, y + i), g.lineTo(x + r * 8 + 8, y + i));
      hz
        ? (g.moveTo(x, y + r * 8), g.lineTo(x + w, y + r * 8))
        : (g.moveTo(x + r * 8, y), g.lineTo(x + r * 8, y + h));
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.14)';
    hz ? g.fillRect(x, y, w, 3) : g.fillRect(x, y, 3, h);
    g.fillStyle = '#9b978d';
    for (let i = 0; i < len; i += 22)
      hz ? g.fillRect(x + i, y - 6, 12, 6) : g.fillRect(x - 6, y + i, 6, 12);
    g.fillStyle = 'rgba(0,0,0,.25)';
    for (let i = 0; i < len; i += 22)
      hz ? g.fillRect(x + i, y - 1, 12, 1) : g.fillRect(x - 1, y + i, 1, 12);
    g.strokeStyle = 'rgba(0,0,0,.3)';
    g.strokeRect(x, y, w, h);
  };
  wall(0, TWALL - 12, 555, 24);
  wall(645, TWALL - 12, TWW - 645, 24);
  wall(TWW - 24, TWALL, 24, 735 - TWALL);
  wall(TWW - 24, 865, 24, TWH - 865);
  wall(0, TWALL, 24, TWH - TWALL);
  wall(0, TWH - 24, TWW, 24);
  // Gate towers at the north gate.
  [
    [532, TWALL],
    [668, TWALL],
  ].forEach(([x, y]) => {
    g.fillStyle = '#6d6a63';
    g.beginPath();
    g.arc(x, y, 26, 0, 7);
    g.fill();
    g.fillStyle = '#8a867c';
    g.beginPath();
    g.arc(x, y, 18, 0, 7);
    g.fill();
  });
  tfxScatter(g, rr);
  return c;
}
export function twBuilding(g, q) {
  const p = q.p,
    wreck = p && p.hp <= 0,
    col = p
      ? ROOF[p.k] || '#7a5a3a'
      : q.key === 'lodge'
        ? '#6a3a2a'
        : q.key === 'guard'
          ? '#56636e'
          : '#5a4a7a';
  if (q.empty) {
    g.setLineDash([8, 6]);
    g.strokeStyle = 'rgba(60,40,20,.55)';
    g.lineWidth = 2;
    rrect(g, q.x, q.y, q.w, q.h, 14);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = 'rgba(60,40,20,.5)';
    g.font = '600 13px system-ui, sans-serif';
    g.fillText('Empty plot', q.x + q.w / 2, q.y + q.h / 2);
    return;
  }
  if (q.portal) {
    const pulse = 0.6 + 0.4 * Math.sin(TW.t * 2);
    g.fillStyle = '#4a4560';
    g.beginPath();
    g.ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w / 2 + 10, q.h / 2 + 8, 0, 0, 7);
    g.fill();
    const gr = g.createRadialGradient(
      q.x + q.w / 2,
      q.y + q.h / 2,
      4,
      q.x + q.w / 2,
      q.y + q.h / 2,
      q.w / 2,
    );
    gr.addColorStop(0, `rgba(220,200,255,${pulse})`);
    gr.addColorStop(1, 'rgba(90,60,180,.9)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(q.x + q.w / 2, q.y + q.h / 2, q.w / 2, q.h / 2, 0, 0, 7);
    g.fill();
    tfxPortal(g, q);
    return;
  }
  if (q.gate) {
    g.fillStyle = '#5b4a3a';
    g.fillRect(q.x + 18, q.y, 14, q.h);
    g.fillStyle = wildNow().open ? '#9be07a' : '#6d6a63';
    g.font = '28px ' + EMOJI_FONT;
    g.fillText(wildNow().open ? '🌿' : '🚪', q.x + 25, q.y + q.h / 2);
    return;
  }
  // Shadow, walls (the roof covers them from above) and roof.
  g.fillStyle = 'rgba(0,0,0,.25)';
  if (q.round) {
    const cx = q.x + q.w / 2,
      cy = q.y + q.h / 2,
      r = q.w / 2;
    g.beginPath();
    g.ellipse(cx + 8, cy + 10, r, r * 0.9, 0, 0, 7);
    g.fill();
    g.fillStyle = '#8c8478';
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.fill();
    g.fillStyle = wreck ? '#4a4540' : col;
    g.beginPath();
    g.arc(cx, cy, r - 10, 0, 7);
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)';
    for (let a = 0; a < 8; a++) {
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(
        cx + Math.cos((a * Math.PI) / 4) * (r - 10),
        cy + Math.sin((a * Math.PI) / 4) * (r - 10),
      );
      g.stroke();
    }
  } else {
    g.fillRect(q.x + 8, q.y + 10, q.w, q.h + 4);
    g.fillStyle = wreck ? '#4a4540' : col;
    g.fillRect(q.x - 6, q.y - 6, q.w + 12, q.h / 2 + 6);
    g.fillStyle = wreck ? '#3a3530' : shade(col, -0.25);
    g.fillRect(q.x - 6, q.y + q.h / 2, q.w + 12, q.h / 2 - 6);
    tfxHouse(g, q, col, wreck);
    // Chimney with smoke where work or cooking is going on.
    const smoky =
      !wreck && (q.key === 'lodge' || (p && ['forge', 'smithy', 'apoth'].includes(p.k)));
    g.fillStyle = '#6d625a';
    g.fillRect(q.x + q.w - 34, q.y + 8, 16, 16);
    if (smoky)
      for (let i = 0; i < 4; i++) {
        const k = (TW.t * 0.4 + i / 4) % 1;
        g.fillStyle = `rgba(220,220,225,${0.45 * (1 - k)})`;
        g.beginPath();
        g.arc(q.x + q.w - 26 + k * 18, q.y + 6 - k * 50, 6 + k * 10, 0, 7);
        g.fill();
      }
  }
  // Door and sign.
  const d = { x: q.x + q.w / 2, y: q.y + q.h };
  g.fillStyle = '#3a2618';
  rrect(g, d.x - 11, d.y - 6, 22, 16, 5);
  g.fill();
  g.fillStyle = '#5a3e28';
  g.fillRect(d.x - 8, d.y - 3, 16, 13);
  g.fillStyle = '#e8c35a';
  g.fillRect(d.x + 4, d.y + 3, 2, 2);
  g.font = '20px ' + EMOJI_FONT;
  g.fillStyle = '#fff';
  const e = p ? BLD[p.k].e : { chamber: '✨', synth: '⚗️', lodge: '🏠', guard: '🛡️' }[q.key] || '';
  g.fillStyle = '#f0e6d0';
  rrect(g, d.x + 16, d.y - 18, 26, 22, 4);
  g.fill();
  g.fillText(e, d.x + 29, d.y - 7);
  if (wreck) {
    g.font = '22px ' + EMOJI_FONT;
    g.fillText('💥', q.x + q.w / 2, q.y + q.h / 2);
  }
}
export const shade = (hex, f) => {
  const n = parseInt(hex.slice(1), 16),
    c = [n >> 16, (n >> 8) & 255, n & 255].map(v =>
      Math.max(0, Math.min(255, Math.round(v * (1 + f)))),
    );
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
};
export function twDraw() {
  const cv = document.getElementById('tcv');
  if (!cv) return;
  const dpr = window.devicePixelRatio || 1,
    W = cv.clientWidth,
    H = cv.clientHeight;
  // Nothing to draw while the town has no size (it is hidden, or the screen is changing).
  if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
  }
  if (!TW.static) TW.static = twStatic();
  const sc = W / TVIEW,
    vw = W / sc,
    vh = H / sc,
    pan = document.getElementById('tpan'),
    padB = pan && !pan.hidden ? pan.offsetHeight / sc : 0;
  // The camera follows you, kept a little above the panel and inside the town.
  const x0 = Math.max(0, Math.min(TWW - vw, TW.you.x - vw / 2)),
    y0 = Math.max(-40, Math.min(TWH - vh + padB + 20, TW.you.y - (vh - padB) / 2));
  TW.vp = { sc, x0, y0 };
  const g = cv.getContext('2d');
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = '#2b2236';
  g.fillRect(0, 0, W, H);
  g.setTransform(dpr * sc, 0, 0, dpr * sc, -x0 * dpr * sc, -y0 * dpr * sc);
  g.drawImage(TW.static, 0, 0);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  // Props: well, stalls, board.
  TPROPS.forEach(q => {
    tfxProp(g, q);
    g.font = '18px ' + EMOJI_FONT;
    g.fillStyle = '#fff';
    g.fillText(q.e, q.x + q.w / 2, q.y + q.h / 2 + (q.n === 'Well' ? -12 : 0));
  });
  TW.places.forEach(q => twBuilding(g, q));
  // Banners on the gate towers and the lodge.
  tfxBanner(g, 532, TWALL - 8, 0);
  tfxBanner(g, 668, TWALL - 8, 1);
  tfxBanner(g, TFIX.lodge.x + 30, TFIX.lodge.y + 20, 2);
  // Lamps.
  TW.flick = TLAMPS.map(([x, y], i) => tfxLamp(g, x, y, i));
  tfxGroundFx(g);
  if (TW.tap && TW.tap.t > 0) tfxTap(g, TW.tap);
  // Champions and trees, back to front, so you can walk behind a tree.
  [
    ...TW.men.map(m => ({ y: m.y, m })),
    ...TTREES.map(([x, y], i) => ({ y: y + 14, tr: [x, y, i] })),
  ]
    .sort((a, b) => a.y - b.y)
    .forEach(o => (o.m ? tfxMan(g, o.m) : tfxTree(g, ...o.tr)));
  tfxAir(g, x0, y0, vw, vh);
  twSky(g, x0, y0, vw, vh);
  tfxVignette(g, x0, y0, vw, vh);
  // While the 3D art is still loading, say so (the flat town is shown meanwhile).
  if (TW.on3d && T3 && !T3.ready && !t3Broken) twLoading(g, dpr, W);
}
// Under the resource bar, where the tips panel never covers it.
export function twLoading(g, dpr, W) {
  const dots = '.'.repeat(1 + (Math.floor(performance.now() / 400) % 3)),
    txt = t('load.3d') + dots;
  g.save();
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.font = '700 13px "Nunito Sans", system-ui, sans-serif';
  const w = g.measureText(t('load.3d') + '...').width + 24;
  g.fillStyle = 'rgba(20, 30, 40, 0.72)';
  g.beginPath();
  g.roundRect((W - w) / 2, 52, w, 26, 13);
  g.fill();
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'left';
  g.fillText(txt, (W - w) / 2 + 12, 65);
  g.restore();
}
// Time of day and weather over the town: night darkness with lamp and window light, rain, snow, fog.
export function twSky(g, x0, y0, vw, vh) {
  const wq = wxNow(),
    dark = { night: 0.72, dusk: 0.32, dawn: 0.25, day: 0 }[wq.phase] || 0;
  if (dark) {
    const c = (TW.dark = TW.dark || document.createElement('canvas'));
    c.width = Math.ceil(vw);
    c.height = Math.ceil(vh);
    const d = c.getContext('2d');
    d.fillStyle = wq.phase === 'dusk' ? `rgba(60,30,60,${dark})` : `rgba(12,14,40,${dark})`;
    d.fillRect(0, 0, c.width, c.height);
    d.globalCompositeOperation = 'destination-out';
    const glow = (x, y, r) => {
      const gr = d.createRadialGradient(x - x0, y - y0, 2, x - x0, y - y0, r);
      gr.addColorStop(0, 'rgba(0,0,0,.9)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = gr;
      d.fillRect(x - x0 - r, y - y0 - r, r * 2, r * 2);
    };
    TLAMPS.forEach(([x, y], i) => glow(x, y, 80 * ((TW.flick && TW.flick[i]) || 1)));
    TW.places.forEach(q => {
      if (q.portal) glow(q.x + q.w / 2, q.y + q.h / 2, 130);
      else if (!q.empty && !q.gate && !(q.p && q.p.hp <= 0)) glow(q.x + q.w / 2, q.y + q.h + 6, 50);
      tfxWindows(q).forEach(w => glow(w.x + 6, w.y + 12, 34));
    });
    TW.men.forEach(m => m.mine && glow(m.x, m.y, 70));
    d.globalCompositeOperation = 'source-over';
    g.drawImage(c, x0, y0);
    // Warm light where the lamps are.
    g.globalCompositeOperation = 'lighter';
    TLAMPS.forEach(([x, y], i) => {
      const f = (TW.flick && TW.flick[i]) || 1,
        gr = g.createRadialGradient(x, y, 2, x, y, 60);
      gr.addColorStop(0, `rgba(255,180,80,${0.4 * dark * f})`);
      gr.addColorStop(1, 'rgba(255,190,90,0)');
      g.fillStyle = gr;
      g.fillRect(x - 60, y - 60, 120, 120);
    });
    TW.places.forEach(q =>
      tfxWindows(q).forEach(w => {
        const gr = g.createRadialGradient(w.x + 6, w.y + 8, 1, w.x + 6, w.y + 14, 26);
        gr.addColorStop(0, `rgba(255,190,90,${0.35 * dark})`);
        gr.addColorStop(1, 'rgba(255,190,90,0)');
        g.fillStyle = gr;
        g.fillRect(w.x - 20, w.y - 12, 52, 52);
      }),
    );
    g.globalCompositeOperation = 'source-over';
  }
  tfxNight(g, x0, y0, vw, vh, dark);
  if (wq.k === 'rain' || wq.k === 'storm' || wq.k === 'snow') {
    const n = wq.k === 'storm' ? 140 : 90,
      snow = wq.k === 'snow';
    g.strokeStyle = 'rgba(200,215,255,.45)';
    g.fillStyle = 'rgba(255,255,255,.8)';
    g.lineWidth = 1;
    for (let i = 0; i < n; i++) {
      const sx = (i * 97.3 + TW.t * (snow ? 20 : 60)) % vw,
        sy = (i * 53.7 + TW.t * (snow ? 40 : 420)) % vh;
      if (snow) {
        g.beginPath();
        g.arc(x0 + sx, y0 + sy, 1.6, 0, 7);
        g.fill();
      } else {
        g.beginPath();
        g.moveTo(x0 + sx, y0 + sy);
        g.lineTo(x0 + sx - 4, y0 + sy + 12);
        g.stroke();
      }
    }
  }
  if (wq.k === 'fog') {
    g.fillStyle = 'rgba(220,220,230,.28)';
    g.fillRect(x0, y0, vw, vh);
  }
}
