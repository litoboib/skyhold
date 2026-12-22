// The map of Stonebridge seen from above: the Town tab's Map, and the whole town on phones without
// 3D. It is drawn from the same numbers as the 3D town (js/stonebridge.js and the grey box's
// js/stonebridgeplaces.js): the Great Square, its streets and the ring road, the raised north
// terrace, every building's outline, the trees, the stalls and the eight building lots. Each of
// the town's places is a button on it (where js/stonebridge.js's placeSpots puts it). The map is
// larger than the screen: a finger drags it, and it opens on the Great Square.
import { t } from './text.js';
import { BLD } from './buildings.js';
import { S } from './core.js';
import { UI } from './dom.js';
import { PLACES } from './stonebridgeplaces.js';
import { SB, TERRACE, at, outline, placeSpots } from './stonebridge.js';

// The part of town the map shows (x, z its north-west corner, w and h its size in the town's
// units), and how many pixels each unit takes.
export const VIEW = { x: -60, z: -34, w: 96, h: 92, px: 8.5 };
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
// Models the map leaves out: too small to see, or drawn as part of the ground (terrace walls).
const SKIP = /^(lamp|bench|terrace-wall)$/;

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

let ground = '';
// The town's ground and buildings: they never change, so they are drawn once.
function groundSvg() {
  if (ground) return ground;
  const { x, z, w, h } = VIEW,
    out = [];
  out.push(`<rect x="${x}" y="${z}" width="${w}" height="${h}" class="sbg"/>`);
  // The north terrace stands higher: a lighter ground with a darker edge.
  out.push(`<polygon points="${band(TERRACE.from, TERRACE.to, TERRACE.edge, 140)}" class="sbt"/>`);
  // The streets out of the square and the ring road.
  for (const s of SB.streets) {
    const [ax, az] = at(s.deg, SB.square - 1),
      [bx, bz] = at(s.deg, 140);
    out.push(
      `<line x1="${f1(ax)}" y1="${f1(az)}" x2="${f1(bx)}" y2="${f1(bz)}" class="sbr" stroke-width="${SB.street}"/>`,
    );
  }
  out.push(`<circle r="${SB.ring}" class="sbr" stroke-width="${SB.street}" fill="none"/>`);
  // The Great Square, paved.
  out.push(`<circle r="${SB.square}" class="sbq"/>`);
  // The building lots: bare ground with a dashed edge.
  for (const [lx, lz, turn, lw, ld] of PLACES.lots)
    out.push(`<polygon points="${pts(box(lx, lz, turn, lw, ld))}" class="sbl"/>`);
  // Every building, tree, stall and stair, seen from above.
  for (const [name, ...m] of PLACES.placed) {
    if (SKIP.test(name)) continue;
    const o = outline(name, m);
    if (/^tree/.test(name)) {
      const r = Math.max(
        0.9,
        Math.hypot(o.corners[0][0] - o.mid[0], o.corners[0][1] - o.mid[1]) * 0.6,
      );
      out.push(`<circle cx="${f1(o.mid[0])}" cy="${f1(o.mid[1])}" r="${f1(r)}" class="sbtr"/>`);
    } else if (name === 'fountain')
      out.push(`<circle cx="${f1(o.mid[0])}" cy="${f1(o.mid[1])}" r="1.6" class="sbw"/>`);
    else {
      const cls = /^stair/.test(name)
          ? 'sbs'
          : /^market/.test(name)
            ? name === 'market-stall'
              ? 'sbm0'
              : name === 'market-stall-cloth'
                ? 'sbm1'
                : 'sbm2'
            : 'sbh',
        fill = /** @type {Record<string, string>} */ (ROOF)[name];
      out.push(
        `<polygon points="${pts(o.corners)}" class="${cls}"${fill ? ` style="fill:${fill}"` : ''}/>`,
      );
    }
  }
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
  out.push(`<text x="0" y="${-SB.square + 3.4}" class="sbn sq">${t('sbm.square')}</text>`);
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
 * @param {{ wrecked: (k: string | number) => boolean, open: (k: string) => boolean,
 *   bar: (k: string | number) => string }} how what each place shows (from js/map.js)
 */
function pinsHtml(how) {
  const spots = placeSpots(S.plots),
    out = [];
  for (const k of /** @type {(keyof typeof SIGN)[]} */ (Object.keys(SIGN))) {
    const s = spots[k];
    if (!s) continue;
    const cls = (how.wrecked(k) ? 'wreck ' : '') + (how.open(k) ? 'gopen' : '');
    out.push(pin(k, s.at, SIGN[k], t('map.' + k), t('map.' + k), how.bar(k), 'fx ' + cls));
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
  return `<div class="sbmv" role="region" aria-label="${t('sbm.aria')}"><div class="sbmap" style="width:${w}px;height:${h}px">${groundSvg()}${pinsHtml(how)}${guardsHtml(guards)}${walkers}</div></div>`;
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
  if (!UI.mscroll) {
    const [l, tp] = mapPct(0, 0);
    UI.mscroll = { l: (l / 100) * W - v.clientWidth / 2, t: (tp / 100) * H - v.clientHeight / 2 };
  }
  const pick = /** @type {HTMLElement | null} */ (v.querySelector('.sbp.on, .wkr.on'));
  if (UI.msel !== shownSel && pick) {
    const panel = /** @type {HTMLElement | null} */ (root.querySelector('.ip')),
      pw = panel ? panel.offsetWidth + 12 : 0,
      onRight = !!panel && panel.classList.contains('r'),
      x = (parseFloat(pick.style.left) / 100) * W,
      y = (parseFloat(pick.style.top) / 100) * H,
      // The part of the view the panel leaves free.
      free0 = onRight ? 0 : pw,
      free1 = v.clientWidth - (onRight ? pw : 0),
      sx = x - UI.mscroll.l,
      sy = y - UI.mscroll.t;
    if (sx < free0 + 30 || sx > free1 - 30) UI.mscroll.l = x - (free0 + free1) / 2;
    if (sy < 60 || sy > v.clientHeight - 70) UI.mscroll.t = y - v.clientHeight / 2;
  }
  shownSel = UI.msel;
  v.scrollLeft = UI.mscroll.l;
  v.scrollTop = UI.mscroll.t;
  // Where the browser kept it (it stops at the map's edges).
  UI.mscroll = { l: v.scrollLeft, t: v.scrollTop };
  v.addEventListener('scroll', () => (UI.mscroll = { l: v.scrollLeft, t: v.scrollTop }), {
    passive: true,
  });
}
