// Runs today's town rules (js/, in plain Node) and their Godot translation (godot/rules/town/) through the
// same steps and compares what comes out. Godot runs from a small project of its own in dist/, never from
// godot/ itself. The path of Godot 4.8 is given as GODOT=/path/to/godot (keep it outside the repository).
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { execFileSync, spawn } = require('child_process');
const ROOT = path.join(__dirname, '../../..'),
  DIR = path.join(ROOT, 'dist/godot-check/town');

/** Makes the project Godot runs in: links to the rules, to these checks and to fresh tables. */
function project() {
  if (!process.env.GODOT) throw new Error('Say where Godot 4.8 is: GODOT=/path/to/godot node ...');
  fs.mkdirSync(DIR, { recursive: true });
  execFileSync('node', ['--no-warnings', path.join(ROOT, 'scripts/exportdata.mjs')], { cwd: ROOT });
  fs.writeFileSync(
    path.join(DIR, 'project.godot'),
    'config_version=5\n[application]\nconfig/name="Skyhold town checks"\n',
  );
  for (const [name, to] of [
    ['rules', 'godot/rules'],
    ['data', 'dist/data'],
    ['checks', 'tools/godot-check/town'],
    ['fights', 'tools/godot-check/battle'],
  ]) {
    fs.rmSync(path.join(DIR, name), { force: true });
    fs.symlinkSync(path.join(ROOT, to), path.join(DIR, name));
  }
}
/** Runs checks/<script>.gd with these words. Gives all it printed, errors too. */
const godot = (script, ...words) =>
  new Promise((yes, no) => {
    const args = ['--headless', '--path', DIR, '--script', `res://checks/${script}.gd`, '--'],
      run = spawn(process.env.GODOT || '', [...args, ...words.map(String)]);
    let said = '';
    for (const from of [run.stdout, run.stderr]) from.on('data', d => (said += d));
    run.on('error', no);
    run.on('close', () => yes(said));
  });
/** Does fn(x) for each of the list, as many at a time as the machine has room for. */
async function atOnce(list, fn) {
  const left = [...list],
    one = async () => {
      while (left.length) await fn(left.shift());
    };
  await Promise.all(Array.from({ length: Math.min(4, os.availableParallelism()) }, one));
}
const file = name => path.join(DIR, name);
/** Lines of JSON, one for each thing in the list. */
const put = (name, list) =>
    fs.writeFileSync(file(name), list.map(x => JSON.stringify(x)).join('\n') + '\n'),
  get = name =>
    fs
      .readFileSync(file(name), 'utf8')
      .split('\n')
      .filter(Boolean)
      .map(l => JSON.parse(l));

/**
 * Every place where a and b part, as lines of text (at most `most`). Whole numbers must be the same;
 * others may differ by near, as a part of the number. What is missing and what is null are the same.
 */
function parted(a, b, { near = 0, skip = [], most = 5 } = {}, at = '', out = []) {
  if (out.length >= most) return out;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Math.abs(a - b) > near * Math.max(1, Math.abs(a))) out.push(`${at}: ${a} is ${b}`);
  } else if (!a || !b || typeof a !== 'object' || typeof b !== 'object') {
    if (a !== b && !(a == null && b == null))
      out.push(`${at}: ${JSON.stringify(a)} is ${JSON.stringify(b)}`.slice(0, 400));
  } else if (Array.isArray(a) !== Array.isArray(b)) out.push(`${at}: a list and a table`);
  else if (Array.isArray(a) && a.length !== b.length)
    out.push(
      `${at}: ${a.length} long is ${b.length} long: ${JSON.stringify([a, b]).slice(0, 400)}`,
    );
  else
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)]))
      if (!skip.includes(k)) parted(a[k], b[k], { near, skip, most }, at ? `${at}.${k}` : k, out);
  return out;
}
module.exports = { ROOT, DIR, project, godot, atOnce, put, get, parted };
