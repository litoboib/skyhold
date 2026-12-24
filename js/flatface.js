// A champion's face where there is no 3D (js/fig3d.js takes it from their figure otherwise): a
// small drawing of their own hair, skin, shirt and role's garb, as an <img> address. What they chose
// under Appearance shows (js/atelier.js); the rest comes from their name, as it does on the 3D
// figure, so a champion always looks the same and two of them are told apart.
import { lookColor, lookIndex, lookKey, rigCompatible } from './atelier.js';
import { RCOL } from './raid.js';
import { t3Want } from './town3d.js';
import { t3Body, t3Hair } from './town3dfig.js';

const KEEP = 96; // the most drawings kept
/** @type {Map<string, string>} */
const drawn = new Map();

const SKIN = ['#e6b18c', '#d79c76', '#f0c6a6', '#c48a66'],
  EYES = ['#5b3a22', '#3f6f8f', '#4c7a45', '#6b5a8a', '#2c2622'],
  HAIR = ['#2e2119', '#6b4526', '#b08a4e', '#8b3f1c', '#9a948a'], // (names t3Hair has no colour for)
  STEEL = '#93a5b5';
// Another number from the same name for each thing it decides (n), so they do not go together.
function from(/** @type {string} */ name, /** @type {number} */ n, /** @type {any[]} */ list) {
  let h = 2166136261 ^ n;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  h ^= h >>> 15;
  return list[(h >>> 0) % list.length];
}
// A colour (#rrggbb) made lighter (k above 0) or darker (below 0).
const tone = (/** @type {string} */ hex, /** @type {number} */ k) =>
  '#' +
  [1, 3, 5]
    .map(i => {
      const v = parseInt(hex.slice(i, i + 2), 16);
      return Math.round(v + ((k > 0 ? 255 : 0) - v) * Math.abs(k))
        .toString(16)
        .padStart(2, '0');
    })
    .join('');
const shape = (/** @type {string} */ d, /** @type {string} */ fill, more = '') =>
  `<path d="${d}" fill="${fill}" ${more}/>`;
