// The map of Stonebridge seen from above: the Town tab's Map, and the whole town on phones without
// 3D. It is drawn from the same numbers as the 3D town (js/stonebridge.js and the grey box's
// js/stonebridgeplaces.js): the Great Square, its streets and the ring road, the raised north
// terrace, every building's outline, the trees, the stalls and the eight building lots. Each of
// the town's places is a button on it (where js/stonebridgespots.js's placeSpots puts it). The map is
// larger than the screen: a finger drags it, and it opens on the Great Square.
import { roadGate, trail } from './road.js';
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { PLACES } from './stonebridgeplaces.js';
import { CARTS, ROWS, SB, TERRACE, at, curtain } from './stonebridge.js';
import { RING_ROAD, COURTS, LANDMARKS, LANES, laneLine } from './stonebridgelanes.js';
import { SQ, walkSeconds } from './square3d.js';
import { standing } from './stonebridgebuilt.js';
import { route } from './stonebridgeroute.js';
import { DRAWN } from './stonebridgeground.js';
import { GARDENS } from './stonebridgetrim.js';
import { HUNG, SMALL, WAITS, outline, placeSpots } from './stonebridgespots.js';

// The part of town the map shows (x, z its north-west corner, w and h its size in the town's
// units), and how many pixels each unit takes.
export const VIEW = { x: -65, z: -65, w: 130, h: 130, px: 8.5 };
/** Where a point of the town is on the map, in percent of the map's width and height. */
export const mapPct = (/** @type {number} */ x, /** @type {number} */ z) =>
  /** @type {[number, number]} */ ([((x - VIEW.x) / VIEW.w) * 100, ((z - VIEW.z) / VIEW.h) * 100]);

// The town's fixed places: their sign on the map.
const SIGN = { chamber: '✨', synth: '🔮', guard: '🛡️', lodge: '🛏️', wild: '🧭', portal: '🌀' };
// Roof colours by model (houses share theirs); trees, stalls and the rest are drawn their own way.
const ROOF = {
  inn: '#9b4a32',
  tavern: '#8a5a2c',
  bank: '#5d6470',
  blacksmith: '#4a4a52',
  apothecary: '#4f7f5a',
  enchanter: '#4b3f8f',
  'town-hall': '#7a5a3a',
  'budget-inn': '#86603e',
  'explorers-guild': '#3f6a7a',
};
// A single set of small ink drawings for the whole sheet. Roofs and shop awnings
// use a 10 by 10 grid, fitted to each building's four corners below.
const ink = `<defs>
  <pattern id="sbPaper" width="7" height="6" patternUnits="userSpaceOnUse">
    <path d="M1 1h.55m3 1.5h.3M.3 4.8h.25M4 5h.6M2.5 3.3h.25" stroke="#674924" stroke-width=".12" opacity=".19"/>
  </pattern>
  <pattern id="sbHatch" width=".68" height=".68" patternUnits="userSpaceOnUse">
    <path d="M0 .68L.68 0" stroke="#664c32" stroke-width=".11" opacity=".32"/>
  </pattern>
  <g id="sbRoof" stroke="#553b2a" stroke-linejoin="round" stroke-width=".35">
    <path d="M0 0H10V10H0Z" fill="currentColor"/>
    <path d="M0 0H10L8 5H2Z" fill="#fff3bc" fill-opacity=".24"/>
    <path d="M0 10H10L8 5H2Z" fill="#381f1c" fill-opacity=".18"/>
    <path d="M2 4.4H8" stroke="#ffe4ac" opacity=".75"/>
    <path d="M7.1 2h1.5v1.7H7.1z" fill="#6d4e35"/>
  </g>
  <g id="sbStall">
    <path d="M0 0H10V10H0Z" fill="currentColor" stroke="#63412a" stroke-width=".6"/>
    <path d="M3 .3V9.7M7 .3V9.7" stroke="#ffecbd" stroke-width="1.7"/>
    <path d="M0 6H10V10H0Z" fill="#42291c" opacity=".28"/>
  </g>
  <g id="sbTree">
    <circle cx=".15" cy=".22" r="1.04" fill="#674825" opacity=".25"/>
    <path d="M-.85-.35Q-.75-.96-.2-.84Q.35-1.19.62-.64Q1.2-.43.91.12Q1.03.67.41.8Q.01 1.2-.46.8Q-1.06.66-.87.16Q-1.15-.09-.85-.35Z" fill="#486c51" stroke="#394936" stroke-width=".09"/>
    <circle cx="-.16" cy="-.17" r=".63" fill="#87a263"/>
    <path d="M-.65-.24Q-.5-.7.05-.57M-.47.4Q-.05.74.36.31" stroke="#c2c584" stroke-width=".11" fill="none"/>
  </g>
  <g id="sbCart" stroke="#563b28" stroke-width=".2">
    <path d="M-.38 .5V1.5M.38 .5V1.5M-.76-.62v1M.76-.62v1"/>
    <path d="M-.56-.84H.56V.56H-.56Z" fill="#bc8850"/>
    <path d="M-.35-.55L.35.24M.35-.55L-.35.24" stroke="#f8d998"/>
  </g>
  <g id="sbBasin" fill="none">
    <circle r="4.4" stroke="#8e6b44" stroke-width=".65"/>
    <circle r="4.4" stroke="#f8db99" stroke-width=".38" stroke-dasharray=".55 .09"/>
    <path d="M0-4L.9-2.1 2.8-2.8 2.1-.9 4 0 2.1.9 2.8 2.8 .9 2.1 0 4-.9 2.1-2.8 2.8-2.1.9-4 0-2.1-.9-2.8-2.8-.9-2.1Z" fill="#a5804e"/>
    <circle r="1.53" fill="#498281" stroke="#594432" stroke-width=".18"/>
    <circle r="1.08" stroke="#c3dec4" stroke-width=".14"/>
    <circle r=".52" fill="#fbeecc" stroke="#5c5237" stroke-width=".16"/>
  </g>
</defs>`;

