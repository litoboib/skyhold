// Type descriptions for the type check (npm run types). The game is plain JavaScript; this file
// only tells the checker about things it cannot see by itself.

// three.js (vendor/three.min.js) and the packed 3D art (js/assets3d.js) are not checked.
declare const THREE: any;
declare const A3D: any;

// The game reads page elements found with querySelector and getElementById as the HTML elements
// they are (buttons, inputs, canvases), so they are described loosely here.
interface Element {
  dataset: DOMStringMap;
  style: CSSStyleDeclaration;
  value: any;
  checked: boolean;
  disabled: boolean;
  hidden: boolean;
  focus(): void;
  click(): void;
  onclick: any;
  onchange: any;
  oninput: any;
  offsetWidth: number;
  offsetHeight: number;
  innerText: string;
  id: string;
  // Canvases, selects and text boxes.
  width: number;
  height: number;
  getContext(kind: string, opts?: any): any;
  options: any;
  select(): void;
}
// Extras the game sets on the page's window.
interface Window {
  SKYHOLD_SEED?: string;
  THREE?: any;
  skyAuto?: any;
  webkitAudioContext?: typeof AudioContext;
  _wk?: string;
}
// Pointer and mouse events on any element.
interface ElementEventMap extends HTMLElementEventMap {}
interface EventTarget {
  closest?(selector: string): Element | null;
  dataset?: DOMStringMap;
  value?: any;
  checked?: boolean;
  textContent?: string;
  id?: string;
}
