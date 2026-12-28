// How the packed 3D art (js/assets3d.js) is written into the built game (scripts/build.js): the
// same art, in fewer letters. Nothing is lost: the build unpacks what it wrote and stops unless
// every model, texture and clip comes back exactly as it went in.
//
// Two things repeat in the art, and each is written once:
// - every model (a GLB file in base64) starts with a description of itself in words ("accessors",
//   "bufferViews", "byteOffset"...), a fifth of all the art. In base64 those words take a third
//   more room and never look alike twice. Here the descriptions stand as plain text, with one or
//   two signs in place of each run of letters that comes back often (the signs are ones the
//   descriptions never use);
// - repeated stretches of the rest refer back to text already written.
const GLB = 'Z2xURg', // 'glTF', the first letters of every model
  // Signs a description's shorthand never uses: the quote and backslash would need escaping in the
  // built file, and '<' could spell the end of the page's script.
  NEVER = '\'\\<"',
  MOST = 800, // shorthands at most
  FEWEST = 4; // a run of letters that comes back fewer times than this stays as it is

/** @param {any} o @param {(v: string) => string} fn */
function eachString(o, fn) {
  for (const k in o) {
    const v = o[k];
    if (typeof v === 'string') o[k] = fn(v);
    else if (v && typeof v === 'object') eachString(v, fn);
  }
}

// Shorthands for the runs of letters that come back most in `text` (lines apart never join):
// pairs of neighbours become one sign, most frequent first, and pairs of those again.
/** @param {string} text @returns {{ seq: number[], words: string[] }} */
function shorten(text) {
  let seq = Array.from(text, c => c.charCodeAt(0));
  const words = [];
  for (let i = 0; i < 128; i++) words[i] = String.fromCharCode(i);
  for (;;) {
    const count = new Map();
    for (let i = 0; i + 1 < seq.length; i++) {
      if (seq[i] === 10 || seq[i + 1] === 10) continue;
      const k = seq[i] * 65536 + seq[i + 1];
      count.set(k, (count.get(k) || 0) + 1);
    }
    // Several pairs in one pass, none sharing a sign with another (so each count stays true).
    const taken = new Set(),
      pairs = new Map();
    for (const [k, n] of [...count].sort((a, b) => b[1] - a[1] || a[0] - b[0])) {
      if (n < FEWEST || pairs.size >= 12 || words.length >= 128 + MOST) break;
      const a = Math.floor(k / 65536),
        b = k % 65536;
      if (taken.has(a) || taken.has(b)) continue;
      taken.add(a).add(b);
      pairs.set(k, words.length);
      words.push(words[a] + words[b]);
    }
    if (!pairs.size) break;
    const out = [];
    for (let i = 0; i < seq.length; i++) {
      const id = pairs.get(seq[i] * 65536 + seq[i + 1]);
      if (id === undefined) out.push(seq[i]);
      else {
        out.push(id);
        i++;
      }
    }
    seq = out;
  }
  return { seq, words };
}

// The models' descriptions, as one line of text with shorthands, and how to read it back (the
// script's own words: `j` becomes the list of descriptions).
/** @param {string[]} heads @returns {string | null} */
function describe(heads) {
  const text = heads.join('\n'),
    used = new Set(text),
    free = [];
  for (let c = 33; c < 127; c++) {
    const ch = String.fromCharCode(c);
    if (!used.has(ch) && !NEVER.includes(ch)) free.push(ch);
  }
  const sep = free.pop();
  if (!sep || free.length < 3) return null;
  const { seq, words } = shorten(text),
    often = new Map();
  for (const s of seq) if (s >= 128) often.set(s, (often.get(s) || 0) + 1);
  const ids = [...often.keys()].sort(
    (a, b) => /** @type {number} */ (often.get(b)) - /** @type {number} */ (often.get(a)) || a - b,
  );
  // Signs standing alone for the most frequent, and signs that lead a pair for the rest; the
  // second of a pair is any sign but a quote or a backslash.
  const second = [];
  for (let c = 32; c < 127; c++) if (c !== 39 && c !== 92) second.push(String.fromCharCode(c));
  let leads = 0;
  while (free.length - leads + leads * second.length < ids.length) leads++;
  if (leads > free.length) return null;
  const lead = free.slice(0, leads),
    alone = free.slice(leads),
    codes = [...alone, ...lead.flatMap(l => second.map(s => l + s))],
    code = new Map(ids.map((id, i) => [id, codes[i]])),
    body = seq.map(s => (s === 10 ? sep : s < 128 ? String.fromCharCode(s) : code.get(s))).join(''),
    cls = (/** @type {string[]} */ a) => a.map(c => '\\' + c).join('');
  return (
    `c=[...'${alone.join('')}'],w={};` +
    `for(const l of'${lead.join('')}')for(let i=32;i<127;i++)i!=39&&i!=92&&c.push(l+String.fromCharCode(i));` +
    `'${ids.map(id => words[id]).join(sep)}'.split('${sep}').forEach((x,i)=>w[c[i]]=x);` +
    `const j='${body}'.replace(/${lead.length ? `[${cls(lead)}][^]|` : ''}[${cls(alone)}]/g,x=>w[x]).split('${sep}')`
  );
}