// The SVG plane faces south. Applying the local axes this way preserves the
// direction of the roof even for houses pointing back towards the square.
function stamp(
  /** @type {string} */ symbol,
  /** @type {[number, number][]} */ corners,
  /** @type {string} */ color,
) {
  const [[x, z], [x1, z1], , [x2, z2]] = corners;
  const axes = [x1 - x, z1 - z, x2 - x, z2 - z].map(n => f1(n) / 10).join(' ');
  return `<use href="#${symbol}" color="${color}" transform="matrix(${axes} ${f1(x)} ${f1(z)})"/>`;
}

const f1 = (/** @type {number} */ v) => Math.round(v * 10) / 10;
const pts = (/** @type {[number, number][]} */ ps) =>
  ps.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
// The corners of a rectangle w by d at (x, z), turned by turn (as the 3D town turns it).
function box(
  /** @type {number} */ x,
  /** @type {number} */ z,
  /** @type {number} */ turn,
  /** @type {number} */ w,
  /** @type {number} */ d,
) {
  const c = Math.cos(turn),
    s = Math.sin(turn);
  return /** @type {[number, number][]} */ (
    [
      [-w / 2, -d / 2],
      [w / 2, -d / 2],
      [w / 2, d / 2],
      [-w / 2, d / 2],
    ].map(([u, v]) => [x + u * c + v * s, z - u * s + v * c])
  );
}
// A ring between two radii and two bearings, as a polygon.
function band(
  /** @type {number} */ from,
  /** @type {number} */ to,
  /** @type {number} */ r0,
  /** @type {number} */ r1,
) {
  const span = (to - from + 360) % 360,
    n = Math.max(2, Math.ceil(span / 2)),
    outer = [],
    inner = [];
  for (let i = 0; i <= n; i++) {
    const deg = from + (span * i) / n;
    outer.push(at(deg, r1));
    inner.unshift(at(deg, r0));
  }
  return pts([...outer, ...inner]);
}

