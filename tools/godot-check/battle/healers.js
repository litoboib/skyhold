// A healer's three paths, case for case as today's game tests them (healers.gd):
// GODOT=... node tools/godot-check/battle/healers.js
const { project, godot } = require('./lib');
(async () => {
  project();
  const said = await godot('healers');
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^0 bad$/m.test(said)) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
