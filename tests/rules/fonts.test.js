// The game's three fonts are trimmed to what the game can show (scripts/fonts.py: from art/fonts,
// as downloaded, to assets/fonts, which the game carries). A new letter or sign in the wording
// that the trimmed fonts lack would be drawn in another font, out of place among its neighbours:
// these cases fail until `python3 scripts/fonts.py` has been run again.
const fs = require('fs'),
  path = require('path'),
  zlib = require('zlib');
const { eq, ok, ROOT } = require('./lib');

const FONTS = ['medievalsharp-400', 'nunito-sans-400', 'nunito-sans-700'];
// Kept whatever the wording says today, for the names players type (ALWAYS in scripts/fonts.py).
const ALWAYS = [
  ...Array.from({ length: 0x7f - 0x20 }, (_, i) => 0x20 + i),
  ...Array.from({ length: 0x100 - 0xa0 }, (_, i) => 0xa0 + i),
  ...[0x131, 0x152, 0x153, 0x2c6, 0x2da, 0x2dc],
  ...[0x2013, 0x2014, 0x2018, 0x2019, 0x201a, 0x201c, 0x201d, 0x201e],
  ...[0x2022, 0x2026, 0x2039, 0x203a, 0x2044, 0x20ac, 0x2122, 0x2212],
];

// A WOFF2 font's tables by name (the file is a list of tables, then all of them squeezed together
// with Brotli). Only the names these cases read are spelled out.
const NAMES = { 0: 'cmap', 27: 'GPOS', 28: 'GSUB' };
/** @param {string} file @returns {Record<string, Buffer>} */
function tablesOf(file) {
  const b = fs.readFileSync(file);
  eq(b.toString('latin1', 0, 4), 'wOF2', file + ' is a WOFF2 font');
  const tables = b.readUInt16BE(12),
    squeezed = b.readUInt32BE(20);
  let at = 48;
  // (A number written 7 bits to a byte, the highest first.)
  const number = () => {
    let n = 0;
    for (;;) {
      const c = b[at++];
      n = n * 128 + (c & 127);
      if (!(c & 128)) return n;
    }
  };
  let offset = 0;
  /** @type {[string, number, number][]} */
  const list = [];
  for (let i = 0; i < tables; i++) {
    const flags = b[at++],
      known = flags & 63,
      tag = known === 63 ? b.toString('latin1', at, (at += 4)) : known,
      // 'glyf' (10) and 'loca' (11) are rewritten when the two high bits are 0, others when not.
      rewritten = tag === 10 || tag === 11 ? flags >> 6 === 0 : flags >> 6 !== 0,
      length = number(),
      stored = rewritten ? number() : length;
    list.push([typeof tag === 'string' ? tag : NAMES[tag] || '#' + tag, offset, stored]);
    offset += stored;
  }
  const all = zlib.brotliDecompressSync(b.subarray(at, at + squeezed));
  return Object.fromEntries(list.map(([name, from, n]) => [name, all.subarray(from, from + n)]));
}
// The characters a font can draw (its 'cmap' table).
/** @param {string} file @returns {Set<number>} */
function charactersOf(file) {
  const t = tablesOf(file).cmap,
    found = new Set();
  ok(t, file + ' says which characters it draws');
  for (let i = 0; i < t.readUInt16BE(2); i++) {
    const s = t.subarray(t.readUInt32BE(8 + i * 8)),
      format = s.readUInt16BE(0);
    if (format === 4) {
      const n = s.readUInt16BE(6) / 2,
        ends = 14,
        starts = 16 + n * 2,
        deltas = starts + n * 2,
        ranges = deltas + n * 2;
      for (let k = 0; k < n; k++) {
        const end = s.readUInt16BE(ends + k * 2),
          start = s.readUInt16BE(starts + k * 2),
          range = s.readUInt16BE(ranges + k * 2);
        for (let c = start; c <= end && c < 0xffff; c++) {
          const glyph = range
            ? s.readUInt16BE(ranges + k * 2 + range + (c - start) * 2)
            : (c + s.readUInt16BE(deltas + k * 2)) & 0xffff;
          if (glyph) found.add(c);
        }
      }
    } else if (format === 12)
      for (let k = 0; k < s.readUInt32BE(12); k++)
        for (let c = s.readUInt32BE(16 + k * 12); c <= s.readUInt32BE(20 + k * 12); c++)
          found.add(c);
  }
  return found;
}
// What a font can do to letters once they are set side by side ('kern', 'liga', 'tnum', 'smcp'...):
// the names in its 'GSUB' (which shapes) and 'GPOS' (where) tables.
/** @param {string} file @returns {string[]} */
function featuresOf(file) {
  const found = new Set();
  for (const t of [tablesOf(file).GSUB, tablesOf(file).GPOS]) {
    if (!t) continue;
    const list = t.subarray(t.readUInt16BE(6));
    for (let i = 0; i < list.readUInt16BE(0); i++)
      found.add(list.toString('latin1', 2 + i * 6, 6 + i * 6));
  }
  return [...found].sort();
}
const hex = c =>
  'U+' + c.toString(16).toUpperCase().padStart(4, '0') + ' ' + String.fromCodePoint(c);