// Outline the masonry with the same joints as the street view. Draw the wall over
// the road ends. The towers and oak bars are landmarks, with no travel buttons.
function wallInk(radius) {
  const stones = curtain(),
    towers = [];
  for (const { deg, gate, watch, landmark } of stones) {
    if (!gate && !watch) continue;
    towers.push(`<g transform="rotate(${f1(deg)}) translate(0 -${radius})">`);
    if (gate)
      towers.push(
        '<rect x="-3.6" y="-1.15" width="7.2" height="2.3" rx=".25" fill="#763c2b" stroke="#3e3430" stroke-width=".35"/><path stroke="#f3ca7b" stroke-width=".42" d="M-1.6 0H1.6M0-.8V.8"/>',
      );
    for (const dx of gate ? [-3.45, 3.45] : [0]) towers.push(`<use href="#sbWatch" x="${dx}"/>`);
    if (landmark === 'mill')
      towers.push(
        '<path d="M-5.3-1.28l3.7 2.56M-4.75 1.85l2.6-3.7" stroke="#ecd5a3" stroke-width=".6"/>',
      );
    if (landmark === 'belfry')
      towers.push(
        '<path fill="#4b887b" stroke="#f8d471" stroke-width=".28" d="M-3.45-1.58l1.58 1.58-1.58 1.58L-5 0Z"/>',
      );
    if (gate)
      towers.push(
        `<text y="-3.15" class="sbn" ${deg > 90 && deg < 270 ? 'transform="rotate(180 0 -3.8)"' : ''}>${t('sbm.gate.' + deg)}</text>`,
      );
    towers.push('</g>');
  }
  return `<defs><polygon id="sbCurtain" points="${pts(stones.map(s => at(s.deg - s.span / 2, radius)))}"/>
  <g id="sbWatch" stroke="#443d35"><circle r="1.84" fill="#c9c4aa" stroke-width=".38"/><circle r="1.16" fill="#615e55" stroke-width=".18"/><circle r="1.56" fill="none" stroke-width=".47" stroke-dasharray=".73 .5"/></g></defs>
  <g fill="none" stroke-linejoin="round">
    <use href="#sbCurtain" stroke="#433f3a" stroke-width="2.5"/>
    <use href="#sbCurtain" stroke="#999380" stroke-width="1.9"/>
    <use href="#sbCurtain" stroke="#f0e3c6" stroke-width="1.22" stroke-dasharray=".83 .59"/>
  </g>${towers.join('')}`;
}

