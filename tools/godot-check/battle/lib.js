// Runs today's rules (js/, in plain Node) and their Godot translation (godot/rules/) on the same questions and
// compares what comes out. Godot runs from a small project of its own in dist/, never from godot/ itself.
// The path of Godot 4.8 is given as GODOT=/path/to/godot (keep the program outside the repository).
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { execFileSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '../../..'),
  // (FAULT: the rules with a mistake put in on purpose, in a folder of their own: faults.js.)
  FAULT = process.env.FAULT || '',
  DIR = FAULT ? FAULT + '-check' : path.join(ROOT, 'dist/godot-check/battle'),
  PARTS = process.env.ONE ? 1 : Math.max(1, Math.min(4, os.availableParallelism()));

/** Makes the project Godot runs in: links to the rules, to these checks and to fresh tables. */
function project() {
  if (!process.env.GODOT) throw new Error('Say where Godot 4.8 is: GODOT=/path/to/godot node ...');
  fs.mkdirSync(DIR, { recursive: true });
  if (!FAULT) execFileSync('node', [path.join(ROOT, 'scripts/exportdata.mjs')], { cwd: ROOT });
  fs.writeFileSync(
    path.join(DIR, 'project.godot'),
    'config_version=5\n[application]\nconfig/name="Skyhold checks"\n',
  );
  for (const [name, to] of [
    ['rules', FAULT || 'godot/rules'],
    ['data', 'dist/data'],
    ['checks', 'tools/godot-check/battle'],
  ]) {
    fs.rmSync(path.join(DIR, name), { force: true });
    fs.symlinkSync(path.resolve(ROOT, to), path.join(DIR, name));
  }
}
/** Runs checks/<script>.gd with these words; stops at any error Godot reports. Gives what it printed. */
const godot = (script, ...words) =>
  new Promise((yes, no) => {
    const args = ['--headless', '--path', DIR, '--script', `res://checks/${script}.gd`, '--'],
      run = spawn(process.env.GODOT || '', [...args, ...words.map(String)]);
    let said = '';
    for (const from of [run.stdout, run.stderr]) from.on('data', d => (said += d));
    run.on('error', no);
    run.on('close', code =>
      code || /ERROR|leaked/.test(said) ? no(new Error(said.slice(0, 6000))) : yes(said),
    );
  });
const file = name => path.join(DIR, name),
  put = (name, what) => fs.writeFileSync(file(name), JSON.stringify(what)),
  get = name => JSON.parse(fs.readFileSync(file(name), 'utf8'));
/** Where a and b part first, as text, or ''. Numbers may differ by near (as part of the number). */
function parted(a, b, near = 1e-9, at = '') {
  if (typeof a === 'number' && typeof b === 'number')
    return Math.abs(a - b) <= near * Math.max(1, Math.abs(a)) ? '' : `${at}: ${a} is ${b}`;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object')
    return a === b || (a == null && b == null)
      ? ''
      : `${at}: ${JSON.stringify(a)} is ${JSON.stringify(b)}`;
  if (Array.isArray(a) !== Array.isArray(b)) return `${at}: a list and a table`;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const d = parted(a[k], b[k], near, at ? `${at}.${k}` : k);
    if (d) return d;
  }
  return '';
}
/** Inside the game: sines, angles and powers worked out with + - * / alone, in the same order as Num.matched does in
 * Godot (godot/rules/core/num.gd). Those four every machine does alike to the last digit; its own sine it may not,
 * and rounding that one away left a battle in some hundreds a hair apart. Right to about 1e-15 (maths.js). */
const cutMath = () => {
  const HI = 1686629713 / 1073741824, // (half of pi: its first 31 bits, then the rest)
    LO = 4701928774853425 / 8796093022208 / 8796093022208,
    HALF = HI + LO,
    LN_HI = 2977044471 / 4294967296, // (the logarithm of 2, the same way)
    LN_LO = 3691024475790907 / 4398046511104 / 4398046511104,
    LN2 = LN_HI + LN_LO;
  /** [sine, cosine] of v. */
  const both = v => {
    const n = Math.floor(v / HALF + 0.5),
      r = v - n * HI - n * LO,
      r2 = r * r,
      q = n - 4 * Math.floor(n / 4);
    const a = (r2 / 156) * (1 - (r2 / 210) * (1 - r2 / 272)),
      s =
        r *
        (1 -
          (r2 / 6) *
            (1 - (r2 / 20) * (1 - (r2 / 42) * (1 - (r2 / 72) * (1 - (r2 / 110) * (1 - a)))))),
      b = (r2 / 132) * (1 - (r2 / 182) * (1 - (r2 / 240) * (1 - r2 / 306))),
      c =
        1 -
        (r2 / 2) * (1 - (r2 / 12) * (1 - (r2 / 30) * (1 - (r2 / 56) * (1 - (r2 / 90) * (1 - b)))));
    return q === 0 ? [s, c] : q === 1 ? [c, -s] : q === 2 ? [-s, -c] : [-c, s];
  };
  /** The angle whose tangent is z, for z from 0 to 1. */
  const slope = z => {
    const w = z > 0.4375 ? (z - 1) / (z + 1) : z,
      w2 = w * w;
    let p = 1 / 47;
    for (let k = 22; k >= 0; k--) p = 1 / (2 * k + 1) - w2 * p;
    return z > 0.4375 ? HALF / 2 + w * p : w * p;
  };
  const under = v => v < 0 || (v === 0 && 1 / v < 0);
  const ln = x => {
    let m = x,
      e = 0;
    while (m >= 1.5) {
      m /= 2;
      e++;
    }
    while (m < 0.75) {
      m *= 2;
      e--;
    }
    const s = (m - 1) / (m + 1),
      s2 = s * s;
    let p = 1 / 27;
    for (let k = 12; k >= 0; k--) p = 1 / (2 * k + 1) + s2 * p;
    return e * LN_HI + (e * LN_LO + 2 * s * p);
  };
  const exp = v => {
    if (v > 709) return Infinity;
    if (v < -744) return 0;
    const k = Math.floor(v / LN2 + 0.5),
      r = v - k * LN_HI - k * LN_LO;
    let p = 1;
    for (let n = 18; n >= 1; n--) p = 1 + (r / n) * p;
    for (let i = 0; i < Math.abs(k); i++) p = k > 0 ? p * 2 : p / 2;
    return p;
  };
  Math.sin = v => both(v)[0];
  Math.cos = v => both(v)[1];
  Math.atan2 = (y, x) => {
    const ax = Math.abs(x),
      ay = Math.abs(y);
    let a = ax === 0 && ay === 0 ? 0 : ay <= ax ? slope(ay / ax) : HALF - slope(ax / ay);
    if (under(x)) a = 2 * HALF - a;
    return under(y) ? -a : a;
  };
  Math.pow = (x, y) => {
    if (y === Math.floor(y) && Math.abs(y) <= 1024) {
      let out = 1,
        b = x;
      for (let n = Math.abs(y); n > 0; n = Math.floor(n / 2)) {
        if (n % 2 === 1) out *= b;
        b *= b;
      }
      return y < 0 ? 1 / out : out;
    }
    if (!(x > 0) || !(x < Infinity) || !(Math.abs(y) < Infinity))
      return x === 0 && y > 0 ? 0 : x === 0 && y < 0 ? Infinity : NaN;
    return exp(y * ln(x));
  };
  Math.hypot = (x, y) => Math.sqrt(x * x + y * y);
};
module.exports = { ROOT, PARTS, project, godot, put, get, parted, cutMath };
