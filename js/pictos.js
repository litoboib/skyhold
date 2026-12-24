// Drawn pictures where the menus have emoji (js/pictoart.js), tried out before the owner decides
// (docs/proposals/MENU_LOOKS.md): only when the game runs from source (npm start) with
// ?icons=drawn in the address, with or without a look (?look=iron&icons=drawn). The built game
// (__DEV__ is false) has none of this.
//
// The wording keeps its emoji: this is the one place that covers them. Whatever a screen writes to
// the page is looked through before it is painted, and each emoji in it gets an element of its own,
// <pic-t>, with the emoji still in it but see-through, and the picture behind it. So nothing moves
// (the emoji still takes the room it took), screen readers read what they read, and code that
// compares words finds the same words. The canvases (rooms, the town's signs) get theirs as they
// write. Which places take the light pictures and which the dark ones: css/looks/pictos.css.
import { PICTO_OF, pictoArt } from './pictoart.js';

/** @typedef {{ a: string, b: string, c: string, k: string, w: string }} Tone */
// The colours: `light` for dark ground, `dark` for paper and gold buttons. a: the main tone,
// b: a quieter second, c: the strongest, k: the lines between, w: where the light catches.
/** @type {Record<string, { light: Tone, dark: Tone }>} */
export const PALETTES = {
  today: {
    light: { a: '#e9b957', b: '#a9793a', c: '#f4ead2', k: '#17130d', w: '#fff6dc' },
    dark: { a: '#85591f', b: '#b38b4c', c: '#4a3418', k: '#fffaf0', w: '#e0c493' },
  },
  iron: {
    light: { a: '#e0b45c', b: '#9c773e', c: '#e9e4d8', k: '#0d0e10', w: '#fff3d0' },
    dark: { a: '#3a2608', b: '#6e4c18', c: '#1f1405', k: '#e8c67c', w: '#b98f45' },
  },
  leather: {
    light: { a: '#dfae5e', b: '#a37143', c: '#f3e5c4', k: '#1c0f07', w: '#fff0cc' },
    dark: { a: '#5a3216', b: '#94653a', c: '#2e1809', k: '#efe0bd', w: '#c69a66' },
  },
  ember: {
    light: { a: '#f0813a', b: '#ad4a22', c: '#f2dcc4', k: '#120c0a', w: '#ffe0b0' },
    dark: { a: '#ffe2c2', b: '#f0aa78', c: '#ffffff', k: '#5c1c06', w: '#ffffff' }, // (on ember buttons)
  },
};

/**
 * A layer of a picture (js/pictoart.js says how they are written), taken apart.
 * @param {string} layer
 */
function parts(layer) {
  const cut = layer.indexOf(':');
  return { how: layer[0], wide: +layer.slice(1, cut), d: layer.slice(cut + 1) };
}
/** @param {string} how @returns {keyof Tone} */
const toneOf = how => /** @type {keyof Tone} */ (how.toLowerCase());

/**
 * One picture as an SVG, in a tone's colours.
 * @param {string[]} layers @param {Tone} tone
 */
