// What the concept sheets are drawn with (build.js beside this file): curves, limbs, light and shade,
// the notes with their lines, and the sheet itself with its title, colours and three skills.
// A sheet is one SVG picture, 1200 by 1600; the letters are the game's own (assets/fonts).
const fs = require('fs'),
  path = require('path');
const REPO = path.join(__dirname, '..', '..');
const W = 1200,
  H = 1600;

let seed = 11;
const setSeed = s => (seed = s >>> 0);
const rnd = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};
const rr = (a, b) => a + rnd() * (b - a);
const f = n => Math.round(n * 10) / 10;

/** A smooth curve through points (Catmull-Rom). A point [x, y, 1] is a sharp corner. */
function blob(pts, closed = true, k = 1 / 6) {
  const n = pts.length,
    at = i => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
  let d = `M${f(pts[0][0])} ${f(pts[0][1])}`;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1),
      p1 = at(i),
      p2 = at(i + 1),
      p3 = at(i + 2);
    const c1 = p1[2] ? p1 : [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k],
      c2 = p2[2] ? p2 : [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k];
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
/** A tapered limb from joint a (half-width ra) to joint b (half-width rb), round at both ends. */
function limb(a, b, ra, rb) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    dx = (b[0] - a[0]) / len,
    dy = (b[1] - a[1]) / len,
    nx = -dy,
    ny = dx;
  return `M${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}L${f(b[0] + nx * rb)} ${f(b[1] + ny * rb)}A${rb} ${rb} 0 0 0 ${f(b[0] - nx * rb)} ${f(b[1] - ny * rb)}L${f(a[0] - nx * ra)} ${f(a[1] - ny * ra)}A${ra} ${ra} 0 0 0 ${f(a[0] + nx * ra)} ${f(a[1] + ny * ra)}Z`;
}
const poly = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z';
const line = pts => 'M' + pts.map(p => `${f(p[0])} ${f(p[1])}`).join('L');
const attrs = o =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== false)
    .map(([k, v]) => `${k}="${v}"`)
    .join(' ');
/** A filled shape with the sheet's dark outline. */
const shape = (d, fill, o = {}) =>
  `<path d="${d}" fill="${fill}" ${attrs({ stroke: '#05070c', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...o })}/>`;
/** A stroke only. */
const stroke = (d, col, w = 2, o = {}) =>
  `<path d="${d}" fill="none" ${attrs({ stroke: col, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', ...o })}/>`;
const circle = (x, y, r, fill, o = {}) => `<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}" fill="${fill}" ${attrs(o)}/>`;
const ellipse = (x, y, rx, ry, fill, o = {}) =>
  `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${attrs(o)}/>`;
const g = (inner, o = {}) => `<g ${attrs(o)}>${Array.isArray(inner) ? inner.join('') : inner}</g>`;

/** A lighting filter: a dark crescent on the side away from the light and a bright one toward it.
 * (lx, ly): which way the light comes from, as a unit-ish vector pointing at the light. */
function litFilter(id, lx, ly, { shade = '#03060d', shadeOp = 0.55, glow = '#ffffff', glowOp = 0.5, w = 14, hw = 7, blur = 1.2 } = {}) {
  return `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
  <feOffset in="SourceAlpha" dx="${f(lx * w)}" dy="${f(ly * w)}" result="toLight"/>
  <feComposite in="SourceAlpha" in2="toLight" operator="out" result="far"/>
  <feGaussianBlur in="far" stdDeviation="${blur}" result="farB"/>
  <feComposite in="farB" in2="SourceAlpha" operator="in" result="farC"/>
  <feFlood flood-color="${shade}" flood-opacity="${shadeOp}"/>
  <feComposite in2="farC" operator="in" result="shadeL"/>
  <feOffset in="SourceAlpha" dx="${f(-lx * hw)}" dy="${f(-ly * hw)}" result="away"/>
  <feComposite in="SourceAlpha" in2="away" operator="out" result="near"/>
  <feGaussianBlur in="near" stdDeviation="${blur * 0.7}" result="nearB"/>
  <feComposite in="nearB" in2="SourceAlpha" operator="in" result="nearC"/>
  <feFlood flood-color="${glow}" flood-opacity="${glowOp}"/>
  <feComposite in2="nearC" operator="in" result="glowL"/>
  <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="shadeL"/><feMergeNode in="glowL"/></feMerge>
</filter>`;
}
/** Turns anything into one flat colour (for rim light and masks). */
const flatFilter = (id, hex) => {
  const n = parseInt(hex.slice(1), 16),
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => f(v / 255));
  return `<filter id="${id}" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 ${c[0]}  0 0 0 0 ${c[1]}  0 0 0 0 ${c[2]}  0 0 0 1 0"/></filter>`;
};
const blurFilter = (id, s) => `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${s}"/></filter>`;
const grain = `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="4" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0.9 0.9 0.9 0 -0.75"/></filter>`;
const brush = `<filter id="brush" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.055 0.008" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  1.6 1.6 0 0 -0.95"/></filter>`;
const paint = `<filter id="paint" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.012 0.02" numOctaves="3" seed="9" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`;

