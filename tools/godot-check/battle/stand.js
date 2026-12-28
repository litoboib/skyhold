// Shooters and healers behind the tank while the leader is walked about (stand.gd):
// GODOT=... node tools/godot-check/battle/stand.js
const { project, godot } = require('./lib');
(async () => {
  project();
  const said = await godot('stand');
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^0 bad$/m.test(said)) process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