const wording = () =>
  new Set(
    Array.from(fs.readFileSync(path.join(ROOT, 'js/text.js'), 'utf8'), c => c.codePointAt(0)),
  );

module.exports = {
  'every letter, digit and mark of the wording is in the three fonts': () => {
    for (const name of FONTS) {
      const has = charactersOf(path.join(ROOT, 'assets/fonts', name + '.woff2'));
      const missing = [...wording()].filter(
        c => c >= 32 && !has.has(c) && /[\p{L}\p{N}\p{P}]/u.test(String.fromCodePoint(c)),
      );
      eq(missing.map(hex), [], name + ' lacks (run python3 scripts/fonts.py)');
    }
  },
  'trimming took nothing the game shows: what the full font draws, the trimmed one draws': () => {
    // Every character of the game's own files (not only the wording: names and signs elsewhere).
    const shown = new Set();
    const files = [
      'index.html',
      ...fs.readdirSync(path.join(ROOT, 'js')).map(f => 'js/' + f),
      ...fs.readdirSync(path.join(ROOT, 'css'), { recursive: true }).map(f => 'css/' + f),
    ].filter(f => /\.(js|css|html)$/.test(f) && f !== 'js/assets3d.js');
    for (const f of files)
      for (const c of fs.readFileSync(path.join(ROOT, f), 'utf8')) shown.add(c.codePointAt(0));
    ok(shown.size > 200, 'the game files were read: ' + shown.size + ' characters');
    for (const name of FONTS) {
      const full = charactersOf(path.join(ROOT, 'art/fonts', name + '.woff2')),
        has = charactersOf(path.join(ROOT, 'assets/fonts', name + '.woff2'));
      ok(has.size < full.size, name + ' is trimmed');
      const lost = [...shown].filter(c => c >= 32 && full.has(c) && !has.has(c));
      eq(lost.map(hex), [], name + ' lost (run python3 scripts/fonts.py)');
    }
  },
  'what the styles ask of a font, the trimmed font does as the full one did': () => {
    // A style may ask for digits of one width, small capitals and the like. Where the full font
    // has no such shapes the browser makes do (as it always did here); where it has them, the
    // trimmed font must keep them, or digits and capitals would change.
    const ASKS = [
      [/font-variant(?:-numeric)?:[^;]*tabular-nums/, 'tnum'],
      [/font-variant(?:-numeric)?:[^;]*proportional-nums/, 'pnum'],
      [/font-variant(?:-numeric)?:[^;]*oldstyle-nums/, 'onum'],
      [/font-variant(?:-numeric)?:[^;]*lining-nums/, 'lnum'],
      [/font-variant(?:-numeric)?:[^;]*slashed-zero/, 'zero'],
      [/font-variant(?:-numeric)?:[^;]*diagonal-fractions/, 'frac'],
      [/font(?:-variant(?:-caps)?)?:[^;]*\bsmall-caps/, 'smcp'],
      [/font-variant(?:-caps)?:[^;]*all-small-caps/, 'c2sc'],
    ];
    const styles = fs
      .readdirSync(path.join(ROOT, 'css'), { recursive: true })
      .filter(f => String(f).endsWith('.css'))
      .map(f => fs.readFileSync(path.join(ROOT, 'css', String(f)), 'utf8'))
      .join('\n');
    ok(/tabular-nums/.test(styles) && /small-caps/.test(styles), 'the styles were read');
    const asked = ASKS.filter(([re]) => re.test(styles)).map(([, f]) => f);
    // Asked for by name ('font-feature-settings: "ss01"').
    for (const m of styles.matchAll(/font-feature-settings:([^;]*)/g))
      for (const n of m[1].matchAll(/["'](\w{4})["']/g)) asked.push(n[1]);
    for (const name of FONTS) {
      const full = featuresOf(path.join(ROOT, 'art/fonts', name + '.woff2')),
        has = featuresOf(path.join(ROOT, 'assets/fonts', name + '.woff2'));
      eq(
        asked.filter(f => full.includes(f) && !has.includes(f)),
        [],
        name + ' lost what a style asks for (add it to FEATURES in scripts/fonts.py)',
      );
      // What is on without asking stays: kerning, ligatures, shapes that depend on neighbours.
      const always = ['kern', 'liga', 'calt', 'ccmp', 'locl'];
      eq(
        always.filter(f => full.includes(f) && !has.includes(f)),
        [],
        name + ' lost',
      );
    }
  },
  'the Latin letters a player may type in a name stay in the three fonts': () => {
    for (const name of FONTS) {
      const has = charactersOf(path.join(ROOT, 'assets/fonts', name + '.woff2'));
      eq(ALWAYS.filter(c => !has.has(c)).map(hex), [], name + ' lacks');
    }
  },
};
