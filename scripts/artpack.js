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
// - repeated stretches of the rest (shapes, pictures, clips: bytes) refer back to bytes already
//   written, wherever they start.
// What is left of the bytes stands in letters that hold four bytes in five of them, where base64
// needs five and a third.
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
    // (A letter stays bare: behind a backslash, d or w would mean something else.)
    cls = (/** @type {string[]} */ a) => a.map(c => (/\w/.test(c) ? c : '\\' + c)).join('');
  return (
    `c=[...'${alone.join('')}'],w={};` +
    `for(const l of'${lead.join('')}')for(let i=32;i<127;i++)i!=39&&i!=92&&c.push(l+String.fromCharCode(i));` +
    `'${ids.map(id => words[id]).join(sep)}'.split('${sep}').forEach((x,i)=>w[c[i]]=x);` +
    `const j='${body}'.replace(/${lead.length ? `[${cls(lead)}][^]|` : ''}[${cls(alone)}]/g,x=>w[x]).split('${sep}')`
  );
}

// Bytes as letters, five for every four bytes (base64 takes five and a third). The signs run from
// '(' to '|', but for two that the built file must not have as they are: '<' could spell the end of
// the page's script and '\' would need escaping, so '#' and '%' stand in for them.
/** @param {Uint8Array} bytes @returns {string} */
function letters(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 4) {
    let n = 0;
    for (let k = 0; k < 4; k++) n = n * 256 + (bytes[i + k] || 0);
    let five = '';
    for (let k = 0; k < 5; k++) {
      const c = String.fromCharCode(40 + (n % 85));
      five = (c === '<' ? '#' : c === '\\' ? '%' : c) + five;
      n = Math.floor(n / 85);
    }
    out += five;
  }
  return out;
}
// The same backwards, in the game's own words (a few bytes too many at the end do no harm).
const UNLETTER =
  'u=s=>{const b=new Uint8Array(s.length/5*4);for(let i=0,o=0;i<s.length;){let n=0;' +
  'for(let k=5;k--;){const c=s.charCodeAt(i++);n=n*85+(c==35?20:c==37?52:c-40)}' +
  'b[o++]=n>>>24;b[o++]=n>>>16;b[o++]=n>>>8;b[o++]=n}return b}';

const SHORTEST = 6, // bytes; a shorter repeat is hardly worth pointing at
  LOOK = 64; // earlier places looked at for the longest repeat

// The bytes with every repeat left out, and the list of those: how many bytes to take as they come,
// how many to copy after them, and from how far back. Each number is written seven bits at a time.
/** @param {Uint8Array} bytes @returns {{ plain: Uint8Array, steps: Uint8Array }} */
function repeats(bytes) {
  const plain = /** @type {number[]} */ ([]),
    steps = /** @type {number[]} */ ([]),
    seen = /** @type {Map<number, number[]>} */ (new Map()),
    put = (/** @type {number} */ n) => {
      for (; n > 127; n = Math.floor(n / 128)) steps.push((n % 128) + 128);
      steps.push(n);
    },
    key = (/** @type {number} */ i) =>
      bytes[i] * 16777216 + bytes[i + 1] * 65536 + bytes[i + 2] * 256 + bytes[i + 3],
    learn = (/** @type {number} */ i) => {
      if (i + 4 > bytes.length) return;
      const at = seen.get(key(i));
      if (at) at.push(i);
      else seen.set(key(i), [i]);
    },
    longest = (/** @type {number} */ i) => {
      const at = (i + 4 <= bytes.length && seen.get(key(i))) || [];
      let n = 0,
        from = 0;
      for (let k = at.length - 1; k >= 0 && k >= at.length - LOOK; k--) {
        let m = 4;
        while (i + m < bytes.length && bytes[at[k] + m] === bytes[i + m]) m++;
        if (m > n) [n, from] = [m, at[k]];
      }
      return { n, from };
    };
  let run = 0;
  for (let i = 0; i < bytes.length;) {
    const { n, from } = longest(i);
    learn(i);
    // (A longer one that starts at the next byte is worth the wait.)
    if (n < SHORTEST || longest(i + 1).n > n + 1) {
      plain.push(bytes[i++]);
      run++;
      continue;
    }
    put(run);
    put(n);
    put(i - from);
    run = 0;
    for (let k = 1; k < n; k++) learn(i + k);
    i += n;
  }
  put(run);
  put(0);
  return { plain: Uint8Array.from(plain), steps: Uint8Array.from(steps) };
}
// The same backwards: `b` becomes all the bytes (`l` of them), from the letters `p` and `q`.
const UNREPEAT =
  'b=new Uint8Array(l);{let i=0,o=0,a=0,r=()=>{let n=0,m=1,c;do c=q[a++],n+=c%128*m,m*=128;while(c>127);return n};' +
  'for(;;){let n=r();b.set(p.subarray(i,i+n),o);i+=n;o+=n;n=r();if(!n)break;' +
  'for(const d=r();n--;o++)b[o]=b[o-d]}}';

