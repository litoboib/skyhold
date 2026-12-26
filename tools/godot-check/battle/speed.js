// How long a step of the battle takes in Godot, on this machine (speed.gd), in thousandths of a millisecond. The battles
// are those battles.js played last: GODOT=... node tools/godot-check/battle/speed.js [town|defense|street|mist]
const { godot } = require('./lib');
(async () => {
  const said = await godot('speed', `fights-${process.argv[2] || 'town'}-0`, 'plain');
  const { all, fighting } = JSON.parse(said.split('SPEED ')[1].split('\n')[0]);
  const line = o =>
    `${o.mean.toFixed(0)} on average, half under ${o.half}, 95 of 100 under ${o.most}, worst ${o.worst} (${o.n} steps)`;
  console.log(
    `every step: ${line(all)}\nwith a monster awake: ${fighting.n ? line(fighting) : 'none'}`,
  );
})().catch(e => {
  console.error(e.message);
  process.exit(1);
});
