// Screen state and page helpers: what the screens show right now (UI), finding the page's
// elements, and canvas sizing. Only screens and 3D views use this file; the game's rules never
// do (see docs/PORTING.md).
import { RUN, have } from './core.js';
import { t } from './text.js';
// The 3D views' scale: world units → 3D units (one kit block is 40 world units).
export const T3S = 1 / 40;

// What the screens show right now: the open tab, what is selected, messages, and whether a
// battle is running. One object, so any file can change it.
export const UI = {
  // Whether a battle is running (kept by the rules, js/core.js RUN).
  get busy() {
    return RUN.busy;
  },
  set busy(v) {
    RUN.busy = v;
  },
  sel: 1,
  tab: 'town',
  usel: 0,
  usw: false,
  /** the Units tab shows every champion's card (else the picked one's page) */
  ugrid: true,
  /** @type {{ src: 'inv' | 'st', i: number } | null} */
  isel: null,
  /** the Inventory screen shows the picked champion's bag, or the shared stash */
  /** @type {'bag' | 'stash'} */
  dbag: 'bag',
  stashPage: 0,
  /** how many potions to pack at once (js/invview.js) */
  potions: 1,
  /** ...and which (a POTION key) */
  potion: 'potion',
  /** the potion picked at the Apothecary ('' for none) and how many (js/brewview.js) */
  brew: '',
  brewN: 1,
  imsg: '',
  /** why the last swap into the party was refused */
  swmsg: '',
  view: 'lobby',
  /** @type {string | number | null} */
  msel: null,
  /** where the town map is dragged to (js/sbmap.js), kept while the game runs; home: still where
   * it opened, on the Great Square
   * @type {{ l: number, t: number, home?: boolean } | null} */
  mscroll: null,
  /** @type {string | null} */
  bk: null,
  utab: 'combat',
  sf: 'all',
  /** @type {string | null} */
  scf: null,
  smsg: '',
  /** @type {string[]} */
  syF: [],
  syc: false,
  sym: '',
  /** @type {string | null} */
  lsel: null,
  lmsg: '',
  /** the house chosen on the homes page (js/homesview.js), 0 to 5
   * @type {number | null} */
  hsel: null,
  hmsg: '',
  /** @type {string | number | null} */
  wk: null,
  /** @type {number | null} */
  wsel: null,
  wmsg: '',
  /** @type {number | null} */
  esel: null,
  /** @type {string | null} */
  erune: null,
  emsg: '',
  /** @type {number | null} */
  dsel: null,
  dmsg: '',
  /** the Town Hall shows the jail (js/jailview.js), not the guard */
  jail: false,
  // The town walk was left for a panel, and closing it goes back to the streets.
  twBack: false,
  // A promotion waiting for a second tap, and the last promotion's message.
  promoMsg: '',
  // When the player last touched the screen (the battery saver in js/town3dgfx.js).
  gfxTouched: performance.now(),
  // Auto graphics: steps down taken this visit because frames came too slowly (js/town3dgfx.js),
  // and whether that watching is on (off under test automation, whose drawing is slow anyway).
  gfxDown: 0,
  gfxAdapt: !navigator.webdriver,
};

/** After a tap on a post: what it opened (who could take it, or what to do with who has it) comes
 * up from below the edge of a low screen. @param {Element} el the page */
export const showPick = el =>
  [...el.querySelectorAll('.dt')].at(-1)?.scrollIntoView({ block: 'nearest' });

// An element the page always has (index.html, or one a screen has just drawn), by its id.
/** @param {string} id */
export const byId = id => /** @type {HTMLElement} */ (document.getElementById(id));
// The same for an element inside root that a screen has just drawn, by a CSS selector.
/**
 * @param {HTMLElement} root
 * @param {string} sel
 * @returns {HTMLElement}
 */
