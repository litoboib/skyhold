// Battles and trips with the town's real save files (files.gd): GODOT=... node tools/godot-check/battle/files.js
const { project, godot } = require('./lib');
(async () => {
  project();
  const said = await godot('files');
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^\d+ checks good, 0 bad$/m.test(said)) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
