// The picture on the card when the party finds something (js/findsview.js): small scenes drawn as
// SVG out of plain shapes, all in the same dim mist. Stand-ins until painted pictures come:
// findPic() is the one place to swap them.
const tree = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ s,
  dark = '#16282b',
) =>
  `<path fill="${dark}" d="M${x} ${y - 62 * s}l${13 * s} ${25 * s}h${-6 * s}l${11 * s} ${19 * s}h${-7 * s}l${10 * s} ${18 * s}h${-42 * s}l${10 * s} ${-18 * s}h${-7 * s}l${11 * s} ${-19 * s}h${-6 * s}z"/>`;
// The land every picture stands in: sky, two rows of trees, a bank of mist, the ground.
const land = (sky = '#4d6f76', low = '#1d3236') => `<defs>
<linearGradient id="fpsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${low}"/><stop offset="1" stop-color="${sky}"/></linearGradient>
<linearGradient id="fpland" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#33433b"/><stop offset="1" stop-color="#131a18"/></linearGradient>
<linearGradient id="fpgem" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eafcff"/><stop offset=".45" stop-color="#6fd3f2"/><stop offset="1" stop-color="#1d6f9e"/></linearGradient>
<linearGradient id="fpwood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5a33"/><stop offset="1" stop-color="#3e2413"/></linearGradient>
<radialGradient id="fpglow"><stop offset="0" stop-color="#8fe6ff" stop-opacity=".75"/><stop offset="1" stop-color="#8fe6ff" stop-opacity="0"/></radialGradient>
<radialGradient id="fpfire"><stop offset="0" stop-color="#ffd27a" stop-opacity=".9"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient>
</defs><rect width="200" height="150" fill="url(#fpsky)"/>
<g opacity=".45">${tree(22, 92, 1)}${tree(62, 88, 0.8)}${tree(104, 90, 0.95)}${tree(146, 86, 0.8)}${tree(184, 92, 1.05)}</g>
<ellipse cx="60" cy="88" rx="110" ry="14" fill="#a9c6c6" opacity=".28"/><ellipse cx="160" cy="80" rx="90" ry="10" fill="#c3dad8" opacity=".22"/>
<path d="M0 98q50-12 100-6t100-4v62H0z" fill="url(#fpland)"/>`;
const near = tree(8, 128, 1.5, '#0c1516') + tree(194, 132, 1.6, '#0c1516');
const mist =
  '<ellipse cx="40" cy="138" rx="90" ry="10" fill="#bcd3d1" opacity=".16"/><ellipse cx="170" cy="126" rx="70" ry="8" fill="#bcd3d1" opacity=".14"/>';
// One crystal standing at x, y, leaning.
const gem = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ h,
  turn = 0,
) => {
  const w = h * 0.2;
  return `<g transform="translate(${x} ${y}) rotate(${turn})"><path d="M${-w} 0L${-w} ${-h * 0.72}L0 ${-h}L${w} ${-h * 0.72}L${w} 0z" fill="url(#fpgem)" stroke="#0e3a50" stroke-width="1.4"/><path d="M${-w * 0.2} 0L${-w * 0.2} ${-h * 0.7}L0 ${-h}" fill="none" stroke="#fff" stroke-width="1" opacity=".7"/></g>`;
};
// Someone asleep on the ground: a hump, an ear or two, and their breath.
const sleeper = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {number} */ s,
  skin = '#4c5a3a',
) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cx="0" cy="3" rx="25" ry="5" fill="#000" opacity=".4"/><path d="M-23 2c0-13 12-19 24-16c9 2 14 8 14 16z" fill="${skin}" stroke="#12180e" stroke-width="1.6"/><path d="M8 2c-1-9 5-14 12-12l8-7l-2 11c3 4 0 9-5 9z" fill="${skin}" stroke="#12180e" stroke-width="1.6"/><path d="M19-3l5 1" stroke="#12180e" stroke-width="1.6"/><path d="M-14-6q6-7 14-6" stroke="#8b9a68" stroke-width="1.5" fill="none" opacity=".7"/></g>`;
const zed = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) =>
  `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0h8l-8 9h8" fill="none" stroke="#dcebe6" stroke-width="2" opacity=".85"/>`;
const flame = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) =>
  `<circle cx="${x}" cy="${y - 12 * s}" r="${46 * s}" fill="url(#fpfire)"/><path transform="translate(${x} ${y}) scale(${s})" d="M0-34c3 9 12 13 12 24a12 11 0 0 1-24 0c0-6 4-8 5-13c3 2 4 4 4 6c3-4 4-10 3-17z" fill="#ffb347" stroke="#a8431a" stroke-width="1.5"/>`;
