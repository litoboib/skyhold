// What several of the drawn pictures are made of (js/pictoart.js says how a layer is written).

export const o = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ r,
  s = r,
) => `M${x - r} ${y}a${r} ${s} 0 1 0 ${2 * r} 0a${r} ${s} 0 1 0 ${-2 * r} 0z`;
export const HEART =
  'M16 28.500C7 21.500 2.500 17 2.500 11C2.500 3 12.500 1.500 16 8.500C19.500 1.500 29.500 3 29.500 11C29.500 17 25 21.500 16 28.500z';
export const SHIELD =
  'M16 2.500C20 5 24 6 28 6C28.500 17 25 25 16 29.500C7 25 3.500 17 4 6C8 6 12 5 16 2.500z';
export const FLAME =
  'M17 1.500C18 7 26 11 26 19.500A10 10 0 0 1 6 19.500C6 15 8.500 12.500 10 9C11.500 10.500 12.500 12 13 14C16 11 17.500 6 17 1.500z';
export const CLOUD =
  'M8.500 21.500A6 6 0 0 1 8 9.500A8 8 0 0 1 23 8.500A6.500 6.500 0 0 1 24 21.500z';
export const DROP =
  'M16 2.500C20 9.500 25.500 14 25.500 20A9.500 9.500 0 0 1 6.500 20C6.500 14 12 9.500 16 2.500z';
export const FLASK =
  'M12 9.500V4h8v5.500L27 24.500C28 27.500 26.500 29.500 24 29.500H8C5.500 29.500 4 27.500 5 24.500z';
export const FACE = o(16, 16, 13);
export const EYES = o(11, 13, 1.9, 2.3) + o(21, 13, 1.9, 2.3);
export const SKULL =
  'M16 2.500C24 2.500 28.500 8 28 15C27.800 18 26 19.500 24.500 20.500V25H21.500V28.500H10.500V25H7.500V20.500C6 19.500 4.200 18 4 15C3.500 8 8 2.500 16 2.500z';
// A person to the chest; what is on the head tells who.
export const bust = (/** @type {string[]} */ ...hat) => [
  'b:M3.500 30C3.500 22 9 19.500 16 19.500S28.500 22 28.500 30z',
  'a:' + o(16, 13, 6.5, 7),
  ...hat,
];
// An animal's head from the front: its ears, then its face.
export const lump = (/** @type {string[]} */ ...on) => [
  'a:M5 25L3.500 17L10 8L19 5.500L27 11L29 21L24.500 27.500H10z',
  ...on,
];