let ground = '';
// The town's ground and buildings: they never change, so they are drawn once.
function groundSvg() {
  if (ground) return ground;
  const { x, z, w, h } = VIEW,
    out = [];
  const radius = DRAWN[0].r;
  out.push(
    ink,
    `<rect x="${x}" y="${z}" width="${w}" height="${h}" fill="#ada892"/>
  <rect x="${x}" y="${z}" width="${w}" height="${h}" fill="url(#sbHatch)" opacity=".48"/>
  <circle r="${radius}" class="sbg"/>`,
  );
  out.push(
    `<polygon points="${band(TERRACE.from, TERRACE.to, TERRACE.edge, radius)}" class="sbt"/>`,
  );
  for (const { ground: surface, outline: corners } of COURTS) {
    const color = surface === 'grass' ? '#95a369' : surface === 'boards' ? '#b37c4e' : '#b2a58e';
    out.push(
      `<polygon points="${pts(corners)}" fill="${color}" stroke="#736345" stroke-width=".19"/>`,
    );
  }
  // The gardens behind the houses (js/stonebridgetrim.js).
  for (const [x, z, turn, w, d] of GARDENS)
    out.push(
      `<rect x="${-w / 2}" y="${-d / 2}" width="${w}" height="${d}" transform="translate(${x} ${z}) rotate(${f1((-turn * 180) / Math.PI)})" fill="#95a369" stroke="#736345" stroke-width=".19"/>`,
    );
  // The back lanes, under the streets they open onto.
  for (const [wider, color] of /** @type {[number, string][]} */ ([
    [0.35, '#a98a5c'],
    [0, '#eed8ab'],
  ]))
    for (const { width, points } of LANES)
      out.push(
        `<polyline points="${pts(laneLine(points))}" fill="none" stroke="${color}" stroke-width="${f1(width + wider)}" stroke-linejoin="round" stroke-linecap="round"/>`,
      );
  // Stroke the seven spokes and ring together so the paving meets cleanly.
  const roads = SB.streets
    .map(s => `M${pts([at(s.deg, SB.square - 1), at(s.deg, radius)])}`)
    .join('');
  out.push(`<defs><path id="sbRoad" d="${roads}M${pts(RING_ROAD)}Z" fill="none" stroke="inherit" stroke-width="inherit"/></defs>
    <use href="#sbRoad" stroke="#937349" stroke-width="${SB.street + 0.42}"/>
    <use href="#sbRoad" class="sbr" stroke-width="${SB.street}"/>
    <path class="sbq" d="M-20 -2L-17 -10 -11 -15 -4 -19 5 -19 13 -15 18 -8 20 -2 19 5 15 10 13 15 8 18 3 20 -6 19 -12 15 -17 11 -20 3Z"/>
    <path d="M0 20Q-1.7 13-3.6 4.3M-20-.8Q-10-2-4 3M20-.7Q13-2 5 1M-15 13Q-11 8-3 4M13 15Q9 17 0 12M0-20Q2.8-11 3.3-4M13-15Q9-7 0-6M13 15Q11 9 13-1M4 5.8Q9 6.6 13 6.2" stroke="#f9ebc9" stroke-width="2.4" fill="none"/>
    <rect x="${x}" y="${z}" width="${w}" height="${h}" fill="url(#sbPaper)"/>`);
  out.push(wallInk(radius));
  // The building lots: bare ground with a dashed edge.
  for (const [lx, lz, turn, lw, ld] of PLACES.lots)
    out.push(`<polygon points="${pts(box(lx, lz, turn, lw, ld))}" class="sbl"/>`);
  // Every building, tree, stall and stair, seen from above.
  const houses = ['#a75e41', '#b58053', '#99634d', '#a86b4b', '#8c6654'];
  let house = 0;
  for (const [name, ...m] of PLACES.placed) {
    if (name === 'terrace-wall' || HUNG.test(name) || (name !== 'bench' && SMALL.test(name)))
      continue;
    const o = outline(name, m);
    const [cx, cz] = o.mid.map(f1);
    if (/^tree/.test(name)) {
      const radius = Math.max(0.9, Math.hypot(o.corners[0][0] - cx, o.corners[0][1] - cz) * 0.6);
      out.push(`<use href="#sbTree" transform="translate(${cx} ${cz}) scale(${f1(radius)})"/>`);
    } else if (name === 'fountain') out.push(`<use href="#sbBasin" x="${cx}" y="${cz}"/>`);
    else if (/^market/.test(name)) {
      const color =
        name === 'market-stall' ? '#a84430' : name === 'market-stall-cloth' ? '#39777c' : '#758340';
      out.push(stamp('sbStall', o.corners, color));
    } else if (/^stair/.test(name)) out.push(`<polygon points="${pts(o.corners)}" class="sbs"/>`);
    else if (name === 'bench' || name === 'notice-board')
      out.push(
        `<polygon points="${pts(o.corners)}" fill="#926038" stroke="#5c422e" stroke-width=".12"/>`,
      );
    else {
      const color =
        /** @type {Record<string, string>} */ (ROOF)[name] || houses[house++ % houses.length];
      out.push(stamp('sbRoof', o.corners, color));
    }
  }
  // Extra homes and carts share their positions and turns with the walk grid.
  const b = PLACES.models['house-a'].box;
  for (const [x, z, yaw, k] of ROWS)
    out.push(
      stamp(
        'sbRoof',
        box(x, z, yaw, (b[3] - b[0]) * k, (b[5] - b[2]) * k),
        houses[house++ % houses.length],
      ),
    );
  for (const [x, z, yaw] of CARTS)
    out.push(
      `<use href="#sbCart" transform="translate(${x} ${z}) rotate(${f1((-yaw * 180) / Math.PI)})"/>`,
    );
  // Names of the town's other buildings (not places of the game yet).
  const named = [
    ['tavern', t('sbm.tavern')],
    ['bank', t('sbm.bank')],
  ];
  for (const [model, label] of named) {
    const m = PLACES.placed.find(p => p[0] === model);
    if (!m) continue;
    const o = outline(model, /** @type {number[]} */ (m.slice(1)));
    out.push(`<text x="${f1(o.mid[0])}" y="${f1(o.mid[1] + 4.2)}" class="sbn">${label}</text>`);
  }
  out.push(`<text x="0.4" y="-5.55" class="sbn sq">${t('sbm.square')}</text>`);
  ground = `<svg class="sbsvg" viewBox="${x} ${z} ${w} ${h}" aria-hidden="true">${out.join('')}</svg>`;
  return ground;
}

