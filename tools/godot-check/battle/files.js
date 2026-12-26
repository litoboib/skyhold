// Battles and trips with the town's real save files (files.gd): GODOT=... node tools/godot-check/battle/files.js
const { project, godot } = require('./lib');
(async () => {
  project();
  const said = await godot('files');
  console.log(said.split('\n').slice(2).join('\n').trim());
  if (!/^\d+ checks good, 0 bad$/m.test(said)) process.exitCode = 1;
  // (Nobody joins the battles to the town, nor loads it: the death note is written all the same.)
  const alone = (await godot('alone')).match(/NOTES \d+/)?.[0];
  console.log('without loading the town, notes written of one death:', alone?.slice(6));
  if (alone !== 'NOTES 1') process.exitCode = 1;
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
