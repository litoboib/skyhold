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

// The characters a WOFF2 font can draw (its 'cmap' table; the file is a list of tables, then all
// of them squeezed together with Brotli).
/** @param {string} file @returns {Set<number>} */
function charactersOf(file) {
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
  let offset = 0,
    cmapAt = -1;
  for (let i = 0; i < tables; i++) {
    const flags = b[at++],
      known = flags & 63,
      tag = known === 63 ? b.toString('latin1', at, (at += 4)) : known,
      // 'glyf' (10) and 'loca' (11) are rewritten when the two high bits are 0, others when not.
      rewritten = tag === 10 || tag === 11 ? flags >> 6 === 0 : flags >> 6 !== 0,
      length = number(),
      stored = rewritten ? number() : length;
    if (tag === 0) cmapAt = offset; // 'cmap' is the first known name
    offset += stored;
  }
  ok(cmapAt >= 0, file + ' says which characters it draws');
  const t = zlib.brotliDecompressSync(b.subarray(at, at + squeezed)).subarray(cmapAt),
    found = new Set();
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
  'the Latin letters a player may type in a name stay in the three fonts': () => {
    for (const name of FONTS) {
      const has = charactersOf(path.join(ROOT, 'assets/fonts', name + '.woff2'));
      eq(ALWAYS.filter(c => !has.has(c)).map(hex), [], name + ' lacks');
    }
  },
};