// A place's button on the map.
function pin(
  /** @type {string | number} */ key,
  /** @type {[number, number]} */ spot,
  /** @type {string} */ sign,
  /** @type {string} */ label,
  /** @type {string} */ name,
  /** @type {string} */ extra,
  /** @type {string} */ cls,
) {
  const [l, tp] = mapPct(spot[0], spot[1]);
  return `<button class="sbp ${cls} ${UI.msel === key ? 'on' : ''}" style="left:${f1(l)}%;top:${f1(tp)}%" data-sel="${key}" aria-label="${name}"><span class="sbi" aria-hidden="true">${sign}</span>${label ? `<span class="sbb">${label}</span>` : ''}${extra}</button>`;
}

/**
 * The map's moving part: the place buttons, drawn again whenever the town changes.
 * @param {{ wrecked: (k: string | number) => boolean,
 *   bar: (k: string | number) => string }} how what each place shows (from js/map.js)
 */
function pinsHtml(how) {
  const spots = placeSpots(S.plots),
    out = [];
  for (const k of /** @type {(keyof typeof SIGN)[]} */ (Object.keys(SIGN))) {
    const s = spots[k];
    if (!s) continue;
    const cls = how.wrecked(k) ? 'wreck' : '';
    out.push(pin(k, s.at, SIGN[k], t('map.' + k), t('map.' + k), how.bar(k), 'fx ' + cls));
  }
  // A workshop nothing is built for yet: its name from the start, and what it waits for.
  for (const k in WAITS) {
    const s = spots[k];
    if (s) out.push(pin(k, s.at, BLD[WAITS[k]].e, t('sbm.' + k), t('sbm.' + k), '', 'fx wait'));
  }
  S.plots.forEach((p, i) => {
    const s = spots[i];
    if (!s) return;
    if (!p) {
      out.push(pin(i, s.at, '+', '', t('map.empty'), '', 'lot'));
      return;
    }
    const wreck = p.hp <= 0;
    out.push(
      pin(
        i,
        s.at,
        BLD[p.k].e,
        wreck ? t('map.wrecked') : t('map.lv', { lv: p.l }),
        t('map.plot', { name: BLD[p.k].n, lv: p.l }),
        how.bar(i),
        wreck ? 'wreck' : '',
      ),
    );
  });
  return out.join('');
}

// Guards on patrol walk out along three streets and back (css/effects.css moves them).
function guardsHtml(/** @type {number} */ n) {
  return [272, 180, 88]
    .slice(0, n)
    .map((deg, i) => {
      const [x0, y0] = mapPct(...at(deg, SB.square + 1)),
        [x1, y1] = mapPct(...at(deg, i === 2 ? 34 : 40));
      return `<span class="pt pt${i}" style="--x0:${f1(x0)}%;--y0:${f1(y0)}%;--x1:${f1(x1)}%;--y1:${f1(y1)}%" aria-hidden="true">💂</span>`;
    })
    .join('');
}