const person = (
  /** @type {number} */ x,
  /** @type {number} */ y,
  /** @type {string} */ cloak,
  s = 1,
  face = true, // (false: seen from behind)
) =>
  `<g transform="translate(${x} ${y}) scale(${s})"><ellipse cy="2" rx="17" ry="4" fill="#000" opacity=".4"/><path d="M-14 2c0-24 5-38 14-38s14 14 14 38z" fill="${cloak}" stroke="#10100e" stroke-width="1.8"/><path d="M-8-32c0-9 4-13 8-13s8 4 8 13c-3 5-13 5-16 0z" fill="${cloak}" stroke="#10100e" stroke-width="1.8"/>${face ? '<ellipse cy="-34" rx="4.6" ry="5.4" fill="#d9b48f"/>' : ''}</g>`;
const logs =
  '<g stroke="#120c07" stroke-width="1.6" stroke-linejoin="round"><path d="M-20 0l36-9l2 5l-36 10z" fill="#5b3a22"/><path d="M-16-10l36 10l-2 5l-36-9z" fill="#6f4a2c"/></g>';

const bag = (/** @type {number} */ x, /** @type {number} */ y) =>
  `<g transform="translate(${x} ${y})" stroke="#1a0f07" stroke-width="1.8" stroke-linejoin="round"><path d="M-13 0c-3-14 4-22 13-22s16 8 13 22z" fill="#a98a56"/><path d="M-6-22l-3-7h18l-3 7z" fill="#8a6c3e"/><path d="M-7-22h14" stroke="#4a3018" stroke-width="3"/></g>`;
const loaf = (/** @type {number} */ x, /** @type {number} */ y, s = 1) =>
  `<g transform="translate(${x} ${y}) scale(${s})" stroke="#4a2a10" stroke-width="1.6"><path d="M-15 0c-3-10 5-14 15-14s18 4 15 14z" fill="#d99a4e"/><path d="M-7-11l3 6M0-12l3 7M7-11l3 6" fill="none" stroke="#f6d59a" stroke-width="2"/></g>`;