export function qs(root, sel) {
  return /** @type {HTMLElement} */ (root.querySelector(sel));
}
// Fills a panel (.ipan) with html, or hides it when there is none. New contents show from their
// top; the same ones stay where they were scrolled. A line with nothing to tap lets a thumb
// through to the view behind it (.thru), unless it is so long that the thumb must scroll it.
/** @type {WeakMap<HTMLElement, string>} */
const filled = new WeakMap();
/** @param {HTMLElement} el @param {string} html */
export function fillPanel(el, html) {
  const top = filled.get(el) === html ? el.scrollTop : 0;
  filled.set(el, html);
  el.innerHTML = html;
  el.hidden = !html;
  el.scrollTop = top;
  letThrough(el);
  if (!fits)
    fits = new ResizeObserver(es =>
      es.forEach(e => letThrough(/** @type {HTMLElement} */ (e.target))),
    );
  fits.observe(/** @type {Element} */ (/** @type {unknown} */ (el)));
}
/** Checks again when a panel's size changes. @type {ResizeObserver | null} */
let fits = null;
/** @param {HTMLElement} el */
const letThrough = el =>
  el.classList.toggle(
    'thru',
    !el.querySelector('button') && el.scrollHeight <= el.clientHeight + 1,
  );
// Gives canvas cv as many pixels as it shows on screen (W x H, at pixel ratio dpr), when it does
// not have them already: a drawn canvas stays sharp on every screen.
/** @param {HTMLCanvasElement} cv @param {number} W @param {number} H @param {number} dpr */
export function fitCanvas(cv, W, H, dpr) {
  if (cv.width === Math.round(W * dpr) && cv.height === Math.round(H * dpr)) return;
  cv.width = Math.round(W * dpr);
  cv.height = Math.round(H * dpr);
}
/** Measures words for fitNames. @type {CanvasRenderingContext2D | null} */
let pen = null;
/**
 * A long name never breaks in the middle of a word: css/champs.css makes it smaller until its
 * longest word (--w wide, in letter heights) fits, and on a card it goes under the level (.long).
 * @param {HTMLElement} root
 */
export function fitNames(root) {
  const g = (pen ||= ctx2d(document.createElement('canvas'))),
    names = [...root.querySelectorAll('.ccf b, .cname b, .dname b')].filter(b => b.clientWidth);
  // Read them all first, then change them, so the page is laid out once.
  const wide = names.map(b => {
    const { fontFamily, fontSize } = getComputedStyle(b),
      px = parseFloat(fontSize);
    g.font = '700 100px ' + fontFamily;
    // (Some devices round every letter to whole pixels, which the measure at 100 px does not
    // show: a word may come out up to half a pixel a letter wider, and gets that much room.)
    const words = (b.textContent || '').split(/\s+|(?<=-)/),
      w = Math.max(...words.map(x => g.measureText(x).width / 100 + (x.length * 0.5) / px));
    return { w, long: w * px > b.clientWidth };
  });
  names.forEach((b, i) => {
    b.style.setProperty('--w', wide[i].w.toFixed(3));
    b.classList.toggle('long', wide[i].long);
  });
}
const TURNED = matchMedia('(orientation: portrait) and (max-width: 600px) and (pointer: coarse)');
/** Whether the page asking to turn the phone sideways (#turn, css/last.css) covers the game. */
export const turnShown = () => TURNED.matches;
const BEHIND = 10; // the most frames a second of a view that shows only dimly behind a window
/** Whether a window (the journal, the settings, a question) lies over the view. */
export const windowOver = () =>
  !!document.querySelector('dialog[open]') || !byId('settings').hidden;
/** Whether a view behind such a window, last drawn at time last, leaves this frame out.
 * @param {number} now @param {number} last */
export const behindSkip = (now, last) => !!last && now - last < 1000 / BEHIND - 2;
// A canvas's 2D drawing surface (a canvas always has one unless it already draws in 3D).
/** @param {HTMLElement} cv a canvas */
export function ctx2d(cv) {
  const g = /** @type {HTMLCanvasElement} */ (cv).getContext('2d');
  have(g, 'a 2D drawing surface');
  return g;
}