/**
 * The whole map: the scrolling view, the town and its places, the guards on patrol and what else
 * walks it (walkers, from js/wanderview.js).
 * @param {Parameters<typeof pinsHtml>[0]} how @param {number} guards @param {string} walkers
 */
export function sbMapHtml(how, guards, walkers) {
  const w = Math.round(VIEW.w * VIEW.px),
    h = Math.round(VIEW.h * VIEW.px);
  const [l, tp] = mapPct(...at(trail.gate, 56));
  const gate = roadGate(trail.gate)
    ? `<button class="roadGate" style="left:${l}%;top:${tp}%" data-act="road">${t('sbm.gate.' + trail.gate)} · ${t('field.road.set')}</button>`
    : '';
  return `<div class="sbmv" role="region" aria-label="${t('sbm.aria')}"><div class="sbmap" style="--w:${w}px;aspect-ratio:${w}/${h}">${groundSvg()}${pinsHtml(how)}${guardsHtml(guards)}${walkers}${gate}</div></div>`;
}

// Look around on the flat map even when street walking is unavailable.
export function landmarkGuide(root, walk) {
  const view = root.querySelector('.sbmv');
  if (!view || UI.msel != null || root.querySelector('.ip,.bb:not(.slim)')) return;
  const tools = document.createElement('div');
  tools.className = 'sbFinder';
  const select = document.createElement('select');
  select.setAttribute('aria-label', t('sbm.find'));
  select.add(new Option(t('sbm.find'), ''));
  for (const point of LANDMARKS) select.add(new Option(t(point.key), point.key));
  const go = document.createElement('button');
  go.type = 'button';
  go.setAttribute('aria-live', 'polite');
  go.hidden = true;
  tools.append(select, go);
  root.append(tools);
  const marker = document.createElement('span');
  marker.className = 'sbTarget';
  marker.hidden = true;
  const sheet = view.firstElementChild;
  sheet.append(marker);
  const selected = () => LANDMARKS.find(p => p.key === select.value);
  select.onchange = () => {
    const point = selected();
    marker.hidden = !point;
    sheet.querySelector('.sbRoute')?.remove();
    go.hidden = !point || !root.querySelector('[data-act="walk"]');
    // Leave space for the HUD and the bottom toolbar even at the north
    // and south gates. Store scroll relative to the parchment.
    const previous = view.scrollTop - sheet.offsetTop;
    view.style.paddingBlock = point ? '72px' : '';
    if (!point) {
      view.scrollTop = previous;
      return;
    }
    if (!go.hidden) {
      // A map-only build or demolition can precede the next street scene.
      standing(S.plots);
      const path = route(SQ.x, SQ.z, ...point.door);
      const here = Math.hypot(SQ.x - point.door[0], SQ.z - point.door[1]) <= 1.3;
      const end = path[path.length - 1];
      const reachable = end && Math.hypot(end[0] - point.door[0], end[1] - point.door[1]) <= 1.3;
      go.disabled = here || !reachable;
      go.textContent = here
        ? t('sbm.here')
        : reachable
          ? t('sbm.walk', { seconds: walkSeconds(path) })
          : t('sbm.blocked');
      const line = go.disabled ? '' : [[SQ.x, SQ.z], ...path].join(' ');
      sheet.insertAdjacentHTML(
        'beforeend',
        `<svg class="sbsvg sbRoute" viewBox="${VIEW.x} ${VIEW.z} ${VIEW.w} ${VIEW.h}" aria-hidden="true">
        ${line ? `<polyline points="${line}"/><polyline points="${line}" stroke="#ffdb73" stroke-width=".38" stroke-dasharray=".7 .7"/>` : ''}
        <circle cx="${SQ.x}" cy="${SQ.z}" r=".8" fill="#246875" stroke="#fff0bf" stroke-width=".26"/>
      </svg>`,
      );
    }
    const [l, tp] = mapPct(...point.door);
    marker.style.left = l + '%';
    marker.style.top = tp + '%';
    view.scrollLeft = (sheet.offsetWidth * l) / 100 - view.clientWidth / 2;
    view.scrollTop = sheet.offsetTop + (sheet.offsetHeight * tp) / 100 - view.clientHeight / 2;
    UI.mscroll = { l: view.scrollLeft, t: view.scrollTop - sheet.offsetTop };
  };
  go.onclick = () => {
    const point = selected();
    if (point && !go.hidden && !go.disabled) walk(point);
  };
}