export function pictoSvg(layers, tone) {
  let s = '';
  for (const layer of layers) {
    const { how, wide, d } = parts(layer),
      col = tone[toneOf(how)];
    if (how === 'k' || how === 'w')
      s += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${wide || 1.5}"/>`;
    else if (how === 'K') s += `<path d="${d}" fill="${col}"/>`;
    else if ('ABC'.includes(how))
      s += `<g fill="none"><path d="${d}" stroke="${tone.k}" stroke-width="${wide + 2}"/><path d="${d}" stroke="${col}" stroke-width="${wide}"/></g>`;
    else s += `<path d="${d}" fill="${col}" stroke="${tone.k}" stroke-width="1.3"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 32 32" stroke-linecap="round" stroke-linejoin="round">${s}</svg>`;
}

// ---------- Finding the emoji ----------
// Any sign that starts one we have, with those joined to it; stars in a row count as one.
const FIRST = [...new Set(Object.keys(PICTO_OF).map(k => [...k][0]))].join(''),
  MARK = '\uFE0F?',
  FIND = `★+|[${FIRST}]${MARK}(?:\u200D[\\p{Extended_Pictographic}]${MARK})*`;
/** @param {string} found */
const pictoOf = found => PICTO_OF[found[0] === '★' ? '★' : found.replaceAll('\uFE0F', '')];

/**
 * Words cut at their emoji: [words, ''] and [emoji, the picture's name], in order; null when there
 * is nothing to draw.
 * @param {string} s @returns {[string, string][] | null}
 */
export function pictoCut(s) {
  /** @type {[string, string][]} */
  const out = [];
  let from = 0;
  for (const m of s.matchAll(new RegExp(FIND, 'gu'))) {
    const pic = pictoOf(m[0]);
    if (!pic) continue;
    if (m.index > from) out.push([s.slice(from, m.index), '']);
    out.push([m[0], pic]);
    from = m.index + m[0].length;
  }
  if (!out.length) return null;
  if (from < s.length) out.push([s.slice(from), '']);
  return out;
}

// ---------- On the page ----------
// Not in these: they can hold only words, or are never seen.
const PLAIN = new Set(['PIC-T', 'SCRIPT', 'STYLE', 'TEXTAREA', 'OPTION', 'TITLE']);

/** @param {Text} text */
function cover(text) {
  if (!text.parentElement || PLAIN.has(text.parentElement.tagName)) return;
  const cut = pictoCut(text.data);
  if (!cut) return;
  const all = cut.map(([s, pic]) => {
    if (!pic) return document.createTextNode(s);
    const el = document.createElement('pic-t');
    // (A sign that is a plain letter unless asked: narrower than an emoji, so the picture may
    // reach over its sides.)
    el.className =
      'pc-' + pic + (s.includes('\uFE0F') || /\p{Emoji_Presentation}/u.test(s) ? '' : ' slim');
    if (s.length > 1 && s[0] === '★') {
      el.className = 'pc-star row';
      el.style.setProperty('--n', String(s.length));
    }
    el.textContent = s;
    return el;
  });
  if (all.length === 1) return text.replaceWith(all[0]);
  // Kept in one piece: in a row of boxes (flex, grid) each piece would become a box of its own.
  const whole = document.createElement('pic-w');
  whole.append(...all);
  text.replaceWith(whole);
}
/** @param {Node} node */
function look(node) {
  if (node instanceof Text) return cover(node);
  if (!(node instanceof Element) || !new RegExp(FIND, 'u').test(node.textContent || '')) return;
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT),
    /** @type {Text[]} */
    texts = [];
  while (walk.nextNode()) texts.push(/** @type {Text} */ (walk.currentNode));
  texts.forEach(cover);
}
function watchPage() {
  const eye = new MutationObserver(seen => {
    for (const { type, target, addedNodes } of seen)
      if (type === 'characterData') look(target);
      else for (const n of addedNodes) if (n.isConnected) look(n);
    eye.takeRecords(); // (what was just done here)
  });
  look(document.body);
  eye.observe(document.body, { childList: true, characterData: true, subtree: true });
}
// The pictures as backgrounds: each holds both tones, and the place it is in says which shows.
/** @param {Record<string, string[]>} art @param {{ light: Tone, dark: Tone }} colours */
function sheet(art, colours) {
  const url = (/** @type {string[]} */ layers, /** @type {Tone} */ tone) =>
      `url("data:image/svg+xml,${encodeURIComponent(pictoSvg(layers, tone))}")`,
    style = document.createElement('style');
  style.textContent = Object.entries(art)
    .map(
      ([name, l]) =>
        `.pc-${name}{background-image:${url(l, colours.light)},${url(l, colours.dark)}}`,
    )
    .join('\n');
  // (Two that the game's own style sheets write: css/looks/pictos.css.)
  for (const name of ['steps', 'sparkle'])
    style.textContent += `:root{--pic-${name}:${url(art[name], colours.light)}}`;
  document.head.append(style);
}

