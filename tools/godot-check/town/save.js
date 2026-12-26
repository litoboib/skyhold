// The town's save and its death notes, on real files (save.gd): GODOT=... node tools/godot-check/town/save.js
const { project, godot } = require('./lib');
(async () => {
  project();
  let said = await godot('save');
  // (One after another: they share a folder.)
  for (const how of ['battle', 'rite']) {
    const more = await godot('save', how);
    if (!/^1 checks good, 0 bad$/m.test(more) || /ERROR/.test(more)) said = more;
    else console.log(`the first death of an unjoined town (${how}): noted`);
  }
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^\d+ checks good, 0 bad$/m.test(said) || /ERROR/.test(said)) process.exitCode = 1;
})();
