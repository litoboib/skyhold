// How each class's own skills sound (js/classskills.js has the rules; js/audio.js plays them).

// ---------- heard ----------
/** Two or three short sweeps each, as in BLOWS (js/audio.js): from, to, seconds, level, delay, wave.
 * @type {Record<string, [number, number, number, number, number?, OscillatorType?][]>} */
export const CLASS_SOUNDS = {
  spin: [0, 0.32, 0.64].flatMap(at => [
    /** @type {[number, number, number, number, number, OscillatorType]} */ ([
      240,
      620,
      0.26,
      0.055,
      at,
      'triangle',
    ]),
  ]),
  rush: [
    [90, 240, 0.32, 0.1, 0, 'sawtooth'],
    [320, 700, 0.26, 0.03, 0.04, 'triangle'],
  ],
  crash: [
    [150, 40, 0.3, 0.24, 0, 'triangle'],
    [700, 190, 0.12, 0.06, 0, 'square'],
  ],
  grit: [
    [98, 92, 0.42, 0.13, 0, 'sawtooth'],
    [660, 640, 0.2, 0.04, 0.05, 'triangle'],
  ],
  finish: [
    [1900, 500, 0.12, 0.06, 0, 'triangle'],
    [210, 44, 0.32, 0.2, 0.06, 'triangle'],
  ],
  pin: [
    [1300, 300, 0.08, 0.06, 0, 'triangle'],
    [240, 90, 0.12, 0.15, 0.09, 'square'],
  ],
  line: [
    [380, 1900, 0.16, 0.05, 0, 'triangle'],
    [1700, 260, 0.34, 0.07, 0.08, 'triangle'],
  ],
  rain: [0, 0.12, 0.26, 0.38, 0.55].map(at => [1500 - at * 700, 380, 0.13, 0.035, at, 'triangle']),
  blink: [
    [420, 1680, 0.13, 0.06],
    [1680, 840, 0.2, 0.045, 0.12],
  ],
  repel: [
    [130, 420, 0.12, 0.14, 0, 'triangle'],
    [420, 70, 0.4, 0.13, 0.08, 'triangle'],
  ],
  raise: [
    [55, 165, 0.8, 0.13, 0, 'triangle'],
    [220, 311, 0.7, 0.045, 0.15, 'sawtooth'],
  ],
  bones: [
    [900, 180, 0.1, 0.09, 0, 'square'],
    [1250, 420, 0.09, 0.05, 0.07, 'square'],
    [130, 40, 0.35, 0.2, 0, 'triangle'],
  ],
  hands: [
    [70, 46, 0.7, 0.15, 0, 'sawtooth'],
    [180, 120, 0.5, 0.05, 0.12, 'triangle'],
  ],
  touch: [
    [520, 196, 0.5, 0.07, 0, 'sawtooth'],
    [260, 98, 0.55, 0.06, 0.05],
  ],
  cleanse: [
    [880, 1320, 0.2, 0.05],
    [1320, 1760, 0.3, 0.04, 0.12],
  ],
};
