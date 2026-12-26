// TRIAL (tools/godot-trial/README.md): plays the battles of starts.js in Godot, four at a time, and sets the
// two side by side.    node tools/godot-trial/run.js <path to Godot 4.8> [starts|matched]
const fs = require('fs'),
  os = require('os'),
  path = require('path'),
  { spawn } = require('child_process');
const [godot, which = 'starts'] = process.argv.slice(2),
  DIST = path.join(__dirname, '../../dist/godot-trial'),
  PARTS = Math.min(4, os.availableParallelism());
const play = part =>
  new Promise((yes, no) => {
    const args = ['--headless', '--path', __dirname, '--script', 'trial.gd', '--', which],
      run = spawn(godot, [...args, `${part}/${PARTS}`]);
    let said = '';
    for (const from of [run.stdout, run.stderr]) from.on('data', d => (said += d));
    run.on('error', no);
    run.on('close', code => {
      if (code || /ERROR/.test(said)) return no(new Error(said));
      const line = said.match(/^Small.*$/m);
      if (line) console.log(line[0]);
      yes(JSON.parse(fs.readFileSync(path.join(DIST, `${which}-${part}.json`), 'utf8')));
    });
  });
(async () => {
  const js = JSON.parse(fs.readFileSync(path.join(DIST, which + '.json'), 'utf8')),
    gd = (await Promise.all(Array.from({ length: PARTS }, (_, i) => play(i + 1)))).flat(),
    ends = js.map(b => ({ ...b.end, of: b.gobs.length })),
    row = (name, list) => {
      const of = f => list.map(f),
        mean = f => of(f).reduce((a, b) => a + b, 0) / list.length,
        // (+/-: as far as luck alone may take it, two standard deviations)
        luck = f => 2 * Math.sqrt(mean(b => (f(b) - mean(f)) ** 2) / list.length),
        cell = (f, n) => `${mean(f).toFixed(n)} (+/-${luck(f).toFixed(n)})`;
      console.log(
        `${name}: ${of(b => b.won).filter(Boolean).length}/${list.length} won = ${cell(b => (b.won ? 100 : 0), 1)}%, ` +
          `deaths ${cell(b => b.deaths, 2)}, length ${cell(b => b.steps * 0.05, 0)} s, ` +
          `cleared ${cell(b => (100 * b.killed) / b.of, 1)}%, bars lost ${cell(b => b.hurt, 1)}`,
      );
    };
  row("Today's game", ends);
  row('Godot       ', gd);
  const secs = gd.reduce((a, b) => a + b.steps * 0.05, 0),
    ms = gd.reduce((a, b) => a + b.ms, 0);
  console.log(
    `Godot: ${(1000 / (ms / gd.length)).toFixed(2)} battles a second on each of ${PARTS} cores; ` +
      `one step of the battle ${(ms / (secs / 0.05)).toFixed(3)} ms`,
  );
  if (which !== 'matched') return;
  const same = gd.filter(
    b => b.parted < 0 && ['won', 'deaths', 'steps', 'killed'].every(k => b[k] === ends[b.at][k]),
  );
  const lost = same.filter(b => !b.won).length;
  console.log(
    `Identical at every step: ${same.length}/${gd.length} battles (${lost} of them lost)`,
  );
  const other = gd.filter(b => !same.includes(b)).slice(0, 12);
  if (other.length)
    console.log('Parted at step:', other.map(b => `#${b.at}: ${b.parted}`).join(', '));
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