// ---------- On the canvases ----------
/** @param {Record<string, string[]>} art @param {{ light: Tone, dark: Tone }} colours */
function watchCanvas(art, colours) {
  /** @type {Record<string, { how: string, wide: number, path: Path2D }[]>} */
  const ready = {},
    proto = CanvasRenderingContext2D.prototype,
    write = proto.fillText;
  /** @param {CanvasRenderingContext2D} g @param {string} name @param {Tone} tone */
  const draw = (g, name, tone, /** @type {number} */ x, /** @type {number} */ y, size = 16) => {
    ready[name] ??= art[name].map(l => {
      const { how, wide, d } = parts(l);
      return { how, wide, path: new Path2D(d) };
    });
    g.save();
    g.translate(x - size / 2, y - size / 2);
    g.scale(size / 32, size / 32);
    g.lineCap = g.lineJoin = 'round';
    for (const { how, wide, path } of ready[name]) {
      const line = (/** @type {string} */ col, /** @type {number} */ w) => {
          g.strokeStyle = col;
          g.lineWidth = w;
          g.stroke(path);
        },
        col = tone[toneOf(how)];
      if (how === 'k' || how === 'w') line(col, wide || 1.5);
      else if ('ABC'.includes(how)) {
        line(tone.k, wide + 2);
        line(col, wide);
      } else {
        g.fillStyle = col;
        g.fill(path);
        if (how !== 'K') line(tone.k, 1.3);
      }
    }
    g.restore();
  };
  proto.fillText = function (s, x, y, max) {
    const cut = pictoCut(String(s)),
      wide = cut ? this.measureText(s).width : 0,
      px = parseFloat(/([\d.]+)px/.exec(this.font)?.[1] || '0');
    // (Squeezed words are left alone: none of the game's own are.)
    if (!cut || !px || (max !== undefined && wide > max))
      return max === undefined ? write.call(this, s, x, y) : write.call(this, s, x, y, max);
    const ink = String(this.fillStyle), // '#rrggbb' or 'rgba(r, g, b, a)'
      rgb = ink[0] === '#' ? ink.match(/\w\w/g)?.map(h => parseInt(h, 16)) : ink.match(/[\d.]+/g),
      bright = !rgb || +rgb[0] + +rgb[1] + +rgb[2] > 300,
      tone = bright ? colours.light : PALETTES.today.dark,
      mid = { middle: 0, top: 0.5, hanging: 0.4 }[this.textBaseline + ''] ?? -0.36;
    let at = x;
    if (this.textAlign === 'center') at -= wide / 2;
    else if (this.textAlign === 'right' || this.textAlign === 'end') at -= wide;
    this.save();
    this.textAlign = 'left';
    for (const [words, pic] of cut) {
      const w = this.measureText(words).width;
      if (!pic) write.call(this, words, at, y);
      else {
        const n = pic === 'star' ? words.length : 1;
        for (let i = 0; i < n; i++)
          draw(this, pic, tone, at + (w * (i + 0.5)) / n, y + mid * px, px * (n > 1 ? 0.95 : 1.2));
      }
      at += w;
    }
    this.restore();
  };
}

function wearPictos() {
  const root = document.documentElement,
    art = pictoArt(),
    colours = PALETTES[root.dataset.look || 'today'],
    link = document.createElement('link');
  root.dataset.icons = 'drawn';
  link.rel = 'stylesheet';
  link.href = 'css/looks/pictos.css';
  document.head.append(link);
  sheet(art, colours);
  watchCanvas(art, colours);
  watchPage();
}
// Written out in full here (as in js/dev.js) so the build can see it is never true.
if (typeof __DEV__ === 'undefined' || __DEV__) {
  if (new URLSearchParams(location.search).get('icons') === 'drawn') wearPictos();
}