/** Paving that grows toward the viewer, lit round (cx, cy). tint: how much red, green, blue the light adds. */
function paving({ y0 = 1262, h0 = 22, grow = 1.17, wide = [1.3, 2.1], cx, cy, rx, ry, base = [17, 17, 24], tint = [136, 104, 74], shine = '#ffd48a', round = 0.32 }) {
  const out = [];
  let y = y0,
    h = h0;
  while (y < H) {
    let x = -rr(0, 60);
    while (x < W) {
      const w = h * rr(wide[0], wide[1]);
      const d = Math.hypot((x + w / 2 - cx) / rx, (y + h / 2 - cy) / ry),
        glow = Math.max(0, 1 - d),
        n = rr(0, 10);
      const col = `rgb(${Math.round(base[0] + n + glow * tint[0])},${Math.round(base[1] + n + glow * tint[1])},${Math.round(base[2] + n + glow * tint[2])})`;
      out.push(`<rect x="${f(x)}" y="${f(y)}" width="${f(w - 3)}" height="${f(h - 3)}" rx="${f(h * round)}" fill="${col}" stroke="#06080c" stroke-width="2"/>`);
      if (glow > 0.15) out.push(`<path d="M${f(x + 4)} ${f(y + 3)}h${f(w - 12)}" stroke="${shine}" stroke-width="1.6" stroke-linecap="round" opacity="${f(glow * 0.5)}" fill="none"/>`);
      x += w;
    }
    y += h;
    h *= grow;
  }
  return out.join('');
}
/** A flat colour with a little blur: for light that comes round a figure from behind. */
const rimFilter = (id, hex, blur = 2) => {
  const n = parseInt(hex.slice(1), 16),
    c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => f(v / 255));
  return `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0 0 0 0 ${c[0]}  0 0 0 0 ${c[1]}  0 0 0 0 ${c[2]}  0 0 0 1 0"/><feGaussianBlur stdDeviation="${blur}"/></filter>`;
};
const font = name => fs.readFileSync(path.join(REPO, 'assets/fonts', name)).toString('base64');
const fonts = () => `<style>
@font-face{font-family:'MedievalSharp';src:url(data:font/woff2;base64,${font('medievalsharp-400.woff2')}) format('woff2');}
@font-face{font-family:'Nunito Sans';font-weight:400;src:url(data:font/woff2;base64,${font('nunito-sans-400.woff2')}) format('woff2');}
@font-face{font-family:'Nunito Sans';font-weight:700;src:url(data:font/woff2;base64,${font('nunito-sans-700.woff2')}) format('woff2');}
.title{font-family:'MedievalSharp',Georgia,serif;}
.body{font-family:'Nunito Sans','DejaVu Sans',sans-serif;}
</style>`;
const text = (x, y, s, o = {}) => `<text x="${f(x)}" y="${f(y)}" ${attrs(o)}>${s}</text>`;

