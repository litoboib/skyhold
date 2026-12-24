// Drawn pictures where the menus have emoji (js/pictoart.js), tried out before the owner decides
// (docs/proposals/MENU_LOOKS.md): only when the game runs from source (npm start) with
// ?icons=drawn in the address, with or without a look (?look=iron&icons=drawn); ?icons=plain has the
// health and mana in the look's colours too. The built game (__DEV__ is false) has none of this.
//
// The wording keeps its emoji: this is the one place that covers them. Whatever a screen writes to
// the page is looked through before it is painted, and each emoji in it gets an element of its own,
// <pic-t>, with the emoji still in it but see-through, and the picture behind it. So nothing moves
// (the emoji still takes the room it took), screen readers read what they read, and code that
// compares words finds the same words. The canvases (rooms, the town's signs) get theirs as they
// write. Which places take the light pictures and which the dark ones: css/looks/pictos.css.
import { have } from './core.js';
import { ctx2d } from './dom.js';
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
    light: { a: '#ff984e', b: '#bf5526', c: '#f7e3cd', k: '#120c0a', w: '#ffe6c4' },
    dark: { a: '#7a3010', b: '#a8683c', c: '#3a1808', k: '#f0dcb8', w: '#d99a66' },
  },
};

// Two keep a colour of their own in every look, as they are looked for in a hurry: the red heart of
// health and the blue drop of mana. (The lines between are the look's.)
/** @type {Record<string, { light: Partial<Tone>, dark: Partial<Tone> }>} */
const KEPT = {
  heart: {
    light: { a: '#e2402f', b: '#8f1b14', c: '#ffd9cc', w: '#ffc9b8' },
    dark: { a: '#a8211a', b: '#6e120e', c: '#5a0c0a', w: '#e79b88' },
  },
  drop: {
    light: { a: '#4b93ee', b: '#2558a8', c: '#dcecff', w: '#d2e7ff' },
    dark: { a: '#265bb0', b: '#173a78', c: '#122c5c', w: '#9dc0ee' },
  },
};
/**
 * The colours a picture is drawn in, in a look, on dark ground (light) or pale (dark).
 * @param {string} name @param {string} look @param {'light' | 'dark'} side @param {boolean} [plain]
 * @returns {Tone}
 */
export const pictoTone = (name, look, side, plain = false) => ({
  ...PALETTES[look][side],
  ...(plain ? null : KEPT[name]?.[side]),
});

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

/** @type {Record<string, { how: string, wide: number, path: Path2D }[]>} */
const ready = {};
/** @type {Record<string, string[]>} */
let art = {};
/**
 * One picture, drawn in a tone's colours: its middle at x, y.
 * @param {CanvasRenderingContext2D} g @param {string} name @param {Tone} tone
 * @param {number} x @param {number} y @param {number} size
 */
export function drawPicto(g, name, tone, x, y, size) {
  if (!art.heart) art = pictoArt();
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
}

// ---------- Finding the emoji ----------
// Any sign that starts one we have, with those joined to it. Stars in a row are one picture
// (star3), as a list of champions has a lot of them.
const FIRST = [...new Set(Object.keys(PICTO_OF).map(k => [...k][0]))].join(''),
  FIND = new RegExp(`★+|[${FIRST}]\uFE0F?(?:\u200D\\p{Extended_Pictographic}\uFE0F?)*`, 'gu'),
  // The same, only asked whether there may be one: cheaper, and most words have none.
  MAYBE = /[\u2300-\u2bff\ud83c-\ud83e]/,
  COLOURED = /\uFE0F|\p{Emoji_Presentation}/u;
/** @param {string} found */
const pictoOf = found =>
  found[0] === '★' && found[1] ? 'star' + found.length : PICTO_OF[found.replaceAll('\uFE0F', '')];

/**
 * Words cut at their emoji: [words, ''] and [emoji, the picture's name], in order; null when there
 * is nothing to draw.
 * @param {string} s @returns {[string, string][] | null}
 */