/**
 * The script that sets A3D, for the built game.
 * @param {string} source js/assets3d.js, as it is written
 * @returns {string} one line
 */
function compactArt(source) {
  const json = source.slice(source.indexOf('{'), source.lastIndexOf('}') + 1),
    art = JSON.parse(json),
    whole = JSON.stringify(art),
    heads = /** @type {string[]} */ ([]),
    parts = /** @type {Buffer[]} */ ([]);
  // What is bytes written as base64 goes into one long row of bytes, in the order of the art.
  // In its place stands '^', how many bytes it has there, and for a picture '^' and the words
  // before it. A model's description is kept apart: '^^' and how many bytes the model has without.
  eachString(art, v => {
    const at = v.startsWith('data:') ? v.indexOf(';base64,') + 8 : 0,
      b = Buffer.from(v.slice(at), 'base64');
    if (b.length < 3 || b.toString('base64') !== v.slice(at)) {
      if (v[0] === '^') throw Error('A word of the art starts with the sign for packed bytes');
      return v;
    }
    if (v.startsWith(GLB)) {
      const end = 20 + b.readUInt32LE(12),
        head = b.subarray(20, end).toString('latin1');
      if (/^[\x20-\x7e]*$/.test(head)) {
        heads.push(head);
        parts.push(b.subarray(0, 20), b.subarray(end));
        return '^^' + (b.length - head.length);
      }
    }
    parts.push(b);
    return '^' + b.length + (at ? '^' + v.slice(0, at) : '');
  });
  const reading = describe(heads);
  if (!reading) throw Error("No shorthand to be had for the models' descriptions");
  const bytes = Buffer.concat(parts),
    { plain, steps } = repeats(bytes),
    text = JSON.stringify(art),
    // (Between single quotes the text's own double ones need no backslash.)
    told = /['\\]/.test(text) ? JSON.stringify(text) : `'${text}'`,
    out =
      `const A3D=(()=>{const a=JSON.parse(${told}),${reading},` +
      `${UNLETTER},l=${bytes.length},p=u('${letters(plain)}'),q=u('${letters(steps)}'),${UNREPEAT}` +
      // (Letters from bytes a stretch at a time: a call takes only so many.)
      'let at=0,h=0;const t=n=>{let s="";for(const e=at+n;at<e;)s+=String.fromCharCode.apply(0,b.subarray(at,at=Math.min(e,at+8192)));return s},' +
      'f=o=>{for(const k in o){const v=o[k];if(typeof v=="string"){if(v[0]=="^"){const[,n,w]=v.split("^");' +
      'o[k]=n?(w||"")+btoa(t(+n)):btoa(t(20)+j[h++]+t(w-20))}}else f(v)}};f(a);return a})();';
  // Unpack it as the game will, and compare with what went in.
  if (/[\n\r\u2028\u2029]|<\/script|<!--/i.test(out))
    throw Error('The packed art would end the script');
  const back = new Function(out + 'return A3D')();
  if (JSON.stringify(back) !== whole) throw Error('The packed art does not unpack to the art');
  return out;
}

module.exports = { compactArt };
