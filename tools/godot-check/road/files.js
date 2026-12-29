// Walks on the road with the town's real save files, the game killed on the way and opened twice each time; the setting
// off; old and damaged saves (files.gd): GODOT=/path/to/godot node tools/godot-check/road/files.js
const { project, godot, run } = require('./lib');
run(async () => {
  project();
  const said = await godot('files');
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^\d+ checks good, 0 bad$/m.test(said)) process.exitCode = 1;
});