/** A note with a thin leader line to a spot on the figure. */
function callout(x, y, tx, ty, label, col, anchor = 'start') {
  const lines = Array.isArray(label) ? label : [label];
  const ex = anchor === 'start' ? tx - 12 : tx + 12;
  return (
    stroke(line([[x, y], [ex, ty - 9]]), col, 1.8, { opacity: 0.7 }) +
    circle(x, y, 5, col, { opacity: 0.95 }) +
    lines
      .map((s, i) =>
        text(tx, ty + i * 32, s, { class: 'body', 'font-size': 27, 'font-weight': 700, fill: col, 'text-anchor': anchor, style: 'paint-order:stroke', stroke: '#05070c', 'stroke-width': 5, 'stroke-opacity': 0.55 }),
      )
      .join('')
  );
}

/** The sheet: backdrop, figure and lettering. */
function sheet({ name, sub, quote, accent, ink, defs = '', back = '', figure = '', front = '', icons = [], chips = [], notes = [], lift = 44 }) {
  const strip = 1440;
  const colW = (W - 128) / Math.max(1, icons.length);
  const iconRow = icons
    .map((ic, i) => {
      const x = 64 + 50 + i * colW;
      return (
        `<g transform="translate(${f(x)},${strip + 80})">` +
        circle(0, 0, 50, '#0b0e14', { stroke: accent, 'stroke-width': 3 }) +
        circle(0, 0, 43, 'none', { stroke: accent, 'stroke-width': 1, opacity: 0.5 }) +
        `<g>${ic.art}</g>` +
        text(66, -14, ic.n, { class: 'title', 'font-size': 31, fill: accent }) +
        (Array.isArray(ic.d) ? ic.d : [ic.d]).map((d, j) => text(66, 14 + j * 25, d, { class: 'body', 'font-size': 20, fill: ink, opacity: 0.78 })).join('') +
        `</g>`
      );
    })
    .join('');
  const chipRow = chips
    .map((c, i) => `<rect x="${W - 64 - 40 - (chips.length - 1 - i) * 48}" y="74" width="40" height="40" rx="8" fill="${c}" stroke="#05070c" stroke-width="2.5"/>`)
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>${fonts()}${grain}${brush}${paint}${defs}
<linearGradient id="stripG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070c" stop-opacity="0"/><stop offset="0.2" stop-color="#05070c" stop-opacity="0.88"/><stop offset="1" stop-color="#05070c" stop-opacity="0.97"/></linearGradient>
<linearGradient id="topG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#05070c" stop-opacity="0.75"/><stop offset="1" stop-color="#05070c" stop-opacity="0"/></linearGradient>
<radialGradient id="vig" cx="0.5" cy="0.46" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.62"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="#07090d"/>
<g transform="translate(0,${-lift})">
${back}
${figure}
${front}
</g>
<rect width="${W}" height="${H}" fill="url(#vig)"/>
<rect width="${W}" height="${H}" filter="url(#grain)" opacity="0.5" style="mix-blend-mode:overlay"/>
<rect x="0" y="0" width="${W}" height="230" fill="url(#topG)"/>
<rect x="0" y="${strip - 46}" width="${W}" height="${H - strip + 46}" fill="url(#stripG)"/>
${text(64, 118, name, { class: 'title', 'font-size': 92, fill: accent, style: 'paint-order:stroke', stroke: '#05070c', 'stroke-width': 6 })}
${text(68, 164, sub, { class: 'body', 'font-size': 22, 'font-weight': 700, fill: ink, 'letter-spacing': 4, opacity: 0.8 })}
<g transform="translate(0,${-lift})">${notes.join('')}</g>
${quote ? text(64, strip + 2, (quote.q || quote) + (quote.by ? `<tspan class="body" font-size="20" dx="16" fill-opacity="0.7">${quote.by}</tspan>` : ''), { class: 'title', 'font-size': 29, fill: ink, opacity: 0.9 }) : ''}
<rect x="64" y="${strip + 17}" width="${W - 128}" height="1.5" fill="${accent}" opacity="0.45"/>
${iconRow}${chipRow}
</svg>`;
}

const baseDefs = () => fonts() + grain + brush + paint;
module.exports = { baseDefs, paving, rimFilter, limb, W, H, setSeed, rnd, rr, f, blob, poly, line, attrs, shape, stroke, circle, ellipse, g, litFilter, flatFilter, blurFilter, text, callout, sheet, REPO };
