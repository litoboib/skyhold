// The land of the road, as today's game and as Godot make it, from the same tables and seeds:
//   GODOT=/path/to/godot node tools/godot-check/road/map.js
// Both areas, the first trial strip, Greywatch Rise and Emberwick Heath (areas on trial): every square, road, circle, camp, seat, find, patch and piece of dressing.
const { project, godot, get, parted, game, run } = require('./lib');
run(async () => {
  project();
  const one = await game(),
    js = await one.evaluate(() =>
      [
        [1, 0],
        [987654321, 0],
        [7, 1],
        [2000000000, 1],
        [5, 0, 'test'],
        [6, 1, 'test'],
        [3, 0, 'greywatch'],
        [2000000001, 0, 'greywatch'],
        [4, 0, 'emberwick'],
        [2000000002, 0, 'emberwick'],
      ].map(([seed, i, old]) => {
        const m = roadLand(seed, i, ...(old ? [ROAD_LAYOUTS[old]] : []));
        return { ...m, grid: [...m.grid], dcell: [...m.dcell] };
      }),
    );
  await one.close();
  await godot('map');
  const gd = get('map-gd.json');
  let bad = 0;
  js.forEach((m, k) => {
    // (Where today's map leaves a thing out, Godot's says false or nothing. Its clearings are Godot's alone.)
    const { clearings, ...g } = gd[k],
      why = parted(
        {
          ...m,
          daylight: !!m.daylight,
          finalCircle: !!m.finalCircle,
          fork: !!m.fork,
          models: m.models || {},
        },
        { fork: false, daylight: false, finalCircle: false, models: {}, ...g },
        0,
      );
    if (why) bad++;
    console.log(
      `${why ? 'BAD ' + why.slice(0, 300) : 'the same'}: ${m.cols}x${m.rows} squares (${m.grid.filter(v => !v).length} shut), ` +
        `${m.camps.length} camps, ${m.chests.length} finds, ${m.dressing?.length ?? 0} props, ${m.patches.length} patches`,
    );
  });
  if (bad) process.exitCode = 1;
});