/** @type {Record<string, () => string>} */
const SCENES = {
  vein: () =>
    land() +
    near +
    '<path d="M48 128l10-34l22-20l26-8l28 14l18 24l6 26z" fill="#3c4548" stroke="#12181a" stroke-width="2"/><path d="M58 94l22-20l26-8l-12 26z" fill="#59666a" opacity=".8"/>' +
    '<circle cx="104" cy="92" r="52" fill="url(#fpglow)"/>' +
    gem(84, 110, 34, -24) +
    gem(124, 112, 36, 22) +
    gem(97, 112, 52, -5) +
    gem(111, 116, 40, 9) +
    gem(74, 122, 20, -34) +
    gem(138, 122, 20, 36) +
    mist,
  box: () =>
    land() +
    near +
    '<ellipse cx="101" cy="129" rx="52" ry="7" fill="#000" opacity=".45"/><g stroke="#1a0f07" stroke-width="2.4" stroke-linejoin="round"><path d="M58 96h86v32H58z" fill="url(#fpwood)"/><path d="M58 96c0-20 10-28 24-28h38c14 0 24 8 24 28z" fill="#7a4d2a"/><g fill="#aeb7bd"><path d="M70 71l9-3v60h-9zM123 68l9 3v57h-9z"/><path d="M58 92h86v7H58z"/></g><path d="M91 88h20v20H91z" fill="#d9a441"/></g><circle cx="101" cy="96" r="3" fill="#1a0f07"/><path d="M101 96v7" stroke="#1a0f07" stroke-width="2.6"/><path d="M66 82q8-10 20-10" stroke="#f4d9a8" stroke-width="2" fill="none" opacity=".45"/>' +
    mist,
  camp: () =>
    land('#465d73', '#16222f') +
    near +
    '<ellipse cx="86" cy="126" rx="60" ry="7" fill="#000" opacity=".4"/><g stroke="#16110b" stroke-width="2" stroke-linejoin="round"><path d="M38 126l44-60l46 60z" fill="#8d7d5c"/><path d="M82 66l46 60l18-10l-50-54z" fill="#5f5340"/><path d="M68 126l14-46l15 46z" fill="#17130d"/></g><path d="M82 66l-4-8M82 66l6-8" stroke="#4a3421" stroke-width="3"/>' +
    `<g transform="translate(158 132)"><ellipse cy="2" rx="24" ry="6" fill="#20211f"/>${logs}<path d="M0-12c-5-7 5-11 0-19s4-10 1-16" stroke="#cfdcdc" stroke-width="2.4" fill="none" opacity=".4"/></g>` +
    mist,
  pack: () =>
    land('#3f5a68', '#12202a') +
    near +
    '<circle cx="102" cy="98" r="34" fill="url(#fpglow)"/>' +
    '<g stroke="#1a0f07" stroke-width="2" stroke-linejoin="round"><path d="M84 92h36v16H84z" fill="url(#fpwood)"/><path d="M84 90l4-16h34l-2 16z" fill="#7a4d2a"/></g>' +
    gem(94, 93, 14, -14) +
    gem(103, 94, 19, 2) +
    gem(112, 93, 13, 16) +
    sleeper(62, 102, 0.75) +
    sleeper(144, 104, 0.75, '#5a5340') +
    sleeper(46, 124, 1) +
    sleeper(104, 130, 1.05, '#5a5340') +
    sleeper(160, 128, 0.95) +
    zed(74, 74, 0.9) +
    zed(84, 60, 0.7) +
    zed(170, 92, 1) +
    zed(180, 78, 0.75),
  traveler: () =>
    land('#6d6a58', '#22282a') +
    near +
    '<path d="M70 150c12-22 34-30 36-46s-14-14-10-20" fill="none" stroke="#7d6b4c" stroke-width="13" opacity=".4"/>' +
    person(76, 130, '#6d5a3a', 1.45) +
    '<path d="M89 98q16 0 25 6" stroke="#6d5a3a" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M89 98q16 0 25 6" stroke="#10100e" stroke-width="1" fill="none" opacity=".5"/><ellipse cx="117" cy="105" rx="6" ry="4" fill="#d9b48f" stroke="#10100e" stroke-width="1.4"/>' +
    '<path d="M46 134L52 58" stroke="#4a3018" stroke-width="4.5" stroke-linecap="round"/><path d="M52 60c-9-3-10-13-2-15s12 6 7 10" fill="none" stroke="#4a3018" stroke-width="4"/>' +
    '<ellipse cx="136" cy="131" rx="30" ry="6" fill="#000" opacity=".4"/>' +
    bag(148, 130) +
    loaf(122, 131, 0.9) +
    loaf(131, 121, 0.75) +
    mist,
  stone: () =>
    land('#6b5a86', '#191629') +
    near +
    '<g fill="#fff"><circle cx="38" cy="22" r="1.3"/><circle cx="70" cy="12" r="1"/><circle cx="150" cy="18" r="1.4"/><circle cx="176" cy="36" r="1"/></g>' +
    '<ellipse cx="102" cy="129" rx="54" ry="8" fill="#000" opacity=".45"/><circle cx="102" cy="78" r="62" fill="url(#fpglow)" opacity=".75"/>' +
    '<path d="M78 128l4-78l14-20l18 5l10 26l4 67z" fill="#5c6270" stroke="#14151c" stroke-width="2.4" stroke-linejoin="round"/><path d="M96 30l18 5l10 26l4 67h-16l-4-62z" fill="#434857"/>' +
    '<path d="M90 60l3 14M88 86l5 10M100 54l-2 9" stroke="#2c303b" stroke-width="2" fill="none"/><path d="M80 112q10-7 18 0M112 118q8-6 15 0" stroke="#5f7d55" stroke-width="4" fill="none" opacity=".8"/>' +
    [
      [50, 126, 15],
      [152, 127, 13],
      [34, 133, 9],
    ]
      .map(
        ([x, y, r]) =>
          `<path d="M${x - r} ${y}l${r * 0.4}-${r}h${r}l${r * 0.6} ${r}z" fill="#4d5361" stroke="#14151c" stroke-width="1.6"/>`,
      )
      .join('') +
    gem(88, 136, 17, -22) +
    gem(99, 138, 22, -3) +
    gem(111, 137, 16, 18) +
    gem(121, 140, 11, 34) +
    mist,
  thick: () =>
    land('#a9bfbf', '#4a6266') +
    '<path d="M84 150c4-22 12-30 16-54h6c2 24 14 32 22 54z" fill="#8c7b5a" opacity=".8"/>' +
    gem(100, 84, 20, -10) +
    gem(108, 84, 15, 14) +
    '<circle cx="104" cy="76" r="26" fill="url(#fpglow)"/>' +
    '<g fill="#e4efed"><ellipse cx="46" cy="78" rx="62" ry="20" opacity=".75"/><ellipse cx="160" cy="74" rx="60" ry="20" opacity=".75"/><ellipse cx="100" cy="96" rx="96" ry="15" opacity=".62"/><ellipse cx="20" cy="104" rx="60" ry="16" opacity=".6"/><ellipse cx="184" cy="104" rx="58" ry="16" opacity=".6"/><ellipse cx="104" cy="56" rx="80" ry="12" opacity=".4"/></g>' +
    '<g fill="#ffb02e"><ellipse cx="60" cy="80" rx="3.6" ry="2.2"/><ellipse cx="70" cy="80" rx="3.6" ry="2.2"/><ellipse cx="138" cy="76" rx="2.8" ry="1.7"/><ellipse cx="146" cy="76" rx="2.8" ry="1.7"/></g>' +
    (person(74, 142, '#2f4a63', 0.86, false) +
      person(102, 147, '#6b3a34', 0.95, false) +
      person(130, 142, '#3d5a3c', 0.86, false)) +
    tree(4, 134, 1.6, '#0c1516') +
    tree(200, 138, 1.7, '#0c1516'),
  job_rescue: () =>
    land() +
    near +
    '<g stroke="#12100c" stroke-width="2" stroke-linejoin="round"><path d="M36 124V84l22-20l12 12v48z" fill="#59605c"/><path d="M128 124V70l16-10l24 26v38z" fill="#4d5451"/><path d="M60 122l70-26l5 8l-68 26z" fill="#6f4a2c"/></g><path d="M44 96h12v14H44zM146 90h12v14h-12z" fill="#131715"/>' +
    person(100, 128, '#47603a', 0.9) +
    '<path d="M108 98l14-18" stroke="#d9b48f" stroke-width="4" stroke-linecap="round"/>' +
    mist,
  job_relic: () =>
    land('#5b5a7c', '#1c1a30') +
    near +
    '<g stroke="#15131c" stroke-width="2" stroke-linejoin="round" fill="#6d6b7a"><path d="M40 126V62h14v64zM148 126V74l12-6v58z"/><path d="M74 126v-22h54v22z" fill="#7f7d8d"/><path d="M68 104h66v-8H68z" fill="#9593a3"/></g><circle cx="101" cy="78" r="36" fill="url(#fpglow)"/><g stroke="#3d2408" stroke-width="2"><path d="M88 66h26c0 16-5 22-13 22s-13-6-13-22z" fill="#e2b04f"/><path d="M97 88h8v6h-8zM91 94h20" fill="#e2b04f"/></g>' +
    mist,
  job_trade: () =>
    land() +
    near +
    '<g stroke="#16100a" stroke-width="2" stroke-linejoin="round"><path d="M98 112h62l6-24H92z" fill="url(#fpwood)"/><path d="M98 88c4-26 56-26 62 0z" fill="#b9a67c"/></g><g fill="#3a2716" stroke="#8b6439" stroke-width="3"><circle cx="112" cy="118" r="11"/><circle cx="150" cy="118" r="11"/></g><path d="M92 96l-22 14" stroke="#6f4a2c" stroke-width="4"/>' +
    person(56, 128, '#6b4a6e', 1.05) +
    mist,
  job_defend: () =>
    land('#6a5a55', '#1f1b26') +
    near +
    '<g stroke="#130d08" stroke-width="2" stroke-linejoin="round"><path d="M84 128l10-54h14l10 54z" fill="#5b3a22"/><path d="M80 74h42v-10H80z" fill="#7a5230"/><path d="M88 106l26-18M86 88l28 18" fill="none" stroke="#7a5230" stroke-width="4"/></g>' +
    flame(101, 64, 1.05) +
    '<g fill="#3a2a1c" stroke="#130d08" stroke-width="2">' +
    [30, 44, 58, 140, 154, 168].map(x => `<path d="M${x} 130v-26l6-8l6 8v26z"/>`).join('') +
    '</g>' +
    mist,
};
/** The picture for a find ('vein') or a job (job_relic); the words beside it say what it is. */
export const findPic = (/** @type {string} */ kind) =>
  `<svg class="findpic" viewBox="0 0 200 150" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${(SCENES[kind] || SCENES.box)()}</svg>`;
