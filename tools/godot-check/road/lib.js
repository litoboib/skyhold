// The checks of the road to the goblin town: today's rules (js/, in plain Node, with the road's trial on) and their
// Godot translation asked the same. A project of its own in dist/, so that it can run beside the battles' checks.
// The path of Godot 4.8 is given as GODOT=/path/to/godot (keep the program outside the repository).
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { execFileSync, spawn } = require('child_process');
const { ROOT, parted, cutMath } = require('../battle/lib');
const { openGame } = require('../../../tests/rules/lib');
const FAULT = process.env.FAULT || '', // (the rules with a mistake put in on purpose: faults.js)
  DIR = FAULT ? FAULT + '-check' : path.join(ROOT, 'dist/godot-check/road'),
  PARTS = process.env.ONE ? 1 : Math.max(1, Math.min(4, os.availableParallelism()));

/** Makes the project Godot runs in: links to the rules, these checks, those of the battles, and fresh tables. */
function project() {
  if (!process.env.GODOT) throw new Error('Say where Godot 4.8 is: GODOT=/path/to/godot node ...');
  fs.mkdirSync(DIR, { recursive: true });
  if (!FAULT) execFileSync('node', [path.join(ROOT, 'scripts/exportdata.mjs')], { cwd: ROOT });
  fs.writeFileSync(
    path.join(DIR, 'project.godot'),
    'config_version=5\n[application]\nconfig/name="Skyhold road checks"\n',
  );
  for (const [name, to] of [
    ['rules', FAULT || 'godot/rules'],
    ['data', 'dist/data'],
    ['checks', 'tools/godot-check/battle'],
    ['road', 'tools/godot-check/road'],
  ]) {
    fs.rmSync(path.join(DIR, name), { force: true });
    fs.symlinkSync(path.resolve(ROOT, to), path.join(DIR, name));
  }
}
/** Runs <script>.gd with these words; stops at any error Godot reports. Gives what it printed. */
const godot = (script, ...words) =>
  new Promise((yes, no) => {
    const args = ['--headless', '--path', DIR, '--script', `res://road/${script}.gd`, '--'],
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
/** Today's game with the road's trial on (or off). */
const game = (on = true) =>
  openGame({
    seed: 'road',
    init: on
      ? () => {
          if (!window.location) window.location = { search: '?road=goblins' };
        }
      : undefined,
  });
/** Ends a check with its error, if it has one. */
const run = check =>
  check().catch(e => {
    console.error(e.message);
    process.exit(1);
  });
module.exports = { ROOT, PARTS, project, godot, put, get, parted, cutMath, game, run };