let shownSel = /** @type {string | number | null} */ (null);
/**
 * After the map is drawn: it opens where it was (or on the Great Square), and keeps where it is
 * dragged to (UI.mscroll) for the next time it is drawn. A place newly picked (here or from
 * another screen) is brought into sight beside its panel, if it was off screen or under it.
 * @param {HTMLElement} root
 */
export function sbMapBind(root) {
  const v = /** @type {HTMLElement | null} */ (root.querySelector('.sbmv'));
  if (!v) return;
  const inner = /** @type {HTMLElement} */ (v.firstElementChild),
    W = inner.offsetWidth,
    H = inner.offsetHeight;
  const pick = /** @type {HTMLElement | null} */ (v.querySelector('.sbp.on, .wkr.on'));
  // (Until a finger moves it, it stays on the square: also when the screen or the text changes size.)
  if (!UI.mscroll || (UI.mscroll.home && !pick)) {
    const [l, tp] = mapPct(0, 0);
    UI.mscroll = {
      l: (l / 100) * W - v.clientWidth / 2,
      t: (tp / 100) * H - v.clientHeight / 2,
      home: true,
    };
  }
  if (UI.msel !== shownSel && pick) {
    const panel = /** @type {HTMLElement | null} */ (root.querySelector('.ip')),
      pw = panel ? panel.offsetWidth + 12 : 0,
      onRight = !!panel && panel.classList.contains('r'),
      x = (parseFloat(pick.style.left) / 100) * W,
      y = (parseFloat(pick.style.top) / 100) * H,
      // The part of the view the panel leaves free.
      free0 = onRight ? 0 : pw,
      free1 = v.clientWidth - (onRight ? pw : 0),
      // What the bar or the building cards at the foot leave free.
      foot = root.querySelector('.bb')?.getBoundingClientRect().top ?? Infinity,
      free2 = Math.min(v.clientHeight, foot - v.getBoundingClientRect().top),
      sx = x - UI.mscroll.l,
      sy = y - UI.mscroll.t;
    const { l, t } = UI.mscroll;
    if (sx < free0 + 30 || sx > free1 - 30) UI.mscroll.l = x - (free0 + free1) / 2;
    if (sy < 60 || sy > free2 - 30) UI.mscroll.t = y - (30 + free2) / 2;
    if (UI.mscroll.l !== l || UI.mscroll.t !== t) UI.mscroll.home = false;
  }
  shownSel = UI.msel;
  v.scrollLeft = UI.mscroll.l;
  v.scrollTop = UI.mscroll.t;
  // The guide's tip floats over the top left of the map: the square's name opens just below it.
  const home = !!UI.mscroll.home,
    name = home && !pick && v.querySelector('.sbn.sq')?.getBoundingClientRect(),
    tip = document.getElementById('fsay')?.getBoundingClientRect();
  if (name && tip?.height && tip.right > name.left && tip.left < name.right)
    v.scrollTop -= Math.max(0, tip.bottom + 4 - name.top);
  // Where the browser kept it (it stops at the map's edges).
  const kept = (UI.mscroll = { l: v.scrollLeft, t: v.scrollTop - inner.offsetTop, home });
  v.addEventListener(
    'scroll',
    () => {
      const now = { l: v.scrollLeft, t: v.scrollTop - inner.offsetTop };
      // (The browser also tells of where the map was just put: only a finger takes it from home.)
      UI.mscroll = { ...now, home: kept.home && now.l === kept.l && now.t === kept.t };
    },
    {
      passive: true,
    },
  );
}
