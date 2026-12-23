// The frontages work offline too. Stand in for each downloaded house with a
// single pane at the same location, and exercise the normal view updates.
const { withPage, eq, ok } = require('./lib');

module.exports = {
  'Inn Quarter doors and dusk lighting follow occupants without rebuilding every frame': () =>
    withPage({ viewport: { width: 640, height: 360 } }, async page => {
      const result = await page.evaluate(() => {
        SET.anim = false;
        const scene = new THREE.Scene();
        nightClear();
        const panes = ROWS.map(([x, z]) => {
          const house = new THREE.Group(),
            pane = paneMat();
          house.matrix.makeTranslation(x, 0, z);
          nightAdd(house, 'house-a', [pane]);
          return pane;
        });
        const update = (hour = 21) => {
          setWorld(new Date(2026, 5, 12, hour).getTime());
          sqWorks(scene);
          sqNight(scene, 0.02);
          const batches = scene.children.filter(o => o.name === 'Stonebridge doorsteps'),
            pools = SQN.pools,
            colors = pools.geometry.attributes.color;
          return [
            batches.length,
            batches[0].id,
            batches[0].geometry.attributes.position.count,
            panes.map(p => p.emissiveIntensity > 0),
            ROWS.map((_, i) => pools.visible && colors.getW(i * 4) > 0),
            pools.id,
            pools.material.opacity,
          ];
        };
        const before = update();
        quarterTrip(true, 168);
        const empty = update();
        S.quarter.homes[0] = { who: ['Aria'], day: 1 };
        const one = update(),
          noon = update(12),
          dusk = update(18),
          late = update(1);
        S.quarter.homes[0].who.push('Bo');
        const two = update(),
          again = update();
        S.quarter.homes[0].who.length = 0;
        const gone = update();
        return { before, empty, one, noon, dusk, late, two, again, gone };
      });
      const { before, empty, one, noon, dusk, two, again, gone } = result;
      ok(
        Object.values(result).every(row => row[0] === 1),
        'a single mesh for all six doors',
      );
      ok(!before[3][0] && !before[3][5], 'the boarded doors stay dark');
      eq(empty[3], Array(6).fill(false), 'nobody moved in yet');
      eq(one[3], [true, false, false, false, false, false], 'only the occupied home lights up');
      for (const [state, row] of Object.entries(result)) {
        eq(row[4], row[3], state + ' doorstep lights match the windows');
        eq(row[5], before[5], 'reuse the street lighting mesh');
      }
      ok(!noon[6] && dusk[6] > 0 && dusk[6] < one[6], 'doorsteps brighten at dusk');
      ok(one[2] !== empty[2] && two[2] !== one[2], 'doors reflect household size');
      eq(again, two, 'no rebuild for the same occupants');
      eq(gone.slice(2), empty.slice(2), 'vacated home shuts again');
    }),
};
