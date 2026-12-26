// The town's save and its death notes, on real files (save.gd): GODOT=... node tools/godot-check/town/save.js
const { project, godot } = require('./lib');
(async () => {
  project();
  const said = await godot('save');
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^\d+ checks good, 0 bad$/m.test(said) || /ERROR/.test(said)) process.exitCode = 1;
})();
