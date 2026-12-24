// Type descriptions for the type check (npm run types). The game is plain JavaScript; this file
// only tells the checker about things it cannot see by itself.

// three.js (vendor/three.min.js, a cut-down build of three r170) is checked against its own
// descriptions (@types/three). The packed 3D art (js/assets3d.js) is not checked.
// scripts/vendor3d.js adds three add-ons to it: the model loader, its geometry unpacker and two helpers.
declare const THREE: typeof import('three') & {
  GLTFLoader: typeof import('three/examples/jsm/loaders/GLTFLoader.js').GLTFLoader;
  cloneSkinned: typeof import('three/examples/jsm/utils/SkeletonUtils.js').clone;
  mergeGeometries: typeof import('three/examples/jsm/utils/BufferGeometryUtils.js').mergeGeometries;
  MeshoptDecoder: typeof import('three/examples/jsm/libs/meshopt_decoder.module.js').MeshoptDecoder;
};
declare const A3D: any;
// Filled in by scripts/build.js (see BUILD in js/core.js).
declare const __BUILD__: { v: string; commit: string; date: string };
// False in the built game (scripts/build.js); not defined when running from source.
declare const __DEV__: boolean;
/** Only the owner's trial of the big land (npm run build:bigland). */
declare const __BIGLAND__: boolean;

// The game reads page elements found with querySelector and getElementById as the HTML elements
// they are (buttons, inputs, canvases), so they are described loosely here.
interface Element {
  dataset: DOMStringMap;
  style: CSSStyleDeclaration;
  value: any;
  checked: boolean;
  disabled: boolean;
  hidden: boolean;
  focus(options?: FocusOptions): void;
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