const dot = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ r,
  /** @type {string} */ fill,
  more = '',
) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${more}/>`;
const line = (/** @type {string} */ d, /** @type {string} */ col, /** @type {number} */ w) =>
  shape(d, 'none', `stroke="${col}" stroke-width="${w}" stroke-linecap="round"`);

// Where the hair meets the forehead, from right to left (l and r: the sides of the head).
/** @type {Record<string, (l: number, r: number) => string>} */
const HAIRLINE = {
  even: (l, r) => `C${r - 4} 33 ${l + 4} 33 ${l + 3} 43`,
  swept: (l, r) => `C${r - 5} 37 ${l + 17} 40 ${l + 10} 31C${l + 8} 37 ${l + 4} 38 ${l + 3} 43`,
  parted: (l, r) => `C${r - 4} 40 55 38 50 29C45 38 ${l + 4} 40 ${l + 3} 43`,
  fringe: (l, r) =>
    `C${r - 4} 41 ${r - 7} 42 59 42L55 38 50 42 45 38 41 42 ${l + 5} 41 ${l + 3} 43`,
  peak: (l, r) => `C${r - 4} 31 55 32 50 37C45 32 ${l + 4} 31 ${l + 3} 43`,
};
// The haircuts: [hairline, what else]. 0 to 6 are those of Appearance; its 0 ("Original") is one
// of WOMEN or MEN, by name.
const CUTS = [[], ['even'], ['swept'], ['peak', 'knot'], ['parted', 'braids'], ['', 'crest'], ['']],
  WOMEN = [
    ['parted', 'long'],
    ['fringe', 'bob'],
    ['swept', 'long'],
    ['peak', 'knot'],
    ['swept', 'tail'],
    ['fringe', 'long'],
    ['parted', 'bob'],
  ],
  MEN = [
    ['even'],
    ['swept'],
    ['parted', 'bob'],
    ['peak'],
    ['fringe'],
    ['even', 'curls'],
    ['peak', 'tail'],
  ];

/** The drawing itself, 100 wide and 150 tall: the head round (50, 48), the chest below. */
function bust(/** @type {Champion} */ c) {
  const kind = c.cls || c.role,
    own = rigCompatible(c), // (the special models: a bearded tank, women as mages)
    woman =
      own && c.role === 'tank'
        ? false
        : (own && c.cls === 'Mage') || t3Body(c) === 'q-female-peasant',
    elf = c.role === 'healer',
    skin = lookColor(c, 'skin') || from(c.name, 1, SKIN),
    dark = tone(skin, -0.28),
    hair = lookColor(c, 'hair') || t3Hair(c) || from(c.name, 5, HAIR),
    shine = tone(hair, 0.22),
    role = RCOL[c.role] || '#8a7458',
    cloth = lookColor(c, 'dye') || (c.hero && c.col) || role,
    trim = lookColor(c, 'trim') || '#e8b94f',
    // The head's half width, its jaw and its chin; how wide the shoulders are.
    [w0, j, chin] = [
      [16.5, 10, 71],
      [18, 15, 70],
      [15.5, 4, 74],
      [18.5, 18, 71],
    ][lookIndex(c, 'face')],
    w = w0 - (woman ? 1 : 0),
    sh = [36, 31, 41, 44][lookIndex(c, 'build')] - (woman ? 5 : 0) + (c.role === 'tank' ? 4 : 0),
    l = 50 - w - 1.5,
    r = 50 + w + 1.5,
    cut = lookIndex(c, 'cut'),
    [edge, extra] = cut ? CUTS[cut] : from(c.name, 2, woman ? WOMEN : MEN),
    beard = woman || elf ? '' : from(c.name, 3, own && c.role === 'tank' ? TANKS : BEARDS),
    locks = `stroke="${shine}" stroke-width=".8"`,
    both = (/** @type {(s: number) => string} */ f) => f(-1) + f(1);
  let o = '';
  // Behind the head.
  if (extra === 'long')
    o += shape(
      `M${l} 36C${l - 9} 60 ${l - 5} 82 ${l - 7} 98H${r + 7}C${r + 5} 82 ${r + 9} 60 ${r} 36Z`,
      tone(hair, -0.2),
      locks,
    );
  if (extra === 'bob')
    o += shape(
      `M${l} 34C${l - 8} 50 ${l - 6} 64 ${l - 2} 71H${r + 2}C${r + 6} 64 ${r + 8} 50 ${r} 34Z`,
      tone(hair, -0.2),
      locks,
    );
  if (extra === 'tail')
    o += shape(
      `M${r - 6} 28C${r + 14} 34 ${r + 12} 66 ${r + 7} 88C${r + 1} 74 ${r + 3} 54 ${r - 4} 44Z`,
      hair,
      locks,
    );
  if (extra === 'knot') o += dot(50, 20.5, 7.5, hair, locks);
  // Neck, shoulders and shirt.
  o +=
    shape('M42 62H58V84H42Z', dark) +
    shape(
      `M${50 - sh} 150C${50 - sh} 104 ${50 - sh + 2} 90 ${50 - sh + 14} 86L42 80Q50 90 58 80L${50 + sh - 14} 86C${50 + sh - 2} 90 ${50 + sh} 104 ${50 + sh} 150Z`,
      cloth,
    ) +
    shape(`M50 88L58 80 63 82 51 104 37 82 42 80Z`, tone(cloth, -0.35)) +
    line(`M50 104V150M${50 - sh + 13} 104V150M${50 + sh - 13} 104V150`, tone(cloth, -0.3), 1.4);
  o += garb(kind, c.role, sh, cloth, trim, both);
  // Ears (an elf's are long) and the face.
  o += both(s =>
    elf
      ? shape(`M${50 + s * (w - 1)} 44L${50 + s * (w + 15)} 36 ${50 + s * (w - 1)} 57Z`, skin)
      : `<ellipse cx="${50 + s * (w + 0.5)}" cy="50" rx="2.6" ry="4.4" fill="${dark}"/>`,
  );
  const head = `M${50 - w} 42C${50 - w} 20 ${50 + w} 20 ${50 + w} 42V52C${50 + w} 61 ${50 + j} ${chin} 50 ${chin}C${50 - j} ${chin} ${50 - w} 61 ${50 - w} 52Z`;
  o += shape(head, skin);
  if (beard === 'full')
    o += shape(
      `M${50 - w} 50C${50 - w} 62 ${50 - j - 1} ${chin + 4} 50 ${chin + 5}C${50 + j + 1} ${chin + 4} ${50 + w} 62 ${50 + w} 50C${50 + w - 3} 58 58 57 50 58C42 57 ${50 - w + 3} 58 ${50 - w} 50Z`,
      hair,
      locks,
    );
  if (beard === 'chin') o += shape(`M44 65C46 63 54 63 56 65L54 ${chin + 4}H46Z`, hair);
  if (beard === 'lip' || beard === 'chin') o += shape('M42 61Q50 55 58 61Q50 59 42 61Z', hair);
  if (beard === 'stubble')
    o += shape(`M36 58Q50 62 64 58L57 ${chin - 1}H43Z`, hair, 'opacity=".25"');
  // Eyes, brows, nose and mouth.
  const iris = from(c.name, 4, EYES),
    brow = tone(hair, hair === '#ffdf8c' ? -0.4 : -0.15);
  o +=
    both(
      s =>
        `<ellipse cx="${50 + s * 7}" cy="50" rx="3.4" ry="${woman ? 2.6 : 2.1}" fill="#fbf5ec"/>` +
        dot(50 + s * 7, 50, 1.9, iris) +
        line(
          `M${50 + s * 3.4} 49Q${50 + s * 7} 46 ${50 + s * 11} 49`,
          '#2b1c16',
          woman ? 1.5 : 0.9,
        ) +
        line(
          `M${50 + s * 3.4} 45Q${50 + s * 8} ${woman ? 41 : 42.5} ${50 + s * 11.5} 45`,
          brow,
          woman ? 1.3 : 2.1,
        ),
    ) +
    line('M50 51L48.6 57H51', dark, 1.2) +
    line(
      woman ? 'M46.5 63Q50 65.5 53.5 63' : 'M46 63Q50 64.4 54 63',
      woman ? '#a8433f' : tone(skin, -0.5),
      woman ? 2 : 1.4,
    );
  if (c.role === 'sabotager')
    o += shape(
      `M${50 - w} 54Q50 58 ${50 + w} 54L${50 + w - 4} 64 50 ${chin + 4} ${50 - w + 4} 64Z`,
      tone(cloth, -0.35),
    );
  // The hair on top.
  if (edge)
    o += shape(
      `M${l} 52C${l - 4} 13 ${r + 4} 13 ${r} 52L${r - 3} 43${HAIRLINE[edge](l, r)}Z`,
      hair,
      locks,
    );
  else
    o += shape(
      `M${50 - w} 42C${50 - w} 20 ${50 + w} 20 ${50 + w} 42Q50 26 ${50 - w} 42Z`,
      hair,
      'opacity=".3"',
    );
  if (extra === 'crest') o += shape('M43 38C36 6 64 6 57 38Q50 32 43 38Z', hair, locks);
  if (extra === 'curls')
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (1 + i / 6);
      o += dot(50 + Math.cos(a) * w, 40 + Math.sin(a) * 15, 5.5, hair, locks);
    }
  if (extra === 'braids')
    o += both(s =>
      [0, 1, 2, 3, 4, 5]
        .map(i => dot(50 + s * (w + 2.5), 54 + i * 7, 4.6 - i * 0.3, hair, locks))
        .join(''),
    );
  // On their brow: a healer's circlet, an enhancer's golden band.
  if (elf || c.role === 'enhancer')
    o +=
      line(`M${50 - w} 40Q50 34 ${50 + w} 40`, trim, elf ? 1.5 : 2.8) +
      dot(50, 37, 2.4, elf ? '#3fd08a' : '#fff1b8', `stroke="${trim}"`);
  return o;
}
const BEARDS = ['', 'stubble', 'chin', 'lip', 'full'],
  TANKS = ['full', 'chin', 'full', 'stubble'];
// What they wear on their shoulders, by class or role.
function garb(
  /** @type {string} */ kind,
  /** @type {string} */ role,
  /** @type {number} */ sh,
  /** @type {string} */ cloth,
  /** @type {string} */ trim,
  /** @type {(f: (s: number) => string) => string} */ both,
) {
  const edge = `stroke="${trim}" stroke-width="1.6"`,
    cape = `M42 79Q50 90 58 79L${50 + sh - 3} 92Q${50 + sh - 4} 106 ${50 + sh - 8} 108Q50 118 ${50 - sh + 8} 108Q${50 - sh + 4} 106 ${50 - sh + 3} 92Z`;
  if (role === 'tank' || kind === 'Brawler')
    return both(s =>
      shape(
        `M${50 + s * (sh - 18)} 84Q${50 + s * (sh + 3)} 78 ${50 + s * (sh + 4)} 106Q${50 + s * (sh - 10)} 100 ${50 + s * (sh - 18)} 84Z`,
        role === 'tank' ? STEEL : '#7a4b2c',
        edge,
      ),
    );
  if (role === 'healer') return shape(cape, tone(cloth, 0.75), edge) + dot(50, 99, 3, cloth, edge);
  if (kind === 'Mage')
    return (
      both(s =>
        shape(`M${50 + s * 6} 92L${50 + s * 20} 66 ${50 + s * 24} 90Z`, tone(cloth, -0.45), edge),
      ) + dot(50, 96, 3.4, trim)
    );
  if (kind === 'Archer')
    return (
      shape(cape, '#5f6b3c', edge) + line(`M${50 - sh + 8} 92L${50 + sh - 12} 148`, '#4a2f1c', 5)
    );
  if (role === 'enhancer') return shape(cape, tone(cloth, 0.35), edge);
  return shape('M37 78Q50 92 63 78L66 90Q50 104 34 90Z', tone(cloth, -0.45), edge); // a scarf
}
/**
 * Champion c's drawn face, close up for a round frame, or (tall) with their chest for a card. ''
 * while 3D is on, which has their figure. Drawn once and kept; were portraits to grow with stars,
 * c.star would join the key.
 */
export function flatFace(/** @type {Champion} */ c, tall = false) {
  if (t3Want()) return '';
  const key = [tall, c.name, c.role, c.cls, c.hero && c.col, lookKey(c)].join('|'),
    had = drawn.get(key);
  if (had) return had;
  const svg = tall
      ? `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" viewBox="0 0 100 150">${bust(c)}</svg>`
      : `<svg xmlns="http://www.w3.org/2000/svg" width="136" height="136" viewBox="17 13 66 66"><path d="M0 0H100V100H0Z" fill="${tone(RCOL[c.role] || '#8a7458', -0.45)}"/>${bust(c)}</svg>`,
    url = 'data:image/svg+xml,' + encodeURIComponent(svg).replaceAll("'", '%27');
  if (drawn.size >= KEEP) drawn.delete(String(drawn.keys().next().value));
  drawn.set(key, url);
  return url;
}