export function pictoCut(s) {
  if (!MAYBE.test(s)) return null;
  /** @type {[string, string][]} */
  const out = [];
  let from = 0;
  for (const m of s.matchAll(FIND)) {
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

// A piece of text once covered, to copy: the same few come again and again (a list of champions).
/** @type {Map<string, HTMLElement | null>} */
const made = new Map();
/** @param {string} words @returns {HTMLElement | null} */
function make(words) {
  const cut = pictoCut(words);
  if (!cut) return null;
  const all = cut.map(([s, pic]) => {
    if (!pic) return document.createTextNode(s);
    const el = document.createElement('pic-t');
    dress(pic);
    // (A sign that is a plain letter unless asked: narrower than an emoji, so the picture may
    // reach over its sides.)
    el.className = 'pc-' + pic + (COLOURED.test(s) ? '' : ' slim');
    el.textContent = s;
    return el;
  });
  if (all.length === 1) return /** @type {HTMLElement} */ (all[0]);
  // Kept in one piece: in a row of boxes (flex, grid) each piece would become a box of its own.
  const whole = document.createElement('pic-w');
  whole.append(...all);
  return whole;
}
/** @param {Text} text */
function cover(text) {
  const words = text.data;
  if (!MAYBE.test(words) || !text.parentElement || PLAIN.has(text.parentElement.tagName)) return;
  if (text.parentElement.classList.contains('pc-on')) return;
  let one = made.get(words);
  if (one === undefined) {
    if (made.size > 500) made.clear(); // (numbers change all day)
    made.set(words, (one = make(words)));
  }
  if (one) text.replaceWith(one.cloneNode(true));
}
// The same for a screen still being written, gone through once: words lie between a > and the next <
// (a > or an emoji inside a tag, as in what a picture is called, is never followed by a < alone).
// And a town has a hundred champions' cards: their marks and stars wear the picture themselves, as
// most of what the pictures cost was one more element for each.
const PIECES =
    /<span class="ccs">(★+)<\/span>|(<span class="ccb">.*?<\/span>)|(?:^|>)([^<>]*[\u2300-\u2bff\ud83c-\ud83e][^<>]*)(?=<|$)/g,
  MARK = /<i([^>]*)>([^<]+)<\/i>/g,
  // (With one of the elements in PLAIN in it, a screen is left to the eye.)
  HARD = /<(?:option|textarea|title|script|style|!--)/,
  /** @type {Map<string, string>} */
  asHtml = new Map();
/** @param {string} emoji */
const wears = emoji => {
  const pic = pictoOf(emoji);
  if (pic) dress(pic);
  return pic && `pc-on on-${pic}`;
};
/** @param {string} words */
function wordsHtml(words) {
  let out = asHtml.get(words);
  if (out === undefined) {
    if (asHtml.size > 500) asHtml.clear();
    // (Read as the browser would, for what is written like &amp;.)
    const box = document.createElement('template');
    box.innerHTML = words;
    asHtml.set(words, (out = make(box.content.textContent || '')?.outerHTML || words));
  }
  return out;
}
/** Null when it has to be done on the page instead. @param {string} html */
function coverHtml(html) {
  if (HARD.test(html)) return null;
  return html.replace(PIECES, (all, stars, marks, words) => {
    if (stars) return `<span class="ccs ${wears(stars)}">${stars}</span>`;
    if (marks)
      return marks.replace(MARK, (/** @type {string} */ i, more = '', emoji = '') => {
        const worn = wears(emoji);
        return worn ? `<i class="${worn}"${more}>${emoji}</i>` : i;
      });
    return (all[0] === '>' ? '>' : '') + wordsHtml(words);
  });
}
/** @param {Node} node */
function look(node) {
  if (node instanceof Text) return cover(node);
  if (!(node instanceof Element) || !MAYBE.test(node.textContent || '')) return;
  const walk = document.createTreeWalker(node, NodeFilter.SHOW_TEXT),
    /** @type {Text[]} */
    texts = [];
  while (walk.nextNode()) texts.push(/** @type {Text} */ (walk.currentNode));
  texts.forEach(cover);
}
function watchPage() {
  const read = (/** @type {MutationRecord[]} */ seen) => {
      for (const { type, target, addedNodes } of seen)
        if (type === 'characterData') look(target);
        else for (const n of addedNodes) if (n.isConnected) look(n);
      eye.takeRecords(); // (what was just done here)
    },
    eye = new MutationObserver(read);
  look(document.body);
  // Whole screens are written with innerHTML, and measured by the game right after: covered before
  // the browser reads them, so that the page is read and laid out once (a hundred champions took
  // half as long again). The eye sees to everything else, a moment later but before it is painted.
  const own = /** @type {PropertyDescriptor} */ (
      Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML')
    ),
    write = /** @type {(html: string) => void} */ (own.set);
  Object.defineProperty(Element.prototype, 'innerHTML', {
    ...own,
    /** @this {Element} @param {string} html */
    set(html) {
      if (!this.isConnected) return write.call(this, html);
      read(eye.takeRecords()); // (what else has changed so far, so that only this is let go below)
      html = String(html);
      const done = !MAYBE.test(html) || PLAIN.has(this.tagName) ? html : coverHtml(html);
      write.call(this, done ?? html);
      if (done === null) look(this);
      eye.takeRecords();
    },
  });
  eye.observe(document.body, { childList: true, characterData: true, subtree: true });
}
// The pictures as backgrounds, each made when it is first wanted: small bitmaps, because a hundred
// champions' cards took a third longer to paint with drawings (SVG). Each holds both tones, and the
// place it is in says which shows.
/** 'star3': three times 'star'. @param {string} name @returns {[string, number]} */
const inRow = name => {
  const n = +(/\d+$/.exec(name)?.[0] || 1);
  return [name.replace(/\d+$/, ''), n];
};
// (These are written by the game's own style sheets: css/looks/pictos.css.)
const WRITTEN = ['steps', 'sparkle', 'bread'];
/** @type {Set<string>} */
const dressed = new Set(),
  sheet = document.createElement('style'),
  SIDE = 96; // (31 pixels, the largest in the menus, on a sharp phone)
let worn = 'today', // the look
  plain = false;
/** @param {string} name */
function dress(name) {
  if (dressed.has(name)) return;
  dressed.add(name);
  const [one, n] = inRow(name),
    [lit, ink] = /** @type {const} */ (['light', 'dark']).map(side => {
      const tone = pictoTone(one, worn, side, plain),
        cv = document.createElement('canvas');
      cv.width = SIDE * n;
      cv.height = SIDE;
      for (let i = 0; i < n; i++) drawPicto(ctx2d(cv), one, tone, SIDE * (i + 0.5), SIDE / 2, SIDE);
      // (A short address: the browser goes through the whole of it for every element that wears it.)
      const bytes = Uint8Array.from(atob(cv.toDataURL().split(',')[1]), c => c.charCodeAt(0));
      return `url("${URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))}")`;
    });
  const rules = sheet.sheet;
  have(rules);
  rules.insertRule(`.pc-${name}{background-image:${lit},${ink}}`);
  rules.insertRule(`.pc-on.on-${name}{background-image:${lit}}`); // (a card: always dark)
  if (WRITTEN.includes(name)) rules.insertRule(`:root{--pic-${name}:${lit}}`);
}

// ---------- On the canvases ----------
function watchCanvas() {
  const proto = CanvasRenderingContext2D.prototype,
    write = proto.fillText;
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
      side = bright ? 'light' : 'dark',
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
        const [one, n] = inRow(pic);
        for (let i = 0; i < n; i++)
          drawPicto(
            this,
            one,
            pictoTone(one, worn, side, plain),
            at + (w * (i + 0.5)) / n,
            y + mid * px,
            px * (n > 1 ? 1 : 1.2),
          );
      }
      at += w;
    }
    this.restore();
  };
}

/** @param {string} icons */
function wearPictos(icons) {
  const root = document.documentElement,
    link = document.createElement('link');
  worn = root.dataset.look || 'today';
  plain = icons === 'plain';
  root.dataset.icons = icons;
  link.rel = 'stylesheet';
  link.href = 'css/looks/pictos.css';
  document.head.append(link);
  document.head.append(sheet);
  WRITTEN.forEach(dress);
  watchCanvas();
  watchPage();
}
// Written out in full here (as in js/dev.js) so the build can see it is never true.
if (typeof __DEV__ === 'undefined' || __DEV__) {
  const icons = new URLSearchParams(location.search).get('icons');
  if (icons === 'drawn' || icons === 'plain') wearPictos(icons);
}