// Fills in the page's own wording (data-t and data-t-label in index.html).
export function applyText(root = document) {
  root.querySelectorAll('[data-t]').forEach(e => (e.textContent = t(e.dataset.t)));
  root
    .querySelectorAll('[data-t-label]')
    .forEach(e => e.setAttribute('aria-label', t(e.dataset.tLabel)));
}

// ---------- double taps ----------
// A tap this soon (ms) after one on the same spot (px) was the second, or the third, of a double
// tap: the finger meant what was there before, not what the first tap has put under it.
const SOON = 500,
  SPOT = 30;
let tapped = { at: -SOON, x: 0, y: 0 },
  repeat = false;
document.addEventListener(
  'click',
  e => {
    // (The event's own time: a slow phone may hear of both taps late. Only real taps count,
    // and those js/stick.js makes of a finger's: they have a detail.)
    if (!e.isTrusted && !e.detail) return void (repeat = false);
    repeat =
      e.timeStamp - tapped.at < SOON &&
      Math.hypot(e.clientX - tapped.x, e.clientY - tapped.y) < SPOT;
    tapped = { at: e.timeStamp, x: e.clientX, y: e.clientY };
  },
  true,
);
/**
 * Whether the tap being answered only repeats the one before it. Ask before anything that pays or
 * cannot be undone, on a button that is new under the finger or has a new price since that tap.
 */
export const tapRepeats = () => repeat;

// ---------- taps on what was not there yet ----------
// A busy phone hears of a touch late. A window that opened after the finger came down was not what
// the finger meant: its buttons do not take that tap. (By the touch's own time, never by when the
// page got to it.)
/** @type {WeakMap<object, number>} */
const opened = new WeakMap();
/**
 * When the finger of tap e moved, on the page's own clock (performance.now()): now, less how long ago
 * the touch says it was. (An event made here and now tells the time on the clock that touches carry.)
 */
export const tapTime = (/** @type {Event} */ e) =>
  performance.now() - Math.max(0, new Event('now').timeStamp - e.timeStamp);
/** What boxSize knows of a box, and at which size of the screen.
 * @type {WeakMap<object, {w: number, h: number, ok: boolean, at: number}>} */
const boxes = new WeakMap();
const boxWatch =
  typeof ResizeObserver === 'function'
    ? new ResizeObserver(all =>
        all.forEach(e => {
          const b = boxes.get(e.target);
          if (b) b.ok = false;
        }),
      )
    : null;
let screenSized = 0; // how often the screen has changed its size
window.addEventListener('resize', () => screenSized++);
/**
 * A box's inner width and height (clientWidth, clientHeight), for a view that asks with every
 * picture: measured once, and again when the screen or the box has changed its size. (To measure
 * is to have the browser lay the page out in the middle of a picture.)
 * @param {HTMLElement} el
 */
export function boxSize(el) {
  let b = boxes.get(el);
  if (!b) {
    boxes.set(el, (b = { w: 0, h: 0, ok: false, at: -1 }));
    boxWatch?.observe(/** @type {any} */ (el));
  }
  if (!b.ok || !boxWatch || b.at !== screenSized) {
    b.w = el.clientWidth;
    b.h = el.clientHeight;
    b.ok = true;
    b.at = screenSized;
  }
  return b;
}
/** Opens a window over the page, noting when. */
export function showDlg(/** @type {HTMLDialogElement} */ d) {
  if (d.open) return;
  opened.set(d, performance.now());
  d.showModal();
}
let downAt = -Infinity;
document.addEventListener('pointerdown', e => void (downAt = tapTime(e)), true);
document.addEventListener(
  'click',
  e => {
    const d = e.target instanceof Element ? e.target.closest('dialog') : null,
      at = d ? opened.get(d) : undefined;
    // (A real finger or mouse: its click has a detail, and came down at downAt. A keyboard's has none.)
    const when = e.isTrusted && e.detail ? Math.min(tapTime(e), downAt) : tapTime(e);
    if (at === undefined || when >= at) return;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