// Replace a repeat with ~, four base-36 digits for its start and two for its length.
// Point only into plain letters already written. One pass in the browser can then
// read every repeat straight from the packed string, with no chain of lookups.
/** @param {string} text */
function repeats(text) {
  if (text.includes('~') || text.length >= 36 ** 4) return JSON.stringify(text);
  const seen = new Map(),
    chunks = [];
  let literal = 0,
    written = 0,
    block = { end: text.length };
  for (let i = 0; i + 9 <= text.length;) {
    if (i - literal >= 9) {
      const word = text.slice(i - 9, i);
      if (!seen.has(word)) seen.set(word, { at: i - 9, offset: written + i - 9 - literal, block });
    }
    const key = text.slice(i, i + 9),
      previous = seen.get(key);
    if (!previous) {
      i++;
      continue;
    }
    const end = Math.min(i, previous.block.end);
    let n = 9;
    while (n < 1295 && previous.at + n < end && text[previous.at + n] === text[i + n]) n++;
    chunks.push(
      text.slice(literal, i),
      '~' + previous.offset.toString(36).padStart(4, '0') + n.toString(36).padStart(2, '0'),
    );
    written += i - literal + 7;
    block.end = i;
    block = { end: text.length };
    i += n;
    literal = i;
  }
  chunks.push(text.slice(literal));
  return (
    JSON.stringify(chunks.join('')) +
    '.replace(/~(....)(..)/g,(_,p,n,i,s)=>s.slice(parseInt(p,36),parseInt(p,36)+parseInt(n,36)))'
  );
}

/**
 * The script that sets A3D, for the built game.
 * @param {string} source js/assets3d.js, as it is written
 * @returns {string} one line
 */
function compactArt(source) {
  const json = source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1),
    art = JSON.parse(json),
    whole = JSON.stringify(art),
    heads = /** @type {string[]} */ ([]);
  // Each model: '^' which description '^' what comes before it '^' a few bytes after it '^' the
  // rest. The rest starts a whole number of blocks in, as it did, so equal blocks still meet.
  eachString(art, v => {
    if (!v.startsWith(GLB)) return v;
    const b = Buffer.from(v, 'base64'),
      end = 20 + b.readUInt32LE(12),
      head = b.subarray(20, end).toString('latin1'),
      cut = Math.min(b.length, end + ((12 - (end % 12)) % 12));
    if (b.toString('base64') !== v || !/^[\x20-\x7e]*$/.test(head) || cut % 3) return v;
    heads.push(head);
    const part = (/** @type {number} */ from, /** @type {number} */ to) =>
      b.subarray(from, to).toString('base64');
    return `^${heads.length - 1}^${part(0, 20)}^${part(end, cut)}^${part(cut, b.length)}`;
  });
  const reading = heads.length ? describe(heads) : null;
  // (No shorthand to be had: the art as it was, with only its repeats shortened.)
  const text = reading ? JSON.stringify(art) : whole;
  const out =
    'const A3D=(()=>{const a=JSON.parse(' +
    repeats(text) +
    ')' +
    (reading
      ? `,${reading},f=o=>{for(const k in o){const v=o[k];if(typeof v=="string"){if(v[0]=="^"){const p=v.split("^");o[k]=btoa(atob(p[2])+j[p[1]]+atob(p[3]))+p[4]}}else f(v)}};f(a)`
      : '') +
    ';return a})();';
  // Unpack it as the game will, and compare with what went in.
  if (/[\n\r\u2028\u2029]|<\/script|<!--/i.test(out))
    throw Error('The packed art would end the script');
  const back = new Function(out + 'return A3D')();
  if (JSON.stringify(back) !== whole) throw Error('The packed art does not unpack to the art');
  return out;
}

module.exports = { compactArt };
