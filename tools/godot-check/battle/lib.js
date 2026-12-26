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
/** Inside the game: sines and the like cut to ten digits, as Num.matched does in Godot. */
const cutMath = () => {
  const cut = v => Math.floor(v * 1e10 + 0.5) / 1e10,
    { sin, cos, atan2, pow } = Math;
  Math.sin = v => cut(sin(v));
  Math.cos = v => cut(cos(v));
  Math.atan2 = (y, x) => cut(atan2(y, x));
  Math.pow = (x, y) => cut(pow(x, y));
  Math.hypot = (x, y) => Math.sqrt(x * x + y * y);
};
module.exports = { ROOT, PARTS, project, godot, put, get, parted, cutMath };
